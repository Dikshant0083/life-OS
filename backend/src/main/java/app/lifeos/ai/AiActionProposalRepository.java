package app.lifeos.ai;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AiActionProposalRepository extends JpaRepository<AiActionProposalEntity, UUID> {
    Optional<AiActionProposalEntity> findByIdAndUserId(UUID id, UUID userId);
    List<AiActionProposalEntity> findByConversationIdOrderByCreatedAtDesc(UUID conversationId);
}
