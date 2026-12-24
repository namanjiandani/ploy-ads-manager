// Runs once when a server instance starts (Next.js file convention).
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { startTracing } = await import("@/lib/ai/tracing");
  startTracing();
}
