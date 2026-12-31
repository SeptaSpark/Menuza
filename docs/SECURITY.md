# Security design

The browser is treated as hostile. Hiding a page is convenience; PostgreSQL decides what is allowed.

## Who can do what

| | Visitor | Owner, own restaurant | Owner, other restaurant | Menuza administrator |
|---|---|---|---|---|
| Read a published menu | Through `get_public_menu` | Yes | Same as a visitor | Same as a visitor |
| See the restaurant list | Through `get_public_directory` | Same | Same | Same |
| Take a restaurant off that list | No | Yes | No | Only by pausing it |
| Read a draft or paused menu | No | Yes | No | No |
| Tables (business, categories, dishes, combos, tables) | No access | Read and change | Nothing is visible | Nothing is visible |
| Record a menu event | Through `track_event` | Own visits are ignored | Same as a visitor | Same as a visitor |
| Read events | No | Read only | No | Totals only |
| List restaurants with the owner's name, email and phone | No | No | No | Yes |
| Pause a menu and switch it on again | No | No | No | Yes |
| Raise and read support tickets | No | Raise and read, never change | Nothing is visible | Read all |
| Set a ticket's status and reply | No | No | No | Yes |
| Report a fault | Through `report_problem` | Same | Same | Same |
| Read and clear reported faults | No | No | No | Yes |
| Pictures | Read by exact address | Add, list, delete in own folder | Read by exact address | Read by exact address |

## How it is enforced

- Row level security is on for every table. Default grants are revoked first and only what is needed is given back.
- Policies compare `owner_id` with the signed-in user. A business id sent by the browser is never trusted.
- Composite foreign keys stop a dish from pointing at another restaurant's category.
- The public functions run with raised rights, a fixed empty `search_path`, and return or accept a fixed set of fields. `get_public_menu` never returns the owner's id.
- Administrators are the rows of `platform_admins`. The app has no right to read or write that table: a row can only be added in the Supabase SQL editor. The administrator functions check it themselves, and refuse everyone else.
- Those functions also need a second sign-in step: a code from an authenticator app, checked by Supabase Auth, which marks the session `aal2`. The database checks that mark, so a stolen password alone opens nothing. Once an app is connected, another one cannot be added without its code.
- `get_public_directory` leaves out drafts, paused restaurants and those whose owner switched the list off. It returns the name, address, hours, description, pictures, colours and whether there is catering. It never returns the owner, their id, or a phone or WhatsApp number. A picture's address contains the restaurant's own id, as on its menu page; that id opens nothing.
- An owner may only add rows to `support_tickets`, for their own restaurant, and only the columns of the question. There is no right to change or delete one. The status and the reply are set by `admin_update_ticket`, which needs an administrator with the second step. Lengths are limited, and a restaurant can have five unfinished tickets.
- An owner can change only the listed columns of their restaurant. `suspended_at` is not one of them, so a pause cannot be lifted from the browser.
- `allowed_templates` is not one of them either. Only an administrator who passed the second step can change it, through `admin_set_templates`, and the database refuses a template that is not in the list. It holds names only, never HTML.
- A combo holds dish ids. `get_public_menu` matches them with the restaurant's own visible dishes and leaves out a combo with any other id.
- Prices per person leave the database only while catering is offered beside the menu. A shared leaf is behind the `#` of its link, which browsers do not send to any server; it is read as dish codes and fixed words, and prices always come from the menu.
- An address a restaurant gives up stays reserved for it, so nobody can take over its printed codes. At most ten are kept, which stops one account from reserving many. When a restaurant is deleted, its addresses stay taken and open nothing; the Menuza team can free one in the Supabase SQL editor by deleting its row in `business_old_slugs`.
- Only this site may show its own pages in a frame (`frame-ancestors 'self'`), which the owner's phone preview needs. Other sites cannot.
- The review link must be one of Google's review or map addresses. Google addresses known to forward to any site (`share.google`, `maps.google.com/url`, and paths with `/..`) are refused.
- Sign-up details written by the user are used for the display name only.
- Prices, text lengths, web addresses, phone numbers, hours, themes, colours and image paths are checked in the database as well as in the form.
- The bucket accepts only WebP, JPEG and PNG up to 3 MB. Pictures are redrawn in the browser first, which removes location data.
- React escapes all text. The app does not insert HTML from data anywhere, and owners cannot upload HTML.
- `_headers` and `vercel.json` set a content security policy that blocks foreign scripts and framing by other sites. `'wasm-unsafe-eval'` is allowed for the menu card reader: it permits compiled WebAssembly, not JavaScript from text.
- A scanned menu card is read on the owner's device. The picture is not uploaded or kept.

## Analytics and privacy

An event is: restaurant, type, time, language, dish, and table if the owner created that table. No name, phone number, IP address, device or visitor id is stored. The notice for customers is at `/privacy`.

## Support tickets

A ticket holds what the owner wrote and the team's reply. It is stored with the restaurant and is deleted with it. The form asks owners not to write passwords or codes.

## Fault reports

`app_problems` holds the technical message, the page's path, how often it happened and when. The database removes email addresses, ids and long numbers from the message, keeps at most 100 different faults, and drops them after 30 quiet days.

## What the tests prove

`tests/db/security.test.ts` applies the real migrations to PostgreSQL (PGlite) with Supabase's default grants, then acts as a visitor and as two rival owners. `tests/db/directory-support.test.ts` does the same for the restaurant list and support tickets. `tests/db/service-contract.test.ts` repeats the main cases through `supabase-js`.

They do not run against a hosted Supabase project, whose Auth, Storage and API gateway are its own software. Do step 6 of [SUPABASE_SETUP.md](SUPABASE_SETUP.md) once on the real project.

## Accepted risks

| Risk | Why it is accepted | What limits it |
|---|---|---|
| Someone scripts fake menu opens | A public menu must count anonymous visits | 300 events a minute per restaurant; figures are described as opens, not customers |
| A customer edits a WhatsApp message | It is their message | The restaurant confirms the final amount |
| A picture's address works for anyone who has it, even for a draft | Menu pictures are public by nature | Addresses contain a random id and cannot be listed |
| An administrator's account opens every owner's name, email and phone, and the names of their tables | The team needs them to help restaurants | Give it to as few people as possible, with a long password used nowhere else; the second step is always needed; remove the row when someone leaves |
| Until a new administrator connects their phone, the password alone is enough to connect one | Someone has to connect the first | Connect it right after adding the row to `platform_admins` |
| Anyone can copy the whole restaurant list | It is meant to be public, and each menu already is | No phone number or owner is in it; a restaurant is in it only by its owner's choice |
| Someone sends invented faults, which sets off the alert or fills the list of 100 | Faults on a public menu come from anonymous visitors | It can only annoy: nothing else depends on the list |
| No limit on dishes or pictures per restaurant | Accounts need a confirmed email | Watch usage in Supabase |
