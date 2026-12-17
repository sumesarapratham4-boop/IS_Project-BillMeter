# BillMeter — Multi-tenant SaaS Billing & Usage Tracker (full-stack)

MSc IT project. A complete platform where many customer organisations ("tenants") share one application while their data stays isolated. It meters usage, produces invoices, collects (simulated) payments and keeps a tamper-evident audit ledger.

**Stack:** React 18 + Vite + React Router · Node.js + Express · SQL (SQLite engine via sql.js, file-persisted) · JWT cookies · bcrypt · TOTP 2FA · hand-written SVG charts and illustrations (no chart/image libraries).

## Quick start
```
npm install
npm run build
npm start          # open http://localhost:3001
```
Development with hot reload: `npm run dev` (client on :5173, API on :3001).
Automated tests: `npm test` (37 integration tests against the real API).

## Demo accounts (seeded automatically)
| Role | Email | Password |
|---|---|---|
| Tenant owner (Acme Corp, Growth plan) | demo@acme.com | Demo@1234 |
| Tenant owner (Nimbus Labs, Enterprise) | neha@nimbus.io | Demo@1234 |
| Tenant owner (Orbit Studio — over its limit) | priya@orbit.studio | Demo@1234 |
| Tenant owner (Fenwick & Co — failed payment, seats full soon) | sam@fenwick.co | Demo@1234 |
| Platform admin | admin@billmeter.io | Admin@1234 |
Demo API key for Acme: `bm_live_demo_acme_key_0000`. Test cards: `4242 4242 4242 4242` (succeeds), `4000 0000 0000 0002` (declined).

## Features
**Authentication & security** — register (creates a tenant + owner), login, logout, forgot/reset password, invite-by-link, change password; bcrypt hashing; httpOnly JWT cookie sessions; TOTP two-factor (RFC 6238, works with Google Authenticator); roles `owner / admin / member / superadmin` enforced on the server; brute-force throttling on login; API keys stored only as SHA-256 hashes.
**Multi-tenancy** — every tenant query is scoped by `tenant_id` from the session (never from client input); tests prove tenant A cannot read tenant B's invoices.
**Metering** — `POST /api/v1/usage` with an `x-api-key`; idempotency keys prevent double counting; alerts at 80% and 100% of plan limits; usage is derived from an append-only event table.
**Billing engine** — base fee + tiered overage (30% volume discount on the second tier) + storage overage + coupons + account credit + 18% GST; period close generates numbered invoices; proration on plan upgrade/downgrade; seat limits tied to plan.
**Payments** — simulated gateway with Luhn card validation, saved card, declined-card handling, payment history.
**Audit ledger** — every billing event is hash-chained per tenant (`hash = SHA-256(prev_hash + event)`); the UI shows the chain and verifies it; the admin can tamper with a record to demonstrate detection.
**Platform admin** — MRR, ARPU, churn, failed payments, revenue history chart, plan distribution, tenant search, suspend/cancel, coupon management.

## Database (11 tables)
`plans, coupons, tenants, users, invites, api_keys, usage_events, invoices, payments, ledger, notifications` (+ `tamper` for the demo). The file `data/billmeter.db` is created and seeded on first start; delete it to reset.

## Main API routes
`POST /api/auth/{register,login,logout,forgot,reset,password,accept-invite}` · `POST /api/auth/2fa/{setup,enable,disable}` · `GET /api/{dashboard,usage,billing,invoices,team,keys,notifications,ledger,plans}` · `POST /api/billing/{close,card,coupon,plan}` · `POST /api/invoices/:id/pay` · `POST /api/v1/usage` (API key) · `GET|PATCH|POST /api/admin/*` (superadmin).

## Deploy
**Run on a laptop (most reliable for a demo):** the commands above.
**Render.com (free live URL):** push to GitHub → Render → New → Blueprint (uses `render.yaml`) or New Web Service with build `npm install && npm run build` and start `npm start`. Note: free instances sleep when idle (first load ~50 s) and their disk is ephemeral, so data resets to the seeded demo data after a restart.
**Vercel:** hosts static front-ends only; this project needs a long-running Node server, so use Render/Railway/Fly for the full app.
Set `JWT_SECRET` to a long random value in production.

## Limitations (be upfront about these in the viva)
Payments are simulated (no real gateway); password-reset and invite links are shown on screen instead of emailed; the ledger is a hash chain, not a distributed blockchain; SQLite via sql.js is file-persisted for a single instance — production would use PostgreSQL with row-level security.
