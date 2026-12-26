# REST API Reference (`/api/v1`)

All protected endpoints require `Authorization: Bearer <accessToken>`.

## Health
- `GET /health` & `GET /api/v1/health`

## Authentication (`/api/v1/auth`)
- `POST /register`, `POST /login`, `POST /refresh`, `POST /logout`
- `POST /forgot-password`, `POST /reset-password`, `GET /me`

## Users & Privacy (`/api/v1/users`)
- `GET /me`, `PATCH /me`, `POST /me/change-password`
- `GET /me/sessions`, `DELETE /me/sessions/:sessionId`, `DELETE /me/sessions`
- `GET /me/export`, `DELETE /me`

## Contacts (`/api/v1/contacts`)
- `GET /`, `POST /`, `GET /:id`, `PATCH /:id`, `DELETE /:id`, `POST /:id/restore`
- `POST /bulk-update`, `GET /export`
- `POST /import/preview`, `POST /import/commit`, `GET /import/jobs`

## Birthdays (`/api/v1/birthdays`)
- `GET /overview?days=30`, `GET /today`, `GET /upcoming?days=30`, `GET /calendar?year=YYYY&month=M`

## Wish Templates (`/api/v1/templates`)
- `GET /`, `POST /`, `PATCH /:id`, `DELETE /:id`, `POST /preview`

## Messages (`/api/v1/messages`)
- `GET /`, `POST /reconcile`, `GET /:id`
- `POST /:id/approve`, `POST /:id/cancel`, `POST /:id/retry`
- `POST /:id/mark-opened`, `POST /:id/mark-manual-sent`

## WhatsApp & Webhooks (`/api/v1/whatsapp`, `/api/v1/webhooks`)
- `GET /whatsapp/status`, `GET /whatsapp/accounts`, `POST /whatsapp/connect`, `POST /whatsapp/accounts/:id/disconnect`
- `GET /whatsapp/accounts/:id/meta-templates`, `GET /whatsapp/template-mappings`, `POST /whatsapp/template-mappings`
- `POST /whatsapp/send-business/:scheduledMessageId`
- `GET /webhooks/whatsapp`, `POST /webhooks/whatsapp`

## Notifications (`/api/v1/notifications`)
- `GET /`, `POST /:id/read`, `POST /read-all`, `GET /preferences`, `PATCH /preferences`

## Admin (`/api/v1/admin`, requires `role: admin`)
- `GET /metrics`, `GET /health`, `GET /users`, `PATCH /users/:id/status`, `GET /audit-logs`
