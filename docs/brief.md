## Context

You are building a Ploy feature to generate portrait ad images for ecommerce sites. The user is a marketer at an ecommerce brand that has a store and product photos but no ad creatives yet. Use [www.loopycases.com](https://www.loopycases.com) as an example store while you build. The product takes them from a URL to ads they would actually run.

We are testing product judgment, attention to detail, the ability to build autonomously, and business thinking. Working software that feels good matters more than breadth.

Since anyone can 1-shot a build today, we’re also looking for how you think about what comes after, how you make room for the product, design and code to grow.

You own the product decisions. Where this brief is silent, decide, and explain why in your note.

## What to build

The core loop is research, generate, manage. Make it as agentic as you can: the agent does the work and the user steers.

```mermaid
flowchart LR
  A[URL] --> B[Research<br/>brand + products]
  B --> C[Generate<br/>image ads]
  C --> D[Manage<br/>review, iterate, approve]
  D -->|feedback| C
```

1. Onboard. The user gives a company or product URL. The agent researches the brand (logo, colors, voice, value prop, audience) and pulls real product images and details from the store. Decide what you scrape, what you infer, and what you ask the user. Limiting it to Shopify stores is fine if that makes research easier; say so in your note.
2. Generate. Produce full-screen portrait image ads (9:16, portrait interstitials) built around the store's real product photos, with the headline and call to action rendered inside the image. Use image generation models through Vercel AI Gateway to turn the product images into compelling ads.
3. Manage. Persist the brand kit, campaigns, ads, variants, assets, and their status in Supabase. The user can give feedback, edit, regenerate, and approve.
4. Human in the loop. At least one point where the agent pauses for user input, and one where user feedback changes the next generation.

## Stack

The stack is fixed so we compare like with like. Product and architecture decisions inside it are yours.
Framework: Next.js (App Router), React, Tailwind
Agent + chat UI + image generation: Vercel AI SDK + AI Gateway + AI Elements
Data, auth, files: Supabase (Postgres, Auth, Storage), Auth is optional; a single demo user is fine
Research: Firecrawl (Brand Extractor) or a web search API (Exa, Tavily, Brave)
LLM: Any provider (Vercel AI Gateway recommended)
Hostin: Vercel

Deliverables

* GitHub repo link.
* Deployed URL on Vercel


Evaluation criteria
We score the deployed app first and the code second.

Ad quality: The Ads Manager can generate compelling, high-quality, on brand ads that a company would use in a real ad campaign

Attention to detail: Polished UI, legible on-image text, the product looks like the real one, smooth UX

Product judgment: Sensible scrape vs infer vs ask; a good empty state; tool failures degrade gracefully instead of dead-ending

Autonomy and completeness: What you chose to build works end to end on the deployed URL

Engineering quality: Clear data model, sane server/client split, streaming done right

Creativity and business thinking: The open-ended feature and the reasoning in your note
