package com.example.trace_backend.delivery;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Email;

public record CreateDeliveryRequest(
        @NotBlank String senderName,
        @NotBlank String recipientName,
        @NotBlank @Email String recipientEmail,
        @NotBlank String pickupAddress,
        @NotBlank String dropoffAddress,
        Double pickupLatitude,
        Double pickupLongitude,
        Double dropoffLatitude,
        Double dropoffLongitude
) {}
