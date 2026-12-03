package com.example.trace_backend;

import com.example.trace_backend.auth.EmailOtpSessionService;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseToken;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.io.IOException;
import java.util.Map;

@Component
public class FirebaseTokenInterceptor implements HandlerInterceptor {
    private final EmailOtpSessionService emailOtpSessionService;

    public FirebaseTokenInterceptor(EmailOtpSessionService emailOtpSessionService) {
        this.emailOtpSessionService = emailOtpSessionService;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws IOException {
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) return true;
        String authorization = request.getHeader("Authorization");
        if (authorization == null || !authorization.startsWith("Bearer ")) {
            writeUnauthorized(response);
            return false;
        }
        try {
            FirebaseToken token = FirebaseAuth.getInstance().verifyIdToken(authorization.substring(7).trim());
            request.setAttribute("firebaseToken", token);
            String path = request.getRequestURI();
            boolean otpBootstrapEndpoint = path.equals("/api/auth/email-otp/send") || path.equals("/api/auth/email-otp/verify");
            if (!otpBootstrapEndpoint && !emailOtpSessionService.isValid(token.getUid(), request.getHeader("X-Trace-OTP-Session"))) {
                writeOtpUnauthorized(response);
                return false;
            }
            return true;
        } catch (Exception exception) {
            writeUnauthorized(response);
            return false;
        }
    }

    private void writeOtpUnauthorized(HttpServletResponse response) throws IOException {
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setContentType("application/json");
        response.getWriter().write("{\"error\":\"A valid email OTP session is required.\"}");
    }

    private void writeUnauthorized(HttpServletResponse response) throws IOException {
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setContentType("application/json");
        response.getWriter().write("{\"error\":\"A valid Firebase ID token is required\"}");
    }
}
