# Rently — Rental Management System

A production-ready rental management app for small landlords and property managers. Manage properties and units, keep a tenant directory, assign and end leases, track monthly rent collection, and record per-property running costs — backed by Neon PostgreSQL and server-side mutations.

Built with **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS v4**, **Prisma 6**, **Neon PostgreSQL**, **Zod** and **lucide-react**.

---

## Features

- **Dashboard** — portfolio KPIs (properties, occupancy rate, expected rent, collected this month, monthly expenses and net income), collection progress, recent payments and leases expiring within 90 days.
- **Properties** — create, edit and delete rental properties from a dedicated page.
- **Units** — add, edit and delete units from a separate page; update availability and view each unit's tenant and rent.
- **Tenants** — searchable directory with full CRUD, active-lease column, tenant detail page with lease and payment history.
- **Leases** - assign only vacant units; creation uses a Prisma `$transaction` (with an atomic conditional unit claim) so a unit can never be double-booked; ending a lease archives it and returns the unit to `VACANT`. Active leases load by default; the archived history tab is fetched only when opened.
- **Security deposits** - record deposit receipts separately from rent, allow partial collection, and settle the actual held balance at lease end with an itemized deduction reason and refund record.
- **Printable reports** — export the complete table view to PDF, including active filters, tab selection, report totals and page numbering.
- **Payments** - record rent against active leases, filter by month and property, and see rent due vs. paid vs. outstanding for every lease in the selected month. Rent status loads by default; the detailed receipts tab is fetched only when opened.
- **Expenses** - record running costs against a property for a specific month (with an optional description); filter by month and property, edit or delete entries, and compare per-property expenses with rent collected to see net income. Per-property totals load by default; the detailed ledger tab is fetched only when opened.
- **Rental owner onboarding** — owners can register, but all owner accounts remain blocked until a super admin approves them.
- **Super-admin console** — review registrations, approve or reject owners, and suspend approved accounts.
- **Owner data isolation** — each rental owner can only access their own properties, tenants, leases and payments.
- **Authentication** — JWT login with hashed passwords, httpOnly session cookies, protected routes via middleware, owner/super-admin roles and throttled sign-in attempts.
- **API security** — CORS allow-list for `/api/*`, Bearer token support, and hardened security headers (CSP, HSTS, frame protection, nosniff, referrer and permissions policies).
- **Server Actions everywhere** — all mutations are validated server-side with Zod, return inline field errors, and refresh the server-rendered data once they succeed.
- **Seed data** — 3 properties, 13 units, 12 tenants, 12 leases, 41 payments and 17 expenses, generated relative to today's date.

---

## Neon and Vercel setup

1. Create a Neon project and database. Choose a region near your Vercel deployment.
2. In Neon, copy both connection strings: the **pooled** string for application traffic and the **direct** string for Prisma CLI commands. The pooled hostname includes `-pooler`.
3. Copy `.env.example` to `.env` and replace the example values with the connection strings from Neon. Keep `DATABASE_URL` pooled and `DIRECT_URL` direct.
4. Create/update the tables with `npm run db:push`. This also records active legacy lease deposits as receipts. Set `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD` in your local `.env`, then run `npm run db:bootstrap-super-admin` against the intended Neon database.
5. To add sample data locally, run `npm run db:seed`; do not seed a production database because it inserts demo accounts and data.
6. In Vercel, add `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, and `CORS_ALLOWED_ORIGINS` under **Project Settings → Environment Variables**. Use the same pooled/direct URLs, generate a unique 32+ character `AUTH_SECRET`, and set `CORS_ALLOWED_ORIGINS` to your deployed site origin (for example, `https://your-app.vercel.app`).
7. Redeploy the Vercel project.

The existing local SQLite database is not copied to Neon by this change; a new Neon database starts empty. Never commit `.env` or paste database connection strings into chat. If Vercel reports a database connection error, verify both URLs are copied fully and that the pooled hostname includes `-pooler`.

## Quick start (this repository)

