import { execSync } from "node:child_process";

/** Short HEAD sha, with `+dirty` when `src/lib/chat` has uncommitted changes, so a run says which prompts it measured. */
export function gitSha() {
  try {
    const sha = execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim();
    const dirty = execSync("git status --porcelain -- src/lib/chat", { encoding: "utf8" }).trim();
    return dirty ? `${sha}+dirty` : sha;
  } catch {
    return "nogit";
  }
}
