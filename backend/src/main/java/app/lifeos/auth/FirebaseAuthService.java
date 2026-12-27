package app.lifeos.auth;

import app.lifeos.common.ApiException;
import com.google.auth.oauth2.GoogleCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseToken;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.FileInputStream;
import java.io.InputStream;

@Service
public class FirebaseAuthService {
    private static final Logger log = LoggerFactory.getLogger(FirebaseAuthService.class);

    public record VerifiedFirebaseIdentity(String uid, String email, String fullName, boolean emailVerified, boolean testUser) {}

    @Value("${lifeos.firebase.enabled:false}")
    private boolean enabled;

    @Value("${lifeos.firebase.credentials-path:}")
    private String credentialsPath;

    @Value("${lifeos.firebase.allow-demo-test-user:true}")
    private boolean allowDemoTestUser;

    private boolean initialized;

    @PostConstruct
    void init() {
        if (!enabled || credentialsPath == null || credentialsPath.isBlank()) {
            log.info("Firebase Admin SDK not configured (demo test-user mode: {})", allowDemoTestUser);
            return;
        }
        try (InputStream stream = new FileInputStream(credentialsPath)) {
            if (FirebaseApp.getApps().isEmpty()) {
                FirebaseOptions options = FirebaseOptions.builder()
                        .setCredentials(GoogleCredentials.fromStream(stream))
                        .build();
                FirebaseApp.initializeApp(options);
            }
            initialized = true;
            log.info("Firebase Admin SDK initialized successfully");
        } catch (Exception e) {
            log.warn("Could not initialize Firebase Admin SDK from path: {}", e.getMessage());
        }
    }

    public VerifiedFirebaseIdentity verifyOrResolveTestUser(String idToken, String email, String fullName, boolean demoTestUser) {
        if (initialized && idToken != null && !idToken.isBlank()) {
            try {
                FirebaseToken decoded = FirebaseAuth.getInstance().verifyIdToken(idToken);
                String resolvedEmail = decoded.getEmail() != null ? decoded.getEmail()
                        : (email != null && !email.isBlank() ? email : decoded.getUid() + "@firebase.lifeos.app");
                String resolvedName = decoded.getName() != null && !decoded.getName().isBlank()
                        ? decoded.getName()
                        : (fullName != null && !fullName.isBlank() ? fullName : "LifeOS User");
                return new VerifiedFirebaseIdentity(decoded.getUid(), resolvedEmail, resolvedName, decoded.isEmailVerified(), demoTestUser);
            } catch (Exception e) {
                throw ApiException.unauthorized("Invalid Firebase ID token");
            }
        }

        // Password-less demo login is only for setups without Firebase, even if its credentials failed to load
        if (!enabled && allowDemoTestUser && demoTestUser) {
            String testEmail = (email != null && !email.isBlank()) ? email.trim().toLowerCase() : "testuser@lifeos.app";
            String testName = (fullName != null && !fullName.isBlank()) ? fullName.trim() : "Aarav (Firebase Test User)";
            String syntheticUid = "firebase-test-" + testEmail;
            return new VerifiedFirebaseIdentity(syntheticUid, testEmail, testName, false, true);
        }

        throw ApiException.unauthorized("Firebase verification is not active or token is missing");
    }

    public void deleteUser(String uid) {
        if (!initialized || uid == null || uid.startsWith("firebase-test-")) return;
        try {
            FirebaseAuth.getInstance().deleteUser(uid);
        } catch (Exception e) {
            log.warn("Could not delete Firebase user {}: {}", uid, e.getMessage());
        }
    }
}
