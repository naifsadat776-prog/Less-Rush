# Less Rush 🍽️

Restaurant table booking + food pre-order + bKash/Nagad advance payment (Transaction ID verification) + token pass + restaurant owner dashboard — built for Bangladesh.

**Tech:** Node.js · Express.js · MongoDB (Mongoose) · plain HTML / CSS / JavaScript

**Who it's for:** diners who don't want to wait at busy restaurants, and restaurant owners who want fewer no-shows and food ready on arrival.

**Live link:** ✏️ *(add your Render URL here if deployed)*

| Doc | What's inside |
|---|---|
| [PLAN.md](PLAN.md) | Problem, what exists, solution, development, deployment and sales plan |
| [FEEDBACK.md](FEEDBACK.md) | Pitch Arena feedback and what I changed |
| [DEVLOG.md](DEVLOG.md) | Roadblocks and how I cleared them |
| [DEPLOY.md](DEPLOY.md) | Run commands, env vars, ports, database, hosting |
| [CLAUDE.md](CLAUDE.md) | Rules and context for AI assistants |
| [prompts/](prompts/) | Prompts and reusable AI skills used to build it |

## Screenshots

> ✏️ Take these after `npm run seed` + `npm run dev`, save them in `docs/screenshots/`, and they will show here.

| Home & search | Booking + pre-order | Payment (TxnID) |
|---|---|---|
| ![Home](docs/screenshots/home.png) | ![Booking](docs/screenshots/booking.png) | ![Payment](docs/screenshots/payment.png) |

| Token pass | Owner dashboard | Order details |
|---|---|---|
| ![Token](docs/screenshots/token.png) | ![Dashboard](docs/screenshots/dashboard.png) | ![Details](docs/screenshots/details.png) |

One command runs everything: the Express server serves both the API (`/api/v1/...`) and the website (`/public`).

---

## 1. What to install

| Software | Link | Notes |
|---|---|---|
| **Node.js 20 LTS** | https://nodejs.org | npm comes with it |
| **MongoDB Community Server** | https://www.mongodb.com/try/download/community | Choose "Install MongoD as a Service" (Windows) so it starts automatically. **OR** use free **MongoDB Atlas** instead (no install). |
| VS Code | https://code.visualstudio.com | |
| MongoDB Compass *(optional)* | comes with the MongoDB installer | view your data visually |

> A normal standalone MongoDB works — **no replica set needed**.

## 2. Run it (VS Code → Terminal → New Terminal)

```bash
cd less-rush
copy .env.example .env      # Windows   (Mac/Linux: cp .env.example .env)
npm install
npm run seed                # creates restaurants, menus, owners, 20 demo bookings and test TxnIDs
npm run dev                 # starts server with auto-reload
```

Open **http://localhost:4000** 🎉

Using **Atlas**? Put your connection string in `.env` → `MONGODB_URI=` (add `/less_rush` before the `?`).

`npm run seed` wipes and re-creates all test data — run it again any time to reset (e.g. to re-use test TxnIDs).

---

## 3. Test data

### Owner logins (password for all: `Owner@123`)

| Restaurant | Username | Advance |
|---|---|---|
| Kacchi Bhai (Banani) | `kacchibhai_owner` | 30% |
| Sultan’s Dine (Dhanmondi) | `sultans_owner` | 40% |
| Chittagong Mezban House | `mezban_owner` | 35% |

### bKash / Nagad Transaction IDs

| Provider | TxnID | Amount | Result |
|---|---|---|---|
| bKash | `BKA7X1Q9P2` | ৳300 | ✅ valid if advance ≤ ৳300 |
| bKash | `BKA7X1Q9P3` | ৳500 | ✅ |
| bKash | `BKA7X1Q9P4` | ৳800 | ✅ |
| bKash | `BKA7X1Q9P5` | ৳1,500 | ✅ |
| bKash | `BKA7X1Q9P6` | ৳3,000 | ✅ |
| bKash | `BKA7X1Q9P7` | ৳5,000 | ✅ |
| bKash | `BKALOW0050` | ৳50 | ❌ insufficient amount |
| bKash | `BKAUSED001` | ৳2,000 | ❌ already used |
| Nagad | `NGD5K8M2R1` | ৳300 | ✅ |
| Nagad | `NGD5K8M2R2` | ৳600 | ✅ |
| Nagad | `NGD5K8M2R3` | ৳1,000 | ✅ |
| Nagad | `NGD5K8M2R4` | ৳2,000 | ✅ |
| Nagad | `NGD5K8M2R5` | ৳5,000 | ✅ |
| Nagad | `NGDLOW0040` | ৳40 | ❌ insufficient amount |
| any | `FAKE123456` (anything not listed) | — | ❌ payment not received |

Also try: a bKash TxnID with **Nagad** selected (rejected), or re-using a TxnID that already confirmed a booking (rejected). Each valid TxnID works once.

### Walkthrough
1. Home → search “Kacchi” → **Kacchi Bhai**.
2. **Book a Table** → date, slot, guests, name, phone (`01712345678`) → add 1× Basmati Kacchi (Full) = ৳450 → advance ৳135.
3. **Pay Bill** → bKash → TxnID `BKA7X1Q9P2` → Token Pass `TKN-XXXX`.
4. **Owner login** → `kacchibhai_owner` / `Owner@123` → see the token, arrival time, guests, items, bill. Mark **Arrived** → **Complete**.
5. Log in as `sultans_owner` → Kacchi Bhai’s booking is **not** visible (restaurant isolation).

