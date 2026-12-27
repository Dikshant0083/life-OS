package app.lifeos.day;

import app.lifeos.task.TaskService;
import jakarta.validation.constraints.*;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;
import java.util.stream.Stream;

interface DayNoteRepository extends JpaRepository<DayNoteEntity, UUID> {
    Optional<DayNoteEntity> findByUserIdAndNotedOn(UUID userId, LocalDate notedOn);
    List<DayNoteEntity> findByUserIdOrderByNotedOnDesc(UUID userId);
}

/** The morning plan (up to three top tasks) and the night review of one day. */
@Service
public class DayNoteService {
    private final DayNoteRepository repo;
    private final TaskService taskService;

    DayNoteService(DayNoteRepository repo, TaskService taskService) {
        this.repo = repo;
        this.taskService = taskService;
    }

    public record DayNoteDto(
            LocalDate day,
            @NotNull @Size(max = 3) List<@NotNull UUID> topTaskIds,
            @Pattern(regexp = "GREAT|OKAY|HARD") String mood,
            @Size(max = 1000) String note
    ) {}

    @Transactional(readOnly = true)
    public DayNoteDto today(UUID userId) {
        LocalDate today = LocalDate.now(taskService.userZone(userId));
        return repo.findByUserIdAndNotedOn(userId, today).map(DayNoteService::toDto)
                .orElse(new DayNoteDto(today, List.of(), null, null));
    }

    @Transactional
    public DayNoteDto saveToday(UUID userId, DayNoteDto req) {
        LocalDate today = LocalDate.now(taskService.userZone(userId));
        DayNoteEntity e = repo.findByUserIdAndNotedOn(userId, today).orElseGet(DayNoteEntity::new);
        e.userId = userId;
        e.notedOn = today;
        e.topTaskIds = req.topTaskIds().stream().map(UUID::toString).collect(Collectors.joining(","));
        e.mood = req.mood();
        e.note = req.note() == null || req.note().isBlank() ? null : req.note().trim();
        return toDto(repo.save(e));
    }

    @Transactional(readOnly = true)
    public List<DayNoteDto> listAll(UUID userId) {
        return repo.findByUserIdOrderByNotedOnDesc(userId).stream().map(DayNoteService::toDto).toList();
    }

    private static DayNoteDto toDto(DayNoteEntity e) {
        List<UUID> ids = Stream.of(Objects.requireNonNullElse(e.topTaskIds, "").split(","))
                .filter(s -> !s.isEmpty()).map(UUID::fromString).toList();
        return new DayNoteDto(e.notedOn, ids, e.mood, e.note);
    }
}
