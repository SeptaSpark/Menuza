# Implementation status

## 1. Audit of the starting point (commit `9daaf5f`)

A single React page of about 1,000 lines. It builds, but nothing leaves the browser.

| Area | What was there | Verdict |
|---|---|---|
| Roles | A "View as" dropdown switching between admin, owner and customer | No authentication at all. Removed. |
| Persistence | One JSON blob in `localStorage` | Not shared between devices. Replaced by PostgreSQL. |
| Menu editing | Add, edit, sold-out toggle | Useful flow, kept as a concept. No delete, no categories, no validation (negative prices accepted). |
| Tamil | Fields for both languages | Kept. The "Auto-Translate" button used a six-word dictionary and otherwise appended "(தமிழ்)" to the English name. Removed. |
| Customer menu | 3D page-turning book inside a drawn phone frame | The menu opens as this book: framed cover, page tabs, cream pages, slow 3D turn, dishes sliding in, and a last page with address, hours and review link. A plain list is one tap away. Phone frame and fake status bar removed. |
| WhatsApp | `wa.me` link with a basic message | Rebuilt: table, note, line prices, normalised number, price re-check. |
| QR | Real encoder, but always pointing at `https://menuza.in/m/marina-spice` | Encoder kept, destination now comes from the running site. |
| Analytics | "1,428 scans", "78% Android", "38% Tamil" typed into the JSX | Invented. Replaced by stored events. |
| HTML templates | Admin could upload HTML, sanitised and shown in an iframe with `allow-same-origin` | Unsafe extension point. Replaced by built-in themes and 50 templates that are part of the app: six layouts, each shop with its own colour, cover drawing and dish names. No HTML is uploaded, and DOMPurify is no longer needed. |
| Platform admin | Lists businesses and toggles a flag in local state | No backend behind it. Removed, then rebuilt at `/admin` on database rules. |
| Combos, Google review | Hardcoded combo with a discount; it showed one price and charged another | Removed, then rebuilt: the price shown is the price in the order. |
| Tests | None | Added. |
| Repository | `tsconfig.tsbuildinfo` tracked; `.env.*` ignore rule also hid `.env.example` | Fixed. |

## 2. Checklist

| Milestone | State |
|---|---|
| Audit and planning documents | Done |
| Architecture, routing, data layer | Done |
| Database schema, RLS, storage | Done, tested on the real migrations in a local PostgreSQL |
| Owner dashboard and onboarding | Done |
| Menu and category management | Done |
| Public menu | Done |
| QR and WhatsApp | Done |
| Analytics | Done |
| Combos, own colour, Google review link, administrator area, new dashboard look | Done and reviewed |
| Menu backup, second sign-in step for administrators, fault reports and health check | Done and reviewed; the corrections have automated tests but no second review. Real authenticator codes and alerts wait for the hosted project |
| 50 menu templates, given to each restaurant by the administrator | Done, with automated tests; not reviewed independently. The Tamil names need a native speaker |
| Menu from a photo or PDF of the printed card | Done, with automated tests; measured on drawn sample cards only, not on real photos. Not reviewed independently |
| 35 example dish photos to choose from | Done, with automated tests; all are CC0 or public domain, with sources in `src/gallery/photos.ts` |
| Separate restaurant and catering menus, and catering packages | Done, with automated tests; not reviewed independently. The Tamil texts need a native speaker |
| Catering menu with banana leaf, number of members and approximate quotation | Done, with automated tests; not reviewed independently. The Tamil texts need a native speaker |
| Softer, modern look across the whole app, with pictures for the sample dishes | Done, with automated tests; not reviewed independently. No drawings are left. 6 dishes have a restaurant-style illustration, 6 sample dishes have no picture yet, and the older photos are to be replaced in the same style. Whether the illustrations may be offered as a built-in library in a paid product is not confirmed |
| Public restaurant list at `/explore`, with a switch for owners | Done, with automated tests; not reviewed independently. The Tamil texts need a native speaker |
| Support tickets for owners, and the queue for the team | Done, with automated tests; not reviewed independently |
| Independent review and QA | Done; results in [TEST_PLAN.md](TEST_PLAN.md) |
| Hosted Supabase project and live site | Waiting for accounts; steps in [PILOT_LAUNCH.md](PILOT_LAUNCH.md) |