---

### Demo bookings
`npm run seed` also creates **20 confirmed demo bookings** (tokens `TKN-1001` to `TKN-1020`) spread over yesterday, today and the next 3 days, with every status (Confirmed, Arrived, Completed, Cancelled), a 1-guest booking, 10–12 person groups and one overpaid advance. Log in as an owner and click **All dates** to see them all. You can open any of them as a customer, e.g. `/token.html?code=TKN-1001`.

### Code quality
```bash
npm run lint          # ESLint (rules in eslint.config.js)
npm run lint:fix      # auto-fix what it can
npm run format        # Prettier (rules in .prettierrc)
```

## 4. Project structure

```
less-rush/
├── package.json
├── .env.example
├── eslint.config.js, .prettierrc      # coding standard
├── PLAN.md, FEEDBACK.md, DEVLOG.md, DEPLOY.md, CLAUDE.md
├── prompts/                     # prompts + reusable AI skills
├── docs/screenshots/            # README images
├── seed/seed.js                 # test data
├── src/
│   ├── server.js                # starts DB + server
│   ├── app.js                   # Express app, routes, static frontend
│   ├── config/  env.js, db.js
│   ├── models/  Restaurant, OwnerUser, MenuItem, Booking, PaymentTransaction, GatewayIncomingLog
│   ├── middleware/  auth.js (JWT + restaurant isolation), errorHandler.js
│   ├── routes/  restaurants.js, bookings.js, owner.js, payments.js
│   ├── services/  bookingService.js, paymentService.js
│   └── utils/  helpers.js, tokenGenerator.js
└── public/                      # frontend (HTML/CSS/JS)
    ├── index.html               # search & restaurant list
    ├── restaurant.html          # booking, time slot, menu pre-order, bill
    ├── payment.html             # bKash/Nagad + TxnID verification
    ├── token.html               # token pass
    ├── owner-login.html
    ├── owner-dashboard.html
    ├── css/style.css
    └── js/  api.js, utils.js, home.js, restaurant.js, payment.js, token.js, owner-login.js, owner-dashboard.js
```

Pre-ordered items are stored inside each Booking document (`items[]`) — the MongoDB way to keep an order together.

## 5. API (`/api/v1`)

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/restaurants?search=` | – | Search restaurants |
| GET | `/restaurants/:id` | – | Details, advance %, slots, menu |
| POST | `/bookings` | – | Create `PENDING_PAYMENT` booking (server calculates bill) |
| GET | `/bookings/:id` | – | Booking summary (payment page) |
| POST | `/bookings/:id/verify-payment` | – | `{ provider, transactionId }` → token pass, or `400` |
| GET | `/tokens/:tokenCode` | – | Token pass |
| POST | `/owner/login` | – | → JWT with `ownerId`, `restaurantId` |
| GET | `/owner/dashboard/summary` | Bearer | Stats for own restaurant |
| GET | `/owner/bookings?status=&date=&search=` | Bearer | Own confirmed bookings + items |
| PATCH | `/owner/bookings/:id/status` | Bearer | `{ status: ARRIVED / COMPLETED / CANCELLED }` |
| POST | `/payments/webhook/:provider` | `x-webhook-secret` | Live bKash/Nagad incoming payment |

## 6. How payment verification works

1. Booking must be `PENDING_PAYMENT`.
2. TxnID must not already be verified on any booking.
3. TxnID must exist in `GatewayIncomingLog` for the **selected** provider.
4. Received amount ≥ advance required.
5. The gateway record is claimed with **one atomic MongoDB update** (`isClaimed: false → true`), so the same money can never confirm two bookings — even with simultaneous requests.
6. A unique `TKN-XXXX` is saved (unique index) and the booking becomes `CONFIRMED`. If anything fails here, the claim is released so the customer can retry.

**Going live:** send real bKash/Nagad payment notifications to `POST /api/v1/payments/webhook/bkash` (or `/nagad`) with header `x-webhook-secret` and body `{ "transactionId", "amount", "senderPhone" }`. Or replace `findIncomingPayment()` in `src/services/paymentService.js` with a call to the provider's API.

## 7. Security

- Owner JWT (HS256) + DB re-check; every owner query is filtered by the owner’s `restaurantId`.
- bcrypt password hashes; rate-limited login, booking and payment verification.
- Bills are always calculated on the server. Money stored as whole Taka integers.
- All user text is HTML-escaped in the frontend; Helmet security headers.
- Change `JWT_SECRET` and `GATEWAY_WEBHOOK_SECRET` before deploying.

## 8. Troubleshooting

| Problem | Fix |
|---|---|
| `Could not connect to MongoDB` | Start MongoDB (Windows: Services → MongoDB → Start) or check `MONGODB_URI`. Use `127.0.0.1` instead of `localhost`. |
| `JWT_SECRET is missing` | You didn't create `.env` — run `copy .env.example .env`. |
| `npm` not recognized | Install Node.js, then restart VS Code. |
| PowerShell "running scripts is disabled" | Use Command Prompt in the terminal dropdown, or run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`. |
| Port 4000 in use | Change `PORT` in `.env`. |
| Test TxnID now says "already used" | Run `npm run seed` again. |
