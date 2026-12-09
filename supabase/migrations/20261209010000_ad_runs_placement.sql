-- ad_runs.placement (#231): where the run's ads will run, which sets the
-- image layout, the OCR safe band and the warning wording (spec §6.3).
-- 'website' (the default: a 9:16 ad on the brand's own product, collection
-- or landing pages, clean 6% margins) or 'instagram' (Meta Stories and
-- Reels, with Instagram's top bar, bottom buttons and side rail kept clear).
--
-- Additive, with a default: existing runs become website runs. Push this
-- before deploying code that selects it (jobs and the ad drawer read it).

alter table public.ad_runs
  add column if not exists placement text not null default 'website';

alter table public.ad_runs
  drop constraint if exists ad_runs_placement_check;
alter table public.ad_runs
  add constraint ad_runs_placement_check check (placement in ('website', 'instagram'));
