# BirthdayWisher Architecture

BirthdayWisher is a pnpm monorepo separating client applications, backend services, and shared packages.

## Components

- **Web App (`apps/web`)**: React 18, Vite, TypeScript, Tailwind CSS v4, TanStack Query, React Hook Form, Zod.
- **Admin Console (`apps/admin`)**: Role-restricted React operations console for user management, aggregate metrics, queue health, and audit logs.
- **Android App (`apps/mobile`)**: React Native + Expo + TypeScript (`expo-secure-store`, `expo-contacts`, `expo-notifications`, React Navigation).
- **API Service (`services/api`)**: Express REST API (`/api/v1`), Mongoose ODM, Redis/BullMQ queue producer, Pino structured logging with redaction.
- **Scheduler Service (`services/scheduler`)**: Periodic timezone-aware birthday reconciliation service that creates idempotent `ScheduledMessage` records and enqueues Business API jobs.
- **Worker Service (`services/worker`)**: BullMQ consumer for asynchronous WhatsApp Business message dispatch with idempotency and Personal WhatsApp safety guards.
- **Shared Packages (`packages/*`)**: `@birthdaywisher/constants`, `@birthdaywisher/shared-types`, `@birthdaywisher/validation`, `@birthdaywisher/utils`.
