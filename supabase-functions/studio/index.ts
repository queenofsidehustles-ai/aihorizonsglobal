// SOS Studio engine. Called only by the database (studio.call_engine via pg_net) with the internal key.
// Providers: kie.ai (images, Seedance and Veo video), fal.ai (H3 lip-sync); voiceovers are joined here for free (mux.ts), ElevenLabs (voice). HeyGen runs from the
// Studio page through the HeyGen connector (plan credits); this engine only saves its finished file.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { encodeBase64, decodeBase64 } from "jsr:@std/encoding@1/base64";
import { decode as decodeImg, Image } from "https://deno.land/x/imagescript@1.3.0/mod.ts";
import { joinVoice } from "./mux.ts";
import { AwsClient } from "npm:aws4fetch@1.0.20";

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const db = createClient(SB_URL, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const KEY = {
  kie: (Deno.env.get("KIE_API_KEY") || "").trim(),
  fal: (Deno.env.get("FAL_KEY") || "").trim(),
  elevenlabs: (Deno.env.get("ELEVENLABS_API_KEY") || "").trim(),
};

// Estimated prices in USD (published rates, Nov 2026). Shown as estimates in the Studio.
const PRICE = {
  photo: 0.03, // Seedream 5.5 per image (about 2-3 cents)
  veo: { veo3_lite: 0.2, veo3_fast: 0.35, veo3: 1.3 } as Record<string, number>, // Veo 3.1 per clip on kie
  text: 0.08, // GPT Image 2 per image
  video: { "480p": 0.095, "720p": 0.205, "1080p": 0.51 } as Record<string, number>, // Seedance 2.0 per second
  lipsync: { "480p": 0.05, "768p": 0.08, "1080p": 0.16 } as Record<string, number>, // fal H3 per second
  voicePerChar: 0.00018, // ElevenLabs Creator ($22 / ~121k credits)
};

type Job = {
  id: string; kind: string; provider: string; prompt: string | null; params: Record<string, any>;
  status: string; parts: any[]; outputs: any[]; est_cost: number; brand_id: string | null; created_at: string;
};

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });

async function upd(id: string, f: Record<string, unknown>) {
  await db.from("studio_jobs").update({ ...f, updated_at: new Date().toISOString() }).eq("id", id);
}
async function fail(id: string, msg: string) {
  await upd(id, { status: "failed", error: msg.slice(0, 500), finished_at: new Date().toISOString() });
}

async function thumb(bytes: Uint8Array): Promise<string | null> {
  try {
    const img = await decodeImg(bytes);
    if (!(img instanceof Image)) return null;
    img.resize(360, Image.RESIZE_AUTO);
    return "data:image/jpeg;base64," + encodeBase64(await img.encodeJPEG(68));
  } catch { return null; }
}

function extOf(mime: string, url = "") {
  if (mime.includes("png")) return "png";
  if (mime.includes("jpeg") || mime.includes("jpg")) return "jpg";
  if (mime.includes("webp")) return "webp";
  if (mime.includes("mp4")) return "mp4";
  if (mime.includes("quicktime")) return "mov";
  if (mime.includes("mpeg") || mime.includes("mp3")) return "mp3";
  const m = url.split("?")[0].match(/\.([a-z0-9]{2,4})$/i);
  return m ? m[1].toLowerCase() : "bin";
}

// Files live in Cloudflare R2 (bucket "content", folder "sos-studio/"), served from media.mydreamcaststudio.com.
const MEDIA = "https://media.mydreamcaststudio.com/sos-studio/";
let R2: { client: AwsClient; base: string } | null = null;
async function r2() {
  if (R2) return R2;
  const { data } = await db.from("app_secrets").select("name,value").in("name", ["R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_ENDPOINT", "R2_BUCKET"]);
  const k = Object.fromEntries((data ?? []).map((r: any) => [r.name, r.value]));
  if (!k.R2_ACCESS_KEY_ID || !k.R2_SECRET_ACCESS_KEY) throw new Error("Storage: R2 keys missing");
  R2 = { client: new AwsClient({ accessKeyId: k.R2_ACCESS_KEY_ID, secretAccessKey: k.R2_SECRET_ACCESS_KEY, service: "s3", region: "auto" }), base: `${k.R2_ENDPOINT}/${k.R2_BUCKET}/sos-studio/` };
  return R2;
}
const encPath = (p: string) => p.split("/").map(encodeURIComponent).join("/");

async function store(path: string, bytes: Uint8Array, mime: string) {
  const { client, base } = await r2();
  const r = await client.fetch(base + encPath(path), { method: "PUT", body: bytes, headers: { "Content-Type": mime } });
  if (!r.ok) throw new Error(`Storage: R2 upload failed (${r.status})`);
  return MEDIA + encPath(path);
}

