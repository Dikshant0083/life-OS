package app.lifeos.expense;

import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ExpenseRepository extends JpaRepository<ExpenseEntity, UUID> {
    List<ExpenseEntity> findByUserIdOrderBySpentOnDescCreatedAtDesc(UUID userId);
    List<ExpenseEntity> findByUserIdAndSpentOnBetweenOrderBySpentOnDescCreatedAtDesc(UUID userId, LocalDate from, LocalDate to);
    Optional<ExpenseEntity> findByUserIdAndSourceRef(UUID userId, String sourceRef);
    Optional<ExpenseEntity> findByIdAndUserId(UUID id, UUID userId);
}
