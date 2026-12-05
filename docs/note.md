# Submission note: draft of the product decisions and the reasons behind them.

## Text models: one per job
Brand research, brief writing and chat are different jobs, so each uses a different model:
- **Brand research**: a flagship (Claude Fable). It runs once per brand, and it was best at telling the brand apart from whatever promotion was on the site that day. That matters because every later ad builds on the brand kit.
- **Briefs**: GPT Astra. It wrote the most varied copy at about 3 cents per product.
- **Chat**: Claude Haiku. Its first token arrives in under a second, and it handled every tool-use check correctly.
- **Fallback**: a model from a different provider, used when a primary one is rate-limited.

All six models we tested were reliable on structure and tool use, and none invented claims. So we chose on judgment, variety, speed and cost. Each model is a one-line config change, and copy quality will be re-tested against the app's real prompts.
