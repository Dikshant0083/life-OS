package app.lifeos.task;

import app.lifeos.auth.UserPreferencesEntity;
import app.lifeos.auth.UserPreferencesRepository;
import app.lifeos.common.ApiException;
import app.lifeos.task.TaskDtos.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class TaskService {
    private final TaskRepository taskRepo;
    private final CategoryRepository categoryRepo;
    private final RecurrenceRuleRepository recurrenceRepo;
    private final TaskCompletionLogRepository logRepo;
    private final TaskReminderRepository reminderRepo;
    private final UserPreferencesRepository prefsRepo;
    private final RecurrenceEngine recurrenceEngine;

    public TaskService(
            TaskRepository taskRepo,
            CategoryRepository categoryRepo,
            RecurrenceRuleRepository recurrenceRepo,
            TaskCompletionLogRepository logRepo,
            TaskReminderRepository reminderRepo,
            UserPreferencesRepository prefsRepo,
            RecurrenceEngine recurrenceEngine
    ) {
        this.taskRepo = taskRepo;
        this.categoryRepo = categoryRepo;
        this.recurrenceRepo = recurrenceRepo;
        this.logRepo = logRepo;
        this.reminderRepo = reminderRepo;
        this.prefsRepo = prefsRepo;
        this.recurrenceEngine = recurrenceEngine;
    }

    @Transactional(readOnly = true)
    public List<TaskResponse> listTasks(UUID userId, String filter, UUID categoryId, String priority, String query) {
        ZoneId zone = userZone(userId);
        LocalDate today = LocalDate.now(zone);
        List<TaskEntity> all = taskRepo.findByUserIdOrderByDueAtAscCreatedAtDesc(userId);
        Map<UUID, CategoryEntity> catMap = categoryRepo.findAvailableForUser(userId).stream()
                .collect(Collectors.toMap(CategoryEntity::getId, Function.identity(), (a, b) -> a));
        Map<UUID, RecurrenceRuleEntity> recMap = loadRules(all);

        String q = query != null ? query.trim().toLowerCase() : "";
        return all.stream()
                .filter(t -> matchesFilter(t, filter, zone, today))
                .filter(t -> categoryId == null || categoryId.equals(t.getCategoryId()))
                .filter(t -> priority == null || priority.isBlank() || priority.equalsIgnoreCase(t.getPriority()))
                .filter(t -> q.isEmpty() || t.getTitle().toLowerCase().contains(q)
                        || (t.getDescription() != null && t.getDescription().toLowerCase().contains(q)))
                .map(t -> toResponse(t, catMap.get(t.getCategoryId()), recMap.get(t.getRecurrenceRuleId())))
                .toList();
    }

    @Transactional
    public TaskResponse createTask(UUID userId, CreateTaskRequest req) {
        ZoneId zone = userZone(userId);
        UUID categoryId = resolveCategoryId(userId, req.categoryId(), req.categoryName());

        RecurrenceRuleEntity rule = null;
        if (req.recurrence() != null) {
            rule = new RecurrenceRuleEntity();
            rule.setUserId(userId);
            rule.setFrequency(req.recurrence().frequency().toUpperCase());
            rule.setIntervalValue(req.recurrence().intervalValue() != null ? Math.max(1, req.recurrence().intervalValue()) : 1);
            rule.setWeekdaysCsv(req.recurrence().weekdaysCsv());
            rule.setDayOfMonth(req.recurrence().dayOfMonth());
            rule.setEndDate(req.recurrence().endDate());
            rule = recurrenceRepo.save(rule);
        }

        TaskEntity task = new TaskEntity();
        task.setUserId(userId);
        task.setCategoryId(categoryId);
        task.setTitle(req.title().trim());
        task.setDescription(req.description());
        task.setPriority(req.priority() != null ? req.priority().toUpperCase() : "MEDIUM");
        task.setStatus("PENDING");
        task.setDueAt(req.dueAt());
        task.setScheduledStartAt(req.scheduledStartAt());
        task.setDurationMinutes(req.durationMinutes());
        if (rule != null) {
            task.setRecurrenceRuleId(rule.getId());
            LocalDate occDate = req.dueAt() != null ? req.dueAt().atZone(zone).toLocalDate() : LocalDate.now(zone);
            task.setOccurrenceDate(occDate);
            if (task.getDueAt() == null) {
                task.setDueAt(occDate.atTime(18, 0).atZone(zone).toInstant());
            }
        }
        task = taskRepo.save(task);

        scheduleReminder(task, req.remindAt());

        CategoryEntity cat = categoryId != null ? categoryRepo.findById(categoryId).orElse(null) : null;
        return toResponse(task, cat, rule);
    }

    @Transactional
    public TaskResponse updateTask(UUID userId, UUID taskId, UpdateTaskRequest req) {
        TaskEntity task = taskRepo.findByIdAndUserId(taskId, userId)
                .orElseThrow(() -> ApiException.notFound("Task not found"));
        if (req.title() != null) task.setTitle(req.title().trim());
        if (req.description() != null) task.setDescription(req.description());
        if (req.priority() != null) task.setPriority(req.priority().toUpperCase());
        if (req.categoryId() != null || req.categoryName() != null) {
            task.setCategoryId(resolveCategoryId(userId, req.categoryId(), req.categoryName()));
        }
        if (req.dueAt() != null) task.setDueAt(req.dueAt());
        if (req.scheduledStartAt() != null) task.setScheduledStartAt(req.scheduledStartAt());
        if (req.durationMinutes() != null) task.setDurationMinutes(req.durationMinutes());
        task = taskRepo.save(task);

        if (req.remindAt() != null || req.dueAt() != null) {
            reminderRepo.deleteByTaskId(task.getId());
            scheduleReminder(task, req.remindAt());
        }
        CategoryEntity cat = task.getCategoryId() != null ? categoryRepo.findById(task.getCategoryId()).orElse(null) : null;
        RecurrenceRuleEntity rule = task.getRecurrenceRuleId() != null ? recurrenceRepo.findById(task.getRecurrenceRuleId()).orElse(null) : null;
        return toResponse(task, cat, rule);
    }

    @Transactional
    public TaskResponse completeTask(UUID userId, UUID taskId, CompleteTaskRequest req) {
        TaskEntity task = taskRepo.findByIdAndUserId(taskId, userId)
                .orElseThrow(() -> ApiException.notFound("Task not found"));
        if ("COMPLETED".equals(task.getStatus())) {
            CategoryEntity cat = task.getCategoryId() != null ? categoryRepo.findById(task.getCategoryId()).orElse(null) : null;
            RecurrenceRuleEntity rule = task.getRecurrenceRuleId() != null ? recurrenceRepo.findById(task.getRecurrenceRuleId()).orElse(null) : null;
            return toResponse(task, cat, rule);
        }

        Instant now = Instant.now();
        task.setStatus("COMPLETED");
        task.setCompletedAt(now);
        task = taskRepo.save(task);

        TaskCompletionLogEntity log = new TaskCompletionLogEntity();
        log.setTaskId(task.getId());
        log.setUserId(userId);
        log.setFocusedMinutes(req != null && req.focusedMinutes() != null ? Math.max(0, req.focusedMinutes()) : 0);
        logRepo.save(log);

        if (task.getRecurrenceRuleId() != null) {
            spawnNextOccurrenceSafely(userId, task);
        }

        CategoryEntity cat = task.getCategoryId() != null ? categoryRepo.findById(task.getCategoryId()).orElse(null) : null;
        RecurrenceRuleEntity rule = task.getRecurrenceRuleId() != null ? recurrenceRepo.findById(task.getRecurrenceRuleId()).orElse(null) : null;
        return toResponse(task, cat, rule);
    }

    @Transactional
    public void deleteTask(UUID userId, UUID taskId) {
        TaskEntity task = taskRepo.findByIdAndUserId(taskId, userId)
                .orElseThrow(() -> ApiException.notFound("Task not found"));
        taskRepo.delete(task);
    }

    @Transactional(readOnly = true)
    public List<CategoryDto> listCategories(UUID userId) {
        return categoryRepo.findAvailableForUser(userId).stream()
                .map(c -> new CategoryDto(c.getId(), c.getName(), c.getIcon(), c.getColorHex(), c.isSystem()))
                .toList();
    }

    @Transactional
    public CategoryDto createCategory(UUID userId, CreateCategoryRequest req) {
        if (categoryRepo.findAvailableForUser(userId).stream().anyMatch(c -> c.getName().equalsIgnoreCase(req.name().trim()))) {
            throw ApiException.conflict("You already have a category with this name");
        }
        CategoryEntity cat = new CategoryEntity();
        cat.setUserId(userId);
        cat.setName(req.name().trim());
        cat.setIcon(req.icon() != null && !req.icon().isBlank() ? req.icon().trim() : "tag");
        cat.setColorHex(req.colorHex() != null && !req.colorHex().isBlank() ? req.colorHex().trim() : "#5B5CE6");
        cat.setSystem(false);
        cat = categoryRepo.save(cat);
        return new CategoryDto(cat.getId(), cat.getName(), cat.getIcon(), cat.getColorHex(), false);
    }

    private void spawnNextOccurrenceSafely(UUID userId, TaskEntity completed) {
        RecurrenceRuleEntity rule = recurrenceRepo.findById(completed.getRecurrenceRuleId()).orElse(null);
        if (rule == null || !rule.isActive()) return;

        ZoneId zone = userZone(userId);
        LocalDate baseDate = completed.getOccurrenceDate() != null
                ? completed.getOccurrenceDate()
                : (completed.getDueAt() != null ? completed.getDueAt().atZone(zone).toLocalDate() : LocalDate.now(zone));
        LocalDate nextDate = recurrenceEngine.nextOccurrence(rule, baseDate);
        if (nextDate == null) return;

        // Idempotent guard preventing duplicate occurrences
        if (taskRepo.existsByRecurrenceRuleIdAndOccurrenceDate(rule.getId(), nextDate)) {
            return;
        }

        TaskEntity next = new TaskEntity();
        next.setUserId(userId);
        next.setCategoryId(completed.getCategoryId());
        next.setRecurrenceRuleId(rule.getId());
        next.setTitle(completed.getTitle());
        next.setDescription(completed.getDescription());
        next.setPriority(completed.getPriority());
        next.setStatus("PENDING");
        next.setOccurrenceDate(nextDate);
        next.setDurationMinutes(completed.getDurationMinutes());

        if (completed.getDueAt() != null) {
            LocalTime dueTime = completed.getDueAt().atZone(zone).toLocalTime();
            next.setDueAt(nextDate.atTime(dueTime).atZone(zone).toInstant());
        } else {
            next.setDueAt(nextDate.atTime(18, 0).atZone(zone).toInstant());
        }
        if (completed.getScheduledStartAt() != null) {
            LocalTime startTime = completed.getScheduledStartAt().atZone(zone).toLocalTime();
            next.setScheduledStartAt(nextDate.atTime(startTime).atZone(zone).toInstant());
        }
        scheduleReminder(taskRepo.save(next), null);
    }

    /** Reminds at the requested time, or when the task is due. */
    private void scheduleReminder(TaskEntity task, Instant requested) {
        Instant at = requested != null ? requested : task.getDueAt();
        if (at == null || at.isBefore(Instant.now())) return;
        TaskReminderEntity reminder = new TaskReminderEntity();
        reminder.setTaskId(task.getId());
        reminder.setRemindAt(at);
        reminderRepo.save(reminder);
    }

    private UUID resolveCategoryId(UUID userId, UUID explicitId, String categoryName) {
        if (explicitId != null) {
            if (!categoryRepo.isAvailable(explicitId, userId)) throw ApiException.notFound("Category not found");
            return explicitId;
        }
        if (categoryName != null && !categoryName.isBlank()) {
            return categoryRepo.findAvailableForUser(userId).stream()
                    .filter(c -> c.getName().equalsIgnoreCase(categoryName.trim()))
                    .map(CategoryEntity::getId)
                    .findFirst().orElse(null);
        }
        return categoryRepo.findByNameIgnoreCaseAndSystemTrue("Personal")
                .map(CategoryEntity::getId)
                .orElse(null);
    }

    private boolean matchesFilter(TaskEntity t, String filter, ZoneId zone, LocalDate today) {
        if (filter == null || filter.isBlank() || "ALL".equalsIgnoreCase(filter)) return true;
        if ("COMPLETED".equalsIgnoreCase(filter)) return "COMPLETED".equals(t.getStatus());

        LocalDate dueDate = t.getDueAt() != null ? t.getDueAt().atZone(zone).toLocalDate() : null;
        return switch (filter.toUpperCase()) {
            case "TODAY" -> (dueDate == null || !dueDate.isAfter(today)) && ("PENDING".equals(t.getStatus()) || (t.getCompletedAt() != null && t.getCompletedAt().atZone(zone).toLocalDate().equals(today)));
            case "OVERDUE" -> "PENDING".equals(t.getStatus()) && dueDate != null && dueDate.isBefore(today);
            case "UPCOMING" -> "PENDING".equals(t.getStatus()) && dueDate != null && dueDate.isAfter(today);
            default -> true;
        };
    }

    private Map<UUID, RecurrenceRuleEntity> loadRules(List<TaskEntity> tasks) {
        Set<UUID> ids = tasks.stream().map(TaskEntity::getRecurrenceRuleId).filter(Objects::nonNull).collect(Collectors.toSet());
        return recurrenceRepo.findAllById(ids).stream().collect(Collectors.toMap(RecurrenceRuleEntity::getId, Function.identity()));
    }

    public ZoneId userZone(UUID userId) {
        return prefsRepo.findById(userId)
                .map(UserPreferencesEntity::getTimezone)
                .map(tz -> {
                    try { return ZoneId.of(tz); } catch (Exception e) { return ZoneId.of("Asia/Kolkata"); }
                })
                .orElse(ZoneId.of("Asia/Kolkata"));
    }

    private TaskResponse toResponse(TaskEntity t, CategoryEntity c, RecurrenceRuleEntity r) {
        CategoryDto cDto = c != null ? new CategoryDto(c.getId(), c.getName(), c.getIcon(), c.getColorHex(), c.isSystem()) : null;
        RecurrenceDto rDto = r != null ? new RecurrenceDto(r.getId(), r.getFrequency(), r.getIntervalValue(), r.getWeekdaysCsv(), r.getDayOfMonth(), r.getEndDate()) : null;
        return new TaskResponse(
                t.getId(), t.getTitle(), t.getDescription(), t.getPriority(), t.getStatus(),
                cDto, rDto, t.getDueAt(), t.getScheduledStartAt(), t.getDurationMinutes(),
                t.getOccurrenceDate(), t.getCompletedAt(), t.getCreatedAt()
        );
    }
}
