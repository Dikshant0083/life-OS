package app.lifeos.bill;

import app.lifeos.bill.BillFileService.*;
import app.lifeos.common.SecurityUtils;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/bills/{billId}/files")
public class BillFileController {
    private final BillFileService service;

    public BillFileController(BillFileService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<List<BillFileInfo>> list(@PathVariable UUID billId) {
        return ResponseEntity.ok(service.list(SecurityUtils.currentUserId(), billId));
    }

    @PostMapping
    public ResponseEntity<List<BillFileInfo>> add(@PathVariable UUID billId, @Valid @RequestBody BillFileData req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.add(SecurityUtils.currentUserId(), billId, req));
    }

    @GetMapping("/{fileId}")
    public ResponseEntity<BillFileData> get(@PathVariable UUID billId, @PathVariable UUID fileId) {
        return ResponseEntity.ok(service.get(SecurityUtils.currentUserId(), billId, fileId));
    }

    @DeleteMapping("/{fileId}")
    public ResponseEntity<Void> delete(@PathVariable UUID billId, @PathVariable UUID fileId) {
        service.delete(SecurityUtils.currentUserId(), billId, fileId);
        return ResponseEntity.noContent().build();
    }
}
