package app.lifeos.ai;

import org.springframework.data.jpa.repository.JpaRepository;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface AiMessageRepository extends JpaRepository<AiMessageEntity, UUID> {
    List<AiMessageEntity> findByConversationIdOrderByCreatedAtAsc(UUID conversationId);
    long countByUserIdAndRoleAndCreatedAtAfter(UUID userId, String role, Instant after);
}
