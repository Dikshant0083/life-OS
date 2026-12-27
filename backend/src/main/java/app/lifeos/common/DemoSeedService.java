package app.lifeos.common;

import app.lifeos.bill.BillDtos.CreateBillRequest;
import app.lifeos.bill.BillService;
import app.lifeos.task.TaskDtos.CreateTaskRequest;
import app.lifeos.task.TaskDtos.RecurrenceInput;
import app.lifeos.task.TaskService;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.*;
import java.util.UUID;

@Service
public class DemoSeedService implements DemoSeedPort {
    private final TaskService taskService;
    private final BillService billService;

    public DemoSeedService(TaskService taskService, BillService billService) {
        this.taskService = taskService;
        this.billService = billService;
    }

    @Override
    public void seedStarterDataForTestUser(UUID userId) {
        ZoneId ist = ZoneId.of("Asia/Kolkata");
        LocalDate today = LocalDate.now(ist);

        taskService.createTask(userId, new CreateTaskRequest(
                "Java Spring Boot — 2h Study",
                "Complete REST validation and Flyway module",
                "HIGH",
                null,
                "Education",
                today.atTime(18, 0).atZone(ist).toInstant(),
                today.atTime(9, 0).atZone(ist).toInstant(),
                120,
                null,
                new RecurrenceInput("WEEKDAYS", 1, "MON,TUE,THU", null, null)
        ));

        taskService.createTask(userId, new CreateTaskRequest(
                "Submit Client GST Invoice",
                "Send monthly PDF invoice before EOD",
                "URGENT",
                null,
                "Work",
                today.minusDays(1).atTime(17, 0).atZone(ist).toInstant(),
                null,
                30,
                null,
                null
        ));

        taskService.createTask(userId, new CreateTaskRequest(
                "Order groceries & milk",
                "Fresh vegetables, curd, oats",
                "MEDIUM",
                null,
                "Household",
                today.atTime(19, 30).atZone(ist).toInstant(),
                today.atTime(18, 30).atZone(ist).toInstant(),
                45,
                null,
                null
        ));

        billService.createBill(userId, new CreateBillRequest(
                "House Rent", "RENT", new BigDecimal("18500.00"), "INR",
                today, "MONTHLY", 3, "Monthly apartment rent"
        ));
        billService.createBill(userId, new CreateBillRequest(
                "BESCOM Electricity", "ELECTRICITY", new BigDecimal("1840.00"), "INR",
                today.plusDays(3), "MONTHLY", 3, "Meter #KA-40291"
        ));
        billService.createBill(userId, new CreateBillRequest(
                "Airtel Xstream Fiber", "INTERNET", new BigDecimal("999.00"), "INR",
                today.plusDays(6), "MONTHLY", 2, "100 Mbps Unlimited plan"
        ));
    }
}
