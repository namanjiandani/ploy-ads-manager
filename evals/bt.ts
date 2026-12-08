// Braintrust runner (#218): `pnpm eval:bt <suite>` runs evals/<suite>/<suite>.eval.ts.
// Run through node (not the `braintrust eval` CLI) so evals/register.mjs
// stubs `server-only` and `@/` paths resolve the way `pnpm eval` does.
export {};

const SUITES = ["agents", "research"] as const;

const name = process.argv[2];
if (!SUITES.includes(name as (typeof SUITES)[number])) {
  console.error(`Usage: pnpm eval:bt <${SUITES.join("|")}>  (env: EVAL_MODEL, EVAL_EXP, EVAL_RUNS, EVAL_ONLY, EVAL_LOCAL, EVAL_NO_WRITE)`);
  process.exit(1);
}
for (const key of ["AI_GATEWAY_API_KEY", ...(process.env.EVAL_LOCAL ? [] : ["BRAINTRUST_API_KEY"])]) {
  if (!process.env[key]) {
    console.error(`${key} is not set (put it in .env.local).`);
    process.exit(1);
  }
}
import(`./${name}/${name}.eval.ts`).catch((error) => {
  console.error(error);
  process.exit(1);
});
