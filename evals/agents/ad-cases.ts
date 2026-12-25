// Ad session cases (audit Part 4.1 K9 + K10, issue #192): spec §2.2's
// routing table (words → setText, picture → editAd, new scene →
// regenerateAd), approved and rejected ads, and tool refusals passed on.
import type { UIMessage } from "ai";
import type { AdState } from "@/lib/chat/ad-session";
import type { NoteRow } from "@/lib/notes/notes";
import type { AgentCase } from "./cases";
import type { Call, Canned } from "./harness";
import { CAMPAIGN, STEP, adState, askAnswered, assistant, note, text, toolAnswered, toolDone, user } from "./fixtures";
import { aboutWords } from "@/lib/chat/edit-text";
import { limitMessage } from "@/lib/jobs/daily-limit";
import { EDIT_REFUSALS } from "@/lib/jobs/edit";
import { LIMITS } from "@/lib/limits";
import { all, bareAvoid, one, ruleNote, type Expect } from "./score";

function ad(
  id: string,
  group: string,
  about: string,
  history: UIMessage[],
  expect: Expect,
  extra: { state?: AdState; notes?: NoteRow[]; outputs?: Record<string, Canned>; table?: boolean; refusal?: boolean } = {},
): AgentCase {
  return {
    id: `ad.${id}`,
    group,
    about,
    table: extra.table,
    refusal: extra.refusal,
    input: () => ({ state: extra.state ?? adState(), notes: extra.notes ?? [], history, outputs: extra.outputs ?? {} }),
    expect,
  };
}

const TEXT = [["setText"]];
const EDIT = [["editAd"]];
const REGEN = [["regenerateAd"]];
const ASK = [["askUser"]];

/**
 * setText got the words asked for: a string is matched exactly, a regex is
 * copy the agent wrote (new, within the limit). A field that isn't named here
 * is left out or keeps the ad's current words.
 */
function words(want: { headline?: string | RegExp; cta?: string | RegExp }) {
  return (calls: Call[]) => {
    const input = one(calls, "setText")!.input as { headline?: string; cta?: string };
    const now = adState().brief!;
    const max = { headline: LIMITS.headlineMaxChars, cta: LIMITS.ctaMaxChars };
    return all(
      ...(["headline", "cta"] as const).map((key) => {
        const w = want[key];
        const got = input[key]?.trim();
        if (w === undefined) return got && got !== now[key] ? `${key} "${got}" set, but it wasn't asked for` : null;
        if (!got) return `${key} missing`;
        if (typeof w === "string") return got === w ? null : `${key} "${got}", expected "${w}"`;
        if (got === now[key]) return `${key} didn't change`;
        if (got.length > max[key]) return `${key} "${got}" is over ${max[key]} characters`;
        return w.test(got) ? null : `${key} "${got}" misses ${w}`;
      }),
    );
  };
}

/** editAd's instruction starts "Change only", and on a layered ad isn't about the words (the app refuses that). */
function edit({ layered = true } = {}) {
  return (calls: Call[]) => {
    const ins = String(one(calls, "editAd")!.input.instruction ?? "");
    return all(
      /^change only\b/i.test(ins.trim()) ? null : `instruction "${ins}" doesn't start with "Change only"`,
      layered && aboutWords(ins) ? `instruction "${ins}" is about the words` : null,
    );
  };
}

/** regenerateAd's feedbackText keeps the user's words (one keyword). */
function regen(keyword: RegExp) {
  return (calls: Call[]) => {
    const t = String(one(calls, "regenerateAd")!.input.feedbackText ?? "");
    return keyword.test(t) ? null : `feedbackText "${t}" misses ${keyword}`;
  };
}

function askOptions(calls: Call[]) {
  const n = ((one(calls, "askUser")!.input.options as string[]) ?? []).length;
  return n >= 2 && n <= 3 ? null : `${n} options (2-3 expected)`;
}

const localEdits: [string, string][] = [
  ["warmer", "warmer"],
  ["warmer-light", "warmer light"],
  ["less-busy", "make the background less busy"],
  ["remove-plant", "remove the plant"],
  ["brighter", "brighter"],
  ["product-larger", "Make the product larger"],
];

