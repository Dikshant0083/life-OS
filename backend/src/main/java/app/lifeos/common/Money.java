package app.lifeos.common;

import java.math.BigDecimal;
import java.math.RoundingMode;

public final class Money {
    private Money() {}

    /** "₹999.50", "₹18500" or "EUR 20" */
    public static String label(BigDecimal amount, String currency) {
        return ("INR".equals(currency) ? "₹" : currency + " ")
                + amount.setScale(2, RoundingMode.HALF_UP).toPlainString().replace(".00", "");
    }
}
