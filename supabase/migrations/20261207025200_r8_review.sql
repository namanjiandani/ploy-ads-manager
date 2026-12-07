-- R8: reviewing a campaign (docs/research/campaign-flow-ux.md, R8 D1, D5).
-- Additive only: two nullable columns and a check. No backfill needed.

-- R8 D1: Reject is a soft state, cleared by Restore. Never with an approval.
alter table public.ads
  add column rejected_at timestamptz,
  add constraint ads_not_rejected_and_approved check (rejected_at is null or approved_version_id is null);

-- R8 D5: Remove from campaign unlinks a product; Undo clears it.
alter table public.campaign_products
  add column removed_at timestamptz;