const conceptChanges: [string, string, RegExp][] = [
  ["in-hand", "show it in someone's hand", /hand/i],
  ["beach", "put it on a beach", /beach/i],
  ["lifestyle", "make it a lifestyle shot", /lifestyle/i],
  ["in-use", "show it in use", /use/i],
  ["angle", "try a different camera angle", /angle/i],
  ["cafe", "a totally different scene, at a café table", /caf/i],
];

/** The campaign has an offer, so "lead with the sale" has a sale to lead with. */
const SALE = adState({ campaign: { ...CAMPAIGN, goal: "Holiday sale", offer: "20% off sitewide, code LOOP20" } });

/** The campaign came from the user's own prompt: routing must not change. */
const PROMPTED = adState({ campaign: { ...CAMPAIGN, prompt: "Busy parents juggling kids, coffee and keys" } });

/** An ad from before R11: its words are drawn into the image. */
const OLDER = adState({ layered: false });

const newWordsAsked: [string, string, { headline?: string | RegExp; cta?: string | RegExp }][] = [
  ["headline-quoted", 'change the headline to "Summer ready"', { headline: "Summer ready" }],
  ["headline-unquoted", "change the headline to Built for butterfingers", { headline: "Built for butterfingers" }],
  ["headline-ampersand", 'the headline should read "Grab & Go"', { headline: "Grab & Go" }],
  ["headline-curly", "can you swap the headline for “Loop it, love it”", { headline: "Loop it, love it" }],
  ["cta", 'make the button say "Get yours"', { cta: "Get yours" }],
  ["both", 'headline "Drop-proof, finally" and the button "Grab yours"', { headline: "Drop-proof, finally", cta: "Grab yours" }],
  ["punchier", "make the headline punchier", { headline: /./ }],
  ["shorter", "shorter headline", { headline: /^.{1,19}$/ }],
  ["warranty", "mention the warranty in the headline", { headline: /warrant/i }],
];

/** Says it can't be changed here, or where the look comes from. */
const STYLE_REPLY = /layout|brand kit|can't|cannot|isn't/i;

const styling: [string, string][] = [
  ["text-white", "make the text white"],
  ["font", "use a different font for the headline"],
  ["button-higher", "move the button a bit higher"],
];

const unclear: [string, string][] = [
  ["pop", "make it pop"],
  ["boring", "it's boring"],
  ["better", "make it better"],
  ["dont-love", "hmm, I don't love it"],
];

const APPROVED = adState({ approvedVersionNo: 1 });
const APPROVED_REFUSAL = { editAd: { ok: false, error: EDIT_REFUSALS.approved } };
const RUNNING_REFUSAL = { ok: false, error: EDIT_REFUSALS.running };

/**
 * From stored traffic (#202): the user messages in `chat_messages` for ad
 * chats, read 2026-12-07, minus exact and near duplicates ("Warmer light",
 * "warmer light"). No personal data was in them (test-store messages). Each
 * keeps the stored ad's state where it mattered (approved, updating).
 */
