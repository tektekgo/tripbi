# Next Priorities — TripBi

**READ THIS FIRST when resuming a session.** Single source of truth for "what's the order of work right now?" Update this file whenever a priority completes or a new item surfaces. Durable rules live in `CLAUDE.md`.

*Last updated: 2026-07-09 (created during doc overhaul; replaces the retired PROJECT_STATE.md)*

---

## Status snapshot (as of 2026-07-09)

- **MVP complete** since 2026-02-14: trips, proposals (6 categories), voting/comments, bookings, timeline (+ PDF export & public share link), invites (email + link), personal reactions, trip status, day filter, timezones, trip settings, profile page, SplitBi expense integration.
- **Dormant since 2026-02-14** — only Dependabot merges (last 2026-03-30). Several **major-version Dependabot PRs are parked on branches**: firebase 12, tailwindcss 4, typescript 6, vite 8, eslint 10 — do NOT auto-merge these; each needs a deliberate migration pass.
- **Dev environment live** at https://tripbi-dev.web.app (Firebase `tripbi-dev`).
- **Prod NOT validated**: `tripbi-prod` alias exists in `.firebaserc`, `tripbi.app` domain registered, but no `.env.production` values and hosting/domain unconfirmed.
- **`.env.development` restored to this machine 2026-07-09** (from `C:\Users\sujit\OneDrive\2_Technology\Products\TripBi\temp-copy`). Gitignored — keep the OneDrive backup current if values change.
- **Branch model:** single `main` branch (no dev branch, unlike SplitBi).

---

## Strategic context (from SplitBi's 2026-07-09 reset — applies to both apps)

1. Re-evaluate each app end-to-end, error-free.
2. Make the TripBi ↔ SplitBi connectivity solid.
3. Evaluate PWA-only distribution (market/sell without app stores). TripBi is already web-only, so this mostly decides whether Capacitor ever gets installed here.

---

## Priority sequence

### Priority 1 — Revive the dev environment (step zero)

- [ ] `npm install` (root and `functions/`), then `npm run dev` — confirm the app boots against tripbi-dev with the restored `.env.development`
- [ ] `npm run check` and `npm run test:run` — confirm green baseline before touching anything
- [ ] Smoke-test on https://tripbi-dev.web.app: sign in, open a trip, open each tab

### Priority 2 — Dependency triage

- [ ] Merge/refresh parked **minor/patch** Dependabot PRs
- [ ] Deliberate migration passes for the majors, one at a time, `npm run check` + tests between each: firebase 10→12 (aligns with SplitBi), vite, typescript, tailwind 4 (config format changes!), eslint 10
- [ ] Re-run `npm audit` and record the count here

### Priority 3 — Solidify SplitBi integration (mirrors SplitBi Priority 2)

- [ ] End-to-end: enable expense tracking on a test trip → group created in SplitBi → members synced → expenses appear in TripBi summary
- [ ] Placeholder-user → real-user handoff (same email signs in to SplitBi, gains access)
- [ ] Verify `VITE_SPLITBI_API_URL`/`VITE_SPLITBI_API_KEY` values and SplitBi-side secrets are current
- [ ] Define + implement graceful behavior when the SplitBi API is unreachable

### Priority 4 — Production readiness (pending PWA go-to-market decision in SplitBi P3)

- [ ] ⚠️ **`deploy-prod.yml` triggers on every push to `main`** while prod is unvalidated (it has fired on every Dependabot merge for months — check what it actually does/whether it fails). Gate it (workflow_dispatch-only or release tags) or validate prod, whichever comes first.
- [ ] Confirm `tripbi-prod` Firebase project state (Auth/Firestore/Hosting enabled?)
- [ ] Populate `.env.production`; validate `npm run deploy:prod`
- [ ] Configure `tripbi.app` custom domain

### Backlog (future features, from the MVP plan)

Push notifications · leave trip (non-admin) · member role management · trip cover image upload · edit profile (display name, photo)

---

## Session-resume prompt (copy-paste when you come back)

> Resume TripBi. Read `CLAUDE.md`, then `tasks/NEXT_PRIORITIES.md`. Start Priority 1: install deps, boot `npm run dev` with the restored env, and give me a green/red baseline report (`check`, tests, dev-site smoke test) before proposing any changes.
