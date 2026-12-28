package app.lifeos.group;

import app.lifeos.auth.UserPreferencesEntity;
import app.lifeos.auth.UserPreferencesRepository;
import app.lifeos.auth.UserRepository;
import app.lifeos.common.ApiException;
import app.lifeos.group.GroupDtos.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
public class GroupService {
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I, O, 0 or 1

    private final GroupRepository groupRepo;
    private final MemberRepository memberRepo;
    private final GroupExpenseRepository expenseRepo;
    private final ShareRepository shareRepo;
    private final TripItemRepository itemRepo;
    private final UserPreferencesRepository prefsRepo;
    private final UserRepository userRepo;

    GroupService(GroupRepository groupRepo, MemberRepository memberRepo, GroupExpenseRepository expenseRepo,
                 ShareRepository shareRepo, TripItemRepository itemRepo, UserPreferencesRepository prefsRepo, UserRepository userRepo) {
        this.groupRepo = groupRepo;
        this.memberRepo = memberRepo;
        this.expenseRepo = expenseRepo;
        this.shareRepo = shareRepo;
        this.itemRepo = itemRepo;
        this.prefsRepo = prefsRepo;
        this.userRepo = userRepo;
    }

    @Transactional(readOnly = true)
    public List<GroupResponse> list(UUID userId) {
        return groupRepo.findJoined(userId).stream().map(g -> toResponse(g, userId)).toList();
    }

    @Transactional(readOnly = true)
    public GroupResponse get(UUID userId, UUID groupId) {
        return toResponse(group(userId, groupId), userId);
    }

    @Transactional
    public GroupResponse create(UUID userId, GroupRequest req) {
        GroupEntity g = new GroupEntity();
        g.userId = userId;
        g.currency = prefsRepo.findById(userId).map(UserPreferencesEntity::getCurrency).orElse("INR");
        apply(g, req);
        String myName = userRepo.findById(userId).orElseThrow().getFullName();
        addMember(g.id, myName.substring(0, Math.min(60, myName.length())), null, userId, 0);
        List<String> friends = Objects.requireNonNullElse(req.friends(), List.of());
        for (int i = 0; i < friends.size(); i++) addMember(g.id, friends.get(i), null, null, i + 1);
        return toResponse(g, userId);
    }

    @Transactional
    public GroupResponse update(UUID userId, UUID groupId, GroupRequest req) {
        return toResponse(apply(group(userId, groupId), req), userId);
    }

    @Transactional
    public void delete(UUID userId, UUID groupId) {
        groupRepo.delete(ownGroup(userId, groupId));
    }

    @Transactional
    public GroupResponse saveMember(UUID userId, UUID groupId, UUID memberId, MemberRequest req) {
        GroupEntity g = group(userId, groupId);
        String upiId = req.upiId() == null || req.upiId().isBlank() ? null : req.upiId();
        if (memberId == null) {
            addMember(groupId, req.name(), upiId, null, 0);
        } else {
            MemberEntity m = member(groupId, memberId);
            // Otherwise one member could send another's payments to their own UPI ID
            if (m.userId != null && !m.userId.equals(userId)) throw notAllowed("Only " + m.name + " can change their details");
            if (m.userId == null) m.name = req.name().trim();
            m.upiId = upiId;
        }
        return toResponse(g, userId);
    }

    /** A code that lets one person take over this member with their own account. It works once. */
    @Transactional
    public InviteResponse invite(UUID userId, UUID groupId, UUID memberId) {
        ownGroup(userId, groupId);
        MemberEntity m = member(groupId, memberId);
        if (m.userId != null) throw ApiException.conflict(m.name + " has already joined");
        if (m.inviteCode == null) {
            m.inviteCode = RANDOM.ints(8, 0, CODE_LETTERS.length()).mapToObj(i -> CODE_LETTERS.substring(i, i + 1)).collect(Collectors.joining());
        }
        return new InviteResponse(m.inviteCode);
    }

    @Transactional
    public GroupResponse join(UUID userId, String code) {
        MemberEntity m = memberRepo.findByInviteCode(code.trim().toUpperCase(Locale.ROOT))
                .orElseThrow(() -> ApiException.notFound("This code does not work. Ask your friend for a new one"));
        if (memberRepo.existsByGroupIdAndUserId(m.groupId, userId)) throw ApiException.conflict("You are already in this group");
        m.userId = userId;
        m.inviteCode = null;
        return toResponse(group(userId, m.groupId), userId);
    }

