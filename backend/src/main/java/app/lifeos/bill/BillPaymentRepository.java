package app.lifeos.bill;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface BillPaymentRepository extends JpaRepository<BillPaymentEntity, UUID> {
    List<BillPaymentEntity> findByBillIdAndUserIdOrderByPaidAtDesc(UUID billId, UUID userId);
    List<BillPaymentEntity> findByUserIdOrderByPaidAtDesc(UUID userId);
}