Requirements: Node.js 20+ and npm.

```bash
# 1. Install dependencies (also runs `prisma generate`)
npm install

# 2. Create your environment file and generate a session secret
#    (Windows: copy .env.example .env)
cp .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
#    Paste the output into AUTH_SECRET in .env

# 3. Create the PostgreSQL tables in Neon
npm run db:push

# 4. Create the initial super-admin account
npm run db:bootstrap-super-admin

# 5. Optional: load demo data into a development database only
npm run db:seed

# 6. Start the dev server
npm run dev
```

Open <http://localhost:3000> and sign in with a seeded account:

| Role | Email | Password |
| --- | --- | --- |
| Rental owner | `owner@rently.app` | `rently-owner-2026` |
| Manager | `manager@rently.app` | `rently-manager-2026` |

The super-admin login uses `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD` from `.env`. New owner registrations remain pending until approved from `/super-admin/owners`.

> If PowerShell blocks npm scripts (`npm.ps1 cannot be loaded`), use `npm.cmd` instead — e.g. `npm.cmd install`, `npm.cmd run dev` — or run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once.

### Useful scripts

| Command             | Description                                        |
| ------------------- | -------------------------------------------------- |
| `npm run dev`       | Start the Next.js dev server                       |
| `npm run build`     | Production build                                   |
| `npm start`         | Run the production build                           |
| `npm run typecheck` | TypeScript check (`tsc --noEmit`)                  |
| `npm run db:push`   | Sync `prisma/schema.prisma` to PostgreSQL           |
| `npm run db:seed`   | Reset and seed demo data (destructive)             |
| `npm run db:reset`  | Force-reset the schema and seed again              |
| `npm run db:bootstrap-super-admin` | Create the initial super admin or promote the legacy ADMIN account |
| `npx prisma studio` | Browse the database in Prisma Studio               |

---

## Building it from scratch

These are the exact steps used to create this project if you want to reproduce it in a new folder.

```bash
# Scaffold Next.js with TypeScript, Tailwind and the src directory
npx create-next-app@latest rental-management \
  --typescript --tailwind --eslint --app --src-dir \
  --import-alias "@/*"

cd rental-management

# Application dependencies
npm install @prisma/client lucide-react zod
npm install @prisma/adapter-neon@6.19.3
npm install dotenv
npm install -D prisma tsx

# Initialize Prisma with PostgreSQL
npx prisma init --datasource-provider postgresql
```

Replace `prisma/schema.prisma` with the schema below, add `.env`:

```env
DATABASE_URL="postgresql://USER:PASSWORD@YOUR-NEON-POOLER-HOST/neondb?sslmode=require"
DIRECT_URL="postgresql://USER:PASSWORD@YOUR-NEON-DIRECT-HOST/neondb?sslmode=require"
AUTH_SECRET="a-long-random-secret-at-least-32-characters"
CORS_ALLOWED_ORIGINS="http://localhost:3000"
SUPER_ADMIN_EMAIL="admin@example.com"
SUPER_ADMIN_PASSWORD="replace-with-a-unique-12-character-password"
```

Authentication uses only Node/Web platform APIs (`node:crypto` scrypt for passwords, Web Crypto HMAC for JWTs), so no extra auth packages are required.

Add the Prisma seed hook and scripts to `package.json`:

```json
{
  "scripts": {
    "db:push": "prisma db push && tsx prisma/backfill-legacy-deposits.ts",
    "db:seed": "tsx prisma/seed.ts",
    "db:bootstrap-super-admin": "tsx prisma/bootstrap-super-admin.ts",
    "db:reset": "prisma db push --force-reset && tsx prisma/seed.ts"
  },
  "prisma": { "seed": "tsx prisma/seed.ts" }
}
```

Then create the database and load sample data:

```bash
npx prisma generate
npm run db:push
npm run db:seed
npm run dev
```

---

## Database schema

`prisma/schema.prisma`:

