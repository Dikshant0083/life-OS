package app.lifeos.auth;

import org.springframework.data.jpa.repository.JpaRepository;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface VerificationTokenRepository extends JpaRepository<VerificationTokenEntity, UUID> {
    Optional<VerificationTokenEntity> findTopByUserIdAndTokenTypeAndUsedFalseOrderByCreatedAtDesc(UUID userId, String tokenType);
    long countByUserIdAndTokenTypeAndCreatedAtAfter(UUID userId, String tokenType, Instant since);
}