// Download a provider result and keep our own copy (provider links expire).
async function keep(jobId: string, url: string, n: number, type: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Download failed (${r.status})`);
  const mime = r.headers.get("content-type") || "";
  const bytes = new Uint8Array(await r.arrayBuffer());
  const path = `out/${jobId}/${n}.${extOf(mime, url)}`;
  const saved = await store(path, bytes, mime || "application/octet-stream");
  const out: Record<string, unknown> = { url: saved, type };
  if (type === "image") { const t = await thumb(bytes); if (t) out.thumb = t; }
  return out;
}

async function settings() {
  const { data } = await db.from("studio_settings").select("*").eq("id", 1).single();
  return data as { providers: Record<string, { on: boolean }>; monthly_cap: number; models: Record<string, string> };
}

async function monthSpend(excludeId: string) {
  const start = new Date(); start.setUTCDate(1); start.setUTCHours(0, 0, 0, 0);
  const { data } = await db.from("studio_jobs").select("est_cost,id").in("status", ["running", "done"]).gte("created_at", start.toISOString());
  return (data || []).filter((j) => j.id !== excludeId).reduce((s, j) => s + Number(j.est_cost || 0), 0);
}

function estimate(job: Job, videoModel = ""): number {
  const p = job.params || {};
  const vm = String(p.model || videoModel || "");
  if (job.kind === "image") return (p.style === "text" ? PRICE.text : PRICE.photo) * Math.min(Math.max(Number(p.count) || 1, 1), 4);
  if (job.kind === "video" && vm.startsWith("veo3")) return PRICE.veo[vm] ?? 0.2;
  if (job.kind === "video") return (Number(p.duration) || 5) * (PRICE.video[p.resolution || "720p"] ?? 0.205);
  if (job.kind === "voiceover") return 0; // our own joiner, free
  if (job.kind === "voice") return (job.prompt || "").length * PRICE.voicePerChar;
  if (job.kind === "avatar") {
    const words = (job.prompt || "").trim().split(/\s+/).filter(Boolean).length;
    return (words / 2.5) * (PRICE.lipsync[p.resolution || "480p"] ?? 0.05) + (job.prompt || "").length * PRICE.voicePerChar;
  }
  return 0;
}

// ---------- providers ----------
async function kieCreate(model: string, input: Record<string, unknown>) {
  const r = await fetch("https://api.kie.ai/api/v1/jobs/createTask", {
    method: "POST",
    headers: { Authorization: `Bearer ${KEY.kie}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, input }),
  });
  const j = await r.json().catch(() => ({}));
  const id = j?.data?.taskId;
  if (!id) throw new Error(`kie.ai: ${j?.msg || j?.message || r.status}`);
  return id as string;
}