```prisma
model User {
  id           String    @id @default(cuid())
  email        String    @unique
  name         String
  passwordHash String
  role         String    @default("OWNER") // SUPER_ADMIN | OWNER | MANAGER
  isActive     Boolean   @default(true)
  lastLoginAt  DateTime?
  createdAt    DateTime  @default(now())
  ownerId      String?
  owner        RentalOwner? @relation(fields: [ownerId], references: [id], onDelete: SetNull)

  @@index([isActive])
  @@index([ownerId])
}

model RentalOwner {
  id           String     @id @default(cuid())
  businessName String
  status       String     @default("PENDING") // PENDING | APPROVED | REJECTED
  createdAt    DateTime   @default(now())
  approvedAt   DateTime?
  users        User[]
  properties   Property[]
  tenants      Tenant[]

  @@index([status, createdAt])
}

model Property {
  id          String   @id @default(cuid())
  name        String
  address     String
  description String?
  createdAt   DateTime @default(now())
  ownerId     String?
  owner       RentalOwner? @relation(fields: [ownerId], references: [id], onDelete: SetNull)
  units       Unit[]
  expenses    Expense[]

  @@index([ownerId])
}

model Unit {
  id         String   @id @default(cuid())
  unitNumber String
  type       String
  rentAmount Float
  status     String   @default("VACANT") // VACANT | OCCUPIED | MAINTENANCE
  propertyId String
  createdAt  DateTime @default(now())

  property Property @relation(fields: [propertyId], references: [id], onDelete: Cascade)
  leases   Lease[]

  @@unique([propertyId, unitNumber])
}

model Tenant {
  id        String   @id @default(cuid())
  fullName  String
  email     String
  phone     String
  idNumber  String?
  createdAt DateTime @default(now())
  ownerId   String?
  owner     RentalOwner? @relation(fields: [ownerId], references: [id], onDelete: SetNull)
  leases    Lease[]

  @@unique([ownerId, email])
  @@index([ownerId])
}

model Lease {
  id            String   @id @default(cuid())
  startDate     DateTime
  endDate       DateTime
  depositAmount Float
  isActive      Boolean  @default(true)
  unitId        String
  tenantId      String
  createdAt     DateTime @default(now())

  unit     Unit      @relation(fields: [unitId], references: [id], onDelete: Cascade)
  tenant   Tenant    @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  payments Payment[]

  @@index([unitId])
  @@index([tenantId])
  @@index([isActive])
}

model Payment {
  id          String   @id @default(cuid())
  amount      Float
  paymentDate DateTime
  monthFor    String   // YYYY-MM
  method      String   // CASH | BANK_TRANSFER | MOBILE_MONEY
  reference   String?
  leaseId     String
  createdAt   DateTime @default(now())

  lease Lease @relation(fields: [leaseId], references: [id], onDelete: Cascade)

  @@index([leaseId])
  @@index([monthFor])
  @@index([paymentDate])
}

model Expense {
  id          String   @id @default(cuid())
  amount      Float
  expenseDate DateTime
  monthFor    String   // YYYY-MM
  description String?
  propertyId  String
  createdAt   DateTime @default(now())

  property Property @relation(fields: [propertyId], references: [id], onDelete: Cascade)

  @@index([propertyId])
  @@index([monthFor])
  @@index([expenseDate])
}
```

Each rental owner owns a separate portfolio; properties and tenants are scoped to that owner. Relations cascade from Property → Unit → Lease → Payment and from Property → Expense and Tenant → Lease → Payment.

---

## Project structure

