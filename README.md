# LifeOS — Personal Life Operating System

> **"Everything important in your life, organised in one place."**

## Project Structure
- `backend/` — Java 21 + Spring Boot 3.4 modular monolith (`auth`, `user`, `task`, `bill`, `dashboard`, `notification`, `ai`) + PostgreSQL Flyway migrations
- `mobile/` — React Native + Expo Router + TypeScript + TanStack Query + Zustand + Firebase Auth
- `docker-compose.yml` — PostgreSQL 16 + Redis 7 local stack
- `ARCHITECTURE_AND_ROADMAP.md` — Full system & database blueprint
- `LifeOS_UI_UX_Presentation.pptx` — 12-slide UI/UX showcase deck

## Quick Start (Test as Firebase Test User)

### 1. Configure
Copy `.env.example` to `.env` (read by Docker and Spring Boot) and `mobile/.env.example` to `mobile/.env`.
Change the ports there if 5432 or 8080 is taken. On a real phone, `EXPO_PUBLIC_API_URL` must use your PC's LAN IP.

### 2. Start PostgreSQL
```bash
docker compose up -d postgres
```
The backend does not use Redis yet, so that container is optional.

### 3. Run Spring Boot Backend
```bash
cd backend
mvn spring-boot:run
```

### 4. Run Mobile App (Expo)
```bash
cd mobile
npm install
npx expo start
```
On the welcome screen, tap **"Continue as test user"** to sign in with seeded Indian tasks & bills.

### 5. Plug in Your Real Firebase Project
1. Fill the `EXPO_PUBLIC_FIREBASE_*` keys in `mobile/.env` (Project settings → Your apps → Web app).
2. Save the service account key as `firebase-service-account.json` and set `FIREBASE_ENABLED=true` in `.env`.
   This turns off the password-less demo login; the test user then signs in through Firebase Auth.
3. Reminders need no push setup: the app fetches the next two weeks and the phone rings them itself.

### 6. Optional Services (`.env`)
- **Email codes:** set `SMTP_*`. Without it, codes appear in the app only while `EXPOSE_DEV_CODES=true`. Never enable that in production.
- **AI model:** set `LLM_API_URL` (full chat completions URL), `LLM_API_KEY` and `LLM_MODEL`. Otherwise, or if a call fails, the built-in parser answers.

## Going Online (free)
`render.yaml` describes the server for Render; the database is a Neon project (same region).
- Its keys marked `sync: false` are typed in on Render. The Firebase key goes under Environment > Secret Files.
- A free server sleeps after 15 quiet minutes and needs 2 to 4 minutes to wake. Have a free uptime service call `/actuator/health/liveness` every 10 minutes; that address does not wake the database.
- Build the app with `EXPO_PUBLIC_API_URL=https://<server>/api/v1`.

## Firebase App Distribution (Android)
Every push to `main` builds an APK and sends it to testers once these are set in the GitHub repository settings:
- **Secrets:** `GOOGLE_SERVICES_JSON` and `FIREBASE_SERVICE_ACCOUNT` (file contents; the account needs the *Firebase App Distribution Admin* role)
- **Variables:** `FIREBASE_ANDROID_APP_ID`, `FIREBASE_TESTER_GROUPS`, `EXPO_PUBLIC_API_URL` (must be `https://`; release builds block plain HTTP) and the `EXPO_PUBLIC_FIREBASE_*` keys
