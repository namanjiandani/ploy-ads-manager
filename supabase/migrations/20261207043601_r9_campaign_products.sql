-- R9 campaign products (docs/research/campaign-products.md D9, spec §3.2).
-- ideas_per_product: how many briefs Write ad ideas makes per product (D5).
-- goal_preset: the optional goal chip the user picked (D6); null = none.
-- added_at: when a product joined the campaign, so "Add products" (D8) can
-- write briefs for the new ones only and the library can order sections.
alter table public.campaigns
  add column ideas_per_product smallint not null default 3
    check (ideas_per_product between 1 and 6),
  add column goal_preset text
    check (goal_preset in ('launch', 'sale', 'seasonal', 'evergreen'));

alter table public.campaign_products
  add column added_at timestamptz not null default now();

update public.campaign_products set added_at = created_at;
