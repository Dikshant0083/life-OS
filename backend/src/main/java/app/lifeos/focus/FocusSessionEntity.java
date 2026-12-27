package app.lifeos.focus;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "focus_sessions")
class FocusSessionEntity {
    @Id @GeneratedValue(strategy = GenerationType.UUID) UUID id;
    UUID userId;
    String title;
    int minutes;
    Instant finishedAt = Instant.now();
}
