package app.lifeos.task;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;

public interface RecurrenceRuleRepository extends JpaRepository<RecurrenceRuleEntity, UUID> {}
