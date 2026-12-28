package app.lifeos.ai;

import app.lifeos.ai.AiDtos.*;
import app.lifeos.auth.UserEntity;
import app.lifeos.auth.UserPreferencesEntity;
import app.lifeos.auth.UserPreferencesRepository;
import app.lifeos.auth.UserRepository;
import app.lifeos.bill.BillDtos.*;
import app.lifeos.bill.BillService;
import app.lifeos.common.ApiException;
import app.lifeos.dashboard.DashboardDtos.TodayDashboardResponse;
import app.lifeos.dashboard.DashboardService;
import app.lifeos.expense.ExpenseDtos.ExpenseResponse;
import app.lifeos.expense.ExpenseService;
import app.lifeos.task.TaskDtos.*;
import app.lifeos.task.TaskService;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
public class AiService {
    private static final Logger log = LoggerFactory.getLogger(AiService.class);
    private static final Set<String> PRIORITIES = Set.of("LOW", "MEDIUM", "HIGH", "URGENT");
    private static final Set<String> BILL_CATEGORIES = Set.of("ELECTRICITY", "WATER", "INTERNET", "MOBILE", "RENT",
            "CREDIT_CARD", "INSURANCE", "LOAN_EMI", "OTT", "SUBSCRIPTION", "GYM", "EDUCATION", "CUSTOM");
    private static final Set<String> BILL_FREQUENCIES = Set.of("ONE_TIME", "WEEKLY", "MONTHLY", "QUARTERLY", "YEARLY");
    private static final Pattern AMOUNT_PATTERN = Pattern.compile("(?:₹|rs\\.?|inr)?\\s*(\\d{2,7}(?:\\.\\d{1,2})?)", Pattern.CASE_INSENSITIVE);
    private static final Pattern HOURS_PATTERN = Pattern.compile("(\\d+|two|one|three)\\s*hours?", Pattern.CASE_INSENSITIVE);

    private final AiConversationRepository convRepo;
    private final AiMessageRepository msgRepo;
    private final AiActionProposalRepository propRepo;
    private final UserRepository userRepo;
    private final TaskService taskService;
    private final BillService billService;
    private final DashboardService dashboardService;
    private final ObjectMapper objectMapper;
    private final LlmClient llmClient;
    private final ExpenseService expenseService;
    private final UserPreferencesRepository prefsRepo;

    @Value("${lifeos.ai.free-daily-limit:100}")
    private int freeDailyLimit;

    @Value("${lifeos.ai.plus-daily-limit:200}")
    private int plusDailyLimit;

    public AiService(
            AiConversationRepository convRepo,
            AiMessageRepository msgRepo,
            AiActionProposalRepository propRepo,
            UserRepository userRepo,
            TaskService taskService,
            BillService billService,
            DashboardService dashboardService,
            ObjectMapper objectMapper,
            LlmClient llmClient,
            ExpenseService expenseService,
            UserPreferencesRepository prefsRepo
    ) {
        this.convRepo = convRepo;
        this.msgRepo = msgRepo;
        this.propRepo = propRepo;
        this.userRepo = userRepo;
        this.taskService = taskService;
        this.billService = billService;
        this.dashboardService = dashboardService;
        this.objectMapper = objectMapper;
        this.llmClient = llmClient;
        this.expenseService = expenseService;
        this.prefsRepo = prefsRepo;
    }

