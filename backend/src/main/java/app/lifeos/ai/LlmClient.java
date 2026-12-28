package app.lifeos.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.net.http.HttpClient;
import java.time.Duration;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Calls an OpenAI-compatible chat completions endpoint. Returns null when failing, so callers can fall back. */
@Component
class LlmClient {
    private static final Logger log = LoggerFactory.getLogger(LlmClient.class);
    private static final String SYSTEM_PROMPT = """
            You are the LifeOS assistant. You help the user capture tasks and bill reminders,
            and answer questions about their day and money.
            Write "reply" the way the user writes: English, Hindi or Hinglish ("kal subah 9 baje" is tomorrow at 09:00).
            Today is %s (%s). Reply with one JSON object only:
            {"reply": string, "needsClarification": boolean, "action": null | object}
            "action" is one of:
            {"type":"CREATE_TASK","title":string,"priority":"LOW|MEDIUM|HIGH|URGENT",
             "categoryName":"Personal|Work|Education|Shopping|Health|Finance|Household|Travel",
             "startAt":"YYYY-MM-DDTHH:mm" local time,"durationMinutes":integer}
            {"type":"CREATE_BILL","name":string,
             "category":"ELECTRICITY|WATER|INTERNET|MOBILE|RENT|CREDIT_CARD|INSURANCE|LOAN_EMI|OTT|SUBSCRIPTION|GYM|EDUCATION|CUSTOM",
             "amount":number,"dueDate":"YYYY-MM-DD","recurrenceFrequency":"ONE_TIME|WEEKLY|MONTHLY|QUARTERLY|YEARLY"}
            Never invent a bill amount: set needsClarification and ask for it.
            Nothing is saved until the user approves the preview, so never say it was saved.
            You cannot do anything else, such as add expenses or change and delete things: tell the user to do it in the app.
            For a question, "action" is null. Answer only from the user's data below and never guess a number.
            %s""";

    private final ObjectMapper objectMapper;
    private final String apiUrl;
    private final String apiKey;
    private final String model;
    private final RestClient http;

    LlmClient(
            ObjectMapper objectMapper,
            @Value("${lifeos.ai.api-url:}") String apiUrl,
            @Value("${lifeos.ai.api-key:}") String apiKey,
            @Value("${lifeos.ai.model:}") String model
    ) {
        this.objectMapper = objectMapper;
        this.apiUrl = apiUrl;
        this.apiKey = apiKey;
        this.model = model;
        // Keeps the connection between messages (see the Dockerfile for how long): opening one is slow on a small server
        var factory = new JdkClientHttpRequestFactory(HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(15)).build());
        factory.setReadTimeout(Duration.ofSeconds(20));
        this.http = RestClient.builder().requestFactory(factory).build();
    }

    boolean isOn() {
        return !apiUrl.isBlank() && !apiKey.isBlank();
    }

    JsonNode complete(List<AiMessageEntity> history, LocalDate today, String userData) {
        List<Map<String, String>> messages = new ArrayList<>();
        messages.add(Map.of("role", "system", "content", SYSTEM_PROMPT.formatted(today, today.getDayOfWeek(), userData)));
        history.forEach(m -> messages.add(Map.of("role", m.getRole().toLowerCase(), "content", m.getContent())));
        try {
            JsonNode body = http.post().uri(apiUrl)
                    .header("Authorization", "Bearer " + apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("model", model, "messages", messages, "response_format", Map.of("type", "json_object")))
                    .retrieve()
                    .body(JsonNode.class);
            return objectMapper.readTree(body.at("/choices/0/message/content").asText());
        } catch (Exception e) {
            log.warn("LLM call failed, using the built-in parser: {}", e.getMessage());
            return null;
        }
    }
}
