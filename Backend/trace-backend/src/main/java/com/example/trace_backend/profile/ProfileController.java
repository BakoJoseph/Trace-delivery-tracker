package com.example.trace_backend.profile;

import com.google.cloud.firestore.Firestore;
import com.google.firebase.auth.FirebaseToken;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;
import java.util.concurrent.ExecutionException;

@RestController
@RequestMapping("/api/profile")
public class ProfileController {
    private final Firestore firestore;
    private final CloudinaryProfileImageService imageService;
    public ProfileController(Firestore firestore, CloudinaryProfileImageService imageService) { this.firestore = firestore; this.imageService = imageService; }

    @PostMapping("/photo")
    public ResponseEntity<?> uploadPhoto(@RequestAttribute("firebaseToken") FirebaseToken token,
                                         @RequestPart("file") MultipartFile file) throws Exception {
        String photoUrl = imageService.upload(token.getUid(), file);
        return ResponseEntity.ok(Map.of("photoUrl", photoUrl));
    }

    @GetMapping
    public ResponseEntity<?> get(@RequestAttribute("firebaseToken") FirebaseToken token) throws ExecutionException, InterruptedException {
        var snapshot = firestore.collection("userProfiles").document(token.getUid()).get().get();
        return ResponseEntity.ok(snapshot.exists() ? snapshot.getData() : Map.of("phoneNumber", ""));
    }

    @PutMapping
    public ResponseEntity<?> update(@RequestAttribute("firebaseToken") FirebaseToken token,
                                    @Valid @RequestBody ProfileRequest request) throws ExecutionException, InterruptedException {
        Map<String, Object> profile = Map.of("phoneNumber", request.phoneNumber().trim());
        firestore.collection("userProfiles").document(token.getUid()).set(profile).get();
        return ResponseEntity.ok(profile);
    }

    public record ProfileRequest(@NotNull @Size(max = 32) String phoneNumber) {}
}
