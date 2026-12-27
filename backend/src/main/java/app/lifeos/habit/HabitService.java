package app.lifeos.habit;

import app.lifeos.common.ApiException;
import app.lifeos.task.TaskService;
import jakarta.validation.constraints.*;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

interface HabitRepository extends JpaRepository<HabitEntity, UUID> {
    List<HabitEntity> findByUserIdOrderByCreatedAt(UUID userId);
    Optional<HabitEntity> findByIdAndUserId(UUID id, UUID userId);
}

interface HabitCheckRepository extends JpaRepository<HabitCheckEntity, UUID> {
    List<HabitCheckEntity> findByHabitIdIn(Collection<UUID> habitIds);
    Optional<HabitCheckEntity> findByHabitIdAndCheckedOn(UUID habitId, LocalDate checkedOn);
}

@Service
public class HabitService {
    private final HabitRepository habitRepo;
    private final HabitCheckRepository checkRepo;
    private final TaskService taskService;

    HabitService(HabitRepository habitRepo, HabitCheckRepository checkRepo, TaskService taskService) {
        this.habitRepo = habitRepo;
        this.checkRepo = checkRepo;
        this.taskService = taskService;
    }

    public record HabitRequest(@NotBlank @Size(max = 80) String name) {}
    public record CheckRequest(@NotNull LocalDate day, boolean done) {}
    public record HabitResponse(UUID id, String name, int streak, List<LocalDate> doneDays) {}

    @Transactional(readOnly = true)
    public List<HabitResponse> list(UUID userId) {
        LocalDate today = LocalDate.now(taskService.userZone(userId));
        List<HabitEntity> habits = habitRepo.findByUserIdOrderByCreatedAt(userId);
        Map<UUID, Set<LocalDate>> done = checkRepo.findByHabitIdIn(habits.stream().map(h -> h.id).toList()).stream()
                .collect(Collectors.groupingBy(c -> c.habitId, Collectors.mapping(c -> c.checkedOn, Collectors.toSet())));
        return habits.stream().map(h -> {
            Set<LocalDate> days = done.getOrDefault(h.id, Set.of());
            return new HabitResponse(h.id, h.name, streak(days, today), days.stream().sorted().toList());
        }).toList();
    }

    @Transactional
    public List<HabitResponse> create(UUID userId, HabitRequest req) {
        HabitEntity h = new HabitEntity();
        h.userId = userId;
        h.name = req.name().trim();
        habitRepo.save(h);
        return list(userId);
    }

    @Transactional
    public List<HabitResponse> check(UUID userId, UUID habitId, CheckRequest req) {
        find(userId, habitId);
        if (req.day().isAfter(LocalDate.now(taskService.userZone(userId)))) {
            throw ApiException.badRequest("FUTURE_DAY", "You can only tick today or a past day");
        }
        Optional<HabitCheckEntity> existing = checkRepo.findByHabitIdAndCheckedOn(habitId, req.day());
        if (req.done() && existing.isEmpty()) {
            HabitCheckEntity c = new HabitCheckEntity();
            c.habitId = habitId;
            c.checkedOn = req.day();
            checkRepo.save(c);
        } else if (!req.done()) {
            existing.ifPresent(checkRepo::delete);
        }
        return list(userId);
    }

    @Transactional
    public void delete(UUID userId, UUID habitId) {
        habitRepo.delete(find(userId, habitId));
    }

    /** Days in a row up to today; today not being ticked yet does not break it. */
    static int streak(Set<LocalDate> days, LocalDate today) {
        LocalDate day = days.contains(today) ? today : today.minusDays(1);
        int n = 0;
        while (days.contains(day.minusDays(n))) n++;
        return n;
    }

    private HabitEntity find(UUID userId, UUID habitId) {
        return habitRepo.findByIdAndUserId(habitId, userId).orElseThrow(() -> ApiException.notFound("Habit not found"));
    }
}