```
prisma/
  schema.prisma          # data model
  seed.ts                # date-relative demo data + demo users
src/
  middleware.ts          # JWT gate, CORS and security headers
  actions/               # "use server" mutation layer
    auth.ts              # login / logout
    owners.ts            # super-admin owner approval and suspension
    properties.ts        # create / update / delete
    units.ts             # create / update / delete / set status
    tenants.ts           # create / update / delete
    leases.ts            # transactional create + terminate
    payments.ts          # record payment
    expenses.ts          # create / update / delete expense
  app/
    layout.tsx           # <html>/<body> shell
    login/page.tsx       # sign-in screen
    (app)/               # authenticated area
      layout.tsx         # owner sidebar + requireOwnerSession()
      page.tsx           # dashboard
      properties/page.tsx
      units/page.tsx
      tenants/page.tsx
      tenants/[id]/page.tsx
      leases/page.tsx
      payments/page.tsx
      expenses/page.tsx
    (super-admin)/
      super-admin/owners/page.tsx
    register/page.tsx    # rental owner registration
    api/
      auth/login/route.ts # JSON login → Bearer JWT
      health/route.ts     # public liveness probe
      me/route.ts         # current user (cookie or Bearer)
    error.tsx / not-found.tsx
  components/
    Sidebar.tsx
    auth/LoginForm.tsx
    ui/                  # Modal, Field, StatCard, Badge, EmptyState,
                         # SubmitButton, FormAlert, ConfirmForm, PageHeader,
                         # useSuccessRefresh
    properties/          # PropertyFormModal, UnitFormModal, UnitStatusSelect
    tenants/TenantFormModal.tsx
    leases/LeaseFormModal.tsx
    payments/            # PaymentFormModal, PaymentFilters
    expenses/            # ExpenseFormModal, ExpenseFilters
  lib/
    auth/
      session.ts         # edge-safe JWT sign/verify + safe redirects
      session-server.ts  # current-user checks + role guards
      password.ts        # scrypt hash / verify
      credentials.ts     # timing-safe credential check
      rate-limit.ts      # sign-in throttling
    prisma.ts            # PrismaClient singleton
    validation.ts        # Zod schemas
    action-state.ts      # shared ActionState contract
    prisma-errors.ts     # P2002 / P2025 friendly messages
    format.ts            # currency, dates, months, helpers
    constants.ts         # statuses, types, methods, labels
    forms.ts             # FormData helpers
```

---

## Authentication & security

**Browser sessions.** Sign-in verifies the password with scrypt, then issues an HS256 JWT (`sub`, `email`, `name`, `role`, `ownerId`, `iss`, `aud`, `exp`) stored in the `rently_session` cookie. The cookie is `httpOnly`, `SameSite=Lax`, `Secure` in production, and expires after 7 days. No token is ever exposed to JavaScript.

**Owner approval and access.** New registrations create a pending owner account and do not receive a session. Only a super admin can approve or reject owners at `/super-admin/owners`. Each authenticated request rechecks the account and approval state; rental pages and server actions scope every record to the approved owner's ID.

**Super-admin bootstrap.** Set `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD` in the private `.env`, then run `npm run db:bootstrap-super-admin` after `npx prisma db push`. This promotes the matching legacy `ADMIN` account or creates a new super admin. Existing unassigned properties and tenants are attached to a separate approved “Existing Rental Portfolio” owner through a legacy `MANAGER` account.

**Route protection.** `src/middleware.ts` verifies the JWT on every page and API request. Unauthenticated page requests redirect to `/login?next=…` (the `next` value is sanitised to internal paths only), while API requests receive `401 JSON`. Every rental mutation requires an approved owner session; approval actions require a super-admin session.

**Passwords.** Stored as `scrypt$N$r$p$salt$hash` using Node's memory-hard scrypt (`N=16384`, `r=8`, `p=1`). Verification is timing-safe, and unknown emails are compared against a dummy hash to avoid account enumeration.

**JSON API.** Cross-origin clients can authenticate and call the API:

```bash
# 1. Exchange credentials for a Bearer JWT
curl -s http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"owner@rently.app","password":"rently-owner-2026"}'

# 2. Use the token (also works with the session cookie)
curl -s http://localhost:3000/api/me \
  -H "Authorization: Bearer <token>"

# 3. Public health probe
curl -s http://localhost:3000/api/health
```

