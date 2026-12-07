-- R10 contract (spec §3.6, R10 D11): the last step of expand, then contract.
-- Applied after r10/brand-product-ad merges to main and that code is live,
-- so nothing deployed still reads or writes what this drops.

-- ---------------------------------------------------------------------------
-- 1. Backfill again: rows the campaign app wrote after the expand migration.
--    The updated_at trigger is off, as in expand: nothing changed for the user.
-- ---------------------------------------------------------------------------
alter table public.briefs disable trigger set_updated_at;
alter table public.ads disable trigger set_updated_at;
select public.r10_backfill();
alter table public.briefs enable trigger set_updated_at;
alter table public.ads enable trigger set_updated_at;

-- ---------------------------------------------------------------------------
-- 2. Notes are brand-wide (R10 D6). A campaign note already lives on as its
--    runs' rules (the backfill copied it); the note itself is archived.
-- ---------------------------------------------------------------------------
update public.standing_notes
set status = 'archived'
where campaign_id is not null and status = 'active';

alter table public.standing_notes drop column campaign_id;

-- ---------------------------------------------------------------------------
-- 3. Every brief and ad belongs to a run and a brand; all feedback to a brand.
-- ---------------------------------------------------------------------------
alter table public.briefs
  alter column brand_id set not null,
  alter column run_id set not null;

alter table public.ads
  alter column brand_id set not null,
  alter column run_id set not null;

alter table public.feedback
  alter column brand_id set not null;

-- ---------------------------------------------------------------------------
-- 4. Chats: only run and ad sessions (R10 D2). The legacy brand chats go,
--    with their messages (chat_messages cascades).
-- ---------------------------------------------------------------------------
delete from public.chats where run_id is null and ad_id is null;

drop index public.chats_legacy_brand_idx;

alter table public.chats
  drop constraint chats_one_subject,
  add constraint chats_one_subject check (num_nonnulls(run_id, ad_id) = 1);

-- ---------------------------------------------------------------------------
-- 5. Campaigns go (R10 D1). Their indexes, policies and triggers go with them.
-- ---------------------------------------------------------------------------
alter table public.briefs drop column campaign_id;
alter table public.ads drop column campaign_id;
alter table public.feedback drop column campaign_id;

drop table public.campaign_products;
drop table public.campaigns;

drop function public.r10_backfill();
