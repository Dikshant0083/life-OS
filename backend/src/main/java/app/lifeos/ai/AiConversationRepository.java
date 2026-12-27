package app.lifeos.ai;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AiConversationRepository extends JpaRepository<AiConversationEntity, UUID> {
    List<AiConversationEntity> findByUserIdOrderByCreatedAtDesc(UUID userId);
    Optional<AiConversationEntity> findByIdAndUserId(UUID id, UUID userId);
}
