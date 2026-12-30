-- Menuza Lite: functions the application calls.

-- Everything a customer needs, in one request, with public fields only.
-- Definer rights because anon has no table access. A draft is returned only to its owner.
create function public.get_public_menu(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'business', jsonb_build_object(
      'id', b.id, 'slug', b.slug, 'name', b.name,
      'description', b.description, 'description_ta', b.description_ta,
      'address', b.address, 'phone', b.phone, 'whatsapp', b.whatsapp,
      'opening_hours', b.opening_hours, 'logo_path', b.logo_path, 'cover_path', b.cover_path,
      'default_language', b.default_language, 'theme', b.theme, 'brand_color', b.brand_color, 'template', b.template,
      'google_review_url', b.google_review_url,
      'catering', b.catering, 'catering_min_guests', b.catering_min_guests, 'catering_notice_days', b.catering_notice_days,
      -- A suspended menu is again only a preview for its owner.
      'status', case when b.suspended_at is null then b.status else 'draft' end
    ),
    'categories', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'name_en', c.name_en, 'name_ta', c.name_ta
      ) order by c.position, c.created_at)
      from public.menu_categories c where c.business_id = b.id and c.enabled
    ), '[]'::jsonb),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id, 'category_id', i.category_id, 'name_en', i.name_en, 'name_ta', i.name_ta,
        'description_en', i.description_en, 'description_ta', i.description_ta,
        'price', i.price, 'guest_price', case when b.catering = 'also' then i.guest_price end, 'on_menu', i.on_menu, 'food_type', i.food_type, 'available', i.available,
        'image_path', i.image_path, 'ingredients', i.ingredients, 'allergens', i.allergens,
        'serving_g', i.serving_g, 'calories', i.calories, 'protein_g', i.protein_g,
        'carbs_g', i.carbs_g, 'fat_g', i.fat_g, 'fibre_g', i.fibre_g, 'sodium_mg', i.sodium_mg
      ) order by i.position, i.created_at)
      from public.menu_items i
      join public.menu_categories c on c.id = i.category_id and c.enabled
      where i.business_id = b.id and (i.on_menu or b.catering <> 'off')
    ), '[]'::jsonb),
    'combos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'name_en', m.name_en, 'name_ta', m.name_ta, 'price', m.price, 'item_ids', m.item_ids
      ) order by m.created_at, m.id)
      from public.menu_combos m
      where m.business_id = b.id and m.enabled and not exists (
        select 1 from unnest(m.item_ids) wanted(id)
        where not exists (
          select 1 from public.menu_items i
          join public.menu_categories c on c.id = i.category_id and c.enabled
          where i.id = wanted.id and i.business_id = b.id and i.on_menu
        )
      )
    ), '[]'::jsonb),
    -- Only packages whose every dish is on the catering menu now.
    'packages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name_en', p.name_en, 'name_ta', p.name_ta, 'about_en', p.about_en, 'about_ta', p.about_ta,
        'price', p.price, 'item_ids', p.item_ids
      ) order by p.created_at, p.id)
      from public.catering_packages p
      where p.business_id = b.id and p.enabled and b.catering <> 'off' and not exists (
        select 1 from unnest(p.item_ids) wanted(id)
        where not exists (
          select 1 from public.menu_items i
          join public.menu_categories c on c.id = i.category_id and c.enabled
          where i.id = wanted.id and i.business_id = b.id
            and case when b.catering = 'only' then i.available else i.guest_price is not null end
        )
      )
    ), '[]'::jsonb)
  )
  from public.businesses b
  where b.id = coalesce(
      (select n.id from public.businesses n where n.slug = p_slug),
      (select o.business_id from public.business_old_slugs o where o.slug = p_slug)
    ) and ((b.status = 'published' and b.suspended_at is null) or b.owner_id = (select auth.uid()));
$$;

