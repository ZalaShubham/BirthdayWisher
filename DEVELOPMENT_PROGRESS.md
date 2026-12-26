# BirthdayWisher — Development Progress

Last Updated: 2026-12-26

## Phase 1 — Project Foundation (`COMPLETED & VERIFIED`)

### Completed
- [x] Inspected workspace (`e:\BirhdayWisher` was empty) and verified local toolchains (`node v22.18.0`, `pnpm 9.15.4`, `docker 29.10.2`, `git 2.56.1`).
- [x] Initialized Git repository and pnpm monorepo (`pnpm-workspace.yaml`, `package.json`, `tsconfig.base.json`, `eslint.config.mjs`, `.prettierrc`, `.gitignore`).
- [x] Created `.env.example` with all required configuration keys (including Meta WhatsApp Business placeholders).
- [x] Created shared packages:
  - `@birthdaywisher/constants`
  - `@birthdaywisher/shared-types`
  - `@birthdaywisher/validation`
  - `@birthdaywisher/utils` (with unit tests)
- [x] Created backend services:
  - `@birthdaywisher/api` (Express + Helmet + CORS + Pino + MongoDB + Redis + `/health` & `/api/v1/health` + Supertest tests)
  - `@birthdaywisher/worker` (BullMQ worker + MongoDB + Redis)
  - `@birthdaywisher/scheduler` (Scheduler service + BullMQ queue + MongoDB + Redis)
- [x] Scaffolded frontend apps:
  - `@birthdaywisher/web` (React + Vite + TypeScript + Tailwind CSS + TanStack Query)
  - `@birthdaywisher/admin` (React + Vite + TypeScript + Tailwind CSS)
  - `@birthdaywisher/mobile` (React Native + Expo + TypeScript)
- [x] Created `docker-compose.yml` and `infrastructure/docker/Dockerfile.service` for MongoDB, Redis, API, Worker, and Scheduler.
- [x] Created `README.md`.
- [x] Installed dependencies (`pnpm install`), built all 10 buildable workspace projects (`pnpm build`), passed ESLint (`pnpm lint`), and passed unit + API tests (`pnpm test`: 5 in `@birthdaywisher/utils`, 3 in `@birthdaywisher/api`).
- [x] Verified live API `/health` endpoint: MongoDB connected on `localhost:27017`; Redis reported `disconnected` (Redis / Docker Desktop daemon not running locally).

## Phase 2 — Authentication & User Management (`COMPLETED & VERIFIED`)
- [x] Created `User`, `RefreshToken` (with family-based rotation & reuse detection), and `PasswordResetToken` Mongoose models.
- [x] Implemented `POST /api/v1/auth/register`, `login`, `refresh`, `logout`, `forgot-password`, `reset-password`, and `GET /api/v1/auth/me` with `bcryptjs` password hashing, JWT access tokens, and `express-rate-limit`.
- [x] Implemented `GET/PATCH /api/v1/users/me`, `POST /api/v1/users/me/change-password`, and `GET/DELETE /api/v1/users/me/sessions` with strict ownership checks.
- [x] Built Web UI (`apps/web`): Axios refresh-token interceptor, `AuthContext`, `ProtectedRoute`, `AppShell` (with dark/light mode), `LoginPage`, `RegisterPage`, `ForgotPasswordPage`, `DashboardPage`, `ProfilePage`, and `SettingsPage`.
- [x] Verified with `pnpm build`, `pnpm lint`, and `pnpm test` (13/13 tests passed, including 5 MongoDB-backed auth integration tests).

## Phase 3 — Contact Management (`COMPLETED & VERIFIED`)
- [x] Created `Contact` (with compound pagination/birthday/phone indexes & soft deletion) and `ContactImportJob` Mongoose models.
- [x] Implemented `GET/POST /api/v1/contacts`, `GET/PATCH/DELETE /api/v1/contacts/:id`, `POST /api/v1/contacts/:id/restore`, `POST /api/v1/contacts/bulk-update`, `GET /api/v1/contacts/export`, `POST /api/v1/contacts/import/preview`, `POST /api/v1/contacts/import/commit`, and `GET /api/v1/contacts/import/jobs`.
- [x] Enforced strict `userId` ownership isolation, E.164 phone validation, calendar date validation, and duplicate phone detection.
- [x] Built Web UI: `ContactsPage`, `ContactFormPage`, `ContactDetailsPage`, `ImportContactsPage` (CSV parser, column mapping, duplicate/invalid preview, commit), and live `DashboardPage` contact count.
- [x] Verified with `pnpm build`, `pnpm lint`, and `pnpm test` (16/16 tests passed, including 3 MongoDB-backed contact & isolation tests).