**CORS.** `/api/*` only grants CORS to origins listed in `CORS_ALLOWED_ORIGINS` (comma-separated). Preflight `OPTIONS` requests return `204` with allowed methods/headers; unknown origins never receive an `Access-Control-Allow-Origin` header. Credentials are only allowed for explicit origins, never with `*`.

**Headers.** All responses include `Content-Security-Policy`, `Strict-Transport-Security` (production), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` and `Cross-Origin-Opener-Policy`.

**Throttling.** Eight failed sign-ins per IP + email within 15 minutes trigger a `429`/inline error. The counter is in-process; use a shared store (Redis) when running multiple instances.

**Secrets.** Rotating `AUTH_SECRET` invalidates every existing session. In production the app refuses to sign or verify tokens without a 32+ character secret.

---

---

## Business rules & validation

- **Double-booking** — `createLease` re-reads the unit inside a transaction, rejects units that are not `VACANT`, then atomically claims the unit with `updateMany({ where: { id, status: "VACANT" } })`. If two requests race, only one gets `count === 1`.
- **One active lease per tenant** — creating a second active lease for the same tenant is rejected.
- **Ending a lease** — a transaction sets `isActive = false`, clamps `endDate` to today if it was in the future, and returns the unit to `VACANT`.
- **Protected deletes** — properties and tenants with active leases cannot be deleted; units with any lease history cannot be deleted.
- **Unit status** — new units are always registered as `VACANT`. `OCCUPIED` is set only by the lease transaction, and ending a lease returns the unit to `VACANT`. Switching an occupied unit to `VACANT`/`MAINTENANCE` is blocked while a lease is active (end the lease first); `MAINTENANCE` remains manual.
- **Payments** — only active leases can receive payments; amounts must be positive; `monthFor` must be a valid `YYYY-MM`.
- **Expenses** — belong to a property owned by the signed-in owner; amounts must be positive; `monthFor` must be a valid `YYYY-MM` and the expense date must be a real date. Editing and deleting are owner-scoped.
- **Uniqueness** — tenant emails are unique; unit numbers are unique per property. Database errors are mapped back to the relevant form field.
- **Authentication** — every mutation requires a valid session in addition to middleware protection; no action can be invoked anonymously.

---

## Notes

- Pages that read data are marked `export const dynamic = "force-dynamic"` so fresh PostgreSQL data is always served (and production builds don't query during prerender).
- Mutations do not call `revalidatePath`; since every route is dynamic there is nothing cached to invalidate. After a successful action the client calls `router.refresh()` via `useSuccessRefresh`, which re-renders the page from the database.
- A **root-level `loading.tsx` must not be added**: with a dynamic root page it prevents the router from committing refreshed payloads, so new rows would not appear after saving until a full reload.
- Money uses `Float` as specified; amounts are rounded to cents in the action layer.
- The Prisma client is cached on `globalThis` in development to survive hot reloads.
- The seed script computes dates relative to **today**, so dashboard alerts (leases expiring in 45/70 days) and monthly balances always look current.
- Auth uses the Web Crypto API for JWTs, so the same verification code runs in Node and Edge middleware without native dependencies.
- `CORS_ALLOWED_ORIGINS` is read at build time by the Edge middleware; rebuild after changing it.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `npm.ps1 cannot be loaded` | Use `npm.cmd …` or set the PowerShell execution policy to `RemoteSigned`. |
| Empty dashboard / no demo data | Run `npm run db:seed`. |
| Schema changes not reflected | Run `npm run db:push` then restart the dev server. |
| Want a clean slate | Run `npm run db:reset`. |
| Port already in use | `npm run dev -- -p 3001`. |
| Every page redirects to `/login` | Check that `AUTH_SECRET` is set in `.env`, then restart the server. |
| `401 Unauthorized` from `/api/*` | Send the session cookie or `Authorization: Bearer <token>`. |
| Browser blocks a cross-origin API call | Add the exact origin (scheme + host + port) to `CORS_ALLOWED_ORIGINS` and rebuild. |
| Locked out after repeated failures | Wait 15 minutes, or restart the server to clear the in-memory throttle. |
