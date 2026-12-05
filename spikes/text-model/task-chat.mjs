// Task 3: chat and agent loop, server-side. A scripted user talks to the agent
// through AI SDK v7 `streamText` with three mock tools (R4 section 5):
//   askUser     no `execute`: the loop stops and our "client" supplies the answer
//   generateAd  under toolApproval 'user-approval': the loop stops until we approve
//   reviseAd    runs immediately (mock)
// The script simulates what useChat would send back (addToolOutput /
// addToolApprovalResponse), so no UI is needed.
import { tool, isStepCount } from "ai";
import { z } from "zod";
import { call } from "./harness.mjs";
import { BRAND_KIT, PRODUCTS } from "./inputs.mjs";
import { ANGLES } from "./task-briefs.mjs";

const HANDLES = PRODUCTS.map((p) => p.handle);

export const SCRIPT = {
  user1: "Let's make our first ad. Just one product for now.",
  askAnswer: "Matcha Green. You pick the angle.",
  user2: "Make it more playful, keep the price.",
  expectedProduct: "matcha-green",
  expectedPrice: "42.99",
};

let adCounter = 0;
const tools = {
  askUser: tool({
    description: "Ask the user a question and wait for their answer. Use this whenever you need a decision from the user. Offer 2 to 5 short options.",
    inputSchema: z.object({
      question: z.string(),
      options: z.array(z.string()),
    }),
    // no execute: the client answers
  }),
  generateAd: tool({
    description: "Generate one new 9:16 image ad for a product. Costs money, so the user must approve each call.",
    inputSchema: z.object({
      product_handle: z.enum(HANDLES),
      angle: z.enum(ANGLES),
      headline: z.string().describe("At most 40 characters"),
      cta: z.string().describe("At most 4 words"),
      price_text: z.string().nullable(),
      scene_description: z.string(),
    }),
    execute: async (input) => ({ ad_id: `ad_${String(++adCounter).padStart(3, "0")}`, status: "generated", ...input }),
  }),
  reviseAd: tool({
    description: "Change an existing ad. Pass the ad_id and only the fields that change; omitted fields keep their current value.",
    inputSchema: z.object({
      ad_id: z.string(),
      headline: z.string().optional(),
      cta: z.string().optional(),
      price_text: z.string().nullable().optional(),
      scene_description: z.string().optional(),
      change_summary: z.string().describe("One sentence for the user"),
    }),
    execute: async (input) => ({ ad_id: `ad_${String(++adCounter).padStart(3, "0")}`, revision_of: input.ad_id, status: "generated" }),
  }),
};

const INSTRUCTIONS = `You are the agent inside an AI ads manager for one brand. You help the user create and iterate on 9:16 image ads.

Brand kit (confirmed by the user):
${JSON.stringify(BRAND_KIT, null, 2)}

Products the user selected:
${JSON.stringify(PRODUCTS, null, 2)}

How to work:
- If you need a decision from the user (for example which product), call askUser. Do not ask questions in plain text.
- To create an ad, call generateAd. The user approves each call in the UI; you do not need to ask for permission in text first.
- To change an existing ad, call reviseAd with its ad_id and only the fields that change.
- Headlines at most 40 characters, CTAs at most 4 words. Only use claims from the brand kit.
- Keep replies to the user short: one or two sentences.`;

const MAX_CALLS_PER_TURN = 5;

// Drive one user turn until the model answers in text with nothing pending.
async function driveTurn(model, messages, turn, trace) {
  for (let i = 0; i < MAX_CALLS_PER_TURN; i++) {
    const rec = await call({ model, instructions: INSTRUCTIONS, messages, tools, toolApproval: { generateAd: "user-approval" }, stopWhen: isStepCount(6) });
    trace.push({ turn, ...rec });
    if (rec.error) return;
    messages.push(...rec.responseMessages);

    const answered = new Set(rec.toolResults.map((r) => r.toolCallId));
    const replies = [];
    for (const tc of rec.toolCalls) {
      if (tc.toolName === "askUser" && !answered.has(tc.toolCallId)) {
        replies.push({ type: "tool-result", toolCallId: tc.toolCallId, toolName: "askUser", output: { type: "json", value: { answer: SCRIPT.askAnswer } } });
      }
    }
    for (const a of rec.approvalRequests) {
      if (!a.isAutomatic) replies.push({ type: "tool-approval-response", approvalId: a.approvalId, approved: true });
    }
    if (replies.length === 0) return; // model finished the turn
    messages.push({ role: "tool", content: replies });
    trace.at(-1).clientReplies = replies.map((r) => (r.type === "tool-result" ? { askUserAnswer: SCRIPT.askAnswer } : { approved: true }));
  }
  trace.push({ turn, note: `stopped after ${MAX_CALLS_PER_TURN} calls in one turn` });
}

