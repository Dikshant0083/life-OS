package app.lifeos.group;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class GroupDtos {
    private GroupDtos() {}

    /** With a start date it is a trip, without one a plain split group. */
    public record GroupRequest(
            @NotBlank @Size(max = 80) String name,
            @Size(max = 80) String destination,
            LocalDate startDate,
            LocalDate endDate,
            @Size(max = 30) List<@NotBlank @Size(max = 60) String> friends
    ) {}

    public record MemberRequest(
            @NotBlank @Size(max = 60) String name,
            @Pattern(regexp = "|[A-Za-z0-9._-]{2,64}@[A-Za-z][A-Za-z0-9]{1,63}", message = "A UPI ID looks like name@bank") String upiId
    ) {}

    public record GroupExpenseRequest(
            @NotBlank @Size(max = 160) String title,
            @NotNull @DecimalMin("0.01") @Digits(integer = 12, fraction = 2) BigDecimal amount,
            @NotNull UUID paidBy,
            @NotEmpty List<@NotNull UUID> splitWith,
            @NotNull LocalDate spentOn,
            boolean settlement
    ) {}

    public record TripItemRequest(
            @NotNull @Pattern(regexp = "PLAN|PACK") String kind,
            @NotBlank @Size(max = 160) String title,
            LocalDate plannedOn
    ) {}

    public record DoneRequest(boolean done) {}

    public record JoinRequest(@NotBlank @Size(max = 20) String code) {}
    public record InviteResponse(String code) {}

    /** "me" is the person asking, "joined" means the member has an account here. A positive balance means the others owe this member. */
    public record MemberResponse(UUID id, String name, String upiId, boolean me, boolean joined, BigDecimal balance) {}
    public record GroupExpenseResponse(UUID id, String title, BigDecimal amount, UUID paidBy, List<UUID> splitWith, LocalDate spentOn, boolean settlement) {}
    public record DebtResponse(UUID from, UUID to, BigDecimal amount) {}
    public record TripItemResponse(UUID id, String kind, String title, LocalDate plannedOn, boolean done) {}

    public record GroupResponse(
            UUID id,
            String name,
            String destination,
            LocalDate startDate,
            LocalDate endDate,
            String currency,
            boolean owner,
            BigDecimal total,
            List<MemberResponse> members,
            List<GroupExpenseResponse> expenses,
            List<DebtResponse> debts,
            List<TripItemResponse> items
    ) {}

    public record TripAlert(UUID groupId, LocalDate day, String text) {}
}
