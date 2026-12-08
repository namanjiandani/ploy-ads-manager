-- ad_runs.direction (#226, audit finding 7): the marketer's own words about
-- what they want from a run's briefs ("lean into the coffee-shop vibe"),
-- saved when writeBriefs gets them, so later rewrites (the run chat's
-- reviseBriefs, the editor's Rewrite, an ad's regenerate), a new set of
-- briefs and the ad chat still see them. Null: none given.
--
-- Additive and nullable: code that doesn't read it is unaffected. Push this
-- before deploying code that selects it.

alter table public.ad_runs add column if not exists direction text;
