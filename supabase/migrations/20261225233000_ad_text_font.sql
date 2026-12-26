-- The ad editor's font menu (spec §1.7): the id of a curated font
-- (src/lib/ads/curated-fonts.ts), or null for the brand's own.
-- Additive only: the deployed app keeps working while this is applied.
alter table public.ads
  add column text_font text check (char_length(text_font) <= 40);
