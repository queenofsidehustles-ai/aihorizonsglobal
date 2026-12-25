// Thinking and reading on the MEMBER'S own kie.ai key (help answers, story writing, reading a picture).
// Rule: the studio never pays for member use. There is no studio key here and no fallback to one.
const URL_GPT = "https://api.kie.ai/codex/v1/responses";
const URL_CLAUDE = "https://api.kie.ai/claude/v1/messages";
// Tried in order. The GPT ones can fill in a save form (tool); the others answer in words and can see pictures.
const WORDS = ["gpt-6-1-terra", "gemini-3-6-flash-openai", "gemini-4-hydrogen-openai"];
const FORMS = ["gpt-6-1-terra", "gpt-5-6-terra"];

const NEW_CLAUDE = /^claude-(opus|sonnet)-5-6$/; // these always think a little, and "no thinking" is refused
export type Ask = { prompt: string; image?: string; tool?: { name: string; description: string; parameters: unknown }; effort?: "none" | "low" | "medium"; ms?: number; models?: string[] /* tried in this order instead of the usual ones */; max?: number /* longest answer, for Claude */; each?: number /* longest to wait for one engine before trying the next */ };
export type Got = { ok: true; text: string; args: Record<string, unknown> | null; credits: number | null; usage: { input_tokens?: number; output_tokens?: number } | null; model: string } | { ok: false; why: "nokey" | "badkey" | "nocredit" | "slow" | "down" };

export const cleanKey = (v: unknown) => { const k = String(v ?? "").trim(); return k.length >= 16 && k.length <= 300 && !/\s/.test(k) ? k : ""; };

export const WHY: Record<string, string> = {
  nokey: "Add your kie.ai key first. Tap 🔑 My keys.",
  badkey: "Your kie.ai key didn't work. Copy a fresh key from kie.ai and save it under 🔑 My keys.",
  nocredit: "Your kie.ai account is out of credits. Add a few dollars at kie.ai, then tap again.",
  slow: "kie.ai says slow down. Wait a minute, then tap again.",
  down: "kie.ai isn't answering right now. Try again in a few minutes.",
};

function reason(code: number, msg: string): "badkey" | "nocredit" | "slow" | "down" {
  if (code === 402 || /insufficient|not enough|credits? (is|are|balance)|top ?up/i.test(msg)) return "nocredit";
  if (code === 401 || code === 403 || /unauthori[sz]ed|invalid.*key|api key/i.test(msg)) return "badkey";
  if (code === 429) return "slow";
  return "down";
}

