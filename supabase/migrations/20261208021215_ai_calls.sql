-- ai_calls (spec §3.2, #194): one row per model call. Research, brief writing
-- and rewrites, OCR, image generate and edit, and every step of a run or ad
-- session turn. Written by the server with the secret key after the call
-- (never on the user's path); the owner can read their rows.
--
-- Subject ids are `on delete set null`, not cascade: deleting a run or an ad
-- keeps what it cost. Deleting the user removes everything.

create table public.ai_calls (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),

  -- What was called: the skill (research, briefs, brief_rewrite, ocr,
  -- image_generate, image_edit, run_agent, ad_agent), the version of its
  -- prompt (src/lib/ai/prompt-versions.ts), the model the code asked for and
  -- the model that answered (different after a fallback).
  skill text not null,
  prompt_version text not null,
  model_requested text not null,
  model text not null,
  -- Gateway routing (the provider that served it) and generation id, when reported.
  provider text,
  generation_id text,
  -- Session turns: the step number within the turn (0 first).
  step int,

  -- Trace ids: what the call was for.
  brand_id uuid references public.brands on delete set null,
  run_id uuid references public.ad_runs on delete set null,
  ad_id uuid references public.ads on delete set null,
  job_id uuid references public.jobs on delete set null,
  chat_id uuid references public.chats on delete set null,

  -- Usage. Null when the provider didn't report it (or the call failed).
  input_tokens int,
  output_tokens int,
  cached_input_tokens int,
  cache_write_tokens int,
  cost_usd numeric(12, 6),
  ms int not null,

  ok boolean not null,
  error text
);

create index on public.ai_calls (owner_id, created_at desc);
create index on public.ai_calls (brand_id);
create index on public.ai_calls (run_id);
create index on public.ai_calls (ad_id);
create index on public.ai_calls (job_id);
create index on public.ai_calls (chat_id);

-- RLS (§3.5): the owner reads their rows. No insert, update or delete for
-- `authenticated`: rows are written only by the server's secret-key client,
-- so a browser can't forge or erase telemetry.
alter table public.ai_calls enable row level security;
revoke all on public.ai_calls from anon;
revoke all on public.ai_calls from authenticated;
grant select on public.ai_calls to authenticated;
grant all on public.ai_calls to service_role;
create policy "owner can select" on public.ai_calls
  for select to authenticated using ((select auth.uid()) = owner_id);
