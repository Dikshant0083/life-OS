package app.lifeos.bill;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "bill_files")
class BillFileEntity {
    @Id @GeneratedValue(strategy = GenerationType.UUID) UUID id;
    UUID billId;
    String contentType;
    byte[] data;
    Instant createdAt = Instant.now();
}
