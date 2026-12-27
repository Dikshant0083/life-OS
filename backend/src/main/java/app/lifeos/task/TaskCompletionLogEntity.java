package app.lifeos.task;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "task_completion_logs")
public class TaskCompletionLogEntity {
    @Id
    private UUID id;

    @Column(name = "task_id", nullable = false)
    private UUID taskId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "completed_at", nullable = false)
    private Instant completedAt;

    @Column(name = "focused_minutes", nullable = false)
    private int focusedMinutes;

    @PrePersist
    void prePersist() {
        if (id == null) id = UUID.randomUUID();
        if (completedAt == null) completedAt = Instant.now();
    }

    public UUID getId() { return id; }
    public UUID getTaskId() { return taskId; }
    public void setTaskId(UUID taskId) { this.taskId = taskId; }
    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }
    public Instant getCompletedAt() { return completedAt; }
    public int getFocusedMinutes() { return focusedMinutes; }
    public void setFocusedMinutes(int focusedMinutes) { this.focusedMinutes = focusedMinutes; }
}
