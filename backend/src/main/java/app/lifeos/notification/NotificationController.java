package app.lifeos.notification;

import app.lifeos.auth.UserPreferencesEntity;
import app.lifeos.auth.UserPreferencesRepository;
import app.lifeos.bill.BillEntity;
import app.lifeos.bill.BillRepository;
import app.lifeos.common.ApiException;
import app.lifeos.common.Money;
import app.lifeos.common.SecurityUtils;
import app.lifeos.dashboard.DashboardDtos.TodayDashboardResponse;
import app.lifeos.dashboard.DashboardService;
import app.lifeos.group.GroupDtos.TripAlert;
import app.lifeos.group.GroupService;
import app.lifeos.task.RecurrenceEngine;
import app.lifeos.task.RecurrenceRuleEntity;
import app.lifeos.task.RecurrenceRuleRepository;
import app.lifeos.task.TaskEntity;
import app.lifeos.task.TaskReminderEntity;
import app.lifeos.task.TaskReminderRepository;
import app.lifeos.task.TaskRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.*;

import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
class NotificationService {
    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);
    private final NotificationRepository notifRepo;
    private final TaskReminderRepository reminderRepo;
    private final TaskRepository taskRepo;
    private final UserPreferencesRepository prefsRepo;
    private final BillRepository billRepo;
    private final DashboardService dashboardService;
    private final GroupService groupService;
    private final RecurrenceRuleRepository ruleRepo;
    private final RecurrenceEngine recurrenceEngine;
    private final TransactionTemplate tx;

    NotificationService(
            NotificationRepository notifRepo,
            TaskReminderRepository reminderRepo,
            TaskRepository taskRepo,
            UserPreferencesRepository prefsRepo,
            BillRepository billRepo,
            DashboardService dashboardService,
            GroupService groupService,
            RecurrenceRuleRepository ruleRepo,
            RecurrenceEngine recurrenceEngine,
            TransactionTemplate tx
    ) {
        this.notifRepo = notifRepo;
        this.reminderRepo = reminderRepo;
        this.taskRepo = taskRepo;
        this.prefsRepo = prefsRepo;
        this.billRepo = billRepo;
        this.dashboardService = dashboardService;
        this.groupService = groupService;
        this.ruleRepo = ruleRepo;
        this.recurrenceEngine = recurrenceEngine;
        this.tx = tx;
    }

    @Transactional(readOnly = true)
    public List<NotificationController.NotificationDto> list(UUID userId) {
        return notifRepo.findTop100ByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(n -> new NotificationController.NotificationDto(n.getId(), n.getTitle(), n.getBody(), n.getNotificationType(), n.getReferenceId(), n.isRead(), n.getCreatedAt()))
                .toList();
    }

    @Transactional
    public void markRead(UUID userId, UUID notificationId) {
        NotificationEntity n = notifRepo.findByIdAndUserId(notificationId, userId)
                .orElseThrow(() -> ApiException.notFound("Notification not found"));
        n.setRead(true);
        notifRepo.save(n);
    }

    @Transactional
    public void markAllRead(UUID userId) {
        notifRepo.markAllRead(userId);
    }

    /**
     * What the phone announces by itself in the next two weeks, so it needs neither the server nor the internet then.
     * Also lists in the app whatever came due since the phone last asked.
     */
    public List<NotificationController.ReminderDto> reminders(UUID userId, Instant now) {
        dispatchDueTaskReminders(userId, now);
        runMorningReminders(userId, now);

        UserPreferencesEntity prefs = prefsRepo.findById(userId).orElse(null);
        if (prefs == null || !prefs.isNotificationsEnabled()) return List.of();
        ZoneId zone = zone(prefs);
        List<NotificationController.ReminderDto> out = new ArrayList<>();
        List<TaskEntity> open = taskRepo.findByUserIdOrderByDueAtAscCreatedAtDesc(userId).stream().filter(t -> "PENDING".equals(t.getStatus())).toList();
        Map<UUID, String> titles = open.stream().collect(Collectors.toMap(TaskEntity::getId, TaskEntity::getTitle));
        for (TaskReminderEntity rem : reminderRepo.findByTaskIdInAndSentFalse(titles.keySet())) {
            out.add(new NotificationController.ReminderDto("Task reminder", titles.get(rem.getTaskId()), rem.getRemindAt())); // the user chose this time, so quiet hours do not move it
        }

        // A repeating task also rings on its next days when an earlier one was not ticked off
        Map<UUID, RecurrenceRuleEntity> rules = ruleRepo.findAllById(open.stream().map(TaskEntity::getRecurrenceRuleId).filter(Objects::nonNull).toList())
                .stream().filter(RecurrenceRuleEntity::isActive).collect(Collectors.toMap(RecurrenceRuleEntity::getId, r -> r));
        LocalDate last = LocalDate.ofInstant(now, zone).plusDays(13);
        for (TaskEntity t : open) {
            RecurrenceRuleEntity rule = rules.get(t.getRecurrenceRuleId());
            if (rule == null || t.getDueAt() == null) continue;
            ZonedDateTime due = t.getDueAt().atZone(zone);
            LocalDate day = recurrenceEngine.nextOccurrence(rule, due.toLocalDate());
            for (; day != null && !day.isAfter(last); day = recurrenceEngine.nextOccurrence(rule, day)) {
                out.add(new NotificationController.ReminderDto("Task reminder", t.getTitle(), day.atTime(due.toLocalTime()).atZone(zone).toInstant()));
            }
        }

        List<BillEntity> bills = billRepo.findByUserIdOrderByDueDateAsc(userId).stream().filter(b -> !"PAID".equals(b.getStatus())).toList();
        List<TripAlert> trips = groupService.tripAlerts(userId, LocalDate.ofInstant(now, zone), 14);
        for (int i = 0; i < 14; i++) {
            LocalDate day = LocalDate.ofInstant(now, zone).plusDays(i);
            Instant at = afterQuiet(prefs, day.atTime(LocalTime.parse(prefs.getMorningBriefingTime())).atZone(zone));
            for (BillEntity b : bills) {
                if (billReminderDue(b.getDueDate(), b.getReminderDaysBefore(), day.minusDays(1), day)) {
                    out.add(new NotificationController.ReminderDto("Bill reminder", billText(b, day), at));
                }
            }
            trips.stream().filter(t -> t.day().equals(day)).forEach(t -> out.add(new NotificationController.ReminderDto("Trip countdown", t.text(), at)));
            long tasks = open.stream().filter(t -> t.getDueAt() != null && LocalDate.ofInstant(t.getDueAt(), zone).equals(day)).count();
            if (tasks > 0) out.add(new NotificationController.ReminderDto("Good morning", tasks + (tasks == 1 ? " task today" : " tasks today"), at));
        }
        return out.stream().filter(x -> x.at().isAfter(now)).sorted(Comparator.comparing(NotificationController.ReminderDto::at)).limit(100).toList();
    }

    /** The same moment, or the end of quiet hours when it falls inside them. */
    private static Instant afterQuiet(UserPreferencesEntity prefs, ZonedDateTime at) {
        if (!isQuiet(prefs, at.toLocalTime())) return at.toInstant();
        ZonedDateTime end = at.with(LocalTime.parse(prefs.getQuietHoursEnd()));
        return (end.isAfter(at) ? end : end.plusDays(1)).toInstant();
    }

    void dispatchDueTaskReminders(UUID userId, Instant now) {
        for (TaskReminderEntity rem : reminderRepo.findDue(userId, now)) {
            isolated("task reminder " + rem.getId(), () -> {
                TaskEntity task = taskRepo.findById(rem.getTaskId()).filter(t -> "PENDING".equals(t.getStatus())).orElse(null);
                if (task != null) {
                    deliver(task.getUserId(), "Task reminder", task.getTitle(), "TASK_REMINDER", task.getId());
                }
                rem.setSent(true);
                rem.setSentAt(now);
                reminderRepo.save(rem);
            });
        }
    }

    /** Once per local day, from the user's briefing time on: bill reminders, trip countdowns, then the morning briefing. */
    void runMorningReminders(UUID userId, Instant now) {
        prefsRepo.findById(userId).ifPresent(prefs ->
            isolated("morning reminders for " + userId, () -> {
                ZonedDateTime local = now.atZone(zone(prefs));
                LocalDate today = local.toLocalDate();
                LocalTime briefingTime = LocalTime.parse(prefs.getMorningBriefingTime());
                LocalDate lastRun = prefs.getBriefedOn();
                if (local.toLocalTime().isBefore(briefingTime) || isQuiet(prefs, local.toLocalTime())
                        || (lastRun != null && !today.isAfter(lastRun))) return;

                for (BillEntity bill : billRepo.findByUserIdOrderByDueDateAsc(prefs.getUserId())) {
                    if ("PAID".equals(bill.getStatus()) || !billReminderDue(bill.getDueDate(), bill.getReminderDaysBefore(), lastRun, today)) continue;
                    deliver(prefs.getUserId(), "Bill reminder", billText(bill, today), "BILL_REMINDER", bill.getId());
                }
                for (TripAlert trip : groupService.tripAlerts(prefs.getUserId(), today, 1)) {
                    deliver(prefs.getUserId(), "Trip countdown", trip.text(), "TRIP_ALERT", trip.groupId());
                }
                // A server that was off all morning should not send a "morning" briefing in the evening
                if (Duration.between(briefingTime, local.toLocalTime()).toHours() < 3) {
                    String text = briefingText(dashboardService.getTodayDashboard(prefs.getUserId()));
                    if (text != null) deliver(prefs.getUserId(), "Good morning", text, "MORNING_BRIEFING", null);
                }
                prefs.setBriefedOn(today);
                prefsRepo.save(prefs);
            }));
    }

    /** Reminds N days before, on the due day and the day after; days missed while the server was off are caught up once. */
    static boolean billReminderDue(LocalDate due, int daysBefore, LocalDate lastRun, LocalDate today) {
        return Stream.of(due.minusDays(daysBefore), due, due.plusDays(1))
                .anyMatch(day -> !day.isAfter(today) && (lastRun == null || day.isAfter(lastRun)));
    }

    /** Equal start and end means quiet hours are off. */
    static boolean isQuiet(UserPreferencesEntity prefs, LocalTime now) {
        LocalTime start = LocalTime.parse(prefs.getQuietHoursStart());
        LocalTime end = LocalTime.parse(prefs.getQuietHoursEnd());
        return start.isAfter(end)
                ? !now.isBefore(start) || now.isBefore(end)
                : !now.isBefore(start) && now.isBefore(end);
    }

    private static String billText(BillEntity bill, LocalDate today) {
        long days = ChronoUnit.DAYS.between(today, bill.getDueDate());
        String when = days < 0 ? "is overdue" : days == 0 ? "is due today" : days == 1 ? "is due tomorrow" : "is due in " + days + " days";
        return bill.getName() + " (" + Money.label(bill.getAmount(), bill.getCurrency()) + ") " + when;
    }

    private static String briefingText(TodayDashboardResponse d) {
        List<String> parts = new ArrayList<>();
        int open = d.totalTodayCount() - d.completedTodayCount();
        if (open > 0) parts.add(open + (open == 1 ? " task today" : " tasks today"));
        if (!d.overdueTasks().isEmpty()) parts.add(d.overdueTasks().size() + " overdue");
        int bills = d.dueTodayBills().size();
        if (bills > 0) parts.add(bills + (bills == 1 ? " bill to pay" : " bills to pay"));
        return parts.isEmpty() ? null : String.join(", ", parts);
    }

    private static ZoneId zone(UserPreferencesEntity prefs) {
        try { return ZoneId.of(prefs.getTimezone()); } catch (Exception e) { return ZoneId.of("Asia/Kolkata"); }
    }

    /** Own transaction, so one failure cannot block the other reminders. */
    private void isolated(String what, Runnable work) {
        try {
            tx.executeWithoutResult(status -> work.run());
        } catch (Exception e) {
            log.error("Could not process {}", what, e);
        }
    }

    private void deliver(UUID userId, String title, String body, String type, UUID referenceId) {
        NotificationEntity n = new NotificationEntity();
        n.setUserId(userId);
        n.setTitle(title);
        n.setBody(body);
        n.setNotificationType(type);
        n.setReferenceId(referenceId);
        notifRepo.save(n);
    }
}

@RestController
@RequestMapping("/api/v1")
public class NotificationController {
    private final NotificationService service;

    public NotificationController(NotificationService service) {
        this.service = service;
    }

    public record ReminderDto(String title, String body, Instant at) {}
    public record NotificationDto(UUID id, String title, String body, String notificationType, UUID referenceId, boolean read, Instant createdAt) {}

    @GetMapping("/reminders")
    public ResponseEntity<List<ReminderDto>> reminders() {
        return ResponseEntity.ok(service.reminders(SecurityUtils.currentUserId(), Instant.now()));
    }

    @GetMapping("/notifications")
    public ResponseEntity<List<NotificationDto>> list() {
        return ResponseEntity.ok(service.list(SecurityUtils.currentUserId()));
    }

    @PatchMapping("/notifications/{id}/read")
    public ResponseEntity<Void> markRead(@PathVariable UUID id) {
        service.markRead(SecurityUtils.currentUserId(), id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/notifications/read-all")
    public ResponseEntity<Void> markAllRead() {
        service.markAllRead(SecurityUtils.currentUserId());
        return ResponseEntity.noContent().build();
    }
}
