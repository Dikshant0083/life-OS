package app.lifeos;

import app.lifeos.task.TaskReminderEntity;
import app.lifeos.task.TaskReminderRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class LifeOsIntegrationTests {

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired TaskReminderRepository reminderRepo;

    @Test
    void firebaseTestUserDashboardTasksBillsAndAiFlowWorkEndToEnd() throws Exception {
        // 1. Firebase Test User login seeds starter data
        String loginResp = mockMvc.perform(post("/api/v1/auth/firebase")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"aarav.test@lifeos.app","fullName":"Aarav Test","demoTestUser":true}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.user.testUser").value(true))
                .andReturn().getResponse().getContentAsString();

        JsonNode authJson = objectMapper.readTree(loginResp);
        String token = authJson.get("accessToken").asText();
        String refresh = authJson.get("refreshToken").asText();

        // 2. Dashboard returns seeded tasks & due bills
        mockMvc.perform(get("/api/v1/dashboard/today")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dueTodayBills[0].name").value("House Rent"))
                .andExpect(jsonPath("$.overdueTasks.length()").value(1));

        // 3. Create recurring daily task and complete twice -> no duplicate date
        String createdTask = mockMvc.perform(post("/api/v1/tasks")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "title":"Read System Design",
                                  "priority":"HIGH",
                                  "categoryName":"Education",
                                  "recurrence":{"frequency":"DAILY","intervalValue":1}
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String taskId = objectMapper.readTree(createdTask).get("id").asText();

        mockMvc.perform(post("/api/v1/tasks/" + taskId + "/complete")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"focusedMinutes\":25}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"));

        // Completing same task again must remain idempotent
        mockMvc.perform(post("/api/v1/tasks/" + taskId + "/complete")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"));

        // 4. AI chat creates proposal ONLY after explicit confirmation
        String chatResp = mockMvc.perform(post("/api/v1/ai/chat")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"Remind me to pay water bill ₹650 on the 15th of every month"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.proposals[0].status").value("PENDING_APPROVAL"))
                .andReturn().getResponse().getContentAsString();

        String proposalId = objectMapper.readTree(chatResp).get("proposals").get(0).get("id").asText();

        // Confirm proposal -> now bill appears in bills list
        mockMvc.perform(post("/api/v1/ai/proposals/" + proposalId + "/confirm")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONFIRMED"));

        String billsResp = mockMvc.perform(get("/api/v1/bills")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(billsResp).contains("House Rent");

        // 5. Refresh token rotation
        mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"refreshToken\":\"" + refresh + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty());
    }

    private JsonNode postJson(String path, String token, String body, int expected) throws Exception {
        var req = post(path).contentType(MediaType.APPLICATION_JSON).content(body);
        if (token != null) req.header("Authorization", "Bearer " + token);
        return objectMapper.readTree(mockMvc.perform(req).andExpect(status().is(expected))
                .andReturn().getResponse().getContentAsString());
    }

    @Test
    void invalidTokenGets401SoTheAppRefreshes() throws Exception {
        mockMvc.perform(get("/api/v1/tasks").header("Authorization", "Bearer expired")).andExpect(status().isUnauthorized());
    }

    @Test
    void demoLoginCannotTakeOverAPasswordAccount() throws Exception {
        postJson("/api/v1/auth/register", null,
                "{\"fullName\":\"Real User\",\"email\":\"real@lifeos.app\",\"password\":\"Secret@123\"}", 201);
        postJson("/api/v1/auth/firebase", null, "{\"email\":\"real@lifeos.app\",\"demoTestUser\":true}", 409);
    }

    @Test
    void otpResetReminderEditExportAndDeleteWork() throws Exception {
        String email = "flow@lifeos.app";
        JsonNode auth = postJson("/api/v1/auth/register", null,
                "{\"fullName\":\"Flow User\",\"email\":\"" + email + "\",\"password\":\"Secret@123\"}", 201);
        String token = auth.get("accessToken").asText();
        String emailJson = "{\"email\":\"" + email + "\"}";

        String code = postJson("/api/v1/auth/resend-verification", null, emailJson, 200).get("devVerificationCode").asText();
        postJson("/api/v1/auth/verify-email", null, "{\"email\":\"" + email + "\",\"code\":\"" + code + "\"}", 200);
        String reset = postJson("/api/v1/auth/forgot-password", null, emailJson, 200).get("devResetCode").asText();
        postJson("/api/v1/auth/reset-password", null,
                "{\"email\":\"" + email + "\",\"code\":\"" + reset + "\",\"newPassword\":\"Changed@123\"}", 200);
        postJson("/api/v1/auth/login", null, "{\"email\":\"" + email + "\",\"password\":\"Changed@123\"}", 200);

        String due = Instant.now().plusSeconds(3600).truncatedTo(ChronoUnit.SECONDS).toString();
        UUID taskId = UUID.fromString(postJson("/api/v1/tasks", token,
                "{\"title\":\"Call bank\",\"dueAt\":\"" + due + "\",\"recurrence\":{\"frequency\":\"DAILY\"}}", 201).get("id").asText());
        assertThat(reminders(taskId)).containsExactly(Instant.parse(due));

        String later = Instant.parse(due).plusSeconds(600).toString();
        mockMvc.perform(patch("/api/v1/tasks/" + taskId).header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Call HDFC\",\"categoryName\":\"Finance\",\"dueAt\":\"" + later + "\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.category.name").value("Finance"));
        assertThat(reminders(taskId)).containsExactly(Instant.parse(later));

        // The next occurrence of a recurring task must remind too
        postJson("/api/v1/tasks/" + taskId + "/complete", token, "{}", 200);
        assertThat(reminderRepo.findAll()).extracting(TaskReminderEntity::getRemindAt).contains(Instant.parse(later).plus(1, ChronoUnit.DAYS));

        mockMvc.perform(get("/api/v1/me/export").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.profile.emailVerified").value(true))
                .andExpect(jsonPath("$.tasks.length()").value(2))
                .andExpect(jsonPath("$.bills").isArray());

        mockMvc.perform(delete("/api/v1/me").header("Authorization", "Bearer " + token)).andExpect(status().isNoContent());
        postJson("/api/v1/auth/login", null, "{\"email\":\"" + email + "\",\"password\":\"Changed@123\"}", 401);
    }

    private List<Instant> reminders(UUID taskId) {
        return reminderRepo.findAll().stream().filter(r -> r.getTaskId().equals(taskId)).map(TaskReminderEntity::getRemindAt).toList();
    }
}
