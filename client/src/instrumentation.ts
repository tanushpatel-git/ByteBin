export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  // Node-only work lives behind this dynamic import so the Edge bundle never sees `node:fs`.
  // Next.js inlines NEXT_RUNTIME per build, making this branch dead code in the Edge build.
  const { registerNodeInstrumentation } = await import("./instrumentation.node");
  await registerNodeInstrumentation();
}
