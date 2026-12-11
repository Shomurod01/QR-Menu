# Architecture

## Overview

```
 Guest phone ──┐                         ┌── PostgreSQL (Prisma)
 Waiter phone ─┼── HTTPS (REST /api) ──► │ Fastify API ├── uploads/ (dish photos)
 Kitchen TV ───┤                         │             └── delay monitor (every 30 s)
 Admin desktop ┘◄── Socket.IO events ───┘
```

A single Node process serves the REST API, the Socket.IO hub and (in production) the built SPA. A small venue runs
it as one container next to PostgreSQL; nothing else is required.

## Packages

| Package           | Responsibility                                                                                          |
| ----------------- | ------------------------------------------------------------------------------------------------------- |
| `packages/shared` | Enums, Zod input schemas, DTO types, the order state machine, bill split, delay maths, Socket contract. |
| `apps/api`        | HTTP routes → services → Prisma. Routes only parse input and check roles; services hold the rules.      |
| `apps/web`        | Feature folders per app (`guest`, `waiter`, `kitchen`, `admin`) over shared UI and domain components.   |

### API layout (`apps/api/src`)

```
routes/     auth, public (guests), staff (waiter + kitchen), admin
services/   session, order, preorder, floor, analytics, settings, access, serializers
realtime/   hub.ts — the only place that emits Socket.IO events
jobs/       delay-monitor.ts — raises yellow/red alerts for orders past their target time
plugins/    auth.ts — JWT cookie, requireRole, actor
lib/        prisma, errors (AppError → JSON), validate (Zod), random tokens/codes
```

Errors are thrown as `AppError(code, status)` and returned as `{ "error": { "code", "message" } }`. The web app maps
codes to translated messages, so there is no user-facing English in the API.

## Data model

```
Settings (singleton)     restaurant name, currency, service %, anti-fraud mode, late threshold %, public URL
User                     ADMIN | WAITER | KITCHEN, bcrypt password, active flag
Shift                    waiter work periods (startedAt / endedAt)
Zone ─< Table            table number, seats, unique QR code, assigned waiter
Table ─< TableSession    one visit: guest token, status OPEN | BILL_REQUESTED | CLOSED, totals
TableSession ─< SessionGuest, Order, ServiceCall, Payment
Category ─< MenuItem     trilingual names/descriptions/ingredients (JSON), price, portion, prep time, available
Order ─< OrderItem       status timestamps, source GUEST | WAITER | PREORDER, alert level, scheduledFor
OrderItem ─< OrderItemGuest   who shares a dish (bill split)
PreOrder                 arrival time, party size, contact, lookup code, linked Order and Table
```

Invariants enforced in the database as well as in code:

- A table has at most one active visit (partial unique index `TableSession_one_active_per_table`); two phones that
  scan at the same moment join the same visit.
- Table QR codes and pre-order codes are unique; guest session tokens are 128-bit random.
- Order lines snapshot name and unit price.

## Order lifecycle

```
NEW ──► ACCEPTED ──► PREPARING ──► READY ──► DELIVERED ──► PAID (when the bill is closed)
  └────────┴────────────┴───────────┴───────────┴──► CANCELLED
```

Who may move an order is defined once in `packages/shared/src/order-flow.ts`:

| From → To                  | Allowed roles          |
| -------------------------- | ---------------------- |
| NEW → ACCEPTED             | waiter, kitchen, admin |
| ACCEPTED → PREPARING       | kitchen, admin         |
| ACCEPTED/PREPARING → READY | kitchen, admin         |
| READY → DELIVERED          | waiter, admin          |
| NEW/ACCEPTED → CANCELLED   | waiter, admin          |
| later → CANCELLED          | admin                  |

Orders entered by a waiter are accepted immediately. Guest orders are accepted automatically only in "waiter opens
table" mode, because the waiter has already vouched for the table.

## Timing and delays

Each category has a target time. For an order, the target is the longest target among its dishes. The clock starts when the
guest places the order (`createdAt`, or `scheduledFor` for pre-orders), because that is what the guest experiences. Delay level:

- **On time** — elapsed ≤ target
- **Waiting (yellow)** — elapsed ≤ target × late% (default 150%)
- **Late (red)** — above that

The delay monitor stores the highest level reached on the order and emits one alert per level. Reports split the
total time into stages — accept (waiter), cook (kitchen) and deliver (waiter) — so the owner can see where time is lost.

## Bill split

`splitBill` in `packages/shared/src/billing.ts`:

1. Each dish line is assigned to zero or more guests; a shared line is divided with `splitEvenly` (integer so'm, the
   remainder goes to the first guests so the parts always add up).
2. The service charge is allocated in proportion to each guest's subtotal using the largest-remainder method, so the
   guests' totals add up exactly to the table total.
3. Unassigned lines are shown separately until the waiter assigns them.

Closing a visit requires payments that cover the total (`UNDERPAID` otherwise); all orders become `PAID` and the guest
token stops working.

## Realtime contract

Events (`packages/shared/src/realtime.ts`) carry ids, not data. Clients invalidate the matching TanStack Query keys
and refetch, so the REST API stays the single source of truth.

| Event              | Rooms                                                     |
| ------------------ | --------------------------------------------------------- |
| `order:changed`    | `kitchen`, `admins`, `waiter:<id>`, `session:<id>`        |
| `session:changed`  | `admins`, `waiter:<id>`, `session:<id>`                   |
| `call:changed`     | `admins`, `waiter:<id>`, `session:<id>`                   |
| `floor:changed`    | `admins`, the table's waiter (all waiters on table edits) |
| `menu:changed`     | `menu` (all clients)                                      |
| `preorder:changed` | `admins`, `kitchen`, `waiters`                            |
| `alert`            | `admins`, the table's waiter (sound, vibration, toast)    |

Staff sockets authenticate with the same httpOnly cookie as the API; guest sockets with their session token.

## Frontend

- One Vite SPA; waiter, kitchen and admin routes are lazy-loaded so the guest menu stays small on mobile data.
- Design tokens in `src/styles/index.css` (Tailwind 4 `@theme`): warm paper background, ink text, saffron brand
  colour, and fixed semantic colours for on time / waiting / late used identically on every screen.
- i18n: typed dictionaries (`uz` is the source; `ru` and `en` must have every key or the build fails).
- Guest cart, language and session token persist in `localStorage`, so a reload or a locked phone loses nothing.
