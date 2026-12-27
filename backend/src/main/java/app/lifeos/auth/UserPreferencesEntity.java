package app.lifeos.auth;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "user_preferences")
public class UserPreferencesEntity {
    @Id
    @Column(name = "user_id")
    private UUID userId;

    @Column(nullable = false)
    private String timezone = "Asia/Kolkata";

    @Column(nullable = false)
    private String currency = "INR";

    @Column(nullable = false)
    private String theme = "SYSTEM";

    @Column(name = "morning_briefing_time", nullable = false)
    private String morningBriefingTime = "08:00";

    @Column(name = "quiet_hours_start", nullable = false)
    private String quietHoursStart = "22:30";

    @Column(name = "quiet_hours_end", nullable = false)
    private String quietHoursEnd = "07:00";

    @Column(name = "notifications_enabled", nullable = false)
    private boolean notificationsEnabled = true;

    @Column(name = "ai_routine_consent", nullable = false)
    private boolean aiRoutineConsent = false;

    @Column(name = "monthly_budget", precision = 14, scale = 2)
    private BigDecimal monthlyBudget;

    /** Last local day the morning briefing and bill reminders ran. */
    @Column(name = "briefed_on")
    private LocalDate briefedOn;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @PreUpdate
    void preUpdate() { updatedAt = Instant.now(); }

    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }
    public String getTimezone() { return timezone; }
    public void setTimezone(String timezone) { this.timezone = timezone; }
    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }
    public String getTheme() { return theme; }
    public void setTheme(String theme) { this.theme = theme; }
    public String getMorningBriefingTime() { return morningBriefingTime; }
    public void setMorningBriefingTime(String morningBriefingTime) { this.morningBriefingTime = morningBriefingTime; }
    public String getQuietHoursStart() { return quietHoursStart; }
    public void setQuietHoursStart(String quietHoursStart) { this.quietHoursStart = quietHoursStart; }
    public String getQuietHoursEnd() { return quietHoursEnd; }
    public void setQuietHoursEnd(String quietHoursEnd) { this.quietHoursEnd = quietHoursEnd; }
    public boolean isNotificationsEnabled() { return notificationsEnabled; }
    public void setNotificationsEnabled(boolean notificationsEnabled) { this.notificationsEnabled = notificationsEnabled; }
    public boolean isAiRoutineConsent() { return aiRoutineConsent; }
    public void setAiRoutineConsent(boolean aiRoutineConsent) { this.aiRoutineConsent = aiRoutineConsent; }
    public BigDecimal getMonthlyBudget() { return monthlyBudget; }
    public void setMonthlyBudget(BigDecimal monthlyBudget) { this.monthlyBudget = monthlyBudget; }
    public LocalDate getBriefedOn() { return briefedOn; }
    public void setBriefedOn(LocalDate briefedOn) { this.briefedOn = briefedOn; }
    public Instant getUpdatedAt() { return updatedAt; }
}
