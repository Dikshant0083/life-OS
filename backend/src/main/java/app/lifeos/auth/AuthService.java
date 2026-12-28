package app.lifeos.auth;

import app.lifeos.auth.AuthDtos.*;
import app.lifeos.common.ApiException;
import app.lifeos.common.DemoSeedPort;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

@Service
public class AuthService {
    private static final Logger log = LoggerFactory.getLogger(AuthService.class);
    private final UserRepository userRepo;
    private final UserPreferencesRepository prefsRepo;
    private final RefreshTokenRepository refreshRepo;
    private final VerificationTokenRepository verifyRepo;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final FirebaseAuthService firebaseAuthService;
    private final ObjectProvider<DemoSeedPort> demoSeedPort;
    private final JavaMailSender mailSender;
    private final SecureRandom random = new SecureRandom();

    @Value("${spring.mail.host:}")
    private String mailHost;

    @Value("${lifeos.mail.from}")
    private String mailFrom;

    @Value("${lifeos.security.expose-dev-codes:false}")
    private boolean exposeDevCodes;

    public AuthService(
            UserRepository userRepo,
            UserPreferencesRepository prefsRepo,
            RefreshTokenRepository refreshRepo,
            VerificationTokenRepository verifyRepo,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            FirebaseAuthService firebaseAuthService,
            ObjectProvider<DemoSeedPort> demoSeedPort,
            JavaMailSender mailSender
    ) {
        this.userRepo = userRepo;
        this.prefsRepo = prefsRepo;
        this.refreshRepo = refreshRepo;
        this.verifyRepo = verifyRepo;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.firebaseAuthService = firebaseAuthService;
        this.demoSeedPort = demoSeedPort;
        this.mailSender = mailSender;
    }

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        String email = req.email().trim().toLowerCase();
        if (userRepo.existsByEmailIgnoreCase(email)) {
            throw ApiException.conflict("An account with this email already exists");
        }
        UserEntity user = new UserEntity();
        user.setEmail(email);
        user.setFullName(req.fullName().trim());
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setEmailVerified(false);
        user.setPlanTier("FREE");
        user = userRepo.save(user);

