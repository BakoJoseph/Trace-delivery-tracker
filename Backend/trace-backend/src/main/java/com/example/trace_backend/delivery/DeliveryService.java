package com.example.trace_backend.delivery;

import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.FieldValue;
import com.google.cloud.firestore.Firestore;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutionException;

@Service
public class DeliveryService {
    private static final String COLLECTION = "deliveries";
    private static final SecureRandom RANDOM = new SecureRandom();
    private final Firestore firestore;
    private final NotificationService notificationService;
    private final DeliveryEmailService deliveryEmailService;

    public DeliveryService(Firestore firestore, NotificationService notificationService, DeliveryEmailService deliveryEmailService) {
        this.firestore = firestore;
        this.notificationService = notificationService;
        this.deliveryEmailService = deliveryEmailService;
    }

    public CreatedDelivery create(CreateDeliveryRequest request, String ownerUid) throws ExecutionException, InterruptedException {
        String id = "TRC-" + UUID.randomUUID().toString().replace("-", "").substring(0, 10).toUpperCase();
        String createdAt = Instant.now().toString();
        String shareToken = randomHex(32);
        String confirmationCode = newConfirmationCode();
        Map<String, Object> data = new HashMap<>();
        data.put("id", id);
        data.put("trackingId", id);
        data.put("ownerUid", ownerUid);
        data.put("senderName", request.senderName().trim());
        data.put("recipientName", request.recipientName().trim());
        data.put("recipientEmail", request.recipientEmail().trim());
        data.put("pickupAddress", request.pickupAddress().trim());
        data.put("dropoffAddress", request.dropoffAddress().trim());
        data.put("pickupLatitude", request.pickupLatitude());
        data.put("pickupLongitude", request.pickupLongitude());
        data.put("dropoffLatitude", request.dropoffLatitude());
        data.put("dropoffLongitude", request.dropoffLongitude());
        data.put("status", DeliveryStatus.CREATED.name());
        data.put("progress", 8);
        data.put("shareToken", shareToken);
        data.put("confirmationCodeHash", hashCode(confirmationCode));
        data.put("recipientConfirmed", false);
        data.put("confirmationAttempts", 0);
        data.put("createdAt", createdAt);
        data.put("events", List.of(event("CREATED", "Shipment created", "Sender prepared the package.", createdAt)));
        firestore.collection(COLLECTION).document(id).set(data).get();
        return new CreatedDelivery(id, DeliveryStatus.CREATED, createdAt, shareToken, confirmationCode);
    }

    public List<TrackingInfo> findAll(String ownerUid) throws ExecutionException, InterruptedException {
        return firestore.collection(COLLECTION).whereEqualTo("ownerUid", ownerUid).get().get().getDocuments().stream()
                .map(this::toTrackingInfo)
                .sorted(java.util.Comparator.comparing(TrackingInfo::createdAt).reversed())
                .toList();
    }

    public TrackingInfo findTrackingInfo(String id, String ownerUid) throws ExecutionException, InterruptedException {
        DocumentSnapshot document = firestore.collection(COLLECTION).document(id.toUpperCase()).get().get();
        if (!document.exists() || !ownerUid.equals(document.getString("ownerUid"))) return null;
        return toTrackingInfo(document);
    }