export async function askKie(rawKey: unknown, a: Ask): Promise<Got> {
  const key = cleanKey(rawKey); if (!key) return { ok: false, why: "nokey" };
  const end = Date.now() + (a.ms ?? 60000); let why: "badkey" | "nocredit" | "slow" | "down" = "down";
  for (const model of a.models ?? (a.tool ? FORMS : WORDS)) {
    const left = end - Date.now(); if (left < 8000) break;
    const gpt = model.startsWith("gpt-"), claude = model.startsWith("claude-"), effort = a.effort ?? "low";
    const body = gpt
      ? { model, stream: false, reasoning: { effort }, ...(a.tool ? { tools: [{ type: "function", ...a.tool }], tool_choice: "auto" } : {}),
          input: [{ role: "user", content: [...(a.image ? [{ type: "input_image", image_url: a.image }] : []), { type: "input_text", text: a.prompt }] }] }
      : claude
      ? { model, stream: NEW_CLAUDE.test(model), ...(NEW_CLAUDE.test(model) ? { max_tokens: a.max ?? 16000, output_config: { effort: effort === "none" ? "low" : effort } } : { thinkingFlag: false, max_tokens: 2000 }), ...(a.tool ? { tools: [{ name: a.tool.name, description: a.tool.description, input_schema: a.tool.parameters }] } : {}),
          messages: [{ role: "user", content: a.prompt }] } // words only: pictures go to the other engines
      : { stream: false, include_thoughts: false, reasoning_effort: effort === "none" ? "low" : effort, ...(a.tool ? { tools: [{ type: "function", function: a.tool }] } : {}),
          messages: [{ role: "user", content: [...(a.image ? [{ type: "image_url", image_url: { url: a.image } }] : []), { type: "text", text: a.prompt }] }] };
    let j: any = null;
    try {
      const r = await fetch(gpt ? URL_GPT : claude ? URL_CLAUDE : `https://api.kie.ai/${model}/v1/chat/completions`, { method: "POST", signal: AbortSignal.timeout(Math.min(left, a.each ?? left)), headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
      j = r.ok && r.body && /event-stream/i.test(r.headers.get("content-type") || "") ? await readStream(r.body) : await r.json().catch(() => ({ code: r.status, msg: "no answer" }));
      if (j && j.code == null && !r.ok) j.code = r.status;
    } catch (e) { j = { code: 503, msg: String(e).slice(0, 80) }; }
    const items: any[] = Array.isArray(j?.output) ? j.output : [];
    const said: any = j?.choices?.[0]?.message, parts: any[] = claude && Array.isArray(j?.content) ? j.content : [];
    const text = claude ? parts.filter((c) => c?.type === "text").map((c) => String(c.text || "")).join("").trim() : gpt ? items.flatMap((o) => Array.isArray(o?.content) ? o.content : []).filter((c) => c?.type === "output_text").map((c) => String(c.text || "")).join("").trim() : String(said?.content || "").trim();
    let args: Record<string, unknown> | null = null;
    if (a.tool) { const call = items.find((o) => o?.type === "function_call" && o?.name === a.tool!.name); args = parse(call?.arguments) ?? parse(parts.find((c) => c?.type === "tool_use" && c?.name === a.tool!.name)?.input) ?? parse(said?.tool_calls?.find((t: any) => t?.function?.name === a.tool!.name)?.function?.arguments) ?? parse(text); }
    if (a.tool ? args : text) return { ok: true, text, args, credits: Number(j?.credits_consumed) || null, usage: j?.usage ?? null, model };
    const code = Number(j?.code) || Number(j?.error?.code) || 500, msg = String(j?.msg || j?.error?.message || "no answer");
    why = reason(code, msg);
    console.log("kie ai: no answer from", model, code, msg.slice(0, 160));
    if (why !== "down") break; // her key, credits or speed limit: another model won't help
  }
  return { ok: false, why };
}

// Claude thinks for minutes, and kie.ai drops a connection that stays silent that long. Streaming keeps it talking; this puts the pieces back into one answer.
async function readStream(body: ReadableStream<Uint8Array>): Promise<any> {
  const out: any = { content: [], usage: {} }, dec = new TextDecoder(), rd = body.getReader(); let buf = "", ended = false;
  const take = (line: string) => {
    if (!line.startsWith("data:")) return; let d: any; try { d = JSON.parse(line.slice(5)); } catch { return; }
    if (d.credits_consumed != null) out.credits_consumed = d.credits_consumed;
    if (d.type === "message_start") Object.assign(out.usage, d.message?.usage || {});
    else if (d.type === "content_block_start") out.content[d.index] = { ...d.content_block, text: d.content_block?.text || "", json: "" };
    else if (d.type === "content_block_delta") { const b = out.content[d.index] ??= { type: "text", text: "", json: "" }; if (d.delta?.type === "text_delta") b.text += d.delta.text; else if (d.delta?.type === "input_json_delta") b.json += d.delta.partial_json; }
    else if (d.type === "message_delta") { Object.assign(out.usage, d.usage || {}); out.stop_reason = d.delta?.stop_reason; }
    else if (d.type === "message_stop") ended = true;
    else if (d.type === "error" || Number(d.code) >= 400) { out.code = Number(d.code) || 500; out.msg = String(d.msg || d.error?.message || "stream error"); }
  };
  while (true) { const { done, value } = await rd.read(); if (value) buf += dec.decode(value, { stream: true }); const L = buf.split(/\r?\n/); buf = done ? "" : L.pop() || ""; L.forEach(take); if (done) break; }
  out.content = out.content.filter(Boolean).map((b: any) => b.type === "tool_use" && b.json ? { ...b, input: b.json } : b);
  // A cut-off answer is not an answer: half a story must never be saved.
  return out.code || !ended || out.stop_reason === "max_tokens" ? { code: out.code || 500, msg: out.msg || (ended ? "answer too long" : "cut off") } : out;
}

function parse(v: unknown): Record<string, unknown> | null {
  if (v && typeof v === "object" && !Array.isArray(v)) return v as Record<string, unknown>;
  const s = String(v ?? ""), i = s.indexOf("{"), k = s.lastIndexOf("}"); if (i < 0 || k < i) return null;
  try { const o = JSON.parse(s.slice(i, k + 1)); return o && typeof o === "object" && Object.keys(o).length ? o : null; } catch { return null; }
}

// Long reference text costs her money on every question, so send only the parts that match what she asked.
const DULL = new Set("the and for you your with that this what how does did can could would should from have has had are was were not but when where why who its it's i'm don't won't can't about into just like get got need want make made studio page tap button".split(" "));
export function relevant(text: string, about: string, max: number): string {
  if (text.length <= max) return text;
  const words = [...new Set(about.toLowerCase().match(/[a-z0-9.']{3,}/g) ?? [])].filter((w) => !DULL.has(w)).map((w) => w.length > 5 ? w.slice(0, -2) : w);
  const bits: string[] = []; let cur = "";
  for (const l of text.split("\n")) { if (cur && cur.length + l.length > 700) { bits.push(cur); cur = ""; } cur += (cur ? "\n" : "") + l; }
  if (cur) bits.push(cur);
  const low = bits.map((b) => b.toLowerCase()), rare = words.map((w) => { const n = low.filter((b) => b.includes(w)).length; return n ? Math.log(1 + bits.length / n) : 0; });
  const best = low.map((b, i) => ({ i, s: words.reduce((t, w, k) => t + (b.includes(w) ? rare[k] : 0), 0) })).filter((x) => x.s > 0).sort((x, y) => y.s - x.s || x.i - y.i);
  const keep: number[] = []; let size = 0;
  for (const { i } of best) { if (size + bits[i].length > max) continue; keep.push(i); size += bits[i].length; }
  return keep.sort((x, y) => x - y).map((i) => bits[i]).join("\n");
}