## Phase 4 — Birthday Management & Timezone Calendar (`COMPLETED & VERIFIED`)
- [x] Encapsulated `toZonedDayjs` and `parseZonedDate` timezone helpers in `@birthdaywisher/utils`.
- [x] Implemented `birthday.service.ts` & `GET /api/v1/birthdays/overview`, `today`, `upcoming`, and `calendar` endpoints with user-timezone calculations, countdowns, `feb_28`/`mar_1` leap-year fallback, unknown `birthYear` (`turningAge: null`), `customSendTime`, and exclusion of disabled/deleted contacts.
- [x] Built Web UI: `UpcomingBirthdaysPage` (Today, Tomorrow, Upcoming with range selector) and `BirthdayCalendarPage` (interactive monthly grid), and wired live `Birthdays Today` count into `DashboardPage`.
- [x] Verified with `pnpm build`, `pnpm lint`, and `pnpm test` (18/18 tests passed, including 2 MongoDB-backed birthday & leap-year tests).

## Phase 5 — Personalized Wish Templates (`COMPLETED & VERIFIED`)
- [x] Created `WishTemplate` Mongoose model with `isDefault` indexing and soft deletion.
- [x] Implemented `template.service.ts` & `GET/POST /api/v1/templates`, `PATCH/DELETE /api/v1/templates/:id`, and `POST /api/v1/templates/preview` (auto-seeding starter templates on first list, enforcing single default per user, and omitting `{{age}}` when `birthYear` is unknown).
- [x] Built Web UI: `WishTemplatesPage` (editor, clickable variable chips, live preview, default toggle, delete) and added `preferredTemplateId` selector to `ContactFormPage`.
- [x] Verified with `pnpm build`, `pnpm lint`, and `pnpm test` (20/20 tests passed, including 2 MongoDB-backed template & preview tests).

## Phase 6 — Scheduler & Worker (`COMPLETED & VERIFIED`)
- [x] Created `ScheduledMessage` (with unique `idempotencyKey`, `providerMessageId`, and status tracking) and `MessageLog` Mongoose models.
- [x] Implemented `message.service.ts` & `GET/POST /api/v1/messages` (`list`, `reconcile`, `details`, `approve`, `cancel`, `retry`) with BullMQ enqueueing, opted-out skipping, Personal WhatsApp `automatic` -> `manual_reminder` conversion, and safe retry guard (`409` when `providerMessageId` exists).
- [x] Wired `services/scheduler` for periodic timezone-aware birthday reconciliation across active users and `services/worker` for idempotent BullMQ job processing.
- [x] Built Web UI: `MessageApprovalPage` and `MessageHistoryPage`.
- [x] Verified with `pnpm build` and `pnpm test` (22/22 tests passed, including 2 MongoDB-backed scheduler, idempotency, and approval tests).

## Phase 7 — Personal WhatsApp Integration (`COMPLETED & VERIFIED`)
- [x] Personal WhatsApp account connection & disconnection (`POST /api/v1/whatsapp/connect`, `disconnect`).
- [x] Official `wa.me` prefilled link generation, `POST /api/v1/messages/:id/mark-opened` (`manual_opened` log), and `POST /api/v1/messages/:id/mark-manual-sent` (explicit user send confirmation).
- [x] Built Web UI in `MessageApprovalPage` for opening `wa.me` prefilled chats and confirming manual sends.

