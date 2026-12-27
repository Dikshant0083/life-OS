package app.lifeos.task;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TaskRepository extends JpaRepository<TaskEntity, UUID> {
    Page<TaskEntity> findByUserIdOrderByDueAtAscCreatedAtDesc(UUID userId, Pageable pageable);
    List<TaskEntity> findByUserIdOrderByDueAtAscCreatedAtDesc(UUID userId);
    Optional<TaskEntity> findByIdAndUserId(UUID id, UUID userId);
    boolean existsByRecurrenceRuleIdAndOccurrenceDate(UUID recurrenceRuleId, LocalDate occurrenceDate);
}
