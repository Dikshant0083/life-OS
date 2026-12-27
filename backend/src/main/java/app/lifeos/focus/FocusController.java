package app.lifeos.focus;

import app.lifeos.common.SecurityUtils;
import app.lifeos.focus.FocusService.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/v1/focus")
public class FocusController {
    private final FocusService service;

    public FocusController(FocusService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<List<FocusResponse>> lastThirtyDays() {
        return ResponseEntity.ok(service.since(SecurityUtils.currentUserId(), Instant.now().minus(Duration.ofDays(30))));
    }

    @PostMapping
    public ResponseEntity<FocusResponse> add(@Valid @RequestBody FocusRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.add(SecurityUtils.currentUserId(), req));
    }
}
