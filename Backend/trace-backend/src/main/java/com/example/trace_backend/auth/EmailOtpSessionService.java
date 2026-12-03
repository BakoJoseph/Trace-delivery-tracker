package com.example.trace_backend.auth;

import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Firestore;
import org.springframework.stereotype.Service;

import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Map;
import java.util.concurrent.TimeUnit;

@Service
public class EmailOtpSessionService {
    private static final String COLLECTION = "emailOtpSessions";
    private static final long SESSION_TTL_MILLIS = TimeUnit.HOURS.toMillis(12);
    private final Firestore firestore;
    private final SecureRandom random = new SecureRandom();

    public EmailOtpSessionService(Firestore firestore) {
        this.firestore = firestore;
    }

    public String create(String uid) throws Exception {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String sessionToken = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        long now = Instant.now().toEpochMilli();
        firestore.collection(COLLECTION).document(hash(sessionToken))
                .set(Map.of("uid", uid, "expiresAt", now + SESSION_TTL_MILLIS, "createdAt", now))
                .get();
        return sessionToken;
    }

    public boolean isValid(String uid, String sessionToken) throws Exception {
        if (sessionToken == null || sessionToken.isBlank()) return false;
        DocumentSnapshot record = firestore.collection(COLLECTION).document(hash(sessionToken)).get().get();
        if (!record.exists() || !uid.equals(record.getString("uid"))) return false;
        Long expiresAt = record.getLong("expiresAt");
        return expiresAt != null && Instant.now().toEpochMilli() < expiresAt;
    }

    private String hash(String token) throws Exception {
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
    }
}
