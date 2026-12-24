-- Chat calls answered by the chat model were stored under the Gateway's
-- spelling of its name, so each looked like a fallback (#288). Apply once the
-- code fix is live, or the old code keeps adding such rows. Safe to run again.
update public.ai_calls
set model = 'anthropic/claude-haiku-5.5'
where model = 'claude-haiku-5-5'
  and model_requested = 'anthropic/claude-haiku-5.5'
  and skill in ('run_agent', 'ad_agent');
