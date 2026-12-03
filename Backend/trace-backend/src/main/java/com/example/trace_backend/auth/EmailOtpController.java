package com.example.trace_backend.auth;

import com.google.firebase.auth.FirebaseToken;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Pattern;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth/email-otp")
public class EmailOtpController {
    private final EmailOtpService service;
    public EmailOtpController(EmailOtpService service) { this.service = service; }

    @PostMapping("/send")
    public ResponseEntity<?> send(@RequestAttribute("firebaseToken") FirebaseToken token) throws Exception {
        service.send(token);
        return ResponseEntity.ok(Map.of("message", "Verification code sent."));
    }

    @PostMapping("/verify")
    public ResponseEntity<?> verify(@RequestAttribute("firebaseToken") FirebaseToken token,
                                    @Valid @RequestBody VerifyRequest request) throws Exception {
        String sessionToken = service.verify(token, request.code());
        return ResponseEntity.ok(Map.of("verified", true, "sessionToken", sessionToken));
    }

    @GetMapping("/session")
    public ResponseEntity<?> session() {
        return ResponseEntity.ok(Map.of("valid", true));
    }

    public record VerifyRequest(@Pattern(regexp = "\\d{6}") String code) {}
}
