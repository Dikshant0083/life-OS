package app.lifeos.group;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "trip_items")
class TripItemEntity {
    @Id @GeneratedValue(strategy = GenerationType.UUID) UUID id;
    UUID groupId;
    String kind; // PLAN, PACK
    String title;
    LocalDate plannedOn;
    boolean done;
    Instant createdAt = Instant.now();
}
