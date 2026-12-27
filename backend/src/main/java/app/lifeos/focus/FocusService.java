package app.lifeos.focus;

import jakarta.validation.constraints.*;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

interface FocusSessionRepository extends JpaRepository<FocusSessionEntity, UUID> {
    List<FocusSessionEntity> findByUserIdAndFinishedAtGreaterThanEqualOrderByFinishedAtDesc(UUID userId, Instant since);
}

@Service
public class FocusService {
    private final FocusSessionRepository repo;

    FocusService(FocusSessionRepository repo) {
        this.repo = repo;
    }

    public record FocusRequest(@NotBlank @Size(max = 200) String title, @Min(1) @Max(600) int minutes) {}
    public record FocusResponse(UUID id, String title, int minutes, Instant finishedAt) {}

    public List<FocusResponse> since(UUID userId, Instant since) {
        return repo.findByUserIdAndFinishedAtGreaterThanEqualOrderByFinishedAtDesc(userId, since).stream()
                .map(FocusService::toResponse).toList();
    }

    public FocusResponse add(UUID userId, FocusRequest req) {
        FocusSessionEntity e = new FocusSessionEntity();
        e.userId = userId;
        e.title = req.title().trim();
        e.minutes = req.minutes();
        return toResponse(repo.save(e));
    }

    private static FocusResponse toResponse(FocusSessionEntity e) {
        return new FocusResponse(e.id, e.title, e.minutes, e.finishedAt);
    }
}
