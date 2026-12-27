# LifeOS — Product & Technical Architecture Blueprint

> **Core Promise:** *"Everything important in your life, organised in one place."*  
> **Architecture:** Modular Monolith (Java 21 + Spring Boot 3 + PostgreSQL + Flyway + Redis) & Cross-Platform Mobile (React Native + Expo + TypeScript + Expo Router).

---

## 1. Finalised MVP Scope & Locked Additions
- **Authentication & Profile:** Email/password registration & login, email verification, forgot password, refresh-token rotation, **Firebase Auth & 1-tap Test User flow** (plus Firebase Cloud Messaging / App Distribution readiness), timezone (`Asia/Kolkata` default), currency (`INR` default), quiet hours, data export, and permanent account deletion.
- **Today Dashboard:** Answers the 5 daily questions (Today tasks, upcoming/due-today bills, overdue pinned items, AI daily briefing, tomorrow lookahead) + daily completion percentage.
- **Tasks & Reminders:** CRUD, 4 priorities (`LOW`, `MEDIUM`, `HIGH`, `URGENT`), 9 categories + custom, reminders, deterministic recurrence (`DAILY`, `WEEKLY`, `MONTHLY`, `YEARLY`, `CUSTOM_INTERVAL`, `WEEKDAYS`) with zero duplicate generation and preserved completion history.
- **Bills & Payment Tracking:** 12 India-first categories (`ELECTRICITY`, `WATER`, `INTERNET`, `MOBILE`, `RENT`, `CREDIT_CARD`, `INSURANCE`, `LOAN_EMI`, `OTT`, `GYM`, `EDUCATION`, `CUSTOM`), `NUMERIC(14,2)` amounts, manual *Mark as Paid*, immutable payment history (**strictly tracking & reminders — zero banking/UPI execution**).
- **AI Life Assistant:** Natural-language parsing via LLM -> strict JSON schema -> backend validation -> clarification if missing fields -> **mandatory Preview Card** -> DB write only after explicit user confirmation.
- **Quick Capture (`+` FAB) & Focus Timer (`F-01`):** 1-tap capture for Task, Bill, Event, or Ask AI, plus smooth client-side Focus/Pomodoro session launcher on tasks.

---

## 2. System & Backend Modular Monolith Architecture
```text
[ React Native Expo App (iOS / Android) ]
   ├── Expo Router (Auth + 5 Tabs: Home, Tasks, Calendar, Bills, Profile + Modals)
   ├── Zustand (Auth, Theme, Focus Timer) + TanStack Query (Cache/Sync)
   ├── Firebase Auth SDK (Test User / Email Login) + Expo Notifications (FCM/APNs)
   └── SecureStore (Tokens)
          │  HTTPS / REST JSON (/api/v1)
          ▼
[ Spring Boot 3.4 Modular Monolith (Java 21) ]
   ├── common/         (GlobalExceptionHandler, ApiResponse, SecurityPrincipal, Audit)
   ├── auth/           (JWT + Refresh Rotation, Email OTP, Firebase ID Token Verifier)
   ├── user/           (Profile, Preferences, Data Export, Account Deletion)
   ├── task/           (Tasks, Categories, RecurrenceEngine, CompletionHistory)
   ├── bill/           (Bills, BillPayments, Monthly Summaries)
   ├── dashboard/      (Aggregated Today & Tomorrow Command Center DTO)
   ├── notification/   (DeviceTokens, Reminders, Quiet-Hours Scheduler, FCM Adapter)
   └── ai/             (Prompt Orchestrator, Strict Action Validator, Preview-Confirm Flow)
          │
          ├── PostgreSQL 16 (UUID PKs, Flyway Migrations, NUMERIC(14,2), TIMESTAMPTZ)
          └── Redis 7       (Rate Limiting & Short-Lived Cache, graceful fallback)
```

---

## 3. Database Schema & Entities (`V1__init_lifeos_schema.sql`)
- `users`, `user_preferences`, `refresh_tokens`, `verification_tokens`
- `categories`, `recurrence_rules`, `tasks`, `task_completion_logs`, `task_reminders`
- `bills`, `bill_payments`
- `device_tokens`, `notifications`
- `ai_conversations`, `ai_messages`, `ai_action_proposals`
- `audit_logs`

All entities use `UUID` primary keys, `TIMESTAMPTZ`, `NUMERIC(14,2)` for money, foreign keys with cascade/ownership enforcement, and composite indexes on `(user_id, due_at)` / `(user_id, status)`.

---

## 4. REST API Contract (`/api/v1`)
- **Auth:** `POST /auth/register`, `POST /auth/login`, `POST /auth/firebase`, `POST /auth/verify-email`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/refresh`, `POST /auth/logout`
- **Profile:** `GET /me`, `PATCH /me`, `PUT /me/preferences`, `GET /me/export`, `DELETE /me`
- **Dashboard:** `GET /dashboard/today`
- **Tasks:** `GET /tasks`, `POST /tasks`, `GET /tasks/{id}`, `PATCH /tasks/{id}`, `DELETE /tasks/{id}`, `POST /tasks/{id}/complete`, `GET /tasks/categories`, `POST /tasks/categories`
- **Bills:** `GET /bills`, `POST /bills`, `GET /bills/{id}`, `PATCH /bills/{id}`, `DELETE /bills/{id}`, `POST /bills/{id}/pay`, `GET /bills/{id}/payments`
- **Notifications & Devices:** `POST /devices/register`, `GET /notifications`, `PATCH /notifications/{id}/read`
- **AI Assistant:** `POST /ai/chat`, `POST /ai/proposals/{id}/confirm`, `POST /ai/proposals/{id}/reject`, `GET /ai/conversations`

---

## 5. AI Safety & Zero-Duplicate Recurrence Rules
1. **AI Preview-Before-Save:** LLM outputs structured `AiActionProposal` JSON (`CREATE_TASK`, `CREATE_BILL`, `PLAN_DAY`, `QUERY`). Proposal is persisted with status `PENDING_APPROVAL` and validated by Jakarta Bean Validation + business rules. Only `POST /ai/proposals/{id}/confirm` executes `TaskService` or `BillService`.
2. **Zero-Duplicate Recurrence:** Completing a recurring task records an immutable `task_completion_logs` row and updates/creates **at most one** next active occurrence inside a `@Transactional` boundary guarded by a deterministic `(recurrence_rule_id, scheduled_occurrence_date)` unique index.

---

## 6. Security, Testing & Team Ownership
- **Security:** BCrypt password hashing, 15m JWT access tokens + 30d rotating refresh tokens, Firebase ID token verification for test/production Firebase users, strict `userId` ownership predicates on every query, Bucket4j/Redis rate limiting, PII-redacted logging.
- **Testing:** JUnit 5 + Mockito unit tests (RecurrenceEngine, AI validator, Bill cycle advancement), Spring MockMvc/Testcontainers integration tests, Jest + React Native Testing Library + TypeScript strict checks.
- **Milestones:**
  - **M1:** Infra + Flyway Schema + Auth/Firebase Test User + Profile
  - **M2:** Tasks + Zero-Duplicate Recurrence + Bills + Payment History + Today Dashboard
  - **M3:** AI Assistant Preview-Before-Save + Notifications/FCM + Polish & Focus Timer
  - **M4:** End-to-End Verification, Firebase App Distribution Test Build & Production Hardening
