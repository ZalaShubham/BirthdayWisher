# Security & Privacy Architecture

- **Password Hashing**: `bcryptjs` (12 rounds in production) with `passwordHash` excluded from queries by default (`select: false`).
- **Token Security**: Short-lived JWT access tokens + opaque SHA-256 hashed refresh tokens with rotation and family-wide reuse detection.
- **Secret Encryption at Rest**: Meta WhatsApp access tokens are encrypted using AES-256-GCM (`TOKEN_ENCRYPTION_KEY`) before persistence.
- **Tenant Isolation**: Every user-owned query scopes by `userId` from verified JWT `req.auth.userId`.
- **Rate Limiting & Headers**: `express-rate-limit` on auth endpoints, `helmet` security headers, and strict CORS origins.
- **Webhook Verification**: Meta webhooks verify `X-Hub-Signature-256` using HMAC-SHA256 (`crypto.timingSafeEqual`).
- **Log Redaction**: Pino redacts `authorization`, `cookie`, `password`, `accessToken`, `refreshToken`, and `metaAccessToken`.
- **User Rights**: `GET /api/v1/users/me/export` for data export and `DELETE /api/v1/users/me` for account deletion.
