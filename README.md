# Loft

Plan a Boston College dorm room in 3D. Pick your hall and room, choose a vibe and a budget, and get a furnished draft built from the room's real dimensions, checked against BC's residency rules, with a shopping list roommates can split.

## What's in it

- **Real rooms:** 10 halls (Cheverus, Fenwick, Fitzpatrick, Medeiros, Roncalli, Rubenstein, Walsh, Welch, Williams, Xavier), measured from BC's IR&P floor plans (1/16″ = 1′-0″). Floor plans are JSON files in `floorplans/`: see `floorplans/README.md` to add more.
- **Lifelike 3D** (three.js): a walk-in eye-level view, daylight through real window openings, generated wood, fabric, tile, carpet and cinderblock materials, ambient occlusion, and automatic quality settings for phones.
- **Phone-first flow:** Room → Style → Your stuff (things you already own come off the list) → Designs (swipe styles, before/after slider) → Shop.
- **Rules engine** from BC's *Conditions for Residency 2026–2027* (F.2–F.8): banned items are blocked or swapped for allowed ones.
- **Shopping list** with Target/Amazon links, a per-person budget and a roommate cost split.
- **Shared plans:** sign in by email, create a plan, send an invite link; everyone in the plan sees edits live.
- **Draft with Claude:** describe the residents and Claude picks items and colors from the catalog.

## Run it locally

```bash
npm install
cp .env.example .env.local   # fill in what you have
npm run dev
```

Open http://localhost:3000. With no environment variables set, `/plan/local` still works and saves to your browser.

## Turn on shared plans (Supabase)

1. Create a free project at supabase.com.
2. In the SQL editor, run `supabase/migrations/0001_shared_plans.sql`.
3. Authentication → URL Configuration: set the Site URL to your app's URL (and add `http://localhost:3000` for local dev).
4. Copy the project URL and anon key into `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

How sharing works: a plan is one row in `plans` whose `state` column holds the whole room plan. Row-level security lets only members read or edit it. "Invite roommates" creates a link (valid 14 days, 6 uses); opening it after signing in calls `accept_invite` and adds you as a member. Edits save after a short pause and reach everyone else through Supabase Realtime. If two people change things at the same moment, the last save wins.

## Turn on Claude drafting

Set `ANTHROPIC_API_KEY` on the server. The route at `src/app/api/draft/route.ts` uses `claude-opus-5-5` by default; set `ANTHROPIC_MODEL=claude-haiku-5-5` for a cheaper picker. The route has no per-user rate limit yet, so add one before sharing the app widely.

## Deploy

Push to GitHub, import the repo on vercel.com, and add the same environment variables in the Vercel project settings.

## Code map

| Path | What it does |
| --- | --- |
| `floorplans/` | Hall and room-type JSON files (the source of every room) |
| `scripts/build-floorplans.mjs` | Validates floor plans and builds `src/floorplans/registry.generated.json` |
| `src/lib/layout.ts` | Furniture layout templates and the auto-layout engine |
| `src/lib/textures.ts` | Generated PBR materials |
| `src/lib/data.ts` | Styles, catalog and BC rules; loads the floor plan registry |
| `src/lib/design.ts` | Turns a plan's state into a design: picks, budget, rule notes, shopping lines |
| `src/lib/scene.ts` | three.js room builder and the 2D floor plan |
| `src/lib/usePlan.ts` | Loads, saves and live-syncs a plan (browser-only or Supabase) |
| `src/components/Planner.tsx` | The planner UI |
| `src/app/api/draft/route.ts` | Claude drafting endpoint |
| `supabase/migrations/` | Database tables, security policies and invite function |
