# DEPLOY.md — how to deploy Less Rush

Single Node.js process. It serves the API (`/api/v1/*`) **and** the frontend (`public/`) on one port. Only external dependency: MongoDB.

## Requirements
| Item | Value |
|---|---|
| Runtime | Node.js 18.18+ (20 LTS recommended) |
| Database | MongoDB 6+ (local, Docker, or MongoDB Atlas). Standalone is fine — **no replica set needed** |
| Port | `PORT` env var (default `4000`). Hosting platforms usually inject it |
| Build step | None (plain JavaScript) |
| Health check | `GET /api/v1/health` → `{ "status": "ok" }` |

## Environment variables
| Name | Required | Example | Notes |
|---|---|---|---|
| `MONGODB_URI` | yes | `mongodb+srv://user:pass@cluster0.xxxxx.mongodb.net/less_rush?retryWrites=true&w=majority` | Database name `less_rush` |
| `JWT_SECRET` | yes | 32+ random characters | Signs owner login tokens. Server refuses to start if shorter |
| `GATEWAY_WEBHOOK_SECRET` | yes | 16+ random characters | Header `x-webhook-secret` for `POST /api/v1/payments/webhook/:provider` |
| `JWT_EXPIRES_IN` | no | `8h` | Owner session length |
| `PORT` | no | `4000` | |
| `NODE_ENV` | no | `production` | |

Generate a secret: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

**Never commit `.env`.** It is in `.gitignore`. On a server, set these as environment variables in the hosting dashboard.

## Commands
```bash
npm install --omit=dev     # production install (use `npm install` locally)
npm run seed               # OPTIONAL: wipes and loads demo data (run once, never on real data)
npm start                  # node src/server.js
```
Indexes (unique token, TxnID, username) are created automatically on startup.

## Option A — Local server
```bash
copy .env.example .env     # Windows (Linux/Mac: cp)
npm install
npm run seed
npm start                  # http://localhost:4000
```

## Option B — Free cloud (Render + MongoDB Atlas)
1. **Atlas:** create free M0 cluster → Database Access: add user → Network Access: allow `0.0.0.0/0` → copy connection string, add `/less_rush` before `?`.
2. Seed it once from your PC: put the Atlas URI in local `.env`, run `npm run seed`.
3. **Render:** New → Web Service → connect the GitHub repo.
   - Runtime: Node · Build: `npm install` · Start: `npm start` · Instance: Free
   - Environment: `MONGODB_URI`, `JWT_SECRET`, `GATEWAY_WEBHOOK_SECRET`, `NODE_ENV=production`
4. Deploy → site at `https://<name>.onrender.com`.

Free-tier note: Render sleeps after 15 minutes idle; first request after that takes ~30–60 s.

## Monthly cost estimate
| Setup | Cost |
|---|---|
| Demo: Render Free + Atlas M0 | ৳0 |
| Small production: Render Starter ($7) + Atlas M0 | ~$7 / month (~৳850) |
| Growing: Render Starter + Atlas Flex/M10 | ~$15–65 / month |

## Option C — Any VPS (DigitalOcean, AWS EC2, etc.)
```bash
git clone <repo> && cd less-rush
npm install --omit=dev
# set env vars (e.g. in /etc/environment or a systemd unit)
npx pm2 start src/server.js --name less-rush
```
Put Nginx (or Caddy) in front for HTTPS and proxy to `localhost:4000`. `trust proxy` is already enabled, so rate limiting sees real client IPs.

## Going live with real bKash / Nagad
Point the provider's payment notification (or your verified relay) to:
```
POST /api/v1/payments/webhook/bkash      (or /nagad)
Header: x-webhook-secret: <GATEWAY_WEBHOOK_SECRET>
Body:   { "transactionId": "9BK7XA2QPL", "amount": 500, "senderPhone": "017XXXXXXXX", "receivedAt": "2026-12-03T10:00:00Z" }
```
Or replace `findIncomingPayment()` in `src/services/paymentService.js` with a call to the provider's transaction-search API.

## Troubleshooting
| Symptom | Fix |
|---|---|
| `ECONNREFUSED 127.0.0.1:27017` | MongoDB not running / wrong `MONGODB_URI` |
| `JWT_SECRET is missing` | `.env` missing or env var not set |
| Atlas timeout | Add server IP in Atlas Network Access |
| `Cannot find module ...server.js` | Run commands from the project root, not `src/` |
