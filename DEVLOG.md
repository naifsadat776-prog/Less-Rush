# DEVLOG — Less Rush

Development log for **Less Rush**, built for the RSL Spark2Ship challenge with Claude (Anthropic) as an AI pair-programmer.
Each roadblock follows the challenge format: **Roadblock → I tried → I fixed it by**, plus the lesson kept for next time.

---

## Summary

| | |
|---|---|
| **Final stack** | Node.js 20 · Express 4 · MongoDB (Mongoose 8) · plain HTML/CSS/JavaScript |
| **Iterations** | 3 versions (React/TS/Prisma/PostgreSQL → Prisma/MongoDB → Express/Mongoose/vanilla JS) |
| **Roadblocks logged** | 8 (3 architecture, 2 data-model, 3 local environment) |
| **Key outcome** | One `npm run dev` serves API + website on a standard MongoDB, with atomic payment verification and per-restaurant data isolation |

---

## Timeline

| When (Asia/Dhaka) | Milestone |
|---|---|
| 1 Dec, 00:04 | v1 generated from a detailed spec prompt: React + TypeScript + Vite + Tailwind client, Express + TypeScript + Prisma + PostgreSQL server |
| 1 Dec, 00:23 | v2: database switched from PostgreSQL to MongoDB (Prisma), trade-offs reviewed first |
| 1 Dec, 00:31 | v3: full rewrite to Node.js + Express + Mongoose + plain HTML/CSS/JS, single server |
| 1 Dec, 00:43 – 00:55 | First local run on Windows: three environment errors found and fixed |
| 1 Dec, 19:50 | Deployment plan prepared (Render + MongoDB Atlas) |
| 3 Dec, 01:00 | Challenge deliverables added: CLAUDE.md, DEPLOY.md, PLAN.md, prompts/, 20 demo bookings, ESLint + Prettier |

---

## Architecture roadblocks

### #1 — Stack too large for the time box
- **Roadblock:** v1 (React + TypeScript + Prisma + PostgreSQL, two separate apps) was complete but had more moving parts than I could confidently run, debug and explain within the 10-hour target.
- **I tried:** Keeping the frontend and only changing the database to MongoDB (v2).
- **I fixed it by:** Choosing a stack I fully understand — Express + Mongoose + vanilla JS — and rewriting into **one server** that serves both the API (`/api/v1`) and the static frontend (`public/`). No build step, no CORS, one command to run.
- **Lesson:** Lock the tech stack in PLAN.md *before* generating code. Rewrites are cheap with AI, but each one costs review time.

### #2 — MongoDB transactions required a replica set
- **Roadblock:** In v2, Prisma on MongoDB needs a replica set for transactions. The payment flow (claim TxnID → generate token → confirm booking) used a transaction, so it would fail on a normal local MongoDB install.
- **I tried:** A Docker Compose single-node replica set, and MongoDB Atlas (which is a replica set by default).
- **I fixed it by:** Redesigning payment verification so it does not need a transaction:
  1. Claim the gateway record with **one atomic update** — `findOneAndUpdate({ _id, isClaimed: false, amount: { $gte: advance } }, { isClaimed: true })`. Only one request can win.
  2. Confirm the booking with a conditional update (`status: 'PENDING_PAYMENT'` → `CONFIRMED`).
  3. If step 2 fails, **release the claim** so the customer can retry.
- **Lesson:** Design around the guarantees the database gives for a single document instead of reaching for multi-document transactions.

### #3 — Keeping business rules safe through two rewrites
- **Roadblock:** Each rewrite risked silently dropping a rule: server-side bill calculation, duplicate-TxnID rejection, amount check, owner isolation.
- **I tried:** Re-reading the generated code after each version.
- **I fixed it by:** Writing the non-negotiable rules into **CLAUDE.md** ("Do not remove the duplicate-TxnID check, the amount check, or the atomic claim", "every owner query must filter by restaurantId") so every future AI change is checked against them.
- **Lesson:** Rules that only live in your head get lost; put them where the AI reads them every time.

---

## Data-model roadblocks

### #4 — Unique token vs. bookings that have no token yet
- **Roadblock:** `tokenCode` must be unique, but it is only created *after* payment. In MongoDB a normal unique index treats every missing value as the same value, so the second unpaid booking would be rejected as a duplicate.
- **I tried:** v2 used a separate `IssuedToken` collection to hold unique tokens.
- **I fixed it by:** In v3, a **partial unique index** on Booking: `{ tokenCode: 1 }` unique only where `tokenCode` is a string. If two requests generate the same random token, the duplicate-key error triggers a retry with a new token.
- **Lesson:** "Unique but optional" needs a partial index in MongoDB.

