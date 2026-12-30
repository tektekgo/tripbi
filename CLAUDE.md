# TripBi — Project Context for Claude

**This file holds durable context and rules. It is NOT a status log.** Current work state lives in `tasks/NEXT_PRIORITIES.md` — history lives in `git log`.

> **Precedence note (2026-07-09):** `PROJECT_STATE.md` was retired — it had been frozen since 2026-01-19 and contradicted reality. Its Locked Decisions table was preserved below. `.cursorrules` is now a thin pointer to this file. If any doc disagrees with `git log`, trust git.

## Read order (every session, before writing any code)

1. **This file** — rules, architecture, workflow.
2. **`tasks/NEXT_PRIORITIES.md`** — single source of truth for current status and "what's next". TripBi has had long idle stretches; never assume the status tables are live — verify against `git log --oneline -10`.

---

## What TripBi Is

TripBi is a group trip-planning platform: create trips, propose activities in 6 categories, vote (Yes/No/Pass) and comment, track bookings, auto-generate a timeline (with PDF export + shareable public link), and invite members by email or link. Optional expense tracking is delegated to its sibling app **SplitBi** via SplitBi's REST API.

- **Dev (live):** https://tripbi-dev.web.app
- **Prod:** `tripbi-prod` alias exists in `.firebaserc`, and `tripbi.app` is registered — but production is **not validated**: no `.env.production` values, hosting/domain not confirmed. Treat prod as not ready until `tasks/NEXT_PRIORITIES.md` says otherwise.
- **Delivery model:** web-only PWA today. No Capacitor is installed (native was a "later" locked decision; the current strategic lean across both apps is PWA-first — see NEXT_PRIORITIES).
- **MVP status:** all six MVP phases + SplitBi integration complete as of 2026-02-14. Dormant since (Dependabot only).

---

## Hard Rules

1. **Step zero after idle periods: confirm the app runs.** `.env.development` is gitignored and machine-local (backup copy: `C:\Users\sujit\OneDrive\2_Technology\Products\TripBi\temp-copy`). If `npm run dev` fails on Firebase config, restore the env file first.
2. **`npm run check` (tsc + eslint) must pass before every commit.** Never commit failing checks or tests.
3. **`npm run build` and `build:dev` auto-increment the build number** (`scripts/bump-build.js` side effect). For throwaway/verification builds use `npm run build:no-bump`.
4. **Deploy to dev before prod, always.** Use the npm scripts (they select build mode + Firebase project correctly); don't hand-roll `firebase deploy`.
5. **Don't re-debate Locked Decisions** (table below) without explicit user request.
6. **Don't apply SplitBi's brand here.** TripBi's design system is Pi-inspired warm cream + forest green — NOT SplitBi's navy + teal. The repos share patterns, not palettes.
7. **Repo docs beat Claude auto-memory.** Memory is machine-local; this repo may be touched from multiple machines.

---

## Locked Decisions (preserved from PROJECT_STATE.md — do not revisit unprompted)

| # | Decision | Choice |
|---|---|---|
| 1 | Frontend | React 19 + TypeScript + Vite |
| 2 | Backend | Firebase (Firestore, Auth, Functions, Storage) |
| 3 | Styling | Tailwind CSS |
| 4 | Mobile | Capacitor, Android first — **deferred; not installed yet** |
| 5 | Environments | Separate dev/prod Firebase projects |
| 6 | CI/CD | GitHub Actions |
| 7 | SplitBi auth | API key (MVP) |
| 8 | iOS builds | Local Mac builds |
| 9 | Versioning | `version.json` + auto-increment build number |
| 10 | Design system | Warm cream bg, forest green primary, Inter font, dark mode |

---

## Tech Stack

