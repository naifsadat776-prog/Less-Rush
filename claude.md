# CLAUDE.md — instructions for AI assistants working on Less Rush

## Project
**Less Rush** lets customers in Bangladesh book a restaurant table, pre-order food, and pay a 30–40% advance with bKash or Nagad. After the Transaction ID (TxnID) is verified, the customer gets a token (e.g. `TKN-8492`). Each restaurant owner logs in to a dashboard that shows only their own restaurant's tokens, arrival times and pre-ordered items.

## Tech stack (do not change without asking)
- Backend: Node.js 20, Express 4, MongoDB with Mongoose 8 — plain JavaScript, CommonJS (`require`)
- Frontend: plain HTML, CSS, JavaScript (ES modules) in `public/` — **no React, no frameworks, no build step**
- Auth: JWT (HS256) + bcryptjs for owners
- Same origin: Express serves both `/api/v1/*` and the static files

## Folder map
- `src/server.js` — connects DB, starts server
- `src/app.js` — Express setup, route mounting, static files
- `src/config/` — env + DB connection
- `src/models/` — Mongoose schemas
- `src/routes/` — HTTP layer only (parse request, call service, send JSON)
- `src/services/` — business logic (bill calculation, payment verification)
- `src/middleware/` — auth (owner isolation) and error handling
- `src/utils/` — small helpers, token generator
- `public/` — pages; each `*.html` has a matching `public/js/*.js`
- `seed/seed.js` — demo data
- `prompts/` — prompts used to build this project

## How to run
```bash
copy .env.example .env    # first time only
npm install
npm run seed              # resets and fills demo data
npm run dev               # http://localhost:4000
npm run lint              # ESLint
npm run format            # Prettier
```
Always run commands from the project root (where `package.json` is), never from `src/`.

## Coding rules
1. Follow ESLint + Prettier config in the repo. Single quotes, semicolons, 2-space indent.
2. Keep functions small; put business logic in `src/services/`, not in routes.
3. Every API error goes through `HttpError` → `errorHandler` and returns `{ error: { message, code } }`.
4. **Money is whole Taka integers.** Never use floats for money. Advance = `Math.ceil(total * pct / 100)`.
5. **Never trust amounts from the browser.** Totals are always recalculated from DB menu prices.
6. **Owner isolation:** every owner query must filter by `req.owner.restaurantId`. A booking from another restaurant must return 404, not 403.
7. Payment verification must stay atomic: claim the gateway record with a single conditional `findOneAndUpdate({ isClaimed: false })`.
8. Frontend: always escape user data with `esc()` before inserting into `innerHTML`. No inline `onclick` handlers (Helmet CSP blocks them) — use `addEventListener`.
9. Dates are `YYYY-MM-DD` strings in Asia/Dhaka time; slots are `HH:mm` (24h).
10. Commit messages: `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:` + short description.

## What AI must NOT do
- Do not put passwords, API keys, JWT secrets or connection strings in code — use `.env`.
- Do not commit `.env` or `node_modules`.
- Do not change the tech stack (no TypeScript, React, Prisma, SQL) without approval.
- Do not remove the duplicate-TxnID check, the amount check, or the atomic claim.
- Do not show `PENDING_PAYMENT` bookings to owners.
- Do not write code before a short plan is approved for anything bigger than a one-file fix.

## Workflow
Plan → get approval → build one small piece → run it → fix → commit. Paste full error messages with the surrounding code when asking for help.