    /** Before an account is deleted: groups others have joined get a new owner instead of being deleted with it. */
    @Transactional
    public void handOver(UUID userId) {
        for (GroupEntity g : groupRepo.findByUserId(userId)) {
            memberRepo.findByGroupIdOrderByCreatedAt(g.id).stream()
                    .filter(m -> m.userId != null && !m.userId.equals(userId))
                    .findFirst().ifPresent(m -> g.userId = m.userId);
        }
    }

    @Transactional
    public GroupResponse removeMember(UUID userId, UUID groupId, UUID memberId) {
        GroupEntity g = group(userId, groupId);
        MemberEntity m = member(groupId, memberId);
        if (g.userId.equals(m.userId)) throw ApiException.badRequest("CANNOT_REMOVE", "The owner cannot leave. Delete the group instead");
        if (m.userId != null && !m.userId.equals(userId) && !g.userId.equals(userId)) throw notAllowed("Only the owner can remove " + m.name);
        boolean hasExpenses = expenseRepo.existsByPaidBy(memberId) || shareRepo.existsByMemberId(memberId);
        if (!hasExpenses) {
            memberRepo.delete(m);
        } else if (m.userId != null) {
            m.userId = null; // no longer sees the group; the name stays so the balances stay right
        } else {
            throw ApiException.conflict(m.name + " is part of an expense. Delete those expenses first");
        }
        return toResponse(g, userId);
    }

    @Transactional
    public GroupResponse addExpense(UUID userId, UUID groupId, GroupExpenseRequest req) {
        GroupEntity g = group(userId, groupId);
        List<UUID> people = req.splitWith().stream().distinct().toList();
        member(groupId, req.paidBy());
        people.forEach(id -> member(groupId, id));
        if (req.settlement() && (people.size() != 1 || people.contains(req.paidBy()))) {
            throw ApiException.badRequest("INVALID_SETTLEMENT", "A payment goes from one person to another");
        }

        GroupExpenseEntity e = new GroupExpenseEntity();
        e.groupId = groupId;
        e.paidBy = req.paidBy();
        e.title = req.title().trim();
        e.amount = req.amount();
        e.spentOn = req.spentOn();
        e.settlement = req.settlement();
        expenseRepo.save(e);
        List<BigDecimal> shares = SplitMath.equalShares(req.amount(), people.size());
        for (int i = 0; i < people.size(); i++) {
            ShareEntity s = new ShareEntity();
            s.expenseId = e.id;
            s.memberId = people.get(i);
            s.amount = shares.get(i);
            shareRepo.save(s);
        }
        return toResponse(g, userId);
    }

    @Transactional
    public GroupResponse deleteExpense(UUID userId, UUID groupId, UUID expenseId) {
        GroupEntity g = group(userId, groupId);
        expenseRepo.delete(expenseRepo.findByIdAndGroupId(expenseId, groupId)
                .orElseThrow(() -> ApiException.notFound("Expense not found")));
        return toResponse(g, userId);
    }

    @Transactional
    public GroupResponse addItem(UUID userId, UUID groupId, TripItemRequest req) {
        GroupEntity g = group(userId, groupId);
        TripItemEntity item = new TripItemEntity();
        item.groupId = groupId;
        item.kind = req.kind();
        item.title = req.title().trim();
        item.plannedOn = req.plannedOn();
        itemRepo.save(item);
        return toResponse(g, userId);
    }

    @Transactional
    public GroupResponse setItemDone(UUID userId, UUID groupId, UUID itemId, boolean done) {
        GroupEntity g = group(userId, groupId);
        item(groupId, itemId).done = done;
        return toResponse(g, userId);
    }

    @Transactional
    public GroupResponse deleteItem(UUID userId, UUID groupId, UUID itemId) {
        GroupEntity g = group(userId, groupId);
        itemRepo.delete(item(groupId, itemId));
        return toResponse(g, userId);
    }

    /** Countdown messages for trips that start in 7, 5, 3 or 1 days or today, for each of the given days. */
    @Transactional(readOnly = true)
    public List<TripAlert> tripAlerts(UUID userId, LocalDate from, int days) {
        return groupRepo.findJoined(userId).stream().filter(g -> g.startDate != null)
                .flatMap(g -> Stream.of(7, 5, 3, 1, 0)
                        .filter(left -> !g.startDate.minusDays(left).isBefore(from) && g.startDate.minusDays(left).isBefore(from.plusDays(days)))
                        .map(left -> new TripAlert(g.id, g.startDate.minusDays(left), countdown(left, g.destination != null ? g.destination : g.name))))
                .toList();
    }

