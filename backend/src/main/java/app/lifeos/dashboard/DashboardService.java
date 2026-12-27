package app.lifeos.dashboard;

import app.lifeos.auth.UserEntity;
import app.lifeos.auth.UserRepository;
import app.lifeos.bill.BillDtos.BillResponse;
import app.lifeos.bill.BillService;
import app.lifeos.common.ApiException;
import app.lifeos.common.Money;
import app.lifeos.dashboard.DashboardDtos.TodayDashboardResponse;
import app.lifeos.task.TaskDtos.TaskResponse;
import app.lifeos.task.TaskService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.util.List;
import java.util.UUID;

@Service
public class DashboardService {
    private final UserRepository userRepo;
    private final TaskService taskService;
    private final BillService billService;

    public DashboardService(UserRepository userRepo, TaskService taskService, BillService billService) {
        this.userRepo = userRepo;
        this.taskService = taskService;
        this.billService = billService;
    }

    @Transactional(readOnly = true)
    public TodayDashboardResponse getTodayDashboard(UUID userId) {
        UserEntity user = userRepo.findById(userId)
                .orElseThrow(() -> ApiException.notFound("User not found"));
        ZoneId zone = taskService.userZone(userId);
        ZonedDateTime nowZoned = ZonedDateTime.now(zone);
        LocalDate today = nowZoned.toLocalDate();
        LocalDate tomorrow = today.plusDays(1);

        List<TaskResponse> allTasks = taskService.listTasks(userId, "ALL", null, null, null);
        List<TaskResponse> overdue = allTasks.stream()
                .filter(t -> "PENDING".equals(t.status()) && t.dueAt() != null && t.dueAt().atZone(zone).toLocalDate().isBefore(today))
                .toList();

        List<TaskResponse> todayTasks = allTasks.stream()
                .filter(t -> {
                    LocalDate due = t.dueAt() != null ? t.dueAt().atZone(zone).toLocalDate() : null;
                    LocalDate comp = t.completedAt() != null ? t.completedAt().atZone(zone).toLocalDate() : null;
                    boolean dueTodayOrUnscheduled = ("PENDING".equals(t.status()) && (due == null || due.equals(today)));
                    boolean completedToday = ("COMPLETED".equals(t.status()) && today.equals(comp));
                    return dueTodayOrUnscheduled || completedToday;
                })
                .toList();

        List<TaskResponse> highPriority = allTasks.stream()
                .filter(t -> "PENDING".equals(t.status()) && ("URGENT".equals(t.priority()) || "HIGH".equals(t.priority())))
                .toList();

        int tomorrowCount = (int) allTasks.stream()
                .filter(t -> "PENDING".equals(t.status()) && t.dueAt() != null && t.dueAt().atZone(zone).toLocalDate().equals(tomorrow))
                .count();

        int totalToday = todayTasks.size();
        int doneToday = (int) todayTasks.stream().filter(t -> "COMPLETED".equals(t.status())).count();
        int pct = totalToday == 0 ? 100 : (int) Math.round((doneToday * 100.0) / totalToday);

        List<BillResponse> bills = billService.listOverview(userId, "ALL").bills();
        List<BillResponse> dueTodayBills = bills.stream()
                .filter(b -> !"PAID".equals(b.effectiveStatus()) && !b.dueDate().isAfter(today))
                .toList();
        List<BillResponse> upcomingBills = bills.stream()
                .filter(b -> !"PAID".equals(b.effectiveStatus()) && b.dueDate().isAfter(today) && !b.dueDate().isAfter(today.plusDays(7)))
                .toList();

        String firstName = user.getFullName().split("\\s+")[0];
        String greeting = buildGreeting(nowZoned.getHour(), firstName);
        String aiSuggestion = buildSuggestion(overdue, highPriority, dueTodayBills, upcomingBills);

        return new TodayDashboardResponse(
                greeting, today, zone.getId(),
                totalToday, doneToday, pct,
                overdue, todayTasks, highPriority,
                dueTodayBills, upcomingBills,
                tomorrowCount, aiSuggestion
        );
    }

    private String buildGreeting(int hour, String firstName) {
        if (hour < 12) return "Good morning, " + firstName;
        if (hour < 17) return "Good afternoon, " + firstName;
        return "Good evening, " + firstName;
    }

    private String buildSuggestion(
            List<TaskResponse> overdue,
            List<TaskResponse> highPriority,
            List<BillResponse> dueTodayBills,
            List<BillResponse> upcomingBills
    ) {
        StringBuilder sb = new StringBuilder();
        if (!highPriority.isEmpty()) {
            sb.append("Focus first on \"").append(highPriority.get(0).title()).append("\". ");
        } else {
            sb.append("Your high-priority queue is clear. ");
        }
        if (!dueTodayBills.isEmpty()) {
            BillResponse b = dueTodayBills.get(0);
            sb.append(b.name()).append(" (").append(Money.label(b.amount(), b.currency())).append(") needs attention today. ");
        } else if (!upcomingBills.isEmpty()) {
            sb.append(upcomingBills.size()).append(" bill(s) coming up this week. ");
        }
        if (!overdue.isEmpty()) {
            sb.append(overdue.size()).append(" overdue item(s) pinned at the top.");
        }
        return sb.toString().trim();
    }
}
