package app.lifeos.ai;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class AiDtos {
    private AiDtos() {}

    public record ChatRequest(
            UUID conversationId,
            @NotBlank @Size(max = 1000) String message
    ) {}

    public record ProposalDto(
            UUID id,
            String actionType,
            String summaryText,
            String status,
            Map<String, Object> payload
    ) {}

    public record ChatResponse(
            UUID conversationId,
            String assistantReply,
            boolean needsClarification,
            List<String> quickReplies,
            List<ProposalDto> proposals,
            int remainingDailyPrompts
    ) {}

    public record ConfirmProposalRequest(Map<String, Object> overrides) {}

    public record MessageDto(UUID id, String role, String content, Instant createdAt) {}
    public record ConversationSummaryDto(UUID id, String title, Instant createdAt) {}
}
