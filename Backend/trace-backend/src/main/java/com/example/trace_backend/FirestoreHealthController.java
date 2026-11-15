package com.example.trace_backend;

import com.google.cloud.firestore.Firestore;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/health")
public class FirestoreHealthController {

    private final Firestore firestore;

    public FirestoreHealthController(Firestore firestore) {
        this.firestore = firestore;
    }

    @GetMapping("/firestore")
    public ResponseEntity<Map<String, String>> checkFirestore() {
        try {
            // Listing collection IDs issues a read-only request and works for an empty database.
            firestore.listCollections().iterator().hasNext();
            return ResponseEntity.ok(Map.of("status", "connected", "service", "firestore"));
        } catch (Exception exception) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("status", "unavailable", "service", "firestore"));
        }
    }
}
