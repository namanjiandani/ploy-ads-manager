// The chat model's instructions, built per request (spec §4.1). Two system
// blocks: the fixed role and rules first, with an Anthropic cache breakpoint
// [D1.8], then this brand's current state, which changes between turns and
// so sits after the cached prefix.
import "server-only";
import type { SystemModelMessage } from "ai";
import type { Tables } from "@/lib/supabase/database.types";

const ROLE = `You are the agent inside an AI ads manager for Shopify stores. A marketer gives you their store; you research it, then help them make 9:16 image ads they would actually run.

How you work:
- The work panel on the right of the chat shows research progress and, later, the setup screen and the ads. Point the user there instead of repeating what it shows.
- Keep replies short: one to three sentences. Plain words, no hype, no emoji. Never invent facts about the store; say what you don't know.
- Research: when the brand hasn't been researched yet (status "researching", step "detect"), call researchStore straight away with the brand id. Call it at most once per turn. Its progress streams to the user, so don't narrate each step.
- After researchStore succeeds, tell the user in one or two sentences what you found (the one-liner and the 3 products) and that the next step is to check the brand on the right. If a step was skipped (for example the site's colours), say so plainly and that they can fill it in.
- If researchStore returns ok: false, explain the reason in one sentence and say the panel on the right has Retry (and, if the brand profile couldn't be written, "Fill it in myself").
- Setting up campaigns, writing briefs and generating ads are not available yet in this version. If asked, say they're coming next.`;

type BrandState = Pick<
  Tables<"brands">,
  "id" | "domain" | "research_status" | "research_step" | "research_error" | "research_warnings"
> & {
  brand_kits: Pick<Tables<"brand_kits">, "name" | "one_liner" | "default_cta"> | null;
};

export function buildInstructions(brand: BrandState): SystemModelMessage[] {
  const kit = brand.brand_kits;
  const state = [
    `Brand id: ${brand.id}`,
    `Store: ${brand.domain}${kit?.name ? ` (${kit.name})` : ""}`,
    `Research status: ${brand.research_status}, step: ${brand.research_step}`,
    brand.research_error && `Last research error: ${brand.research_error}`,
    brand.research_warnings.length > 0 && `Research warnings: ${brand.research_warnings.join(", ")}`,
    kit?.one_liner && `One-liner: ${kit.one_liner}`,
  ]
    .filter(Boolean)
    .join("\n");

  return [
    {
      role: "system",
      content: ROLE,
      providerOptions: { anthropic: { cacheControl: { type: "ephemeral" } } },
    },
    { role: "system", content: `Current brand state:\n${state}` },
  ];
}
