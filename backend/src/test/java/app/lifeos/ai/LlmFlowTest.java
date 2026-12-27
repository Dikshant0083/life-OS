package app.lifeos.ai;

import app.lifeos.ai.AiDtos.ChatRequest;
import app.lifeos.ai.AiDtos.ChatResponse;
import app.lifeos.auth.AuthDtos.RegisterRequest;
import app.lifeos.auth.AuthService;
import app.lifeos.expense.ExpenseDtos.ExpenseRequest;
import app.lifeos.expense.ExpenseService;
import app.lifeos.user.UserDtos.PreferencesDto;
import app.lifeos.user.UserService;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.io.IOException;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
class LlmFlowTest {
    private static HttpServer server;
    private static volatile String content;
    private static volatile String lastRequest;

    @Autowired AiService aiService;
    @Autowired AuthService authService;
    @Autowired ExpenseService expenseService;
    @Autowired UserService userService;

    @DynamicPropertySource
    static void llm(DynamicPropertyRegistry registry) throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", ex -> {
            lastRequest = new String(ex.getRequestBody().readAllBytes());
            byte[] body = new ObjectMapper().writeValueAsBytes(
                    Map.of("choices", List.of(Map.of("message", Map.of("content", content)))));
            ex.getResponseHeaders().add("Content-Type", "application/json");
            ex.sendResponseHeaders(content.isEmpty() ? 500 : 200, body.length);
            ex.getResponseBody().write(body);
            ex.close();
        });
        server.start();
        registry.add("lifeos.ai.api-url", () -> "http://127.0.0.1:" + server.getAddress().getPort() + "/v1/chat/completions");
        registry.add("lifeos.ai.api-key", () -> "test-key");
    }

    @AfterAll
    static void stop() { server.stop(0); }

    @Test
    void usesValidLlmOutputAndFallsBackOtherwise() {
        UUID user = authService.register(new RegisterRequest("Llm User", "llm@lifeos.app", "Secret@123", null, null)).user().id();

        content = """
                {"reply":"Here is your bill.","action":{"type":"CREATE_BILL","name":"Tata Power","category":"ELECTRICITY",
                 "amount":2100.50,"dueDate":"2027-01-10","recurrenceFrequency":"MONTHLY"}}""";
        ChatResponse ok = aiService.chat(user, new ChatRequest(null, "Add Tata Power 2100.50 on the 10th"));
        assertThat(ok.proposals()).singleElement().satisfies(p -> {
            assertThat(p.status()).isEqualTo("PENDING_APPROVAL");
            assertThat(p.payload()).containsEntry("name", "Tata Power").containsEntry("dueDate", "2027-01-10");
        });
        assertThat(aiService.confirmProposal(user, ok.proposals().get(0).id(), null).status()).isEqualTo("CONFIRMED");

        content = "{\"reply\":\"ok\",\"action\":{\"type\":\"CREATE_BILL\",\"name\":\"X\",\"category\":\"HACK\",\"amount\":-5}}";
        ChatResponse invalid = aiService.chat(user, new ChatRequest(ok.conversationId(), "Pay rent ₹18500 on the 5th"));
        assertThat(lastRequest).contains("Tata Power"); // earlier turns are sent as context
        assertThat(invalid.proposals()).singleElement().satisfies(p -> assertThat(p.payload()).containsEntry("name", "House Rent"));

        // The model gets the user's data only once they allow it
        assertThat(lastRequest).contains("has not let you read their data").doesNotContain("spent 250");
        expenseService.create(user, new ExpenseRequest("SPENT", new BigDecimal("250"), "FOOD", null, LocalDate.now(ZoneId.of("Asia/Kolkata")), null));
        userService.updatePreferences(user, new PreferencesDto("Asia/Kolkata", "INR", "LIGHT", "08:00", "22:00", "06:30", true, true));
        content = "{\"reply\":\"Aaj tak 250 kharch hue.\",\"action\":null}";
        ChatResponse answer = aiService.chat(user, new ChatRequest(null, "Aaj kya kharcha hua?"));
        assertThat(answer.assistantReply()).isEqualTo("Aaj tak 250 kharch hue.");
        assertThat(answer.proposals()).isEmpty();
        assertThat(lastRequest).contains("Tata Power").contains("spent 250").contains("FOOD=250");

        content = ""; // server error
        assertThat(aiService.chat(user, new ChatRequest(null, "Schedule 2 hours of Java study tomorrow")).proposals())
                .singleElement().satisfies(p -> assertThat(p.actionType()).isEqualTo("CREATE_TASK"));
    }
}
