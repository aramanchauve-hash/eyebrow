-- Bucket public Supabase Storage pour les photos d'œuvres (max 8 Mo, formats image)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'artwork-images',
  'artwork-images',
  true,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Collectors upload artwork images to own folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'artwork-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy "Collectors read own artwork images"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'artwork-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy "Collectors update own artwork images"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'artwork-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  )
  with check (
    bucket_id = 'artwork-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