### #5 — Money precision
- **Roadblock:** v1 used PostgreSQL `Decimal`. MongoDB/JavaScript numbers are floating point, which can produce errors like `0.1 + 0.2 = 0.30000000000000004` in bills.
- **I tried:** Keeping decimals and rounding on display.
- **I fixed it by:** Storing all money as **whole Taka integers** and calculating the advance as `Math.ceil(total × percentage / 100)` on the server only. Menu prices in Bangladesh are whole Taka, so nothing is lost.
- **Lesson:** Pick the money representation once and enforce it in the schema (`Number.isInteger` validator).

---

## Local environment roadblocks (first run on Windows)

### #6 — `Cannot find module 'E:\l\less-rush\server.js'`
- **Roadblock:** Running `node server.js` from the project root crashed immediately.
- **I tried:** Pasting the full error into Claude.
- **I fixed it by:** The entry point is `src/server.js`. Switched to the npm script `npm run dev` (`nodemon src/server.js`), which always uses the right path.
- **Lesson:** Use the scripts in `package.json` instead of calling files directly.

### #7 — `JWT_SECRET is missing or shorter than 32 characters`
- **Roadblock:** Running from inside `src/` (`PS E:\l\less-rush\src>`) — `dotenv` looks for `.env` in the current folder, and `.env` had not been created.
- **I tried:** Reading the startup message, which pointed at `.env`.
- **I fixed it by:** `cd ..` to the project root, `copy .env.example .env`, then `npm run dev`. The startup check that refuses a short secret worked as intended.
- **Lesson:** Always run from the folder that has `package.json`. Added as a rule in CLAUDE.md.

### #8 — `connect ECONNREFUSED 127.0.0.1:27017`
- **Roadblock:** The server started but could not reach MongoDB and exited.
- **I tried:** Checking `services.msc` for the MongoDB Windows service.
- **I fixed it by:** MongoDB was installed but its Windows service was stopped. Opened `services.msc`, started **MongoDB Server (MongoDB)**, then ran `npm run seed` and `npm run dev` — the server connected and the site loaded on `http://localhost:4000`.
- **Lesson:** Fail fast with a clear message — `db.js` prints *"Is it running? Check MONGODB_URI"* instead of a long stack trace.

---

## Key design decisions

| Decision | Why |
|---|---|
| Bill recalculated on the server from DB prices | The browser's numbers can be edited; the advance must be trustworthy |
| Atomic claim on the gateway record | Same bKash/Nagad payment can never confirm two bookings, even with simultaneous clicks |
| Owner queries always filtered by `restaurantId` from the JWT, re-checked in DB | One owner can never see another restaurant's bookings; foreign IDs return 404 |
| Gateway log + webhook endpoint instead of a live bKash/Nagad API | Testable locally today; a real provider can plug into `POST /api/v1/payments/webhook/:provider` later |
| Plain HTML/JS with `esc()` on all user text, no inline handlers | Prevents XSS and works with Helmet's Content Security Policy |
| Rate limits on login, booking and payment verification | Slows brute-force guessing of passwords and Transaction IDs |

---

## How AI was used

| Role | What Claude did | What I did |
|---|---|---|
| Architect | Proposed the data model, explained trade-offs (PostgreSQL vs MongoDB, transactions vs atomic updates) | Chose the final stack and scope |
| Coder | Generated each version of the backend and frontend | Ran it locally, reported errors with full messages |
| Reviewer | Checked security rules: owner isolation, duplicate TxnID, XSS, secrets | Kept the rules in CLAUDE.md |
| Writer | Drafted README, DEPLOY, PLAN, this DEVLOG | Gave the real errors and decisions; checked the docs against what happened |

All prompts are saved in [`prompts/`](prompts/).

---

## What I would do next
- Connect a real bKash/Nagad merchant API or webhook
- SMS to the customer with the token
- Table capacity per time slot (stop overbooking)
- Menu editing page for owners
- Automated tests for the payment verification rules

---

## Demo Day stories (90 seconds)
1. **"The same money can't confirm two bookings."** The payment step needed a database transaction that wouldn't run on a normal MongoDB. I replaced it with one atomic update that claims the payment record, and a release step if anything fails. Duplicate or reused Transaction IDs are still rejected, even if two people click at the same time.
2. **"Simplify to ship."** My first version had React, TypeScript, Prisma and PostgreSQL. It worked, but I couldn't explain every part. I rewrote it to Express, MongoDB and plain JavaScript — one server, one command — and wrote the important rules into CLAUDE.md so the AI couldn't drop them in the rewrite.
