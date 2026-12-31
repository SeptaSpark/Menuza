# Known limitations and roadmap

## Known limitations

- **One restaurant per account**, and one person per restaurant. There are no staff logins.
- **The owner dashboard is in English.** The customer menu is in English and Tamil.
- **Administrators can see and pause restaurants, not edit or delete them.** Use the Supabase dashboard for that. An administrator who also owns a restaurant opens `/admin` by typing the address.
- **Restaurants that were already published are listed too** once the new migration is applied. Tell their owners first; the switch is in Settings.
- **The restaurant list has no pages.** It loads every listed restaurant at once, which suits a pilot. It searches the name and address as typed, so a Tamil word does not find an address in English letters.
- **Nobody is notified about a ticket.** The team sees a number beside Tickets in `/admin`, and the owner sees the reply on the Support page. No email is sent.
- **A ticket has one message and one reply,** and an owner can have five unfinished ones. Nobody can change a ticket's text after sending it.
- **One combo price, no choices.** A combo cannot offer "any juice". It is hidden while one of its dishes is deleted or in a hidden category.
- **A catering quotation is dishes times members.** Every member gets every dish once. There is no hall, transport or staff charge, no discount for large numbers and no tax; the caterer adds these when confirming.
- **Both menus share the categories and their order.** A category appears on a menu only when it has dishes there. A dish in a hidden category is on neither menu.
- **A scanned menu card is added to the restaurant menu.** Dishes only for functions are typed in.
- **A backup file cannot be uploaded again in the app.** Owners can download everything; putting it back is done by hand.
- **Owners cannot delete their account in the app.** Deleting the user in Supabase removes the restaurant, menu and events. Its pictures must be deleted from the bucket separately.
- **Old menu addresses keep working, up to ten for each restaurant.** Codes printed with one open the same menu. Changing the domain itself still breaks printed codes.
- **Menu opens are not people.** A refresh counts again, by design: no visitor id is kept.
- **A WhatsApp tap is not an order.** Menuza cannot see whether the message was sent.
- **Prices are re-checked before sending, but not after.** The restaurant confirms the final amount.
- **Scanning a menu card needs a printed, upright card.** Handwriting is not read, and a sideways photo is not turned. Reflections hide prices, and small print in a photo of a whole table is not readable. No real card in Tamil has been tried yet, see the test plan.
- **A rupee sign touching the price is hard to read.** Such prices are marked for the owner, often with the right one offered as a button.
- **Demo pictures disappear on reload.** The demo keeps them in memory only.
- **Faults reach the team only if the database works.** An uptime monitor covers the rest, see [PILOT_LAUNCH.md](PILOT_LAUNCH.md). Lost connections are not reported.
- **Events are kept indefinitely.** Plan a clean-up once volumes grow.

## Next, in order of likely value

1. Putting a downloaded backup back with one button.
2. Tamil owner dashboard.
3. Staff logins that can only mark dishes sold out.
4. Dish variants (half/full, small/large) and add-ons.
5. Menus by time of day, such as breakfast until 11.
6. Copying a menu from a spreadsheet.
7. Several branches per owner.
8. Emails for new tickets and replies.
9. Catering: several meals in one enquiry, and prices that fall with the number of members.

Payments, POS, kitchen screens and the WhatsApp Business API stay out until restaurants ask for them.
