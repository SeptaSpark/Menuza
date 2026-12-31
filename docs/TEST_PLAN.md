# Test plan

Status is `Pass`, `Fail`, `Blocked` or `Not run`. A case is `Pass` only when someone, or a named automated test, ran it on the commit given in the results.

## Acceptance criteria

| ID | Criterion |
|---|---|
| AC-1 | An owner can sign up, set up a restaurant, add bilingual dishes with pictures, publish, and download a QR code (scenario A) |
| AC-2 | A customer who scans sees the right restaurant, can switch language, search, order, and send a correct WhatsApp request with restaurant and table (scenario B) |
| AC-3 | The owner sees real activity, and price or availability changes reach the next customer (scenario C) |
| AC-4 | Two restaurants work side by side and neither owner can read or change the other's private data (scenario D) |
| AC-5 | Build, type check and tests pass; row level security is on; no invented figures in production; no secrets committed (scenario E) |
| AC-6 | Demo and real use are clearly separate, and missing settings are explained |
| AC-7 | Every screen works on a 360 px phone and a desktop, by touch and keyboard, in both languages where offered |
| AC-8 | Failures are explained and nothing the user typed or uploaded is lost silently |

## Test cases

| ID | Criterion | Case | Expected | Automated in | Status |
|---|---|---|---|---|---|
| TC-01 | AC-1 | Sign up, set up a restaurant with logo and cover, land on the dashboard | Draft restaurant with both pictures | | Pass |
| TC-02 | AC-1 | Add a category and a dish in English and Tamil with a photo | Both appear in the preview | | Pass |
| TC-03 | AC-1 | Enter a negative, empty and non-numeric price | Refused, with a message by the field | | Pass |
| TC-04 | AC-1 | Edit, reorder, hide and delete categories; delete one that has dishes, both ways | Owner chooses move or delete; nothing happens without a choice | | Pass |
| TC-05 | AC-1 | Publish, unpublish | Customers see the menu only while published | | Pass |
| TC-06 | AC-1 | Download the restaurant and table codes as PNG and SVG, then decode them | Each decodes to this site, this slug and that table | | Pass |
| TC-07 | AC-1 | Print the A4 sheet | Three across, labelled, no blank page | | Pass |
| TC-08 | AC-2 | Open `/m/SLUG?table=T01` directly, with no account | Right restaurant, table shown | | Pass |
| TC-09 | AC-2 | Switch to Tamil, reload | Stays Tamil; dishes without Tamil show English | | Pass |
| TC-10 | AC-2 | Search in both languages, veg only, jump to a category | Only matching dishes; headings not hidden behind bars | | Pass |
| TC-11 | AC-2 | Try to add a sold-out dish | Visible, marked, cannot be added | | Pass |
| TC-12 | AC-2 | Add, increase, decrease, remove; add a note; check the subtotal | Correct figures | | Pass |
| TC-13 | AC-2 | Read the WhatsApp link with `&`, `#`, Tamil and a line break in the note | Right number; decoded text matches the agreed message | | Pass |
| TC-14 | AC-2 | Change a price and sell out a dish while the customer's order is open | Customer is told before sending; totals update | | Pass |
| TC-15 | AC-2 | Open a menu: it is a book. Turn pages by swipe, button and keyboard, search, switch to the list, and use reduced motion | Same dishes and cart; the list is remembered; no animation when reduced | | Pass |
| TC-16 | AC-3 | Visit as a customer, then open analytics as the owner | Counts match exactly what was done | | Pass |
| TC-17 | AC-3 | Change a price and mark a dish sold out from the list | Next customer sees both | | Pass |
| TC-18 | AC-3 | Analytics with no events | Empty state, no invented figures | | Pass |
| TC-19 | AC-4 | Second owner signs up and creates a different restaurant | Separate menus, codes and figures | | Pass |
| TC-20 | AC-4 | Owner B calls the API directly with owner A's ids | Nothing returned, nothing changed | | Pass |
| TC-21 | AC-4 | Visitor opens every dashboard address | Sign-in page | | Pass |
| TC-22 | AC-5 | Type check, build, full test run | All pass | | Pass |
| TC-23 | AC-5 | Search the repository and the live build for secrets and fixed figures; watch what a live site downloads | None, and the demo file is never loaded | | Pass |
| TC-24 | AC-6 | Production build with no settings | Clear explanation, no demo | | Pass |
| TC-25 | AC-6 | Demo build | Labelled on every page | | Pass |
| TC-26 | AC-7 | Every page at 360 and 1280 px | No sideways scroll, nothing cut off or covered | | Pass |
| TC-27 | AC-7 | Main journeys with the keyboard only | Everything reachable, focus visible | | Pass |
| TC-28 | AC-8 | Database unreachable: public menu, sign-in, saving a dish | Clear message and retry; the form keeps its content | | Pass |
| TC-29 | AC-8 | Picture upload fails; wrong file type; file too large | Explained; the rest of the form is kept | | Pass |
| TC-30 | AC-8 | Taken web address; changing an address already in use | Refused; codes printed with the old address open the same menu, and nobody else can take it | | Pass |
| TC-31 | AC-1 | Real hosted Supabase: email confirmation, password reset, storage, policies | Works as in `SUPABASE_SETUP.md` step 6 | Needs a project | Blocked |
| TC-32 | AC-2 | Order a combo; then change its price, its dishes, or mark one dish sold out | The price shown is charged and sent with the dishes named; every change is explained before sending | `public-menu.test.tsx`, `live.spec.ts` | Pass |
| TC-33 | AC-4 | A combo with another restaurant's dish, a hidden dish or an unknown id | Never shown to customers | `security.test.ts` | Pass |
| TC-34 | AC-7 | Nine own colours from white to black | Text contrast is at least 4.5 to 1 | `combo-colour.test.ts` | Pass |
| TC-35 | AC-4 | Owner and visitor call the administrator functions, write to `platform_admins`, or lift a pause | Refused by the database | `security.test.ts`, `service-contract.test.ts` | Pass |
| TC-36 | AC-3 | An administrator pauses a menu and switches it on again | Customers cannot open it and nothing is counted; the owner is told; it returns unchanged | `security.test.ts`, `live.spec.ts` | Pass |
| TC-37 | AC-5 | Save a review link that is not Google's | Refused by the form and the database | `security.test.ts`, `combo-colour.test.ts` | Pass |
| TC-38 | AC-1 | An owner opens View menu on a computer and picks a phone size | The real menu at exactly that width; the visit is not counted; other sites cannot frame it | `live.spec.ts`, `owner-business.test.tsx` | Pass |
| TC-39 | AC-2 | Open a dish with nutrition figures, one with some and one with none | Only the figures the restaurant entered, per serving; nothing about nutrition when there are none | `public-menu.test.tsx`, `service-contract.test.ts` | Pass |
| TC-40 | AC-2 | With a finger on a phone size, scroll a long book page, then swipe sideways | The dishes scroll; the page turns | `demo.spec.ts` | Pass |
| TC-41 | AC-8 | Download the menu backup | One ZIP with every dish, combo and picture, Tamil intact; a missing picture is reported, not fatal | `safety.test.ts`, `live.spec.ts` | Pass |
| TC-42 | AC-4 | An administrator opens `/admin` with the password only, with a wrong code, and with the right one | Only the right code opens it, on every sign-in; the database refuses the rest | `security.test.ts`, `service-contract.test.ts`, `live.spec.ts` | Pass |
| TC-43 | AC-8 | A page fails for an owner or customer | It appears under Problems once with a count, without personal details; `health_check` changes its answer | `security.test.ts`, `safety.test.ts`, `live.spec.ts` | Pass |
| TC-44 | AC-2 | Turn a phone sideways while reading a page of the book, scroll to the end with a finger, turn it back | The plain list opens at the same category and scrolls to its end; upright, the book is back at that page | `demo.spec.ts` | Pass |
| TC-45 | AC-2 | Open the sample menu on a 320 px phone, in English and in Tamil | Every dish has its picture and the List/Book switch covers no heading | `demo.spec.ts` | Pass |
| TC-46 | AC-8 | On Settings, press a section name | The page moves to that section | `demo.spec.ts` | Pass |
| TC-47 | AC-8 | As administrator, give a restaurant one template; as its owner, open Templates and use it | The owner sees only that one, and the customer's menu has its design | `live.spec.ts` | Pass |
| TC-48 | AC-8 | As an owner, use a template that was not given, or change the list of given ones | The database refuses both | `security.test.ts`, `service-contract.test.ts` | Pass |
| TC-49 | AC-8 | Take away a template that is in use | The menu goes back to the plain design and to the colour it had before; dishes stay | `security.test.ts`, `service-contract.test.ts` | Pass |
| TC-50 | AC-3 | Add dishes from a template with some prices missing, one unreadable, and a lost connection halfway | Only priced dishes are added, none twice | `templates.test.tsx` | Pass |
| TC-51 | AC-2 | Open the sample menu as a book on 320 x 568, 360 x 640 and 390 x 700 phones, in both languages, and start an order | The open page fills over 55% of the screen; no button is cut off, wrapped or under the order bar | `demo.spec.ts` | Pass |
| TC-52 | AC-2 | Turn every page of the book on the same three phones; drag a page a little, then all the way | Every dish of the list is there once, in order; no page and no screen scrolls; the page follows the finger, falls back after a short move and turns after a long one | `demo.spec.ts`, `book-pages.test.ts` | Pass |
| TC-53 | AC-1 | Download stickers in each design for a restaurant with a logo, for one table and for all, as a picture, an A4 sheet and a print shop file | Every picture scans to the right table and shows the logo; the PDFs have real page sizes and one sticker for each table | `live.spec.ts`, `sticker.test.ts` | Pass |
| TC-54 | AC-1 | Download round stickers and folding table tents; as the Menuza team, open the stickers of any restaurant | Each picture scans to the right table; sheets hold 12 round stickers or 2 tents; the team sees each restaurant's own tables, and only a verified administrator gets them | `live.spec.ts`, `sticker.test.ts`, `qr-analytics.test.tsx`, `security.test.ts` | Pass |
| TC-55 | AC-2 | Turn pages of the book by button, key and finger; let go early; go on and back quickly; use reduced motion | The page bends like paper: the edge lifts first, the sheet follows and settles; the hard cover stays stiff; let go early, it falls back; nothing stays hidden; no movement when reduced | `paper.test.ts`, `demo.spec.ts` | Pass |
| TC-56 | AC-3 | Scan a photo and a PDF of a printed menu card; open the page again | Dishes and prices are read on the device, no other site is contacted, doubtful ones are marked and must be settled; dishes already on the menu are not added again | `scan.spec.ts`, `scan.test.tsx`, `scan-layout.test.ts`, `scan-dishes.test.ts`, `scan-photo.test.ts` | Pass |
| TC-57 | AC-3 | Read cards with phone numbers, licence numbers, quantities, a rupee sign touching the price, and a dark or blurred photo | Numbers that are not prices are skipped; a doubtful price offers both readings; a poor photo gives a warning the owner can pass | `scan-layout.test.ts`, `scan-dishes.test.ts`, `scan.test.tsx` | Pass |
| TC-58 | AC-3 | Choose one of the example photos for a dish, at 320 px and 1280 px | Matches for the dish come first, the picture arrives and is used in the form, and every photo has its source and licence | `gallery.spec.ts`, `gallery.test.tsx`, `gallery.test.ts` | Pass |
| TC-59 | AC-2 | Plan a function without, with too few and with enough members; choose a date inside the notice period | Dishes open only with a valid number of members; each problem is explained | `catering.test.tsx`, `catering.test.ts`, `demo.spec.ts`, `live.spec.ts` | Pass |
| TC-60 | AC-2 | Fill the leaf on 320, 390 and 1280 px screens in both languages, open the quotation, go back | Every dish times the members adds up; the message says it is an enquiry; nothing is wider than the screen; Back keeps the leaf | `demo.spec.ts`, `catering.test.tsx` | Pass |
| TC-61 | AC-2 | Change a price and drop a dish while a customer is choosing; open a shared leaf after a price went up | The customer is told and cannot send before accepting; the shared leaf shows today's price and never the note | `live.spec.ts`, `catering.test.tsx` | Pass |
| TC-62 | AC-4 | Switch catering off; set prices per person as another owner; save limits out of range | Prices per person are not sent out; another owner changes nothing; the database refuses the limits | `security.test.ts`, `service-contract.test.ts` | Pass |
| TC-63 | AC-2 | Give a restaurant that also caters a dish only for functions, and a shared dish with two prices | The dish is on the catering menu only, never on the restaurant menu or in a combo; each menu shows its own price; a dish cannot be on neither | `catering.test.tsx`, `security.test.ts`, `utils.test.ts`, `live.spec.ts` | Pass |
| TC-64 | AC-2 | Make a package; choose it as a customer, add a dish, take it apart; change its price, hide it, or drop one of its dishes | One line at the package price, extra dishes added once; the customer is told of a change before sending; a package with a missing dish is not shown and the owner is told | `catering.test.tsx`, `catering.test.ts`, `security.test.ts`, `service-contract.test.ts`, `live.spec.ts` | Pass |
| TC-65 | AC-4 | Open the restaurant list while restaurants are published, drafts, paused and switched off, and one is new; try to move another owner's switch | Only published ones that are not paused and were switched on by their owner appear, without owner or phone numbers; switching off leaves the menu itself open; another owner changes nothing | `directory-support.test.ts`, `service-contract.test.ts`, `live.spec.ts` | Pass |
| TC-66 | AC-7 | Search, filter by open now and catering, switch to Tamil and open a menu from the list, on 320, 390 and 1280 px screens and with the keyboard | The right restaurants, also after midnight in Indian time; Back returns to the same list; nothing scrolls sideways; a menu page does not download the list | `directory.test.tsx`, `directory-tickets.test.ts`, `demo.spec.ts` | Pass |
| TC-67 | AC-8 | Open the list with no restaurant, with no match, and without a connection | Each is explained, with a way on | `directory.test.tsx`, `live.spec.ts` | Pass |
| TC-68 | AC-8 | Raise a ticket; lose the connection while sending; send again; raise a sixth unfinished one | What was typed stays, the ticket exists once, and the sixth is refused with the reason | `support.test.tsx`, `directory-support.test.ts`, `demo.spec.ts`, `live.spec.ts` | Pass |
| TC-69 | AC-4 | Read, answer or resolve a ticket as another owner, as its own owner, as a visitor, and as an administrator without the second step | The database refuses all of them; the owner can only read their own | `directory-support.test.ts`, `service-contract.test.ts`, `live.spec.ts` | Pass |
| TC-70 | AC-3 | Answer and resolve a ticket as the team | The owner sees the reply and the status; only the changed part is saved | `support.test.tsx`, `demo.spec.ts`, `live.spec.ts` | Pass |