    public TrackingInfo updateDemoProgress(String id, String ownerUid, double requestedProgress)
            throws ExecutionException, InterruptedException {
        var reference = firestore.collection(COLLECTION).document(id.toUpperCase());
        DocumentSnapshot document = reference.get().get();
        if (!document.exists() || !ownerUid.equals(document.getString("ownerUid"))) return null;
        String currentStatus = document.getString("status");
        if (DeliveryStatus.CANCELLED.name().equals(currentStatus)) return toTrackingInfo(document);

        double previousProgress = numberValue(document.get("progress"), baseProgress(currentStatus));
        double progress = Math.max(previousProgress, Math.min(100, Math.max(0, requestedProgress)));
        String scheduledDate = document.getString("scheduledDeliveryDate");
        if (scheduledDate != null && !scheduledDate.isBlank()) {
            try {
                if (java.time.LocalDate.parse(scheduledDate).isAfter(java.time.LocalDate.now(java.time.ZoneOffset.UTC)))
                    progress = Math.min(progress, 85);
            } catch (java.time.format.DateTimeParseException ignored) { }
        }
        DeliveryStatus nextStatus = statusFor(progress);
        DeliveryStatus oldStatus = DeliveryStatus.valueOf(currentStatus);
        if (oldStatus == DeliveryStatus.DELIVERED) return toTrackingInfo(document);

        Map<String, Object> updates = new HashMap<>();
        updates.put("progress", progress);
        updates.put("updatedAt", Instant.now().toString());
        List<DeliveryStatus> crossedMilestones = List.of(DeliveryStatus.PICKED_UP, DeliveryStatus.IN_TRANSIT,
                DeliveryStatus.OUT_FOR_DELIVERY, DeliveryStatus.DELIVERED).stream()
                .filter(status -> status.ordinal() > oldStatus.ordinal() && status.ordinal() <= nextStatus.ordinal()).toList();
        if (!crossedMilestones.isEmpty()) {
            String now = Instant.now().toString();
            updates.put("status", nextStatus.name());
            List<Map<String, Object>> newEvents = crossedMilestones.stream()
                    .map(status -> event(status.name(), titleFor(status), descriptionFor(status), now)).toList();
            updates.put("events", FieldValue.arrayUnion(newEvents.toArray()));
            if (nextStatus == DeliveryStatus.DELIVERED) updates.put("deliveredAt", now);
        }
        reference.update(updates).get();
        for (DeliveryStatus milestone : crossedMilestones) {
            if (List.of(DeliveryStatus.PICKED_UP, DeliveryStatus.OUT_FOR_DELIVERY, DeliveryStatus.DELIVERED).contains(milestone)) {
                deliveryEmailService.sendMilestoneUpdate(document.getString("recipientEmail"), document.getString("recipientName"),
                        id.toUpperCase(), document.getString("shareToken"), milestone);
            }
        }
        if (nextStatus == DeliveryStatus.DELIVERED && oldStatus != DeliveryStatus.DELIVERED) {
            notificationService.createDeliveryCompleted(ownerUid, id.toUpperCase(), document.getString("recipientName"));
        }
        return findTrackingInfo(id, ownerUid);
    }

    public TrackingInfo markDelivered(String id, String ownerUid) throws ExecutionException, InterruptedException {
        return updateDemoProgress(id, ownerUid, 100);
    }

    public ShareInfo createShareLink(String id, String ownerUid) throws ExecutionException, InterruptedException {
        var reference = firestore.collection(COLLECTION).document(id.toUpperCase());
        DocumentSnapshot document = reference.get().get();
        if (!document.exists() || !ownerUid.equals(document.getString("ownerUid"))) return null;
        String shareToken;
        do { shareToken = randomHex(32); }
        while (shareToken.equals(document.getString("shareToken")));
        String code = newConfirmationCode();
        reference.update(Map.of("shareToken", shareToken, "confirmationCodeHash", hashCode(code),
                "confirmationAttempts", 0)).get();
        return new ShareInfo(id.toUpperCase(), shareToken, code);
    }

    public boolean revokeShareLink(String id, String ownerUid) throws ExecutionException, InterruptedException {
        var reference = firestore.collection(COLLECTION).document(id.toUpperCase());
        DocumentSnapshot document = reference.get().get();
        if (!document.exists() || !ownerUid.equals(document.getString("ownerUid"))) return false;
        reference.update(Map.of("shareToken", FieldValue.delete(), "confirmationCodeHash", FieldValue.delete(),
                "confirmationAttempts", 0)).get();
        return true;
    }

