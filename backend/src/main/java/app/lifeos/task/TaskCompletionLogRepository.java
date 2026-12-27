package app.lifeos.task;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface TaskCompletionLogRepository extends JpaRepository<TaskCompletionLogEntity, UUID> {
    List<TaskCompletionLogEntity> findByUserIdOrderByCompletedAtDesc(UUID userId);
}
