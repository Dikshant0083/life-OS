package app.lifeos.expense;

import app.lifeos.auth.UserPreferencesEntity;
import app.lifeos.auth.UserPreferencesRepository;
import app.lifeos.common.ApiException;
import app.lifeos.expense.ExpenseDtos.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class ExpenseService {
    private final ExpenseRepository expenseRepo;
    private final UserPreferencesRepository prefsRepo;

    public ExpenseService(ExpenseRepository expenseRepo, UserPreferencesRepository prefsRepo) {
        this.expenseRepo = expenseRepo;
        this.prefsRepo = prefsRepo;
    }

    @Transactional(readOnly = true)
    public ExpenseMonthResponse month(UUID userId, YearMonth month) {
        UserPreferencesEntity prefs = prefs(userId);
        List<ExpenseResponse> items = expenseRepo
                .findByUserIdAndSpentOnBetweenOrderBySpentOnDescCreatedAtDesc(userId, month.atDay(1), month.atEndOfMonth())
                .stream().map(this::toResponse).toList();
        return new ExpenseMonthResponse(sum(items, "SPENT"), sum(items, "RECEIVED"), prefs.getMonthlyBudget(), prefs.getCurrency(), items);
    }

    @Transactional(readOnly = true)
    public List<ExpenseResponse> listAll(UUID userId) {
        return expenseRepo.findByUserIdOrderBySpentOnDescCreatedAtDesc(userId).stream().map(this::toResponse).toList();
    }

    /** The same bank reference returns the entry already saved, so an SMS can be sent again safely. */
    @Transactional
    public ExpenseResponse create(UUID userId, ExpenseRequest req) {
        if (req.sourceRef() != null) {
            var saved = expenseRepo.findByUserIdAndSourceRef(userId, req.sourceRef());
            if (saved.isPresent()) return toResponse(saved.get());
        }
        return save(blank(userId, req, prefs(userId).getCurrency()), req);
    }

    @Transactional
    public int createAll(UUID userId, List<ExpenseRequest> reqs) {
        List<String> refs = reqs.stream().map(ExpenseRequest::sourceRef).filter(Objects::nonNull).toList();
        Set<String> seen = expenseRepo.findByUserIdAndSourceRefIn(userId, refs).stream().map(ExpenseEntity::getSourceRef).collect(Collectors.toSet());
        String currency = prefs(userId).getCurrency();
        int added = 0;
        for (ExpenseRequest req : reqs) {
            if (req.sourceRef() != null && !seen.add(req.sourceRef())) continue;
            save(blank(userId, req, currency), req);
            added++;
        }
        return added;
    }

    private ExpenseEntity blank(UUID userId, ExpenseRequest req, String currency) {
        ExpenseEntity e = new ExpenseEntity();
        e.setUserId(userId);
        e.setSourceRef(req.sourceRef());
        e.setCurrency(currency);
        return e;
    }

    @Transactional
    public ExpenseResponse update(UUID userId, UUID id, ExpenseRequest req) {
        return save(find(userId, id), req);
    }

    @Transactional
    public void delete(UUID userId, UUID id) {
        expenseRepo.delete(find(userId, id));
    }

    @Transactional
    public void setBudget(UUID userId, BigDecimal amount) {
        UserPreferencesEntity prefs = prefs(userId);
        prefs.setMonthlyBudget(amount);
        prefsRepo.save(prefs);
    }

    private ExpenseResponse save(ExpenseEntity e, ExpenseRequest req) {
        e.setDirection(req.direction());
        e.setAmount(req.amount());
        e.setCategory(req.category());
        e.setNote(req.note() == null || req.note().isBlank() ? null : req.note().trim());
        e.setSpentOn(req.spentOn());
        return toResponse(expenseRepo.save(e));
    }

    private ExpenseEntity find(UUID userId, UUID id) {
        return expenseRepo.findByIdAndUserId(id, userId)
                .orElseThrow(() -> ApiException.notFound("Expense not found"));
    }

    private UserPreferencesEntity prefs(UUID userId) {
        return prefsRepo.findById(userId).orElseGet(() -> {
            UserPreferencesEntity p = new UserPreferencesEntity();
            p.setUserId(userId);
            return p;
        });
    }

    private BigDecimal sum(List<ExpenseResponse> items, String direction) {
        return items.stream().filter(e -> direction.equals(e.direction()))
                .map(ExpenseResponse::amount).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private ExpenseResponse toResponse(ExpenseEntity e) {
        return new ExpenseResponse(e.getId(), e.getDirection(), e.getAmount(), e.getCurrency(), e.getCategory(), e.getNote(), e.getSpentOn());
    }
}
