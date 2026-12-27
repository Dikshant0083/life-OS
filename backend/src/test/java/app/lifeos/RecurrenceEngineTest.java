package app.lifeos;

import app.lifeos.task.RecurrenceEngine;
import app.lifeos.task.RecurrenceRuleEntity;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;

class RecurrenceEngineTest {
    private final RecurrenceEngine engine = new RecurrenceEngine();

    @Test
    void monthlyClampsEndOfMonthSafely() {
        RecurrenceRuleEntity rule = new RecurrenceRuleEntity();
        rule.setFrequency("MONTHLY");
        rule.setIntervalValue(1);
        rule.setDayOfMonth(31);

        LocalDate next = engine.nextOccurrence(rule, LocalDate.of(2026, 1, 31));
        assertThat(next).isEqualTo(LocalDate.of(2026, 2, 28));
    }

    @Test
    void weekdaysFindsNextMatchingWeekday() {
        RecurrenceRuleEntity rule = new RecurrenceRuleEntity();
        rule.setFrequency("WEEKDAYS");
        rule.setWeekdaysCsv("MON,THU");

        // Tuesday 2026-12-08 -> next matching is Thursday 2026-12-10
        LocalDate next = engine.nextOccurrence(rule, LocalDate.of(2026, 12, 8));
        assertThat(next).isEqualTo(LocalDate.of(2026, 12, 10));
    }

    @Test
    void respectsEndDateBoundary() {
        RecurrenceRuleEntity rule = new RecurrenceRuleEntity();
        rule.setFrequency("DAILY");
        rule.setIntervalValue(1);
        rule.setEndDate(LocalDate.of(2026, 12, 10));

        assertThat(engine.nextOccurrence(rule, LocalDate.of(2026, 12, 10))).isNull();
    }
}
