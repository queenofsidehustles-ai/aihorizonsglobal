// Dream Cast Studio: make a Story Room scene picture right in the Studio (no ChatGPT).
// Same wording as Dream Cast's scene_picture in ChatGPT (supabase-functions/dreamcast/index.ts), so pictures match either way,
// and the series look (Realistic, 3D animated, Comic) decides the style. The "real photo" line is only added for Realistic.
// The member's own kie.ai key comes from her device with every request. It is used for that one call and never stored.
// Actions (POST JSON, member's Supabase login in the Authorization header):
//   start {key, series_id, episode, scene} → starts one scene picture; returns the kie.ai task id
//   check {key, task_id, series_id, episode, scene} → asks kie.ai if it's ready; when ready, puts it on the scene card
//   film {key, series_id, episode, scene, engine, seconds} → films the scene picture into a moving clip ("Film it here")
//        engine: "lite" = Seedance, silent (studio adds the voices) · "sound" = Seedance, characters speak · "veo" = Google Veo 3.1, with sound
//   film_check {key, task_id, series_id, episode, scene} → when the clip is ready, saves it on the scene card (story_scenes.clip_path)
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const db = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const KIE = "https://api.kie.ai/api/v1";
const TEXT_MODEL = "google/nano-banana";
const EDIT_MODEL = "google/nano-banana-edit";
// Film it here (same models as Make it move in studio-make).
const MOVE_LITE = "bytedance/seedance-2-mini";
const MOVE_VEO = "veo-3-1";

