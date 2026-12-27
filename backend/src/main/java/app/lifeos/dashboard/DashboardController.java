package app.lifeos.dashboard;

import app.lifeos.common.SecurityUtils;
import app.lifeos.dashboard.DashboardDtos.TodayDashboardResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/dashboard")
public class DashboardController {
    private final DashboardService dashboardService;

    public DashboardController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping("/today")
    public ResponseEntity<TodayDashboardResponse> today() {
        return ResponseEntity.ok(dashboardService.getTodayDashboard(SecurityUtils.currentUserId()));
    }
}