## Results

**Independent QA on commit `45562fa`:** 26 passed, 4 failed (TC-15, TC-23, TC-25, TC-26), 1 blocked (TC-31). QA filed 13 defects and no blockers.

| Defect | Outcome |
|---|---|
| Q-01 Unsaved edits lost without a warning | Fixed: every owner form asks first |
| Q-02 A form open in one tab undid changes made in another | Fixed: only edited fields are saved |
| Q-03 `12,50` was saved as ₹1,250 | Fixed: refused |
| Q-04 Long words ran over the price and widened the page | Fixed |
| Q-05 A swipe in the menu book left the page | Fixed in Chrome's phone emulation; not checked on a real phone |
| Q-06 No notice of a new price after a reload | Fixed |
| Q-07 Long names squeezed on the QR label | Fixed: two lines |
| Q-08 "WhatsApp" broken in the middle on Analytics | Fixed |
| Q-09 No demo label on three pages | Fixed |
| Q-10 The unused demo file is part of a live build | Kept: it holds sample data only and a live site never downloads it (tested) |
| Q-11 Very long names use more paper when printing | Kept: every code still prints correctly |
| Q-12 Keyboard focus lost after some actions | Fixed |
| Q-13 A damaged picture was reported only on saving | Fixed: reported at once |

**Retest on commit `1eb3d9b`:** QA passed. All 11 corrected defects are fixed and TC-15, TC-23, TC-25 and TC-26 pass. The other cases were not all repeated by hand. The Reviewer found no blockers and nine smaller issues, and QA two more nits, one of them the same. All were corrected afterwards and are covered by automated tests or by reading; neither has repeated them.

