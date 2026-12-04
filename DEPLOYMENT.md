# Deployment Guide — Kihlot Scholarship System

## 1. Environment Variables
Configure the following in your production environment (see `.env.example`):

- `NODE_ENV=production`
- `PORT=3000`
- `DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/kihlot_scholarship`
- `TELEGRAM_BOT_TOKEN=<your_bot_token>`
- `TELEGRAM_CHANNEL_USERNAME=kihlot1`
- `JWT_SECRET=<strong_random_secret_min_32_chars>`
- `JWT_EXPIRES_IN=1d`
- `CORS_ORIGIN=https://your-admin-domain.com`

## 2. Database Setup
```bash
npx prisma migrate deploy
npm run prisma:seed
```
> **Note:** Change the default seeded admin password (`admin@kihlot.org`) immediately after first login.

## 3. Running with Docker
```bash
docker build -t kihlot-scholarship-system .
docker run -p 3000:3000 --env-file .env kihlot-scholarship-system
```

## 4. Admin Dashboard (React + Tailwind CSS)
```bash
cd admin-dashboard
npm ci
npm run build
```
Deploy `admin-dashboard/dist/` to any static host (Vercel, Netlify, Cloudflare Pages) and point `/api` or `CORS_ORIGIN` to your backend URL.
