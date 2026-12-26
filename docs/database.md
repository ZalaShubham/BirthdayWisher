# Database Design (MongoDB)

All user-owned collections include `userId` and compound indexes for tenant isolation and pagination.

## Collections

- **users**: `email` (unique), `passwordHash` (`select: false`), `role`, `status`, `timezone`, `defaultSendTime`, `leapYearFallback`, `globalAutomationPaused`.
- **refreshtokens**: `userId`, `tokenHash` (unique SHA-256), `familyId`, `expiresAt` (TTL index), `revokedAt`, `replacedByTokenHash`.
- **passwordresettokens**: `userId`, `tokenHash` (unique SHA-256), `expiresAt` (TTL index), `usedAt`.
- **contacts**: `userId`, `fullName`, `firstName`, `phoneNumber`, `birthdayDay`, `birthdayMonth`, `birthYear`, `consentStatus`, `sendingMode`, `deletedAt`. Indexed on `{ userId, deletedAt, birthdayMonth, birthdayDay }` and `{ userId, phoneNumber, deletedAt }`.
- **contactimportjobs**: Tracks CSV and Android import totals, duplicates, and invalid row reasons.
- **wishtemplates**: Personal wish templates with `{ userId, deletedAt, isDefault }`.
- **whatsappaccounts**: Personal & Business accounts; stores `accessTokenEncrypted` (AES-256-GCM, `select: false`).
- **whatsapptemplatemappings**: Maps local wish templates to Meta template names and `APPROVED` status.
- **scheduledmessages**: Unique `idempotencyKey` (`bday:<userId>:<contactId>:<year>`), `status`, `providerMessageId` (sparse), `prefilledLink`, `scheduledFor`.
- **messagelogs**: Lifecycle events (`created`, `approved`, `queued`, `submitted`, `sent`, `delivered`, `read`, `failed`, `cancelled`, `skipped`, `manual_opened`).
- **webhookevents**: Meta webhook signature verification and status tracking records.
- **notifications** & **notificationpreferences**: In-app notifications and per-user alert preferences.
- **auditlogs**: Administrative action audit trail.
