package com.example.trace_backend;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.servlet.config.annotation.CorsRegistry;

@Configuration
public class WebConfig implements WebMvcConfigurer {
    private final FirebaseTokenInterceptor firebaseTokenInterceptor;
    @Value("${app.frontend-origin:http://localhost:5173}")
    private String frontendOrigin;

    public WebConfig(FirebaseTokenInterceptor firebaseTokenInterceptor) {
        this.firebaseTokenInterceptor = firebaseTokenInterceptor;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(firebaseTokenInterceptor).addPathPatterns("/api/deliveries/**", "/api/notifications/**", "/api/auth/email-otp/**", "/api/profile/**");
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins(frontendOrigin)
                .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
                .allowedHeaders("Authorization", "Content-Type", "X-Trace-OTP-Session")
                .maxAge(3600);
    }
}
