package com.example.trace_backend.delivery;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.concurrent.ExecutionException;

@RestController
@RequestMapping("/api/public/tracking")
public class PublicTrackingController {
    private final DeliveryService deliveryService;

    public PublicTrackingController(DeliveryService deliveryService) {
        this.deliveryService = deliveryService;
    }

    @GetMapping("/{token}")
    public ResponseEntity<?> get(@PathVariable String token) throws ExecutionException, InterruptedException {
        DeliveryService.PublicTrackingInfo info = deliveryService.findPublicTrackingInfo(token);
        if (info == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "This private tracking link is invalid or expired."));
        return ResponseEntity.ok(info);
    }

    @PostMapping("/{token}/confirm")
    public ResponseEntity<?> confirm(@PathVariable String token, @Valid @RequestBody ConfirmReceiptRequest request)
            throws ExecutionException, InterruptedException {
        DeliveryService.ConfirmationResult result = deliveryService.confirmReceipt(token, request.code());
        return switch (result) {
            case CONFIRMED, ALREADY_CONFIRMED -> ResponseEntity.ok(Map.of("confirmed", true));
            case INVALID_CODE -> ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("error", "That confirmation code is incorrect."));
            case LOCKED -> ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS).body(Map.of("error", "Too many incorrect attempts. Contact the sender for help."));
            case NOT_DELIVERED -> ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", "Receipt can be confirmed after the package is marked delivered."));
            case NOT_FOUND -> ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "This private tracking link is invalid or expired."));
        };
    }

    @PostMapping("/{token}/reschedule")
    public ResponseEntity<?> requestReschedule(@PathVariable String token, @Valid @RequestBody RescheduleRequest request)
            throws ExecutionException, InterruptedException {
        DeliveryService.RescheduleResult result = deliveryService.requestReschedule(token, request.requestedDate(), request.note());
        return switch (result) {
            case REQUESTED -> ResponseEntity.ok(Map.of("status", "PENDING"));
            case NOT_FOUND -> ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "This private tracking link is invalid or expired."));
            case CLOSED -> ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", "A delivery date cannot be changed after delivery or cancellation."));
            case PENDING -> ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", "Your delivery date request is awaiting the sender’s response."));
            case ALREADY_APPROVED -> ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", "The sender has already approved a new delivery date."));
            case INVALID_DATE -> ResponseEntity.badRequest().body(Map.of("error", "Choose a date from tomorrow through the next 60 days."));
            case LIMIT_REACHED -> ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS).body(Map.of("error", "You have reached the request limit for this delivery."));
            default -> ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", "The date request could not be submitted."));
        };
    }

    public record ConfirmReceiptRequest(@NotBlank String code) {}
    public record RescheduleRequest(@NotBlank String requestedDate, @Size(max = 240) String note) {}
}
