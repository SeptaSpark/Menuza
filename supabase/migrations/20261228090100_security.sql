-- Menuza Lite: grants and row level security.
-- Supabase grants new public tables to anon and authenticated by default, so start from nothing.

revoke all on public.profiles, public.businesses, public.menu_categories, public.menu_items,
  public.menu_combos, public.catering_packages, public.restaurant_tables, public.analytics_events, public.platform_admins, public.business_old_slugs, public.app_problems from anon, authenticated;

alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.menu_categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.menu_combos enable row level security;
alter table public.catering_packages enable row level security;
alter table public.platform_admins enable row level security;
alter table public.business_old_slugs enable row level security;
alter table public.app_problems enable row level security;
alter table public.restaurant_tables enable row level security;
alter table public.analytics_events enable row level security;

-- anon gets no table access at all: see get_public_menu() and track_event().
grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant select on public.businesses to authenticated;
-- By column, so that an owner cannot lift a suspension. A new column must be added here to be editable.
grant insert (id, owner_id, slug, name, description, description_ta, address, phone, whatsapp, opening_hours, logo_path,
    cover_path, default_language, theme, brand_color, template, google_review_url, status,
    catering, catering_min_guests, catering_notice_days),
  update (owner_id, slug, name, description, description_ta, address, phone, whatsapp, opening_hours, logo_path,
    cover_path, default_language, theme, brand_color, template, google_review_url, status,
    catering, catering_min_guests, catering_notice_days)
  on public.businesses to authenticated;
grant select, insert, update, delete on public.menu_categories to authenticated;
grant select, insert, update, delete on public.menu_items to authenticated;
grant select, insert, update, delete on public.menu_combos to authenticated;
grant select, insert, update, delete on public.catering_packages to authenticated;
grant select, insert, delete on public.restaurant_tables to authenticated;
-- Events are written only by track_event(); owners cannot edit their own numbers.
grant select on public.analytics_events to authenticated;
-- platform_admins, business_old_slugs and app_problems get no grant and no policy: only functions running as the definer use them.

create policy "read own profile" on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "read own business" on public.businesses for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "create own business" on public.businesses for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "update own business" on public.businesses for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- "in (select ...)" is worked out once per query. A function called here would run for every row,
-- which made analytics twenty times slower at 100,000 events.
create policy "manage own categories" on public.menu_categories for all to authenticated
  using (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())))
  with check (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())));
create policy "manage own items" on public.menu_items for all to authenticated
  using (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())))
  with check (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())));
create policy "manage own combos" on public.menu_combos for all to authenticated
  using (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())))
  with check (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())));
create policy "manage own packages" on public.catering_packages for all to authenticated
  using (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())))
  with check (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())));
create policy "manage own tables" on public.restaurant_tables for all to authenticated
  using (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())))
  with check (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())));
create policy "read own analytics" on public.analytics_events for select to authenticated
  using (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())));
