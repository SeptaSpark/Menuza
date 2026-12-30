-- Menuza Lite: tables, constraints, indexes.

create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Seven days, Sunday first. Each day is a list of up to three {open, close} ranges;
-- an empty list means closed. A close time at or before the open time runs past midnight.
create function public.is_valid_opening_hours(h jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  d jsonb;
  r jsonb;
begin
  if h is null or jsonb_typeof(h) <> 'array' or jsonb_array_length(h) <> 7 then
    return false;
  end if;
  for d in select value from jsonb_array_elements(h) loop
    if jsonb_typeof(d) <> 'array' or jsonb_array_length(d) > 3 then
      return false;
    end if;
    for r in select value from jsonb_array_elements(d) loop
      if jsonb_typeof(r) <> 'object'
        or coalesce(r ->> 'open', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        or coalesce(r ->> 'close', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
        return false;
      end if;
    end loop;
  end loop;
  return true;
end $$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  -- One restaurant per account in version 1.
  owner_id uuid not null unique default auth.uid() references public.profiles (id) on delete cascade,
  slug text not null unique
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 50),
  name text not null check (char_length(btrim(name)) between 2 and 80),
  description text not null default '' check (char_length(description) <= 300),
  description_ta text not null default '' check (char_length(description_ta) <= 300),
  address text not null check (char_length(btrim(address)) between 5 and 250),
  phone text not null check (phone ~ '^\+?[0-9][0-9 ()-]{5,19}$'),
  -- International format, digits only, as wa.me expects.
  whatsapp text not null check (whatsapp ~ '^[1-9][0-9]{7,14}$'),
  opening_hours jsonb not null check (public.is_valid_opening_hours(opening_hours)),
  logo_path text check (logo_path ~ ('^' || id::text || '/[a-z0-9-]+\.(webp|jpg|png)$')),
  cover_path text check (cover_path ~ ('^' || id::text || '/[a-z0-9-]+\.(webp|jpg|png)$')),
  default_language text not null default 'en' check (default_language in ('en', 'ta')),
  theme text not null default 'burgundy' check (theme in ('burgundy', 'coffee', 'leaf', 'chilli')),
  -- The restaurant's own colour, used instead of the theme's.
  brand_color text check (brand_color ~ '^#[0-9a-f]{6}$'),
  -- The built-in menu templates the Menuza team lets this restaurant use, by name, and the one in use.
  -- Only admin_set_templates() writes the first. The app knows the names; one it does not know looks like none.
  allowed_templates text[] not null default '{}' check (
    cardinality(allowed_templates) <= 200 and array_position(allowed_templates, null) is null
    and array_to_string(allowed_templates, ',') ~ '^([a-z][a-z0-9-]{1,39}(,[a-z][a-z0-9-]{1,39})*)?$'
    -- No name holds a comma.
    and cardinality(string_to_array(array_to_string(allowed_templates, ','), ',')) = cardinality(allowed_templates)),
  template text,
  constraint businesses_template_allowed check (template is null or template = any (allowed_templates)),
  -- Google's own review and map addresses only, so that a menu cannot lead customers elsewhere.
  -- No share.google, maps.google.com/url or "/..": they can forward to any site.
  google_review_url text not null default '' check (google_review_url = '' or (char_length(google_review_url) <= 300
    and google_review_url ~ '^https://(?!.*/(\.|%2[eE]))(g\.page/|maps\.app\.goo\.gl/|goo\.gl/maps/|maps\.google\.com/(\?|maps[/?]|place/)|search\.google\.com/local/|www\.google\.(com|co\.in)/(maps|search)[/?])[^[:space:]<>"\\]+$')),
  -- Food for functions: not offered, offered beside the normal menu, or the only thing this business does.
  catering text not null default 'off' check (catering in ('off', 'also', 'only')),
  catering_min_guests integer not null default 25 check (catering_min_guests between 1 and 10000),
  catering_notice_days integer not null default 3 check (catering_notice_days between 0 and 90),
  status text not null default 'draft' check (status in ('draft', 'published')),
  -- Set by an administrator. Customers cannot see the menu meanwhile, whatever its status.
  suspended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Addresses a restaurant used before. Printed QR codes hold them, so they keep opening its menu and
-- nobody else can take them. Without a business the restaurant was deleted: such an address opens
-- nothing, but its codes may still be on tables, so it stays taken. Written only by the triggers below.
create table public.business_old_slugs (
  slug text primary key,
  business_id uuid references public.businesses (id) on delete set null,
  created_at timestamptz not null default now()
);
create index business_old_slugs_business_idx on public.business_old_slugs (business_id);

create table public.menu_categories (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name_en text not null check (char_length(btrim(name_en)) between 1 and 60),
  name_ta text not null default '' check (char_length(name_ta) <= 60),
  position integer not null check (position >= 0),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, business_id)
);
create index menu_categories_business_idx on public.menu_categories (business_id, position);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  category_id uuid not null,
  name_en text not null check (char_length(btrim(name_en)) between 1 and 80),
  name_ta text not null default '' check (char_length(name_ta) <= 80),
  description_en text not null default '' check (char_length(description_en) <= 400),
  description_ta text not null default '' check (char_length(description_ta) <= 400),
  price numeric(8, 2) not null check (price >= 0 and price <= 100000),
  -- What one guest at a function pays for this dish, typed by the owner. Null: not offered for catering.
  -- Not used while the business only caters: price is then already per guest.
  guest_price numeric(8, 2) check (guest_price >= 0 and guest_price <= 100000),
  -- False: made only for functions, so it is on the catering menu and never on the restaurant's own.
  on_menu boolean not null default true,
  food_type text not null check (food_type in ('veg', 'non_veg', 'egg')),
  available boolean not null default true,
  image_path text check (image_path ~ ('^' || business_id::text || '/[a-z0-9-]+\.(webp|jpg|png)$')),
  ingredients text not null default '' check (char_length(ingredients) <= 400),
  allergens text not null default '' check (char_length(allergens) <= 200),
  serving_g numeric(7, 1) check (serving_g between 0 and 99999.9),
  calories numeric(7, 1) check (calories between 0 and 99999.9),
  protein_g numeric(7, 1) check (protein_g between 0 and 99999.9),
  carbs_g numeric(7, 1) check (carbs_g between 0 and 99999.9),
  fat_g numeric(7, 1) check (fat_g between 0 and 99999.9),
  fibre_g numeric(7, 1) check (fibre_g between 0 and 99999.9),
  sodium_mg numeric(7, 1) check (sodium_mg between 0 and 99999.9),
  position integer not null check (position >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Every dish is on at least one of the two menus.
  check (on_menu or guest_price is not null),
  unique (id, business_id),
  -- The pair keeps a dish and its category inside the same restaurant.
  -- No cascade: delete_category() decides what happens to the dishes.
  foreign key (category_id, business_id) references public.menu_categories (id, business_id)
);
create index menu_items_business_idx on public.menu_items (business_id, position);
create index menu_items_category_idx on public.menu_items (category_id, business_id);

-- Dishes sold together at one price. A dish listed twice is served twice.
-- The ids are matched with the restaurant's own dishes on reading: a combo with a deleted, hidden or
-- foreign dish is not shown to customers, and the owner is told to correct it.
create table public.menu_combos (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name_en text not null check (char_length(btrim(name_en)) between 1 and 80),
  name_ta text not null default '' check (char_length(name_ta) <= 80),
  price numeric(8, 2) not null check (price >= 0 and price <= 100000),
  item_ids uuid[] not null check (cardinality(item_ids) between 2 and 12 and array_position(item_ids, null) is null),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index menu_combos_business_idx on public.menu_combos (business_id, created_at);

-- Ready-made menus for functions at one price per guest. Dishes are matched on reading, as for combos.
create table public.catering_packages (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name_en text not null check (char_length(btrim(name_en)) between 1 and 80),
  name_ta text not null default '' check (char_length(name_ta) <= 80),
  about_en text not null default '' check (char_length(about_en) <= 300),
  about_ta text not null default '' check (char_length(about_ta) <= 300),
  price numeric(8, 2) not null check (price >= 0 and price <= 100000),
  item_ids uuid[] not null check (cardinality(item_ids) between 2 and 60 and array_position(item_ids, null) is null),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index catering_packages_business_idx on public.catering_packages (business_id, created_at);

-- The Menuza team. Rows are added only in the Supabase SQL editor: the application cannot write here.
create table public.platform_admins (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.restaurant_tables (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  code text not null check (code ~ '^[A-Z0-9]([A-Z0-9-]{0,10}[A-Z0-9])?$'),
  created_at timestamptz not null default now(),
  unique (business_id, code)
);

create table public.analytics_events (
  id bigint generated always as identity primary key,
  business_id uuid not null references public.businesses (id) on delete cascade,
  event_type text not null
    check (event_type in ('menu_open', 'item_view', 'language_select', 'whatsapp_click')),
  item_id uuid,
  language text not null check (language in ('en', 'ta')),
  table_code text,
  created_at timestamptz not null default now(),
  foreign key (item_id, business_id) references public.menu_items (id, business_id)
    on delete set null (item_id)
);
create index analytics_events_business_idx on public.analytics_events (business_id, created_at);
create index analytics_events_item_idx on public.analytics_events (item_id, business_id);

-- Faults the app noticed, one row for each kind. Written only by report_problem().
create table public.app_problems (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('crash', 'service')),
  message text not null check (char_length(message) between 1 and 300),
  page text not null default '' check (char_length(page) <= 120),
  count integer not null default 1,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  unique (kind, message, page)
);

create trigger profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger businesses_updated before update on public.businesses
  for each row execute function public.set_updated_at();
create function public.keep_old_slug() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_slug text;
begin
  if tg_op = 'UPDATE' and new.slug = old.slug then return new; end if;
  -- One change at a time for each address, so that nobody takes one while it is being given up.
  for v_slug in
    select s from unnest(array[new.slug, case when tg_op = 'UPDATE' then old.slug end]) s where s is not null order by s
  loop
    perform pg_advisory_xact_lock(hashtextextended('slug:' || v_slug, 0));
  end loop;
  if exists (select 1 from public.business_old_slugs o where o.slug = new.slug and o.business_id is distinct from new.id) then
    raise exception 'slug is kept for another restaurant' using errcode = '23505';
  end if;
  if tg_op = 'UPDATE' then
    delete from public.business_old_slugs o where o.slug = new.slug;
    -- Otherwise one account could reserve any number of addresses.
    if (select count(*) from public.business_old_slugs o where o.business_id = new.id) >= 10 then
      raise exception 'Too many old addresses' using errcode = 'MZ002';
    end if;
    insert into public.business_old_slugs (slug, business_id) values (old.slug, new.id);
  end if;
  return new;
end $$;
create trigger businesses_keep_old_slug before insert or update of slug on public.businesses
  for each row execute function public.keep_old_slug();

create function public.keep_deleted_slug() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('slug:' || old.slug, 0));
  insert into public.business_old_slugs (slug) values (old.slug) on conflict do nothing;
  return old;
end $$;
create trigger businesses_keep_deleted_slug before delete on public.businesses
  for each row execute function public.keep_deleted_slug();

create trigger menu_categories_updated before update on public.menu_categories
  for each row execute function public.set_updated_at();
create trigger menu_items_updated before update on public.menu_items
  for each row execute function public.set_updated_at();

create trigger menu_combos_updated before update on public.menu_combos
  for each row execute function public.set_updated_at();
create trigger catering_packages_updated before update on public.catering_packages
  for each row execute function public.set_updated_at();

-- New categories and dishes go to the end of the list unless a position is given.
create function public.set_category_position() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.position is null then
    select coalesce(max(c.position) + 1, 0) into new.position
    from public.menu_categories c where c.business_id = new.business_id;
  end if;
  return new;
end $$;
create trigger menu_categories_position before insert on public.menu_categories
  for each row execute function public.set_category_position();

create function public.set_item_position() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.position is null then
    select coalesce(max(i.position) + 1, 0) into new.position
    from public.menu_items i where i.business_id = new.business_id;
  end if;
  return new;
end $$;
create trigger menu_items_position before insert on public.menu_items
  for each row execute function public.set_item_position();

-- Every account gets a profile. Runs as the definer because the sign-up role cannot write here.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
