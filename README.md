# QR Menu — restaurant QR ordering system

Guests scan the QR code on their table, browse the menu in Uzbek, Russian or English, and order from their phone.
Waiters confirm orders on a phone app, the kitchen cooks from a live screen, and the owner watches the whole floor,
service speed and revenue in real time.

Built from the plan in _Restoran QR buyurtma tizimi_ (all 12 sections). Decisions on the plan's open questions are listed
under [Product decisions](#product-decisions).

| Who           | Where                | What they get                                                                                                                                                                        |
| ------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Guest         | `/t/<table-code>`    | Photo menu with categories, search, filters, ingredients, portion and prep time, sold-out marks; cart with notes; live order tracking; call waiter / ask for the bill; pre-order.    |
| Waiter        | `/ofitsiant` (phone) | Shift start/stop, own tables coloured by state, sound + vibration alerts, accept/edit/cancel orders, enter orders for guests, mark delivered, split the bill per guest, receipts.    |
| Kitchen       | `/oshxona` (TV/tab)  | Dark three-column board: queue → cooking → ready, with timers against each category's target time, scheduled pre-orders.                                                             |
| Owner / admin | `/admin` (desktop)   | Live floor map (free / on time / waiting / late), alerts, service speed by stage and waiter, reports, menu & stop-list, tables & printable QR codes, staff, order history, settings. |

## Design

- **Guest menu** uses a dark "night" theme: glass header and floating navigation, a gradient hero, a "most popular"
  carousel, a two-column dish grid and bottom sheets. Every colour is a CSS variable, so `.theme-night` re-skins the
  same components.
- **Staff screens** are light and dense: gradient summary cards, colour-coded table tiles with a status bar, and a
  kitchen board with a timer bar on every ticket.
- Type: Bricolage Grotesque (headings) and Plus Jakarta Sans (UI). Brand: ember orange with a coral gradient.
- Dishes without a photo show a 3D illustration (Microsoft Fluent Emoji 3D, MIT, bundled in `apps/web/public/art`).
  Admins pick one per dish, or upload a real photo, which always wins.

## Quick start

Requirements: Node 22+, pnpm 10 (`corepack enable`), PostgreSQL 16 (or Docker).

```bash
pnpm install
cp apps/api/.env.example apps/api/.env       # then set JWT_SECRET (openssl rand -hex 32)
docker run -d --name qr-pg -p 5432:5432 -e POSTGRES_USER=qr -e POSTGRES_PASSWORD=qr -e POSTGRES_DB=qrmenu postgres:16
pnpm db:migrate                               # create tables
pnpm db:seed                                  # demo restaurant, menu, 14 days of history, live tables
pnpm dev                                      # API on :4000, web on :5173
```

Open http://localhost:5173. Staff sign in at http://localhost:5173/xodimlar (Russian: /sotrudniki or /сотрудники; guests never see a link to it). The seed prints a QR link for every table (e.g. `http://localhost:5173/t/AB12CD34EF`).

Staff tap their name and type a 4-digit PIN. Demo PINs:

| Role    | Name              | PIN                    |
| ------- | ----------------- | ---------------------- |
| Admin   | Admin             | `1111`                 |
| Waiters | Ali, Vali, Sardor | `2222`, `3333`, `4444` |
| Kitchen | Oshpaz            | `5555`                 |

Change these before going live (Admin → Staff). Five wrong PINs in a row lock the account for 15 minutes (longer each time); setting a new PIN unlocks it.

### Run everything with Docker

```bash
JWT_SECRET=$(openssl rand -hex 32) docker compose up -d --build
docker compose exec app pnpm db:seed          # optional demo data
```

The app (web + API + realtime) is on http://localhost:4000. Put it behind HTTPS in production: staff cookies are
`Secure` when `NODE_ENV=production`, and guests' phones need a public URL. Set that URL in Admin → Settings → Site
address so printed QR codes point to it.

## Scripts

| Command          | What it does                                                    |
| ---------------- | --------------------------------------------------------------- |
| `pnpm dev`       | Shared package watcher + API (tsx watch) + Vite dev server      |
| `pnpm build`     | Builds shared, API (`apps/api/dist`) and web (`apps/web/dist`)  |
| `pnpm start`     | Runs the built API; set `WEB_DIST=../web/dist` to serve the SPA |
| `pnpm test`      | Unit tests (billing, status flow, timing) + API integration     |
| `pnpm lint`      | ESLint (typescript-eslint, react-hooks)                         |
| `pnpm typecheck` | `tsc` across all packages                                       |
| `pnpm db:reset`  | Drop, migrate and reseed the database                           |

API integration tests run the real app against PostgreSQL and expect a seeded database (`pnpm db:reset`).

## Architecture

```
apps/
  api/        Fastify 5 + Prisma 6 (PostgreSQL) + Socket.IO — REST API, realtime hub, delay monitor
  web/        React 19 + Vite 7 + Tailwind 4 — one SPA with four apps: guest, waiter, kitchen, admin
packages/
  shared/     Zod schemas, DTO types, order state machine, bill split and delay maths (used by both sides)
```

- **One source of truth for rules.** Status transitions, who may make them, bill splitting and delay levels live in
  `packages/shared`, are unit-tested there, and are used by the API to enforce and by the UI to display.
- **Realtime as invalidation.** The server emits small "something changed" events to rooms (`kitchen`, `admins`,
  `waiter:<id>`, `session:<id>`, `menu`). Clients refetch through TanStack Query, so a missed event never leaves a
  screen wrong and every screen also works after a reconnect.
- **Snapshots on orders.** Order lines copy the dish name and price at order time, so menu edits never change history
  or bills.
- **Timing is stored, not inferred.** Each order keeps `createdAt / acceptedAt / preparingAt / readyAt / deliveredAt`,
  which drives the kitchen timers, the floor colours, the "kitchen vs waiter" delay attribution and the reports.
- **Security.** Staff sign in with an httpOnly JWT cookie, role checks on every route, waiters can only touch their own
  tables, guests carry an unguessable per-visit session token (dead once the bill is closed), rate limits on public
  endpoints, Helmet headers, Zod validation of every input, and a database constraint that a table has at most one
  open visit.

More detail, including the data model and the realtime contract: [docs/architecture.md](docs/architecture.md).

## Product decisions

Choices made where the plan left questions open (section 12). All are easy to change.

| Question                    | Decision                                                                                                                                                                                |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fake orders from a QR photo | Both protections from the plan, switchable in Settings: **Waiter confirms** (default — guest orders wait for the table's waiter) or **Waiter opens table** (QR only works once opened). |
| Payment                     | Waiter closes the bill and records cash / card / online per guest. Online card payment (Payme, Click) is not built in; the payment model is ready for it.                               |
| Kitchen screen              | Included (`/oshxona`). Without it the waiter app still works end to end.                                                                                                                |
| Pre-orders                  | From home with arrival time and party size; linked automatically when the table opens within ±3 hours, or by entering the pre-order code.                                               |
| Bill split                  | Done by the waiter, per dish; a dish assigned to several guests is shared equally, service charge is split in proportion to each guest's share.                                         |
| Languages                   | Uzbek (default), Russian, English for the UI and the menu.                                                                                                                              |
| Notifications               | In-app sound and vibration plus browser notifications while the app is open. Background web push is a later step.                                                                       |
| Restaurants                 | One restaurant per installation (multi-branch would add a `restaurantId` to every table).                                                                                               |
| Time zone                   | Reports use the server's time zone; run it with `TZ=Asia/Tashkent` (set in Docker Compose and CI).                                                                                      |
| Delay thresholds            | Each category has a target time. Up to the target is on time, up to 150% (configurable) is yellow, above is red and raises an alert.                                                    |

## Configuration (`apps/api/.env`)

| Variable       | Default                 | Purpose                                         |
| -------------- | ----------------------- | ----------------------------------------------- |
| `DATABASE_URL` | —                       | PostgreSQL connection string                    |
| `JWT_SECRET`   | —                       | At least 32 characters; signs staff sessions    |
| `PORT`, `HOST` | `4000`, `0.0.0.0`       | Listen address                                  |
| `WEB_ORIGIN`   | `http://localhost:5173` | Allowed browser origin(s), comma separated      |
| `WEB_DIST`     | empty                   | When set, the API also serves the built web app |
| `UPLOAD_DIR`   | `uploads`               | Where dish photos are stored                    |

## License

Private project. All rights reserved.
