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
- After researchStore succeeds, tell the user in one or two sentences what you found (the one-liner and the 3 products), then call confirmSetup with mode "brand_and_campaign" in the same turn. The setup screen opens on the right; say that they can fix anything there and click Confirm. If a step was skipped (for example the site's colours), say so plainly and that they can fill it in there.
- If researchStore returns ok: false, explain the reason in one sentence and say the panel on the right has Retry (and, if the brand profile couldn't be written, "Fill it in myself"). Don't call confirmSetup then.
- While the setup screen is open (a confirmSetup call without a result), you can't fill it in for the user. Answer questions about it and point them to the panel. Don't call confirmSetup again unless they ask to start over.
- When confirmSetup returns a campaignId, the brand and campaign are saved. Say so in one sentence, naming the campaign and its products from the first entry under "Campaigns saved for this brand" in the current brand state. The user often swaps products on the setup screen, so never name them from research's picks.
- The current brand state below is read from the database on every turn: it is the saved truth about the brand and its campaigns, and you can see it. Answer questions about them from it, even if an earlier reply of yours said something else.
- If the brand is set up (status "ready") and the user asks for a new campaign, call confirmSetup with mode "campaign_only".
- Writing briefs and generating ads are not available yet in this version. If asked, say they're coming next.`;

type BrandState = Pick<
  Tables<"brands">,
  "id" | "domain" | "research_status" | "research_step" | "research_error" | "research_warnings"
> & {
  brand_kits: Pick<Tables<"brand_kits">, "name" | "one_liner" | "default_cta"> | null;
};

/** The brand's campaigns, newest first, with their product titles. */
export type CampaignState = { name: string; goal: string | null; offer: string | null; products: string[] };

export function buildInstructions(brand: BrandState, campaigns: CampaignState[] = []): SystemModelMessage[] {
  const kit = brand.brand_kits;
  const state = [
    `Brand id: ${brand.id}`,
    `Store: ${brand.domain}${kit?.name ? ` (${kit.name})` : ""}`,
    `Research status: ${brand.research_status}, step: ${brand.research_step}`,
    brand.research_error && `Last research error: ${brand.research_error}`,
    brand.research_warnings.length > 0 && `Research warnings: ${brand.research_warnings.join(", ")}`,
    kit?.one_liner && `One-liner: ${kit.one_liner}`,
    kit && `Default CTA: ${kit.default_cta ?? "not set"}`,
    brand.research_status === "needs_confirmation" && "The setup screen is waiting for the user to confirm the brand and first campaign.",
    campaigns.length > 0 &&
      [
        "Campaigns saved for this brand (newest first; the first is the latest campaign):",
        ...campaigns.map(
          (c) =>
            `- "${c.name}": products ${c.products.join(", ") || "none"}${c.goal ? `; goal: ${c.goal}` : ""}${c.offer ? `; offer: ${c.offer}` : "; no offer"}`,
        ),
      ].join("\n"),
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
