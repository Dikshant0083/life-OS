package app.lifeos.task;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CategoryRepository extends JpaRepository<CategoryEntity, UUID> {
    @Query("select c from CategoryEntity c where c.system = true or c.userId = :userId order by c.system desc, c.name asc")
    List<CategoryEntity> findAvailableForUser(UUID userId);

    Optional<CategoryEntity> findByNameIgnoreCaseAndSystemTrue(String name);

    @Query("select count(c) > 0 from CategoryEntity c where c.id = :id and (c.system = true or c.userId = :userId)")
    boolean isAvailable(UUID id, UUID userId);
}
