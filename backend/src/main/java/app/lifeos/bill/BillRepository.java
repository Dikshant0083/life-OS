package app.lifeos.bill;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BillRepository extends JpaRepository<BillEntity, UUID> {
    List<BillEntity> findByUserIdOrderByDueDateAsc(UUID userId);
    Optional<BillEntity> findByIdAndUserId(UUID id, UUID userId);
}
