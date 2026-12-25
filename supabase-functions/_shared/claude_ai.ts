// The story writer on Monica's own Anthropic key (server only). TEST SITE ONLY for now: on the live project this says no, and the usual writer is used.
import type { Got } from "./kie_ai.ts";
const TEST_HOST = "bmxlqgnutzwjaphqxrak.supabase.co";
const MODELS: Record<string, string> = { opus: "claude-opus-5-6", sonnet: "claude-sonnet-5-6" };
const KEY = () => (Deno.env.get("DREAMCAST_STYLIST_KEY") || Deno.env.get("ANTHROPIC_API_KEY") || "").trim();
// Which Claude writes: "opus" unless the test asks for another one. "" means the usual writer.
export const claudeWriter = (asked?: unknown): string => {
  let host = ""; try { host = new URL(Deno.env.get("SUPABASE_URL") || "").hostname; } catch { return ""; }
  if (host !== TEST_HOST || !KEY() || asked === "usual") return "";
  return MODELS[String(asked || "opus")] || MODELS.opus;
};
export async function askClaude(model: string, a: { prompt: string; tool: { name: string; description: string; parameters: unknown }; ms: number; effort?: "low" | "medium" | "high" }): Promise<Got & { note?: string }> {
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", signal: AbortSignal.timeout(a.ms), headers: { "content-type": "application/json", "x-api-key": KEY(), "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model, max_tokens: 24000, output_config: { effort: a.effort || "medium" }, tools: [{ name: a.tool.name, description: a.tool.description, input_schema: a.tool.parameters }], messages: [{ role: "user", content: a.prompt }] }) });
    // deno-lint-ignore no-explicit-any
    const j: any = await r.json().catch(() => null), call = (j?.content || []).find((b: any) => b?.type === "tool_use" && b?.name === a.tool.name);
    if (r.ok && call?.input && j.stop_reason !== "max_tokens") { console.log("claude writer", model, JSON.stringify(j.usage || {}).slice(0, 300)); return { ok: true, text: "", args: call.input, credits: null, usage: j.usage ?? null, model }; }
    const note = `${r.status} ${j?.error?.message || j?.stop_reason || "no story"}`.slice(0, 200); console.log("claude writer: no story", model, note);
    return { ok: false, why: "down", note };
  } catch (e) { const note = String(e).slice(0, 120); console.log("claude writer: no answer", model, note); return { ok: false, why: "down", note }; }
}