**Later additions (TC-32 to TC-43, new dashboard look, the menu opening as an animated book, old addresses in TC-30):** all 285 fast tests and 30 browser tests (in visible Chrome) pass, and the main screens were looked at on a phone size and a desktop size. The independent Reviewer checked commit `33bcac1`: no blockers, three findings to fix before the pilot and seven smaller ones (P-01 to P-10). All ten were corrected afterwards and have automated tests, except the wording of P-10. The Reviewer has since repeated them.

**Book, phone preview and nutrition, commit `701692c`:** the Reviewer approved it, and QA passed TC-15, TC-39 and TC-40. QA found one fault: on a phone held sideways, a finger could not move past the end of a page's dishes to the Next button. A sideways phone now shows the plain list, and the book returns when it is upright (TC-44). **Backup, second sign-in step and fault reports, commit `0c07641`:** the Reviewer found no blockers and could not enter the admin area with a password alone. Five findings (D-01 to D-05): the lost-phone steps left open sessions alive, a slow database was not reported, a mistyped email set off the alert, some spellings of phone numbers and emails were stored, and an administrator could not finish a password reset. All of these were corrected afterwards and have automated tests, except the lost-phone SQL, which needs a hosted project. Neither has repeated them.

**New look (TC-45, TC-46):** pictures and a larger layout on the menu, a useful overview, pictures in the dish list, and a new home page. All 286 fast tests and 32 browser tests (in visible Chrome) pass. The main screens were looked at on a phone and a desktop size, in both languages and all four colour themes, and a menu without any photos was checked too. The Reviewer and QA have not looked at this change.

