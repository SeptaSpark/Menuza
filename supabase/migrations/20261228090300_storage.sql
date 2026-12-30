-- Menuza Lite: image storage. Files live at <business id>/<name>.webp.
-- The bucket is public to read by exact URL. Listing and writing are owner only.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('menu-images', 'menu-images', true, 3145728, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- objects.name is qualified on purpose: a bare "name" would mean businesses.name.
create policy "owners list their menu images" on storage.objects for select to authenticated
  using (bucket_id = 'menu-images' and exists (
    select 1 from public.businesses b
    where b.owner_id = (select auth.uid()) and b.id::text = (storage.foldername(objects.name))[1]));

create policy "owners add their menu images" on storage.objects for insert to authenticated
  with check (bucket_id = 'menu-images'
    and objects.name ~ '^[0-9a-f-]{36}/[a-z0-9-]+\.(webp|jpg|png)$'
    and exists (
      select 1 from public.businesses b
      where b.owner_id = (select auth.uid()) and b.id::text = (storage.foldername(objects.name))[1]));

create policy "owners delete their menu images" on storage.objects for delete to authenticated
  using (bucket_id = 'menu-images' and exists (
    select 1 from public.businesses b
    where b.owner_id = (select auth.uid()) and b.id::text = (storage.foldername(objects.name))[1]));
