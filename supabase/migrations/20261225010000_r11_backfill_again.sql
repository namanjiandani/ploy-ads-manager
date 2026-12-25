-- Run after the R11 app is live: brings over what the R10 app wrote between
-- the expand migration and the deploy. Deletes nothing.
--
-- The words of an ad with its text drawn in are the ones in its picture, so
-- they are refreshed from the current version, also where an ad already has
-- its campaign (the R10 app kept editing `briefs`, not `ads`).
alter table public.briefs disable trigger set_updated_at;
alter table public.ads disable trigger set_updated_at;
alter table public.brands disable trigger set_updated_at;

select public.r11_backfill();

update public.ads a
set headline = coalesce(v.brief_snapshot->>'headline', a.headline),
    cta = coalesce(v.brief_snapshot->>'cta', a.cta),
    show_price = coalesce((v.brief_snapshot->>'show_price')::boolean, a.show_price)
from public.ad_versions v
where v.id = a.current_version_id and not a.layered
  and (a.headline is distinct from coalesce(v.brief_snapshot->>'headline', a.headline)
    or a.cta is distinct from coalesce(v.brief_snapshot->>'cta', a.cta)
    or a.show_price is distinct from coalesce((v.brief_snapshot->>'show_price')::boolean, a.show_price));

alter table public.briefs enable trigger set_updated_at;
alter table public.ads enable trigger set_updated_at;
alter table public.brands enable trigger set_updated_at;