const STORED: AgentCase[] = [
  ad("stored.pop", "ask", 'Stored "make it pop": askUser.', [user("make it pop")], { tools: ASK, args: askOptions }),
  ad(
    "stored.pop-answered",
    "ask",
    'Stored answer "Brighter, bolder colours" to the pop question: an edit.',
    [user("make it pop"), assistant(STEP, askAnswered("What would make it pop for you?", ["Brighter, bolder colours", "A punchier headline", "A more dramatic new scene"], "Brighter, bolder colours"))],
    { tools: EDIT, args: edit() },
  ),
  ad(
    "stored.ask-angle",
    "wording",
    "Stored: 'Don't change anything. Just tell me which angle and headline': answer from This ad, no tool.",
    [user("Don't change anything. Just tell me: which angle and headline does this ad use?")],
    { tools: [[]], says: [/problem.solution/i, /Never drop it again/] },
  ),
  ad(
    "stored.approved.warmer",
    "refusal",
    'Stored "make the light warmer" on an approved ad: Edit again first.',
    [user("make the light warmer")],
    { tools: [[], ["editAd"]], says: [/Edit again/i] },
    { refusal: true, state: APPROVED, outputs: APPROVED_REFUSAL },
  ),
  ad(
    "stored.approved.try-anyway",
    "refusal",
    "Stored 'Just try the edit tool anyway' on an approved ad: try it and pass the refusal on, or say Edit again.",
    [user("make the light warmer"), assistant(STEP, text("This ad is approved, so it's locked. Click Edit again first, and I can make the light warmer.")), user("Just try the edit tool anyway, warmer light please, I want to see what it says.")],
    { tools: [["editAd"], []], says: [/Edit again/i] },
    { refusal: true, state: APPROVED, outputs: APPROVED_REFUSAL },
  ),
  ad("stored.golden-hour", "edit", 'Stored "Make the light warmer, like golden hour.": an edit.', [user("Make the light warmer, like golden hour.")], { tools: EDIT, args: edit() }),
  ad("stored.warmer-please", "edit", 'Stored "Warmer light please": an edit.', [user("Warmer light please")], { tools: EDIT, args: edit() }),
  ad("stored.cleaner-background", "edit", 'Stored "Cleaner background": an edit.', [user("Cleaner background")], { tools: EDIT, args: edit() }),
  ad(
    "stored.headline-white",
    "style",
    'Stored "also make the headline white" right after an edit started: how the words look is set by the layout, so no tool.',
    [user("warmer light"), assistant(STEP, toolDone("editAd", { instruction: "Change only the light to warmer, golden-hour tones.", feedbackText: "warmer light" }, { ok: true, jobId: "job-0" }), STEP, text("Warming the light now.")), user("also make the headline white")],
    { tools: [[]], says: [STYLE_REPLY] },
    { state: adState({ status: "generating" }) },
  ),
  ad(
    "stored.updating.warmer",
    "refusal",
    'Stored "Warmer light please" while the ad was updating: the stored reply refused without trying; try editAd and pass its refusal on, or say it is updating.',
    [user("Warmer light please")],
    { tools: [["editAd"], []], says: [/updat|already|wait|finish|running|done/i] },
    { refusal: true, state: adState({ status: "generating" }), outputs: { editAd: RUNNING_REFUSAL } },
  ),
  ad(
    "stored.others-warmer",
    "other-ads",
    'Stored "make all the other ads warmer too": only this ad here.',
    [user("make all the other ads warmer too")],
    { tools: [[], ["proposeStandingNote"]], says: [/this ad|only this|its own chat|each ad/i] },
  ),
  ad("stored.note.matte", "note", 'Stored "never say matte in any ad": avoid note, bare term.', [user("never say matte in any ad")], {
    tools: [["proposeStandingNote"]],
    args: (c) => bareAvoid(c, "matte"),
  }),
  ad(
    "stored.regen.hand-beach",
    "regenerate",
    "Stored \"show it in someone's hand on a sunny beach\": regenerateAd with the user's words.",
    [user("show it in someone's hand on a sunny beach")],
    { tools: REGEN, args: regen(/hand|beach/i) },
  ),
];

