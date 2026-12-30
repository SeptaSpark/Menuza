# Deployment

The app is a folder of static files. Any static host works if it serves `index.html` for unknown paths, because `/m/marina-spice` is a page inside the app and not a file.

Do [SUPABASE_SETUP.md](SUPABASE_SETUP.md) first.

| Setting | Value |
|---|---|
| Base (root) directory | `apps/menuza-lite` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Node version | 20.19 or newer |

Add the variables from `.env.example` in the host's settings. They are read **when the site is built**, so publish again after changing one.

## Netlify or Cloudflare Pages

Import the repository with the settings above. Netlify reads `netlify.toml` to send unknown paths to the app; Cloudflare Pages does it by itself for a site without a `404.html`. Both read the security headers from `public/_headers`.

## Vercel

Import the repository with the same settings. `vercel.json` does both jobs. The free Hobby plan is for non-commercial use, so a paid service needs Pro.

## Another server

Serve `index.html` with status 200 for any path that is not a file, and copy the headers from `public/_headers`. For nginx: `try_files $uri /index.html;`

## If Supabase uses a custom domain

The security header allows `*.supabase.co`. Add your domain to `connect-src` and `img-src` in both `public/_headers` and `vercel.json`, or the browser will block it.

## Before printing QR codes

A printed code holds the web address. Decide the final domain first, set it in Supabase and `VITE_PUBLIC_APP_URL`, and scan a test code with a phone on mobile data. Changing the domain later breaks printed codes, unless the old domain keeps redirecting. Changing only a restaurant's own address is safe: the old one keeps opening its menu.

## After publishing

Run the read-only check from `apps/menuza-lite`:

```bash
node --env-file=.env.local scripts/check-live.mjs https://YOUR_DOMAIN
```

Then, by hand:

- [ ] `https://YOUR_DOMAIN/m/SLUG` opens directly, not only through links
- [ ] The dashboard asks for sign-in in a private window
- [ ] Sign-up and password-reset emails arrive and their links return to your domain
- [ ] A dish photo uploads and shows on the public menu
- [ ] A WhatsApp order from a phone reaches the right number with the table
- [ ] The orange "Demo" bar is **not** visible
