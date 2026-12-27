package app.lifeos.user;

import app.lifeos.auth.FirebaseAuthService;
import app.lifeos.auth.UserEntity;
import app.lifeos.auth.UserPreferencesEntity;
import app.lifeos.auth.UserPreferencesRepository;
import app.lifeos.auth.UserRepository;
import app.lifeos.bill.BillDtos.BillPaymentResponse;
import app.lifeos.bill.BillDtos.BillResponse;
import app.lifeos.bill.BillService;
import app.lifeos.common.ApiException;
import app.lifeos.day.DayNoteService;
import app.lifeos.expense.ExpenseService;
import app.lifeos.focus.FocusService;
import app.lifeos.group.GroupService;
import app.lifeos.habit.HabitService;
import app.lifeos.task.TaskService;
import app.lifeos.user.UserDtos.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DateTimeException;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class UserService {
    private final UserRepository userRepo;
    private final UserPreferencesRepository prefsRepo;
    private final TaskService taskService;
    private final BillService billService;
    private final ExpenseService expenseService;
    private final FocusService focusService;
    private final HabitService habitService;
    private final DayNoteService dayNoteService;
    private final GroupService groupService;
    private final FirebaseAuthService firebaseAuthService;

    public UserService(
            UserRepository userRepo,
            UserPreferencesRepository prefsRepo,
            TaskService taskService,
            BillService billService,
            ExpenseService expenseService,
            FocusService focusService,
            HabitService habitService,
            DayNoteService dayNoteService,
            GroupService groupService,
            FirebaseAuthService firebaseAuthService
    ) {
        this.userRepo = userRepo;
        this.prefsRepo = prefsRepo;
        this.taskService = taskService;
        this.billService = billService;
        this.expenseService = expenseService;
        this.focusService = focusService;
        this.habitService = habitService;
        this.dayNoteService = dayNoteService;
        this.groupService = groupService;
        this.firebaseAuthService = firebaseAuthService;
    }

    @Transactional(readOnly = true)
    public ProfileResponse getProfile(UUID userId) {
        UserEntity user = userRepo.findById(userId)
                .orElseThrow(() -> ApiException.notFound("User not found"));
        UserPreferencesEntity prefs = prefsRepo.findById(userId)
                .orElseGet(() -> defaultPrefs(userId));
        return toResponse(user, prefs);
    }

    @Transactional
    public ProfileResponse updateProfile(UUID userId, UpdateProfileRequest req) {
        UserEntity user = userRepo.findById(userId)
                .orElseThrow(() -> ApiException.notFound("User not found"));
        user.setFullName(req.fullName().trim());
        userRepo.save(user);
        return getProfile(userId);
    }

    @Transactional
    public PreferencesDto updatePreferences(UUID userId, PreferencesDto req) {
        UserPreferencesEntity prefs = prefsRepo.findById(userId)
                .orElseGet(() -> defaultPrefs(userId));
        try {
            prefs.setTimezone(ZoneId.of(req.timezone().trim()).getId());
        } catch (DateTimeException e) {
            throw ApiException.badRequest("INVALID_TIMEZONE", "Unknown timezone");
        }
        prefs.setCurrency(req.currency().trim().toUpperCase());
        prefs.setTheme(req.theme().trim().toUpperCase());
        prefs.setMorningBriefingTime(req.morningBriefingTime().trim());
        prefs.setQuietHoursStart(req.quietHoursStart().trim());
        prefs.setQuietHoursEnd(req.quietHoursEnd().trim());
        prefs.setNotificationsEnabled(req.notificationsEnabled());
        prefs.setAiRoutineConsent(req.aiRoutineConsent());
        prefsRepo.save(prefs);
        return toPrefsDto(prefs);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> exportUserData(UUID userId) {
        ProfileResponse profile = getProfile(userId);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("exportedAt", Instant.now().toString());
        out.put("profile", profile);
        out.put("tasks", taskService.listTasks(userId, null, null, null, null));
        List<BillResponse> bills = billService.listOverview(userId, null).bills();
        out.put("bills", bills);
        List<BillPaymentResponse> payments = new ArrayList<>();
        bills.forEach(b -> payments.addAll(billService.getPaymentHistory(userId, b.id())));
        out.put("billPayments", payments);
        out.put("expenses", expenseService.listAll(userId));
        out.put("focusSessions", focusService.since(userId, Instant.EPOCH));
        out.put("habits", habitService.list(userId));
        out.put("dayNotes", dayNoteService.listAll(userId));
        out.put("groupsAndTrips", groupService.list(userId));
        return out;
    }

    @Transactional
    public void deleteAccount(UUID userId) {
        UserEntity user = userRepo.findById(userId)
                .orElseThrow(() -> ApiException.notFound("User not found"));
        groupService.handOver(userId);
        userRepo.delete(user);
        userRepo.flush();
        firebaseAuthService.deleteUser(user.getFirebaseUid());
    }

    private UserPreferencesEntity defaultPrefs(UUID userId) {
        UserPreferencesEntity p = new UserPreferencesEntity();
        p.setUserId(userId);
        return p;
    }

    private ProfileResponse toResponse(UserEntity u, UserPreferencesEntity p) {
        return new ProfileResponse(
                u.getId(), u.getEmail(), u.getFullName(),
                u.isEmailVerified(), u.getPlanTier(), u.isTestUser(),
                toPrefsDto(p)
        );
    }

    private PreferencesDto toPrefsDto(UserPreferencesEntity p) {
        return new PreferencesDto(
                p.getTimezone(), p.getCurrency(), p.getTheme(),
                p.getMorningBriefingTime(), p.getQuietHoursStart(), p.getQuietHoursEnd(),
                p.isNotificationsEnabled(), p.isAiRoutineConsent()
        );
    }
}
