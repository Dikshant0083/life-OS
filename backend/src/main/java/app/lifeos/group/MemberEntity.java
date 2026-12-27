package app.lifeos.group;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "group_members")
class MemberEntity {
    @Id @GeneratedValue(strategy = GenerationType.UUID) UUID id;
    UUID groupId;
    String name;
    String upiId;
    UUID userId; // null until this person joins with their own account
    String inviteCode;
    Instant createdAt = Instant.now();
}
