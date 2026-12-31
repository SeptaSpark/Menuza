# Enhancement Plan v1: Public Directory & Owner CRM Support

This document outlines the next two planned enhancements for **Menuza Lite**, designed to fit the existing Supabase RLS, `MenuzaApi`, and `/admin` (`aal2`) architecture.

---

## 1. Public Business Directory (`/explore`)

**Goal:** Let the general public discover and browse all active, published businesses on Menuza without logging in or needing a QR code.

### Requirements & Security
- **No-login public access:** Anonymous visitors have no direct `SELECT` access on `public.businesses` (per [SECURITY.md](SECURITY.md)), so the directory must read through a `security definer` SQL function.
- **Strict visibility rules:** Only businesses with `status = 'published' AND suspended_at IS NULL` are listed. Drafts, paused menus, `owner_id`, and private owner details are never exposed.
- **Discovery UX:**
  - Search by restaurant name or address/area.
  - Quick filter chips: **Offers Catering** and **Open Now**.
  - Business cards displaying logo/cover photo, name, bilingual description, address, open/closed badge, and direct links to **View Menu** (`/m/:slug`) and **Catering** (`/m/:slug/catering` when enabled).
- **Entry points:** Linked from the landing page (`/`) and menu footers.

### Implementation Plan
1. **Database (`supabase/migrations/`):**
   - Add `public.get_public_directory()` (`security definer`, `set search_path = ''`, granted to `anon, authenticated`) returning public fields (`slug`, `name`, `description`, `description_ta`, `address`, `opening_hours`, `logo_path`, `cover_path`, `theme`, `brand_color`, `catering`) where `status = 'published' and suspended_at is null`.
2. **API & Demo (`src/services/`):**
   - Add `public.listDirectory()` to `MenuzaApi`, `supabaseApi.ts`, and `demoApi.ts`.
3. **Frontend (`src/pages/DirectoryPage.tsx`, `src/App.tsx`, `src/pages/LandingPage.tsx`):**
   - Add `/explore` lazy-loaded public route with search, filter chips, and responsive cards.
   - Add a **Browse restaurants** entry point on the landing page.
4. **Tests:**
   - Verify drafts and paused businesses never appear in `get_public_directory()`.
   - Verify search, filter chips, and mobile/desktop layouts.

---

## 2. Owner-to-Admin Support & CRM Ticketing (`/dashboard/support` & `/admin/tickets`)

**Goal:** Enable business owners to raise support tickets from their dashboard and give the Menuza team a CRM queue in `/admin` to track, reply to, and resolve issues.

### Requirements & Security
- **Owner Isolation:** Owners can create tickets and read **only their own** business's tickets; they cannot modify `status` or `admin_reply`.
- **Admin CRM Queue (`/admin/tickets`):** Protected by `platform_admins` + `aal2` 2FA (matching [AdminLayout.tsx](../apps/menuza-lite/src/layouts/AdminLayout.tsx)). Displays restaurant name, owner name/email/phone, category, priority, message, status filter (`open`, `in_progress`, `resolved`, `closed`), and an open-ticket count badge in the Admin sidebar.

### Implementation Plan
1. **Database (`supabase/migrations/`):**
   - Create `public.support_tickets` (`id`, `business_id`, `owner_id`, `subject`, `category`, `priority`, `message`, `status`, `admin_reply`, `resolved_at`, `created_at`, `updated_at`).
   - Enable RLS: owners can `SELECT` and `INSERT` (`status = 'open'`) only for their own `business_id`.
   - Add `admin_update_ticket(p_ticket_id, p_status, p_admin_reply)` and include ticket summaries in `admin_overview()` (both enforcing `platform_admins` + `aal2`).
2. **API & Demo (`src/services/`):**
   - Add `support.list()`, `support.create(...)`, and `admin.updateTicket(...)` to `MenuzaApi`, `supabaseApi.ts`, and `demoApi.ts`.
3. **Owner UI (`src/pages/SupportPage.tsx`, `src/layouts/DashboardLayout.tsx`):**
   - Add **Support** to the owner sidebar with a **Raise a ticket** form (*Subject*, *Category*, *Priority*, *Message*) and a history list showing status badges and admin replies.
4. **Admin UI (`src/pages/AdminTicketsPage.tsx`, `src/layouts/AdminLayout.tsx`):**
   - Add **Tickets** to the admin sidebar with status filters, owner contact info, status selector, and reply box.
5. **Tests:**
   - PGlite RLS tests: verify Owner B cannot read Owner A's tickets, owners cannot self-resolve tickets, and non-`aal2` admins are rejected.
   - React UI tests for ticket creation and admin resolution flows.

---

## 3. Design Decisions

**Built on 31 December 2026** with these answers, which can still be changed:

1. **Directory listing:** opt-in. A published restaurant is listed only after its owner turns on the switch in Settings (`businesses.listed`), and the database enforces it.
2. **Tickets:** one message, a status and one team reply.

Differences from the plan above: the directory function also checks `listed`; the service call is `directory.list()`; and a restaurant can have at most five unfinished tickets.

The questions were:
1. **Directory Listing:** Should all published businesses appear in `/explore` automatically, or should owners have an opt-in/opt-out toggle in Settings?
2. **Ticket Threading:** Start v1 with a single **Status + Admin Reply** workflow (`Open → In Progress → Resolved`), or build full multi-message conversation threads?
