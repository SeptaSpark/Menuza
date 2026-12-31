-- Menuza Lite: the public restaurant directory, and support tickets from owners to the Menuza team.

-- 1. Directory

-- Whether a published restaurant also appears in the directory at /explore. The owner decides.
-- To make the directory opt-in for new restaurants, change this default to false.
alter table public.businesses add column listed boolean not null default true;
grant insert (listed), update (listed) on public.businesses to authenticated;

-- What anyone may see of the restaurants that are open to the public. Definer rights because anon has no
-- table access. No owner id, phone or WhatsApp number: those are on the restaurant's own menu only.
create function public.get_public_directory() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'slug', b.slug, 'name', b.name, 'description', b.description, 'description_ta', b.description_ta,
    'address', b.address, 'opening_hours', b.opening_hours, 'logo_path', b.logo_path, 'cover_path', b.cover_path,
    'theme', b.theme, 'brand_color', b.brand_color, 'catering', b.catering
  ) order by lower(b.name), b.id), '[]'::jsonb)
  from public.businesses b
  where b.status = 'published' and b.suspended_at is null and b.listed;
$$;

-- 2. Support tickets: one message from the owner, a status, and one reply from the team.

create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  subject text not null check (char_length(btrim(subject)) between 3 and 120 and char_length(subject) <= 120),
  category text not null check (category in ('menu', 'qr', 'orders', 'account', 'fault', 'other')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  message text not null check (char_length(btrim(message)) between 10 and 2000 and char_length(message) <= 2000),
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'closed')),
  admin_reply text not null default '' check (char_length(admin_reply) <= 2000),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((resolved_at is not null) = (status in ('resolved', 'closed')))
);
create index support_tickets_business_idx on public.support_tickets (business_id, created_at);
create index support_tickets_owner_idx on public.support_tickets (owner_id);

create trigger support_tickets_updated before update on public.support_tickets
  for each row execute function public.set_updated_at();

-- At most five unfinished tickets for each restaurant, so that one account cannot fill the team's queue.
-- Caller's rights: for another restaurant the count is zero, and the policy below then refuses the row.
create function public.limit_open_tickets() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- One at a time for each restaurant, so that two sent together cannot both be the fifth.
  perform pg_advisory_xact_lock(hashtextextended('ticket:' || new.business_id::text, 0));
  -- Sent again after a lost answer: the primary key refuses it, and the app finds the saved one.
  if exists (select 1 from public.support_tickets t where t.id = new.id) then return new; end if;
  if (select count(*) from public.support_tickets t
      where t.business_id = new.business_id and t.status in ('open', 'in_progress')) >= 5 then
    raise exception 'Too many open tickets' using errcode = 'MZ003';
  end if;
  return new;
end $$;
create trigger support_tickets_limit before insert on public.support_tickets
  for each row execute function public.limit_open_tickets();

revoke all on public.support_tickets from anon, authenticated;
alter table public.support_tickets enable row level security;
-- By column: the status, the reply and the dates are not the owner's to set. Nothing can be changed after sending.
grant select on public.support_tickets to authenticated;
grant insert (id, business_id, subject, category, priority, message) on public.support_tickets to authenticated;

create policy "read own tickets" on public.support_tickets for select to authenticated
  using (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())));
create policy "create own tickets" on public.support_tickets for insert to authenticated
  with check (owner_id = (select auth.uid()) and status = 'open' and admin_reply = ''
    and business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())));

-- The team's answer. A null leaves that part as it is, so that two people do not undo each other's work.
create function public.admin_update_ticket(p_ticket_id uuid, p_status text default null, p_admin_reply text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_result jsonb;
begin
  if not public.is_verified_admin() then
    raise exception 'Administrators only' using errcode = '42501';
  end if;
  update public.support_tickets t
  set status = coalesce(p_status, t.status),
    admin_reply = coalesce(p_admin_reply, t.admin_reply),
    resolved_at = case when coalesce(p_status, t.status) in ('resolved', 'closed') then coalesce(t.resolved_at, now()) end
  where t.id = p_ticket_id
  returning jsonb_build_object('status', t.status, 'admin_reply', t.admin_reply, 'resolved_at', t.resolved_at, 'updated_at', t.updated_at)
  into v_result;
  if not found then
    raise exception 'Ticket not found' using errcode = 'P0002';
  end if;
  return v_result;
end $$;

-- As before, with the tickets: every unfinished one, and the 200 that were finished last.
create or replace function public.admin_overview() returns jsonb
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
    ), '[]'::jsonb),
    'tickets', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'business_id', t.business_id, 'business_name', b.name, 'phone', b.phone,
        'owner_name', p.full_name, 'owner_email', coalesce(u.email, ''),
        'subject', t.subject, 'category', t.category, 'priority', t.priority, 'message', t.message,
        'status', t.status, 'admin_reply', t.admin_reply,
        'resolved_at', t.resolved_at, 'created_at', t.created_at, 'updated_at', t.updated_at
      ) order by t.created_at desc, t.id)
      from (
        select * from public.support_tickets o where o.resolved_at is null
        union all
        (select * from public.support_tickets f where f.resolved_at is not null order by f.resolved_at desc, f.id limit 200)
      ) t
      join public.businesses b on b.id = t.business_id
      join public.profiles p on p.id = t.owner_id
      join auth.users u on u.id = t.owner_id
    ), '[]'::jsonb)
  );
end $$;

-- New functions are executable by everyone unless revoked. admin_overview() keeps the rights it had.
revoke execute on function public.get_public_directory(), public.limit_open_tickets(),
  public.admin_update_ticket(uuid, text, text) from public, anon, authenticated;
grant execute on function public.get_public_directory() to anon, authenticated;
grant execute on function public.admin_update_ticket(uuid, text, text) to authenticated;
