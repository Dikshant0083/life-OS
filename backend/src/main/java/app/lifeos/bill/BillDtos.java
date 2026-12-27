package app.lifeos.bill;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class BillDtos {
    private BillDtos() {}

    public record CreateBillRequest(
            @NotBlank @Size(max = 160) String name,
            @NotBlank @Pattern(regexp = "ELECTRICITY|WATER|INTERNET|MOBILE|RENT|CREDIT_CARD|INSURANCE|LOAN_EMI|OTT|SUBSCRIPTION|GYM|EDUCATION|CUSTOM") String category,
            @NotNull @DecimalMin("0.01") BigDecimal amount,
            String currency,
            @NotNull LocalDate dueDate,
            @Pattern(regexp = "ONE_TIME|WEEKLY|MONTHLY|QUARTERLY|YEARLY") String recurrenceFrequency,
            @Min(0) @Max(30) Integer reminderDaysBefore,
            String notes
    ) {}

    public record UpdateBillRequest(
            @Size(min = 1, max = 160) String name,
            @Pattern(regexp = "ELECTRICITY|WATER|INTERNET|MOBILE|RENT|CREDIT_CARD|INSURANCE|LOAN_EMI|OTT|SUBSCRIPTION|GYM|EDUCATION|CUSTOM") String category,
            @DecimalMin("0.01") BigDecimal amount,
            LocalDate dueDate,
            @Pattern(regexp = "ONE_TIME|WEEKLY|MONTHLY|QUARTERLY|YEARLY") String recurrenceFrequency,
            @Min(0) @Max(30) Integer reminderDaysBefore,
            String notes
    ) {}

    public record MarkPaidRequest(
            @DecimalMin("0.01") BigDecimal amountPaid,
            @Size(max = 255) String note
    ) {}

    public record BillResponse(
            UUID id,
            String name,
            String category,
            BigDecimal amount,
            String currency,
            LocalDate dueDate,
            String recurrenceFrequency,
            int reminderDaysBefore,
            String effectiveStatus,
            String notes,
            Instant lastPaidAt
    ) {}

    public record BillPaymentResponse(
            UUID id,
            UUID billId,
            BigDecimal amountPaid,
            String currency,
            Instant paidAt,
            String note
    ) {}

    public record BillsOverviewResponse(
            BigDecimal totalUpcoming,
            BigDecimal totalPaidThisMonth,
            String currency,
            List<BillResponse> bills,
            List<PaidBill> payments
    ) {}

    public record PaidBill(
            UUID id,
            UUID billId,
            String name,
            String category,
            BigDecimal amountPaid,
            String currency,
            Instant paidAt
    ) {}
}
