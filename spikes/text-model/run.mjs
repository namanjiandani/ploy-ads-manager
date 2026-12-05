// Run the matrix. Examples:
//   node run.mjs --runs 1                      smoke test: 1 run per model per task
//   node run.mjs --runs 3                      full matrix (runs 1..3; existing runs are skipped)
//   node run.mjs --tasks chat --models openai/gpt-6-luna --runs 2 --force
// Models run in parallel; each model's runs and tasks run one after another,
// so one model's latency is not inflated by its own concurrent calls.
import { MODELS } from "./models.mjs";
import { save, load } from "./harness.mjs";
import { runBrand } from "./task-brand.mjs";
import { runBriefs } from "./task-briefs.mjs";
import { runChat } from "./task-chat.mjs";

const TASKS = { brand: runBrand, briefs: runBriefs, chat: runChat };

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith("--") ? [...acc, [a.slice(2), arr[i + 1]?.startsWith("--") || arr[i + 1] == null ? true : arr[i + 1]]] : acc), []),
);
const runs = Number(args.runs ?? 1);
const tasks = String(args.tasks ?? "brand,briefs,chat").split(",");
const models = args.models && args.models !== "all" ? String(args.models).split(",") : MODELS.map((m) => m.id);
const force = Boolean(args.force);

const hasError = (r) => !r || r.calls.some((c) => c.error);

async function runModel(model) {
  let spent = 0;
  for (let run = 1; run <= runs; run++) {
    for (const task of tasks) {
      const prev = load(task, model, run);
      if (prev && !force && !hasError(prev)) continue;
      // Retry a failed run: once for ordinary errors, up to 5 times with
      // backoff for Gateway rate limits (429). Failed attempts are kept for
      // the reliability numbers.
      const failedAttempts = [];
      let res = await TASKS[task](model);
      for (let attempt = 1; hasError(res); attempt++) {
        const errs = res.calls.filter((c) => c.error);
        const rateLimited = errs.some((c) => c.rateLimited);
        failedAttempts.push({ at: new Date().toISOString(), rateLimited, errors: errs.map((c) => c.error) });
        if (attempt > (rateLimited ? 5 : 1)) break;
        if (rateLimited) {
          const wait = 30_000 * 2 ** (attempt - 1);
          console.log(`${model} ${task} run ${run}: rate limited, waiting ${wait / 1000}s`);
          await new Promise((r) => setTimeout(r, wait));
        }
        res = await TASKS[task](model);
      }
      if (failedAttempts.length) res.failedAttempts = failedAttempts;
      res.run = run;
      res.ranAt = new Date().toISOString();
      res.totalMs = res.calls.reduce((n, c) => n + (c.totalMs ?? 0), 0);
      res.costUsd = res.calls.reduce((n, c) => n + (c.cost?.usd ?? 0), 0);
      save(task, model, run, res);
      spent += res.costUsd;
      const errs = res.calls.filter((c) => c.error).map((c) => c.error.slice(0, 120));
      console.log(
        `${model.padEnd(28)} ${task.padEnd(6)} run ${run}  ${(res.totalMs / 1000).toFixed(1)}s  $${res.costUsd.toFixed(4)}  valid=${res.outputValid ?? res.checks?.pass}${errs.length ? "  ERR " + errs.join(" | ") : ""}`,
      );
    }
  }
  return spent;
}

const spent = await Promise.all(models.map(runModel));
console.log(`\ntotal spent this invocation: $${spent.reduce((a, b) => a + b, 0).toFixed(4)}`);