**Menu templates (TC-47 to TC-50):** 298 fast tests and 32 browser tests (in visible Chrome) pass. All 50 template cards were looked at on a desktop, and a real menu in each of the six layouts on a phone and a desktop, and in Tamil at 320 px with some photos missing. The Reviewer and QA have not looked at this change.

**Second round on the look:** sign-in and sign-up beside a sample menu, dish pictures in categories, combos and analytics, most viewed dishes on the overview, and a demo sign-in without a password. All 301 fast tests and 32 browser tests (in visible Chrome) pass. The changed screens were looked at on phone and desktop sizes, and none scrolls sideways at 320 px. The Reviewer and QA have not looked at this change.

**Phone layout of the menu (TC-51):** the list and book switch moved into the top row, the second Turn page button is gone on phones, and the page buttons are always in view. All 301 fast tests and 35 browser tests (in visible Chrome) pass. The Reviewer and QA have not looked at this change.

**Real pages in the book (TC-52):** a category that does not fit is split into pages, so on normal phones dishes no longer scroll or slide under the bar. A dish can still be taller than its page and then scrolls: in a window under about 480 px high, on a 320 x 568 phone with a long name and description, or with text at 200%. All 304 fast tests and 38 browser tests (in visible Chrome) pass. The Reviewer and QA have not looked at this change.