    public RescheduleResult requestReschedule(String token, String requestedDate, String note)
            throws ExecutionException, InterruptedException {
        var documents = firestore.collection(COLLECTION).whereEqualTo("shareToken", token).limit(1).get().get().getDocuments();
        if (documents.isEmpty()) return RescheduleResult.NOT_FOUND;
        DocumentSnapshot document = documents.getFirst();
        String status = document.getString("status");
        if (DeliveryStatus.DELIVERED.name().equals(status) || DeliveryStatus.CANCELLED.name().equals(status)) return RescheduleResult.CLOSED;
        Map<String, Object> existing = mapValue(document.get("rescheduleRequest"));
        if ("PENDING".equals(existing.get("status"))) return RescheduleResult.PENDING;
        java.time.LocalDate date;
        try { date = java.time.LocalDate.parse(requestedDate); }
        catch (Exception exception) { return RescheduleResult.INVALID_DATE; }
        java.time.LocalDate today = java.time.LocalDate.now(java.time.ZoneOffset.UTC);
        if (!date.isAfter(today) || date.isAfter(today.plusDays(60))) return RescheduleResult.INVALID_DATE;
        int count = document.getLong("rescheduleRequestCount") == null ? 0 : document.getLong("rescheduleRequestCount").intValue();
        if (count >= 3) return RescheduleResult.LIMIT_REACHED;
        String now = Instant.now().toString();
        Map<String, Object> request = new HashMap<>();
        request.put("requestedDate", date.toString());
        request.put("note", note == null ? "" : note.trim());
        request.put("requestedAt", now);
        request.put("status", "PENDING");
        request.put("requestNumber", count + 1);
        document.getReference().update(Map.of("rescheduleRequest", request, "rescheduleRequestCount", count + 1,
                "events", FieldValue.arrayUnion(event("RESCHEDULE_REQUESTED", "Delivery date change requested",
                        "Recipient requested delivery on " + date + ".", now)))).get();
        notificationService.createRescheduleRequested(document.getString("ownerUid"), document.getString("trackingId"),
                document.getString("recipientName"), date.toString(), count + 1);
        return RescheduleResult.REQUESTED;
    }

    public RescheduleResult respondToReschedule(String id, String ownerUid, boolean approve)
            throws ExecutionException, InterruptedException {
        var reference = firestore.collection(COLLECTION).document(id.toUpperCase());
        DocumentSnapshot document = reference.get().get();
        if (!document.exists() || !ownerUid.equals(document.getString("ownerUid"))) return RescheduleResult.NOT_FOUND;
        if (List.of(DeliveryStatus.DELIVERED.name(), DeliveryStatus.CANCELLED.name()).contains(document.getString("status")))
            return RescheduleResult.CLOSED;
        Map<String, Object> request = mapValue(document.get("rescheduleRequest"));
        if (!"PENDING".equals(request.get("status"))) return RescheduleResult.NO_PENDING;
        String now = Instant.now().toString();
        request.put("status", approve ? "APPROVED" : "DECLINED");
        request.put("respondedAt", now);
        Map<String, Object> updates = new HashMap<>();
        updates.put("rescheduleRequest", request);
        if (approve) updates.put("scheduledDeliveryDate", request.get("requestedDate"));
        updates.put("events", FieldValue.arrayUnion(event(approve ? "RESCHEDULE_APPROVED" : "RESCHEDULE_DECLINED",
                approve ? "Delivery date updated" : "Delivery date request declined",
                approve ? "Delivery is scheduled for " + request.get("requestedDate") + "." : "The sender declined the requested delivery date.", now)));
        reference.update(updates).get();
        return approve ? RescheduleResult.APPROVED : RescheduleResult.DECLINED;
    }

    public PublicTrackingInfo findPublicTrackingInfo(String token) throws ExecutionException, InterruptedException {
        var documents = firestore.collection(COLLECTION).whereEqualTo("shareToken", token).limit(1).get().get().getDocuments();
        if (documents.isEmpty()) return null;
        DocumentSnapshot document = documents.getFirst();
        return new PublicTrackingInfo(document.getString("trackingId"),
                DeliveryStatus.valueOf(document.getString("status")),
                numberValue(document.get("progress"), baseProgress(document.getString("status"))),
                document.getString("createdAt"), document.getString("recipientName"),
                document.getString("pickupAddress"), document.getString("dropoffAddress"),
                eventsFrom(document), Boolean.TRUE.equals(document.getBoolean("recipientConfirmed")),
                document.getString("deliveredAt"), document.getString("receivedAt"),
                mapValue(document.get("rescheduleRequest")), document.getString("scheduledDeliveryDate"));
    }

