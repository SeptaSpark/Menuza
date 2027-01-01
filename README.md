# SeptaMenu

Digital QR menus for small restaurants in Chennai, in English and Tamil, with order requests on WhatsApp.

**Owners** set up a restaurant, manage dishes, prices and combos, use their own colour, print QR stickers for the restaurant and each table, offer catering, and see what customers look at.
**Customers** scan, browse in their language, and send an order request to the restaurant's WhatsApp. For a function they enter the number of members, choose dishes onto a banana leaf and get an approximate quotation. No app and no account.
**Anyone** can look through the restaurants on the home page and at `/explore` whose owners chose to be listed.
**The SeptaMenu team** sees every restaurant at `/admin`, can pause a menu, and answers the owners' support tickets.

## Run it

Needs Node.js 20.19 or newer.

```bash
npm install
npm run dev
```

Without configuration this starts the **demo**: two sample restaurants and a caterer, kept in your browser only and labelled on every page. Open the printed address and choose **Sign in > Open the demo dashboard** or **See the SeptaMenu team’s view**, or go straight to `/m/marina-spice?table=T01` or the caterer at `/m/kaveri-catering`.

To use a real database, follow [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md).

## Demo or real

| `VITE_DEMO_MODE` | Supabase settings | `npm run dev` | Production build |
|---|---|---|---|
| `true` | any | Demo | Demo |
| empty | set | Real | Real |
| empty | missing | Demo | Explains what is missing |
| `false` | missing | Explains what is missing | Explains what is missing |

Demo and real data never share storage. Demo code is not downloaded by a site that uses Supabase.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run typecheck` | Strict TypeScript check |
| `npm test` | Unit, page, database security and service tests |
| `npm run test:e2e` | Full journeys in a real browser, against production builds |
| `npm run build` | Type check and production build into `apps/menuza-lite/dist` |

The database tests run real PostgreSQL inside Node, so Docker is not needed. The browser tests use installed Google Chrome.

## Documentation

| | |
|---|---|
| [Product requirements](docs/PRODUCT_REQUIREMENTS.md) | What version 1 does and does not do |
| [Architecture](docs/ARCHITECTURE.md) | Structure, decisions, database plan |
| [Supabase setup](docs/SUPABASE_SETUP.md) | Project, migrations, authentication, storage, variables |
| [Deployment](docs/DEPLOYMENT.md) | Netlify, Cloudflare Pages, Vercel |
| [Pilot launch](docs/PILOT_LAUNCH.md) | Accounts, going live, first 3 to 5 restaurants |
| [Pilot terms](docs/PILOT_TERMS.md) | Draft agreement for a lawyer to check |
| [Security](docs/SECURITY.md) | Access rules and what is tested |
| [Limitations and roadmap](docs/ROADMAP.md) | What to expect, what comes next |
| [Implementation status](docs/IMPLEMENTATION_STATUS.md) | Audit, progress, test results |