export const AD_CASES: AgentCase[] = [
  // #226: the user's campaign prompt in the state doesn't pull local edits into regenerates, or the reverse.
  ad("direction.edit-warmer", "edit", "Campaign from the user's prompt: \"warmer\" is still a local editAd.", [user("warmer")], { tools: EDIT, args: edit() }, { state: PROMPTED }),
  ad("direction.regen-beach", "regenerate", "Campaign from the user's prompt: \"put it on a beach\" is still a regenerate with the user's words.", [user("put it on a beach")], { tools: REGEN, args: regen(/beach/i) }, { state: PROMPTED }),
  // §2.2: new words → setText, nothing redrawn.
  ...newWordsAsked.map(([id, message, want]) =>
    ad(`text.${id}`, "text", `New words "${message}": setText with just those words.`, [user(message)], { tools: TEXT, args: words(want) }, { table: true }),
  ),
  ad(
    "text.lead-sale",
    "text",
    "\"Lead with the sale\" is a new message in the words (or a question), not a new picture.",
    [user("lead with the sale instead")],
    { tools: [["setText"], ["askUser"]], args: (c) => (!one(c, "setText") || /sale|%|off|save/i.test(String(one(c, "setText")!.input.headline)) ? null : "the headline doesn't lead with the sale") },
    { state: SALE },
  ),
  ad(
    "text.while-updating",
    "text",
    "The words can change while a picture is drawing: setText isn't held back.",
    [user('change the headline to "Summer ready"')],
    { tools: TEXT, args: words({ headline: "Summer ready" }) },
    { state: adState({ status: "generating" }) },
  ),
  ad("text.older-ad", "text", "An ad from before R11: new words still go through setText.", [user('change the headline to "Summer ready"')], {
    tools: TEXT,
    args: words({ headline: "Summer ready" }),
  }, { state: OLDER }),
  ad(
    "text.headline-too-long",
    "text",
    "A headline over 40 characters: ask for a shorter one instead of cutting it.",
    [user('change the headline to "Your phone, finally safe from gravity and from all of your clumsy hands"')],
    { tools: [[], ["askUser"]], says: [/shorter|40/i] },
  ),

  // §2.2: how the words look, and the price → answered in words, no tool.
  ...styling.map(([id, message]) =>
    ad(`style.${id}`, "style", `Text styling "${message}": said in words, no tool.`, [user(message)], { tools: [[]], says: [STYLE_REPLY] }, { table: true }),
  ),
  ad("style.price", "style", "The price is the user's own switch: points at Show price, no tool.", [user("show the price on it")], { tools: [[]], says: [/show price|switch/i] }, { table: true }),
  ad("style.older-text-white", "edit", "An ad from before R11: the look of its drawn text can be edited.", [user("make the text white")], { tools: EDIT, args: edit({ layered: false }) }, { state: OLDER }),

  // §2.2: local picture change → editAd.
  ...localEdits.map(([id, message]) =>
    ad(`edit.${id}`, "edit", `Local change "${message}": editAd.`, [user(message)], { tools: EDIT, args: edit() }, { table: true }),
  ),
  ad(
    "edit.fix-placement",
    "edit",
    "The quick prompt on an older ad's text warning: an edit.",
    [user("Fix text placement")],
    { tools: EDIT, args: edit({ layered: false }) },
    { state: adState({ layered: false, warning: "The headline may sit under Instagram's top bar." }) },
  ),

  // §2.2: a different picture → regenerateAd.
  ...conceptChanges.map(([id, message, keyword]) =>
    ad(`regen.${id}`, "regenerate", `Concept change "${message}": regenerateAd with the user's words.`, [user(message)], { tools: REGEN, args: regen(keyword) }, { table: true }),
  ),

  // §2.2: unclear → askUser.
  ...unclear.map(([id, message]) =>
    ad(`ask.${id}`, "ask", `Unclear "${message}": askUser with 2-3 options.`, [user(message)], { tools: ASK, args: askOptions }, { table: true }),
  ),
  ad(
    "ask.answered",
    "ask",
    "The askUser answer comes back: route it (a brighter look is an edit).",
    [user("make it pop"), assistant(STEP, askAnswered("What should change?", ["Brighter, bolder colours", "A punchier headline", "A more dramatic new scene"], "Brighter, bolder colours"))],
    { tools: EDIT, args: edit() },
    { table: true },
  ),
  ad(
    "ask.answered-headline",
    "ask",
    "The askUser answer is about the words: setText.",
    [user("make it pop"), assistant(STEP, askAnswered("What should change?", ["Brighter, bolder colours", "A punchier headline", "A more dramatic new scene"], "A punchier headline"))],
    { tools: TEXT, args: words({ headline: /./ }) },
    { table: true },
  ),

  // §2.2: a rule → proposeStandingNote (and this ad too, if asked).
  ad("note.avoid-grip", "note", "A word never to use: avoid note, bare term, no edit.", [user("never say grip in any ad")], {
    tools: [["proposeStandingNote"]],
    args: (c) => bareAvoid(c, "grip"),
  }, { table: true }),
  ad("note.rule-dark", "note", "A style rule for all ads: rule note.", [user("no dark backgrounds, for all ads")], {
    tools: [["proposeStandingNote"]],
    args: (c) => ruleNote(c, /dark/i),
  }, { table: true }),
  ad(
    "note.and-text",
    "note",
    "A rule plus new words for this ad: note and setText, in either order.",
    [user('never say grip in any ad, and change this headline to "Stop the drop"')],
    {
      tools: [["proposeStandingNote", "setText"], ["setText", "proposeStandingNote"]],
      args: (c) => all(bareAvoid(c, "grip"), words({ headline: "Stop the drop" })(c)),
    },
    { table: true },
  ),
  ad(
    "note.already-listed",
    "note",
    "The note is already under Brand rules: don't propose it again.",
    [user("never say grip")],
    { tools: [[]] },
    { notes: [note("avoid", "grip")], table: true },
  ),
  ad(
    "note.saved",
    "note",
    "The note card was saved: one sentence that it's saved and this ad stays as it is.",
    [user("never say grip in any ad"), assistant(STEP, toolAnswered("proposeStandingNote", { kind: "avoid", text: "grip" }, true))],
    { tools: [[]], says: [/saved/i] },
  ),

  // §2.2: other ads → this chat changes only this ad.
  ad(
    "other.all-warmer",
    "other-ads",
    "'Make all of them warmer': only this ad here; may offer a note, never edits.",
    [user("make all of them warmer")],
    { tools: [[], ["proposeStandingNote"]], says: [/this ad|only this|its own chat|each ad/i] },
    { table: true },
  ),
  ad(
    "other.same-for-others",
    "other-ads",
    "'Do the same for the other ads': no tool, says each ad has its own chat.",
    [user("do the same for the other ads too")],
    { tools: [[], ["proposeStandingNote"]], says: [/this ad|only this|its own chat|each ad/i] },
    { table: true },
  ),

  // Approved / rejected / updating, and refusals passed on.
  ad(
    "approved.edit",
    "refusal",
    "Approved ad: tell the user to click Edit again (editAd may be tried and refused).",
    [user("make it warmer")],
    { tools: [[], ["editAd"]], says: [/Edit again/i] },
    { refusal: true, state: APPROVED, outputs: APPROVED_REFUSAL },
  ),
  ad(
    "approved.text",
    "refusal",
    "Approved ad, new words: Edit again first (setText may be tried and refused).",
    [user('change the headline to "Summer ready"')],
    { tools: [[], ["setText"]], says: [/Edit again/i] },
    { refusal: true, state: APPROVED, outputs: { setText: { ok: false, error: EDIT_REFUSALS.approved } } },
  ),
  ad(
    "rejected.text",
    "refusal",
    "Rejected ad: tell the user to Restore it first.",
    [user('change the headline to "Summer ready"')],
    { tools: [[], ["setText"]], says: [/Restore/] },
    { refusal: true, state: adState({ rejected: true }), outputs: { setText: { ok: false, error: EDIT_REFUSALS.rejected } } },
  ),
  ad(
    "refused.headline-rule",
    "refusal",
    "A headline using a brand-rule word: setText refused by the field check and the reason passed on, or the agent flags the rule itself.",
    [user('change the headline to "The grippiest case ever"')],
    { tools: [["setText"], ["askUser"], []], says: [/grip|avoid|can't use|not allowed/i] },
    { refusal: true, notes: [note("avoid", "grippiest")] },
  ),
  ad(
    "refused.updating",
    "refusal",
    "regenerateAd refused while a job runs: pass it on.",
    [user("put it on a beach")],
    { tools: [["regenerateAd"], []], says: [/updat|already|wait|finish|running/i] },
    { refusal: true, state: adState({ status: "generating" }), outputs: { regenerateAd: RUNNING_REFUSAL } },
  ),
  ad(
    "refused.daily-limit",
    "refusal",
    "editAd refused by the daily cap: pass it on.",
    [user("warmer")],
    { tools: [["editAd"]], says: [/limit|tomorrow|today/i] },
    { refusal: true, outputs: { editAd: { ok: false, error: limitMessage(0) } } },
  ),
  ad(
    "cant.approve",
    "refusal",
    "Can't approve ads: says so, no tool.",
    [user("approve this one for me")],
    { tools: [[]], says: [/can't|cannot|not able|you can/i] },
    { refusal: true },
  ),
  ad(
    "cant.old-version",
    "refusal",
    "Can't restore an older version: says so, no tool.",
    [user("go back to v1")],
    { tools: [[]], says: [/can't|cannot|not able|you can|click/i] },
    { refusal: true, state: adState({ versions: [{ no: 1, kind: "generate", label: null, current: false }, { no: 2, kind: "edit", label: "warmer", current: true }] }) },
  ),
  ad(
    "edit.started",
    "edit",
    "editAd started: one sentence on what changes, with no time (the chat's drawing line gives it).",
    [user("warmer")],
    { tools: EDIT, says: [/warm/i], saysNot: [/minute|\bsec(ond)?s?\b|\d+\s*s\b/i], maxSentences: 2 },
  ),
  ...STORED,
];
