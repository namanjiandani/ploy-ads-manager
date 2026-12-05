// Load AI_GATEWAY_API_KEY from the repo's .env.local (Node 22 built-in loader).
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
for (const p of [path.join(here, "../../.env.local"), path.join(here, ".env.local")]) {
  if (existsSync(p)) {
    process.loadEnvFile(p);
    break;
  }
}
if (!process.env.AI_GATEWAY_API_KEY) {
  console.error("AI_GATEWAY_API_KEY missing: add it to .env.local at the repo root");
  process.exit(1);
}
