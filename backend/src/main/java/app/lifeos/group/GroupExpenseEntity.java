package app.lifeos.group;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "group_expenses")
class GroupExpenseEntity {
    @Id @GeneratedValue(strategy = GenerationType.UUID) UUID id;
    UUID groupId;
    UUID paidBy;
    String title;
    BigDecimal amount;
    LocalDate spentOn;
    boolean settlement; // one member paying another back
    Instant createdAt = Instant.now();
}
