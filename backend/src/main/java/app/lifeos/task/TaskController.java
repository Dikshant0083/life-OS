package app.lifeos.task;

import app.lifeos.common.SecurityUtils;
import app.lifeos.task.TaskDtos.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/tasks")
public class TaskController {
    private final TaskService taskService;

    public TaskController(TaskService taskService) {
        this.taskService = taskService;
    }

    @GetMapping
    public ResponseEntity<List<TaskResponse>> list(
            @RequestParam(required = false) String filter,
            @RequestParam(required = false) UUID categoryId,
            @RequestParam(required = false) String priority,
            @RequestParam(required = false) String q
    ) {
        return ResponseEntity.ok(taskService.listTasks(SecurityUtils.currentUserId(), filter, categoryId, priority, q));
    }

    @PostMapping
    public ResponseEntity<TaskResponse> create(@Valid @RequestBody CreateTaskRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(taskService.createTask(SecurityUtils.currentUserId(), req));
    }

    @PatchMapping("/{id}")
    public ResponseEntity<TaskResponse> update(@PathVariable UUID id, @Valid @RequestBody UpdateTaskRequest req) {
        return ResponseEntity.ok(taskService.updateTask(SecurityUtils.currentUserId(), id, req));
    }

    @PostMapping("/{id}/complete")
    public ResponseEntity<TaskResponse> complete(@PathVariable UUID id, @RequestBody(required = false) CompleteTaskRequest req) {
        return ResponseEntity.ok(taskService.completeTask(SecurityUtils.currentUserId(), id, req));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        taskService.deleteTask(SecurityUtils.currentUserId(), id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/categories")
    public ResponseEntity<List<CategoryDto>> categories() {
        return ResponseEntity.ok(taskService.listCategories(SecurityUtils.currentUserId()));
    }

    @PostMapping("/categories")
    public ResponseEntity<CategoryDto> createCategory(@Valid @RequestBody CreateCategoryRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(taskService.createCategory(SecurityUtils.currentUserId(), req));
    }
}
