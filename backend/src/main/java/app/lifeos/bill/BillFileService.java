package app.lifeos.bill;

import app.lifeos.common.ApiException;
import jakarta.validation.constraints.*;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

interface BillFileRepository extends JpaRepository<BillFileEntity, UUID> {
    /** Without the picture bytes. */
    @Query("select new app.lifeos.bill.BillFileService$BillFileInfo(f.id, f.createdAt) from BillFileEntity f where f.billId = :billId order by f.createdAt")
    List<BillFileService.BillFileInfo> listInfo(UUID billId);

    Optional<BillFileEntity> findByIdAndBillId(UUID id, UUID billId);
}

@Service
public class BillFileService {
    private static final int MAX_FILES = 10;
    private static final int MAX_BASE64 = 7_000_000; // about 5 MB

    private final BillFileRepository fileRepo;
    private final BillRepository billRepo;

    BillFileService(BillFileRepository fileRepo, BillRepository billRepo) {
        this.fileRepo = fileRepo;
        this.billRepo = billRepo;
    }

    public record BillFileInfo(UUID id, Instant createdAt) {}
    public record BillFileData(
            @NotNull @Pattern(regexp = "image/(jpeg|png|webp)") String contentType,
            @NotBlank @Size(max = MAX_BASE64, message = "The photo is too large") String base64
    ) {}

    @Transactional(readOnly = true)
    public List<BillFileInfo> list(UUID userId, UUID billId) {
        requireBill(userId, billId);
        return fileRepo.listInfo(billId);
    }

    @Transactional
    public List<BillFileInfo> add(UUID userId, UUID billId, BillFileData req) {
        requireBill(userId, billId);
        if (fileRepo.listInfo(billId).size() >= MAX_FILES) {
            throw ApiException.badRequest("TOO_MANY_FILES", "A bill can have up to " + MAX_FILES + " photos");
        }
        BillFileEntity f = new BillFileEntity();
        f.billId = billId;
        f.contentType = req.contentType();
        try {
            f.data = Base64.getDecoder().decode(req.base64());
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("INVALID_FILE", "The photo could not be read");
        }
        fileRepo.saveAndFlush(f);
        return fileRepo.listInfo(billId);
    }

    @Transactional(readOnly = true)
    public BillFileData get(UUID userId, UUID billId, UUID fileId) {
        BillFileEntity f = find(userId, billId, fileId);
        return new BillFileData(f.contentType, Base64.getEncoder().encodeToString(f.data));
    }

    @Transactional
    public void delete(UUID userId, UUID billId, UUID fileId) {
        fileRepo.delete(find(userId, billId, fileId));
    }

    private BillFileEntity find(UUID userId, UUID billId, UUID fileId) {
        requireBill(userId, billId);
        return fileRepo.findByIdAndBillId(fileId, billId).orElseThrow(() -> ApiException.notFound("Photo not found"));
    }

    private void requireBill(UUID userId, UUID billId) {
        billRepo.findByIdAndUserId(billId, userId).orElseThrow(() -> ApiException.notFound("Bill not found"));
    }
}
