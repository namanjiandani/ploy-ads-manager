import { execSync } from "node:child_process";

/**
 * Short HEAD sha, with `+dirty` when the suite's source paths have
 * uncommitted changes, so a run says which prompts it measured. `agents`
 * watches src/lib/chat; `research` watches src/lib/research.
 */
export function gitSha(paths: string[] = ["src/lib/chat"]) {
  try {
    const sha = execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim();
    const dirty = execSync(`git status --porcelain -- ${paths.join(" ")}`, { encoding: "utf8" }).trim();
    return dirty ? `${sha}+dirty` : sha;
  } catch {
    return "nogit";
  }
}
