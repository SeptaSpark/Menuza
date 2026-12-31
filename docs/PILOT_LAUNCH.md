# Pilot launch: 3 to 5 restaurants

The goal is to learn whether real restaurants keep using Menuza and would pay for it. Payment is collected by hand. Nothing in the app takes money.

Prices and limits below were read on 28 December 2026. Check them again before you pay.

## 1. Decide first

| Decision | Why it cannot wait |
|---|---|
| **The web address** | It is inside every printed QR code. Buy the domain before printing anything |
| **Who owns the product** | Agree in writing with everyone who wrote the code. The repository has no licence yet |
| **A support number and email** | Restaurants need someone to call during lunch service |
| **The price after the pilot** | Tell each restaurant at the start, see step 5 |

## 2. Accounts to create

| Service | Plan for the pilot | Reason |
|---|---|---|
| [Supabase](https://supabase.com/pricing) | Free while testing. **Pro, from $25 a month, before the first restaurant prints codes** | Free projects pause after a week of low activity and have no automatic backups. A paused project means every printed code stops working |
| [Cloudflare Pages](https://developers.cloudflare.com/pages/platform/limits/) | Free | Unlimited visits to static sites. Vercel's free plan is for non-commercial use only |
| Email sending, such as [Resend](https://resend.com/docs/knowledge-base/what-is-resend-pricing) | Free: 100 emails a day | Supabase's own sender delivers only to your team, two an hour, so restaurants could not sign up |
| An uptime monitor | One that allows business use, can look for a word in the answer and can send a request header | It must tell you before a restaurant does, see step 3 |

Turn on two-step sign-in for every one of these. Keep the database password and email key in a password manager, never in the repository or a chat.

## 3. Go live

1. Follow [SUPABASE_SETUP.md](SUPABASE_SETUP.md). Choose the Mumbai region. In the email service, turn **off** link tracking: it breaks confirmation links.
2. Follow [DEPLOYMENT.md](DEPLOYMENT.md) with the final domain. Set `VITE_DEMO_MODE` to `false` and `VITE_PUBLIC_APP_URL` to the domain.
3. Run the automatic check from `apps/menuza-lite`. It only reads:

   ```bash
   node --env-file=.env.local scripts/check-live.mjs https://YOUR_DOMAIN
   ```

   Every line must say `ok`.
4. Do these by hand on a real Android phone **and** an iPhone, on mobile data:
   - [ ] Sign up with a new email. The message arrives, and its link opens your domain
   - [ ] Reset the password
   - [ ] Add a photo taken with the phone, and see it on the public menu
   - [ ] Print one table code and scan it from paper
   - [ ] Send an order to your own WhatsApp. The table, dishes and total are right
   - [ ] Mark a dish sold out, and see it change on the other phone
   - [ ] Sign up as a second restaurant. Nothing of the first is visible
   - [ ] Check that the restaurant is not at `/explore`, switch it on in Settings and find it there, then switch it off again
   - [ ] Raise a ticket as an owner, answer it in `/admin/tickets`, and read the reply as the owner
   - [ ] Press the Android Back button with a dish or the order open
5. Set up two monitors, checking every 5 minutes, that alert your phone or email:

   | Watch | Alert when |
   |---|---|
   | `https://YOUR_DOMAIN/` | it does not open |
   | `https://YOUR_PROJECT_REF.supabase.co/rest/v1/rpc/health_check`, with the header `apikey` set to the anon key | the answer does not contain `menuza-ok` |

   The second one fails when the database is down or paused. It answers `menuza-problem` when a customer or owner ran into a fault in the last day. Open `/admin/problems` to read it, and press **Mark as fixed** to make the alert stop. Try it once: a deliberate fault must reach your phone. Still open a real menu yourself every morning.
6. Ask a native Tamil speaker to read the whole customer menu in Tamil.

Do not print for a restaurant until all of this passes.

## 4. Bring in a restaurant

Choose different kinds: a tiffin place, a biryani shop, a café. Prefer an owner who already uses WhatsApp for orders and will be honest with you.

One visit, about an hour:

1. Agree the terms with [PILOT_TERMS.md](PILOT_TERMS.md).
2. The **owner** signs up on their own phone, with their own email and password. Never keep their password.
3. Type in the 15 to 20 best-selling dishes together. The owner checks each price and food type.
4. Send a test order. Make sure the phone that receives it is one the staff watch.
5. Print codes for a few tables, not all. Put them up and scan each one.
6. Teach three things only: change a price, mark a dish sold out, reply to an order.
7. Ask the owner whether they want to be in the public list at `/explore`. It is off until they turn it on in **Settings > Public restaurant list**.
8. Press **Settings > Download backup** together, so that the owner has a copy from the first day.

## 5. During the pilot

**Each week, for each restaurant**

| Look at | It tells you |
|---|---|
| Menu opens and WhatsApp taps, from the owner's Analytics page | Whether customers use it |
| Orders that really arrived, asked from the owner | Taps are not orders |
| Prices or sold-out dishes changed by the owner without help | Whether they own it or you do |
| What staff or customers complained about | What to fix next |

The administrator area at `/admin` shows opens and taps of the last 30 days for every restaurant. For more, ask to see the Analytics page on the owner's phone. Do not open their account. To print stickers for a restaurant, open `/admin/stickers`.

Open `/admin/tickets` every day. Owners ask for help there, and no email tells you about it. For anything urgent during service they should still call.

**Collecting payment by hand:** agree the amount and date in writing, use your business UPI or bank transfer, and give a receipt. Ask an accountant about invoices and GST before the first payment. Charging even a small amount teaches more than a free trial: people are polite about free things.

**Decide after four weeks.** Suggested signs to build paid plans:

- at least 3 restaurants still use it every week without reminders
- at least 2 paid, or agreed to pay the full price
- no wrong order or wrong price was caused by Menuza

If these are not met, talk to the owners before building more.

## 6. When something goes wrong

| Problem | Do this |
|---|---|
| Every menu says "did not load" | Check [Supabase status](https://status.supabase.com), then whether the project is paused |
| The site is broken after an update | In Cloudflare Pages, open **Deployments** and roll back to the last good one |
| An owner deleted something | Restore needs a daily backup and affects **every** restaurant. For a few dishes, use the owner's own backup file and type them in again |
| An alert says `menuza-problem` | Open `/admin/problems` |
| An administrator lost their phone | See step 4 of [SUPABASE_SETUP.md](SUPABASE_SETUP.md) |
| A restaurant misuses its menu, or stops paying | In `/admin`, pause its menu. Nothing is deleted. Tell the owner first: every printed code stops working |
| An owner wants to leave | In Supabase, delete their pictures from the `menu-images` bucket, then delete the user. That removes the restaurant, menu and events |
| A key was shared by mistake | Replace it in Supabase at once, then publish the site again |

Database backups do not include pictures. The file from **Settings > Download backup** does: ask owners to save one a month.
