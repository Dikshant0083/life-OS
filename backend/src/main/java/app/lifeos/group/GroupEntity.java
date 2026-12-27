package app.lifeos.group;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "friend_groups")
class GroupEntity {
    @Id @GeneratedValue(strategy = GenerationType.UUID) UUID id;
    UUID userId;
    String name;
    String destination;
    LocalDate startDate; // null for a plain split group
    LocalDate endDate;
    String currency;
    Instant createdAt = Instant.now();
}
