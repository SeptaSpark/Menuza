# Supabase setup

You need a free Supabase project. Allow about 15 minutes.

## 1. Create the project

At [supabase.com](https://supabase.com), create a project. Choose the **Mumbai (ap-south-1)** region for customers in Chennai. Keep the database password somewhere safe; the app never needs it.

## 2. Create the tables, rules and image bucket

**With the command line** (recommended, records what has been applied):

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```

If `link` asks for a config file, run `npx supabase init` first and keep the existing `supabase/migrations` folder.

**Or in the browser:** open **SQL Editor** and run each file in `supabase/migrations` in name order. Run each one once.

**Updating a project that is already in use:** apply only the new files. `20261231090000_directory_and_support.sql` adds the public list at `/explore`, which stays empty until owners join it in Settings. Apply it before you publish the new version of the site.

The fourth file creates the public `menu-images` bucket (3 MB limit; WebP, JPEG and PNG only) and its access rules. There is nothing to click in Storage.

## 3. Authentication

In **Authentication**:

1. **URL configuration**: set *Site URL* to your public address, for example `https://menu.example.com`. Under *Redirect URLs* add `https://menu.example.com/**`, and `http://localhost:5173/**` for development.
2. **Sign in / providers**: keep *Email* on. Keep *Confirm email* on for real use. Turning it off lets owners in without checking the address.
3. **Passwords**: set the minimum length to 8 to match the form. Turn on leaked-password protection if your plan has it.
4. **Emails**: the built-in sender delivers only to members of your Supabase team, a few an hour. Add your own SMTP provider before inviting restaurants, or their sign-up and password-reset emails will not arrive. Turn off link tracking in that service.

## 4. Name the administrators

Do this for each person of your team who may see every restaurant and pause menus.

1. They sign up on the site like anyone else and confirm their email. They do not add a restaurant.
2. In the **SQL Editor**, run this with their email. It must report one row:

```sql
insert into public.platform_admins (user_id)
select id from auth.users where email = 'YOUR_COLLEAGUE@example.com';
```

3. **At once**, they sign in, open `/admin` and connect an authenticator app such as Google Authenticator. They save the key it shows in their password manager. From then on every sign-in to `/admin` asks for a code. Nothing needs switching on in Supabase: authenticator apps are allowed by default.

They now arrive at `/admin` when they sign in. To take the right away, run `delete from public.platform_admins where user_id = (select id from auth.users where email = '...');`.

**Lost phone:** add the saved key to a new phone. Without the key, first make sure by phone or in person that it is really your colleague, then run this and let them connect a new app at once:

```sql
delete from auth.sessions
where user_id = (select id from auth.users where email = 'YOUR_COLLEAGUE@example.com');
delete from auth.mfa_factors
where user_id = (select id from auth.users where email = 'YOUR_COLLEAGUE@example.com');
```

The first part signs them out everywhere. A page that is already open on the lost phone can still work for up to an hour. If the phone was stolen, also take their right away now (above), change their password, and give the right back after that hour.

## 5. Connect the app

In **Project settings > API**, copy the project URL and the **anon** (or *publishable*) key.

```bash
cd apps/menuza-lite
cp .env.example .env.local
```

| Variable | Value |
|---|---|
| `VITE_SUPABASE_URL` | `https://YOUR_PROJECT_REF.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | the anon or publishable key |
| `VITE_DEMO_MODE` | empty, or `false` to rule out the demo |
| `VITE_PUBLIC_APP_URL` | the address to print in QR codes; empty uses the address you open the dashboard from |

The anon key is meant to be public. The `service_role` or `sb_secret_` key bypasses every rule: never put it here. The app refuses to start if it finds one.

## 6. Check it works

1. Sign up, confirm the email, and create a restaurant with one category and one dish.
2. Open its menu in a private window. It should say the menu is not available, because it is a draft.
3. Publish in Settings and reload. The dish appears.
4. Sign up with a second email. Nothing of the first restaurant must be visible in the dashboard, and `/admin` must send you to setup.
   The published one is not in the list at `/explore`. Turn on **Settings > Show my restaurant**: it appears. Turn it off: it leaves, and its menu still opens.
5. In the SQL Editor, this must return no rows:

```sql
select relname from pg_class
where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity;
```
