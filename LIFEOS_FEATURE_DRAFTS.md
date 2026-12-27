# LifeOS — Feature Drafts & Prioritisation Backlog

> **Status:** Draft for Founder Feature Selection (Pre-Blueprint / Pre-Code)  
> **Core Promise:** *"Everything important in your life, organised in one place."*  
> **Guiding Rule:** Protect Day-1 simplicity. Only promote features to **MVP** if they increase daily retention without cluttering the Today Dashboard or delaying launch.

---

## Tier 1 — Locked MVP Foundation (Baseline)

These are already designed in [LifeOS_UI_UX_Presentation.pptx](file:///d:/lifeOS/LifeOS_UI_UX_Presentation.pptx):
- **Auth & Profile:** Register/Login, Email OTP Verification, Forgot Password, IST/Currency settings, Quiet Hours, Consent, Data Export, Account Deletion.
- **Today Dashboard:** Answers the 5 daily questions (Today's tasks, Due bills, Overdue alerts, AI priority briefing, Tomorrow lookahead).
- **Tasks & Recurrence:** Priorities (Low/Medium/High/Urgent), 9 Categories, Custom/Weekday recurrence with zero duplicate generation.
- **Calendar:** Day time-blocked agenda + Month dot overview.
- **Bills & Payment Tracking:** 12 India-first categories, DECIMAL amounts, reminders, manual *Mark as Paid*, immutable payment history (no banking/UPI access).
- **AI Life Assistant:** Natural-language commands with backend-validated JSON and mandatory **Preview-Before-Save** approval.
- **Global Quick Capture (`+`):** 1-tap Task, Bill, Event, or Ask AI.

---

## Tier 2 — "MVP+" Feature Candidates (Drafted — Pick 0 to 2 for v1)

High-leverage additions that fit naturally into the existing UI without needing a new bottom tab or complex backend integrations:

| ID | Feature Name | User Value & Retention Impact | UI / Tech Complexity | CTO Recommendation |
| :--- | :--- | :--- | :--- | :--- |
| **F-01** | **Focus Mode & Pomodoro Timer** | Launch a 25m / 50m distraction-free countdown directly from any task (huge hook for Indian students & devs). Tracks focused minutes per task. | **Low** (Mostly client-side timer + optional session log) | **Promote to MVP+** — High daily engagement, zero clutter (lives inside Task Detail / Today). |
| **F-02** | **Voice & Hinglish Quick Capture** | Tap mic in Quick Capture or AI Chat to speak naturally (*"Kal subah 9 baje Java padhna hai and 5th ko rent reminder"*). Feeds the exact same AI Preview pipeline. | **Low–Med** (Device speech-to-text → existing AI endpoint) | **Promote to MVP+** — Massive speed & mass-market accessibility advantage in India. |
| **F-03** | **Morning Plan & Night Wrap-Up Ritual** | A 60-second guided card at 8 AM (*"Pick your Top 3"*) and 9 PM (*"Review missed items & preview tomorrow"*). | **Low** (Reuses Today & AI endpoints) | **Promote to MVP+** — Strongest Day-7 / Day-30 retention loop. |
| **F-04** | **Bill & Warranty Document Vault (Lite)** | Attach a photo/PDF (rent agreement, electricity bill screenshot, appliance warranty) and store Consumer/Meter ID on a Bill record. | **Medium** (S3/object storage + size limits) | **MVP+ or Fast-Follow v1.1** — Solves real household pain cleanly. |

---

## Tier 3 — Phase 2 Features (LifeOS Plus Growth & Monetisation Drivers)

| ID | Feature Name | User Value & Business Role | Why Wait Until Phase 2 |
| :--- | :--- | :--- | :--- |
| **F-05** | **Habit Tracker & Gentle Streaks** | Daily/weekly habits (workout, reading, water) with "streak freeze / grace days" so users don't quit after missing 1 day. | Needs dedicated habit analytics & streak state machine; keep Tasks clean for MVP first. |
| **F-06** | **Manual Expense & Budget Snapshot** | Log quick daily spends (`₹120 Coffee`, `₹450 Uber`) and compare against monthly Bills to see total monthly outflow. | Adds a separate ledger model; better to nail Bills tracking reliability in MVP first. |
| **F-07** | **Subscription Manager & Renewal Radar** | Auto-flags recurring OTT, SaaS, gym, and app renewals with "Still using this?" monthly audit prompts. | Great upsell for **LifeOS Plus** once bill volume grows. |
| **F-08** | **Calm Productivity Insights** | Weekly summary of on-time bills, focus hours, and task completion patterns without toxic guilt charts. | Needs 2–4 weeks of real user history to feel meaningful. |
| **F-09** | **Smart Document / Email Extraction (Opt-In)** | Forward or upload utility PDFs/tickets to auto-draft bills or travel tasks into an AI Preview Card. | Higher parsing/privacy complexity; ideal Phase 2 AI differentiator. |

---

## Tier 4 — Phase 3 Features (LifeOS Family & Ecosystem Expansion)

| ID | Feature Name | User Value & Growth Loop | Notes |
| :--- | :--- | :--- | :--- |
| **F-10** | **Shared Family / Flatmate Space** | Shared grocery list, household chores, split rent/Wi-Fi bill reminders, and family calendar. | Major **organic word-of-mouth viral loop** in Indian households & hostels. |
| **F-11** | **Location & Context Triggers** | *"Remind me to buy medicine when I leave office"* or *"near pharmacy"*. | Requires background geofencing permissions & battery tuning. |
| **F-12** | **Widgets, Lock-Screen & Wearables** | iOS/Android home widgets for Today's Top 3 + Quick Capture shortcut + smartwatch glance. | High retention booster after core app stabilizes. |

---

## Founder Decision Checklist

Reply with your picks on these 3 items so we can lock scope and update the UI PPT:
1. **Which `MVP+` features (`F-01` to `F-04`) do you want included in v1?** (Recommended: `F-01 Focus Timer` + `F-02 Voice Capture`, or add `F-03` too)
2. **Any custom feature idea not listed above** (e.g. Study/Exam Countdown, Health/Medicine Tracker, Goal/Milestone Tracker, Offline WhatsApp-style Quick Notes)?
3. **Once features are locked:** Should I add slides for the chosen features to `LifeOS_UI_UX_Presentation.pptx` before we write the 18-part Technical Architecture Blueprint?