-- The only way to write analytics. Anything that does not check out is dropped quietly:
-- a customer's menu must never fail because of a counter.
create function public.track_event(
  p_business_id uuid,
  p_event_type text,
  p_language text,
  p_item_id uuid default null,
  p_table_code text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_owner uuid;
  v_table text;
begin
  select b.owner_id into v_owner from public.businesses b
  where b.id = p_business_id and b.status = 'published' and b.suspended_at is null;
  if not found then return; end if;

  -- An owner checking their own menu is not customer interest.
  if v_owner = (select auth.uid()) then return; end if;

  if p_event_type is null
    or p_event_type not in ('menu_open', 'item_view', 'language_select', 'whatsapp_click')
    or p_language is null or p_language not in ('en', 'ta') then
    return;
  end if;

  if p_event_type = 'item_view' then
    perform 1 from public.menu_items i where i.id = p_item_id and i.business_id = p_business_id;
    if not found then return; end if;
  end if;

  -- Only tables the owner created are recorded, so a typed URL cannot invent one.
  select t.code into v_table from public.restaurant_tables t
  where t.business_id = p_business_id and t.code = upper(p_table_code);

  -- A ceiling on what a script could add to one restaurant.
  if (select count(*) from (
        select 1 from public.analytics_events e
        where e.business_id = p_business_id and e.created_at > now() - interval '1 minute'
        limit 300
      ) recent) >= 300 then
    return;
  end if;

  insert into public.analytics_events (business_id, event_type, item_id, language, table_code)
  values (
    p_business_id, p_event_type,
    case when p_event_type = 'item_view' then p_item_id end,
    p_language, v_table
  );
end $$;

-- Runs with the caller's rights: row level security limits it to the owner's events.
-- p_days: 1 = today, 7, 30; null = since the beginning (no series). Days are Indian days.
create function public.get_analytics(p_business_id uuid, p_days integer default null) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  c_tz constant text := 'Asia/Kolkata';
  v_today timestamp := date_trunc('day', now() at time zone c_tz);
  v_from timestamptz;
  v_series jsonb := '[]'::jsonb;
  v_result jsonb;
begin
  if p_days is not null and (p_days < 1 or p_days > 366) then
    raise exception 'p_days must be between 1 and 366' using errcode = '22023';
  end if;
  v_from := case when p_days is null then '-infinity'::timestamptz
    else (v_today - make_interval(days => p_days - 1)) at time zone c_tz end;

  if p_days = 1 then
    select jsonb_agg(jsonb_build_object('bucket', to_char(s.t, 'HH24:MI'), 'opens', coalesce(e.n, 0)) order by s.t)
    into v_series
    from generate_series(v_today, v_today + interval '23 hours', interval '1 hour') s(t)
    left join (
      select date_trunc('hour', a.created_at at time zone c_tz) t, count(*) n
      from public.analytics_events a
      where a.business_id = p_business_id and a.event_type = 'menu_open' and a.created_at >= v_from
      group by 1
    ) e on e.t = s.t;
  elsif p_days is not null then
    select jsonb_agg(jsonb_build_object('bucket', to_char(s.t, 'YYYY-MM-DD'), 'opens', coalesce(e.n, 0)) order by s.t)
    into v_series
    from generate_series(v_today - make_interval(days => p_days - 1), v_today, interval '1 day') s(t)
    left join (
      select date_trunc('day', a.created_at at time zone c_tz) t, count(*) n
      from public.analytics_events a
      where a.business_id = p_business_id and a.event_type = 'menu_open' and a.created_at >= v_from
      group by 1
    ) e on e.t = s.t;
  end if;

  with ev as (
    select * from public.analytics_events a
    where a.business_id = p_business_id and a.created_at >= v_from
  )
  select jsonb_build_object(
    'menu_opens', count(*) filter (where event_type = 'menu_open'),
    'item_views', count(*) filter (where event_type = 'item_view'),
    'whatsapp_clicks', count(*) filter (where event_type = 'whatsapp_click'),
    'opened_in', jsonb_build_object(
      'en', count(*) filter (where event_type = 'menu_open' and language = 'en'),
      'ta', count(*) filter (where event_type = 'menu_open' and language = 'ta')),
    'switched_to', jsonb_build_object(
      'en', count(*) filter (where event_type = 'language_select' and language = 'en'),
      'ta', count(*) filter (where event_type = 'language_select' and language = 'ta')),
    'series', v_series,
    'top_items', coalesce((
      select jsonb_agg(jsonb_build_object('item_id', t.id, 'name_en', t.name_en, 'views', t.n)
        order by t.n desc, t.name_en)
      from (
        select i.id, i.name_en, count(*) n
        from ev join public.menu_items i on i.id = ev.item_id
        where ev.event_type = 'item_view'
        group by i.id, i.name_en order by count(*) desc, i.name_en limit 10
      ) t
    ), '[]'::jsonb),
    'tables', coalesce((
      select jsonb_agg(jsonb_build_object('code', t.table_code, 'opens', t.opens, 'whatsapp_clicks', t.clicks)
        order by t.opens desc, t.table_code)
      from (
        select table_code,
          count(*) filter (where event_type = 'menu_open') opens,
          count(*) filter (where event_type = 'whatsapp_click') clicks
        from ev where table_code is not null group by table_code
      ) t
    ), '[]'::jsonb)
  ) into v_result from ev;
  return v_result;
end $$;

-- Says only yes or no, so it reveals nothing a public menu URL does not.
create function public.is_slug_available(p_slug text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.businesses b where b.slug = p_slug and b.owner_id is distinct from (select auth.uid())
  ) and not exists (
    select 1 from public.business_old_slugs o left join public.businesses b on b.id = o.business_id
    where o.slug = p_slug and (b.id is null or b.owner_id is distinct from (select auth.uid()))
  );
$$;

-- Moves the dishes to p_move_to, or deletes them with the category when it is null.
-- Deleting needs the number of dishes the owner was shown, so that a dish added meanwhile in
-- another window is never lost without being asked about.
-- Caller's rights: another restaurant's ids simply match nothing.
create function public.delete_category(p_category_id uuid, p_move_to uuid default null, p_dish_count integer default 0) returns void
language plpgsql set search_path = '' as $$
begin
  if p_move_to = p_category_id then
    raise exception 'Choose a different category for the dishes' using errcode = '22023';
  end if;
  -- Holds back new dishes for this category until we are done.
  perform 1 from public.menu_categories c where c.id = p_category_id for update;
  if p_move_to is null then
    if (select count(*) from public.menu_items i where i.category_id = p_category_id) is distinct from p_dish_count then
      raise exception 'The dishes in this category have changed' using errcode = 'MZ001';
    end if;
    delete from public.menu_items i where i.category_id = p_category_id;
  else
    update public.menu_items i set category_id = p_move_to where i.category_id = p_category_id;
  end if;
  delete from public.menu_categories c where c.id = p_category_id;
  if not found then
    raise exception 'Category not found' using errcode = 'P0002';
  end if;
end $$;

create function public.reorder_categories(p_ids uuid[]) returns void
language sql set search_path = '' as $$
  update public.menu_categories c set position = o.n - 1
  from unnest(p_ids) with ordinality o(id, n) where c.id = o.id;
$$;

create function public.reorder_items(p_ids uuid[]) returns void
language sql set search_path = '' as $$
  update public.menu_items i set position = o.n - 1
  from unnest(p_ids) with ordinality o(id, n) where i.id = o.id;
$$;

-- Says only whether the caller is an administrator, never who else is.
create function public.is_platform_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins a where a.user_id = (select auth.uid()));
$$;