| Layer | Tech |
|---|---|
| Frontend | React 19 + TypeScript + Vite (code under `src/` — unlike SplitBi's root layout) |
| Styling | Tailwind via `tailwind.config.js` + component classes in `src/styles/index.css` |
| Backend | Firebase JS SDK **v10** (note: SplitBi is on v12 — don't copy version-specific patterns blindly) |
| Functions | `functions/` — `sendInviteEmail` via Resend (from `invite@mail.tripbi.app`) |
| Testing | Vitest (`src/**/*.test.ts(x)`) + Playwright (`playwright.config.ts`) |
| CI | `.github/workflows/`: ci, deploy-dev, deploy-prod, auto-merge (Dependabot) |

### Commands

```bash
npm run dev              # localhost:5173 (needs .env.development)
npm run check            # tsc -b && eslint . — run before every commit
npm run test:run         # Vitest once (test = watch mode)
npm run deploy           # build:dev + deploy hosting → tripbi-dev
npm run deploy:prod      # build + deploy → tripbi-prod (NOT validated yet)
npm run deploy:rules     # Firestore rules + indexes → dev
npm run deploy:functions # build + deploy Cloud Functions → dev
npm run build:no-bump    # build WITHOUT incrementing build number
npm run version:patch|minor|major|sync   # version.json management
```

Daily flow: local (`npm run dev`) → check → deploy to dev → verify on tripbi-dev.web.app → (once prod is validated) deploy:prod. Full detail: `docs/guides/DAILY_WORKFLOW.md`.

### Architecture

- **State-based routing** in `src/App.tsx` (no react-router) — same pattern as SplitBi: `Screen` union type, `activeScreen` state, modal-open booleans, `useMemo` derived state.
- Screen types: `'home' | 'dashboard' | 'trips' | 'trip-detail' | 'profile' | 'create' | 'invite' | 'shared-timeline'`.

```
src/
├── App.tsx            # App shell: state, routing, modals
├── types/index.ts     # Trip, Proposal, Booking, Invitation, … types
├── pages/             # Home, Trips, TripDetail (3 tabs), Profile, AcceptInvite, SharedTimeline
├── features/          # trips/, proposals/, voting/, bookings/, timeline/, splitbi/, auth/
├── components/ui/     # Modal, Avatar, EmptyState, CategoryIcon, TimeDisplay, TimezoneSelector
├── components/modals/ # CreateTrip, CreateProposal, ProposalDetail, InviteMember, Booking, TripSettings
├── hooks/useSplitBi.ts  # SplitBi API operations
├── lib/splitbi.ts       # SplitBi REST client (email-based identity)
└── utils/timezone.ts    # Timezone utilities
functions/src/index.ts   # sendInviteEmail (Resend), splitbi (calls SplitBi's API)
firestore.rules / firestore.indexes.json / storage.rules
```

### Data model (Firestore)

```
trips/{tripId}          name, destination, dates, members: string[] (UIDs), memberDetails,
                        status: planning|active|completed, splitbiGroupId?, timezoneSettings?
proposals/{proposalId}  tripId, category, status, title, details, votes[], comments[],
                        reactions?[] (private: interested/maybe/not_interested), scheduledDate?
bookings/{bookingId}    tripId, proposalId, userId, status: pending|confirmed, confirmationNumber?
invitations/{invId}     tripId, email?, token, status: pending|accepted|expired, expiresAt
sharedTimelines/{token} snapshot of decided proposals for public no-auth viewing
```

### Code style (absorbed from the old .cursorrules — these remain the rules)

- Strict TypeScript; interfaces over types for object shapes; enums for fixed value sets (ProposalStatus, VoteType)
- Functional components, named exports, custom hooks for Firebase interactions, tests co-located
- **Always unsubscribe Firestore listeners** in useEffect cleanup
- **Use Firebase `Timestamp`, not JS `Date`**, for stored dates
- Batch writes when updating multiple documents; subcollections for one-to-many
- Naming: components PascalCase (`TripCard.tsx`), hooks `useX.ts`, utils camelCase, constants SCREAMING_SNAKE_CASE
- Feature-based layout: `features/[feature]/{components,hooks,types,utils}`; shared UI in `components/ui`
- Mobile-first: Tailwind responsive prefixes, minimum 44×44px touch targets, safe-area-inset variables
- Security: never commit `.env` files; all API keys via env vars; third-party service keys live in Cloud Functions only (never client-side); validate user input before Firestore writes

### Design system (Pi-inspired — locked)

- Background `cream-200` #F5F0E8 · Cards `cream-300` #EDE5D8 · Primary `primary-500` #2D5A4A forest green · Primary text `primary-700` #1D4739
- Component classes: `btn-primary`, `btn-outline`, `card`, `input`, `input-rounded` (in `src/styles/index.css`)
- Details: `docs/architecture/DESIGN_SYSTEM.md`

---

## SplitBi Integration

TripBi calls SplitBi's REST API with an API key; **email addresses** are the cross-project identity (Firebase UIDs differ between projects). SplitBi creates placeholder users for unknown emails; they gain access when they sign in with that email.

Flow: "Enable Expense Tracking" → `POST /v1/groups` with member emails → store returned `groupId` in trip's `splitbiGroupId` → optional email invites → members add expenses in SplitBi → TripBi renders summary via `GET /v1/groups/:id/summary` + `/expenses`; new trip members sync via `POST /v1/groups/:id/members`.

The browser never calls SplitBi: it calls the `splitbi` Cloud Function (`functions/src/splitbi.ts`), which checks trip membership and reads the key from the `SPLITBI_API_KEY` secret. The SplitBi address per project is in that file. Never put a secret key in a `VITE_` variable.
Contract: `docs/integrations/SPLITBI_API_SPEC.md`. Server side lives in `../splitbi/functions/src/api/`.

---

## Definition of Done

- [ ] `npm run check` passes (TypeScript + ESLint)
- [ ] `npm run test:run` passes; new logic has tests
- [ ] Firestore rule/index changes deployed via `npm run deploy:rules` and reflected in `firestore.rules`/`firestore.indexes.json`
- [ ] Verified on https://tripbi-dev.web.app after `npm run deploy`
- [ ] `tasks/NEXT_PRIORITIES.md` updated if status or priorities changed
- [ ] Committed and pushed — nothing stranded locally

---

## What NOT to Do

- ❌ Never commit failing `npm run check` or tests
- ❌ Never run `npm run build`/`build:dev` casually — it bumps the build number; use `build:no-bump`
- ❌ Never deploy to prod before dev verification (and prod isn't validated yet at all)
- ❌ Never use SplitBi's navy/teal palette or copy its inline-Tailwind-in-index.html pattern — TripBi has a real `tailwind.config.js`
- ❌ Never use JS `Date` for Firestore-stored dates — `Timestamp`
- ❌ Never leave Firestore listeners without cleanup
- ❌ Never resurrect `PROJECT_STATE.md` — status lives in `tasks/NEXT_PRIORITIES.md`
- ❌ Never trust stale status tables after idle months — verify with `git log` first

---

## Related Docs

- `tasks/NEXT_PRIORITIES.md` — **living tracker: current status, priorities, resume prompt**
- `docs/FEATURES.md` — implemented features reference
- `docs/guides/DAILY_WORKFLOW.md` — env vars + build modes in detail
- `docs/integrations/SPLITBI_API_SPEC.md` — SplitBi API contract
- `docs/architecture/DESIGN_SYSTEM.md` — design system details
- `docs/product/TripBi_Product_Spec-v01-12182025.md` — original product spec

*Durable-context file last reviewed: 2026-07-09. If this file and reality disagree, trust `git log` + `tasks/NEXT_PRIORITIES.md`, then fix this file.*
