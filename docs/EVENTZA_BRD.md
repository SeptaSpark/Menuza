# Business Requirements Document (BRD)
## Eventza — Event Vendor Showcase & Instant Estimate Builder Platform

| Field | Details |
|---|---|
| **Document Version** | 1.0 (Production Baseline) |
| **Target Market** | India — starting with Chennai & Tamil Nadu (Weddings, Receptions, Engagements, Birthdays, Corporate Events) |
| **Languages** | English & Tamil (`en` / `ta`, extensible to other regional languages) |
| **Currency** | INR (`₹`) |
| **Architecture Baseline** | Static React + Vite SPA, Supabase (Auth, PostgreSQL + RLS, Storage), Vercel / Cloudflare Pages |

---

## 1. Executive Summary

### 1.1 Problem Statement
Independent event vendors in India (wedding photographers, stage decorators, bridal makeup artists, caterers, and mini-halls) lose high-intent leads daily because their pre-booking workflow is fragmented:
- Customers message *"Rate?"* on Instagram or WhatsApp and receive unstructured text, outdated PDFs, or massive Google Drive links.
- Vendors spend 20–40 minutes manually typing custom quotes for every inquiry, only for ~70% of leads to drop off due to lack of price transparency.
- Families (who make decisions collaboratively with parents and relatives) have no clean way to compare packages, customize add-ons, or share a single structured estimate.

### 1.2 Product Vision
Give every event vendor a **branded, bilingual digital storefront and interactive 3-step estimate builder** accessible via a single link or QR code — with **zero app install for customers** and **WhatsApp as the conversion engine**.

### 1.3 Core Value Proposition
- **For Customers / Families:** Browse real portfolios, check date availability hints, customize packages + add-ons, see an instant approximate estimate, share it with family, and send a structured booking inquiry on WhatsApp in under 60 seconds.
- **For Vendors:** Replace messy Linktree + PDFs with a professional bio link, cut manual quoting time by 80%, track every estimate as a lead in a lightweight CRM, and prove ROI.

---

## 2. Target Personas

| Persona | Profile | Primary Goals | Pain Points |
|---|---|---|---|
| **P1: Customer / Family** | Bride/groom, parents, event host (mobile-first, 85%+ on Android/iOS) | See real work, understand pricing transparently, check date availability, share estimate with family, book on WhatsApp | Forced to DM for prices, confusing package inclusions, no way to customize add-ons |
| **P2: Event Vendor (Owner)** | Studio owner, solo MUA, decorator, catering manager (beachhead: **Wedding Photographers**) | Look premium, get qualified leads with dates & budgets already attached, avoid wasted calls on booked dates | Answering repetitive *"price?"* DMs, losing track of WhatsApp inquiries |
| **P3: Platform Admin** | Internal operations & onboarding team | Onboard vendors quickly with templates, moderate listings, resolve support tickets, monitor platform health | Manual setup overhead, unauthorized access risks |

---

## 3. Business Objectives & KPIs

| Objective | Metric / KPI | Target (90 Days Post-Launch) |
|---|---|---|
| **Vendor Activation** | % of signed-up vendors who publish a storefront with ≥1 package & ≥5 portfolio photos | ≥ 65% within 48 hours |
| **Customer Engagement** | % of storefront visitors who start the Estimate Builder | ≥ 35% |
| **Lead Conversion** | % of completed estimates that trigger a *WhatsApp Inquiry* or *Share with Family* | ≥ 40% |
| **Vendor Retention** | Monthly retention of paying pilot vendors | ≥ 80% |
| **Platform Reliability** | Uptime of public storefronts & database health check | ≥ 99.9% |

---

## 4. Scope Definition

### 4.1 In Scope (v1.0 Production MVP)
1. **Public Vendor Storefront (`/v/:slug`):** Branded portfolio, bilingual bio, reviews link, and categorized event galleries.
2. **Public Vendor Directory (`/explore`):** No-login searchable/filterable listing of published, active vendors.
3. **3-Step Interactive Estimate Builder:** Event Details → Package + Add-ons → Shareable Estimate Card + WhatsApp Inquiry.
4. **Simple Date Availability Blocker:** Vendor marks dates as *Booked* or *Limited*; customers see availability hints.
5. **Vendor Dashboard (`/dashboard/*`):** Onboarding, Portfolio Manager, Packages & Add-ons Manager, Date Blocker, Lead/Quote Inbox (Mini-CRM), Analytics, QR Studio, Support Tickets, and Data Backup ZIP.
6. **Platform Admin Portal (`/admin/*`):** 2FA-protected (`aal2`) vendor management, starter templates, ticket resolution, and fault monitoring.

### 4.2 Out of Scope (Deferred to v2+)
- Online payment gateway / UPI advance collection (handled directly between vendor & customer).
- Automated WhatsApp Business API bot messaging (uses `wa.me` deep links in v1).
- Multi-staff / freelancer sub-accounts with granular permissions.
- Automated GST invoicing & accounting sync.
- Customer user accounts or login walls.

