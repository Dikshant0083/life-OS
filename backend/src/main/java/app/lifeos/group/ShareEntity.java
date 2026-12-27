package app.lifeos.group;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "group_shares")
class ShareEntity {
    @Id @GeneratedValue(strategy = GenerationType.UUID) UUID id;
    UUID expenseId;
    UUID memberId;
    BigDecimal amount;
}
