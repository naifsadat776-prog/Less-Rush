# PLAN.md — Less Rush



## 1. The problem
At popular restaurants in Dhaka (Banani, Dhanmondi, Gulshan) and Chattogram, customers arrive at peak hours (lunch, iftar, dinner, weekends) and wait 30–60 minutes — first for a table, then again for the food to be cooked. Families and office groups waste time; restaurants lose customers who walk away, and phone bookings are often no-shows because nothing was paid in advance.

- **Who has it:** diners at busy mid-range restaurants; restaurant owners/managers.
- **Why it hurts:** long waits for customers; empty "reserved" tables and wasted prep for owners because of no-shows.


## 2. What exists today (and the gap)
| What people use | Where it falls short |
|---|---|
| Phone call / Facebook Messenger booking | Manual, no pre-order, no advance → frequent no-shows; staff must track it in a notebook |
| Walk-in queue / waiting list on paper | No way to plan arrival; food is cooked only after you sit |
| Food delivery / pickup apps | Built for delivery, not for dine-in table + pre-order + timed arrival |
| Asking customers to bKash an advance manually | Owner must check every SMS by hand; easy to fake a screenshot or reuse a TxnID |



**Gap:** one simple flow that combines **table slot + food pre-order + small advance + automatic TxnID check + a token** the restaurant can see on one screen.

## 3. Solution and name
**Less Rush** — *book your table, pre-order your food, pay a small advance with bKash/Nagad, and walk in to a ready meal.*

**Small task built for this challenge:**
1. Customer: search restaurant → choose date, time slot, guests → pre-order items → see bill and 30–40% advance.
2. Payment: enter bKash/Nagad TxnID → server verifies it (not reused, right provider, amount ≥ advance) → token `TKN-XXXX`.
3. Owner: separate login → dashboard with only their restaurant's tokens, arrival times, guests, items → mark Arrived / Completed / Cancelled.

**Not built (on purpose):** real bKash/Nagad API integration (simulated with a gateway log + webhook endpoint), SMS notifications, table-capacity limits, menu editing UI, refunds.

## 4. Development plan
- **Stack:** Node.js + Express.js, MongoDB (Mongoose), plain HTML/CSS/JavaScript. One server serves API + website.
- **Tasks (in order):** data models → restaurant search/details API → booking + server-side bill → payment verification + token → owner login (JWT) + scoped dashboard → frontend pages → seed + 20 demo bookings → lint/format → docs.
- **How AI helps:** Claude used as architect (scope + data model), coder (one module at a time), reviewer (security: owner isolation, duplicate TxnID, XSS), and writer (README, DEPLOY, this plan). Prompts saved in `prompts/`, rules in `CLAUDE.md`. Every AI change is run and checked locally before commit.

## 5. Deployment plan
- **Demo:** Render (free web service) + MongoDB Atlas M0 (free) → ৳0/month. Sleeps after 15 min idle.
- **Small production:** Render Starter (~$7) + Atlas M0 → about **৳850/month**.
- **Growing:** add Atlas paid tier (~$10–60) when data/traffic grows.
- Full steps in `DEPLOY.md`.

## 6. Sales plan
- **Who pays:** the restaurant (customers use it free).
- **Price:** ৳1,500–2,500/month per restaurant, or a small fee (e.g. ৳10–20) per confirmed booking. First month free.
- **Why they pay:** fewer no-shows (advance already paid), food prepared on time → faster table turnover, every booking and advance on one screen.
- **How to reach them:** visit 10–20 busy restaurants in one area (Banani/Dhanmondi) in person with a live demo; restaurant owner Facebook groups; partner with food bloggers/pages for customer awareness; give the first restaurants a printed QR "Book with Less Rush" for their Facebook page and table tents.
