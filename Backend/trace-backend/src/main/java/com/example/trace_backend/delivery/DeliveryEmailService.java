package com.example.trace_backend.delivery;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

@Service
public class DeliveryEmailService {
    private static final Logger log = LoggerFactory.getLogger(DeliveryEmailService.class);
    private final String apiKey;
    private final String senderEmail;
    private final String senderName;
    private final String frontendOrigin;

    public DeliveryEmailService(@Value("${brevo.api-key:}") String apiKey,
                                @Value("${brevo.sender-email:}") String senderEmail,
                                @Value("${brevo.sender-name:Trace}") String senderName,
                                @Value("${app.frontend-origin:http://localhost:5173}") String frontendOrigin) {
        this.apiKey = apiKey;
        this.senderEmail = senderEmail;
        this.senderName = senderName;
        this.frontendOrigin = frontendOrigin.replaceAll("/+$", "");
    }

    public void sendMilestoneUpdate(String recipientEmail, String recipientName, String trackingId,
                                    String shareToken, DeliveryStatus status) {
        if (recipientEmail == null || recipientEmail.isBlank()) {
            log.info("Skipping {} email for {}: no recipient email is saved", status, trackingId);
            return;
        }
        if (apiKey.isBlank() || senderEmail.isBlank()) {
            log.warn("Skipping {} email for {}: Brevo is not configured", status, trackingId);
            return;
        }

        String title = switch (status) {
            case PICKED_UP -> "Your package has been picked up";
            case OUT_FOR_DELIVERY -> "Your package is out for delivery";
            case DELIVERED -> "Your package has been delivered";
            default -> null;
        };
        if (title == null) return;

        String name = recipientName == null || recipientName.isBlank() ? "there" : recipientName.trim();
        String trackingUrl = shareToken == null || shareToken.isBlank() ? "" :
                "\nView your private tracking page: " + frontendOrigin + "/share/" + shareToken;
        String body = "Hello " + name + ",\n\n" + title + ".\nTracking ID: " + trackingId +
                trackingUrl + "\n\n— Trace Delivery Tracker";
        try {
            RestClient.create("https://api.brevo.com").post().uri("/v3/smtp/email")
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("api-key", apiKey)
                    .body(Map.of("sender", Map.of("name", senderName, "email", senderEmail),
                            "to", List.of(Map.of("email", recipientEmail.trim())),
                            "subject", title + " · Trace " + trackingId,
                            "textContent", body))
                    .retrieve().toBodilessEntity();
        } catch (Exception exception) {
            log.error("Brevo failed to send the {} update for {}", status, trackingId, exception);
        }
    }
}
