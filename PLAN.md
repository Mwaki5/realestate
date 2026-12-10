# Rental Management System — Implementation Plan

## 0. Goal & Stack

A production-ready rental management app covering properties, units, tenants, leases and rent payments.

| Layer      | Choice                                              |
| ---------- | --------------------------------------------------- |
| Framework  | Next.js 15 (App Router, Server Components)          |
| Language   | TypeScript (strict)                                 |
| Styling    | Tailwind CSS v4                                     |
| ORM / DB   | Prisma 6 + SQLite (`prisma/dev.db`)                 |
| Mutations  | Server Actions (`src/actions`)                      |
| Validation | Zod schemas shared by every action                  |
| Icons      | lucide-react                                        |
| Seed       | `prisma/seed.ts` run with `tsx`                     |

Pinned versions (deliberately stable, not bleeding-edge): Next 15.5.x, React 19.2, Prisma 6.19, Tailwind 4.3.

---

## 1. Folder Structure

```
prisma/
  schema.prisma        # models + relations + cascade rules
  seed.ts              # realistic, date-relative sample data
src/
  middleware.ts        # JWT gate + CORS + security headers
  actions/             # "use server" mutation layer
    auth.ts            # login / logout
    properties.ts      # create / update / delete property
    units.ts           # create / update / delete / set status
    tenants.ts         # create / update / delete
    leases.ts          # create ($transaction) / terminate ($transaction)
    payments.ts        # create payment
  app/
    layout.tsx         # <html>/<body> shell
    login/page.tsx     # sign-in screen
    (app)/
      layout.tsx       # sidebar shell + requireSession()
      page.tsx         # dashboard
      properties/page.tsx
      tenants/page.tsx
      tenants/[id]/page.tsx
      leases/page.tsx
      payments/page.tsx
    api/
      auth/login/route.ts  # JSON login → Bearer JWT
      health/route.ts      # public probe
      me/route.ts          # session introspection
    error.tsx / not-found.tsx
  components/
    Sidebar.tsx
    auth/LoginForm.tsx
    ui/                # Modal, StatCard, Badge, EmptyState, SubmitButton,
                       # ConfirmForm, PageHeader
    properties/        # PropertyFormModal, UnitFormModal, UnitStatusSelect
    tenants/           # TenantFormModal, TenantSearch
    leases/            # LeaseFormModal
    payments/          # PaymentFormModal, PaymentFilters
  lib/
    auth/              # session JWT, password hashing, throttling
    prisma.ts          # singleton client
    constants.ts       # enums, unit types, nav config, month helpers
    format.ts          # currency / date / month formatting
    validation.ts      # Zod schemas + field-error mapping
    action-state.ts    # shared ActionState type + helpers
    prisma-errors.ts   # P2002 / P2025 friendly messages
```

---

## 2. Data Model

- **User** — unique email, scrypt password hash, role (`ADMIN | MANAGER`), active flag, last login.
- **Property** 1—N **Unit** (`onDelete: Cascade`), unique `(propertyId, unitNumber)`.
- **Tenant** 1—N **Lease** (`onDelete: Cascade`), unique email.
- **Unit** 1—N **Lease** (`onDelete: Cascade`).
- **Lease** 1—N **Payment** (`onDelete: Cascade`).
- `Unit.status` ∈ `VACANT | OCCUPIED | MAINTENANCE` (validated in app layer; SQLite has no enums).
- `Payment.method` ∈ `CASH | BANK_TRANSFER | MOBILE_MONEY`; `monthFor` = `YYYY-MM`.
- Money as `Float`, dates as `DateTime`.

## 3. Mutation Contracts

Every form action has signature `(prevState: ActionState, formData: FormData) => Promise<ActionState>` so it plugs into `useActionState`.

`ActionState = { status: "idle" | "success" | "error"; message?: string; fieldErrors?: Record<string, string> }`

Rules enforced server-side:

