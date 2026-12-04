# Kihlot Scholarship System

A Telegram-bot-driven referral and engagement scholarship competition platform with an Express/Prisma backend and a React + Tailwind CSS Admin Dashboard.

## Architecture

- **Backend (`src/`)**: Node.js, Express 5, Prisma ORM (PostgreSQL), Telegraf (Telegram Bot), Pino logger.
- **Admin Dashboard (`admin-dashboard/`)**: React, Vite, Tailwind CSS, Lucide icons.
- **Database (`prisma/`)**: PostgreSQL schema with `Competition`, `Participant`, `Referral`, `EngagementSubmission`, `EngagementScore`, `MembershipEvent`, `Admin`, and `AuditLog`.

## Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | No | `development` | `development`, `test`, or `production` |
| `PORT` | No | `3000` | HTTP server port |
| `DATABASE_URL` | Yes | — | PostgreSQL connection string (`postgresql://user:pass@host:5432/kihlot_scholarship`) |
| `TELEGRAM_BOT_TOKEN` | Yes (prod) | — | Bot token from `@BotFather` |
| `TELEGRAM_CHANNEL_USERNAME` | No | `kihlot1` | Target Telegram channel username |
| `JWT_SECRET` | Yes (prod) | `dev_secret_change_in_production` | Secret key (min 16 chars; use 32+ chars in prod) |
| `JWT_EXPIRES_IN` | No | `1d` | Admin JWT expiration (`1d`, `12h`, etc.) |
| `CORS_ORIGIN` | No | `http://localhost:5173` | Allowed origin for Admin Dashboard |

## Quick Start (Local)

```bash
# 1. Install backend dependencies
npm install

# 2. Run database migrations & seed
npx prisma migrate deploy
npm run prisma:seed

# 3. Start backend
npm start

# 4. Start React Admin Dashboard (in another terminal)
cd admin-dashboard
npm install
npm run dev
```

## Database Backup & Restore

### Backup (PostgreSQL `pg_dump`)
```bash
pg_dump "$DATABASE_URL" --format=custom --file="backup_$(date +%Y%m%d_%H%M%S).dump"
```

### Restore (`pg_restore`)
```bash
pg_restore --clean --if-exists --dbname="$DATABASE_URL" backup_YYYYMMDD_HHMMSS.dump
```

## Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) and [Dockerfile](./Dockerfile) for production containerization, environment setup, and static frontend deployment.

## Operational Monitoring

- **Health Endpoint**: `GET /health` returns HTTP `200` with `{ status: "ok", database: "connected" | "disconnected", timestamp }`. Monitor this endpoint with your uptime checker.
- **Structured Logs**: All server and bot events are logged via `pino` (`src/config/logger.js`). Ship `stdout`/`stderr` JSON logs to your log aggregator.
- **Admin Audit Trail**: Every admin action (eligibility changes, engagement reviews, competition freezes/finalization) is recorded in the `AuditLog` table and viewable via `GET /api/admin/audit-logs`.
- **Rate Limiting**: `/api/admin/auth/login` is limited to 20 requests per 15 minutes per IP; `/api/admin/*` is limited to 120 requests per minute per IP.
