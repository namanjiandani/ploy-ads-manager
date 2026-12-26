-- #325: the brand's own ad styles, used as templates for product ads. Their id
-- goes into campaigns.templates and briefs.template like a built-in one's.
-- Additive only: the deployed app keeps working while this is applied.
create table public.brand_styles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  brand_id uuid not null references public.brands on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  -- What the model is told. A reference picture is turned into these words.
  description text not null check (char_length(description) between 1 and 600),
  -- The reference picture, shown as the thumbnail. Never sent to the image model.
  image_url text,
  -- Removed styles keep their row: ads made from them still need the name, and Retry the words.
  removed_at timestamptz
);

create index on public.brand_styles (owner_id);
create index on public.brand_styles (brand_id);

alter table public.brand_styles enable row level security;
revoke all on public.brand_styles from anon;
grant select, insert, update, delete on public.brand_styles to authenticated;
grant all on public.brand_styles to service_role;
create policy "owner can select" on public.brand_styles for select to authenticated using ((select auth.uid()) = owner_id);
create policy "owner can insert" on public.brand_styles for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "owner can update" on public.brand_styles for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "owner can delete" on public.brand_styles for delete to authenticated using ((select auth.uid()) = owner_id);
