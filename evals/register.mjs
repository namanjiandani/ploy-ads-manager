// Loaded with `node --import` before tsx (see the `eval` script in
// package.json). `server-only` throws outside a React Server Component
// build, and every lib module the evals call imports it, so here it
// resolves to an empty module. Sync hooks cover both import and require.
import { registerHooks } from "node:module";

const empty = new URL("./lib/empty.cjs", import.meta.url).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") return { url: empty, format: "commonjs", shortCircuit: true };
    return nextResolve(specifier, context);
  },
});
