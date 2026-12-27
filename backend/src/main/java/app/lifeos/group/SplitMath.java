package app.lifeos.group;

import app.lifeos.group.GroupDtos.DebtResponse;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;

final class SplitMath {
    private static final BigDecimal PAISA = new BigDecimal("0.01");

    private SplitMath() {}

    /** Equal shares that add up to exactly the amount; the first shares take the leftover paise. */
    static List<BigDecimal> equalShares(BigDecimal amount, int people) {
        BigDecimal base = amount.divide(BigDecimal.valueOf(people), 2, RoundingMode.DOWN);
        int extra = amount.subtract(base.multiply(BigDecimal.valueOf(people))).movePointRight(2).intValueExact();
        List<BigDecimal> shares = new ArrayList<>();
        for (int i = 0; i < people; i++) shares.add(i < extra ? base.add(PAISA) : base);
        return shares;
    }

    /** Who should pay whom to clear every balance, largest amounts first. Balances must add up to zero. */
    static List<DebtResponse> settle(Map<UUID, BigDecimal> balances) {
        Map<UUID, BigDecimal> left = new LinkedHashMap<>(balances);
        List<DebtResponse> debts = new ArrayList<>();
        while (!left.isEmpty()) {
            var creditor = Collections.max(left.entrySet(), Map.Entry.comparingByValue());
            var debtor = Collections.min(left.entrySet(), Map.Entry.comparingByValue());
            if (creditor.getValue().signum() <= 0 || debtor.getValue().signum() >= 0) break;
            BigDecimal pay = creditor.getValue().min(debtor.getValue().negate());
            debts.add(new DebtResponse(debtor.getKey(), creditor.getKey(), pay));
            creditor.setValue(creditor.getValue().subtract(pay));
            debtor.setValue(debtor.getValue().add(pay));
        }
        return debts;
    }
}
