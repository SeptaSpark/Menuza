# Technical architecture

```
Browser ── React app (static files)
              │  MenuzaApi interface (src/services/api.ts)
              ├── live: supabase-js ──> Supabase: Auth, PostgREST + RLS, Storage
              └── demo: sample data in this browser only
```

There is no custom server. PostgreSQL enforces every permission, so a modified browser gains nothing.

## Decisions

| Decision | Reason |
|---|---|
| Pages talk to one typed `MenuzaApi`, chosen once at start-up | Demo and live share the same screens. The demo is loaded as a separate chunk only when enabled. |
| Anonymous visitors have **no table access**. They call functions such as `get_public_menu`, `get_public_directory` and `track_event` | Row policies cannot hide columns. A function returns exactly the public fields, in one request, and never the owner's id. |
| Owner access uses RLS on every table, keyed on `businesses.owner_id = auth.uid()` | The browser may send any business id; the database checks it. |
| Composite foreign keys `(category_id, business_id)` | A dish cannot point at another restaurant's category even if RLS had a gap. |
| One restaurant per account, by unique constraint | Several branches are out of scope. |
| Analytics are aggregated by `get_analytics` in SQL | Correct beyond the API's row limit, and days are cut in Indian time. |
| Administrators are a separate table that the app cannot read or write | A column on the profile could be set by mistake through the owner's own update rights. |
| Administrators work through a few functions, not wider row policies | They get lists and single actions, such as pausing a menu or answering a ticket, never write access to a restaurant's data. |
| A combo stores an array of dish ids, checked when the menu is read | A deleted dish hides the combo and tells the owner, where a foreign key would block the deletion or change the combo silently. |
| The price per person is a column on the dish, empty when it is not offered for catering | A dish on both menus is kept up to date once, under the access rules that dishes already have. |
| A dish made only for functions is marked as not on the restaurant menu | The two menus stay separate without a second table. The database refuses a dish that would be on neither. |
| A shared leaf is written behind the `#` of the link, not stored | Nothing about a family's function reaches the server, and there is nothing to clean up or protect. |
| Themes are a fixed list of names mapped to CSS variables | Owners get choice without any HTML or CSS injection. A restaurant's own colour is stored as `#rrggbb` only, and its shades are calculated. |
| A printed menu card is read in the browser, by Tesseract files served from the site itself | Free, reads English and Tamil, and the picture never leaves the owner's device. It costs a first download of about 8 MB, only on the scan page. |
| Every doubtful name or price from a scan is marked, and dishes are added only after the owner settles the marks | A wrong price costs the restaurant money. Prices are read twice, the second time as digits only, and a difference is a mark. |
| The restaurant list at `/explore` is one function that returns every listed restaurant, and the page searches in it | Simple and quick for a pilot. With several hundred restaurants it needs pages and a search in the database. |
| Being listed is a column on the restaurant, on by default, checked in the same function | The owner's switch works whatever the page does. Changing the default to off is one `alter table` line, given in the migration. |
| A support ticket holds one message, a status and one reply | Enough for a pilot, and easy to follow. A conversation would need a second table. |
| Images are resized to WebP in the browser before upload | Small files on mobile data; re-encoding also drops location metadata. |

## Database migration plan

Files in `supabase/migrations`, applied in name order:

1. `..._schema.sql`: tables, checks, indexes, timestamps, profile trigger.
2. `..._security.sql`: grants and row level security.
3. `..._functions.sql`: public menu, event intake, analytics, category deletion, reordering, administrator functions.
4. `..._storage.sql`: image bucket and its policies.

Later files add one feature each. `20261231090000_directory_and_support.sql` adds the restaurant list, the owner's switch for it, and support tickets.

## Source layout

```
apps/menuza-lite/src
  auth/          session provider, route guard
  components/    shared UI
  hooks/  utils/  validation/
  layouts/       owner workspace, administrator area, sign-in pages
  pages/         one file per route
  publicMenu/    customer menu, cart, book view
  menuScan/      reading a printed menu card: clean the picture, read it, find dishes and prices
  directory/     cards and texts of the public restaurant list
  gallery/       example dish photos with their sources and licences
  services/      MenuzaApi, supabase/ and demo/ implementations
supabase/migrations
```