    public ConfirmationResult confirmReceipt(String token, String code) throws ExecutionException, InterruptedException {
        var documents = firestore.collection(COLLECTION).whereEqualTo("shareToken", token).limit(1).get().get().getDocuments();
        if (documents.isEmpty()) return ConfirmationResult.NOT_FOUND;
        DocumentSnapshot document = documents.getFirst();
        if (!DeliveryStatus.DELIVERED.name().equals(document.getString("status"))) return ConfirmationResult.NOT_DELIVERED;
        if (Boolean.TRUE.equals(document.getBoolean("recipientConfirmed"))) return ConfirmationResult.ALREADY_CONFIRMED;
        int attempts = document.getLong("confirmationAttempts") == null ? 0 : document.getLong("confirmationAttempts").intValue();
        if (attempts >= 5) return ConfirmationResult.LOCKED;
        String expectedHash = document.getString("confirmationCodeHash");
        if (expectedHash == null || !MessageDigest.isEqual(expectedHash.getBytes(StandardCharsets.UTF_8), hashCode(code).getBytes(StandardCharsets.UTF_8))) {
            document.getReference().update("confirmationAttempts", attempts + 1).get();
            return attempts + 1 >= 5 ? ConfirmationResult.LOCKED : ConfirmationResult.INVALID_CODE;
        }

        String now = Instant.now().toString();
        document.getReference().update(Map.of(
                "recipientConfirmed", true,
                "receivedAt", now,
                "events", FieldValue.arrayUnion(event("RECEIVED", "Receipt confirmed", "Recipient confirmed the handoff.", now))
        )).get();
        notificationService.createReceiptConfirmed(document.getString("ownerUid"), document.getString("trackingId"), document.getString("recipientName"));
        return ConfirmationResult.CONFIRMED;
    }

    private TrackingInfo toTrackingInfo(DocumentSnapshot document) {
        String status = document.getString("status");
        return new TrackingInfo(document.getId(), DeliveryStatus.valueOf(status),
                numberValue(document.get("progress"), baseProgress(status)), document.getString("createdAt"),
                document.getString("senderName"), document.getString("recipientName"),
                document.getString("pickupAddress"), document.getString("dropoffAddress"),
                document.getDouble("pickupLatitude"), document.getDouble("pickupLongitude"),
                document.getDouble("dropoffLatitude"), document.getDouble("dropoffLongitude"),
                document.getString("shareToken"), Boolean.TRUE.equals(document.getBoolean("recipientConfirmed")),
                eventsFrom(document), mapValue(document.get("rescheduleRequest")), document.getString("scheduledDeliveryDate"));
    }

    private static List<DeliveryEvent> eventsFrom(DocumentSnapshot document) {
        Object value = document.get("events");
        List<DeliveryEvent> events = new ArrayList<>();
        if (value instanceof List<?> list) {
            for (Object item : list) {
                if (item instanceof Map<?, ?> map) {
                    events.add(new DeliveryEvent(String.valueOf(map.get("type")), String.valueOf(map.get("title")),
                            String.valueOf(map.get("description")), String.valueOf(map.get("time"))));
                }
            }
        }
        if (events.isEmpty()) {
            String status = document.getString("status");
            String createdAt = document.getString("createdAt");
            events.add(new DeliveryEvent("CREATED", titleFor(DeliveryStatus.CREATED), descriptionFor(DeliveryStatus.CREATED), createdAt));
            if (status != null && !DeliveryStatus.CREATED.name().equals(status) && !DeliveryStatus.CANCELLED.name().equals(status)) {
                DeliveryStatus finalStatus = DeliveryStatus.valueOf(status);
                for (DeliveryStatus checkpoint : List.of(DeliveryStatus.PICKED_UP, DeliveryStatus.IN_TRANSIT, DeliveryStatus.OUT_FOR_DELIVERY, DeliveryStatus.DELIVERED)) {
                    if (checkpoint.ordinal() <= finalStatus.ordinal()) {
                        String time = checkpoint == DeliveryStatus.DELIVERED
                                ? document.getString("deliveredAt") : document.getString("updatedAt");
                        events.add(new DeliveryEvent(checkpoint.name(), titleFor(checkpoint), descriptionFor(checkpoint),
                                time == null ? createdAt : time));
                    }
                }
            }
        }
        return events;
    }