        createDefaultPreferences(user, req.timezone(), req.currency());
        String code = newCode(user, "EMAIL_VERIFY", 15);
        if (mailHost.isBlank()) return issueSession(user, deliverCode(email, code, 15));
        // Signing up does not wait for the email. If it fails, the code screen can send the code again.
        Thread.startVirtualThread(() -> {
            try { deliverCode(email, code, 15); } catch (ApiException e) { /* logged by deliverCode */ }
        });
        return issueSession(user, null);
    }

    @Transactional
    public AuthResponse login(LoginRequest req) {
        UserEntity user = userRepo.findByEmailIgnoreCase(req.email().trim())
                .orElseThrow(() -> ApiException.unauthorized("Invalid email or password"));
        if (user.getPasswordHash() == null || !passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw ApiException.unauthorized("Invalid email or password");
        }
        if (user.getPasswordHash().startsWith("$2a$12$")) user.setPasswordHash(passwordEncoder.encode(req.password())); // makes the next sign-in faster
        return issueSession(user, null);
    }

    @Transactional
    public AuthResponse loginWithFirebase(FirebaseLoginRequest req) {
        var identity = firebaseAuthService.verifyOrResolveTestUser(
                req.idToken(), req.email(), req.fullName(), req.demoTestUser()
        );
        boolean isNew = false;
        UserEntity user = userRepo.findByFirebaseUid(identity.uid()).orElse(null);
        if (user == null) {
            user = userRepo.findByEmailIgnoreCase(identity.email()).orElse(null);
            // Same email is only proof of ownership once Firebase has verified it
            if (user != null && !user.isTestUser() && !identity.emailVerified()) {
                throw ApiException.conflict("An account with this email already exists. Sign in with your password instead.");
            }
        }
        if (user == null) {
            isNew = true;
            user = new UserEntity();
            user.setEmail(identity.email().toLowerCase());
            user.setFullName(identity.fullName());
            user.setFirebaseUid(identity.uid());
            user.setEmailVerified(identity.emailVerified() || identity.testUser());
            user.setPlanTier("FREE");
            user.setTestUser(identity.testUser());
            user = userRepo.save(user);
            createDefaultPreferences(user, "Asia/Kolkata", "INR");
        } else if (user.getFirebaseUid() == null) {
            if (!user.isEmailVerified()) {
                // Whoever registered this address never proved they own it, so lock them out
                user.setPasswordHash(null);
                refreshRepo.revokeAllForUser(user.getId());
            }
            user.setFirebaseUid(identity.uid());
            user.setEmailVerified(true);
            user = userRepo.save(user);
        }

        if (isNew && identity.testUser()) {
            DemoSeedPort seeder = demoSeedPort.getIfAvailable();
            if (seeder != null) {
                seeder.seedStarterDataForTestUser(user.getId());
            }
        }
        return issueSession(user, null);
    }

    @Transactional(noRollbackFor = ApiException.class) // keeps the count of wrong codes
    public void verifyEmail(VerifyEmailRequest req) {
        UserEntity user = userRepo.findByEmailIgnoreCase(req.email().trim())
                .orElseThrow(() -> ApiException.notFound("Account not found"));
        VerificationTokenEntity token = verifyRepo
                .findTopByUserIdAndTokenTypeAndUsedFalseOrderByCreatedAtDesc(user.getId(), "EMAIL_VERIFY")
                .orElseThrow(() -> ApiException.badRequest("INVALID_CODE", "No active verification code"));
        validateCode(token, req.code());
        token.setUsed(true);
        verifyRepo.save(token);
        user.setEmailVerified(true);
        userRepo.save(user);
    }

    @Transactional
    public String resendVerification(ForgotPasswordRequest req) {
        return userRepo.findByEmailIgnoreCase(req.email().trim())
                .filter(u -> !u.isEmailVerified())
                .map(u -> createVerificationCode(u, "EMAIL_VERIFY", 15))
                .orElse(null);
    }

    @Transactional
    public String forgotPassword(ForgotPasswordRequest req) {
        UserEntity user = userRepo.findByEmailIgnoreCase(req.email().trim()).orElse(null);
        if (user == null) {
            return null;
        }
        return createVerificationCode(user, "PASSWORD_RESET", 15);
    }

    @Transactional(noRollbackFor = ApiException.class) // keeps the count of wrong codes
    public void resetPassword(ResetPasswordRequest req) {
        UserEntity user = userRepo.findByEmailIgnoreCase(req.email().trim())
                .orElseThrow(() -> ApiException.badRequest("INVALID_RESET", "Invalid reset request"));
        VerificationTokenEntity token = verifyRepo
                .findTopByUserIdAndTokenTypeAndUsedFalseOrderByCreatedAtDesc(user.getId(), "PASSWORD_RESET")
                .orElseThrow(() -> ApiException.badRequest("INVALID_CODE", "No active reset code"));
        validateCode(token, req.code());
        token.setUsed(true);
        verifyRepo.save(token);
        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        userRepo.save(user);
        refreshRepo.revokeAllForUser(user.getId());
    }

    @Transactional
    public AuthResponse refresh(RefreshRequest req) {
        String hash = jwtService.sha256(req.refreshToken());
        RefreshTokenEntity existing = refreshRepo.findByTokenHash(hash)
                .orElseThrow(() -> ApiException.unauthorized("Invalid refresh token"));
        if (existing.isRevoked() || existing.getExpiresAt().isBefore(Instant.now())) {
            throw ApiException.unauthorized("Refresh token expired or revoked");
        }
        existing.setRevoked(true);
        refreshRepo.save(existing);

        UserEntity user = userRepo.findById(existing.getUserId())
                .orElseThrow(() -> ApiException.unauthorized("User not found"));
        return issueSession(user, null);
    }

    @Transactional
    public void logout(RefreshRequest req) {
        String hash = jwtService.sha256(req.refreshToken());
        refreshRepo.findByTokenHash(hash).ifPresent(token -> {
            token.setRevoked(true);
            refreshRepo.save(token);
        });
    }

    private AuthResponse issueSession(UserEntity user, String devCode) {
        String access = jwtService.createAccessToken(user.getId(), user.getEmail(), user.getPlanTier());
        String rawRefresh = jwtService.generateOpaqueToken();
        RefreshTokenEntity rt = new RefreshTokenEntity();
        rt.setUserId(user.getId());
        rt.setTokenHash(jwtService.sha256(rawRefresh));
        rt.setExpiresAt(jwtService.refreshExpiry());
        refreshRepo.save(rt);

        return new AuthResponse(
                access,
                rawRefresh,
                new UserSummary(user.getId(), user.getEmail(), user.getFullName(), user.isEmailVerified(), user.getPlanTier(), user.isTestUser()),
                devCode
        );
    }

    private void createDefaultPreferences(UserEntity user, String timezone, String currency) {
        UserPreferencesEntity prefs = new UserPreferencesEntity();
        prefs.setUserId(user.getId());
        if (timezone != null && !timezone.isBlank()) prefs.setTimezone(timezone.trim());
        if (currency != null && !currency.isBlank()) prefs.setCurrency(currency.trim().toUpperCase());
        prefsRepo.save(prefs);
    }

    private String createVerificationCode(UserEntity user, String type, int minutesValid) {
        if (verifyRepo.countByUserIdAndTokenTypeAndCreatedAtAfter(user.getId(), type, Instant.now().minus(1, ChronoUnit.HOURS)) >= 5) {
            throw ApiException.tooManyRequests("Too many codes were sent. Try again in an hour");
        }
        return deliverCode(user.getEmail(), newCode(user, type, minutesValid), minutesValid);
    }

    private String newCode(UserEntity user, String type, int minutesValid) {
        String code = String.format("%06d", random.nextInt(1_000_000));
        VerificationTokenEntity vt = new VerificationTokenEntity();
        vt.setUserId(user.getId());
        vt.setTokenType(type);
        vt.setCodeHash(jwtService.sha256(code));
        vt.setExpiresAt(Instant.now().plus(minutesValid, ChronoUnit.MINUTES));
        verifyRepo.save(vt);
        return code;
    }

    /** Emails the code. Returns it only when no mail server is set and dev codes are explicitly enabled. */
    private String deliverCode(String email, String code, int minutesValid) {
        if (mailHost.isBlank()) {
            if (!exposeDevCodes) log.warn("SMTP_HOST is not set: verification code was not delivered");
            return exposeDevCodes ? code : null;
        }
        try {
            SimpleMailMessage msg = new SimpleMailMessage();
            msg.setFrom(mailFrom);
            msg.setTo(email);
            msg.setSubject("Your LifeOS code");
            msg.setText("Your LifeOS code is " + code + ". It expires in " + minutesValid + " minutes.");
            mailSender.send(msg);
        } catch (Exception e) {
            log.error("Could not send verification email: {}", e.getMessage());
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "EMAIL_FAILED", "We could not send the email. Try again in a few minutes");
        }
        return null;
    }

    private void validateCode(VerificationTokenEntity token, String code) {
        if (token.getExpiresAt().isBefore(Instant.now())) {
            throw ApiException.badRequest("EXPIRED_CODE", "Verification code has expired");
        }
        if (token.getFailedAttempts() >= 5) {
            throw ApiException.badRequest("INVALID_CODE", "Too many wrong codes. Ask for a new one");
        }
        if (!token.getCodeHash().equals(jwtService.sha256(code.trim()))) {
            token.setFailedAttempts(token.getFailedAttempts() + 1);
            throw ApiException.badRequest("INVALID_CODE", "Invalid verification code");
        }
    }
}
