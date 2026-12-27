package app.lifeos.user;

import app.lifeos.common.SecurityUtils;
import app.lifeos.user.UserDtos.*;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/me")
public class UserController {
    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping
    public ResponseEntity<ProfileResponse> getMe() {
        return ResponseEntity.ok(userService.getProfile(SecurityUtils.currentUserId()));
    }

    @PatchMapping
    public ResponseEntity<ProfileResponse> updateMe(@Valid @RequestBody UpdateProfileRequest req) {
        return ResponseEntity.ok(userService.updateProfile(SecurityUtils.currentUserId(), req));
    }

    @PutMapping("/preferences")
    public ResponseEntity<PreferencesDto> updatePrefs(@Valid @RequestBody PreferencesDto req) {
        return ResponseEntity.ok(userService.updatePreferences(SecurityUtils.currentUserId(), req));
    }

    @GetMapping("/export")
    public ResponseEntity<Map<String, Object>> exportMyData() {
        return ResponseEntity.ok(userService.exportUserData(SecurityUtils.currentUserId()));
    }

    @DeleteMapping
    public ResponseEntity<Void> deleteMe() {
        userService.deleteAccount(SecurityUtils.currentUserId());
        return ResponseEntity.noContent().build();
    }
}