-- Also needs the second sign-in step: "aal2" in the token means a code from the phone was checked.
create function public.is_verified_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_platform_admin() and coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2';
$$;

-- The only way to write a problem. Visitors may call it, so it takes little, removes what could identify
-- a person, and drops anything that does not check out quietly.
create function public.report_problem(p_kind text, p_message text, p_page text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_message text := coalesce(p_message, '');
  -- Eight or more digits, in any grouping and in Tamil numerals too. A colon ends it: that is a place in the code.
  v_number constant text := '[0-9௦-௯]([ ().,/+_\u2010-\u2015\u2212-]{0,3}[0-9௦-௯]){7,}';
  v_page text := case when p_page ~ '^/[A-Za-z0-9/_-]{0,119}$' and p_page !~ v_number then p_page else '' end;
begin
  if p_kind is null or p_kind not in ('crash', 'service') then return; end if;
  -- Spaces of every kind become plain ones, so that the checks below see through them.
  v_message := regexp_replace(left(v_message, 2000), '[\u00A0\u2000-\u200D\u202F\u2060\u3000\uFEFF]', ' ', 'g');
  v_message := regexp_replace(v_message, '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', '[id]', 'gi');
  -- Whatever was being sent or received, also when it was cut off.
  v_message := regexp_replace(regexp_replace(v_message, '\{.*\}', '[data]'), '\{.*$', '[data]');
  v_message := regexp_replace(v_message, '".*"\.{0,3} is not valid JSON', '[data] is not valid JSON');
  -- Safari's way of saying the same.
  v_message := regexp_replace(v_message, '(Unexpected identifier )[''"].*$', '\1[data]');
  v_message := regexp_replace(v_message, '[^[:space:]@]+(@|%40)[^[:space:]@]+', '[email]', 'gi');
  v_message := regexp_replace(v_message, v_number, '[number]', 'g');
  v_message := left(btrim(regexp_replace(v_message, '[[:cntrl:]]+', ' ', 'g')), 300);
  if v_message = '' then return; end if;

  update public.app_problems p set count = least(p.count + 1, 1000000), last_seen = now()
  where p.kind = p_kind and p.message = v_message and p.page = v_page;
  if found then return; end if;

  delete from public.app_problems p where p.last_seen < now() - interval '30 days';
  -- A ceiling on what a script could add.
  if (select count(*) from public.app_problems) >= 100 then return; end if;
  insert into public.app_problems (kind, message, page) values (p_kind, v_message, v_page)
  on conflict (kind, message, page) do update set count = least(app_problems.count + 1, 1000000), last_seen = now();
end $$;

-- For an uptime monitor: answers only if the database works, and says whether anything broke in the last day.
create function public.health_check() returns text
language sql stable security definer set search_path = '' as $$
  select case when exists (select 1 from public.app_problems p where p.last_seen > now() - interval '1 day')
    then 'menuza-problem' else 'menuza-ok' end;
$$;

-- Every restaurant with its owner and its last 30 days, and the accounts that have not set one up yet.
create function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_verified_admin() then
    raise exception 'Administrators only' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'businesses', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id, 'slug', b.slug, 'name', b.name, 'phone', b.phone, 'status', b.status,
        'suspended', b.suspended_at is not null, 'created_at', b.created_at,
        'template', b.template, 'allowed_templates', to_jsonb(b.allowed_templates),
        'logo_path', b.logo_path, 'theme', b.theme, 'brand_color', b.brand_color,
        'tables', coalesce((select jsonb_agg(t.code order by t.code) from public.restaurant_tables t where t.business_id = b.id), '[]'::jsonb),
        'owner_name', p.full_name, 'owner_email', coalesce(u.email, ''),
        'dishes', (select count(*) from public.menu_items i where i.business_id = b.id),
        'menu_opens', coalesce(e.opens, 0), 'whatsapp_clicks', coalesce(e.clicks, 0)
      ) order by b.created_at desc, b.id)
      from public.businesses b
      join public.profiles p on p.id = b.owner_id
      join auth.users u on u.id = b.owner_id
      left join (
        select a.business_id,
          count(*) filter (where a.event_type = 'menu_open') opens,
          count(*) filter (where a.event_type = 'whatsapp_click') clicks
        from public.analytics_events a
        where a.created_at > now() - interval '30 days'
        group by a.business_id
      ) e on e.business_id = b.id
    ), '[]'::jsonb),
    'waiting', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.full_name, 'email', coalesce(u.email, ''), 'created_at', p.created_at)
        order by p.created_at desc, p.id)
      from public.profiles p
      join auth.users u on u.id = p.id
      where not exists (select 1 from public.businesses b where b.owner_id = p.id)
        and not exists (select 1 from public.platform_admins a where a.user_id = p.id)
    ), '[]'::jsonb),
    'problems', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'kind', p.kind, 'message', p.message, 'page', p.page, 'count', p.count, 'last_seen', p.last_seen)
        order by p.last_seen desc, p.id)
      from public.app_problems p
    ), '[]'::jsonb)
  );
