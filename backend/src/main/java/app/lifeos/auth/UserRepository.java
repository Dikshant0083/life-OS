package app.lifeos.auth;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<UserEntity, UUID> {
    Optional<UserEntity> findByEmail(String email);
    Optional<UserEntity> findByFirebaseUid(String firebaseUid);
    boolean existsByEmail(String email);

    // Emails are always saved in lower case. Comparing them that way lets the database use its index on email.
    default Optional<UserEntity> findByEmailIgnoreCase(String email) { return findByEmail(email.toLowerCase()); }
    default boolean existsByEmailIgnoreCase(String email) { return existsByEmail(email.toLowerCase()); }
}