    // Not transactional: the LLM call can take seconds and must not hold a database connection
    public ChatResponse chat(UUID userId, ChatRequest req) {
        UserEntity user = userRepo.findById(userId).orElseThrow(() -> ApiException.notFound("User not found"));
        int limit = "FREE".equalsIgnoreCase(user.getPlanTier()) ? freeDailyLimit : plusDailyLimit;
        Instant startOfDay = LocalDate.now(taskService.userZone(userId)).atStartOfDay(taskService.userZone(userId)).toInstant();
        long usedToday = msgRepo.countByUserIdAndRoleAndCreatedAtAfter(userId, "USER", startOfDay);
        if (usedToday >= limit) {
            throw ApiException.tooManyRequests("Daily AI prompt limit reached (" + limit + "/day)");
        }

        AiConversationEntity conv = (req.conversationId() != null)
                ? convRepo.findByIdAndUserId(req.conversationId(), userId).orElseThrow(() -> ApiException.notFound("Conversation not found"))
                : createConversation(userId, req.message());

        saveMessage(conv.getId(), userId, "USER", req.message().trim());

        ChatOutcome outcome = interpretAndDraft(userId, conv.getId(), req.message().trim());
        saveMessage(conv.getId(), userId, "ASSISTANT", outcome.reply());

        int remaining = Math.max(0, (int) (limit - (usedToday + 1)));
        return new ChatResponse(conv.getId(), outcome.reply(), outcome.needsClarification(), outcome.quickReplies(), outcome.proposals(), remaining);
    }

    @Transactional
    public ProposalDto confirmProposal(UUID userId, UUID proposalId, ConfirmProposalRequest req) {
        AiActionProposalEntity proposal = propRepo.findByIdAndUserId(proposalId, userId)
                .orElseThrow(() -> ApiException.notFound("Proposal not found"));
        if (!"PENDING_APPROVAL".equals(proposal.getStatus())) {
            throw ApiException.badRequest("ALREADY_RESOLVED", "This preview action has already been " + proposal.getStatus().toLowerCase());
        }

        Map<String, Object> payload = parseJson(proposal.getPayloadJson());
        if (req != null && req.overrides() != null) {
            payload.putAll(req.overrides());
        }

        switch (proposal.getActionType()) {
            case "CREATE_TASK" -> executeCreateTask(userId, payload);
            case "CREATE_BILL" -> executeCreateBill(userId, payload);
            default -> throw ApiException.badRequest("UNSUPPORTED_ACTION", "Unsupported AI action type");
        }

        proposal.setStatus("CONFIRMED");
        proposal.setResolvedAt(Instant.now());
        proposal.setPayloadJson(writeJson(payload));
        propRepo.save(proposal);

        return new ProposalDto(proposal.getId(), proposal.getActionType(), proposal.getSummaryText(), proposal.getStatus(), payload);
    }

    @Transactional
    public ProposalDto rejectProposal(UUID userId, UUID proposalId) {
        AiActionProposalEntity proposal = propRepo.findByIdAndUserId(proposalId, userId)
                .orElseThrow(() -> ApiException.notFound("Proposal not found"));
        proposal.setStatus("REJECTED");
        proposal.setResolvedAt(Instant.now());
        propRepo.save(proposal);
        return new ProposalDto(proposal.getId(), proposal.getActionType(), proposal.getSummaryText(), proposal.getStatus(), parseJson(proposal.getPayloadJson()));
    }

