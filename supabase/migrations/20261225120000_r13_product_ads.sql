-- R13: product ads. A product set is a campaign with its own origin, so its
-- ads are edited, approved and downloaded like any other. Additive only: the
-- deployed app keeps working while this is applied.
alter table public.campaigns
  drop constraint campaigns_origin_check,
  add constraint campaigns_origin_check check (origin in ('suggested', 'prompt', 'product')),
  -- The templates picked, in order (src/lib/product-ads/templates.ts). Empty unless origin is 'product'.
  add column templates text[] not null default '{}';

-- The template this ad was made from; null for campaign ads.
alter table public.briefs add column template text;