// Veo 3.1 (Lite/Fast/Quality) uses its own kie endpoint
async function veoCreate(model: string, input: Record<string, unknown>) {
  const r = await fetch("https://api.kie.ai/api/v1/veo/generate", {
    method: "POST",
    headers: { Authorization: `Bearer ${KEY.kie}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, ...input }),
  });
  const j = await r.json().catch(() => ({}));
  const id = j?.data?.taskId;
  if (!id) throw new Error(`kie.ai Veo: ${j?.msg || j?.message || r.status}`);
  return id as string;
}
async function veoCheck(taskId: string): Promise<{ state: string; urls?: string[]; error?: string }> {
  const r = await fetch(`https://api.kie.ai/api/v1/veo/record-info?taskId=${encodeURIComponent(taskId)}`, { headers: { Authorization: `Bearer ${KEY.kie}` } });
  const j = await r.json().catch(() => ({}));
  const d = j?.data || {};
  const flag = Number(d.successFlag ?? -1);
  let urls: any = d?.response?.resultUrls || d?.resultUrls || d?.response?.result_urls;
  if (typeof urls === "string") { try { urls = JSON.parse(urls); } catch { urls = [urls]; } }
  if (flag === 1 || (Array.isArray(urls) && urls.length)) return { state: "done", urls: urls || [] };
  if (flag === 2 || flag === 3) return { state: "failed", error: d.errorMessage || d.failMsg || j?.msg || "Veo failed" };
  return { state: "running" };
}

async function kieCheck(taskId: string): Promise<{ state: string; urls?: string[]; error?: string }> {
  const r = await fetch(`https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${encodeURIComponent(taskId)}`, { headers: { Authorization: `Bearer ${KEY.kie}` } });
  const j = await r.json().catch(() => ({}));
  const d = j?.data || {};
  if (d.state === "success") {
    let urls: string[] = [];
    try { const rj = typeof d.resultJson === "string" ? JSON.parse(d.resultJson) : d.resultJson; urls = rj?.resultUrls || rj?.result_urls || []; } catch { /* */ }
    return { state: "done", urls };
  }
  if (d.state === "fail" || d.state === "failed") return { state: "failed", error: d.failMsg || d.failCode || "kie.ai failed" };
  return { state: "running" };
}

async function tts(text: string, voiceId: string, model: string, jobId: string, n: number) {
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": KEY.elevenlabs, "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({ text, model_id: model || "eleven_multilingual_v2" }),
  });
  if (!r.ok) throw new Error(`ElevenLabs: ${(await r.text()).slice(0, 200)}`);
  const bytes = new Uint8Array(await r.arrayBuffer());
  const url = await store(`out/${jobId}/voice-${n}.mp3`, bytes, "audio/mpeg");
  return { url, seconds: bytes.length / 16000 }; // 128 kbps
}

async function falSubmit(model: string, input: Record<string, unknown>) {
  const r = await fetch(`https://queue.fal.run/${model}`, {
    method: "POST",
    headers: { Authorization: `Key ${KEY.fal}`, "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const j = await r.json().catch(() => ({}));
  if (!j?.request_id) throw new Error(`fal.ai: ${JSON.stringify(j?.detail || j).slice(0, 200)}`);
  return { request_id: j.request_id, status_url: j.status_url, response_url: j.response_url };
}

async function falCheck(part: any): Promise<{ state: string; url?: string; error?: string }> {
  const s = await fetch(part.status_url, { headers: { Authorization: `Key ${KEY.fal}` } }).then((r) => r.json()).catch(() => ({}));
  if (s?.status === "COMPLETED") {
    const res = await fetch(part.response_url, { headers: { Authorization: `Key ${KEY.fal}` } });
    const j = await res.json().catch(() => ({}));
    const url = j?.video?.url || j?.output?.url;
    return url ? { state: "done", url } : { state: "failed", error: JSON.stringify(j?.detail || j).slice(0, 200) };
  }
  if (s?.status === "FAILED" || s?.error) return { state: "failed", error: String(s?.error || "fal.ai failed") };
  return { state: "running" };
}

// Split a script into pieces of about 5-14 seconds (fal H3 takes 5-15 s of audio per clip).
function chunkScript(text: string): string[] {
  const sentences = text.replace(/\s+/g, " ").trim().match(/[^.!?]+[.!?]*/g) || [text];
  const out: string[] = [];
  let cur = "";
  for (const s of sentences.map((x) => x.trim()).filter(Boolean)) {
    const words = (cur + " " + s).trim().split(" ").length;
    if (cur && words > 32) { out.push(cur); cur = s; } else cur = (cur + " " + s).trim();
  }
  if (cur) out.push(cur);
  if (out.length > 1 && out[out.length - 1].split(" ").length < 12) {
    const last = out.pop()!; out[out.length - 1] += " " + last;
  }
  return out;
}

// ---------- actions ----------
async function start(jobId: string) {
  const { data: job } = await db.from("studio_jobs").select("*").eq("id", jobId).single();
  if (!job) return;
  const j = job as Job;
  const s = await settings();
  const p = j.params || {};
  if (j.kind !== "voiceover" && !s.providers?.[j.provider]?.on) return fail(j.id, `${j.provider} is switched off in Settings`);

  const need = j.kind === "avatar" ? ["fal", "elevenlabs"] : j.kind === "voice" ? ["elevenlabs"] : j.kind === "voiceover" ? [] : ["kie"];
  for (const k of need) if (!KEY[k as keyof typeof KEY]) return fail(j.id, `Add your ${k} API key first (Settings → keys)`);
  if (j.kind === "avatar" && !s.providers?.elevenlabs?.on) return fail(j.id, "Avatar needs ElevenLabs for the voice, and it's switched off");

  const est = Math.round(estimate(j, s.models.video) * 100) / 100;
  const spent = await monthSpend(j.id);
  if (spent + est > Number(s.monthly_cap)) return fail(j.id, `Over your monthly cap ($${s.monthly_cap}). Spent ~$${spent.toFixed(2)}, this needs ~$${est.toFixed(2)}.`);

  let brand: any = null;
  if (j.brand_id) brand = (await db.from("studio_brands").select("*").eq("id", j.brand_id).single()).data;

  try {
    if (j.kind === "image") {
      const style = p.style === "text" ? "text" : "photo";
      const refs: string[] = (p.refs || []).filter(Boolean);
      const model = refs.length ? s.models[`${style}_edit`] : s.models[style];
      const input: Record<string, unknown> = { prompt: j.prompt, aspect_ratio: p.aspect_ratio || "9:16" };
      if (refs.length) input[style === "text" ? "input_urls" : "image_urls"] = refs;
      const count = Math.min(Math.max(Number(p.count) || 1, 1), 4);
      const parts = [];
      for (let i = 0; i < count; i++) parts.push({ ref: await kieCreate(model, input), status: "running" });
      await upd(j.id, { status: "running", model, parts, est_cost: est });
    } else if (j.kind === "video") {
      const refs: string[] = (p.refs || []).filter(Boolean);
      const input: Record<string, unknown> = {
        prompt: j.prompt, aspect_ratio: p.aspect_ratio || "9:16", duration: Math.min(Math.max(Number(p.duration) || 5, 4), 15),
        resolution: p.resolution || "720p", generate_audio: p.generate_audio !== false,
      };
      if (p.mode === "first_frame" && refs[0]) input.first_frame_url = refs[0];
      else if (refs.length) input.reference_image_urls = refs.slice(0, 9);
      const model = p.model || s.models.video;
      if (String(model).startsWith("veo3")) {
        const vin: Record<string, unknown> = { prompt: j.prompt, aspectRatio: p.aspect_ratio || "9:16", enableTranslation: false };
        if (refs.length) { vin.imageUrls = refs.slice(0, 2); vin.generationType = "FIRST_AND_LAST_FRAMES_2_VIDEO"; }
        else vin.generationType = "TEXT_2_VIDEO";
        await upd(j.id, { status: "running", model, parts: [{ ref: await veoCreate(model, vin), status: "running", api: "veo" }], est_cost: PRICE.veo[model] ?? 0.2 });
      } else {
        await upd(j.id, { status: "running", model, parts: [{ ref: await kieCreate(model, input), status: "running" }], est_cost: est });
      }
    } else if (j.kind === "voiceover") {
      // Put a finished voice track (e.g. Monica's HeyGen twin voice) under a finished video
      if (!p.video_url || !p.audio_url) return fail(j.id, "Voiceover needs a video and an audio file");
      // Free joiner: built into this engine, no outside service
      const [vr, ar] = await Promise.all([fetch(p.video_url), fetch(p.audio_url)]);
      if (!vr.ok || !ar.ok) return fail(j.id, `Couldn't download the ${!vr.ok ? "video" : "voice"} (${!vr.ok ? vr.status : ar.status})`);
      const joined = joinVoice(new Uint8Array(await vr.arrayBuffer()), new Uint8Array(await ar.arrayBuffer()));
      const url = await store(`out/${j.id}/1.mp4`, joined, "video/mp4");
      await upd(j.id, { status: "done", model: "sos-joiner", outputs: [{ url, type: "video" }], est_cost: 0, finished_at: new Date().toISOString() });
    } else if (j.kind === "voice") {
      const voice = p.voice_id || brand?.eleven_voice_id;
      if (!voice) return fail(j.id, "Pick a voice: add an ElevenLabs Voice ID to this brand");
      const a = await tts(j.prompt || "", voice, s.models.tts, j.id, 1);
      await upd(j.id, { status: "done", model: s.models.tts, outputs: [{ url: a.url, type: "audio" }], est_cost: est, finished_at: new Date().toISOString() });
    } else if (j.kind === "avatar") {
      const voice = p.voice_id || brand?.eleven_voice_id;
      const face = p.face_url || brand?.face_url;
      if (!voice) return fail(j.id, "Add an ElevenLabs Voice ID to this brand for avatar videos");
      if (!face) return fail(j.id, "Add a face photo to this brand (or upload one) for avatar videos");
      const chunks = chunkScript(j.prompt || "");
      const parts = [];
      for (let i = 0; i < chunks.length; i++) {
        const a = await tts(chunks[i], voice, s.models.tts, j.id, i + 1);
        const f = await falSubmit(s.models.lipsync, { image_url: face, audio_url: a.url, resolution: p.resolution || "480p" });
        parts.push({ text: chunks[i], audio_url: a.url, seconds: a.seconds, ...f, status: "running" });
      }
      const secs = parts.reduce((t, x) => t + x.seconds, 0);
      const real = Math.round((secs * (PRICE.lipsync[p.resolution || "480p"] ?? 0.05) + (j.prompt || "").length * PRICE.voicePerChar) * 100) / 100;
      await upd(j.id, { status: "running", model: s.models.lipsync, parts, est_cost: real });
    } else {
      return fail(j.id, "Unknown kind");
    }
  } catch (e) {
    await fail(j.id, (e as Error).message);
  }
}

async function poll() {
  const { data } = await db.from("studio_jobs").select("*").eq("status", "running").in("provider", ["kie", "fal"]).order("created_at").limit(8);
  for (const job of (data || []) as Job[]) {
    const parts = job.parts || [];
    const outputs = job.outputs || [];
    let changed = false;
    for (let i = 0; i < parts.length; i++) {
      const pt = parts[i];
      if (pt.status !== "running") continue;
      try {
        if (job.provider === "kie") {
          const r = pt.api === "veo" ? await veoCheck(pt.ref) : await kieCheck(pt.ref);
          if (r.state === "done") {
            const type = job.kind === "video" ? "video" : "image";
            for (const u of r.urls || []) outputs.push({ ...(await keep(job.id, u, outputs.length + 1, type)), part: i });
            pt.status = "done"; changed = true;
          } else if (r.state === "failed") { pt.status = "failed"; pt.error = r.error; changed = true; }
        } else {
          const r = await falCheck(pt);
          if (r.state === "done") {
            outputs.push({ ...(await keep(job.id, r.url!, i + 1, "video")), part: i, text: pt.text });
            pt.status = "done"; changed = true;
          } else if (r.state === "failed") { pt.status = "failed"; pt.error = r.error; changed = true; }
        }
      } catch (e) { pt.status = "failed"; pt.error = (e as Error).message; changed = true; }
    }
    if (!changed) continue;
    const running = parts.some((x) => x.status === "running");
    const okCount = parts.filter((x) => x.status === "done").length;
    const fields: Record<string, unknown> = { parts, outputs };
    if (!running) {
      fields.finished_at = new Date().toISOString();
      if (okCount === 0) { fields.status = "failed"; fields.error = parts.map((x) => x.error).filter(Boolean)[0] || "Failed"; fields.est_cost = 0; }
      else { fields.status = "done"; if (okCount < parts.length) fields.error = `${parts.length - okCount} of ${parts.length} pieces failed`; }
      outputs.sort((a, b) => (a.part ?? 0) - (b.part ?? 0));
    }
    await upd(job.id, fields);
  }
}

async function upload(b: any) {
  const bytes = decodeBase64(b.b64 || "");
  if (!bytes.length) return;
  const mime = b.mime || "image/jpeg";
  const { data: job } = await db.from("studio_jobs").insert({
    kind: "upload", provider: "local", prompt: b.label || b.name || "Upload", status: "running", brand_id: b.brand_id || null,
  }).select("id").single();
  const path = `uploads/${job!.id}.${extOf(mime, b.name || "")}`;
  const url = await store(path, bytes, mime);
  const out: Record<string, unknown> = { url, type: mime.startsWith("image") ? "image" : mime.startsWith("audio") ? "audio" : "file" };
  if (out.type === "image") { const t = await thumb(bytes); if (t) out.thumb = t; }
  await upd(job!.id, { status: "done", outputs: [out], finished_at: new Date().toISOString() });
}

async function saveUrl(b: any) {
  try {
    const out = await keep(b.job_id, b.url, 1, b.type || "video");
    const f: Record<string, unknown> = { status: "done", outputs: [out], finished_at: new Date().toISOString() };
    if (b.credits != null) f.params = { credits: b.credits };
    await upd(b.job_id, f);
  } catch (e) { await fail(b.job_id, (e as Error).message); }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ ok: true, service: "sos-studio" });
  const { data: priv } = await db.from("studio_private").select("internal_key").eq("id", 1).single();
  if (!priv || req.headers.get("x-studio-internal") !== priv.internal_key) return json({ error: "unauthorized" }, 401);
  const b = await req.json().catch(() => ({}));
  try {
    if (b.action === "ping") {
      await db.from("studio_settings").update({ keys: { kie: !!KEY.kie, fal: !!KEY.fal, elevenlabs: !!KEY.elevenlabs } }).eq("id", 1);
    } else if (b.action === "start") await start(b.job_id);
    else if (b.action === "poll") await poll();
    else if (b.action === "upload") await upload(b);
    else if (b.action === "save_url") await saveUrl(b);
    else if (b.action === "veostatus") {
      const r = await fetch(`https://api.kie.ai/api/v1/veo/record-info?taskId=${encodeURIComponent(String(b.ref || ""))}`, { headers: { Authorization: `Bearer ${KEY.kie}` } });
      const t = await r.text();
      return json({ http: r.status, body: t.slice(0, 2000) });
    }
    else return json({ error: "unknown action" }, 400);
    return json({ ok: true });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
