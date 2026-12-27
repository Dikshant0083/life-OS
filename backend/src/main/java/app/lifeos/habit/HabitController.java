package app.lifeos.habit;

import app.lifeos.common.SecurityUtils;
import app.lifeos.habit.HabitService.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/habits")
public class HabitController {
    private final HabitService service;

    public HabitController(HabitService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<List<HabitResponse>> list() {
        return ResponseEntity.ok(service.list(SecurityUtils.currentUserId()));
    }

    @PostMapping
    public ResponseEntity<List<HabitResponse>> create(@Valid @RequestBody HabitRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(SecurityUtils.currentUserId(), req));
    }

    @PutMapping("/{id}/check")
    public ResponseEntity<List<HabitResponse>> check(@PathVariable UUID id, @Valid @RequestBody CheckRequest req) {
        return ResponseEntity.ok(service.check(SecurityUtils.currentUserId(), id, req));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        service.delete(SecurityUtils.currentUserId(), id);
        return ResponseEntity.noContent().build();
    }
}
