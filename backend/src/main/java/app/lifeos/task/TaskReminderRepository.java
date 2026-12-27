package app.lifeos.task;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface TaskReminderRepository extends JpaRepository<TaskReminderEntity, UUID> {
    @Query("select r from TaskReminderEntity r where r.sent = false and r.remindAt < ?2 and r.taskId in (select t.id from TaskEntity t where t.userId = ?1)")
    List<TaskReminderEntity> findDue(UUID userId, Instant cutoff);

    List<TaskReminderEntity> findByTaskIdInAndSentFalse(Collection<UUID> taskIds);
    void deleteByTaskId(UUID taskId);
}
