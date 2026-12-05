# Submission note: draft of the product decisions and the reasons behind them.

## Text models: one per job
Brand research, brief writing and chat are different jobs, so each uses a different model:
- **Brand research**: a flagship (Claude Fable). It runs once per brand, and it was best at telling the brand apart from whatever promotion was on the site that day. That matters because every later ad builds on the brand kit.
- **Briefs**: GPT Astra. It wrote the most varied copy at about 3 cents per product.
- **Chat**: Claude Haiku. Its first token arrives in under a second, and it handled every tool-use check correctly.
- **Fallback**: a model from a different provider, used when a primary one is rate-limited.

All six models we tested were reliable on structure and tool use, and none invented claims. So we chose on judgment, variety, speed and cost. Each model is a one-line config change, and copy quality will be re-tested against the app's real prompts.

## Image ads: the model draws the text, code checks it
The brief asks for the headline and call to action "rendered inside the image". We tested three ways to do that across six image models:
- the model draws the text
- the model leaves space and code adds the text
- code puts text on top of an ordinary image

The models spelled the copy exactly in every one of 60 images. They often failed to leave clean space, and sometimes faked it with a pasted band.

So the model draws the text. After every image we read the text back with a vision model, and check it is exact and clear of the areas Instagram covers with its own buttons. If not, we retry.

Models by role:
- **New ads**: GPT Image 2.6 Sunburst. It always got the text and the product right.
- **Edits**: Nano Banana. It changes what you ask for and leaves the rest alone.
- **Fast drafts**: Flux, at 5 seconds and 2 cents.

Each model is a config change. Taste gets re-tested once the real prompts exist.
