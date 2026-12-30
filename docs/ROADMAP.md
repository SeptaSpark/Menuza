# Known limitations and roadmap

## Known limitations

- **One restaurant per account**, and one person per restaurant. There are no staff logins.
- **The owner dashboard is in English.** The customer menu is in English and Tamil.
- **Administrators can see and pause restaurants, not edit or delete them.** Use the Supabase dashboard for that. An administrator who also owns a restaurant opens `/admin` by typing the address.
- **One combo price, no choices.** A combo cannot offer "any juice". It is hidden while one of its dishes is deleted or in a hidden category.
- **A backup file cannot be uploaded again in the app.** Owners can download everything; putting it back is done by hand.
- **Owners cannot delete their account in the app.** Deleting the user in Supabase removes the restaurant, menu and events. Its pictures must be deleted from the bucket separately.
- **Old menu addresses keep working, up to ten for each restaurant.** Codes printed with one open the same menu. Changing the domain itself still breaks printed codes.
- **Menu opens are not people.** A refresh counts again, by design: no visitor id is kept.
- **A WhatsApp tap is not an order.** Menuza cannot see whether the message was sent.
- **Prices are re-checked before sending, but not after.** The restaurant confirms the final amount.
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

Payments, POS, kitchen screens and the WhatsApp Business API stay out until restaurants ask for them.