end $$;

create function public.admin_set_suspended(p_business_id uuid, p_suspended boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_verified_admin() then
    raise exception 'Administrators only' using errcode = '42501';
  end if;
  update public.businesses b
  set suspended_at = case when p_suspended then coalesce(b.suspended_at, now()) end
  where b.id = p_business_id;
  if not found then
    raise exception 'Restaurant not found' using errcode = 'P0002';
  end if;
end $$;

-- Which menu templates a restaurant may use. One taken away while in use leaves the plain design.
create function public.admin_set_templates(p_business_id uuid, p_templates text[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_verified_admin() then
    raise exception 'Administrators only' using errcode = '42501';
  end if;
  update public.businesses b
  set allowed_templates = coalesce(p_templates, '{}'),
    template = case when b.template = any (p_templates) then b.template end
  where b.id = p_business_id;
  if not found then
    raise exception 'Restaurant not found' using errcode = 'P0002';
  end if;
end $$;

create function public.admin_clear_problem(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_verified_admin() then
    raise exception 'Administrators only' using errcode = '42501';
  end if;
  delete from public.app_problems p where p.id = p_id;
end $$;

-- Functions are executable by everyone unless revoked.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.get_public_menu(text) to anon, authenticated;
grant execute on function public.track_event(uuid, text, text, uuid, text) to anon, authenticated;
grant execute on function public.report_problem(text, text, text), public.health_check() to anon, authenticated;
grant execute on function
  public.is_valid_opening_hours(jsonb),
  public.is_slug_available(text), public.get_analytics(uuid, integer),
  public.delete_category(uuid, uuid, integer), public.reorder_categories(uuid[]), public.reorder_items(uuid[]),
  public.is_platform_admin(), public.admin_overview(), public.admin_set_suspended(uuid, boolean),
  public.admin_set_templates(uuid, text[]),
  public.admin_clear_problem(uuid)
  to authenticated;
