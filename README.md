# Red Star Liigassa — Anthoor Football League

Next.js 15 (App Router) · MongoDB/Mongoose · Cloudinary · Tailwind 4 · framer-motion · Pusher.

## What's in here

| Area | Public | Admin (`/admin`) |
|---|---|---|
| Registration | `/register` multi-step form, in-browser photo cut-out, live card preview; `/me` to track status | `/admin/players` approve / reject / base price / tier / CSV / bulk card ZIP; Card Studio per player |
| Auction | `/auction` watch-only live view (anyone with the link), `/auction/tv` big screen | `/admin/auction` console: queue, start/pause, next, sell/unsold/skip, undo, re-auction, purses, rules |
| Bidding | `/owner/auction` team owners only | `/admin/users` create owner accounts; `/admin/teams` purses, squad and position limits |
| League | `/fixtures`, `/standings`, `/stats`, `/matches/[id]` live match centre, `/teams/[slug]` squads + PDF | `/admin/fixtures` round-robin generator, live match control (events, MOTM, clean sheets, report) |
| Content | `/news`, `/gallery`, sponsors on home | `/admin/news`, `/admin/gallery`, `/admin/sponsors` |
| Other | `/players/[id]` profile with share image, PWA + push alerts, sitemap/robots | `/admin/audit` audit log |

## Setup

Requires Node.js 24+ (developed on 26.13.1, see `.nvmrc`).

1. `cp .env.example .env.local` and fill in MongoDB (must be a replica set, e.g. Atlas), Cloudinary, `AUTH_SECRET`, and `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
2. `npm install`
3. `npm run dev` → http://localhost:3000, sign in at `/login` with the admin email/password.

**Database setup is automatic.** On the first database connection the app (`src/lib/bootstrap.ts`) creates all collections and indexes, the current season, the first admin (only if no admin exists yet), the seven default teams (once — deleted teams are not re-added), and migrates old registrations (Keeper → Goalkeeper, status `pending`, registration numbers). It's idempotent and runs once per server process.

- `npm run seed` runs the same setup by hand with a log of what it did.
- Forgot the admin password? Put the new one in `ADMIN_PASSWORD` and run `npm run seed -- --reset-admin`.
- Changing `ADMIN_PASSWORD` later does **not** change an existing admin's password on its own.
- More admins and team-owner accounts are created in `/admin/users`. Disabling an account signs it out immediately, and the last active admin can't be disabled.

Optional services (each degrades gracefully when unset):
- **Pusher** — instant auction/match updates. Without it, pages poll every 2.5 s. Enable *subscription count* on the Pusher app to show "N watching".
- **Resend** — approval/rejection emails.
- **VAPID keys** (`npx web-push generate-vapid-keys`) — push notifications for auction start, kick-offs and approvals.
- **Gemini API key** (`GEMINI_API_KEY`) — AI card photos in Card Studio: same face, standing pose, plain league kit in the position colour (or team kit after a sale). Admin-triggered, reviewed before use, capped per player (`AI_PHOTO_MAX_PER_PLAYER`, default 5); the original photo can always be restored. Each generation is a paid API call.
- **Cloudinary AI Background Removal add-on** — only used as a fallback when a phone can't run the in-browser cut-out.

## Running the auction

1. Approve players and set base prices (`/admin/players`), set purses/limits (`/admin/teams`), create one owner account per team (`/admin/users`).
2. `/admin/auction` → **Build** the queue (random / tier / position) → **Start auction** → **Next player**.
3. Owners bid from `/owner/auction`. Late bids extend the clock (anti-snipe). With *auto-close* on, the console sells to the leader (or marks unsold) when the timer hits 0.
4. Unsold players → **Re-auction** (optionally cut base prices). **Undo last sale** refunds the purse and puts the player back on top of the queue.
5. Share `/auction` with everyone; put `/auction/tv` on the projector.

## Tests

`npm test` — auction rules, league tables/fixtures, photo alignment, validation, and an engine integration suite on an in-memory MongoDB replica set (includes a simultaneous-bids concurrency test).
