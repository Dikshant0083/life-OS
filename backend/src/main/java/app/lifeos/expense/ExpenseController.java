package app.lifeos.expense;

import app.lifeos.common.ApiException;
import app.lifeos.common.SecurityUtils;
import app.lifeos.expense.ExpenseDtos.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.DateTimeException;
import java.time.YearMonth;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/expenses")
public class ExpenseController {
    private final ExpenseService expenseService;

    public ExpenseController(ExpenseService expenseService) {
        this.expenseService = expenseService;
    }

    @GetMapping
    public ResponseEntity<ExpenseMonthResponse> month(@RequestParam String month) {
        YearMonth parsed;
        try {
            parsed = YearMonth.parse(month);
        } catch (DateTimeException e) {
            throw ApiException.badRequest("INVALID_MONTH", "Month must look like 2026-12");
        }
        return ResponseEntity.ok(expenseService.month(SecurityUtils.currentUserId(), parsed));
    }

    @PostMapping
    public ResponseEntity<ExpenseResponse> create(@Valid @RequestBody ExpenseRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(expenseService.create(SecurityUtils.currentUserId(), req));
    }

    /** Many at once, for the payments found in bank messages. Answers with how many were new. */
    @PostMapping("/batch")
    public ResponseEntity<Integer> createAll(@Valid @RequestBody ExpenseBatchRequest req) {
        return ResponseEntity.ok(expenseService.createAll(SecurityUtils.currentUserId(), req.expenses()));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ExpenseResponse> update(@PathVariable UUID id, @Valid @RequestBody ExpenseRequest req) {
        return ResponseEntity.ok(expenseService.update(SecurityUtils.currentUserId(), id, req));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        expenseService.delete(SecurityUtils.currentUserId(), id);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/budget")
    public ResponseEntity<Void> setBudget(@Valid @RequestBody BudgetRequest req) {
        expenseService.setBudget(SecurityUtils.currentUserId(), req.amount());
        return ResponseEntity.noContent().build();
    }
}
