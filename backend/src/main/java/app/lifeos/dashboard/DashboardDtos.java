package app.lifeos.dashboard;

import app.lifeos.bill.BillDtos.BillResponse;
import app.lifeos.task.TaskDtos.TaskResponse;
import java.time.LocalDate;
import java.util.List;

public final class DashboardDtos {
    private DashboardDtos() {}

    public record TodayDashboardResponse(
            String greeting,
            LocalDate todayDate,
            String timezone,
            int totalTodayCount,
            int completedTodayCount,
            int completionPercent,
            List<TaskResponse> overdueTasks,
            List<TaskResponse> todayTasks,
            List<TaskResponse> highPriorityTasks,
            List<BillResponse> dueTodayBills,
            List<BillResponse> upcomingBills,
            int tomorrowTaskCount,
            String aiDailySuggestion
    ) {}
}
