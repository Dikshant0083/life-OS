package app.lifeos.report;

import app.lifeos.bill.BillService;
import app.lifeos.common.SecurityUtils;
import app.lifeos.expense.ExpenseDtos.ExpenseResponse;
import app.lifeos.expense.ExpenseService;
import app.lifeos.focus.FocusService;
import app.lifeos.focus.FocusService.FocusResponse;
import app.lifeos.habit.HabitService;
import app.lifeos.task.TaskDtos.TaskResponse;
import app.lifeos.task.TaskService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.*;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;

@RestController
@RequestMapping("/api/v1/reports")
public class ReportController {
    private final TaskService taskService;
    private final FocusService focusService;
    private final HabitService habitService;
    private final ExpenseService expenseService;
    private final BillService billService;

    public ReportController(TaskService taskService, FocusService focusService, HabitService habitService,
                            ExpenseService expenseService, BillService billService) {
        this.taskService = taskService;
        this.focusService = focusService;
        this.habitService = habitService;
        this.expenseService = expenseService;
        this.billService = billService;
    }

    /** tasksPerDay runs Monday to Sunday. */
    public record WeekStats(LocalDate from, LocalDate to, List<Long> tasksPerDay, long tasksDone, int focusMinutes,
                            long habitTicks, BigDecimal spent, BigDecimal billsPaid) {}
    public record WeekReport(WeekStats week, WeekStats previous, String currency) {}

    @GetMapping("/week")
    public ResponseEntity<WeekReport> week(@RequestParam(defaultValue = "0") int weeksAgo) {
        UUID userId = SecurityUtils.currentUserId();
        ZoneId zone = taskService.userZone(userId);
        LocalDate monday = LocalDate.now(zone).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))
                .minusWeeks(Math.clamp(weeksAgo, 0, 520));
        String currency = expenseService.month(userId, YearMonth.from(monday)).currency();
        return ResponseEntity.ok(new WeekReport(stats(userId, zone, monday), stats(userId, zone, monday.minusWeeks(1)), currency));
    }

    private WeekStats stats(UUID userId, ZoneId zone, LocalDate monday) {
        LocalDate sunday = monday.plusDays(6);
        Instant from = monday.atStartOfDay(zone).toInstant();
        Instant until = monday.plusWeeks(1).atStartOfDay(zone).toInstant();

        List<LocalDate> doneDays = taskService.listTasks(userId, "COMPLETED", null, null, null).stream()
                .map(TaskResponse::completedAt).map(at -> at.atZone(zone).toLocalDate())
                .filter(d -> within(d, monday, sunday)).toList();
        List<Long> perDay = IntStream.range(0, 7).mapToObj(i -> doneDays.stream().filter(monday.plusDays(i)::equals).count()).toList();
        int focus = focusService.since(userId, from).stream()
                .filter(f -> f.finishedAt().isBefore(until)).mapToInt(FocusResponse::minutes).sum();
        long habits = habitService.list(userId).stream()
                .flatMap(h -> h.doneDays().stream()).filter(d -> within(d, monday, sunday)).count();
        BigDecimal spent = expenseService.listAll(userId).stream()
                .filter(e -> "SPENT".equals(e.direction()) && within(e.spentOn(), monday, sunday))
                .map(ExpenseResponse::amount).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new WeekStats(monday, sunday, perDay, doneDays.size(), focus, habits, spent, billService.paidBetween(userId, from, until));
    }

    private static boolean within(LocalDate d, LocalDate from, LocalDate to) {
        return !d.isBefore(from) && !d.isAfter(to);
    }
}