    @Transactional(readOnly = true)
    public List<ConversationSummaryDto> listConversations(UUID userId) {
        return convRepo.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(c -> new ConversationSummaryDto(c.getId(), c.getTitle(), c.getCreatedAt()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<MessageDto> getMessages(UUID userId, UUID conversationId) {
        convRepo.findByIdAndUserId(conversationId, userId).orElseThrow(() -> ApiException.notFound("Conversation not found"));
        return msgRepo.findByConversationIdOrderByCreatedAtAsc(conversationId).stream()
                .map(m -> new MessageDto(m.getId(), m.getRole(), m.getContent(), m.getCreatedAt()))
                .toList();
    }

    private record ChatOutcome(String reply, boolean needsClarification, List<String> quickReplies, List<ProposalDto> proposals) {}

    private ChatOutcome interpretAndDraft(UUID userId, UUID convId, String raw) {
        String lower = raw.toLowerCase(Locale.ROOT);
        ZoneId zone = taskService.userZone(userId);
        LocalDate today = LocalDate.now(zone);

        // With consent the model sees the user's data and answers best; without it the built-in answers below come first
        boolean mayReadData = prefsRepo.findById(userId).map(UserPreferencesEntity::isAiRoutineConsent).orElse(false);
        ChatOutcome fromLlm = mayReadData ? draftWithLlm(userId, convId, zone, today, true) : null;
        if (fromLlm != null) return fromLlm;

        if (lower.contains("what do i need") || lower.contains("today") && (lower.contains("what") || lower.contains("need") || lower.contains("complete"))
                || SpokenText.word(lower, "aaj") && SpokenText.word(lower, "kya")) {
            TodayDashboardResponse dash = dashboardService.getTodayDashboard(userId);
            String reply = String.format("Today you have %d task(s) (%d completed, %d overdue) and %d bill(s) due. Top focus: %s",
                    dash.totalTodayCount(), dash.completedTodayCount(), dash.overdueTasks().size(), dash.dueTodayBills().size(), dash.aiDailySuggestion());
            return new ChatOutcome(reply, false, List.of("Plan my day", "Which bills are due this week?"), List.of());
        }

        if (lower.contains("bill") && extractAmount(raw) == null && (lower.contains("which") || lower.contains("due") || lower.contains("week"))) {
            var bills = billService.listOverview(userId, "UPCOMING").bills();
            if (bills.isEmpty()) {
                return new ChatOutcome("You have no upcoming bills right now.", false, List.of("Add electricity bill ₹1500"), List.of());
            }
            String list = bills.stream().limit(4)
                    .map(b -> b.name() + " (₹" + b.amount().stripTrailingZeros().toPlainString() + " on " + b.dueDate() + ")")
                    .reduce((a, b) -> a + ", " + b).orElse("");
            return new ChatOutcome("Upcoming bills: " + list, false, List.of("Plan my day"), List.of());
        }

        if (lower.contains("miss") && lower.contains("yesterday")) {
            var overdue = taskService.listTasks(userId, "OVERDUE", null, null, null);
            if (overdue.isEmpty()) {
                return new ChatOutcome("Great news — you didn't miss any pending tasks from yesterday!", false, List.of("Plan my day"), List.of());
            }
            String missed = overdue.stream().limit(4).map(TaskResponse::title).reduce((a, b) -> a + ", " + b).orElse("");
            return new ChatOutcome("You have " + overdue.size() + " overdue item(s): " + missed + ". Want me to help prioritise today?", false, List.of("Plan my day"), List.of());
        }

        if (lower.contains("plan my day")) {
            TodayDashboardResponse dash = dashboardService.getTodayDashboard(userId);
            StringBuilder plan = new StringBuilder("Here is a calm plan for today:\n");
            int hour = 9;
            for (TaskResponse t : dash.todayTasks().stream().filter(t -> "PENDING".equals(t.status())).limit(4).toList()) {
                plan.append(String.format("• %02d:00 — %s (%s)\n", hour, t.title(), t.priority()));
                hour += 2;
            }
            if (!dash.dueTodayBills().isEmpty()) {
                plan.append("• 17:30 — Review & mark today's due bill(s) paid.");
            }
            return new ChatOutcome(plan.toString().trim(), false, List.of("Which bills are due this week?"), List.of());
        }

        if (!mayReadData) fromLlm = draftWithLlm(userId, convId, zone, today, false);
        if (fromLlm != null) return fromLlm;

        // Action intents: Bill + Task drafting (Preview-Before-Save!)
        boolean looksLikeBill = SpokenText.word(lower, "rent|kiraya|bills?|electricity|bijli|wi-?fi|internet|recharge|emi");

        if (looksLikeBill) {
            BigDecimal amount = extractAmount(raw);
            if (amount == null) {
                return new ChatOutcome(
                        "I'd love to draft that recurring bill for you. What amount (in ₹) should I set?",
                        true,
                        List.of("₹18,500", "₹1,500", "₹999"),
                        List.of()
                );
            }
            LocalDate named = SpokenText.day(raw, today);
            LocalDate dueDate = named == null ? today : named;
            String freq = SpokenText.word(lower, "every month|monthly|har mahine|har maheene") ? "MONTHLY" : "ONE_TIME";
            ProposalDto p = proposeBill(convId, userId, inferBillName(lower), inferBillCategory(lower), amount, dueDate, freq);
            return new ChatOutcome("I drafted this bill reminder for you. Please review and approve to save:", false, List.of(), List.of(p));
        }

        // Default: Task creation preview
        ZonedDateTime start = SpokenText.start(raw, ZonedDateTime.now(zone));
        int durationMins = extractDurationMinutes(lower);
        String cleanTitle = SpokenText.title(raw);
        String priority = (lower.contains("urgent") || lower.contains("asap")) ? "URGENT"
                : (lower.contains("study") || lower.contains("important") ? "HIGH" : "MEDIUM");
        String categoryName = lower.contains("shop") || lower.contains("grocer") ? "Shopping"
                : (lower.contains("study") || lower.contains("java") ? "Education" : "Personal");

        ProposalDto p = proposeTask(convId, userId, cleanTitle, priority, categoryName, start, durationMins);
        return new ChatOutcome("I prepared a structured task preview. Tap Approve & Save when ready:", false, List.of(), List.of(p));
    }

    /** Null when the LLM is off, fails, or returns something that does not validate. */
    private ChatOutcome draftWithLlm(UUID userId, UUID convId, ZoneId zone, LocalDate today, boolean mayReadData) {
        if (!llmClient.isOn()) return null;
        List<AiMessageEntity> history = msgRepo.findByConversationIdOrderByCreatedAtAsc(convId);
        JsonNode out = llmClient.complete(history.subList(Math.max(0, history.size() - 6), history.size()), today,
                mayReadData ? userData(userId, zone, today) : "The user has not let you read their data. They can allow it in Profile.");
        if (out == null) return null;
        try {
            String reply = out.path("reply").asText("").trim();
            require(!reply.isEmpty(), "reply");
            JsonNode a = out.path("action");
            if (!a.isObject()) {
                return new ChatOutcome(reply, out.path("needsClarification").asBoolean(), List.of(), List.of());
            }
            ProposalDto p = switch (a.path("type").asText()) {
                case "CREATE_BILL" -> {
                    String name = a.path("name").asText("").trim();
                    BigDecimal amount = new BigDecimal(a.path("amount").asText());
                    require(!name.isEmpty() && name.length() <= 160, "name");
                    require(amount.signum() > 0 && amount.compareTo(new BigDecimal("999999999999")) < 0, "amount");
                    yield proposeBill(convId, userId, name, oneOf(BILL_CATEGORIES, a, "category"), amount,
                            LocalDate.parse(a.path("dueDate").asText()), oneOf(BILL_FREQUENCIES, a, "recurrenceFrequency"));
                }
                case "CREATE_TASK" -> {
                    String title = a.path("title").asText("").trim();
                    int mins = a.path("durationMinutes").asInt(60);
                    require(!title.isEmpty() && title.length() <= 200, "title");
                    require(mins > 0 && mins <= 1440, "durationMinutes");
                    yield proposeTask(convId, userId, title, oneOf(PRIORITIES, a, "priority"), a.path("categoryName").asText("Personal"),
                            LocalDateTime.parse(a.path("startAt").asText()).atZone(zone), mins);
                }
                default -> throw new IllegalArgumentException("type");
            };
            return new ChatOutcome(reply, false, List.of(), List.of(p));
        } catch (IllegalArgumentException | DateTimeException e) {
            log.warn("Ignoring invalid LLM output: {}", e.getMessage());
            return null;
        }
    }

    private String userData(UUID userId, ZoneId zone, LocalDate today) {
        var money = expenseService.month(userId, YearMonth.from(today));
        Map<String, BigDecimal> spentOn = money.expenses().stream().filter(e -> "SPENT".equals(e.direction()))
                .collect(Collectors.toMap(ExpenseResponse::category, ExpenseResponse::amount, BigDecimal::add, TreeMap::new));
        String tasks = taskService.listTasks(userId, null, null, null, null).stream().filter(t -> "PENDING".equals(t.status())).limit(30)
                .map(t -> t.title() + (t.dueAt() == null ? "" : " (due " + t.dueAt().atZone(zone).toLocalDateTime().truncatedTo(ChronoUnit.MINUTES) + ")"))
                .collect(Collectors.joining("; "));
        String bills = billService.listOverview(userId, null).bills().stream().filter(b -> !"PAID".equals(b.effectiveStatus())).limit(20)
                .map(b -> b.name() + " " + b.amount() + " " + b.currency() + " (due " + b.dueDate() + ")").collect(Collectors.joining("; "));
        return "The user's data. Open tasks: %s. Unpaid bills: %s. This month in %s: spent %s, received %s, budget %s, spent by category %s."
                .formatted(tasks, bills, money.currency(), money.spent(), money.received(), money.budget(), spentOn);
    }

    private static void require(boolean ok, String field) {
        if (!ok) throw new IllegalArgumentException("invalid " + field);
    }

    private static String oneOf(Set<String> allowed, JsonNode node, String field) {
        String value = node.path(field).asText();
        require(allowed.contains(value), field);
        return value;
    }

    private ProposalDto proposeBill(UUID convId, UUID userId, String name, String category, BigDecimal amount, LocalDate dueDate, String freq) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("name", name);
        payload.put("category", category);
        payload.put("amount", amount);
        payload.put("currency", "INR");
        payload.put("dueDate", dueDate.toString());
        payload.put("recurrenceFrequency", freq);
        payload.put("reminderDaysBefore", 2);
        String summary = String.format("Bill: %s • ₹%s (%s, due %s)", name, amount.stripTrailingZeros().toPlainString(), freq, dueDate);
        return saveProposal(convId, userId, "CREATE_BILL", summary, payload);
    }

    private ProposalDto proposeTask(UUID convId, UUID userId, String title, String priority, String categoryName, ZonedDateTime start, int durationMins) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("title", title);
        payload.put("priority", priority);
        payload.put("categoryName", categoryName);
        payload.put("dueAt", start.plusMinutes(durationMins).toInstant().toString());
        payload.put("scheduledStartAt", start.toInstant().toString());
        payload.put("durationMinutes", durationMins);
        String summary = String.format("Task: %s • %s (%d min on %s at %s)", title, priority, durationMins, start.toLocalDate(), start.toLocalTime().truncatedTo(ChronoUnit.MINUTES));
        return saveProposal(convId, userId, "CREATE_TASK", summary, payload);
    }

    private void executeCreateTask(UUID userId, Map<String, Object> p) {
        String title = String.valueOf(p.getOrDefault("title", "New Task"));
        String priority = String.valueOf(p.getOrDefault("priority", "MEDIUM"));
        String categoryName = p.get("categoryName") != null ? String.valueOf(p.get("categoryName")) : "Personal";
        Instant dueAt = p.get("dueAt") != null ? Instant.parse(String.valueOf(p.get("dueAt"))) : null;
        Instant startAt = p.get("scheduledStartAt") != null ? Instant.parse(String.valueOf(p.get("scheduledStartAt"))) : null;
        Integer dur = p.get("durationMinutes") instanceof Number n ? n.intValue() : 60;
        taskService.createTask(userId, new CreateTaskRequest(title, null, priority, null, categoryName, dueAt, startAt, dur, startAt, null));
    }

    private void executeCreateBill(UUID userId, Map<String, Object> p) {
        String name = String.valueOf(p.getOrDefault("name", "Bill"));
        String category = String.valueOf(p.getOrDefault("category", "CUSTOM"));
        BigDecimal amount = new BigDecimal(String.valueOf(p.get("amount")));
        String currency = String.valueOf(p.getOrDefault("currency", "INR"));
        LocalDate dueDate = LocalDate.parse(String.valueOf(p.get("dueDate")));
        String freq = String.valueOf(p.getOrDefault("recurrenceFrequency", "MONTHLY"));
        int remDays = p.get("reminderDaysBefore") instanceof Number n ? n.intValue() : 2;
        billService.createBill(userId, new CreateBillRequest(name, category, amount, currency, dueDate, freq, remDays, "Created via LifeOS AI"));
    }

    private ProposalDto saveProposal(UUID convId, UUID userId, String type, String summary, Map<String, Object> payload) {
        AiActionProposalEntity entity = new AiActionProposalEntity();
        entity.setConversationId(convId);
        entity.setUserId(userId);
        entity.setActionType(type);
        entity.setSummaryText(summary);
        entity.setPayloadJson(writeJson(payload));
        entity.setStatus("PENDING_APPROVAL");
        entity = propRepo.save(entity);
        return new ProposalDto(entity.getId(), entity.getActionType(), entity.getSummaryText(), entity.getStatus(), payload);
    }

    private AiConversationEntity createConversation(UUID userId, String firstMsg) {
        AiConversationEntity conv = new AiConversationEntity();
        conv.setUserId(userId);
        conv.setTitle(firstMsg.length() > 48 ? firstMsg.substring(0, 48) + "..." : firstMsg);
        return convRepo.save(conv);
    }

    private void saveMessage(UUID convId, UUID userId, String role, String content) {
        AiMessageEntity m = new AiMessageEntity();
        m.setConversationId(convId);
        m.setUserId(userId);
        m.setRole(role);
        m.setContent(content);
        msgRepo.save(m);
    }

    private BigDecimal extractAmount(String text) {
        Matcher m = AMOUNT_PATTERN.matcher(text.replace(",", ""));
        while (m.find()) {
            BigDecimal val = new BigDecimal(m.group(1));
            if (val.compareTo(BigDecimal.valueOf(31)) > 0) return val;
        }
        return null;
    }

    private int extractDurationMinutes(String lower) {
        Matcher m = HOURS_PATTERN.matcher(lower);
        if (m.find()) {
            String raw = m.group(1);
            int hrs = switch (raw) {
                case "one" -> 1;
                case "two" -> 2;
                case "three" -> 3;
                default -> Integer.parseInt(raw);
            };
            return hrs * 60;
        }
        return 60;
    }

    private String inferBillName(String lower) {
        if (SpokenText.word(lower, "rent|kiraya")) return "House Rent";
        if (SpokenText.word(lower, "electricity|bijli")) return "Electricity Bill";
        if (lower.contains("wifi") || lower.contains("internet")) return "Internet Fiber Bill";
        if (lower.contains("recharge") || lower.contains("mobile")) return "Mobile Recharge";
        return "Recurring Bill";
    }

    private String inferBillCategory(String lower) {
        if (SpokenText.word(lower, "rent|kiraya")) return "RENT";
        if (SpokenText.word(lower, "electricity|bijli")) return "ELECTRICITY";
        if (lower.contains("wifi") || lower.contains("internet")) return "INTERNET";
        if (lower.contains("recharge") || lower.contains("mobile")) return "MOBILE";
        return "CUSTOM";
    }

    private String writeJson(Map<String, Object> map) {
        try { return objectMapper.writeValueAsString(map); }
        catch (Exception e) { throw new IllegalStateException("JSON serialization failed", e); }
    }

    private Map<String, Object> parseJson(String json) {
        try { return objectMapper.readValue(json, new TypeReference<>() {}); }
        catch (Exception e) { throw new IllegalStateException("JSON parse failed", e); }
    }
}
