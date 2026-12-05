-- Public bucket for generated ad images and uploaded assets.
-- Public read means objects are served from a stable URL with no signing.
-- Writes go through the server with the service-role key, so no insert/update
-- policies are needed for anon users.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ad-images',
  'ad-images',
  true,
  10485760, -- 10 MB
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do nothing;
