package app.lifeos.task;

import org.springframework.stereotype.Component;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;

@Component
public class RecurrenceEngine {
    private static final Map<String, DayOfWeek> DAY_MAP = Map.of(
            "MON", DayOfWeek.MONDAY,
            "TUE", DayOfWeek.TUESDAY,
            "WED", DayOfWeek.WEDNESDAY,
            "THU", DayOfWeek.THURSDAY,
            "FRI", DayOfWeek.FRIDAY,
            "SAT", DayOfWeek.SATURDAY,
            "SUN", DayOfWeek.SUNDAY
    );

    public LocalDate nextOccurrence(RecurrenceRuleEntity rule, LocalDate fromDate) {
        if (rule == null || !rule.isActive()) {
            return null;
        }
        int step = Math.max(1, rule.getIntervalValue());
        LocalDate candidate = switch (rule.getFrequency().toUpperCase()) {
            case "DAILY", "CUSTOM_INTERVAL" -> fromDate.plusDays(step);
            case "WEEKLY" -> fromDate.plusWeeks(step);
            case "MONTHLY" -> {
                LocalDate shifted = fromDate.plusMonths(step);
                int targetDay = rule.getDayOfMonth() != null ? rule.getDayOfMonth() : fromDate.getDayOfMonth();
                int maxDay = YearMonth.from(shifted).lengthOfMonth();
                yield shifted.withDayOfMonth(Math.min(targetDay, maxDay));
            }
            case "YEARLY" -> fromDate.plusYears(step);
            case "WEEKDAYS" -> nextMatchingWeekday(fromDate, rule.getWeekdaysCsv());
            default -> fromDate.plusDays(step);
        };

        if (candidate != null && rule.getEndDate() != null && candidate.isAfter(rule.getEndDate())) {
            return null;
        }
        return candidate;
    }

    private LocalDate nextMatchingWeekday(LocalDate fromDate, String weekdaysCsv) {
        Set<DayOfWeek> targetDays = EnumSet.noneOf(DayOfWeek.class);
        if (weekdaysCsv != null && !weekdaysCsv.isBlank()) {
            for (String token : weekdaysCsv.split(",")) {
                DayOfWeek dow = DAY_MAP.get(token.trim().toUpperCase());
                if (dow != null) targetDays.add(dow);
            }
        }
        if (targetDays.isEmpty()) {
            return fromDate.plusDays(1);
        }
        for (int i = 1; i <= 7; i++) {
            LocalDate d = fromDate.plusDays(i);
            if (targetDays.contains(d.getDayOfWeek())) {
                return d;
            }
        }
        return fromDate.plusWeeks(1);
    }
}