**Burgundy and gold look:** the menu, dish and order sheets, sign-in, dashboard and QR cards were restyled, and the order sheet shows a picture beside each dish. Eleven template colours were darkened slightly so that text stays readable on the new page colour. The main screens were looked at on a phone and a desktop, the book at seven sizes, and five template layouts in three other colours. The Reviewer and QA have not looked at this change.

**QR stickers (TC-53):** the QR codes page became QR stickers, with three designs and three sizes. The PDFs were also opened in the Windows PDF reader: page sizes are right, and each code on the first page of the A4 and print shop files was read by a decoder. No sticker has been printed on paper yet. All 307 fast tests and 38 browser tests (in visible Chrome) pass. The Reviewer and QA have not looked at this change.

**Round stickers, table tents and stickers for the team (TC-54):** the PDFs were opened in the Windows PDF reader, and each code on their first page was read by a decoder, on both sides of the tents. No tent has been printed and folded yet. All 310 fast tests and 39 browser tests (in visible Chrome) pass. The Reviewer and QA have not looked at this change.

**Paper in the book (TC-55):** on a production build in Chrome with the processor slowed four times, half of the frames of a turn took 17 ms or less. A turn starts later than before the change: about 0.1 to 0.2 seconds after the tap instead of about 0.05 to 0.1. If that is slow on a phone, later pages use fewer strips. All 316 fast tests and 39 browser tests (in visible Chrome) pass. It has not been tried on a real phone or in Safari.

