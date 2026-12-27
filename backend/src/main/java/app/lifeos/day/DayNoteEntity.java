package app.lifeos.day;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "day_notes")
class DayNoteEntity {
    @Id @GeneratedValue(strategy = GenerationType.UUID) UUID id;
    UUID userId;
    LocalDate notedOn;
    String topTaskIds; // comma separated
    String mood;
    String note;
}
