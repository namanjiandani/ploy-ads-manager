-- R7-1 (#96): an explicit brand kit state, catalog freshness and campaign
-- archive (spec §3.2, §3.3; decisions.md R7 D4, D6, D8).
-- Additive only: code that predates this keeps working.

-- ---------------------------------------------------------------------------
-- Kit state (R7 D8). `draft` until the first Confirm, then `approved` for good.
-- `kit_updated_at` moves on every later save, so a version created before it
-- was made with an older kit (R7 D4).
-- ---------------------------------------------------------------------------
create type public.kit_status as enum ('draft', 'approved');

alter table public.brand_kits
  add column kit_status public.kit_status not null default 'draft',
  add column kit_updated_at timestamptz;

-- Catalog freshness (R7 D6): the last full read of products.json.
alter table public.brands add column catalog_synced_at timestamptz;

-- Campaign archive (R7 D8): null means active.
alter table public.campaigns add column archived_at timestamptz;

-- The brand-wide Approved tab (R7 D7) lists approved ads newest first.
create index ads_approved_idx on public.ads (owner_id, approved_at desc)
  where approved_version_id is not null;

-- ---------------------------------------------------------------------------
-- Backfill existing rows.
-- ---------------------------------------------------------------------------
-- A brand whose setup was confirmed has research_status 'ready'. Brands
-- confirmed before E4 have no confirmed_at; their brand row's updated_at is
-- the closest time we have.
update public.brand_kits k
set kit_status = 'approved',
    confirmed_at = coalesce(k.confirmed_at, b.updated_at)
from public.brands b
where b.id = k.brand_id
  and b.research_status = 'ready';

update public.brand_kits set kit_updated_at = confirmed_at where kit_status = 'approved';

-- The catalog was last read when research upserted the products. The
-- updated_at trigger is off for this one statement: brands.updated_at feeds
-- the Home card's "last activity", and a backfill isn't activity.
alter table public.brands disable trigger set_updated_at;
update public.brands b
set catalog_synced_at = p.synced
from (select brand_id, max(updated_at) as synced from public.products group by brand_id) p
where p.brand_id = b.id;
alter table public.brands enable trigger set_updated_at;