**Review and QA of commit `244d212` (new look, templates, book pages, stickers):** neither found a blocker. The Reviewer reported six findings, E-01 to E-06, and checked 40 sticker PDFs and who may read what without a fault. QA reported six findings to fix and nine nits, and still had two older nits open. The first round of fixes covers the logo wait on stickers, template colours, hidden categories, fault reports, the order and the cover on small phones, typed prices, printing steps, admin search, wide logos and the place in the book after turning a phone. One limit stays: on a 320 px phone in Tamil most pages of the book hold one dish, and a very long name on a 6 cm round sticker is small.

**Recheck of commit `d864614`, with the page turn:** no blocker. The Reviewer found E-01 to E-06 fixed and five small faults; QA found a tap during a turn that reached the dish under the page, and a few small points. All of them are fixed, except a copy of a turned page that QA twice saw left behind off screen and could not bring about again. These last fixes were tested but not reviewed again. In the list, no Tamil word of the sample menu breaks at 320, 360, 390 and 430 px in any of the six styles.

**Not covered by any test so far:** a hosted Supabase project, a real phone or printer, Safari, and a screen reader.

**Menu card scan (TC-56, TC-57), real cards:** seven photos of real cards from Wikimedia Commons. Three printed ones, from two restaurants, were compared with an answer key of 220 dishes: 200 prices and 180 names were right, against 36 and 34 before, and no wrong price was left unmarked. Ten wrong or cut names were not marked. Most of what is missing lies under a reflection or has handwriting in it. The other four have no answer key: a painted wall board and a card behind glass are partly read and need much correcting, and a card with handwritten prices and one photographed from far away give the message that nothing was found. These cards were also used to improve the reading, so a new card may do worse. A card with about 150 dishes took 30 to 60 seconds on a laptop. No real card in Tamil, real phone, Safari or PDF made of pictures has been tried.

**Menu card scan, drawn cards:** of 883 dishes on 74 cards, 839 names and 837 prices were right (847 and 833 before the work on real cards). On 30 cards kept aside, 373 of 385 names and 359 prices were right (379 and 371 before). When the rupee sign touches the price, 235 of 312 prices were right (210 before). No wrong price was left unmarked in any of them.

**Dish photos (TC-58):** 56 photos that need no credit were downloaded from Wikimedia Commons, and each was looked at. 35 were kept; the others showed the wrong dish, were poor, showed strangers, or had a doubtful owner. All 411 fast tests and 51 browser tests (in visible Chrome) pass. The Reviewer and QA have not looked at the scan or the photos.

**Catering (TC-59 to TC-62):** All 448 fast tests and 55 browser tests (in visible Chrome) pass. The pages were looked at on 320, 390 and 1280 px screens. The Reviewer and QA have not looked at it, and the Tamil texts have not been read by a native speaker.

**Separate menus and packages (TC-63, TC-64):** All 461 fast tests and 56 browser tests (in visible Chrome) pass. The pages were looked at on 320, 390 and 1280 px screens. Not reviewed independently, and the Tamil texts have not been checked by a native speaker.

**New look and sample photos:** All 448 fast tests and 56 browser tests (in visible Chrome) pass. The customer menu, the owner and team pages, the pop-up forms and all six menu layouts were looked at on phone and computer sizes, and the menu also in Tamil at 320 px. A new test keeps the Save button in Settings clear of the bottom menu on a phone. The Reviewer and QA have not looked at the new look, and it has not been tried on a real phone or in Safari.

**Restaurant list and support tickets (TC-65 to TC-70):** All 504 fast tests and 67 browser tests (40 demo, 22 live, 5 without settings; headless Chrome) pass. "Live" is the real migrations in a local PostgreSQL behind a stand-in for Supabase, not a hosted project. The new pages and forms were looked at on 320, 390 and 1280 px screens, the list also in Tamil. The first browser run found the menus too wide at 320 px because of the new link in their footer; it is fixed. Another run was interrupted by the computer going to sleep and was repeated in full. The list was then made opt-in and everything was run again; one fast test ran out of time while the browser suites were running beside it, and passed when repeated. The home page then got its own list of restaurants: in that run one live test (a click on the menu page) ran out of time, passed in nine repeats, and all 22 live tests passed when run again. Not reviewed independently, the Tamil texts have not been checked by a native speaker, and no real phone, Safari or screen reader was used.
