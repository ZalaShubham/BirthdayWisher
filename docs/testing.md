# Testing Guide

## Running All Tests
```bash
pnpm test
```

## Running Typechecks & Linting
```bash
pnpm build
pnpm --filter @birthdaywisher/mobile typecheck
pnpm lint
```

## Automated Test Suites
- `packages/utils/src/index.test.ts`: Timezone matching, Feb 29 leap-year fallback, unknown `birthYear` age omission, template rendering, `wa.me` links, idempotency keys.
- `services/api/src/app.test.ts`: Health checks and 404 handling.
- `services/api/src/auth.test.ts`: Registration, login, refresh rotation, reuse detection, sessions, password reset.
- `services/api/src/contact.test.ts`: CRUD, duplicate detection, multi-user isolation, CSV import preview/commit, CSV export.
- `services/api/src/birthday.test.ts`: Today/tomorrow/upcoming calculations, leap-year fallback, disabled/deleted exclusion.
- `services/api/src/template.test.ts`: Starter templates, single default, isolation, unknown-year preview.
- `services/api/src/message.test.ts`: Idempotency, Personal auto -> manual conversion, opt-out skipping, approvals, retry guard.
- `services/api/src/whatsapp.test.ts`: Personal send tracking, AES-256-GCM token encryption, unapproved template guard, webhook HMAC signature validation & failure notifications.
- `services/api/src/admin.test.ts`: RBAC (`403` for non-admins), user suspension, token revocation, audit logs.
- `services/api/src/user-privacy.test.ts`: Data export and account deletion.
