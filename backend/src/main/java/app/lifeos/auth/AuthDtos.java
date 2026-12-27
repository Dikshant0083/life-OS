package app.lifeos.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public final class AuthDtos {
    private AuthDtos() {}

    public record RegisterRequest(
            @NotBlank @Size(min = 2, max = 120) String fullName,
            @NotBlank @Email String email,
            @NotBlank @Size(min = 8, max = 100) String password,
            String timezone,
            String currency
    ) {}

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password
    ) {}

    public record FirebaseLoginRequest(
            String idToken,
            String email,
            String fullName,
            boolean demoTestUser
    ) {}

    public record VerifyEmailRequest(
            @NotBlank @Email String email,
            @NotBlank @Size(min = 6, max = 6) String code
    ) {}

    public record ForgotPasswordRequest(@NotBlank @Email String email) {}

    public record ResetPasswordRequest(
            @NotBlank @Email String email,
            @NotBlank @Size(min = 6, max = 6) String code,
            @NotBlank @Size(min = 8, max = 100) String newPassword
    ) {}

    public record RefreshRequest(@NotBlank String refreshToken) {}

    public record UserSummary(
            UUID id,
            String email,
            String fullName,
            boolean emailVerified,
            String planTier,
            boolean testUser
    ) {}

    public record AuthResponse(
            String accessToken,
            String refreshToken,
            UserSummary user,
            String devVerificationCode
    ) {}
}
