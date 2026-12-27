package app.lifeos.bill;

import app.lifeos.bill.BillDtos.*;
import app.lifeos.common.SecurityUtils;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/bills")
public class BillController {
    private final BillService billService;

    public BillController(BillService billService) {
        this.billService = billService;
    }

    @GetMapping
    public ResponseEntity<BillsOverviewResponse> list(@RequestParam(required = false) String status) {
        return ResponseEntity.ok(billService.listOverview(SecurityUtils.currentUserId(), status));
    }

    @PostMapping
    public ResponseEntity<BillResponse> create(@Valid @RequestBody CreateBillRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(billService.createBill(SecurityUtils.currentUserId(), req));
    }

    @PatchMapping("/{id}")
    public ResponseEntity<BillResponse> update(@PathVariable UUID id, @Valid @RequestBody UpdateBillRequest req) {
        return ResponseEntity.ok(billService.updateBill(SecurityUtils.currentUserId(), id, req));
    }

    @PostMapping("/{id}/pay")
    public ResponseEntity<BillResponse> markPaid(@PathVariable UUID id, @Valid @RequestBody(required = false) MarkPaidRequest req) {
        return ResponseEntity.ok(billService.markPaid(SecurityUtils.currentUserId(), id, req));
    }

    @GetMapping("/{id}/payments")
    public ResponseEntity<List<BillPaymentResponse>> history(@PathVariable UUID id) {
        return ResponseEntity.ok(billService.getPaymentHistory(SecurityUtils.currentUserId(), id));
    }

    @DeleteMapping("/{id}/payments/{paymentId}")
    public ResponseEntity<Void> undoPayment(@PathVariable UUID id, @PathVariable UUID paymentId) {
        billService.undoPayment(SecurityUtils.currentUserId(), id, paymentId);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        billService.deleteBill(SecurityUtils.currentUserId(), id);
        return ResponseEntity.noContent().build();
    }
}