1. **Properties** — trimmed names/addresses; delete cascades but is blocked when an active lease exists.
2. **Units** — positive rent, known status/type, unique number per property. Delete blocked when lease history exists.
3. **Tenants** — unique email (P2002 mapped to the email field); delete blocked while an active lease exists.
4. **Leases** — `$transaction` re-reads the unit and rejects if not `VACANT` or if it already has an active lease (double-booking guard), rejects overlapping active lease for the tenant, then creates the lease **and** sets unit `OCCUPIED` atomically. Terminate runs a second `$transaction`: `isActive=false`, `endDate` clamped to today, unit → `VACANT`.
5. **Payments** — must reference an active lease, positive amount, valid `YYYY-MM`, enum method. Overpayment is allowed but surfaced as a balance/credit.

Optimistic concurrency is not required for this single-user demo, but transactions ensure consistency.

## 4. Pages & UI

- **Shell** — dark responsive sidebar (drawer on mobile) with active-route highlighting; content max-width container; consistent page header (title, subtitle, primary action).
- **Dashboard `/`** — KPI cards (properties, occupancy %, expected monthly rent, collected this month), collection progress bar, recent payments, leases expiring within 90 days, quick links. `force-dynamic`.
- **Properties `/properties`** — property cards with address, unit counts, per-property actions; unit table per property with inline status selector, edit, add-unit, delete. Modals for property/unit create & edit.
- **Tenants `/tenants`** — server-side search (`?q=` on name/email/phone), table with active lease column, add/edit modals, delete, link to tenant detail.
- **Tenant detail `/tenants/[id]`** — contact card, lease history with payment totals, payment list.
- **Leases `/leases`** — KPI strip, active lease table with terminate action, "New lease" modal (only VACANT units + tenants), history section.
- **Payments `/payments`** — month + property filters (URL search params), billed/collected/outstanding KPIs for the selected month, per-lease balance table, payment ledger, record-payment modal prefilled with active leases.

All pages use `<table>` semantics, `overflow-x-auto`, empty states, and clear status badges. Forms show inline field errors and disable while pending.

## 4a. Auth & Security

- `/login` server-rendered sign-in page; `useActionState` form with inline errors and pending state.
- HS256 JWT in an `httpOnly`, `SameSite=Lax` cookie (`Secure` in production), 7-day expiry.
- `middleware.ts` gates every page and `/api/*`, sanitises `next` redirects, accepts Bearer tokens for API calls.
- Passwords hashed with Node scrypt; constant-time verification; dummy-hash comparison for unknown emails.
- JSON API: `POST /api/auth/login`, `GET /api/me`, public `GET /api/health`.
- CORS allow-list via `CORS_ALLOWED_ORIGINS`; preflight + credentials handled explicitly.
- Security headers: CSP, HSTS, `X-Frame-Options`, `nosniff`, referrer/permissions policies, COOP.
- Sign-in throttle: 8 failures / 15 minutes per IP + email.

## 5. Quality / Verification

- `tsc --noEmit` passes (strict mode).
- `next build` passes.
- `prisma db push` + `npm run db:seed` produce a runnable DB.
- Smoke test each route with the dev server (HTTP 200 + expected seeded content).
- README documents setup from scratch and from this repo.

## 6. Execution Order

1. Scaffold configs (`package.json`, `tsconfig`, Next/Tailwind/PostCSS, env, `.gitignore`).
2. Prisma schema, client singleton, seed.
3. Install deps → `prisma generate` → `db push` → `seed`.
4. Library helpers (format, constants, validation, action state, error mapping).
5. Server actions (properties → units → tenants → leases → payments).
6. UI primitives + shell.
7. Pages in order: dashboard, properties, tenants (+detail), leases, payments.
8. Typecheck, production build, runtime smoke tests, README polish.
9. Authentication, CORS, security headers, API routes, and auth-flow verification.
