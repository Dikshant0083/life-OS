package app.lifeos.ai;

import app.lifeos.ai.AiDtos.*;
import app.lifeos.common.SecurityUtils;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/ai")
public class AiController {
    private final AiService aiService;

    public AiController(AiService aiService) {
        this.aiService = aiService;
    }

    @PostMapping("/chat")
    public ResponseEntity<ChatResponse> chat(@Valid @RequestBody ChatRequest req) {
        return ResponseEntity.ok(aiService.chat(SecurityUtils.currentUserId(), req));
    }

    @PostMapping("/proposals/{id}/confirm")
    public ResponseEntity<ProposalDto> confirm(@PathVariable UUID id, @RequestBody(required = false) ConfirmProposalRequest req) {
        return ResponseEntity.ok(aiService.confirmProposal(SecurityUtils.currentUserId(), id, req));
    }

    @PostMapping("/proposals/{id}/reject")
    public ResponseEntity<ProposalDto> reject(@PathVariable UUID id) {
        return ResponseEntity.ok(aiService.rejectProposal(SecurityUtils.currentUserId(), id));
    }

    @GetMapping("/conversations")
    public ResponseEntity<List<ConversationSummaryDto>> conversations() {
        return ResponseEntity.ok(aiService.listConversations(SecurityUtils.currentUserId()));
    }

    @GetMapping("/conversations/{id}/messages")
    public ResponseEntity<List<MessageDto>> messages(@PathVariable UUID id) {
        return ResponseEntity.ok(aiService.getMessages(SecurityUtils.currentUserId(), id));
    }
}
