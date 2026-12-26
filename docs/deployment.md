# Deployment Guide

## 1. Environment Variables
Copy `.env.example` to `.env` and set strong production secrets:
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` (64+ random chars)
- `TOKEN_ENCRYPTION_KEY` (32-byte hex key for AES-256-GCM)
- `MONGODB_URI` (MongoDB Atlas or secured MongoDB 7.0+)
- `REDIS_URL` (Managed Redis or secured Redis 7.4+)

## 2. Docker Compose (Backend + Databases)
```bash
docker compose up -d --build
```
This starts `mongodb`, `redis`, `api` (port 4000), `worker`, and `scheduler`.

## 3. Web & Admin Frontends
Build static assets or use `infrastructure/docker/Dockerfile.web`:
```bash
pnpm --filter @birthdaywisher/web build
pnpm --filter @birthdaywisher/admin build
```
Deploy `apps/web/dist` and `apps/admin/dist` to Vercel, Cloudflare Pages, or Nginx.

## 4. Android App (Expo EAS)
```bash
cd apps/mobile
npx eas build --platform android --profile preview
```

## 5. Backups & Monitoring
- Enable automated daily snapshots on MongoDB Atlas (`mongodump` for self-hosted).
- Monitor `GET /api/v1/health` and `GET /api/v1/admin/health` with your uptime monitor.
- Aggregate Pino JSON logs from `api`, `worker`, and `scheduler`.
