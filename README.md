# Porchlight

**When severe weather hits, make sure every vulnerable neighbor gets a check-in.**

Porchlight is a free web app for churches, block clubs and mutual-aid groups. A coordinator keeps a private list of the
neighbors who would struggle in a storm: the widow on home oxygen, the couple with a walker, the family in a mobile home.
Porchlight watches live **National Weather Service** alerts for the circle's location. When a warning hits, one tap starts
a **check-in round**: every neighbor appears on a shared roster, **sorted by who is most at risk for that specific hazard**
(mobile homes first in a tornado, power-dependent people first in heat, ice or an outage), with the reason shown. Volunteers
mark each person *Safe*, *Needs help* or *No answer*, and everyone sees progress live: % reached, who needs help, and
minutes to reach everyone. The roster prints for when the power and cell service go down.

Built for the AWS **Amplify Your Ideas** competition, category **#social-good** (climate resilience).

- **Live app:** https://preview-ta62--porchlight.amplify.app
- **Try it with no account:** open the live app and choose **Try the demo** (or add `?demo=1`). Demo data is fictional and stays in your browser.

## How it uses AWS

| Piece | What it does |
|---|---|
| **AWS Amplify Gen 3 hosting** (`amplify.jsonc`, `aws amplifygen3 deploy`) | Builds and serves the Vite + React single-page app (SPA fallback, managed firewall, HTTPS). |
| **Amplify Gen 3 backend: managed PostgreSQL + Data API** | Circles, members, neighbors, rounds and check-ins as SQL migrations in [`migrations/`](migrations). |
| **Amplify Gen 3 auth** (email + password) | Volunteers sign in; the browser client sends their JWT so row level security applies to every query. |
| **Row level security** | A neighbor's name, address and medical needs are visible only to members of that circle. Only the circle creator can be coordinator; volunteers join with an invite link whose secret code is checked inside Postgres. Check-ins are only accepted on open rounds. |
| **api.weather.gov** | Free, keyless NWS alerts for the circle's latitude/longitude, refreshed every 5 minutes. |

Built with the **AWS Agent Toolkit** `aws-amplify` skill (`aws agent-toolkit add-skill --skill-name aws-amplify`), which guided the Gen 3 config, the
migration and RLS patterns, and the browser client setup.

## Run it locally

Requires Node 22.12+.

```bash
npm ci
npm run dev        # no backend configured -> runs in demo mode at http://localhost:5173
npm test           # unit + UI tests (priority ranking, alerts, invite parsing, demo walkthrough)
npm run test:db    # applies migrations/ to an in-process Postgres (PGlite) and tests every RLS rule as 3 users
```

With the full Amplify local stack (needs Docker or Finch and the AWS CLI v2):

```bash
aws amplifygen3 local run      # starts Postgres + auth + the Vite dev server with AMPLIFY_BACKEND_URL set
```

## Deploy

```bash
aws login                         # or any AWS credentials with Amplify permissions
aws amplifygen3 create --name porchlight   # skip if amplify.jsonc already maps to an app
npm run build && aws amplifygen3 deploy    # deploys to the preview environment and prints the Visit: URL
```

The first CLI deploy creates the backend and applies `migrations/`. Vite inlines `AMPLIFY_BACKEND_URL` and the
publishable key at build time (see `vite.config.ts`); only the publishable key ever reaches the browser.

## Project layout

```
amplify.jsonc            Amplify Gen 3 app + backend config
migrations/              Postgres schema, grants, RLS policies
src/lib/priority.ts      Hazard-aware ranking, NWS event -> hazard mapping, round statistics
src/lib/nws.ts           National Weather Service alerts client
src/lib/backendStore.ts  Amplify Gen 3 backend client (Data API + auth)
src/lib/demoStore.ts     Same interface in localStorage for the no-account demo
src/components/          AuthScreen, CirclePicker, CircleHome, NeighborForm, RoundView
tests/                   Vitest unit/UI tests and PGlite RLS tests
```

## Privacy and safety

Porchlight stores only what a circle chooses to enter, protected by row level security. Ask a neighbor's permission
before adding them. Porchlight is a coordination tool, not an emergency service: if someone is in danger, call 911.

## License

MIT © 2026 Wood Between Studio
