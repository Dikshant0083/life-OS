package app.lifeos.task;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public final class TaskDtos {
    private TaskDtos() {}

    public record RecurrenceInput(
            @NotBlank @Pattern(regexp = "DAILY|WEEKLY|MONTHLY|YEARLY|CUSTOM_INTERVAL|WEEKDAYS") String frequency,
            Integer intervalValue,
            String weekdaysCsv,
            Integer dayOfMonth,
            LocalDate endDate
    ) {}

    public record CreateTaskRequest(
            @NotBlank @Size(max = 200) String title,
            String description,
            @Pattern(regexp = "LOW|MEDIUM|HIGH|URGENT") String priority,
            UUID categoryId,
            String categoryName,
            Instant dueAt,
            Instant scheduledStartAt,
            Integer durationMinutes,
            Instant remindAt,
            RecurrenceInput recurrence
    ) {}

    public record UpdateTaskRequest(
            @Size(min = 1, max = 200) String title,
            String description,
            @Pattern(regexp = "LOW|MEDIUM|HIGH|URGENT") String priority,
            UUID categoryId,
            String categoryName,
            Instant dueAt,
            Instant scheduledStartAt,
            Integer durationMinutes,
            Instant remindAt
    ) {}

    public record CompleteTaskRequest(Integer focusedMinutes) {}

    public record CategoryDto(UUID id, String name, String icon, String colorHex, boolean system) {}

    public record CreateCategoryRequest(
            @NotBlank @Size(max = 60) String name,
            String icon,
            String colorHex
    ) {}

    public record RecurrenceDto(
            UUID id,
            String frequency,
            int intervalValue,
            String weekdaysCsv,
            Integer dayOfMonth,
            LocalDate endDate
    ) {}

    public record TaskResponse(
            UUID id,
            String title,
            String description,
            String priority,
            String status,
            CategoryDto category,
            RecurrenceDto recurrence,
            Instant dueAt,
            Instant scheduledStartAt,
            Integer durationMinutes,
            LocalDate occurrenceDate,
            Instant completedAt,
            Instant createdAt
    ) {}
}
