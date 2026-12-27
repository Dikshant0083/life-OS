package app.lifeos;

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

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class LifeToolsTest {
    private static final LocalDate TODAY = LocalDate.now(ZoneId.of("Asia/Kolkata"));

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper json;

    @Test
    void aMonthlyPaymentIsListedAsPaidAndCanBeUndone() throws Exception {
        String token = register("paid@lifeos.app");
        String bill = call(post("/api/v1/bills"), token,
                "{\"name\":\"Gym fee\",\"category\":\"GYM\",\"amount\":900,\"dueDate\":\"2026-01-15\",\"recurrenceFrequency\":\"MONTHLY\"}", 201).get("id").asText();
        call(post("/api/v1/bills/" + bill + "/pay"), token, "{}", 200);

        JsonNode paid = call(get("/api/v1/bills"), token, "", 200).get("payments").get(0);
        assertThat(paid.get("name").asText()).isEqualTo("Gym fee");
        String undo = "/api/v1/bills/" + bill + "/payments/" + paid.get("id").asText();
        call(delete(undo), register("paid2@lifeos.app"), "", 404);
        call(delete(undo), token, "", 204);

        JsonNode after = call(get("/api/v1/bills"), token, "", 200);
        assertThat(after.get("payments")).isEmpty();
        for (JsonNode b : after.get("bills")) {
            if (b.get("id").asText().equals(bill)) assertThat(b.get("dueDate").asText()).isEqualTo("2026-01-15");
        }
    }

    @Test
    void customCategoriesWorkOnTasksAndStayPrivate() throws Exception {
        String token = register("cat@lifeos.app");
        String catId = call(post("/api/v1/tasks/categories"), token, "{\"name\":\"Guitar\"}", 201).get("id").asText();
        call(post("/api/v1/tasks/categories"), token, "{\"name\":\"guitar\"}", 409);
        JsonNode task = call(post("/api/v1/tasks"), token,
                "{\"title\":\"Practice\",\"categoryName\":\"Guitar\",\"recurrence\":{\"frequency\":\"YEARLY\"}}", 201);
        assertThat(task.get("category").get("name").asText()).isEqualTo("Guitar");
        call(post("/api/v1/tasks"), register("cat2@lifeos.app"), "{\"title\":\"X\",\"categoryId\":\"" + catId + "\"}", 404);
    }

    @Test
    void habitsCountStreaksAndCanBeUnticked() throws Exception {
        String token = register("habit@lifeos.app");
        String id = call(post("/api/v1/habits"), token, "{\"name\":\"Walk\"}", 201).get(0).get("id").asText();
        check(token, id, TODAY.minusDays(2), true, 200);
        assertThat(check(token, id, TODAY.minusDays(1), true, 200).get(0).get("streak").asInt()).isEqualTo(2);
        assertThat(check(token, id, TODAY, true, 200).get(0).get("streak").asInt()).isEqualTo(3);
        assertThat(check(token, id, TODAY, true, 200).get(0).get("doneDays")).hasSize(3);
        assertThat(check(token, id, TODAY.minusDays(1), false, 200).get(0).get("streak").asInt()).isEqualTo(1);
        check(token, id, TODAY.plusDays(1), true, 400);
        check(register("habit2@lifeos.app"), id, TODAY, true, 404);
    }

    @Test
    void dayPlanIsSavedOncePerDay() throws Exception {
        String token = register("day@lifeos.app");
        String taskId = call(post("/api/v1/tasks"), token, "{\"title\":\"Top\"}", 201).get("id").asText();
        call(put("/api/v1/day"), token, "{\"topTaskIds\":[\"" + taskId + "\"]}", 200);
        call(put("/api/v1/day"), token, "{\"topTaskIds\":[\"" + taskId + "\"],\"mood\":\"GREAT\",\"note\":\"Good one\"}", 200);
        JsonNode day = call(get("/api/v1/day"), token, "", 200);
        assertThat(day.get("topTaskIds").get(0).asText()).isEqualTo(taskId);
        assertThat(day.get("mood").asText()).isEqualTo("GREAT");
        call(put("/api/v1/day"), token, "{\"topTaskIds\":[],\"mood\":\"BAD\"}", 400);
    }

    @Test
    void billPhotosRoundTripAndAreOwnerOnly() throws Exception {
        String token = register("photo@lifeos.app");
        String bill = call(post("/api/v1/bills"), token,
                "{\"name\":\"Netflix\",\"category\":\"SUBSCRIPTION\",\"amount\":649,\"dueDate\":\"" + TODAY + "\"}", 201).get("id").asText();
        String files = "/api/v1/bills/" + bill + "/files";
        String photo = "{\"contentType\":\"image/png\",\"base64\":\"aGVsbG8=\"}";
        String fileId = call(post(files), token, photo, 201).get(0).get("id").asText();
        assertThat(call(get(files + "/" + fileId), token, "", 200).get("base64").asText()).isEqualTo("aGVsbG8=");
        call(get(files + "/" + fileId), register("photo2@lifeos.app"), "", 404);
        call(post(files), token, "{\"contentType\":\"text/html\",\"base64\":\"aGVsbG8=\"}", 400);
        call(post(files), token, "{\"contentType\":\"image/png\",\"base64\":\"***\"}", 400);
        call(delete(files + "/" + fileId), token, "", 204);
        assertThat(call(get(files), token, "", 200)).isEmpty();
    }

    @Test
    void tripSplitsToThePaisaAndSettlesUp() throws Exception {
        String token = register("trip@lifeos.app");
        JsonNode g = call(post("/api/v1/groups"), token, "{\"name\":\"Hills\",\"destination\":\"Manali\",\"startDate\":\"" + TODAY.plusDays(3)
                + "\",\"endDate\":\"" + TODAY.plusDays(6) + "\",\"friends\":[\"Asha\",\"Ravi\"]}", 201);
        String url = "/api/v1/groups/" + g.get("id").asText();
        List<String> ids = new ArrayList<>();
        g.get("members").forEach(m -> ids.add(m.get("id").asText()));
        assertThat(g.get("members").findValuesAsText("name")).containsExactly("You", "Asha", "Ravi");

        // Asha pays 100 for all three: 33.34 + 33.33 + 33.33
        g = call(post(url + "/expenses"), token, expense("Cab", "100", ids.get(1), ids, false), 201);
        assertThat(balances(g)).containsExactly(-33.34, 66.67, -33.33);
        assertThat(g.get("debts")).hasSize(2);

        g = call(post(url + "/expenses"), token, expense("Payment", "33.34", ids.get(0), List.of(ids.get(1)), true), 201);
        assertThat(balances(g)).containsExactly(0.0, 33.33, -33.33);
        assertThat(g.get("total").asDouble()).isEqualTo(100);
        call(post(url + "/expenses"), token, expense("Self", "5", ids.get(0), List.of(ids.get(0)), true), 400);

        call(delete(url + "/members/" + ids.get(2)), token, "", 409);
        assertThat(call(put(url + "/members/" + ids.get(1)), token, "{\"name\":\"Asha\",\"upiId\":\"asha@okaxis\"}", 200)
                .get("members").get(1).get("upiId").asText()).isEqualTo("asha@okaxis");
        assertThat(call(put(url + "/members/" + ids.get(1)), token, "{\"name\":\"Asha\",\"upiId\":\"not a upi\"}", 400)
                .get("message").asText()).isEqualTo("A UPI ID looks like name@bank");

        String item = call(post(url + "/items"), token, "{\"kind\":\"PACK\",\"title\":\"Jacket\"}", 201).get("items").get(0).get("id").asText();
        assertThat(call(patch(url + "/items/" + item), token, "{\"done\":true}", 200).get("items").get(0).get("done").asBoolean()).isTrue();

        call(get(url), register("trip2@lifeos.app"), "", 404);
        call(put(url), token, "{\"name\":\"Hills\",\"startDate\":\"2026-12-10\",\"endDate\":\"2026-12-09\"}", 400);
        call(delete(url), token, "", 204);
        assertThat(call(get("/api/v1/groups"), token, "", 200)).isEmpty();
    }

    @Test
    void aFriendJoinsAGroupWithACodeAndSharesIt() throws Exception {
        String owner = register("owner@lifeos.app");
        String friend = register("friend@lifeos.app");
        JsonNode g = call(post("/api/v1/groups"), owner, "{\"name\":\"Home\",\"friends\":[\"Asha\",\"Ravi\"]}", 201);
        assertThat(g.get("owner").asBoolean()).isTrue();
        String url = "/api/v1/groups/" + g.get("id").asText();
        List<String> ids = new ArrayList<>();
        g.get("members").forEach(m -> ids.add(m.get("id").asText()));
        call(post(url + "/expenses"), owner, expense("Gas", "90", ids.get(0), ids, false), 201);

        String code = call(post(url + "/members/" + ids.get(1) + "/invite"), owner, "", 200).get("code").asText();
        call(get(url), friend, "", 404);
        call(post("/api/v1/groups/join"), friend, "{\"code\":\"WRONG222\"}", 404);
        call(post("/api/v1/groups/join"), owner, "{\"code\":\"" + code + "\"}", 409);
        JsonNode joined = call(post("/api/v1/groups/join"), friend, "{\"code\":\" " + code.toLowerCase() + "\"}", 200);
        assertThat(joined.get("owner").asBoolean()).isFalse();
        assertThat(joined.get("members").findValuesAsText("name")).containsExactly("Test User", "You", "Ravi");
        assertThat(balances(joined)).containsExactly(60.0, -30.0, -30.0);
        call(post("/api/v1/groups/join"), register("late@lifeos.app"), "{\"code\":\"" + code + "\"}", 404); // works once

        call(post(url + "/items"), friend, "{\"kind\":\"PLAN\",\"title\":\"Buy milk\"}", 201);
        assertThat(call(get("/api/v1/groups"), owner, "", 200).get(0).get("items").get(0).get("title").asText()).isEqualTo("Buy milk");

        String hijack = "{\"name\":\"Me\",\"upiId\":\"thief@okaxis\"}";
        call(put(url + "/members/" + ids.get(0)), friend, hijack, 403);
        call(put(url + "/members/" + ids.get(1)), owner, hijack, 403);
        call(post(url + "/members/" + ids.get(2) + "/invite"), friend, "", 403);
        call(delete(url), friend, "", 403);

        // Leaving keeps the name and the balances
        call(delete(url + "/members/" + ids.get(1)), friend, "", 200);
        call(get(url), friend, "", 404);
        assertThat(balances(call(get(url), owner, "", 200))).containsExactly(60.0, -30.0, -30.0);

        // The owner's account goes, the group stays with whoever joined
        code = call(post(url + "/members/" + ids.get(1) + "/invite"), owner, "", 200).get("code").asText();
        call(post("/api/v1/groups/join"), friend, "{\"code\":\"" + code + "\"}", 200);
        mockMvc.perform(delete("/api/v1/me").header("Authorization", "Bearer " + owner)).andExpect(status().is2xxSuccessful());
        JsonNode kept = call(get(url), friend, "", 200);
        assertThat(kept.get("owner").asBoolean()).isTrue();
        assertThat(kept.get("total").asDouble()).isEqualTo(90);
    }

    @Test
    void weeklyReportAndExportIncludeTheNewData() throws Exception {
        String token = register("week@lifeos.app");
        String taskId = call(post("/api/v1/tasks"), token, "{\"title\":\"Done\"}", 201).get("id").asText();
        call(post("/api/v1/tasks/" + taskId + "/complete"), token, "{}", 200);
        call(post("/api/v1/focus"), token, "{\"title\":\"Done\",\"minutes\":25}", 201);
        call(post("/api/v1/focus"), token, "{\"title\":\"Done\",\"minutes\":0}", 400);
        call(post("/api/v1/expenses"), token, "{\"direction\":\"SPENT\",\"amount\":80,\"category\":\"FOOD\",\"spentOn\":\"" + TODAY + "\"}", 201);
        JsonNode week = call(get("/api/v1/reports/week"), token, "", 200).get("week");
        assertThat(week.get("tasksDone").asInt()).isEqualTo(1);
        assertThat(week.get("tasksPerDay").get(TODAY.getDayOfWeek().getValue() - 1).asInt()).isEqualTo(1);
        assertThat(week.get("focusMinutes").asInt()).isEqualTo(25);
        assertThat(week.get("spent").asDouble()).isEqualTo(80);
        assertThat(call(get("/api/v1/reports/week?weeksAgo=1"), token, "", 200).get("week").get("tasksDone").asInt()).isZero();
        JsonNode export = call(get("/api/v1/me/export"), token, "", 200);
        assertThat(export.get("focusSessions")).hasSize(1);
        assertThat(export.has("groupsAndTrips")).isTrue();
    }

    private JsonNode check(String token, String habit, LocalDate day, boolean done, int expected) throws Exception {
        return call(put("/api/v1/habits/" + habit + "/check"), token, "{\"day\":\"" + day + "\",\"done\":" + done + "}", expected);
    }

    private static String expense(String title, String amount, String paidBy, List<String> people, boolean settlement) {
        return "{\"title\":\"%s\",\"amount\":%s,\"paidBy\":\"%s\",\"splitWith\":[\"%s\"],\"spentOn\":\"%s\",\"settlement\":%s}"
                .formatted(title, amount, paidBy, String.join("\",\"", people), TODAY, settlement);
    }

    private static List<Double> balances(JsonNode group) {
        List<Double> out = new ArrayList<>();
        group.get("members").forEach(m -> out.add(m.get("balance").asDouble()));
        return out;
    }

    private String register(String email) throws Exception {
        return call(post("/api/v1/auth/register"), null,
                "{\"fullName\":\"Test User\",\"email\":\"" + email + "\",\"password\":\"Secret@123\"}", 201).get("accessToken").asText();
    }

    private JsonNode call(MockHttpServletRequestBuilder req, String token, String body, int expected) throws Exception {
        req.remoteAddress(toString()); // one address per test, or together they hit the login rate limit
        if (token != null) req.header("Authorization", "Bearer " + token);
        return json.readTree(mockMvc.perform(req.contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().is(expected)).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8));
    }
}
