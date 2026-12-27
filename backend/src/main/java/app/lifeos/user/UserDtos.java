package app.lifeos.user;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public final class UserDtos {
    private static final String TIME = "([01]\\d|2[0-3]):[0-5]\\d";

    private UserDtos() {}

    public record PreferencesDto(
            @NotBlank String timezone,
            @NotBlank @Pattern(regexp = "[A-Za-z]{3}") String currency,
            @NotBlank String theme,
            @NotBlank @Pattern(regexp = TIME) String morningBriefingTime,
            @NotBlank @Pattern(regexp = TIME) String quietHoursStart,
            @NotBlank @Pattern(regexp = TIME) String quietHoursEnd,
            boolean notificationsEnabled,
            boolean aiRoutineConsent
    ) {}

    public record ProfileResponse(
            UUID id,
            String email,
            String fullName,
            boolean emailVerified,
            String planTier,
            boolean testUser,
            PreferencesDto preferences
    ) {}

    public record UpdateProfileRequest(
            @NotBlank @Size(min = 2, max = 120) String fullName
    ) {}
}
