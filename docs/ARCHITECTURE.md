# DP Fitness — Project Foundation

Stack: **TanStack Start v1 (React 19) + Vite 7 + Tailwind v4 + Lovable Cloud (Supabase + Stripe)**.
Single deployable full-stack app (no separate API server needed — server logic lives in
`createServerFn` functions and `src/routes/api/*` endpoints inside the same repo).

## 1. Directory Layout

```text
dp-fitness/
├── public/                     # Static assets (favicon, robots.txt, images)
├── src/
│   ├── routes/                 # File-based routing = pages + API endpoints
│   │   ├── __root.tsx          # App shell (html, head metadata, <Outlet/>)
│   │   ├── index.tsx           # Landing
│   │   ├── auth.tsx            # Login / Signup
│   │   ├── onboarding.tsx      # Assessment questionnaire wizard
│   │   ├── summary.tsx         # Program summary / what to expect
│   │   ├── waiver.tsx          # Health waiver + signature canvas
│   │   ├── subscribe.tsx       # Payment / 7-day trial
│   │   ├── dashboard.tsx       # Today tab
│   │   ├── workouts.tsx        # Train tab
│   │   ├── nutrition.tsx       # Eat tab
│   │   ├── messages.tsx        # Coach / Chat tab
│   │   ├── coach.tsx           # Coach admin panel
│   │   ├── checkins.tsx        # Weekly check-ins
│   │   ├── demo.tsx            # Guest demo flow
│   │   └── api/
│   │       └── public/         # Public HTTP endpoints (webhooks, cron)
│   │           └── stripe-webhook.ts
│   ├── components/
│   │   ├── ui/                 # shadcn primitives (button, card, dialog…)
│   │   └── dp/                 # DP domain components
│   │       ├── app-shell.tsx       # Auth/onboarding guards + tab navigation
│   │       ├── assessment-wizard.tsx
│   │       ├── signature-pad.tsx
│   │       ├── waiver-modal.tsx
│   │       ├── motivation.tsx      # Static daily focus card (single location)
│   │       ├── weight-chart.tsx
│   │       └── error-boundary.tsx
│   ├── lib/                    # Services, models, utilities (client-safe)
│   │   ├── dp-types.ts         # Domain models / TS types ("models" layer)
│   │   ├── dp-store.tsx        # Client state + session persistence
│   │   ├── dp-assessments.ts   # Assessment data service (fetch/upsert)
│   │   ├── dp-workouts.ts      # Workout generation engine
│   │   ├── dp-validation.ts    # Zod schemas / input sanitization
│   │   ├── dp-demo.ts          # Demo/guest helpers
│   │   ├── motivation.ts       # Motivation content utilities
│   │   └── *.functions.ts      # createServerFn RPC ("controllers" layer)
│   ├── integrations/
│   │   └── supabase/           # Auto-generated clients — DO NOT EDIT
│   ├── hooks/                  # Shared React hooks
│   ├── styles.css              # Tailwind v4 theme tokens (dark gray palette)
│   ├── router.tsx              # Router factory
│   ├── start.ts                # Server middleware (auth attach, CSRF, errors)
│   └── server.ts               # SSR entry wrapper
├── supabase/
│   ├── config.toml             # Auto-generated — do not edit
│   └── migrations/             # SQL migrations (tables, RLS, GRANTs)
├── docs/
│   └── ARCHITECTURE.md         # This file
├── .env.example                # Environment variable template
├── .gitignore
├── vite.config.ts
├── tsconfig.json
└── package.json
```

**Layer rules**

| Layer                  | Where                                 | Notes                                         |
| ---------------------- | ------------------------------------- | --------------------------------------------- |
| Components             | `src/components/`                     | Presentational only; no direct DB calls       |
| Routing / pages        | `src/routes/`                         | One file per route; guards in `app-shell.tsx` |
| Services / controllers | `src/lib/*.functions.ts`              | `createServerFn` RPC; validate input with Zod |
| Models                 | `src/lib/dp-types.ts` + DB migrations | TS types mirror table schemas                 |
| Utilities              | `src/lib/`, `src/hooks/`              | Pure, unit-testable functions                 |

## 2. Environments

| Env        | URL                             | Notes                                       |
| ---------- | ------------------------------- | ------------------------------------------- |
| local      | `http://localhost:8080`         | Vite dev server; `.env` from `.env.example` |
| staging    | `project--<id>-dev.lovable.app` | Latest preview build; staging secrets       |
| production | `project--<id>.lovable.app`     | Published deployment; prod secrets          |

Secrets (JWT_SECRET, MONETIZATION_API_KEY, DB credentials) live in
**Project Settings → Secrets**, never in git. Only `.env.example` is committed.

## 3. Git Workflow

**Branches**

- `main` — production. Protected; releases only via PR from `staging`.
- `staging` — integration branch. All feature work merges here first; auto-deploys to the staging URL.
- `feature/<short-name>` — one branch per task, cut from `staging`
  (e.g. `feature/waiver-canvas`, `feature/7-day-trial`).
- `hotfix/<short-name>` — urgent production fixes, cut from `main`, merged back into both `main` and `staging`.

**Flow**

```text
feature/x ──PR──▶ staging ──(QA on staging URL)──PR──▶ main ──▶ publish
```

1. `git checkout -b feature/my-change staging`
2. Small commits, imperative messages (`add signature canvas fallback`).
3. Open PR → `staging`: requires green build/typecheck + one review.
4. QA on the staging URL, then PR `staging` → `main` to release.
5. Tag releases: `v0.1.0`, `v0.2.0`…

**PR checklist**

- [ ] Typecheck/build clean
- [ ] New tables include RLS policies **and** GRANTs
- [ ] No secrets in code; new vars added to `.env.example`
- [ ] Funnel guards intact (onboarding → waiver → subscribe → dashboard)
- [ ] Dark-gray/white design tokens respected (no gold/neon, no pure black)
