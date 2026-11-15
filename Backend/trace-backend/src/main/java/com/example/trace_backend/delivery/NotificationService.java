package com.example.trace_backend.delivery;

import com.google.cloud.firestore.Firestore;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutionException;
import com.google.cloud.firestore.QueryDocumentSnapshot;
import com.google.cloud.firestore.WriteBatch;

@Service
public class NotificationService {
    private static final String COLLECTION = "notifications";
    private final Firestore firestore;

    public NotificationService(Firestore firestore) {
        this.firestore = firestore;
    }

    public List<NotificationInfo> findAll(String ownerUid) throws ExecutionException, InterruptedException {
        return firestore.collection(COLLECTION).whereEqualTo("ownerUid", ownerUid).get().get().getDocuments().stream()
                .map(document -> new NotificationInfo(document.getId(), document.getString("title"),
                        document.getString("message"), document.getString("time"), document.getString("icon"),
                        Boolean.TRUE.equals(document.getBoolean("unread")), document.getString("trackingId")))
                .sorted(java.util.Comparator.comparing(NotificationInfo::time).reversed())
                .toList();
    }

    public void createDeliveryCompleted(String ownerUid, String trackingId, String recipientName)
            throws ExecutionException, InterruptedException {
        createStatusUpdate(ownerUid, trackingId, recipientName, DeliveryStatus.DELIVERED);
    }

    public void createStatusUpdate(String ownerUid, String trackingId, String recipientName, DeliveryStatus status)
            throws ExecutionException, InterruptedException {
        String id = trackingId + "_" + status.name();
        var reference = firestore.collection(COLLECTION).document(id);
        if (reference.get().get().exists()) return;

        String title = switch (status) {
            case PICKED_UP -> "Package picked up";
            case OUT_FOR_DELIVERY -> "Package out for delivery";
            case DELIVERED -> "Package delivered";
            default -> "Delivery update";
        };
        String message = switch (status) {
            case PICKED_UP -> "The courier picked up your package";
            case OUT_FOR_DELIVERY -> "Your package is on its final delivery leg";
            case DELIVERED -> "Your package has reached its destination";
            default -> "Your package status has changed";
        };
        Map<String, Object> data = new HashMap<>();
        data.put("ownerUid", ownerUid);
        data.put("title", title);
        data.put("message", message + (recipientName == null || recipientName.isBlank() ? "." : " for " + recipientName + "."));
        data.put("time", Instant.now().toString());
        data.put("icon", status == DeliveryStatus.DELIVERED ? "check" : "truck");
        data.put("unread", true);
        data.put("trackingId", trackingId);
        reference.set(data).get();
    }

    public void createRescheduleRequested(String ownerUid, String trackingId, String recipientName,
                                          String requestedDate, int requestNumber)
            throws ExecutionException, InterruptedException {
        String id = trackingId + "_RESCHEDULE_" + requestNumber;
        var reference = firestore.collection(COLLECTION).document(id);
        if (reference.get().get().exists()) return;
        Map<String, Object> data = new HashMap<>();
        data.put("ownerUid", ownerUid);
        data.put("title", "Delivery date change requested");
        data.put("message", (recipientName == null || recipientName.isBlank() ? "The recipient" : recipientName) +
                " requested delivery on " + requestedDate + ".");
        data.put("time", Instant.now().toString());
        data.put("icon", "calendar");
        data.put("unread", true);
        data.put("trackingId", trackingId);
        reference.set(data).get();
    }

    public void createReceiptConfirmed(String ownerUid, String trackingId, String recipientName)
            throws ExecutionException, InterruptedException {
        String id = trackingId + "_RECEIVED";
        var reference = firestore.collection(COLLECTION).document(id);
        if (reference.get().get().exists()) return;

        Map<String, Object> data = new HashMap<>();
        data.put("ownerUid", ownerUid);
        data.put("title", "Receipt confirmed");
        data.put("message", "The recipient" + (recipientName == null || recipientName.isBlank() ? "" : " " + recipientName) + " confirmed the delivery handoff.");
        data.put("time", Instant.now().toString());
        data.put("icon", "check");
        data.put("unread", true);
        data.put("trackingId", trackingId);
        reference.set(data).get();
    }

    public boolean markRead(String id, String ownerUid) throws ExecutionException, InterruptedException {
        var reference = firestore.collection(COLLECTION).document(id);
        var document = reference.get().get();
        if (!document.exists() || !ownerUid.equals(document.getString("ownerUid"))) return false;
        if (Boolean.TRUE.equals(document.getBoolean("unread"))) reference.update("unread", false).get();
        return true;
    }

    public void markAllRead(String ownerUid) throws ExecutionException, InterruptedException {
        var documents = firestore.collection(COLLECTION).whereEqualTo("ownerUid", ownerUid).get().get().getDocuments();
        WriteBatch batch = firestore.batch();
        boolean hasUnread = false;
        for (QueryDocumentSnapshot document : documents) {
            if (Boolean.TRUE.equals(document.getBoolean("unread"))) {
                batch.update(document.getReference(), "unread", false);
                hasUnread = true;
            }
        }
        if (hasUnread) batch.commit().get();
    }

    public record NotificationInfo(String id, String title, String message, String time,
                                   String icon, boolean unread, String trackingId) {}
}
