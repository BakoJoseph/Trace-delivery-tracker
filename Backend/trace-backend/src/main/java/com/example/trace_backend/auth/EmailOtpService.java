package com.example.trace_backend.auth;

import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Firestore;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseToken;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutionException;

@Service
public class EmailOtpService {
    private static final String COLLECTION = "emailVerificationCodes";
    private final Firestore firestore;
    private final String apiKey;
    private final String senderEmail;
    private final String senderName;
    private final EmailOtpSessionService sessionService;
    private final SecureRandom random = new SecureRandom();

    public EmailOtpService(Firestore firestore,
                           @Value("${brevo.api-key:}") String apiKey,
                           @Value("${brevo.sender-email:}") String senderEmail,
                           @Value("${brevo.sender-name:Trace}") String senderName,
                           EmailOtpSessionService sessionService) {
        this.firestore = firestore;
        this.apiKey = apiKey;
        this.senderEmail = senderEmail;
        this.senderName = senderName;
        this.sessionService = sessionService;
    }

    public void send(FirebaseToken token) throws Exception {
        if (apiKey.isBlank() || senderEmail.isBlank()) throw new IllegalStateException("Brevo is not configured on the backend.");
        String email = token.getEmail();
        if (email == null || email.isBlank()) throw new IllegalArgumentException("The account has no email address.");
        var ref = firestore.collection(COLLECTION).document(token.getUid());
        DocumentSnapshot current = ref.get().get();
        if (current.exists() && current.getLong("lastSentAt") != null &&
                Instant.now().toEpochMilli() - current.getLong("lastSentAt") < 60_000) {
            throw new IllegalStateException("Please wait a minute before requesting another code.");
        }
        String code = String.format("%06d", random.nextInt(1_000_000));
        long now = Instant.now().toEpochMilli();
        ref.set(Map.of("uid", token.getUid(), "email", email.toLowerCase(), "codeHash", hash(code),
                "expiresAt", now + 300_000, "lastSentAt", now, "attempts", 0)).get();
        try {
            RestClient.create("https://api.brevo.com").post().uri("/v3/smtp/email")
                    .contentType(MediaType.APPLICATION_JSON).header("api-key", apiKey)
                    .body(Map.of("sender", Map.of("name", senderName, "email", senderEmail),
                            "to", List.of(Map.of("email", email)),
                            "subject", "Your Trace verification code",
                            "textContent", "Your Trace verification code is " + code + ". It expires in 5 minutes.",
                            "htmlContent", "<p>Your Trace verification code is <strong>" + code + "</strong>.</p><p>It expires in 5 minutes. If you did not request this, ignore this email.</p>"))
                    .retrieve().toBodilessEntity();
        } catch (Exception exception) {
            ref.delete();
            throw new IllegalStateException("Brevo could not send the verification email. Check the sender and API key.");
        }
    }

    public String verify(FirebaseToken token, String code) throws Exception {
        var ref = firestore.collection(COLLECTION).document(token.getUid());
        DocumentSnapshot record = ref.get().get();
        if (!record.exists()) throw new IllegalArgumentException("Request a verification code first.");
        long now = Instant.now().toEpochMilli();
        Long expiry = record.getLong("expiresAt");
        Long attempts = record.getLong("attempts");
        if (expiry == null || now > expiry || (attempts != null && attempts >= 5)) {
            ref.delete();
            throw new IllegalArgumentException("That code expired. Request a new one.");
        }
        String expected = record.getString("codeHash");
        if (expected == null || !MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), hash(code).getBytes(StandardCharsets.UTF_8))) {
            ref.update("attempts", (attempts == null ? 0 : attempts) + 1).get();
            throw new IllegalArgumentException("That code is incorrect. Check it and try again.");
        }
        FirebaseAuth.getInstance().updateUser(new com.google.firebase.auth.UserRecord.UpdateRequest(token.getUid()).setEmailVerified(true));
        ref.delete().get();
        return sessionService.create(token.getUid());
    }

    private String hash(String code) throws Exception {
        byte[] bytes = MessageDigest.getInstance("SHA-256").digest((code + ":" + apiKey).getBytes(StandardCharsets.UTF_8));
        return HexFormat.of().formatHex(bytes);
    }
}