---

## 5. Functional Requirements

### Module A: Public Storefront & Directory (No Login)
| ID | Requirement | Acceptance Criteria |
|---|---|---|
| **FR-101** | **Vendor Storefront (`/v/:slug`)** | Loads published, non-suspended vendor profile (logo, cover, EN/TA bio, address, Instagram/Google Review links) in < 2s on 4G mobile. |
| **FR-102** | **Categorized Portfolio Gallery** | Displays uploaded WebP photos grouped by occasion tags (e.g., *Muhurtham, Reception, Haldi, Corporate*) with lightbox preview. |
| **FR-103** | **Bilingual Toggle (`EN` / `தமிழ்`)** | Switches UI chrome and vendor content between English and Tamil; missing Tamil fields fall back cleanly to English per field. |
| **FR-104** | **Public Directory (`/explore`)** | Lists only `status = 'published' AND suspended_at IS NULL` vendors. Supports search by name/city and filters by Category & City. |
| **FR-105** | **Old Slug Preservation** | Up to 10 previous slugs per vendor redirect/resolve to the same storefront so printed QR cards never break. |

### Module B: 3-Step Interactive Estimate Builder
| ID | Requirement | Acceptance Criteria |
|---|---|---|
| **FR-201** | **Step 1 — Event Details** | Customer selects Occasion, Event Date(s), City/Venue, and Session/Scale (e.g., *Half Day / Full Day / Multi-Day*). |
| **FR-202** | **Date Availability Hint** | Checks vendor's blocked dates; displays *"Date looks open"*, *"Limited slots"*, or *"Marked booked — message to check backup team"* (never blocks inquiry). |
| **FR-203** | **Step 2 — Package & Add-on Selection** | Displays base packages with *Included vs. Excluded* deliverables. Selecting a package + toggling add-ons updates the running total live. |
| **FR-204** | **Step 3 — Itemized Estimate Card** | Shows itemized breakdown, total approximate estimate, and clear disclaimer (*"Approximate estimate — vendor confirms final price & availability"*). |
| **FR-205** | **Share with Family** | Generates a URL encoding selected package, add-ons, date, and occasion so relatives open the exact same pre-filled estimate. |
| **FR-206** | **WhatsApp Booking Inquiry** | Opens `https://wa.me/<vendor_whatsapp>?text=...` with formatted Event Date, Venue, Occasion, Package, Add-ons, Estimated Total, and Customer Notes. Re-validates live prices before opening. |

### Module C: Vendor Dashboard (`/dashboard/*`)
| ID | Requirement | Acceptance Criteria |
|---|---|---|
| **FR-301** | **Onboarding & Profile** | Guided setup for brand name, slug availability check, category, city, WhatsApp number, logo/cover upload, and custom `#rrggbb` brand color (auto-darkened for ≥4.5:1 text contrast). |
| **FR-302** | **Packages & Add-ons CRUD** | Create/edit/reorder/hide packages (base price, deliverables list, cover photo) and add-ons (unit price, quantity/toggle). |
| **FR-303** | **Date Blocker Calendar** | Monthly calendar where vendor taps any date to cycle `Available` → `Limited` → `Booked`. |
| **FR-304** | **Lead & Quote Inbox (CRM Lite)** | Records every completed estimate / WhatsApp click (Event Date, Occasion, Package, Add-ons, Estimated Value). Vendor can update lead status (`New`, `Quoted`, `Advance Paid`, `Lost`, `Completed`) and add private notes. |
| **FR-305** | **Analytics** | Real SQL-aggregated metrics (last 1 / 7 / 30 days): storefront opens, estimate starts, WhatsApp inquiries, total inquiry pipeline value (`₹`), top packages, and language split. Zero synthetic/mocked data in production. |
| **FR-306** | **QR & Bio Link Studio** | Generates studio QR codes (upright cards, round stickers, table/expo tents) in PNG, A4 PDF, and print-shop PDF formats. |
| **FR-307** | **Support Tickets** | Vendor can submit support tickets (*Subject, Category, Priority, Description*) and view status + admin replies. |
| **FR-308** | **Data Backup Export** | One-click ZIP export of all vendor packages, add-ons, leads, and portfolio images. |

### Module D: Platform Admin Portal (`/admin/*`)
| ID | Requirement | Acceptance Criteria |
|---|---|---|
| **FR-401** | **2FA Enforcement (`aal2`)** | Admin routes and RPCs verify both `platform_admins` membership and `aal2` authenticator session; password alone is rejected by PostgreSQL. |
| **FR-402** | **Vendor Management** | List all vendors with owner contact, status, 30-day opens, and inquiry counts; pause/unpause any storefront. |
| **FR-403** | **Industry Starter Templates** | Assign curated starter packages & visual themes per vendor category (e.g., *Wedding Photography*, *Stage Decor*, *Bridal MUA*). |
| **FR-404** | **CRM Support Queue** | Filter vendor tickets by status (`open`, `in_progress`, `resolved`, `closed`), post replies, and update resolution status. |
| **FR-405** | **Fault & Health Monitoring** | `health_check()` RPC for external uptime monitors; `/admin/problems` aggregates sanitized client-side errors. |

