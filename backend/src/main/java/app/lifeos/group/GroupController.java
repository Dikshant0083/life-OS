package app.lifeos.group;

import app.lifeos.common.SecurityUtils;
import app.lifeos.group.GroupDtos.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/groups")
public class GroupController {
    private final GroupService service;

    public GroupController(GroupService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<List<GroupResponse>> list() {
        return ResponseEntity.ok(service.list(SecurityUtils.currentUserId()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<GroupResponse> get(@PathVariable UUID id) {
        return ResponseEntity.ok(service.get(SecurityUtils.currentUserId(), id));
    }

    @PostMapping
    public ResponseEntity<GroupResponse> create(@Valid @RequestBody GroupRequest req) {
        return created(service.create(SecurityUtils.currentUserId(), req));
    }

    @PutMapping("/{id}")
    public ResponseEntity<GroupResponse> update(@PathVariable UUID id, @Valid @RequestBody GroupRequest req) {
        return ResponseEntity.ok(service.update(SecurityUtils.currentUserId(), id, req));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        service.delete(SecurityUtils.currentUserId(), id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/join")
    public ResponseEntity<GroupResponse> join(@Valid @RequestBody JoinRequest req) {
        return ResponseEntity.ok(service.join(SecurityUtils.currentUserId(), req.code()));
    }

    @PostMapping("/{id}/members/{memberId}/invite")
    public ResponseEntity<InviteResponse> invite(@PathVariable UUID id, @PathVariable UUID memberId) {
        return ResponseEntity.ok(service.invite(SecurityUtils.currentUserId(), id, memberId));
    }

    @PostMapping("/{id}/members")
    public ResponseEntity<GroupResponse> addMember(@PathVariable UUID id, @Valid @RequestBody MemberRequest req) {
        return created(service.saveMember(SecurityUtils.currentUserId(), id, null, req));
    }

    @PutMapping("/{id}/members/{memberId}")
    public ResponseEntity<GroupResponse> updateMember(@PathVariable UUID id, @PathVariable UUID memberId, @Valid @RequestBody MemberRequest req) {
        return ResponseEntity.ok(service.saveMember(SecurityUtils.currentUserId(), id, memberId, req));
    }

    @DeleteMapping("/{id}/members/{memberId}")
    public ResponseEntity<GroupResponse> removeMember(@PathVariable UUID id, @PathVariable UUID memberId) {
        return ResponseEntity.ok(service.removeMember(SecurityUtils.currentUserId(), id, memberId));
    }

    @PostMapping("/{id}/expenses")
    public ResponseEntity<GroupResponse> addExpense(@PathVariable UUID id, @Valid @RequestBody GroupExpenseRequest req) {
        return created(service.addExpense(SecurityUtils.currentUserId(), id, req));
    }

    @DeleteMapping("/{id}/expenses/{expenseId}")
    public ResponseEntity<GroupResponse> deleteExpense(@PathVariable UUID id, @PathVariable UUID expenseId) {
        return ResponseEntity.ok(service.deleteExpense(SecurityUtils.currentUserId(), id, expenseId));
    }

    @PostMapping("/{id}/items")
    public ResponseEntity<GroupResponse> addItem(@PathVariable UUID id, @Valid @RequestBody TripItemRequest req) {
        return created(service.addItem(SecurityUtils.currentUserId(), id, req));
    }

    @PatchMapping("/{id}/items/{itemId}")
    public ResponseEntity<GroupResponse> setItemDone(@PathVariable UUID id, @PathVariable UUID itemId, @RequestBody DoneRequest req) {
        return ResponseEntity.ok(service.setItemDone(SecurityUtils.currentUserId(), id, itemId, req.done()));
    }

    @DeleteMapping("/{id}/items/{itemId}")
    public ResponseEntity<GroupResponse> deleteItem(@PathVariable UUID id, @PathVariable UUID itemId) {
        return ResponseEntity.ok(service.deleteItem(SecurityUtils.currentUserId(), id, itemId));
    }

    private static ResponseEntity<GroupResponse> created(GroupResponse body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(body);
    }
}
