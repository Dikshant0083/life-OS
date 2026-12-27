package app.lifeos.group;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface GroupRepository extends JpaRepository<GroupEntity, UUID> {
    String JOINED = "select g from GroupEntity g where g.id in (select m.groupId from MemberEntity m where m.userId = ?1)";

    @Query(JOINED + " order by g.createdAt desc")
    List<GroupEntity> findJoined(UUID userId);

    @Query(JOINED + " and g.startDate in ?2")
    List<GroupEntity> findJoinedStartingOn(UUID userId, Collection<LocalDate> days);

    @Query(JOINED + " and g.id = ?2")
    Optional<GroupEntity> findJoinedById(UUID userId, UUID id);

    List<GroupEntity> findByUserId(UUID ownerId);
}

interface MemberRepository extends JpaRepository<MemberEntity, UUID> {
    List<MemberEntity> findByGroupIdOrderByCreatedAt(UUID groupId);
    Optional<MemberEntity> findByIdAndGroupId(UUID id, UUID groupId);
    Optional<MemberEntity> findByInviteCode(String inviteCode);
    boolean existsByGroupIdAndUserId(UUID groupId, UUID userId);
}

interface GroupExpenseRepository extends JpaRepository<GroupExpenseEntity, UUID> {
    List<GroupExpenseEntity> findByGroupIdOrderBySpentOnDescCreatedAtDesc(UUID groupId);
    Optional<GroupExpenseEntity> findByIdAndGroupId(UUID id, UUID groupId);
    boolean existsByPaidBy(UUID memberId);
}

interface ShareRepository extends JpaRepository<ShareEntity, UUID> {
    List<ShareEntity> findByExpenseIdIn(Collection<UUID> expenseIds);
    boolean existsByMemberId(UUID memberId);
}

interface TripItemRepository extends JpaRepository<TripItemEntity, UUID> {
    List<TripItemEntity> findByGroupIdOrderByCreatedAt(UUID groupId);
    Optional<TripItemEntity> findByIdAndGroupId(UUID id, UUID groupId);
}
