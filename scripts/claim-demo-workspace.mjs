// One-off: move every existing brand (and everything under it) to the shared
// demo user, so the shared demo workspace (#133) shows the owner's old work.
//
//   node --env-file=.env.local scripts/claim-demo-workspace.mjs           # dry run: prints the plan
//   node --env-file=.env.local scripts/claim-demo-workspace.mjs --apply   # creates the demo user if missing, then moves rows
//
// Needs NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, DEMO_USER_EMAIL and
// DEMO_USER_PASSWORD. Uses the secret key, so RLS doesn't apply. Run it when
// no ad is generating: a job mid-run writes with its old owner_id.
//
// brands is unique on (owner_id, domain). When two owners have the same
// domain, the most recently updated brand moves (likely the one the owner's
// browser shows) and the others stay with their old (anonymous) owner, unseen. Storage files keep their old path prefix; the
// bucket is public, so their URLs keep working.
import { createClient } from "@supabase/supabase-js";

const apply = process.argv.includes("--apply");
const env = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env var ${name}`);
  return value;
};
const email = env("DEMO_USER_EMAIL").trim();
const password = env("DEMO_USER_PASSWORD");
const db = createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SECRET_KEY"), {
  auth: { persistSession: false, autoRefreshToken: false },
});

const must = ({ data, error }, what) => {
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
};

// 1. The demo user. listUsers has no email filter, so page through.
async function findUser() {
  for (let page = 1; ; page++) {
    const { users } = must(await db.auth.admin.listUsers({ page, perPage: 1000 }), "list users");
    const hit = users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (hit || users.length < 1000) return hit ?? null;
  }
}
let demo = await findUser();
if (!demo && apply) {
  // email_confirm: "Confirm email" is off anyway; this keeps it signed-in-able if it's turned on.
  ({ user: demo } = must(await db.auth.admin.createUser({ email, password, email_confirm: true }), "create demo user"));
  console.log(`Created demo user ${email}`);
}
const demoId = demo?.id ?? "(demo user, created on --apply)";

// 2. Which brands move.
const brands = must(
  await db.from("brands").select("id, domain, owner_id, updated_at, campaigns(ads(id, approved_version_id))"),
  "brands",
).map(({ campaigns, ...b }) => {
  const ads = campaigns.flatMap((c) => c.ads);
  return { ...b, ads: ads.length, approved: ads.filter((a) => a.approved_version_id).length };
});
const newest = (a, b) => b.updated_at.localeCompare(a.updated_at);
const describe = (b) => `${b.domain}  (${b.id}, ${b.ads} ads, ${b.approved} approved, updated ${b.updated_at.slice(0, 16)})`;
const byDomain = Map.groupBy(brands, (b) => b.domain);
const moving = [];
const left = [];
for (const [, group] of byDomain) {
  const keep = group.find((b) => b.owner_id === demo?.id) ?? group.toSorted(newest)[0];
  if (keep.owner_id !== demo?.id) moving.push(keep);
  left.push(...group.filter((b) => b !== keep));
}
console.log(`${brands.length} brands. Moving ${moving.length} to ${email}:`);
for (const b of moving) console.log(`  ${describe(b)}`);
if (left.length) {
  console.log(`Left with their old owner (same domain as a moved brand):`);
  for (const b of left.toSorted(newest)) console.log(`  ${describe(b)}`);
}

// 3. Rows under those brands, table by table (every table has owner_id).
const chunks = (ids) => Array.from({ length: Math.ceil(ids.length / 100) }, (_, i) => ids.slice(i * 100, i * 100 + 100));
async function ids(table, column, values) {
  const out = [];
  for (const part of chunks(values)) out.push(...must(await db.from(table).select("id").in(column, part), table).map((r) => r.id));
  return out;
}
const brandIds = moving.map((b) => b.id);
const campaignIds = await ids("campaigns", "brand_id", brandIds);
const adIds = await ids("ads", "campaign_id", campaignIds);
const chatIds = await ids("chats", "brand_id", brandIds);
// A job mid-run writes with its old owner_id, so don't move under it.
let busy = 0;
for (const part of chunks(adIds)) {
  const { count, error } = await db.from("jobs").select("ad_id", { count: "exact", head: true }).in("ad_id", part).in("status", ["queued", "running"]);
  if (error) throw new Error(`jobs: ${error.message}`);
  busy += count ?? 0;
}
if (busy && apply) throw new Error(`${busy} job(s) still queued or running. Wait for them, then re-run.`);

const plan = [
  ["brands", "id", brandIds],
  ["brand_kits", "brand_id", brandIds],
  ["products", "brand_id", brandIds],
  ["campaigns", "brand_id", brandIds],
  ["standing_notes", "brand_id", brandIds],
  ["chats", "brand_id", brandIds],
  ["campaign_products", "campaign_id", campaignIds],
  ["briefs", "campaign_id", campaignIds],
  ["ads", "campaign_id", campaignIds],
  ["feedback", "campaign_id", campaignIds],
  ["ad_versions", "ad_id", adIds],
  ["jobs", "ad_id", adIds],
  ["chat_messages", "chat_id", chatIds],
];

for (const [table, column, values] of plan) {
  let count = 0;
  for (const part of chunks(values)) {
    if (apply) {
      count += must(await db.from(table).update({ owner_id: demoId }).in(column, part).select(column), table).length;
    } else {
      const { count: n, error } = await db.from(table).select(column, { count: "exact", head: true }).in(column, part);
      if (error) throw new Error(`${table}: ${error.message}`);
      count += n ?? 0;
    }
  }
  console.log(`${apply ? "moved" : "would move"} ${String(count).padStart(5)}  ${table}`);
}
if (!apply) console.log("\nDry run. Re-run with --apply to make these changes.");