## Phase 8 — WhatsApp Business Cloud API, Webhooks & Notifications (`COMPLETED & VERIFIED`)
- [x] Created `WhatsAppAccount` (with AES-256-GCM encrypted `accessTokenEncrypted` at rest), `WhatsAppTemplateMapping`, `WebhookEvent`, `Notification`, and `NotificationPreference` Mongoose models.
- [x] Implemented `whatsapp.service.ts` & `/api/v1/whatsapp/*` (connect, disconnect, Meta Graph API template sync, template mappings, and `send-business` enforcing opt-in consent, connected business account, and `APPROVED` template status, marking API acceptance as `submitted`).
- [x] Implemented `GET/POST /api/v1/webhooks/whatsapp` with `META_WEBHOOK_VERIFY_TOKEN` challenge verification, `X-Hub-Signature-256` HMAC-SHA256 validation (`crypto.timingSafeEqual`), delivery/read/failed status updates, and failure notifications.
- [x] Implemented `/api/v1/notifications` (list, mark read, mark all read, preferences) and Web `WhatsAppIntegrationPage` + `NotificationsPage`.
- [x] Verified with `pnpm build` and `pnpm test` (25/25 tests passed, including 3 MongoDB-backed WhatsApp, encryption, unapproved-template guard, and webhook signature tests).

## Phase 9 — Android Application (`COMPLETED & VERIFIED`)
- [x] Implemented `expo-secure-store` token storage & automatic refresh rotation in `apps/mobile/src/lib/api.ts` and `AuthContext`.
- [x] Built all Android screens: `SplashScreen`, `LoginScreen`, `RegisterScreen`, `DashboardScreen`, `ContactsScreen`, `ContactFormScreen`, `ImportContactsScreen` (native `expo-contacts` permission dialog + birthday extraction), `UpcomingBirthdaysScreen`, `BirthdayCalendarScreen`, `WishTemplatesScreen`, `WhatsAppIntegrationScreen`, `MessageApprovalScreen` (opens `wa.me` links + confirms sent), `MessageHistoryScreen`, `NotificationsScreen` (local notifications via `expo-notifications`), and `SettingsScreen`.
- [x] Verified with `pnpm --filter @birthdaywisher/mobile typecheck` and `pnpm lint` (0 errors).

## Phase 10 — Admin Panel (`COMPLETED & VERIFIED`)
- [x] Created `AuditLog` Mongoose model and role-protected `/api/v1/admin` routes (`metrics`, `health`, `users`, `users/:id/status`, `audit-logs`) with least-privilege isolation (no private contacts or message contents exposed).
- [x] Suspending a user immediately revokes their active refresh tokens and records an `AuditLog` entry.
- [x] Built `apps/admin` React Console (Admin-only login, System & Queue Health, User Management, Audit Logs).
- [x] Verified with `pnpm build` and `pnpm test` (26/26 tests passed, including RBAC & audit log test in `admin.test.ts`).

## Phase 11 — Testing & Security Review (`COMPLETED & VERIFIED`)
- [x] Implemented `GET /api/v1/users/me/export` (user data export without secrets) and `DELETE /api/v1/users/me` (account deletion, token revocation, contact/template soft deletion, WhatsApp disconnect).
- [x] Verified full test suite (`pnpm test`): 27/27 tests passed across `@birthdaywisher/utils` (5) and `@birthdaywisher/api` (22) covering all critical acceptance criteria.

## Phase 12 — Production Readiness & Documentation (`COMPLETED & VERIFIED`)
- [x] Created `.github/workflows/ci.yml` with MongoDB and Redis service containers.
- [x] Created `infrastructure/docker/Dockerfile.web` and `infrastructure/docker/nginx.conf` for production SPA deployment.
- [x] Created full documentation suite: `docs/architecture.md`, `docs/database.md`, `docs/api.md`, `docs/deployment.md`, `docs/security.md`, `docs/whatsapp-setup.md`, and `docs/testing.md`.
- [x] Verified `pnpm build`, `pnpm lint`, `pnpm --filter @birthdaywisher/mobile typecheck`, and `pnpm test`.
- [ ] Phase 9 — Android Application (Expo)
- [ ] Phase 10 — Admin Panel
- [ ] Phase 11 — Testing & Security Audit
- [ ] Phase 12 — Production Readiness & Full Documentation