    private static String countdown(int daysLeft, String place) {
        return switch (daysLeft) {
            case 7 -> "7 days left! Time to start packing for " + place + ".";
            case 5 -> "5 days left. " + place + " is getting closer!";
            case 3 -> "3 days left to your amazing trip. " + place + " is calling you!";
            case 1 -> "Your trip to " + place + " starts tomorrow! Bags packed?";
            default -> "Today is the day. Have an amazing trip to " + place + "!";
        };
    }

    private GroupEntity apply(GroupEntity g, GroupRequest req) {
        if (req.endDate() != null && (req.startDate() == null || req.endDate().isBefore(req.startDate()))) {
            throw ApiException.badRequest("INVALID_DATES", "The trip must end on or after its start date");
        }
        g.name = req.name().trim();
        g.destination = req.destination() == null || req.destination().isBlank() ? null : req.destination().trim();
        g.startDate = req.startDate();
        g.endDate = req.endDate();
        return groupRepo.save(g);
    }

    private void addMember(UUID groupId, String name, String upiId, UUID userId, int order) {
        MemberEntity m = new MemberEntity();
        m.groupId = groupId;
        m.name = name.trim();
        m.upiId = upiId;
        m.userId = userId;
        m.createdAt = Instant.now().plusMillis(order); // keeps the order they were typed in
        memberRepo.save(m);
    }

    private GroupEntity group(UUID userId, UUID groupId) {
        return groupRepo.findJoinedById(userId, groupId).orElseThrow(() -> ApiException.notFound("Group not found"));
    }

    private GroupEntity ownGroup(UUID userId, UUID groupId) {
        GroupEntity g = group(userId, groupId);
        if (!g.userId.equals(userId)) throw notAllowed("Only the owner of this group can do that");
        return g;
    }

    private static ApiException notAllowed(String message) {
        return new ApiException(HttpStatus.FORBIDDEN, "NOT_ALLOWED", message);
    }

    private MemberEntity member(UUID groupId, UUID memberId) {
        return memberRepo.findByIdAndGroupId(memberId, groupId).orElseThrow(() -> ApiException.notFound("Friend not found"));
    }

    private TripItemEntity item(UUID groupId, UUID itemId) {
        return itemRepo.findByIdAndGroupId(itemId, groupId).orElseThrow(() -> ApiException.notFound("Item not found"));
    }

    private GroupResponse toResponse(GroupEntity g, UUID userId) {
        List<GroupExpenseEntity> expenses = expenseRepo.findByGroupIdOrderBySpentOnDescCreatedAtDesc(g.id);
        Map<UUID, List<ShareEntity>> shares = shareRepo.findByExpenseIdIn(expenses.stream().map(e -> e.id).toList()).stream()
                .collect(Collectors.groupingBy(s -> s.expenseId));
        List<MemberEntity> members = memberRepo.findByGroupIdOrderByCreatedAt(g.id);

        Map<UUID, BigDecimal> balances = new LinkedHashMap<>();
        members.forEach(m -> balances.put(m.id, BigDecimal.ZERO));
        for (GroupExpenseEntity e : expenses) {
            balances.merge(e.paidBy, e.amount, BigDecimal::add);
            shares.get(e.id).forEach(s -> balances.merge(s.memberId, s.amount.negate(), BigDecimal::add));
        }

        return new GroupResponse(
                g.id, g.name, g.destination, g.startDate, g.endDate, g.currency, g.userId.equals(userId),
                expenses.stream().filter(e -> !e.settlement).map(e -> e.amount).reduce(BigDecimal.ZERO, BigDecimal::add),
                members.stream().map(m -> {
                    boolean me = userId.equals(m.userId);
                    return new MemberResponse(m.id, me ? "You" : m.name, m.upiId, me, m.userId != null, balances.get(m.id));
                }).toList(),
                expenses.stream().map(e -> new GroupExpenseResponse(e.id, e.title, e.amount, e.paidBy,
                        shares.get(e.id).stream().map(s -> s.memberId).toList(), e.spentOn, e.settlement)).toList(),
                SplitMath.settle(balances),
                itemRepo.findByGroupIdOrderByCreatedAt(g.id).stream()
                        .map(i -> new TripItemResponse(i.id, i.kind, i.title, i.plannedOn, i.done)).toList()
        );
    }
}
