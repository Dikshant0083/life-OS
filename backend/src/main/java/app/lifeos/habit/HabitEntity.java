package app.lifeos.habit;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "habits")
class HabitEntity {
    @Id @GeneratedValue(strategy = GenerationType.UUID) UUID id;
    UUID userId;
    String name;
    Instant createdAt = Instant.now();
}
