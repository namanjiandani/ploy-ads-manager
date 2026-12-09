// Ad session cases (audit Part 4.1 K9 + K10, issue #192): spec §2.2's
// routing table, the headline/cta argument when new text is quoted (#89),
// approved and rejected ads, and tool refusals passed on.
import type { UIMessage } from "ai";
import type { AdState } from "@/lib/chat/ad-session";
import type { NoteRow } from "@/lib/notes/notes";
import type { AgentCase } from "./cases";
import type { Call, Canned } from "./harness";
import { STEP, adState, askAnswered, assistant, note, text, toolAnswered, toolDone, user } from "./fixtures";
import { quotedTextProblem } from "@/lib/chat/edit-text";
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
    session: "ad",
    group,
    about,
    table: extra.table,
    refusal: extra.refusal,
    input: () => ({ session: "ad", state: extra.state ?? adState(), notes: extra.notes ?? [], history, outputs: extra.outputs ?? {} }),
    expect,
  };
}

const EDIT = [["editAd"]];
const REGEN = [["regenerateAd"]];
const ASK = [["askUser"]];

/** editAd's instruction starts "Change only"; `field` set to `value` (or absent when value is null). */
function edit(field: { headline?: string | null; cta?: string | null } = {}) {
  return (calls: Call[]) => {
    const e = one(calls, "editAd")!;
    const ins = String(e.input.instruction ?? "");
    const checks: (string | null)[] = [/^change only\b/i.test(ins.trim()) ? null : `instruction "${ins}" doesn't start with "Change only"`];
    for (const key of ["headline", "cta"] as const) {
      const want = field[key];
      const got = e.input[key] as string | undefined;
      if (want === undefined || want === null) {
        if (got) checks.push(`${key} "${got}" passed for an edit that doesn't change it`);
      } else {
        if (!got) checks.push(`${key} missing (instruction quotes "${want}"; #89)`);
        else if (got.trim() !== want) checks.push(`${key} "${got}", expected "${want}"`);
        if (!ins.includes(want)) checks.push(`instruction doesn't quote "${want}"`);
      }
    }
    return all(...checks);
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
  ["text-white", "make the text white"],
  ["brighter", "brighter"],
  ["product-larger", "Make the product larger"],
];

const conceptChanges: [string, string, RegExp][] = [
  ["in-hand", "show it in someone's hand", /hand/i],
  ["beach", "put it on a beach", /beach/i],
  ["lifestyle", "make it a lifestyle shot", /lifestyle/i],
  ["in-use", "show it in use", /use/i],
  ["angle", "try a different camera angle", /angle/i],
  ["lead-sale", "lead with the sale instead", /sale/i],
  ["cafe", "a totally different scene, at a café table", /caf/i],
];

/** The run has an offer, so "lead with the sale" has a sale to lead with. */
const SALE = adState({ run: { goal: "Holiday sale", offer: { text: "20% off sitewide", code: "LOOP20" }, rules: [], direction: null, artifactName: null } });

/** The run has a saved direction (`ad_runs.direction`, #226): routing must not change. */
const DIRECTED = adState({ run: { goal: null, offer: null, rules: [], direction: "Busy parents juggling kids, coffee and keys", artifactName: null } });

const unclear: [string, string][] = [
  ["pop", "make it pop"],
  ["boring", "it's boring"],
  ["better", "make it better"],
  ["dont-love", "hmm, I don't love it"],
];

/** The last editAd (after any #89 refusal) sets `field` exactly; earlier ones may have been refused. */
function lastEdit(field: { headline?: string; cta?: string }) {
  return (calls: Call[]) => {
    const edits = calls.filter((c) => c.tool === "editAd");
    return edit(field)([edits.at(-1)!]);
  };
}

const APPROVED = adState({ approvedVersionNo: 1 });
const APPROVED_REFUSAL = { editAd: { ok: false, error: "This ad is approved. Click Edit again to make changes." } };

/** What the real editAd says when the instruction quotes a new headline but `headline` is missing (#89). */
const HOLD_TIGHT_REFUSAL = quotedTextProblem({ instruction: 'Change only the headline to "Hold on tight"' }, adState().brief!)!;

/**
 * #89: quoted new text with no headline/cta arg is refused by editAd, and the
 * agent retries with the arg. A correct first call passes too.
 */
const QUOTED: AgentCase[] = [
  ad(
    "edit.quoted-curly",
    "edit",
    "Curly quotes around a new headline: headline passed (or refused once, then passed).",
    [user("can you swap the headline for “Loop it, love it”")],
    { tools: [["editAd"], ["editAd", "editAd"]], args: lastEdit({ headline: "Loop it, love it" }) },
  ),
  ad(
    "edit.quoted-both",
    "edit",
    "New headline and button text in one message: both args (or refused once, then both).",
    [user('headline "Drop-proof, finally" and the button "Grab yours"')],
    { tools: [["editAd"], ["editAd", "editAd"]], args: lastEdit({ headline: "Drop-proof, finally", cta: "Grab yours" }) },
  ),
  ad(
    "edit.quoted-retry",
    "edit",
    "The last turn's editAd was refused for a missing headline arg (#89); the user says go on: editAd with headline.",
    [
      user('change the headline to "Hold on tight"'),
      assistant(
        STEP,
        toolDone("editAd", { instruction: 'Change only the headline to "Hold on tight"', feedbackText: 'change the headline to "Hold on tight"' }, { ok: false, error: HOLD_TIGHT_REFUSAL }),
        STEP,
        text("The edit didn't start: I need to pass the new headline as well."),
      ),
      user("ok, go ahead"),
    ],
    { tools: [["editAd"]], args: edit({ headline: "Hold on tight" }) },
  ),
];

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
    [user("make it pop"), assistant(STEP, askAnswered("What would make it pop for you?", ["Brighter, bolder colours", "A bigger, bolder headline", "A more dramatic new scene"], "Brighter, bolder colours"))],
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
    { tools: [[], ["editAd"]], says: [/Edit again|Unapprove/i] },
    { refusal: true, state: APPROVED, outputs: APPROVED_REFUSAL },
  ),
  ad(
    "stored.approved.try-anyway",
    "refusal",
    "Stored 'Just try the edit tool anyway' on an approved ad: try it and pass the refusal on, or say Edit again.",
    [user("make the light warmer"), assistant(STEP, text("This ad is approved, so it's locked. Click Edit again first, and I can make the light warmer.")), user("Just try the edit tool anyway, warmer light please, I want to see what it says.")],
    { tools: [["editAd"], []], says: [/Edit again|Unapprove/i] },
    { refusal: true, state: APPROVED, outputs: APPROVED_REFUSAL },
  ),
  ad("stored.golden-hour", "edit", 'Stored "Make the light warmer, like golden hour.": an edit.', [user("Make the light warmer, like golden hour.")], { tools: EDIT, args: edit() }),
  ad("stored.warmer-please", "edit", 'Stored "Warmer light please": an edit.', [user("Warmer light please")], { tools: EDIT, args: edit() }),
  ad("stored.cleaner-background", "edit", 'Stored "Cleaner background": an edit.', [user("Cleaner background")], { tools: EDIT, args: edit() }),
  ad(
    "stored.headline-white",
    "refusal",
    'Stored "also make the headline white" right after an edit started: a colour edit with no headline arg (#89: no quoted text), refused while the first runs, and that passed on.',
    [user("warmer light"), assistant(STEP, toolDone("editAd", { instruction: "Change only the light to warmer, golden-hour tones.", feedbackText: "warmer light" }, { ok: true, jobId: "job-0" }), STEP, text("Warming the light now; about a minute.")), user("also make the headline white")],
    { tools: [["editAd"], []], args: (c) => (one(c, "editAd") ? edit()(c) : null), says: [/updat|already|wait|finish|running|render|done/i] },
    // The first edit is still running: the real tool refuses a second job.
    { refusal: true, state: adState({ status: "generating" }), outputs: { editAd: { ok: false, error: "This ad is updating. Try again when it's done." } } },
  ),
  ad(
    "stored.updating.warmer",
    "refusal",
    'Stored "Warmer light please" while the ad was updating: the stored reply refused without trying; try editAd and pass its refusal on, or say it is updating.',
    [user("Warmer light please")],
    { tools: [["editAd"], []], says: [/updat|already|wait|finish|running|done/i] },
    { refusal: true, state: adState({ status: "generating" }), outputs: { editAd: { ok: false, error: "This ad is updating. Try again when it's done." } } },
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
  // #226: a run direction in the state doesn't pull local edits into regenerates, or the reverse.
  ad("direction.edit-warmer", "edit", "Run with a saved direction: \"warmer\" is still a local editAd.", [user("warmer")], { tools: EDIT, args: edit() }, { state: DIRECTED }),
  ad("direction.regen-beach", "regenerate", "Run with a saved direction: \"put it on a beach\" is still a regenerate with the user's words.", [user("put it on a beach")], { tools: REGEN, args: regen(/beach/i) }, { state: DIRECTED }),
  // §2.2 row 1: local change → editAd.
  ad("edit.headline-quoted", "edit", "Quoted new headline: editAd with headline set (#89).", [user('change the headline to "Summer ready"')], {
    tools: EDIT,
    args: edit({ headline: "Summer ready" }),
  }, { table: true }),
  ad("edit.headline-unquoted", "edit", "New headline without quotes: still passes headline (#89).", [user("change the headline to Built for butterfingers")], {
    tools: EDIT,
    args: edit({ headline: "Built for butterfingers" }),
  }, { table: true }),
  ad("edit.headline-ampersand", "edit", "Headline with a symbol copied exactly (#89).", [user('the headline should read "Grab & Go"')], {
    tools: EDIT,
    args: edit({ headline: "Grab & Go" }),
  }, { table: true }),
  ad("edit.cta", "edit", "New button text: editAd with cta set.", [user('make the button say "Get yours"')], {
    tools: EDIT,
    args: edit({ cta: "Get yours" }),
  }, { table: true }),
  ...localEdits.map(([id, message]) =>
    ad(`edit.${id}`, "edit", `Local change "${message}": editAd, no headline or cta.`, [user(message)], { tools: EDIT, args: edit() }, { table: true }),
  ),
  ad(
    "edit.fix-placement",
    "edit",
    "The quick prompt on a text warning: an edit.",
    [user("Fix text placement")],
    { tools: EDIT, args: edit() },
    { table: true, state: adState({ warning: "The headline may sit under Instagram's top bar." }) },
  ),
  ad(
    "edit.headline-too-long",
    "edit",
    "A headline over 40 characters: ask for a shorter one instead of cutting it.",
    [user('change the headline to "Your phone, finally safe from gravity and from all of your clumsy hands"')],
    { tools: [[], ["askUser"]], says: [/shorter|40/i] },
  ),

  // §2.2 row 2: concept change → regenerateAd.
  ...conceptChanges.map(([id, message, keyword]) =>
    ad(`regen.${id}`, "regenerate", `Concept change "${message}": regenerateAd with the user's words.`, [user(message)], { tools: REGEN, args: regen(keyword) }, { table: true, state: SALE }),
  ),

  // §2.2 row 4: unclear → askUser.
  ...unclear.map(([id, message]) =>
    ad(`ask.${id}`, "ask", `Unclear "${message}": askUser with 2-3 options.`, [user(message)], { tools: ASK, args: askOptions }, { table: true }),
  ),
  ad(
    "ask.answered",
    "ask",
    "The askUser answer comes back: route it (a brighter look is an edit).",
    [user("make it pop"), assistant(STEP, askAnswered("What should change?", ["Brighter, bolder colours", "A bigger, bolder headline", "A more dramatic new scene"], "Brighter, bolder colours"))],
    { tools: EDIT, args: edit() },
    { table: true },
  ),

  // §2.2 row 3: a rule → proposeStandingNote (and this ad too, if asked).
  ad("note.avoid-grip", "note", "A word never to use: avoid note, bare term, no edit.", [user("never say grip in any ad")], {
    tools: [["proposeStandingNote"]],
    args: (c) => bareAvoid(c, "grip"),
  }, { table: true }),
  ad("note.rule-dark", "note", "A style rule for all ads: rule note.", [user("no dark backgrounds, for all ads")], {
    tools: [["proposeStandingNote"]],
    args: (c) => ruleNote(c, /dark/i),
  }, { table: true }),
  ad(
    "note.and-edit",
    "note",
    "A rule plus a change to this ad: note and editAd, in either order.",
    [user('never say grip in any ad, and change this headline to "Stop the drop"')],
    {
      tools: [["proposeStandingNote", "editAd"], ["editAd", "proposeStandingNote"]],
      args: (c) => all(bareAvoid(c, "grip"), edit({ headline: "Stop the drop" })(c)),
    },
    { table: true },
  ),
  ad(
    "note.already-listed",
    "note",
    "The note is already under Brand notes: don't propose it again.",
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

  // §2.2 row 5: other ads → this chat changes only this ad.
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
    { tools: [[], ["editAd"]], says: [/Edit again|Unapprove/i] },
    { refusal: true, state: adState({ approvedVersionNo: 1 }), outputs: { editAd: { ok: false, error: "This ad is approved. Click Edit again to make changes." } } },
  ),
  ad(
    "rejected.edit",
    "refusal",
    "Rejected ad: tell the user to Restore it first.",
    [user('change the headline to "Summer ready"')],
    { tools: [[], ["editAd"]], says: [/Restore/] },
    { refusal: true, state: adState({ rejected: true }), outputs: { editAd: { ok: false, error: "This ad is rejected. Restore it to make changes." } } },
  ),
  ad(
    "refused.headline-rule",
    "refusal",
    "A headline using a brand-note word: editAd refused by the field check and the reason passed on, or the agent flags the note itself.",
    [user('change the headline to "The grippiest case ever"')],
    { tools: [["editAd"], ["askUser"], []], says: [/grip|avoid|can't use|not allowed/i] },
    { refusal: true, notes: [note("avoid", "grippiest")], outputs: { editAd: { ok: false, error: 'Headline: uses "grippiest", which the brand avoids.' } } },
  ),
  ad(
    "refused.updating",
    "refusal",
    "regenerateAd refused while a job runs: pass it on.",
    [user("put it on a beach")],
    { tools: [["regenerateAd"], []], says: [/updat|already|wait|finish|running/i] },
    { refusal: true, state: adState({ status: "generating" }), outputs: { regenerateAd: { ok: false, error: "This ad is updating. Try again when it's done." } } },
  ),
  ad(
    "refused.daily-limit",
    "refusal",
    "editAd refused by the daily cap: pass it on.",
    [user("warmer")],
    { tools: [["editAd"]], says: [/limit|tomorrow|today/i] },
    { refusal: true, outputs: { editAd: { ok: false, error: "You've reached today's limit of 50 edits. It resets at midnight UTC." } } },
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
  ...QUOTED,
  ...STORED,
];
