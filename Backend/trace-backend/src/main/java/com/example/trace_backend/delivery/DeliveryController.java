package com.example.trace_backend.delivery;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.concurrent.ExecutionException;
import com.google.firebase.auth.FirebaseToken;
import org.springframework.web.bind.annotation.RequestAttribute;

@RestController
@RequestMapping("/api/deliveries")
public class DeliveryController {
    private final DeliveryService deliveryService;

    public DeliveryController(DeliveryService deliveryService) {
        this.deliveryService = deliveryService;
    }

    @PostMapping
    public ResponseEntity<?> create(@Valid @RequestBody CreateDeliveryRequest request,
                                    @RequestAttribute("firebaseToken") FirebaseToken token)
            throws ExecutionException, InterruptedException {
        return ResponseEntity.status(HttpStatus.CREATED).body(deliveryService.create(request, token.getUid()));
    }

    @GetMapping
    public ResponseEntity<?> list(@RequestAttribute("firebaseToken") FirebaseToken token)
            throws ExecutionException, InterruptedException {
        return ResponseEntity.ok(deliveryService.findAll(token.getUid()));
    }

    @GetMapping("/{trackingId}")
    public ResponseEntity<?> track(@PathVariable String trackingId,
                                   @RequestAttribute("firebaseToken") FirebaseToken token)
            throws ExecutionException, InterruptedException {
        DeliveryService.TrackingInfo info = deliveryService.findTrackingInfo(trackingId, token.getUid());
        if (info == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Delivery not found"));
        }
        return ResponseEntity.ok(info);
    }

    @PatchMapping("/{trackingId}/delivered")
    public ResponseEntity<?> markDelivered(@PathVariable String trackingId,
                                           @RequestAttribute("firebaseToken") FirebaseToken token)
            throws ExecutionException, InterruptedException {
        DeliveryService.TrackingInfo info = deliveryService.markDelivered(trackingId, token.getUid());
        if (info == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Delivery not found"));
        }
        return ResponseEntity.ok(info);
    }

    @PatchMapping("/{trackingId}/progress")
    public ResponseEntity<?> updateDemoProgress(@PathVariable String trackingId,
                                                @RequestBody ProgressUpdate request,
                                                @RequestAttribute("firebaseToken") FirebaseToken token)
            throws ExecutionException, InterruptedException {
        DeliveryService.TrackingInfo info = deliveryService.updateDemoProgress(trackingId, token.getUid(), request.progress());
        if (info == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Delivery not found"));
        return ResponseEntity.ok(info);
    }

    @PostMapping("/{trackingId}/share")
    public ResponseEntity<?> createShareLink(@PathVariable String trackingId,
                                             @RequestAttribute("firebaseToken") FirebaseToken token)
            throws ExecutionException, InterruptedException {
        DeliveryService.ShareInfo info = deliveryService.createShareLink(trackingId, token.getUid());
        if (info == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Delivery not found"));
        return ResponseEntity.ok(info);
    }

    @DeleteMapping("/{trackingId}/share")
    public ResponseEntity<?> revokeShareLink(@PathVariable String trackingId,
                                             @RequestAttribute("firebaseToken") FirebaseToken token)
            throws ExecutionException, InterruptedException {
        if (!deliveryService.revokeShareLink(trackingId, token.getUid()))
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Delivery not found"));
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/{trackingId}/reschedule")
    public ResponseEntity<?> respondToReschedule(@PathVariable String trackingId, @RequestBody RescheduleDecision request,
                                                 @RequestAttribute("firebaseToken") FirebaseToken token)
            throws ExecutionException, InterruptedException {
        DeliveryService.RescheduleResult result = deliveryService.respondToReschedule(trackingId, token.getUid(), request.approve());
        return switch (result) {
            case APPROVED, DECLINED -> ResponseEntity.ok(Map.of("status", result.name()));
            case NOT_FOUND -> ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Delivery not found"));
            case NO_PENDING -> ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", "There is no pending delivery date request."));
            default -> ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", "The delivery date request could not be updated."));
        };
    }

    public record ProgressUpdate(double progress) {}
    public record RescheduleDecision(boolean approve) {}
}
