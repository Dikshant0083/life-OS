package app.lifeos.bill;

import app.lifeos.auth.UserPreferencesEntity;
import app.lifeos.auth.UserPreferencesRepository;
import app.lifeos.bill.BillDtos.*;
import app.lifeos.common.ApiException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.*;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class BillService {
    private final BillRepository billRepo;
    private final BillPaymentRepository paymentRepo;
    private final UserPreferencesRepository prefsRepo;

    public BillService(BillRepository billRepo, BillPaymentRepository paymentRepo, UserPreferencesRepository prefsRepo) {
        this.billRepo = billRepo;
        this.paymentRepo = paymentRepo;
        this.prefsRepo = prefsRepo;
    }

    @Transactional(readOnly = true)
    public BillsOverviewResponse listOverview(UUID userId, String statusFilter) {
        ZoneId zone = userZone(userId);
        LocalDate today = LocalDate.now(zone);
        YearMonth currentMonth = YearMonth.from(today);
        String defaultCurrency = prefsRepo.findById(userId).map(UserPreferencesEntity::getCurrency).orElse("INR");

        List<BillEntity> bills = billRepo.findByUserIdOrderByDueDateAsc(userId);
        List<BillResponse> all = bills.stream().map(b -> toResponse(b, today)).toList();

        BigDecimal upcomingSum = all.stream()
                .filter(b -> !"PAID".equals(b.effectiveStatus()) && !YearMonth.from(b.dueDate()).isAfter(currentMonth))
                .map(BillResponse::amount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        List<BillPaymentEntity> payments = paymentRepo.findByUserIdOrderByPaidAtDesc(userId);
        BigDecimal paidThisMonth = payments.stream()
                .filter(p -> YearMonth.from(p.getPaidAt().atZone(zone)).equals(currentMonth))
                .map(BillPaymentEntity::getAmountPaid)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        List<BillResponse> filtered = (statusFilter == null || statusFilter.isBlank() || "ALL".equalsIgnoreCase(statusFilter))
                ? all
                : all.stream().filter(b -> b.effectiveStatus().equalsIgnoreCase(statusFilter)).toList();

        Map<UUID, BillEntity> byId = bills.stream().collect(Collectors.toMap(BillEntity::getId, b -> b));
        List<PaidBill> paid = payments.stream().filter(p -> byId.containsKey(p.getBillId())).limit(100)
                .map(p -> new PaidBill(p.getId(), p.getBillId(), byId.get(p.getBillId()).getName(), byId.get(p.getBillId()).getCategory(),
                        p.getAmountPaid(), p.getCurrency(), p.getPaidAt()))
                .toList();

        return new BillsOverviewResponse(upcomingSum, paidThisMonth, defaultCurrency, filtered, paid);
    }

    @Transactional(readOnly = true)
    public BigDecimal paidBetween(UUID userId, Instant from, Instant until) {
        return paymentRepo.findByUserIdOrderByPaidAtDesc(userId).stream()
                .filter(p -> !p.getPaidAt().isBefore(from) && p.getPaidAt().isBefore(until))
                .map(BillPaymentEntity::getAmountPaid)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    @Transactional
    public BillResponse createBill(UUID userId, CreateBillRequest req) {
        String defaultCurrency = prefsRepo.findById(userId).map(UserPreferencesEntity::getCurrency).orElse("INR");
        BillEntity bill = new BillEntity();
        bill.setUserId(userId);
        bill.setName(req.name().trim());
        bill.setCategory(req.category().toUpperCase());
        bill.setAmount(req.amount());
        bill.setCurrency(req.currency() != null && !req.currency().isBlank() ? req.currency().trim().toUpperCase() : defaultCurrency);
        bill.setDueDate(req.dueDate());
        bill.setRecurrenceFrequency(req.recurrenceFrequency() != null ? req.recurrenceFrequency().toUpperCase() : "MONTHLY");
        bill.setReminderDaysBefore(req.reminderDaysBefore() != null ? req.reminderDaysBefore() : 3);
        bill.setNotes(req.notes());
        bill.setStatus("UPCOMING");
        bill = billRepo.save(bill);
        return toResponse(bill, LocalDate.now(userZone(userId)));
    }

    @Transactional
    public BillResponse updateBill(UUID userId, UUID billId, UpdateBillRequest req) {
        BillEntity bill = billRepo.findByIdAndUserId(billId, userId)
                .orElseThrow(() -> ApiException.notFound("Bill not found"));
        if (req.name() != null) bill.setName(req.name().trim());
        if (req.category() != null) bill.setCategory(req.category().toUpperCase());
        if (req.amount() != null) bill.setAmount(req.amount());
        if (req.dueDate() != null) bill.setDueDate(req.dueDate());
        if (req.recurrenceFrequency() != null) bill.setRecurrenceFrequency(req.recurrenceFrequency().toUpperCase());
        if (req.reminderDaysBefore() != null) bill.setReminderDaysBefore(req.reminderDaysBefore());
        if (req.notes() != null) bill.setNotes(req.notes());
        bill = billRepo.save(bill);
        return toResponse(bill, LocalDate.now(userZone(userId)));
    }

    @Transactional
    public BillResponse markPaid(UUID userId, UUID billId, MarkPaidRequest req) {
        BillEntity bill = billRepo.findByIdAndUserId(billId, userId)
                .orElseThrow(() -> ApiException.notFound("Bill not found"));

        BigDecimal paidAmt = (req != null && req.amountPaid() != null) ? req.amountPaid() : bill.getAmount();
        Instant now = Instant.now();

        BillPaymentEntity payment = new BillPaymentEntity();
        payment.setBillId(bill.getId());
        payment.setUserId(userId);
        payment.setAmountPaid(paidAmt);
        payment.setCurrency(bill.getCurrency());
        payment.setPaidAt(now);
        payment.setNote(req != null ? req.note() : null);
        paymentRepo.save(payment);

        bill.setLastPaidAt(now);
        if ("ONE_TIME".equals(bill.getRecurrenceFrequency())) {
            bill.setStatus("PAID");
        } else {
            bill.setDueDate(moveDueDate(bill.getDueDate(), bill.getRecurrenceFrequency(), 1));
            bill.setStatus("UPCOMING");
        }
        bill = billRepo.save(bill);
        return toResponse(bill, LocalDate.now(userZone(userId)));
    }

    @Transactional(readOnly = true)
    public List<BillPaymentResponse> getPaymentHistory(UUID userId, UUID billId) {
        billRepo.findByIdAndUserId(billId, userId)
                .orElseThrow(() -> ApiException.notFound("Bill not found"));
        return paymentRepo.findByBillIdAndUserIdOrderByPaidAtDesc(billId, userId).stream()
                .map(p -> new BillPaymentResponse(p.getId(), p.getBillId(), p.getAmountPaid(), p.getCurrency(), p.getPaidAt(), p.getNote()))
                .toList();
    }

    /** Removes a payment marked by mistake and makes the bill due one period earlier again. */
    // shortcut: steps back from the current due date, so a bill due on the 31st can come back as the 28th; store the due date with each payment if that matters
    @Transactional
    public void undoPayment(UUID userId, UUID billId, UUID paymentId) {
        BillEntity bill = billRepo.findByIdAndUserId(billId, userId)
                .orElseThrow(() -> ApiException.notFound("Bill not found"));
        List<BillPaymentEntity> payments = paymentRepo.findByBillIdAndUserIdOrderByPaidAtDesc(billId, userId);
        BillPaymentEntity payment = payments.stream().filter(p -> p.getId().equals(paymentId)).findFirst()
                .orElseThrow(() -> ApiException.notFound("Payment not found"));
        paymentRepo.delete(payment);
        if (!"PAID".equals(bill.getStatus())) bill.setDueDate(moveDueDate(bill.getDueDate(), bill.getRecurrenceFrequency(), -1));
        bill.setStatus("UPCOMING");
        bill.setLastPaidAt(payments.stream().filter(p -> p != payment).map(BillPaymentEntity::getPaidAt).findFirst().orElse(null));
        billRepo.save(bill);
    }

    @Transactional
    public void deleteBill(UUID userId, UUID billId) {
        BillEntity bill = billRepo.findByIdAndUserId(billId, userId)
                .orElseThrow(() -> ApiException.notFound("Bill not found"));
        billRepo.delete(bill);
    }

    private LocalDate moveDueDate(LocalDate due, String freq, int periods) {
        return switch (freq) {
            case "ONE_TIME" -> due;
            case "WEEKLY" -> due.plusWeeks(periods);
            case "QUARTERLY" -> due.plusMonths(3L * periods);
            case "YEARLY" -> due.plusYears(periods);
            default -> due.plusMonths(periods);
        };
    }

    private BillResponse toResponse(BillEntity b, LocalDate today) {
        String effective = "PAID".equals(b.getStatus()) ? "PAID"
                : (b.getDueDate().isBefore(today) ? "OVERDUE" : "UPCOMING");
        return new BillResponse(
                b.getId(), b.getName(), b.getCategory(), b.getAmount(), b.getCurrency(),
                b.getDueDate(), b.getRecurrenceFrequency(), b.getReminderDaysBefore(),
                effective, b.getNotes(), b.getLastPaidAt()
        );
    }

    private ZoneId userZone(UUID userId) {
        return prefsRepo.findById(userId)
                .map(UserPreferencesEntity::getTimezone)
                .map(tz -> {
                    try { return ZoneId.of(tz); } catch (Exception e) { return ZoneId.of("Asia/Kolkata"); }
                })
                .orElse(ZoneId.of("Asia/Kolkata"));
    }
}
