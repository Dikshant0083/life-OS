package app.lifeos.expense;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class ExpenseDtos {
    private ExpenseDtos() {}

    public record ExpenseRequest(
            @NotNull @Pattern(regexp = "SPENT|RECEIVED") String direction,
            @NotNull @DecimalMin("0.01") @Digits(integer = 12, fraction = 2) BigDecimal amount,
            @NotNull @Pattern(regexp = "FOOD|GROCERIES|TRAVEL|SHOPPING|BILLS|HEALTH|ENTERTAINMENT|EDUCATION|SALARY|TRANSFER|REFUND|OTHER") String category,
            @Size(max = 160) String note,
            @NotNull LocalDate spentOn,
            @Size(min = 1, max = 64) String sourceRef
    ) {}

    public record ExpenseBatchRequest(@NotNull @Size(min = 1, max = 200) List<@NotNull @Valid ExpenseRequest> expenses) {}

    /** A null amount removes the budget. */
    public record BudgetRequest(@DecimalMin("0.01") @Digits(integer = 12, fraction = 2) BigDecimal amount) {}

    public record ExpenseResponse(
            UUID id,
            String direction,
            BigDecimal amount,
            String currency,
            String category,
            String note,
            LocalDate spentOn
    ) {}

    public record ExpenseMonthResponse(
            BigDecimal spent,
            BigDecimal received,
            BigDecimal budget,
            String currency,
            List<ExpenseResponse> expenses
    ) {}
}
