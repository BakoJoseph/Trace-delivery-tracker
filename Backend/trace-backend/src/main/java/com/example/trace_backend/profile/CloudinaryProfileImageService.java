package com.example.trace_backend.profile;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Map;

@Service
public class CloudinaryProfileImageService {
    private final String cloudName;
    private final String apiKey;
    private final String apiSecret;

    public CloudinaryProfileImageService(@Value("${cloudinary.cloud-name:}") String cloudName,
                                         @Value("${cloudinary.api-key:}") String apiKey,
                                         @Value("${cloudinary.api-secret:}") String apiSecret) {
        this.cloudName = cloudName;
        this.apiKey = apiKey;
        this.apiSecret = apiSecret;
    }

    public String upload(String userId, MultipartFile file) throws IOException {
        if (cloudName.isBlank() || apiKey.isBlank() || apiSecret.isBlank()) {
            throw new IllegalStateException("Cloudinary is not configured on the backend.");
        }
        if (file.isEmpty() || file.getSize() > 5 * 1024 * 1024) throw new IllegalArgumentException("Choose an image smaller than 5 MB.");
        if (file.getContentType() == null || !file.getContentType().startsWith("image/")) throw new IllegalArgumentException("Only image files can be uploaded.");

        ByteArrayResource image = new ByteArrayResource(file.getBytes()) {
            @Override public String getFilename() { return file.getOriginalFilename() == null ? "profile-image" : file.getOriginalFilename(); }
        };
        MultiValueMap<String, Object> form = new LinkedMultiValueMap<>();
        form.add("file", image);
        form.add("public_id", "trace-users/" + userId + "/profile");
        form.add("overwrite", "true");
        form.add("invalidate", "true");
        Map<?, ?> response = RestClient.create().post()
                .uri("https://api.cloudinary.com/v1_1/{cloudName}/image/upload", cloudName)
                .headers(headers -> headers.setBasicAuth(apiKey, apiSecret))
                .contentType(MediaType.MULTIPART_FORM_DATA)
                .body(form)
                .retrieve().body(Map.class);
        Object secureUrl = response == null ? null : response.get("secure_url");
        if (!(secureUrl instanceof String url) || url.isBlank()) throw new IllegalStateException("Cloudinary did not return an image URL.");
        return url;
    }
}