const ORIGINS = ["https://aihorizonsglobal.com", "https://www.aihorizonsglobal.com", "https://mydreamcaststudio.com", "https://www.mydreamcaststudio.com"];
const cors = (req: Request) => {
  const o = req.headers.get("origin") || "";
  const ok = ORIGINS.includes(o) || /^https:\/\/deploy-preview-\d+--celebrated-pika-89ca04\.netlify\.app$/.test(o);
  return {
    "Access-Control-Allow-Origin": ok ? o : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
};

const AVOID_DEFAULT = "Real, unretouched look: visible skin texture, natural light, no plastic skin, no beauty filters. Vertical 9:16. No text, logos or watermarks.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const clip = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);

const lookOf = (choices: Record<string, unknown> | null) => { const l = String(choices?.look || ""); return /3d|animat/i.test(l) ? "3D animated" : /comic/i.test(l) ? "Comic" : "Realistic"; };
const STYLE: Record<string, string> = {
  "Realistic": "Real and cinematic, like a still from a TV drama, natural light.",
  "3D animated": "3D animated movie style: soft rounded features, expressive eyes, smooth stylized skin, warm cinematic lighting, detailed real-world set, like a frame from a modern animated family film. Original characters only, never an existing studio's characters. Keep every character's skin tone, hair and build exactly as described.",
  "Comic": "Bold modern comic-book art: clean ink outlines, rich flat colors with soft shading, dramatic angles, like a panel from a graphic novel. Original characters only. Keep every character's skin tone, hair and build exactly as described.",
};

let avoidCache: { at: number; text: string } | null = null;
async function avoidText(): Promise<string> {
  if (avoidCache && Date.now() - avoidCache.at < 600000) return avoidCache.text;
  let text = AVOID_DEFAULT;
  try { const { data } = await db.from("kit_resources").select("body").eq("slug", "scenes").maybeSingle(); if (data) text = JSON.parse(data.body).avoid || AVOID_DEFAULT; } catch { /* keep default */ }
  avoidCache = { at: Date.now(), text };
  return text;
}

async function kie(key: string, path: string, body?: unknown): Promise<{ code: number; msg: string; data: any }> {
  try {
    const r = await fetch(KIE + path, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${key}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const j = await r.json().catch(() => ({ code: r.status, msg: "no answer" }));
    return { code: Number(j.code ?? r.status), msg: String(j.msg ?? ""), data: j.data };
  } catch (e) {
    return { code: 503, msg: `unavailable: ${String(e).slice(0, 80)}`, data: null };
  }
}
const kieWhy = (code: number, msg: string) =>
  code === 401 || /auth|key|token/i.test(msg) ? "Your kie.ai key didn't work. Copy the whole key from kie.ai again and save it under My keys."
  : code === 402 || /credit|balance|insufficient/i.test(msg) ? "Your kie.ai account is out of credits. Add credits on kie.ai, then tap again."
  : code === 429 ? "kie.ai is busy. Wait a minute, then tap again."
  : code >= 500 ? "The picture service (kie.ai) isn't answering right now. Nothing was charged. Try again in a few minutes."
  : /sensitive|policy|nsfw|safety/i.test(msg) ? "kie.ai said no to this picture. Try different words for the scene."
  : "kie.ai couldn't make it this time. Tap again.";

async function signed(bucket: string, path: string, secs = 3600): Promise<string | null> {
  const { data } = await db.storage.from(bucket).createSignedUrl(path, secs);
  return data?.signedUrl ?? null;
}
async function grab(url: string, video = false): Promise<{ buf: Uint8Array; type: string } | null> {
  let u: URL; try { u = new URL(url); } catch { return null; }
  if (u.protocol !== "https:") return null;
  const r = await fetch(u, { redirect: "follow" }); if (!r.ok) return null;
  const buf = new Uint8Array(await r.arrayBuffer());
  if (buf.length < 1000 || buf.length > (video ? 80 : 25) * 1024 * 1024) return null;
  if (video) return buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70 ? { buf, type: "video/mp4" } : null;
  const type = buf[0] === 0x89 && buf[1] === 0x50 ? "image/png" : buf[0] === 0xff && buf[1] === 0xd8 ? "image/jpeg" : buf[0] === 0x52 && buf[8] === 0x57 ? "image/webp" : "";
  return type ? { buf, type } : null;
}

type CastMember = { name: string; look?: string; about?: string };
type Char = { id: string; name: string; lock: string; sheet_path: string | null; face_path: string | null };

Deno.serve(async (req) => {
  const CORS = cors(req);
  const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return out({ error: "POST only" }, 405);

  const auth = req.headers.get("authorization") || "";
  const { data: { user } } = await db.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
  if (!user) return out({ error: "Please sign in again." }, 401);
  const asMember = createClient(URL_, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: member } = await asMember.rpc("is_member");
  if (member !== true) return out({ error: "This is for Dream Cast Studio members." }, 403);
  const uid = user.id;

  const a = await req.json().catch(() => ({})) as Record<string, unknown>;
  const key = clip(a.key, 300);
  if (key.length < 16) return out({ error: "nokey" }, 400);

  // ---- start: one scene picture ----
  if (a.action === "start") {
    const sid = String(a.series_id || ""), epn = parseInt(String(a.episode), 10) || 0, n = parseInt(String(a.scene), 10) || 0;
    if (!UUID.test(sid) || !epn || !n) return out({ error: "Pick a scene first." }, 400);

    const { data: sr } = await db.from("story_series").select("id,title,choices,cast_list").eq("id", sid).eq("user_id", uid).maybeSingle();
    if (!sr) return out({ error: "I couldn't find that series. Refresh and try again." }, 404);
    const { data: sc } = await db.from("story_scenes").select("id,n,who,action,picture_prompt").eq("series_id", sid).eq("user_id", uid).eq("episode", epn).eq("n", n).maybeSingle();
    if (!sc) return out({ error: "That scene isn't saved yet. Refresh and try again." }, 404);
    const { data: chars } = await db.from("characters").select("id,name,lock,sheet_path,face_path").eq("user_id", uid) as { data: Char[] | null };

    // Who is in it: the cast members named in the scene (or the first two), with her saved look when she built them.
    const cast: CastMember[] = Array.isArray(sr.cast_list) ? sr.cast_list : [];
    const text = `${sc.picture_prompt || ""} ${sc.who || ""} ${sc.action || ""}`.toLowerCase();
    const named = cast.filter((c) => c.name && text.includes(String(c.name).toLowerCase().split(" ")[0]));
    const inScene = (named.length ? named : cast.slice(0, 2)).slice(0, 3);
    const images: string[] = []; const refs: string[] = [];
    const looks: string[] = [];
    for (const c of inScene) {
      const saved = (chars || []).find((x) => x.name.toLowerCase() === String(c.name).toLowerCase());
      if (saved?.sheet_path) {
        const u = await signed("character-sheets", saved.sheet_path);
        if (u) { images.push(u); refs.push(`picture ${images.length} is ${c.name}'s character sheet`); }
      }
      looks.push(saved ? `${c.name}: ${saved.lock}` : `${c.name}: ${c.look || c.about || ""}`);
    }

    const lk = lookOf(sr.choices as Record<string, unknown> | null);
    const tail = (lk === "Realistic" ? await avoidText() : "Vertical 9:16. No text, speech bubbles, logos or watermarks.") + " Never show real brand names, logos or writing on clothes, boxes, signs or products.";
    const refLine = refs.length
      ? `The attached pictures are character sheets (${refs.join("; ")}). Each sheet shows ONE person from several angles. Use each sheet for that person's face shape, skin tone, hair and build${lk === "Realistic" ? "" : ", drawn in the style below"}. The sheets set only faces, skin, hair and bodies, never the clothes: dress everyone for the scene.\n\n`
      : "";
    const prompt = `${refLine}SCENE: ${clip(sc.picture_prompt || sc.action, 3000)}\n\nSTYLE (every picture in this series): ${STYLE[lk]}\n\nWho is in it (keep each person exactly like this):\n${looks.join("\n")}\n\nShow each person only once. No extra people. ${tail}`;

    const model = images.length ? EDIT_MODEL : TEXT_MODEL;
    const input = { prompt: prompt.slice(0, 5000), ...(images.length ? { image_urls: images } : {}), output_format: "png", aspect_ratio: "9:16" };
    const r = await kie(key, "/jobs/createTask", { model, input });
    if (r.code !== 200 || !r.data?.taskId) { console.log("createTask failed", r.code, r.msg); return out({ error: kieWhy(r.code, r.msg), detail: `kie.ai said: ${r.code} ${r.msg}`.slice(0, 200) }); }

    return out({ ok: true, task_id: String(r.data.taskId) });
  }

  // ---- check: is it ready? No job table: she sends back the kie.ai task and which scene it is for. ----
  if (a.action === "check") {
    const tid = clip(a.task_id, 120), sid = String(a.series_id || ""), epn = parseInt(String(a.episode), 10) || 0, n = parseInt(String(a.scene), 10) || 0;
    if (!tid || !UUID.test(sid) || !epn || !n) return out({ error: "Unknown picture." }, 400);
    const { data: sc } = await db.from("story_scenes").select("id,picture_path").eq("series_id", sid).eq("user_id", uid).eq("episode", epn).eq("n", n).maybeSingle();
    if (!sc) return out({ error: "That scene isn't saved anymore." }, 404);
    const path = `${uid}/${sid}/e${epn}-s${n}`;
    const r = await kie(key, `/jobs/recordInfo?taskId=${encodeURIComponent(tid)}`);
    if (r.code !== 200) return out({ status: "working", note: kieWhy(r.code, r.msg) });
    const state = String(r.data?.state || "");
    if (state === "fail") return out({ status: "failed", error: kieWhy(0, String(r.data?.failMsg || "")) + (r.data?.failMsg ? ` (kie.ai: ${String(r.data.failMsg).slice(0, 120)})` : "") });
    if (state !== "success") return out({ status: "working", progress: r.data?.progress ?? null });
    let urls: string[] = [];
    try { urls = JSON.parse(r.data?.resultJson || "{}").resultUrls || []; } catch { urls = []; }
    const pic = urls[0] ? await grab(urls[0]) : null;
    if (!pic) return out({ status: "failed", error: "The picture was made but I couldn't bring it over. Tap Make it here again." });
    const up = await db.storage.from("scene-pictures").upload(path, pic.buf, { upsert: true, contentType: pic.type });
    if (up.error) return out({ status: "failed", error: "Couldn't save it to the scene card. Tap again." });
    const { error } = await db.from("story_scenes").update({ picture_path: path, updated_at: new Date().toISOString() }).eq("id", sc.id).eq("user_id", uid);
    if (error) return out({ status: "failed", error: "Couldn't save it to the scene card. Tap again." });
    return out({ status: "done", credits: Number(r.data?.creditsConsumed) || null, url: await signed("scene-pictures", path) });
  }

  // ---- film: this scene's picture becomes a moving clip, on her own kie.ai key ----
  if (a.action === "film") {
    const sid = String(a.series_id || ""), epn = parseInt(String(a.episode), 10) || 0, n = parseInt(String(a.scene), 10) || 0;
    if (!UUID.test(sid) || !epn || !n) return out({ error: "Pick a scene first." }, 400);
    const { data: sc } = await db.from("story_scenes").select("id,who,line,action,film_prompt,picture_path").eq("series_id", sid).eq("user_id", uid).eq("episode", epn).eq("n", n).maybeSingle();
    if (!sc) return out({ error: "That scene isn't saved yet. Refresh and try again." }, 404);
    if (!sc.picture_path) return out({ error: `Scene ${n} needs its picture first.` });
    const u = await signed("scene-pictures", sc.picture_path); if (!u) return out({ error: "Couldn't reach the scene picture. Tap again." });
    const engine = a.engine === "veo" ? "veo" : a.engine === "sound" ? "sound" : "lite", sound = engine !== "lite";
    const want = Number(a.seconds); const secs = Number.isFinite(want) && want > 0 ? Math.max(4, Math.min(15, Math.round(want))) : 5;
    const speaks = sc.who && sc.line && !/^no one$/i.test(String(sc.who));
    const what = clip(sc.film_prompt || sc.action, sound ? 1200 : 300);
    const keep = "Keep everyone exactly as in the picture: same faces, skin tone, hair, bodies and outfits. Same place and light. No extra people. Each hand has five fingers. Nothing warps. No text or captions on screen.";
    const prompt = sound
      ? `Vertical 9:16 video starting from this exact picture. ${what}${speaks ? ` ${clip(sc.who, 60)} says: "${clip(sc.line, 300).replace(/"/g, "'")}" in a natural voice, lips in sync. Only ${clip(sc.who, 60)} speaks; everyone else keeps their lips still.` : " No one speaks."} ${keep} Natural room sound, no music.`
      : `${what} Slow gentle camera movement. ${keep} No one talks.`.slice(0, 480);
    const input = engine === "veo"
      ? { prompt, image_urls: [u], aspect_ratio: "9:16", generation_type: "FIRST_AND_LAST_FRAMES_2_VIDEO", enable_translation: false }
      : { prompt, first_frame_url: u, aspect_ratio: "9:16", resolution: "720p", duration: secs, generate_audio: sound };
    const r = await kie(key, "/jobs/createTask", { model: engine === "veo" ? MOVE_VEO : MOVE_LITE, input });
    if (r.code !== 200 || !r.data?.taskId) { console.log("film createTask failed", engine, r.code, r.msg); return out({ error: kieWhy(r.code, r.msg), detail: `kie.ai said: ${r.code} ${r.msg}`.slice(0, 200) }); }
    return out({ ok: true, task_id: String(r.data.taskId) });
  }

  // ---- film_check: is the clip ready? When it is, save it on the scene card ----
  if (a.action === "film_check") {
    const tid = clip(a.task_id, 120), sid = String(a.series_id || ""), epn = parseInt(String(a.episode), 10) || 0, n = parseInt(String(a.scene), 10) || 0;
    if (!tid || !UUID.test(sid) || !epn || !n) return out({ error: "Unknown clip." }, 400);
    const { data: sc } = await db.from("story_scenes").select("id").eq("series_id", sid).eq("user_id", uid).eq("episode", epn).eq("n", n).maybeSingle();
    if (!sc) return out({ error: "That scene isn't saved anymore." }, 404);
    const r = await kie(key, `/jobs/recordInfo?taskId=${encodeURIComponent(tid)}`);
    if (r.code !== 200) return out({ status: "working", note: kieWhy(r.code, r.msg) });
    const state = String(r.data?.state || "");
    if (state === "fail") return out({ status: "failed", error: kieWhy(0, String(r.data?.failMsg || "")).replace("picture", "clip") + (r.data?.failMsg ? ` (kie.ai: ${String(r.data.failMsg).slice(0, 120)})` : "") });
    if (state !== "success") return out({ status: "working", progress: r.data?.progress ?? null });
    let urls: string[] = [];
    try { urls = JSON.parse(r.data?.resultJson || "{}").resultUrls || []; } catch { urls = []; }
    const vid = urls[0] ? await grab(urls[0], true) : null;
    if (!vid) return out({ status: "failed", error: "The clip was made but I couldn't bring it over. Tap Film again." });
    const path = `${uid}/story/${sid}/e${epn}-s${n}-${Date.now()}.mp4`;
    const up = await db.storage.from("my-videos").upload(path, vid.buf, { upsert: true, contentType: "video/mp4" });
    if (up.error) return out({ status: "failed", error: "Couldn't save the clip. Tap again." });
    const { error } = await db.from("story_scenes").update({ clip_path: path, filmed: true, updated_at: new Date().toISOString() }).eq("id", sc.id).eq("user_id", uid);
    if (error) return out({ status: "failed", error: "Couldn't save the clip to the scene card. Tap again." });
    return out({ status: "done", credits: Number(r.data?.creditsConsumed) || null, url: await signed("my-videos", path) });
  }

  return out({ error: "Unknown action." }, 400);
});