    private static Map<String, Object> event(String type, String title, String description, String time) {
        return Map.of("type", type, "title", title, "description", description, "time", time);
    }

    private static DeliveryStatus statusFor(double progress) {
        if (progress >= 100) return DeliveryStatus.DELIVERED;
        if (progress >= 85) return DeliveryStatus.OUT_FOR_DELIVERY;
        if (progress >= 58) return DeliveryStatus.IN_TRANSIT;
        if (progress >= 25) return DeliveryStatus.PICKED_UP;
        return DeliveryStatus.CREATED;
    }

    private static String titleFor(DeliveryStatus status) {
        return switch (status) {
            case PICKED_UP -> "Picked up by courier";
            case IN_TRANSIT -> "Package in transit";
            case OUT_FOR_DELIVERY -> "Out for delivery";
            case DELIVERED -> "Package delivered";
            default -> "Shipment created";
        };
    }

    private static String descriptionFor(DeliveryStatus status) {
        return switch (status) {
            case PICKED_UP -> "Courier collected the package from the sender.";
            case IN_TRANSIT -> "Package is moving between delivery hubs.";
            case OUT_FOR_DELIVERY -> "Courier is completing the final delivery.";
            case DELIVERED -> "Package reached its destination.";
            default -> "Sender prepared the package.";
        };
    }

    private static double baseProgress(String status) {
        if (status == null) return 0;
        return switch (status) {
            case "CREATED" -> 8;
            case "PICKED_UP" -> 25;
            case "IN_TRANSIT" -> 58;
            case "OUT_FOR_DELIVERY" -> 85;
            case "DELIVERED" -> 100;
            default -> 0;
        };
    }

    private static double numberValue(Object value, double fallback) {
        return value instanceof Number number ? number.doubleValue() : fallback;
    }

    private static Map<String, Object> mapValue(Object value) {
        if (!(value instanceof Map<?, ?> map)) return new HashMap<>();
        Map<String, Object> result = new HashMap<>();
        map.forEach((key, item) -> result.put(String.valueOf(key), item));
        return result;
    }

    private static String newConfirmationCode() {
        return String.format("%06d", RANDOM.nextInt(1_000_000));
    }

    private static String randomHex(int bytes) {
        byte[] value = new byte[bytes];
        RANDOM.nextBytes(value);
        return HexFormat.of().formatHex(value);
    }

    private static String hashCode(String code) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(code.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is unavailable", exception);
        }
    }

    public record CreatedDelivery(String trackingId, DeliveryStatus status, String createdAt,
                                  String shareToken, String recipientConfirmationCode) {}
    public record ShareInfo(String trackingId, String shareToken, String recipientConfirmationCode) {}
    public record TrackingInfo(String trackingId, DeliveryStatus status, double progress, String createdAt,
                               String senderName, String recipientName, String pickupAddress, String dropoffAddress,
                               Double pickupLatitude, Double pickupLongitude, Double dropoffLatitude, Double dropoffLongitude,
                               String shareToken, boolean recipientConfirmed, List<DeliveryEvent> events,
                               Map<String, Object> rescheduleRequest, String scheduledDeliveryDate) {}
    public record PublicTrackingInfo(String trackingId, DeliveryStatus status, double progress, String createdAt,
                                    String recipientName, String pickupAddress, String dropoffAddress,
                                    List<DeliveryEvent> events, boolean recipientConfirmed, String deliveredAt,
                                    String receivedAt, Map<String, Object> rescheduleRequest, String scheduledDeliveryDate) {}
    public record DeliveryEvent(String type, String title, String description, String time) {}
    public enum ConfirmationResult { CONFIRMED, ALREADY_CONFIRMED, INVALID_CODE, LOCKED, NOT_DELIVERED, NOT_FOUND }
    public enum RescheduleResult { REQUESTED, APPROVED, DECLINED, NOT_FOUND, CLOSED, PENDING, ALREADY_APPROVED, INVALID_DATE, LIMIT_REACHED, NO_PENDING }
}
