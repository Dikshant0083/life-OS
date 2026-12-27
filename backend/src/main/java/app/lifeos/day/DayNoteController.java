package app.lifeos.day;

import app.lifeos.common.SecurityUtils;
import app.lifeos.day.DayNoteService.DayNoteDto;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/day")
public class DayNoteController {
    private final DayNoteService service;

    public DayNoteController(DayNoteService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<DayNoteDto> today() {
        return ResponseEntity.ok(service.today(SecurityUtils.currentUserId()));
    }

    @PutMapping
    public ResponseEntity<DayNoteDto> save(@Valid @RequestBody DayNoteDto req) {
        return ResponseEntity.ok(service.saveToday(SecurityUtils.currentUserId(), req));
    }
}
