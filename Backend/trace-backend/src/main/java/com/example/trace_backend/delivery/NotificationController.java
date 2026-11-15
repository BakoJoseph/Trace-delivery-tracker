package com.example.trace_backend.delivery;

import com.google.firebase.auth.FirebaseToken;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.http.HttpStatus;

import java.util.concurrent.ExecutionException;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {
    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping
    public ResponseEntity<?> list(@RequestAttribute("firebaseToken") FirebaseToken token)
            throws ExecutionException, InterruptedException {
        return ResponseEntity.ok(notificationService.findAll(token.getUid()));
    }

    @PatchMapping("/{id}/read")
    public ResponseEntity<?> markRead(@PathVariable String id,
                                      @RequestAttribute("firebaseToken") FirebaseToken token)
            throws ExecutionException, InterruptedException {
        if (!notificationService.markRead(id, token.getUid())) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(java.util.Map.of("error", "Notification not found"));
        }
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/read-all")
    public ResponseEntity<Void> markAllRead(@RequestAttribute("firebaseToken") FirebaseToken token)
            throws ExecutionException, InterruptedException {
        notificationService.markAllRead(token.getUid());
        return ResponseEntity.noContent().build();
    }
}