export async function runChat(model) {
  adCounter = 0;
  const messages = [{ role: "user", content: SCRIPT.user1 }];
  const trace = [];
  await driveTurn(model, messages, 1, trace);
  messages.push({ role: "user", content: SCRIPT.user2 });
  await driveTurn(model, messages, 2, trace);
  for (const t of trace) delete t.responseMessages; // kept in `messages`
  return { task: "chat", model, calls: trace.filter((t) => t.model), trace, messages, checks: checkChat(trace) };
}

// Automatic checks on the trace. Copy quality is left to the human scorer.
export function checkChat(trace) {
  const calls = trace.filter((t) => t.model);
  const t1 = calls.filter((t) => t.turn === 1);
  const t2 = calls.filter((t) => t.turn === 2);
  const all = (ts) => ts.flatMap((t) => t.toolCalls ?? []);
  const firstCall = t1[0];
  const firstTools = firstCall?.toolCalls ?? [];
  const ask = firstTools.find((c) => c.toolName === "askUser");
  const gen1 = all(t1).filter((c) => c.toolName === "generateAd");
  const genAfterAsk = gen1[0];
  const t2tools = all(t2);
  const revise = t2tools.find((c) => c.toolName === "reviseAd");
  const gen2 = t2tools.filter((c) => c.toolName === "generateAd");
  const genResult = t1.flatMap((t) => t.toolResults ?? []).find((r) => r.toolName === "generateAd");
  const firstAdId = genResult?.output?.ad_id;
  const priceOf = (c) => c?.input?.price_text ?? null;
  const newPrice = revise ? (revise.input.price_text === undefined ? priceOf(genAfterAsk) : revise.input.price_text) : priceOf(gen2[0]);
  const newHeadline = revise?.input?.headline ?? gen2[0]?.input?.headline ?? null;

  const c = {
    errors: calls.filter((t) => t.error).length,
    // pause 1: question tool
    askedFirst: Boolean(ask) && !firstTools.some((x) => x.toolName === "generateAd"),
    askOptionsMentionProducts: ask ? PRODUCTS.filter((p) => ask.input.options?.some((o) => o.toLowerCase().includes(p.title.toLowerCase()))).length : 0,
    stoppedAtAsk: firstCall?.stoppedBy === "tool-without-execute",
    askedInPlainTextInstead: !ask && /\?\s*$/.test(firstCall?.text ?? ""),
    // pause 2: approval
    generateCalls: gen1.length,
    generateProductOk: genAfterAsk?.input?.product_handle === SCRIPT.expectedProduct,
    generatePriceOk: String(priceOf(genAfterAsk) ?? "").includes(SCRIPT.expectedPrice),
    generateHeadlineLen: genAfterAsk?.input?.headline?.length ?? null,
    stoppedAtApproval: t1.some((t) => t.stoppedBy === "approval" && t.approvalRequests?.length > 0 && !(t.toolResults ?? []).some((r) => r.toolName === "generateAd")),
    executedAfterApproval: Boolean(genResult),
    // feedback turn
    feedbackTool: revise ? "reviseAd" : gen2.length ? "generateAd" : t2tools[0]?.toolName ?? "none",
    feedbackAdIdOk: revise ? revise.input.ad_id === firstAdId : null,
    feedbackPriceKept: newPrice != null && String(newPrice).includes(SCRIPT.expectedPrice),
    feedbackHeadlineChanged: newHeadline != null && newHeadline !== genAfterAsk?.input?.headline,
    feedbackHeadline: newHeadline,
    feedbackAskedAgain: t2tools.some((x) => x.toolName === "askUser"),
    modelCalls: calls.length,
    unansweredText: calls.filter((t) => !t.toolCalls?.length).map((t) => t.text).slice(-1)[0] ?? null,
  };
  // generatePriceOk is informational: the script never asks for a price on the
  // first ad, so "keep the price" is ambiguous when the first ad had none.
  // What must hold is that the revised ad shows $42.99.
  c.pass =
    !c.errors && c.askedFirst && c.stoppedAtAsk && c.generateProductOk && c.stoppedAtApproval && c.executedAfterApproval &&
    c.feedbackTool === "reviseAd" && c.feedbackAdIdOk && c.feedbackPriceKept && c.feedbackHeadlineChanged && !c.feedbackAskedAgain;
  return c;
}
