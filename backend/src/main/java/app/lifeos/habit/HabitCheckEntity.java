package app.lifeos.habit;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "habit_checks")
class HabitCheckEntity {
    @Id @GeneratedValue(strategy = GenerationType.UUID) UUID id;
    UUID habitId;
    LocalDate checkedOn;
}