---

## 6. Non-Functional Requirements (NFRs)

| Category | Requirement |
|---|---|
| **Mobile-First & Responsive** | Every customer and vendor screen must operate cleanly from `320px` (budget Android) to `1280px+` desktop with zero horizontal overflow and ≥ `44×44px` tap targets. |
| **Performance** | Customer storefront JS bundle isolated from dashboard/admin code via route-level code splitting. All uploaded images resized & re-encoded to WebP client-side (≤ 3 MB, stripping EXIF/GPS metadata). |
| **Security** | Zero direct table access for `anon`; strict PostgreSQL Row-Level Security (`owner_id = auth.uid()`) on all vendor tables; strict CSP headers (`frame-ancestors 'self'`); no user-uploaded HTML/CSS; URL allowlists for Google Review & social links. |
| **Accessibility** | Keyboard-navigable controls, visible focus rings, `prefers-reduced-motion` support, and WCAG AA (≥ 4.5:1) color contrast even with custom vendor brand colors. |
| **Privacy** | Anonymous customer analytics track only storefront, event type, timestamp, package/source tag, and language — no IP addresses, device fingerprints, or PII stored in analytics. |

---

## 7. Data & Security Architecture Overview

```
Browser (React 19 + TypeScript + Vite)
   │
   ├── Public Routes (/explore, /v/:slug, /v/:slug/estimate)
   │      └── Calls SECURITY DEFINER RPCs only:
   │            • get_public_directory()
   │            • get_public_vendor(p_slug)
   │            • submit_estimate_lead(...) / track_event(...)
   │
   ├── Vendor Dashboard (/dashboard/*)
   │      └── Supabase Auth (JWT) + PostgREST with RLS (owner_id = auth.uid())
   │            • vendors, portfolio_items, packages, addons,
   │              blocked_dates, estimate_leads, support_tickets
   │
   └── Platform Admin (/admin/*)
          └── Supabase Auth (aal2 MFA) + admin_* SECURITY DEFINER RPCs
                • platform_admins table inaccessible to PostgREST
```

---

## 8. Monetization & Pilot Go-To-Market (GTM)

### 8.1 Pricing Tiers (Post-Pilot)
| Plan | Price | Target | Includes |
|---|---|---|---|
| **Starter** | ₹499 / month (or ₹4,999 / year) | Solo MUAs, freelance photographers | Branded page, 50 portfolio photos, Estimate Builder, WhatsApp inquiries, QR Studio |
| **Studio Pro** | ₹999 / month (or ₹9,999 / year) | Established studios, decorators, caterers | Unlimited portfolio photos, Date Blocker, Lead CRM pipeline, Priority support, Custom templates |

### 8.2 Pilot Launch Strategy (First 10 Paying Vendors)
1. **Beachhead:** Target **30–50 Chennai Wedding Photographers** active on Instagram (5k–50k followers).
2. **Concierge Demo Pitch:** Pre-build 5–10 live demo storefronts using their public branding + sample packages, and DM them their live `/v/studio-name` link to test on their own phone.
3. **Paid Pilot Offer:** Offer a **90-day Founder Pilot at ₹999 total** (locks in ₹499/mo forever) — charging a small upfront fee validates real willingness to pay.
4. **Infrastructure Readiness:** Upgrade Supabase to Pro ($25/mo) and configure custom transactional SMTP (Resend) before external vendor onboarding.

---

## 9. Risks & Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Vendors don't update booked dates | Customers see stale availability | Frame availability as a soft hint (*"Check date on WhatsApp"*); send optional weekly reminder |
| Fake/spam estimate leads | Clutters vendor Lead CRM | Rate-limit anonymous RPCs per storefront; mark WhatsApp-clicked leads separately from unsubmitted estimates |
| Free-tier Supabase auto-pause | Live QR links stop working | Upgrade to Supabase Pro + 5-minute `health_check` uptime alert before any vendor prints QRs |
| Price mismatch during vendor negotiation | Customer confusion | Explicitly label all quotes *"Approximate estimate — final price confirmed by vendor on WhatsApp"* |

---

## 10. Open Decisions for Sign-Off
1. **Product Name & Domain:** **Eventza** (selected; finalize domain e.g. `eventza.in` / `eventza.app` before printing QR collateral).
2. **Directory Visibility:** Should every published vendor appear in `/explore` automatically, or include an opt-out toggle in Settings?
3. **Lead Capture Mode:** Should Step 3 allow optional customer Name + Phone entry before WhatsApp redirect, or go straight to WhatsApp with zero form friction?
