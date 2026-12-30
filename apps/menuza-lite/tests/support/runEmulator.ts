import { startSupabaseEmulator } from './supabaseEmulator.ts';

const { url, db } = await startSupabaseEmulator(Number(process.argv[2]));
// Stands in for the SQL editor, the only place where a real administrator can be named.
await db.exec(`
  create function public.test_name_admin() returns trigger language plpgsql security definer set search_path = '' as $$
  begin insert into public.platform_admins (user_id) values (new.id); return new; end $$;
  create trigger zz_test_name_admin after insert on auth.users for each row
    when (new.email like 'admin-%@example.com') execute function public.test_name_admin();
`);
console.log(`Test database ready at ${url}`);
