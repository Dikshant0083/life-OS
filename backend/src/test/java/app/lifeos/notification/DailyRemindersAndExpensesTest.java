package app.lifeos.notification;

import app.lifeos.auth.UserPreferencesEntity;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.*;
import java.util.List;
import java.util.UUID;
import java.util.ArrayList;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class DailyRemindersAndExpensesTest {
    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper json;
    @Autowired NotificationService service;

    @Test
    void billRemindersFireBeforeOnAndAfterTheDueDateAndCatchUpOnce() {
        LocalDate due = LocalDate.of(2026, 12, 20);
        assertThat(NotificationService.billReminderDue(due, 3, null, due.minusDays(4))).isFalse();
        assertThat(NotificationService.billReminderDue(due, 3, due.minusDays(4), due.minusDays(3))).isTrue();
        assertThat(NotificationService.billReminderDue(due, 3, due.minusDays(3), due.minusDays(2))).isFalse();
        assertThat(NotificationService.billReminderDue(due, 3, due.minusDays(1), due)).isTrue();
        assertThat(NotificationService.billReminderDue(due, 3, due, due.plusDays(1))).isTrue();
        assertThat(NotificationService.billReminderDue(due, 3, due.plusDays(1), due.plusDays(2))).isFalse();
        assertThat(NotificationService.billReminderDue(due, 3, due.minusDays(5), due.minusDays(1))).isTrue(); // server was off
    }

    @Test
    void quietHoursMayCrossMidnightOrBeOff() {
        UserPreferencesEntity p = new UserPreferencesEntity(); // 22:30 - 07:00
        assertThat(NotificationService.isQuiet(p, LocalTime.of(22, 30))).isTrue();
        assertThat(NotificationService.isQuiet(p, LocalTime.of(3, 0))).isTrue();
        assertThat(NotificationService.isQuiet(p, LocalTime.of(7, 0))).isFalse();
        p.setQuietHoursStart("13:00");
        p.setQuietHoursEnd("15:00");
        assertThat(NotificationService.isQuiet(p, LocalTime.of(14, 0))).isTrue();
        assertThat(NotificationService.isQuiet(p, LocalTime.of(22, 45))).isFalse();
        p.setQuietHoursEnd("13:00");
        assertThat(NotificationService.isQuiet(p, LocalTime.of(13, 0))).isFalse();
    }

    @Test
    void morningRunAndTaskRemindersReachTheNotificationListOnce() throws Exception {
        String token = register("morning@lifeos.app");
        LocalDate day = LocalDate.now(IST).plusDays(10);
        call(post("/api/v1/bills"), token, "{\"name\":\"Rent\",\"category\":\"RENT\",\"amount\":18500,\"dueDate\":\"" + day + "\"}", 201);
        call(post("/api/v1/tasks"), token, "{\"title\":\"Unscheduled\"}", 201);
        call(post("/api/v1/tasks"), token, "{\"title\":\"Late call\",\"dueAt\":\"" + at(day, 23, 0) + "\"}", 201);

        service.runMorningReminders(id(token), at(day, 7, 59));
        assertThat(bodies(token)).isEmpty();
        service.runMorningReminders(id(token), at(day, 8, 0));
        service.runMorningReminders(id(token), at(day, 8, 1));
        assertThat(bodies(token)).containsExactlyInAnyOrder("Rent (₹18500) is due today", "1 task today");

        service.dispatchDueTaskReminders(id(token), at(day, 22, 59));
        assertThat(bodies(token)).doesNotContain("Late call");
        service.dispatchDueTaskReminders(id(token), at(day, 23, 1));
        service.dispatchDueTaskReminders(id(token), at(day, 23, 2));
        assertThat(bodies(token)).filteredOn("Late call"::equals).hasSize(1);

        call(post("/api/v1/notifications/read-all"), token, "", 204);
        assertThat(call(get("/api/v1/notifications"), token, "", 200).findValuesAsText("read")).containsOnly("true");
    }

    @Test
    void eveningStartStillRemindsAboutBillsButSkipsTheMorningBriefing() throws Exception {
        String token = register("evening@lifeos.app");
        LocalDate day = LocalDate.now(IST).plusDays(10);
        call(post("/api/v1/bills"), token, "{\"name\":\"Wifi\",\"category\":\"INTERNET\",\"amount\":999.50,\"dueDate\":\"" + day.plusDays(1) + "\"}", 201);
        call(post("/api/v1/tasks"), token, "{\"title\":\"Unscheduled\"}", 201);
        call(post("/api/v1/groups"), token, "{\"name\":\"Hills\",\"destination\":\"Manali\",\"startDate\":\"" + day.plusDays(3) + "\"}", 201);
        call(post("/api/v1/groups"), token, "{\"name\":\"Later\",\"startDate\":\"" + day.plusDays(4) + "\"}", 201);
        service.runMorningReminders(id(token), at(day, 18, 0));
        assertThat(bodies(token)).containsExactlyInAnyOrder("Wifi (₹999.50) is due tomorrow",
                "3 days left to your amazing trip. Manali is calling you!");
    }

    @Test
    void thePhoneGetsTheComingReminders() throws Exception {
        String token = register("phone@lifeos.app"); // briefing 08:00, quiet 22:30 - 07:00
        LocalDate day = LocalDate.now(IST).plusDays(5);
        call(post("/api/v1/bills"), token, "{\"name\":\"Rent\",\"category\":\"RENT\",\"amount\":18500,\"reminderDaysBefore\":2,\"dueDate\":\"" + day + "\"}", 201);
        call(post("/api/v1/tasks"), token, "{\"title\":\"Late call\",\"dueAt\":\"" + at(day, 23, 0) + "\"}", 201);
        String done = call(post("/api/v1/tasks"), token, "{\"title\":\"Done\",\"dueAt\":\"" + at(day, 12, 0) + "\"}", 201).get("id").asText();
        call(post("/api/v1/tasks/" + done + "/complete"), token, "{}", 200);

        List<String> got = new ArrayList<>();
        call(get("/api/v1/reminders"), token, "", 200).forEach(x -> got.add(x.get("body").asText() + " @ " + x.get("at").asText()));
        assertThat(got).containsExactlyInAnyOrder(
                "Rent (₹18500) is due in 2 days @ " + at(day.minusDays(2), 8, 0),
                "Rent (₹18500) is due today @ " + at(day, 8, 0),
                "1 task today @ " + at(day, 8, 0),
                "Rent (₹18500) is overdue @ " + at(day.plusDays(1), 8, 0),
                "Late call @ " + at(day, 23, 0)); // the chosen time, also in quiet hours
        assertThat(call(get("/api/v1/reminders"), register("phone2@lifeos.app"), "", 200)).isEmpty();
    }

    @Test
    void aDailyTaskRingsOnEveryComingDayEvenWhenItWasNotDone() throws Exception {
        String token = register("daily@lifeos.app");
        LocalDate day = LocalDate.now(IST);
        call(post("/api/v1/tasks"), token, "{\"title\":\"Java\",\"dueAt\":\"" + at(day.minusDays(2), 0, 10) + "\",\"recurrence\":{\"frequency\":\"DAILY\"}}", 201);
        List<String> times = new ArrayList<>();
        call(get("/api/v1/reminders"), token, "", 200).forEach(x -> { if (x.get("body").asText().equals("Java")) times.add(x.get("at").asText()); });
        assertThat(times).contains(at(day.plusDays(1), 0, 10).toString(), at(day.plusDays(13), 0, 10).toString()).doesNotHaveDuplicates();
        assertThat(times).hasSizeBetween(13, 14); // today's is over, except in the first minutes after midnight
    }

    @Test
    void theSameBankPaymentIsSavedOnce() throws Exception {
        String token = register("sms@lifeos.app");
        String body = expense("SPENT", "250", "FOOD", "2026-12-12").replace("}", ",\"sourceRef\":\"S:634512345678\"}");
        String first = call(post("/api/v1/expenses"), token, body, 201).get("id").asText();
        assertThat(call(post("/api/v1/expenses"), token, body, 201).get("id").asText()).isEqualTo(first);
        assertThat(call(post("/api/v1/expenses"), register("sms2@lifeos.app"), body, 201).get("id").asText()).isNotEqualTo(first);
        assertThat(call(get("/api/v1/expenses?month=2026-12"), token, "", 200).get("expenses")).hasSize(1);

        String batch = "{\"expenses\":[" + body + "," + body.replace("634512345678", "1") + "," + body.replace("634512345678", "1") + "]}";
        assertThat(call(post("/api/v1/expenses/batch"), token, batch, 200).asInt()).isEqualTo(1);
        assertThat(call(get("/api/v1/expenses?month=2026-12"), token, "", 200).get("expenses")).hasSize(2);
        call(post("/api/v1/expenses/batch"), token, batch.replace("FOOD", "NOPE"), 400);
    }

    @Test
    void expensesAreTotalledPerMonthAndPrivateToTheirOwner() throws Exception {
        String token = register("spender@lifeos.app");
        String id = call(post("/api/v1/expenses"), token, expense("SPENT", "250.50", "FOOD", "2026-12-31"), 201).get("id").asText();
        call(post("/api/v1/expenses"), token, expense("SPENT", "100", "TRAVEL", "2026-12-01"), 201);
        call(post("/api/v1/expenses"), token, expense("RECEIVED", "5000", "SALARY", "2026-12-01"), 201);
        call(post("/api/v1/expenses"), token, expense("SPENT", "999", "FOOD", "2027-01-01"), 201);
        call(put("/api/v1/expenses/budget"), token, "{\"amount\":8000}", 204);

        JsonNode dec = call(get("/api/v1/expenses?month=2026-12"), token, "", 200);
        assertThat(dec.get("spent").asDouble()).isEqualTo(350.5);
        assertThat(dec.get("received").asDouble()).isEqualTo(5000);
        assertThat(dec.get("budget").asDouble()).isEqualTo(8000);
        assertThat(dec.get("expenses")).hasSize(3);

        String other = register("other@lifeos.app");
        call(put("/api/v1/expenses/" + id), other, expense("SPENT", "1", "FOOD", "2026-12-31"), 404);
        call(delete("/api/v1/expenses/" + id), other, "", 404);
        assertThat(call(get("/api/v1/expenses?month=2026-12"), other, "", 200).get("expenses")).isEmpty();

        call(put("/api/v1/expenses/" + id), token, expense("SPENT", "300", "SHOPPING", "2026-12-31"), 200);
        assertThat(call(get("/api/v1/expenses?month=2026-12"), token, "", 200).get("spent").asDouble()).isEqualTo(400);
        assertThat(call(get("/api/v1/me/export"), token, "", 200).get("expenses")).hasSize(4);
        call(delete("/api/v1/expenses/" + id), token, "", 204);
        call(put("/api/v1/expenses/budget"), token, "{\"amount\":null}", 204);
        assertThat(call(get("/api/v1/expenses?month=2026-12"), token, "", 200).get("budget").isNull()).isTrue();

        call(post("/api/v1/expenses"), token, expense("SPENT", "-5", "FOOD", "2026-12-31"), 400);
        call(post("/api/v1/expenses"), token, expense("SPENT", "5", "NOPE", "2026-12-31"), 400);
        call(get("/api/v1/expenses?month=2026-13"), token, "", 400);
    }

    @Test
    void preferencesRejectTimesTheReminderRunCouldNotRead() throws Exception {
        String token = register("prefs@lifeos.app");
        String prefs = "{\"timezone\":\"Asia/Kolkata\",\"currency\":\"INR\",\"theme\":\"DARK\",\"morningBriefingTime\":\"%s\","
                + "\"quietHoursStart\":\"22:00\",\"quietHoursEnd\":\"06:30\",\"notificationsEnabled\":false,\"aiRoutineConsent\":false}";
        call(put("/api/v1/me/preferences"), token, prefs.formatted("25:00"), 400);
        assertThat(call(put("/api/v1/me/preferences"), token, prefs.formatted("07:30"), 200).get("morningBriefingTime").asText()).isEqualTo("07:30");
    }

    private static Instant at(LocalDate day, int hour, int minute) {
        return day.atTime(hour, minute).atZone(IST).toInstant();
    }

    private static String expense(String direction, String amount, String category, String day) {
        return "{\"direction\":\"%s\",\"amount\":%s,\"category\":\"%s\",\"spentOn\":\"%s\"}".formatted(direction, amount, category, day);
    }

    private UUID id(String token) throws Exception {
        return UUID.fromString(call(get("/api/v1/me"), token, "", 200).get("id").asText());
    }

    private String register(String email) throws Exception {
        return call(post("/api/v1/auth/register"), null,
                "{\"fullName\":\"Test User\",\"email\":\"" + email + "\",\"password\":\"Secret@123\"}", 201).get("accessToken").asText();
    }

    private List<String> bodies(String token) throws Exception {
        return call(get("/api/v1/notifications"), token, "", 200).findValuesAsText("body");
    }

    private JsonNode call(MockHttpServletRequestBuilder req, String token, String body, int expected) throws Exception {
        req.remoteAddress(toString()); // one address per test, or together they hit the login rate limit
        if (token != null) req.header("Authorization", "Bearer " + token);
        return json.readTree(mockMvc.perform(req.contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().is(expected)).andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8));
    }
}
