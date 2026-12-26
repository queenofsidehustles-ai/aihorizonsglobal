// Dream Cast Studio: make a Story Room scene picture right in the Studio (no ChatGPT).
// Same wording as Dream Cast's scene_picture in ChatGPT (supabase-functions/dreamcast/index.ts), so pictures match either way,
// and the series look (Realistic, 3D animated, Comic) decides the style. The "real photo" line is only added for Realistic.
// The member's own kie.ai key comes from her device with every request. It is used for that one call and never stored.
// Actions (POST JSON, member's Supabase login in the Authorization header):
//   start {key, series_id, episode, scene, engine} → engine "gpt" = ChatGPT engine, anything else = Budget (Nano Banana). Starts one scene picture; returns the kie.ai task id
//   check {key, task_id, series_id, episode, scene} → asks kie.ai if it's ready; when ready, puts it on the scene card
//   inspect {key, series_id, episode, scene} → looks at the finished picture next to the cast sheets and the room, and says in plain words what's off.
//        Never makes or changes a picture. {as: n} = test another scene's picture against this scene.
//   film {key, series_id, episode, scene, engine, seconds} → films the scene picture into a moving clip ("Film it here")
//        engine: "lite" = Seedance, silent (studio adds the voices) · "sound" = Seedance, characters speak · "veo" = Google Veo 3.1, with sound
//   film_check {key, task_id?, series_id, episode, scene} → when the clip is ready, saves it on the scene card (story_scenes.clip_path)
//   Every paid job is remembered in story_jobs. Starting one that is already going gives back the same job. {again: true} lets a stuck one go.
//   Checks answer status: working (made: true = finished, only saving is left) · done · failed (kie.ai says so) · unsure · none
//        film also reads story_scenes.film_fix (Fix my clip) and, with link not false, ends the clip on the next scene's picture
//        when the next scene is in the same place ("smooth cuts").
// Sets (story_sets, see sets.sql): one per place in a series, so every scene there shows the same room.
//   set_card {key, series_id, place} → writes the Set Card (layout, landmarks, materials, light, props) from the story. Text only, under a cent.
//   set_start {key, series_id, place, view, engine, fix?} → view "wide" = the empty wide shot · "night" · "reverse" (other side of the room)
//        · "fix" = the wide shot with one change. Returns the kie.ai task id.
//   set_check {key, task_id, series_id, place, view} → when ready, saves it on the set
// Expression pack (characters.pack, see pack.sql): 25 pictures of one character, made one slot at a time.
//   pack_start {key, character_id, slot, engine} → starts one pack picture from her face close-up and sheet
//   pack_check {key, task_id, character_id, slot} → when ready, saves it in her pack
// One real face (Dec 26 2026): the close-up every picture copies. It only becomes the face when she says yes.
//   face_make {key, character_id, crop} → makes a clear close-up from the face she tapped on the sheet, and waits for her yes
//   face_check {key, character_id} → is it ready? Also finds one she never answered
//   face_use {character_id, image?} → her yes: the new close-up (or this cut-out from her own sheet or photo) is now the face. Free.
//   faces_find {key, image, people} → where each person's head is, in a sheet, a scene picture or a strip of clip frames
//   faces_compare {key, pairs, series_id?, episode?, scene?, of?} → the real face beside the new one, one look per person. of "picture" or "clip": kept on the scene card
//   Scene pictures then add the pack picture that fits the scene (her laughing face for a laughing scene).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { isKid, isKidsShow, KID_FILM, KID_STYLE, KIDS_WHY, kidsOpen, kidUnsafe } from "../_shared/kids.ts";
import { isNarrator } from "../_shared/docu.ts";
import { closeness, dress, faceLine, NEW_CLOTHES, offCamera, pickRefs, placeMatch, spotOf, unlabel, type Pick as Refs, type Shot } from "./places.ts";
import { angleBoard, HOLD_LOOK, reviewCurrent, clearFace, COMPARE, compared, contradicts, FACE_IN, faceIn, findAsk, names as andNames, noCloseUp, readFaces, needsLook, lookedAt, fixPrompt } from "../_shared/faces.ts";
import { balance as walletBalance, clipKie, hold, holdFor, holdHd, NOCREDITS, picKie, POOL_LOW, price as creditPrice, release, settings as creditSettings, settle as creditSettle, watchPool } from "../_shared/wallet.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const db = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const KIE = "https://api.kie.ai/api/v1";
const TEXT_MODEL = "google/nano-banana";
const EDIT_MODEL = "google/nano-banana-edit";
// The engine behind ChatGPT pictures, about 5 cents. Same settings as studio-make.
const GPT_TEXT = "gpt-image-2-6/sunburst-text-to-image";
const GPT_EDIT = "gpt-image-2-6/sunburst-image-to-image";
// Film it here (same models as Make it move in studio-make).
const MOVE_LITE = "bytedance/seedance-2-mini";
const MOVE_VEO = "veo-3-1";

// The picture check: models that read pictures and answer in text, all on the member's kie.ai key, well under a cent.
// Tried in order: kie.ai pauses models without notice (on 2026-12-12 every low-cost Gemini was down), so one going down must not stop the check.
const EYES = ["gpt-6-1-terra", "gemini-3-6-flash-openai", "gemini-4-hydrogen-openai"];
type Part = { text?: string; url?: string };
async function lookAt(key: string, parts: Part[], effort = "low"): Promise<{ said: string; credits: number | null; model: string } | { code: number; msg: string }> {
  const end = Date.now() + 130000; let bad = { code: 503, msg: "no answer" };
  for (const model of EYES) {
    const left = end - Date.now(); if (left < 10000) break;
    const gpt = model.startsWith("gpt-");
    const url = gpt ? "https://api.kie.ai/codex/v1/responses" : `https://api.kie.ai/${model}/v1/chat/completions`;
    const body = gpt
      ? { model, stream: false, reasoning: { effort }, input: [{ role: "user", content: parts.map((q) => q.url ? { type: "input_image", image_url: q.url } : { type: "input_text", text: q.text }) }] }
      : { stream: false, include_thoughts: false, reasoning_effort: effort, messages: [{ role: "user", content: parts.map((q) => q.url ? { type: "image_url", image_url: { url: q.url } } : { type: "text", text: q.text }) }] };
    let j: any = null;
    try {
      const r = await fetch(url, { method: "POST", signal: AbortSignal.timeout(Math.min(left, 60000)), headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
      j = await r.json().catch(() => ({ code: r.status, msg: "no answer" }));
    } catch (e) { j = { code: 503, msg: `unavailable: ${String(e).slice(0, 80)}` }; }
    const said = gpt ? (Array.isArray(j?.output) ? j.output : []).flatMap((o: any) => Array.isArray(o?.content) ? o.content : []).filter((c: any) => c?.type === "output_text").map((c: any) => String(c.text || "")).join("") : j?.choices?.[0]?.message?.content;
    if (typeof said === "string" && said.trim()) return { said, credits: Number(j?.credits_consumed) || null, model };
    bad = { code: Number(j?.code) || 500, msg: String(j?.msg || j?.error?.message || "no answer") };
    console.log("inspect: no answer from", model, bad.code, bad.msg.slice(0, 160));
    if ([401, 402, 429].includes(bad.code)) break; // her key, credits or speed limit: another model won't help
  }
  return bad;
}

const ORIGINS = ["https://aihorizonsglobal.com", "https://www.aihorizonsglobal.com", "https://mydreamcaststudio.com", "https://www.mydreamcaststudio.com"];
// On the test database only, the test site's addresses are allowed too.
const TEST_OK = (o: string) => !URL_.includes("npomhoaxigydsxgqziwd") && /^https:\/\/([a-z0-9-]+\.)?aihorizonsglobal\.pages\.dev$/.test(o);
const cors = (req: Request) => {
  const o = req.headers.get("origin") || "";
  const ok = ORIGINS.includes(o) || TEST_OK(o);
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

const lookOf = (choices: Record<string, unknown> | null) => { if (isKidsShow(choices)) return "3D animated"; const l = String(choices?.look || ""); return /3d|animat/i.test(l) ? "3D animated" : /comic/i.test(l) ? "Comic" : "Realistic"; };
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

// sure: kie.ai itself answered. Without it (dropped connection, timeout, an error page) a job may or may not have started.
async function kie(key: string, path: string, body?: unknown): Promise<{ code: number; msg: string; data: any; sure: boolean }> {
  try {
    const r = await fetch(KIE + path, {
      method: body ? "POST" : "GET", signal: AbortSignal.timeout(60000),
      headers: { Authorization: `Bearer ${key}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const j = await r.json().catch(() => null);
    if (!j || typeof j !== "object") return { code: r.ok ? 502 : r.status, msg: "no answer", data: null, sure: false };
    return { code: Number(j.code ?? r.status), msg: String(j.msg ?? ""), data: j.data, sure: j.code != null };
  } catch (e) {
    return { code: 503, msg: `unavailable: ${String(e).slice(0, 80)}`, data: null, sure: false };
  }
}
const kieWhy = (code: number, msg: string) =>
  code === 401 || /auth|key|token/i.test(msg) ? "Your kie.ai key didn't work. Copy the whole key from kie.ai again and save it under My keys."
  : code === 402 || /credit|balance|insufficient/i.test(msg) ? "Your kie.ai account is out of credits. Add credits on kie.ai, then tap again."
  : code === 429 ? "kie.ai is busy. Wait a minute, then tap again."
  : code >= 500 ? "The picture service (kie.ai) isn't answering right now. Try again in a few minutes."
  : /sensitive|policy|nsfw|safety/i.test(msg) ? "kie.ai said no to this picture. Try different words for the scene."
  : "kie.ai couldn't make it this time. Tap again.";

async function signed(bucket: string, path: string, secs = 3600): Promise<string | null> {
  const { data } = await db.storage.from(bucket).createSignedUrl(path, secs);
  return data?.signedUrl ?? null;
}
async function grab(url: string, video = false): Promise<{ buf: Uint8Array; type: string } | null> {
  let u: URL; try { u = new URL(url); } catch { return null; }
  if (u.protocol !== "https:") return null;
  let buf: Uint8Array;
  try { const r = await fetch(u, { redirect: "follow", signal: AbortSignal.timeout(90000) }); if (!r.ok) return null; buf = new Uint8Array(await r.arrayBuffer()); } catch { return null; }
  if (buf.length < 1000 || buf.length > (video ? 80 : 25) * 1024 * 1024) return null;
  if (video) return buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70 ? { buf, type: "video/mp4" } : null;
  const type = buf[0] === 0x89 && buf[1] === 0x50 ? "image/png" : buf[0] === 0xff && buf[1] === 0xd8 ? "image/jpeg" : buf[0] === 0x52 && buf[8] === 0x57 ? "image/webp" : "";
  return type ? { buf, type } : null;
}

// A saved look often ends with the clothes from its sheet (a plain T-shirt), which fought with the scene's clothes.
const CLOTHES = "CLOTHES: the sheets and the descriptions decide the face, hair and body. SCENE decides the clothes: if it names an outfit, uniform or hat, draw exactly that and ignore any clothes in the sheets or descriptions. If SCENE names no clothes, keep what the person wears in the earlier scene picture if they are in it and it is not from another day; when SCENE names a garment without its color, the color and cut come from that earlier picture; otherwise use the clothes in their description.";
// What went wrong most in real scenes: floating props, invented props, and background people who look like the cast.
const SCENE_RULES = "Every object someone uses is held properly in a hand or resting on a surface; nothing floats, and any tool the action names is in the picture. Add no story objects nobody mentioned: no cake, candles, balloons, gifts, rings or signs unless the scene says so. Background people stay soft, out of focus or turned away, so no one could mistake them for a main character. People who are talking to each other face each other (three-quarter view or over one person's shoulder), looking at each other, never both turned to the camera.";
type CastMember = { name: string; look?: string; about?: string };
type Char = { id: string; name: string; lock: string; sheet_path: string | null; face_path: string | null };

// Who is really in a scene picture. Whole names only ("jewellery" is not the Jeweller, "hawkers" is not the Hawker),
// taken from the picture itself, so someone only mentioned in the action isn't drawn in.
const TITLE = /^(mr|mrs|ms|miss|dr|sir|lady|lord|chief|king|queen|prince|princess|honourable|honorable|hon|bishop|pastor|reverend|rev|father|mother|sister|brother|auntie|aunty|aunt|uncle|madam|madame|maame|mama|papa|detective|officer|captain|judge|professor|prof|alhaji|alhaja)\.?$/i;
const hasName = (text: string, name: string) => new RegExp(`(?<![\\p{L}\\p{N}])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "iu").test(text);
const callName = (name: string) => { const w = name.trim().split(/\s+/); return w.length > 1 && TITLE.test(w[0]) ? w[1] : w[0]; };
function peopleIn<T extends { name: string }>(cast: T[], text: string): T[] {
  const full = (c: T) => { const w = c.name.trim().split(/\s+/); return hasName(text, c.name.trim()) || (w.length > 2 && TITLE.test(w[0]) && hasName(text, `${w[0]} ${w[w.length - 1]}`)); };
  const same = (a: T, b: T) => callName(a.name).toLowerCase() === callName(b.name).toLowerCase();
  return cast.filter((c) => c.name && (full(c) || (hasName(text, callName(c.name)) && !cast.some((o) => o !== c && o.name && same(o, c) && full(o)))));
}
function sceneCast<T extends { name: string }>(cast: T[], sc: { picture_prompt?: string | null; who?: string | null; action?: string | null }): T[] {
  const attach = (/^\s*ATTACH:\s*([^\u2014\n]+)\u2014/.exec(sc.action || "") || [])[1] || "";
  for (const t of [offCamera(unlabel(`${sc.picture_prompt || ""} . ${attach}`)), sc.who || "", unlabel(sc.action || "")]) { const hit = peopleIn(cast, t); if (hit.length) return hit; }
  return /^\s*(no one|nobody|none|narrator)?\s*$/i.test(sc.who || "") ? [] : cast.slice(0, 2); // a documentary's Narrator is never on camera
}

// Is there a child in this scene? Looks at the saved character first, then at what the story says.
const kidIn = (people: CastMember[], chars: { name: string; lock: string }[] | null) => people.some((c) => isKid((chars || []).find((x) => x.name.toLowerCase() === String(c.name).toLowerCase())?.lock) || isKid(c.look));
// Children only in a 3D animated story, only where kids are open, and only in kid-friendly scenes. Returns why not, or "".
function kidStop(uid: string, choices: Record<string, unknown> | null, kid: boolean, words: unknown[]): string {
  if (!kid && !isKidsShow(choices)) return "";
  return !kidsOpen(uid) ? KIDS_WHY.closed : lookOf(choices) !== "3D animated" ? KIDS_WHY.look : kidUnsafe(...words) ? KIDS_WHY.words : "";
}

const here = (v: unknown) => clip(v, 200).replace(/[\u2018\u2019\u02bc`]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
const deed = (v: unknown) => clip(String(v || "").replace(/^\s*ATTACH:[^\u2014\n]*\u2014\s*/, ""), 400);
// The earlier picture that sets the room for this scene. Making a picture and checking it must use the same one.
async function roomPicture(uid: string, sid: string, epn: number, n: number, sc: { place?: string | null; who?: string | null; action?: string | null; picture_prompt?: string | null }, cast: CastMember[], emptyOnly = false): Promise<Refs> {
  const { data: prev } = await db.from("story_scenes").select("episode,n,place,who,action,picture_prompt,picture_path").eq("series_id", sid).eq("user_id", uid).lte("episode", epn).not("picture_path", "is", null).order("episode").order("n");
  return pickRefs(((prev || []) as Shot[]).filter(q => !emptyOnly || sceneCast(cast, q).length === 0), epn, n, { ...sc, episode: epn, n, picture_path: null }, (q) => sceneCast(cast, q).map((m) => m.name));
}

// The set for a place in this series (story_sets). Null when the member hasn't built it, or before sets.sql is run.
type SetRow = { id: string; place: string; place_key: string; card_text: string | null; picture_path: string | null; night_path: string | null; reverse_path: string | null };
async function setFor(uid: string, sid: string, place: unknown): Promise<SetRow | null> {
  const k = spotOf(place); if (!k) return null;
  // Match on the cleaned name, so curly and straight apostrophes are the same place.
  const { data, error } = await db.from("story_sets").select("id,place,place_key,card_text,picture_path,night_path,reverse_path").eq("series_id", sid).eq("user_id", uid);
  if (error || !data) return null;
  const hits = (data as SetRow[]).filter((r) => spotOf(r.place_key) === k);
  return hits.find((r) => r.picture_path) || hits[0] || null;
}
const NIGHT = /\b(night|nighttime|midnight|evening|dusk|after dark|late at night|moonlight|candlelit|lights off)\b/i;
// Where a set's pictures live. One file per view; a "fix" overwrites the wide shot.
const setPath = (uid: string, sid: string, id: string, view: string) => `${uid}/${sid}/set-${id}-${view === "night" ? "night" : view === "reverse" ? "reverse" : "wide"}`;
// Fix my clip: what the member says went wrong → one plain line the video maker follows. Same keys as the Studio page.
const FIXES: Record<string, string> = {
  face: "Every face stays exactly as in the starting picture from the first frame to the last: no turning away, no fast head turns.",
  extra: "Only the people already in the picture. Nobody walks in, no new faces anywhere, not even in the background.",
  hands: "Hands stay relaxed and still, or out of frame. Anything held keeps its shape.",
  words: "They say exactly the line given, word for word, and nothing else.",
  fast: "Slow, calm movement. Only one small action in the whole clip.",
  camera: "The camera stays still, like on a tripod. No zoom, no cuts, no shaking.",
};

// Expression pack: 8 face angles, 9 expressions, 8 full-body angles. Same keys on the Studio page.
const PACK: Record<string, string> = {
  a_front: "head and shoulders, facing the camera straight on, neutral face",
  a_q_left: "head and shoulders, three-quarter view turned to her left, neutral face",
  a_q_right: "head and shoulders, three-quarter view turned to her right, neutral face",
  a_p_left: "head and shoulders, left side profile",
  a_p_right: "head and shoulders, right side profile",
  a_high: "head and shoulders, camera slightly above, looking up at the camera",
  a_low: "head and shoulders, camera slightly below eye level",
  a_shoulder: "head and shoulders, looking back over the shoulder at the camera",
  e_neutral: "close-up of the face, calm neutral expression",
  e_smile: "close-up of the face, soft warm smile",
  e_laugh: "close-up of the face, big real laugh",
  e_surprised: "close-up of the face, surprised, eyebrows up, mouth slightly open",
  e_thinking: "close-up of the face, thinking, looking slightly away",
  e_serious: "close-up of the face, serious and focused",
  e_sad: "close-up of the face, sad, eyes glossy",
  e_angry: "close-up of the face, angry, frowning",
  e_smirk: "close-up of the face, confident smirk",
  b_front: "full body head to toe, standing, facing the camera",
  b_back: "full body head to toe, standing, seen from the back",
  b_left: "full body head to toe, standing, left side view",
  b_right: "full body head to toe, standing, right side view",
  b_q_left: "full body head to toe, three-quarter view turned to her left",
  b_q_right: "full body head to toe, three-quarter view turned to her right",
  b_walk: "full body head to toe, walking toward the camera",
  b_seated: "full body, sitting on a simple stool",
};
// Which pack picture fits a scene: the feeling the scene names, otherwise a three-quarter angle.
const FEEL: [RegExp, string][] = [
  [/\b(laugh\w*|giggl\w*|cracks? up|cackl\w*)\b/i, "e_laugh"], [/\b(cr(y|ies|ying)|tears?|sob\w*|sad\w*|heartbroken|grie\w*)\b/i, "e_sad"],
  [/\b(angry|anger|furious|yell\w*|shout\w*|rage|fum(es|ing)|snaps?)\b/i, "e_angry"], [/\b(shock\w*|surpris\w*|gasp\w*|stunned)\b/i, "e_surprised"],
  [/\b(smirk\w*|sly|smug)\b/i, "e_smirk"], [/\b(smil\w*|grin\w*|beam\w*|happy|delighted)\b/i, "e_smile"],
  [/\b(think\w*|wonder\w*|ponder\w*|unsure)\b/i, "e_thinking"], [/\b(serious|stern|cold|glar\w*)\b/i, "e_serious"],
];
const feelOf = (text: string) => (FEEL.find(([re]) => re.test(text)) || [null, "a_q_left"])[1];

// The check only speaks up when it is sure. "unsure" never becomes a warning: crying wolf would teach members to ignore it.
type Seen = { people?: { name?: string; match?: string; why?: string }[]; room?: { match?: string; why?: string }; moment?: { match?: string; why?: string }; clothes?: { match?: string; why?: string; each?: { name?: string; should?: string; sees?: string; same?: string }[] }; slips?: string[] };
function readSeen(text: string): Seen | null {
  const i = text.indexOf("{"), j = text.lastIndexOf("}"); if (i < 0 || j <= i) return null;
  try { const o = JSON.parse(text.slice(i, j + 1)); return o && Array.isArray(o.people) && o.room && o.moment ? o : null; } catch { return null; }
}
function problemsOf(seen: Seen, names: string[]): { kind: string; text: string }[] {
  const no = (v: unknown) => /^no$/i.test(String(v || "").trim()), gone = (v: unknown) => /^missing$/i.test(String(v || "").trim());
  const list: { kind: string; text: string }[] = [];
  for (const q of seen.people || []) {
    const name = names.find((x) => x.toLowerCase() === String(q.name || "").trim().toLowerCase()); if (!name) continue;
    if (gone(q.match)) list.push({ kind: "face", text: clip(q.why, 160) || `${name} isn't in the picture.` });
    else if (no(q.match) || (/^unsure$/i.test(String(q.match || "").trim()) && clip(q.why, 160))) list.push({ kind: "face", text: (no(q.match) ? "" : "Look closely at the face. ") + clip(q.why, 160) || `${name} doesn't look like the character sheet.` });
  }
  if (no(seen.room?.match)) list.push({ kind: "room", text: clip(seen.room?.why, 160) || "The room doesn't match the earlier scene." });
  // Person by person when we have it. Its one-word answer said June's glasses were wrong (they weren't) and never mentioned Malik's coat.
  const each = (Array.isArray(seen.clothes?.each) ? seen.clothes!.each! : []).filter((q) => q && names.some((x) => x.toLowerCase() === String(q.name || "").trim().toLowerCase()));
  if (each.length) for (const q of each.filter((q) => no(q.same)).slice(0, 3)) list.push({ kind: "clothes", text: `${clip(q.name, 60)} should wear ${clip(q.should, 90).toLowerCase()}, but the picture shows ${clip(q.sees, 90).toLowerCase()}.` });
  else if (no(seen.clothes?.match)) list.push({ kind: "clothes", text: clip(seen.clothes?.why, 160) || "The clothes don't match the earlier scene." });
  if (no(seen.moment?.match)) list.push({ kind: "moment", text: clip(seen.moment?.why, 160) || "The picture doesn't show what happens in this scene." });
  for (const t of (Array.isArray(seen.slips) ? seen.slips : []).slice(0, 2)) if (clip(t, 160)) list.push({ kind: "slip", text: clip(t, 160) });
  return list;
}

// Drawn styles are judged on the whole picture. In realistic ones the faces are cut out and compared on their own (faces_compare), so here we only ask who is there.
const LIKENESS = `the picture maker often draws the WRONG person, so do not assume anyone is who they should be. For each expected person, find the one in NEW PICTURE who is meant to be them. First write what you really see: "picture" = that person's apparent age in years, gray hair or not, hair, beard, face shape, build, from NEW PICTURE only; "sheet" = the same things from their SHEET only. Then compare the two, and the eyes, nose and lips. Always write the skin tone and the hair TEXTURE (tight coils, braids, waves, straight) in both. An age more than about 10 years apart, gray hair or beard on only one of them, a different beard, a clearly lighter or darker skin tone, or a different hair texture is a "no". Two or more small differences together (stubble, hair texture, skin tone, nose) are also a "no": it is somebody else. match is "yes", "unsure", "no" (clearly a different-looking person, age, hair or build) or "missing" (expected in the picture but not there). Light, expression, makeup, angle and clothes are NOT reasons for "no". If SCENE gives them a hat, a new hairstyle or covered hair, that is not a reason either. A person HAPPENING only mentions or faces may be off camera: that is not missing.`;
const PRESENT = `is each expected person there? match is "yes" or "missing" (expected in the picture but not there). Do not judge the faces: that is done separately. Leave "picture" and "sheet" empty. A person HAPPENING only mentions or faces may be off camera: that is not missing.`;
// A picture the page sends as text. Never kept unless the action says so.
function pictureOf(v: unknown): { buf: Uint8Array; type: string } | null {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(String(v || "")); if (!m) return null;
  try { const buf = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0)); return buf.length > 1500 && buf.length < 6 * 1024 * 1024 ? { buf, type: m[1] } : null; } catch { return null; }
}

// ---------- Every paid job is remembered (story_jobs, see story_jobs.sql) ----------
// The page picks the job's id (job_id), so if our answer gets lost it can ask about that exact job.
// The spot is saved BEFORE kie.ai is asked, so a closed page, a double tap or a second tab can't lose a job or pay for it twice.
type Kind = "film" | "picture" | "set" | "pack";
type Job = { id: string; kind: Kind; slot: string; task_id: string | null; status: string; saved_path: string | null; credits: number | null; error: string | null; created_at: string; updated_at: string; paid_with?: string | null };
const JOB = "id,kind,slot,task_id,status,saved_path,credits,error,created_at,updated_at,paid_with", OPEN = ["starting", "unsure", "working", "made"];
const age = (t: string) => Date.now() - new Date(t).getTime();
const now = () => new Date().toISOString();
const UNSURE = "The connection dropped while this was starting, so we can't tell if kie.ai began it. Look at your kie.ai log before you make it again.";
const NORECORD = "We couldn't reach your Studio's records, so we didn't start anything. Tap again.";
const THING = (k: Kind) => k === "film" ? "clip" : "picture";
const LATER = (k: Kind) => `Your ${THING(k)} is made, but it isn't saved here yet. We'll keep trying. You don't need to make it again.`;
// What we can honestly say about cost when kie.ai itself reports a failure.
const costOf = (d: any) => d?.creditsConsumed != null && Number(d.creditsConsumed) === 0 ? " kie.ai shows 0 credits used." : Number(d?.creditsConsumed) > 0 ? ` kie.ai shows ${Number(d.creditsConsumed)} credits used. Check your kie.ai log for a refund.` : " kie.ai normally refunds ones that fail. Your kie.ai log shows for sure.";

// Is one already going for this spot? Then give that one back instead of paying for another.
async function going(uid: string, kind: Kind, slot: string, again: boolean): Promise<Record<string, unknown> | null> {
  const { data, error } = await db.from("story_jobs").select(JOB).eq("user_id", uid).eq("kind", kind).eq("slot", slot).in("status", OPEN).maybeSingle();
  if (error) { console.log("story_jobs read", error.message); return { error: NORECORD }; }
  const j = data as Job | null; if (!j) return null;
  let st = j.status;
  if (st === "starting" && age(j.created_at) > 150000) { await db.from("story_jobs").update({ status: "unsure", error: UNSURE, updated_at: now() }).eq("id", j.id).eq("status", "starting"); st = "unsure"; }
  // again: she looked and chose to let the old one go. Never while it is simply still being made.
  if (again && (st === "unsure" || ((st === "working" || st === "made") && age(j.created_at) > 1800000))) {
    const { data: freed } = await db.from("story_jobs").update({ status: "failed", error: "She let this one go and started again.", updated_at: now() }).eq("id", j.id).eq("status", st).select("id");
    if (freed?.length) { if (j.paid_with === "credits") await release(db, j.id, "She let it go, so every credit came back"); return null; }
  }
  if (j.task_id) return { ok: true, task_id: j.task_id, job_id: j.id, resumed: true, made: st === "made" };
  return st === "unsure" ? { error: UNSURE, unsure: true, job_id: j.id } : { error: "This one is just starting. Give it a minute.", busy: true, job_id: j.id };
}
async function launch(key: string, uid: string, kind: Kind, slot: string, about: Record<string, unknown>, task: { model: string; input: unknown }, want?: unknown, pay = false): Promise<Record<string, unknown>> {
  const CS = pay ? await creditSettings(db) : null;
  if (pay && !CS) return { error: "Credits aren't open yet." };
  const { data: row, error } = await db.from("story_jobs").insert({ ...(UUID.test(String(want || "")) ? { id: String(want) } : {}), user_id: uid, kind, slot, ...about, ...(pay ? { paid_with: "credits" } : {}) }).select("id").single();
  if (error?.code === "23505") return (await going(uid, kind, slot, false)) || { error: "This one is just starting. Give it a minute.", busy: true };
  if (error || !row) { console.log("story_jobs save", error?.message); return { error: NORECORD }; }
  const put = (v: Record<string, unknown>) => db.from("story_jobs").update({ ...v, updated_at: now() }).eq("id", row.id);
  // Paying with credits: hold enough for it first. Not enough: nothing is started and nothing is kept.
  if (CS) {
    const vid = kind === "film", dur = Number((task.input as { duration?: number })?.duration) || 5;
    const est = vid ? clipKie(task.model === MOVE_VEO ? "veo" : "lite", dur) : picKie(task.model === GPT_EDIT || task.model === GPT_TEXT ? "gpt" : "budget");
    const need = !vid && (task.model === GPT_EDIT || task.model === GPT_TEXT) ? holdHd(CS) : holdFor(CS, vid ? "video" : "picture", est);
    const what = kind === "film" ? `Scene clip · ${task.model === MOVE_VEO ? "Veo, with sound" : dur + " sec"}` : kind === "set" ? "Set picture" : kind === "pack" ? "Expression picture" : "Scene picture";
    const left = await hold(db, uid, row.id, need, what);
    if (left < 0) {
      await db.from("story_jobs").delete().eq("id", row.id).is("task_id", null);
      if (left === -2) return { error: NORECORD };
      return { error: NOCREDITS, need, price: creditPrice(CS, vid ? "video" : "picture", est), balance: await walletBalance(db, uid) };
    }
  }
  const r = await kie(key, "/jobs/createTask", task);
  if (r.code === 200 && r.data?.taskId) {
    const task_id = String(r.data.taskId);
    let e = (await put({ task_id, status: "working" })).error; if (e) e = (await put({ task_id, status: "working" })).error;
    if (e) console.log("story_jobs task not saved", row.id, e.message); // the page still has it, and the first check saves it
    return { ok: true, task_id, job_id: row.id, ...(CS ? { balance: await walletBalance(db, uid) } : {}) };
  }
  console.log(kind, "createTask failed", r.code, r.msg, r.sure ? "" : "(no clear answer)");
  if (!r.sure || r.code === 200) { await put({ status: "unsure", error: UNSURE }); return { error: UNSURE, unsure: true, job_id: row.id }; }
  if (CS) {
    await put({ status: "failed", error: "It didn't start." }); await release(db, row.id, "It didn't start, so every credit came back");
    if (r.code === 401 || r.code === 402 || /credit|balance|insufficient/i.test(r.msg)) { await watchPool(db, CS, 0); return { error: POOL_LOW, pool: true, balance: await walletBalance(db, uid) }; }
    return { error: kieWhy(r.code, r.msg).replace(/ Add credits on kie\.ai, then tap again\./, ""), balance: await walletBalance(db, uid) };
  }
  const why = kieWhy(r.code, r.msg); await put({ status: "failed", error: why });
  return { error: why, detail: `kie.ai said: ${r.code} ${r.msg}`.slice(0, 200) };
}
// The page has kie.ai's number for a job but our record doesn't. It's only trusted when no other job here uses it and kie.ai knows it on this key.
async function taskOk(key: string, uid: string, tid: string): Promise<"yes" | "no" | "later"> {
  const { count, error } = await db.from("story_jobs").select("id", { count: "exact", head: true }).eq("user_id", uid).eq("task_id", tid);
  if (error || count == null) return "later";
  if (count) return "no";
  const r = await kie(key, `/jobs/recordInfo?taskId=${encodeURIComponent(tid)}`);
  if (!r.sure || [401, 402, 429].includes(r.code) || r.code >= 500) return "later"; // no clear answer about this job
  return r.code === 200 && r.data?.state && (!r.data.taskId || String(r.data.taskId) === tid) ? "yes" : "no";
}
// Is it ready? Each step (kie.ai → our storage → her card) is kept, so a problem only repeats the step that broke.
async function settle(key: string, uid: string, kind: Kind, slot: string, a: Record<string, unknown>, about: Record<string, unknown>, to: { bucket: string; path: (job: string) => string; link: (path: string) => PromiseLike<{ error: { message: string } | null }>; url: () => Promise<string | null> }): Promise<Record<string, unknown>> {
  const tid = clip(a.task_id, 120), jid = UUID.test(String(a.job_id || "")) ? String(a.job_id) : "";
  const mine = () => db.from("story_jobs").select(JOB).eq("user_id", uid).eq("kind", kind).eq("slot", slot);
  let q = jid ? await mine().eq("id", jid).maybeSingle() : tid ? await mine().eq("task_id", tid).order("created_at", { ascending: false }).limit(1).maybeSingle() : await mine().in("status", OPEN).maybeSingle();
  const wait = { status: "working", note: "We couldn't check just now. Trying again." };
  if (q.error) return wait;
  let j = q.data as Job | null;
  if (tid && (!j || (!j.task_id && OPEN.includes(j.status)))) { // started by a page opened before this was built, or its number wasn't saved: keep it from here on
    let o = j;
    if (!o) { const { data, error } = await mine().in("status", OPEN).maybeSingle(); if (error) return wait; o = data as Job | null; }
    const sure = o?.task_id ? "no" : await taskOk(key, uid, tid); if (sure === "later") return wait;
    if (o && sure === "yes") {
      const { error } = await db.from("story_jobs").update({ task_id: tid, status: "working", error: null, updated_at: now() }).eq("id", o.id).is("task_id", null).in("status", OPEN);
      if (error) { console.log("story_jobs number not saved", o.id, error.message); return wait; } // the page still has it, so the next check tries again
      const { data: k, error: ke } = await mine().eq("id", o.id).maybeSingle(); if (ke || !k) return wait; j = k as Job; // read back: another tab may have got here first
    } else if (!o) {
      if (sure === "no") return { error: "Unknown " + THING(kind) + "." };
      const { data: n } = await db.from("story_jobs").insert({ user_id: uid, kind, slot, ...about, task_id: tid, status: "working" }).select(JOB).maybeSingle(); j = n as Job | null; }
  }
  if (!j && jid && !tid) { const { data: o, error: oe } = await mine().in("status", OPEN).maybeSingle(); if (oe) return { status: "working", note: "We couldn't check just now. Trying again." }; j = o as Job | null; } // her tap joined one that was already going
  if (!j) return tid ? { error: "Unknown " + THING(kind) + "." } : { status: "none" };
  const paid = j.paid_with === "credits", HOST = (Deno.env.get("HOST_KIE_KEY") ?? "").trim();
  if (paid) key = HOST; // a job paid with credits was made on the studio's key
  const wallet = async () => paid ? { paid_credits: true, balance: await walletBalance(db, uid) } : {};
  if (j.status === "done") return { status: "done", credits: j.credits, url: await to.url(), ...(await wallet()) };
  if (j.status === "failed") { if (paid) await release(db, j.id); return { status: "failed", error: j.error || "kie.ai couldn't make it this time.", ...(await wallet()) }; }
  if (!j.task_id) return j.status === "unsure" || age(j.created_at) > 150000 ? { status: "unsure", error: UNSURE } : { status: "working", note: "Just starting." };
  const put = (v: Record<string, unknown>) => db.from("story_jobs").update({ ...v, updated_at: now() }).eq("id", j!.id);

  let used = j.credits, from = "";
  if (!j.saved_path) {
    const r = await kie(key, `/jobs/recordInfo?taskId=${encodeURIComponent(j.task_id)}`);
    if (r.code !== 200) return { status: "working", made: j.status === "made", note: kieWhy(r.code, r.msg), old: age(j.created_at) > 1800000 };
    const state = String(r.data?.state || "");
    if (state === "fail") {
      const why = kieWhy(0, String(r.data?.failMsg || "")).replace("picture", THING(kind)) + (r.data?.failMsg ? ` (kie.ai: ${String(r.data.failMsg).slice(0, 120)})` : "") + (paid ? " Your credits for it came back." : costOf(r.data));
      await put({ status: "failed", error: why, credits: r.data?.creditsConsumed ?? null });
      if (paid) await release(db, j.id);
      return { status: "failed", error: why, ...(await wallet()) };
    }
    if (state !== "success") return { status: "working", progress: r.data?.progress ?? null, old: age(j.created_at) > 1800000 };
    used = Number(r.data?.creditsConsumed) || null;
    try { from = (JSON.parse(r.data?.resultJson || "{}").resultUrls || [])[0] || ""; } catch { from = ""; }
  }
  // One save at a time (two tabs may both be checking).
  const { data: got } = await db.from("story_jobs").update({ status: "made", credits: used, claimed_at: now(), updated_at: now() }).eq("id", j.id).in("status", OPEN)
    .or(`claimed_at.is.null,claimed_at.lt.${new Date(Date.now() - 150000).toISOString()}`).select("id");
  if (!got?.length) return { status: "working", made: true, note: "Saving it now." };
  const later = async (step: string, why = "") => { console.log("made but not saved", kind, j!.id, step, why); await put({ error: `${LATER(kind)} (${step})`, claimed_at: null }); return { status: "working", made: true, step, note: LATER(kind), old: age(j!.created_at) > 1800000 }; };
  let path = j.saved_path || "";
  if (!path) {
    const f = from ? await grab(from, kind === "film") : null; if (!f) return later("download");
    path = to.path(j.id);
    const up = await db.storage.from(to.bucket).upload(path, f.buf, { upsert: true, contentType: f.type });
    if (up.error) return later("storage", up.error.message);
    await put({ saved_path: path });
  }
  const { error } = await to.link(path); if (error) return later("card", error.message);
  await put({ status: "done", error: null, claimed_at: null });
  if (paid) {
    const CS = await creditSettings(db);
    await creditSettle(db, CS, j.id, kind === "film" ? "video" : "picture", used);
    const bal = await kie(HOST, "/chat/credit"); if (bal.code === 200) await watchPool(db, CS, Number(bal.data));
  }
  return { status: "done", credits: used, url: await to.url(), ...(await wallet()) };
}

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
  // The member explicitly approves an angle board against the current close-up. No provider job.
  if (a.action === "face_angle_use") {
    const cid = String(a.character_id || ""), p = pictureOf(a.image);
    if (!UUID.test(cid) || !p || a.approved !== true) return out({ error: "Choose and approve the three-angle picture first." }, 400);
    const { data: ch } = await db.from("characters").select("id,lock,face_path,pack,updated_at").eq("id", cid).eq("user_id", uid).maybeSingle();
    if (!ch || isKid(ch.lock) || !clearFace(ch.face_path) || a.face_path !== ch.face_path) return out({ error: "The saved face has changed. Open it again before approving angles." });
    const to = ch.face_path + "-angles-" + crypto.randomUUID().slice(0, 8), B = db.storage.from("scene-pictures");
    if ((await B.upload(to, p.buf, { upsert: false, contentType: p.type })).error) return out({ error: "Couldn't save the angles. Tap again." });
    const { data: saved, error } = await db.from("characters").update({ pack: { ...(ch.pack || {}), facehold_board: to }, updated_at: now() }).eq("id", cid).eq("user_id", uid).eq("face_path", ch.face_path).eq("updated_at", ch.updated_at).select("id").maybeSingle();
    if (error || !saved) { await B.remove([to]); return out({ error: "The saved character changed. Open it again." }); }
    return out({ ok: true, path: to });
  }

  // Paying with Dream Cast credits: everything runs on the studio's kie.ai key and her credits pay for it (_shared/wallet.ts).
  const HOST_KIE = (Deno.env.get("HOST_KIE_KEY") ?? "").trim(), CS = await creditSettings(db);
  const credOn = !!CS?.enabled && HOST_KIE.length >= 16;
  const PAY = credOn && (a.pay === "credits" || (await db.rpc("credits_own_key_ok", { p_user: uid })).data === false);
  const key = PAY ? HOST_KIE : clip(a.key, 300);
  if (key.length < 16) return out({ error: "nokey" }, 400);

  // ---- start: one scene picture ----
  if (a.action === "start") {
    const sid = String(a.series_id || ""), epn = parseInt(String(a.episode), 10) || 0, n = parseInt(String(a.scene), 10) || 0;
    if (!UUID.test(sid) || !epn || !n) return out({ error: "Pick a scene first." }, 400);

    const { data: sr } = await db.from("story_series").select("id,title,choices,cast_list").eq("id", sid).eq("user_id", uid).maybeSingle();
    if (!sr) return out({ error: "I couldn't find that series. Refresh and try again." }, 404);
    const { data: sc } = await db.from("story_scenes").select("id,n,place,who,line,action,picture_prompt").eq("series_id", sid).eq("user_id", uid).eq("episode", epn).eq("n", n).maybeSingle();
    if (!sc) return out({ error: "That scene isn't saved yet. Refresh and try again." }, 404);
    const spot = `${sid}:e${epn}:s${n}`, open = await going(uid, "picture", spot, a.again === true); if (open) return out(open);
    let cq: any = await db.from("characters").select("id,name,lock,sheet_path,face_path,pack").eq("user_id", uid);
    if (cq.error) cq = await db.from("characters").select("id,name,lock,sheet_path,face_path").eq("user_id", uid); // before pack.sql
    const chars = cq.data as (Char & { pack?: Record<string, string> })[] | null;

    const engine = a.engine === "gpt" ? "gpt" : "budget"; // older pages send nothing and stay on Budget
    const cast: CastMember[] = Array.isArray(sr.cast_list) ? sr.cast_list : [];
    const inScene = sceneCast(cast, sc).slice(0, 3);
    const lk = lookOf(sr.choices as Record<string, unknown> | null);
    const kids = isKidsShow(sr.choices as Record<string, unknown> | null) || kidIn(inScene, chars);
    const stop = kidStop(uid, sr.choices as Record<string, unknown> | null, kids, [sc.action, sc.line, sc.picture_prompt]);
    if (stop) return out({ error: stop });
    const bare = lk === "Realistic" && !kids ? noCloseUp(inScene, chars) : [];
    if (bare.length) return out({ error: `${andNames(bare)} need${bare.length > 1 ? "" : "s"} a clear face first, so every picture shows the same person. Nothing was made and nothing was charged. Refresh this page and it will show you how.`, need_face: bare });
    // Standard blends people: with three of them it put June's jacket on Ann and left June out, twice (Dec 26). One person is fine; two or more need HD.
    const real = lk === "Realistic" && !kids;
    if (real && engine === "budget" && inScene.length > 1) return out({ error: `This scene has ${inScene.length} people in it. Standard mixes their faces and clothes up, so scenes with two or more people are made in HD. Nothing was made and nothing was charged. Refresh this page to see the HD price.`, need_hd: true });
    // What was already true earlier in this episode: used for clothes this scene doesn't name, and for what just happened here.
    const { data: earlier } = await db.from("story_scenes").select("n,place,action,picture_prompt").eq("series_id", sid).eq("user_id", uid).eq("episode", epn).lt("n", n);
    const past = earlier || [], worn = NEW_CLOTHES.test(`${sc.place || ""} ${sc.action || ""} ${sc.picture_prompt || ""}`) ? [] : [...past].sort((x, y) => y.n - x.n).filter((q) => placeMatch(q.place, sc.place)).map((q) => q.picture_prompt);
    const images: string[] = [], refs: string[] = [], looks: string[] = [], card: string[] = [], wears: Record<string, string> = {};
    for (const c of inScene) {
      const from = images.length;
      const saved = (chars || []).find((x) => x.name.toLowerCase() === String(c.name).toLowerCase());
      const face = saved?.face_path ? await signed("scene-pictures", saved.face_path) : null;
      // Never pay for a picture that would be drawn without somebody's real face.
      if (real && saved?.face_path && !face) return out({ error: `I couldn't open ${c.name}'s saved face just now. Nothing was made and nothing was charged. Tap again.` });
      if (face) { images.push(face); refs.push(`Picture ${images.length}: THE REAL ${c.name}, close up. This exact person: same length and width of face, same jaw, cheeks and neck, same eyes, nose and lips, same age, same gray hair or none.`); }
      const board = real ? angleBoard(saved) : null, bu = board ? await signed("scene-pictures", board) : null;
      if (board && !bu) return out({ error: `Couldn't open ${c.name}'s approved angles. Nothing was charged. Tap again.` });
      if (bu) { images.push(bu); refs.push(`Picture ${images.length}: ${c.name}'s APPROVED three-angle board: three-quarter right, right profile, left profile. One person, not three. Exact hair and age from these angles; do not copy their pose or clothing. ${HOLD_LOOK}`); }
      const sheet = !bu && saved?.sheet_path ? await signed("character-sheets", saved.sheet_path) : null;
      if (sheet) { images.push(sheet); refs.push(`Picture ${images.length}: ${c.name}'s character sheet (ONE person from several angles).`); }
      // Expression pack: one more picture of this face, the one that fits the scene. Only with up to 2 people, so pictures stay under the limit.
      const slot = feelOf(`${sc.picture_prompt || ""} ${sc.action || ""}`), pp = !real && inScene.length <= 2 ? (saved?.pack?.[slot] || saved?.pack?.a_q_left) : null;
      const pu = pp ? await signed("scene-pictures", pp) : null;
      if (pu) { images.push(pu); refs.push(`Picture ${images.length}: ${c.name} again (same person), from ${c.name}'s photo set${slot.startsWith("e_") && saved?.pack?.[slot] ? `, showing this scene's feeling` : ""}.`); }
      const w = dress(c.name, [sc.picture_prompt, ...worn]); if (w) wears[c.name] = w;
      card.push(`${card.length + 1}. ${c.name}${images.length > from ? ` = ${images.length - from > 1 ? `pictures ${from + 1} to ${images.length}` : `picture ${images.length}`}` : ""}.${w ? ` Wears: ${w}.` : ""}`);
      looks.push(saved ? `${c.name}: ${saved.lock}` : `${c.name}: ${c.look || c.about || ""}`);
    }
    // Same place, earlier in this episode (or, the first time here this episode, in an earlier one): that picture sets the room (and the outfits of anyone in both), so they don't change from scene to scene.
    // Best match is the one sharing the most people; with nobody in common, the first picture of that place sets the room.
    // The set for this place (Sets): its wide shot and Set Card keep the room the same in every scene, even the first one here.
    let setLine = "";
    const set = sc.place ? await setFor(uid, sid, sc.place) : null;
    if (set?.picture_path) {
      const night = !!set.night_path && NIGHT.test(`${sc.picture_prompt || ""} ${sc.action || ""} ${sc.place || ""}`);
      const su = await signed("scene-pictures", night ? set.night_path! : set.picture_path);
      if (su) { images.push(su); refs.push(`Picture ${images.length}: THE SET, an empty wide shot of this place${night ? " at night" : ""}. This is the room: keep its layout, landmarks, materials, colors and light exactly. Use a closer or different camera angle when SCENE needs one, but it is the same room.`); }
      const ru = set.reverse_path ? await signed("scene-pictures", set.reverse_path) : null;
      if (ru) { images.push(ru); refs.push(`Picture ${images.length}: the OTHER SIDE of the same room. Use it when the camera looks back the other way.`); }
    }
    if (set?.card_text) setLine = `\n\nSET CARD (this place never changes): ${clip(set.card_text, 1500)}`;
    let before = "", shared = 0, justBefore = "";
    if (sc.place) {
      // What just happened here, so things stay as they were left (an opened box stays open) even when the copied picture is older.
      const last = past.filter((q) => placeMatch(q.place, sc.place)).sort((x, y) => y.n - x.n)[0];
      if (last) justBefore = deed(last.action);
      const room = await roomPicture(uid, sid, epn, n, sc, cast, real && inScene.length > 0);
      // The words win over an older picture. A failed scene 1 put Malik in an olive coat, and scene 3 copied it although its own words said light tan.
      const allDressed = real && inScene.length > 0 && inScene.every((c) => wears[c.name]);
      const newDay = room.newDay; before = room.from; shared = room.shared;
      const u = room.path ? await signed("scene-pictures", room.path) : null; // For realistic cast scenes, only an empty room may be reused.
      if (u) { images.push(u); refs.push(`Picture ${images.length}: ${room.near ? "an earlier scene at the SAME house or building, seen from another spot. Keep the same building: wall material and color, door, steps, railings, windows, ground, plants and weather. SCENE decides where we stand" : "an earlier scene in this same place. Keep the same room or building: walls, door, steps, windows, furniture, lights and table setting"}. ${allDressed ? "Take ONLY the place from it. Do NOT copy anyone's clothes, face, hair or body from it, they may be wrong there: WHO IS WHO says what each person wears" : shared && newDay ? "It is from another day: do NOT copy anyone's clothes, face, hair or body from it" : shared ? "Also keep the clothes of the people who are in both scenes, unless SCENE names different clothes. Never copy a face, hair or body from it" : "The people in it are NOT in this scene: do not draw them or copy their faces, hair or clothes. If the person in this scene is facing them (across a counter, table or desk), show the OPPOSITE side of the room behind this person, in the same style, not the same window, street or wall"}, and do not repeat its pose, its camera angle or its passers-by. That moment is over: take a NEW photograph of the moment in SCENE, never a copy of that picture with someone added.`); } else before = "";
      // Somebody here wasn't in that picture: their clothes and bag come from the last scene that showed them.
      const wu = !(real && inScene.length) && room.wear && !room.wearWho.every((x) => wears[x]) ? await signed("scene-pictures", room.wear) : null;
      if (wu) { images.push(wu); refs.push(`Picture ${images.length}: ONLY for what ${room.wearWho.join(" and ")} wear${room.wearWho.length > 1 ? "" : "s"} and carr${room.wearWho.length > 1 ? "y" : "ies"} today: same clothes, same colors, same shoes, same bag, unless SCENE clearly names a change. Never copy its place, pose, faces or hair.`); before += ` clothes ${room.wearFrom}`; }
    }

    const tail = (lk === "Realistic" ? await avoidText() : "Vertical 9:16. No text, speech bubbles, logos or watermarks.") + " Never show real brand names, logos or writing on clothes, boxes, signs or products.";
    const refLine = refs.length
      ? `ATTACHED PICTURES, in order:\n${refs.join("\n")}\n${inScene.length ? `The approved close-up and approved angles (or sheet if there are no approved angles) are the truth for that person: copy the face shape, eyes, nose, lips, skin tone, hair length and texture, age and build exactly${lk === "Realistic" ? "" : ", drawn in the style below"}. If any written words disagree with them, follow the pictures. Do not beautify, lighten skin, slim, or change anyone's age. ${HOLD_LOOK} Sheets never set the clothes.` : "There are no main characters in this scene."}\n\n`
      : "";
    const who = looks.length ? `Who is in it:\n${looks.join("\n")}\n\n${CLOTHES}\n\nExactly ${inScene.length === 1 ? "one main character" : `${inScene.length} main characters`} in the frame, each shown only once, in the pose SCENE gives them (an attached picture may show them in an older pose: do not draw that one too). Add other people only if SCENE mentions them, in the background, and never looking like the people above. Someone the people above are only facing, talking to or handing something to is OFF CAMERA: no shoulder, arm, hand or back of a head at the edge of the frame, unless SCENE asks to see that person or for an over-the-shoulder shot. Show the moment as it happens, not a posed photo: people look at the camera only if SCENE says so.` : "Show only what SCENE describes.";
    // The action and the spoken line carry details the picture words often leave out (the fork he taps with, why they're clapping).
    const act = deed(sc.action), said = /^\s*(no one|nobody|none)?\s*$/i.test(sc.who || "") ? "" : clip(sc.line, 240);
    const moment = (justBefore ? `\n\nJUST BEFORE THIS (already happened, do not draw it again or add its people): ${justBefore} Objects stay the way that left them (opened stays open, moved stays moved), even if an attached picture shows them differently, unless SCENE says otherwise.` : "") + (sc.picture_prompt && act ? `\n\nWHAT IS HAPPENING: ${act} ${inScene.length ? 'Anyone named here who is not listed under "Who is in it" is off camera.' : "No main characters are on camera."}` : "") + (said ? `\n\nTHE MOMENT, for mood only, never written in the picture: ${isNarrator(sc.who) ? "A narrator (off camera, never drawn) says" : `${clip(sc.who, 60)} says`} "${said}"` : "");
    const whoIs = real && card.length ? `WHO IS WHO: exactly ${card.length === 1 ? "one main person" : `${card.length} different people, all of them clearly in the picture`}.\n${card.join("\n")}\n${card.length > 1 ? "Keep them apart: each has only their own face, age, hair, build and clothes. Never put one person's jacket, hair or features on another, and never leave one out.\n" : ""}\n` : "";
    const prompt = `${refLine}${whoIs}SCENE: ${clip(sc.picture_prompt || sc.action, 3000)}${moment}${kids ? "" : `\n${closeness(sc.picture_prompt)}`}\nEvery object is there only once: if the scene uses something that is also in the picture of the place (a sign, a box, a chair), it is that same one.${setLine}\n\nRULES: ${SCENE_RULES}\n\nSTYLE (every picture in this series): ${STYLE[lk]}${kids ? ` ${KID_STYLE} Every child is fully dressed in everyday clothes.` : ""}\n\n${who} ${tail}`.slice(0, 18000);

    const model = engine === "gpt" ? (images.length ? GPT_EDIT : GPT_TEXT) : images.length ? EDIT_MODEL : TEXT_MODEL;
    const input = engine === "gpt"
      ? { prompt, ...(images.length ? { input_urls: images } : {}), aspect_ratio: "9:16", resolution: "1K", quality: "high", output_format: "png" }
      : { prompt, ...(images.length ? { image_urls: images } : {}), output_format: "png", aspect_ratio: "9:16" };
    console.log("scene", epn, n, engine, inScene.length, "people", images.length, "pictures", before ? `outfits from scene ${before}` : "");
    return out(await launch(key, uid, "picture", spot, { series_id: sid, episode: epn, scene: n, engine }, { model, input }, a.job_id, PAY));
  }

  // ---- check: is it ready? task_id is optional: without it, the job saved for this scene is used. ----
  if (a.action === "check") {
    const sid = String(a.series_id || ""), epn = parseInt(String(a.episode), 10) || 0, n = parseInt(String(a.scene), 10) || 0;
    if (!UUID.test(sid) || !epn || !n) return out({ error: "Unknown picture." }, 400);
    const { data: sc, error: se } = await db.from("story_scenes").select("id,picture_path").eq("series_id", sid).eq("user_id", uid).eq("episode", epn).eq("n", n).maybeSingle();
    if (se) return out({ status: "working", note: "We couldn't check just now. Trying again." });
    if (!sc) return out({ error: "That scene isn't saved anymore." }, 404);
    // A new name every time, so an older picture is never written over. Short on purpose: the video maker turns away long links ("Images size exceeds limit", Dec 26).
    const path = (job: string) => `${uid}/s/${job}`;
    return out(await settle(key, uid, "picture", `${sid}:e${epn}:s${n}`, a, { series_id: sid, episode: epn, scene: n }, {
      bucket: "scene-pictures", path, url: async () => { const { data } = await db.from("story_scenes").select("picture_path").eq("id", sc.id).eq("user_id", uid).maybeSingle(); return data?.picture_path ? await signed("scene-pictures", data.picture_path) : null; },
      link: (p) => db.from("story_scenes").update({ picture_path: p, picture_check: null, updated_at: now() }).eq("id", sc.id).eq("user_id", uid),
    }));
  }

  // ---- inspect: does the finished picture match the cast, the room and the scene? ----
  if (a.action === "inspect") {
    const sid = String(a.series_id || ""), epn = parseInt(String(a.episode), 10) || 0, n = parseInt(String(a.scene), 10) || 0, as = parseInt(String(a.as), 10) || n;
    if (!UUID.test(sid) || !epn || !n) return out({ error: "Pick a scene first." }, 400);
    const { data: sr } = await db.from("story_series").select("choices,cast_list").eq("id", sid).eq("user_id", uid).maybeSingle();
    const { data: rows } = await db.from("story_scenes").select("id,n,place,who,line,action,picture_prompt,picture_path,picture_check,updated_at").eq("series_id", sid).eq("user_id", uid).eq("episode", epn).in("n", [n, as]);
    const sc = (rows || []).find((q) => q.n === n), shot = (rows || []).find((q) => q.n === as);
    if (!sr || !sc) return out({ error: "I couldn't find that scene. Refresh and try again." }, 404);
    const pic = shot?.picture_path ? await signed("scene-pictures", shot.picture_path) : null;
    if (!pic) return out({ error: `Scene ${n} needs its picture first.` });
    const { data: chars } = await db.from("characters").select("id,name,lock,sheet_path,face_path").eq("user_id", uid) as { data: Char[] | null };
    const cast: CastMember[] = Array.isArray(sr.cast_list) ? sr.cast_list : [];
    const inScene = sceneCast(cast, sc).slice(0, 3), lk = lookOf(sr.choices as Record<string, unknown> | null);
    const real = lk === "Realistic" && !kidIn(inScene, chars);
    // Who is really in the picture was settled first, from the faces (faces_find). This look may not say otherwise.
    const pick = (v: unknown) => (Array.isArray(v) ? v : []).map((x) => String(x).toLowerCase()), has = (l: string[]) => inScene.map((c) => c.name).filter((x) => l.includes(x.toLowerCase()));
    const found = real ? has(pick(a.found)) : [], absent = real ? has(pick(a.absent)).filter((x) => !found.includes(x)) : [], settled = found.length + absent.length > 0;
    const { data: before } = await db.from("story_scenes").select("n,place,picture_prompt").eq("series_id", sid).eq("user_id", uid).eq("episode", epn).lt("n", n).order("n", { ascending: false });
    const same = NEW_CLOTHES.test(`${sc.place || ""} ${sc.action || ""} ${sc.picture_prompt || ""}`) ? [] : (before || []).filter((q) => placeMatch(q.place, sc.place)).map((q) => q.picture_prompt), wear = real ? inScene.map((c) => [c.name, dress(c.name, [sc.picture_prompt, ...same])]).filter((q) => q[1] && !absent.includes(q[0])) : [];
    const parts: Part[] = [], show = (label: string, url: string) => { parts.push({ text: label }, { url }); };
    show("NEW PICTURE, the one to check:", pic);
    const names: string[] = [];
    for (const c of inScene) {
      const saved = (chars || []).find((x) => x.name.toLowerCase() === String(c.name).toLowerCase());
      const face = saved?.face_path ? await signed("scene-pictures", saved.face_path) : null;
      const sheet = saved?.sheet_path && !(real && face) ? await signed("character-sheets", saved.sheet_path) : null;
      if (!sheet && !face) continue; // nothing to compare with, so nothing to say about this person
      names.push(c.name);
      if (face) show(`CLOSE-UP of the real ${c.name}:`, face);
      if (sheet) show(`SHEET of ${c.name} (one person, several angles):`, sheet);
    }
    const room = sc.place ? await roomPicture(uid, sid, epn, n, sc, cast) : null;
    let ru = room?.path && room.path !== shot!.picture_path ? await signed("scene-pictures", room.path) : null;
    if (ru) show("EARLIER SCENE in the same place:", ru);
    else {
      // No earlier scene here yet: the set's wide shot is the room to match (Sets).
      const set = sc.place ? await setFor(uid, sid, sc.place) : null;
      ru = set?.picture_path ? await signed("scene-pictures", set.picture_path) : null;
      if (ru) show("EARLIER SCENE in the same place (an empty wide shot of the set):", ru);
    }
    // Same day, same person: the clothes should be the same too.
    const worn = room && !room.newDay ? (room.wear && room.wear !== shot!.picture_path ? room.wear : room.shared ? room.path : "") : "";
    const wu = worn && worn !== shot!.picture_path ? (worn === room?.path ? ru : await signed("scene-pictures", worn)) : null;
    if (wu && worn !== room?.path) show("CLOTHES, the last scene that showed them:", wu);
    const ask = `You check pictures for a ${lk === "Realistic" ? "realistic" : lk} TV series before they are used. Compare NEW PICTURE with the others.

PEOPLE expected, each shown once: ${names.length ? names.join("; ") : "nobody to compare"}.
WHERE: ${clip(sc.place, 200)}
SCENE: ${clip(sc.picture_prompt || sc.action, 2000)}
HAPPENING: ${deed(sc.action)}${settled ? `\nALREADY SETTLED from the faces, never say otherwise in any answer: ${found.length ? `${andNames(found)} ${found.length > 1 ? "are" : "is"} in NEW PICTURE` : ""}${found.length && absent.length ? "; " : ""}${absent.length ? `${andNames(absent)} ${absent.length > 1 ? "are" : "is"} not` : ""}. Someone may be drawn in another person's clothes; that is a clothes mistake, not a missing person.` : ""}

Answer these:
1. people: ${real ? PRESENT : LIKENESS}
2. room: compare the place with EARLIER SCENE: walls, windows, furniture, lights. ${ru ? 'match is "yes", "unsure" or "no" (clearly a different room). A different camera angle or the opposite side of the same room is fine.' : 'There is no earlier scene, so match is "yes".'}
3. moment: does NEW PICTURE show what SCENE describes: the main action, and the important objects? match is "yes", "unsure" or "no" (the main action or a key object is clearly wrong or absent). Small details are not a "no". NEW PICTURE is the moment the clip STARTS from, so what HAPPENING says someone does next (sets the box down, shuts the door, sits, leaves) may not be done yet: that is never a "no".
4. clothes: ${wear.length ? `each person should wear: ${wear.map((q) => `${q[0]}: ${q[1]}`).join(" | ")}. match is "no" when somebody clearly wears a different garment or color, or something that belongs to another person${wu ? `, or changed from ${worn === room?.path ? "EARLIER SCENE" : "CLOTHES"} while SCENE names no change` : ""}. Fill in "each" first, one line per person: "should" = the color and kind of their coat, top, trousers or dress from the words above; "sees" = the color and kind you really see on them now, looked at again and not copied from "should"; "same" = "yes", "no" or "hidden". Judge ONLY coats, tops, trousers, skirts and dresses. Shoes, glasses, chains, jewelry and bags never count, and warm or dim light is not another color, but light tan and dark olive are.` : wu ? `compare what each person wears and carries with ${worn === room?.path ? "EARLIER SCENE" : "CLOTHES"}. match is "yes", "unsure" or "no" (a different color or garment, or a different bag, on someone who is in both). If SCENE clearly names a change of clothes, match is "yes".` : 'there is nothing to compare, so match is "yes".'}
5. slips: up to 2 clear mistakes anyone would notice: extra fingers or limbs, the same person twice, an object floating, readable brand names. Usually empty.

Say "no" only when you are sure. Each why is one short plain sentence under 15 words for a non-technical person. Leave why empty when match is "yes".
Reply with ONLY this JSON: {"people":[{"name":"","picture":"","sheet":"","match":"","why":""}],"room":{"match":"","why":""},"moment":{"match":"","why":""},"clothes":{"each":[{"name":"","should":"","sees":"","same":""}],"match":"","why":""},"slips":[]}`;
    parts.push({ text: ask });
    const t0 = Date.now(), got = await lookAt(key, parts);
    if (!("said" in got)) return out({ error: [401, 402, 429].includes(got.code) ? kieWhy(got.code, got.msg) : "The picture check isn't answering right now. Your picture is saved and fine to use.", detail: `kie.ai said: ${got.code} ${got.msg}`.slice(0, 200) });
    const { said, credits, model } = got;
    const seen = readSeen(said);
    console.log("inspect", epn, n, as !== n ? `as ${as}` : "", names.length, "people", ru ? "room" : "no room", model, credits, "credits", Date.now() - t0, "ms");
    if (!seen) return out({ error: "The picture check gave an answer I couldn't read. Your picture is saved. Tap to check again.", credits });
    if (settled) seen.people = [];
    const problems = [...absent.map((x) => ({ kind: "face", text: `${x} isn't in this picture.` })), ...problemsOf(seen, names).filter((p) => !contradicts(p.text, found))];
    const older = (sc.picture_check as { before?: string } | null)?.before; const result = { ...(older ? { before: older } : {}), good: !problems.length, problems, checked: { people: settled ? found : names, room: !!ru, clothes: !!wu || wear.length > 0 }, at: new Date().toISOString() };
    // Keep it on the scene card. If the scene changed while we were looking (a new picture), this answer is about the old one: don't save it.
    if (as === n) { const { error } = await db.from("story_scenes").update({ picture_check: result }).eq("id", sc.id).eq("user_id", uid).eq("updated_at", sc.updated_at); if (error) console.log("inspect: couldn't save", error.message); }
    return out({ ok: true, ...result, seen, credits, model });
  }

  // ---- Fix character appearance (Dec 26): one person's hair, face or both, everything else stays. The old picture is always kept. ----
  if (a.action === "fix_start" || a.action === "fix_check" || a.action === "fix_use" || a.action === "fix_undo") {
    const sid = String(a.series_id || ""), epn = parseInt(String(a.episode), 10) || 0, n = parseInt(String(a.scene), 10) || 0, cid = String(a.character_id || "");
    if (!UUID.test(sid) || !epn || !n) return out({ error: "Pick a scene first." }, 400);
    const { data: sc } = await db.from("story_scenes").select("id,picture_path,picture_check,updated_at").eq("series_id", sid).eq("user_id", uid).eq("episode", epn).eq("n", n).maybeSingle();
    if (!sc) return out({ error: "That scene isn't saved yet. Refresh and try again." }, 404);
    const B = db.storage.from("scene-pictures"), CHANGED = { error: "This scene's picture changed. Refresh and look again. Nothing was charged.", stale: true };
    const current = !!sc.picture_path && sc.picture_path === a.picture_path;
    // Only this scene moves to the new picture. Neither file is ever written over or removed.
    // The way back is written in a second step: the database clears picture_check whenever the picture changes (picture_check.sql).
    const point = async (path: string, before: string) => {
      const q = await db.from("story_scenes").update({ picture_path: path, updated_at: now() }).eq("id", sc.id).eq("user_id", uid).eq("picture_path", sc.picture_path).eq("updated_at", sc.updated_at).select("picture_path,updated_at").maybeSingle();
      if (q.data) { const note = () => db.from("story_scenes").update({ picture_check: { before } }).eq("id", sc.id).eq("user_id", uid).eq("picture_path", path).is("picture_check", null); let e = (await note()).error; if (e) e = (await note()).error; if (e) console.log("way back not saved", sc.id, e.message); }
      return q;
    };
    if (a.action === "fix_undo") {
      const back = String((sc.picture_check as { before?: string } | null)?.before || "");
      if (!current) return out(CHANGED); if (!back.startsWith(`${uid}/`)) return out({ error: "There is no older picture to go back to." });
      if (!(await signed("scene-pictures", back))) return out({ error: "I couldn't open the older picture. Nothing was changed." });
      const { data, error } = await point(back, sc.picture_path); return out(error || !data ? CHANGED : { ok: true, ...data });
    }
    if (a.action === "fix_use") {
      if (!current) return out(CHANGED);
      const p = pictureOf(a.image); if (!p) return out({ error: "Couldn't read the fixed picture. Tap again." }, 400);
      const to = `${uid}/s/${crypto.randomUUID()}`; if ((await B.upload(to, p.buf, { upsert: false, contentType: p.type })).error) return out({ error: "Couldn't save it. Your old picture is still there. Tap again." });
      const { data, error } = await point(to, sc.picture_path);
      if (error || !data) { await B.remove([to]); return out(CHANGED); }
      return out({ ok: true, before: sc.picture_path, ...data });
    }
    if (!UUID.test(cid)) return out({ error: "Pick who to fix first." }, 400);
    const spot = `${sid}:e${epn}:s${n}:fix:${cid}`;
    if (a.action === "fix_check") { const jid = String(a.job_id || ""); if (!UUID.test(jid)) return out({ error: "Unknown picture." }, 400);
      return out(await settle(key, uid, "pack", spot, { ...a, task_id: undefined }, { character_id: cid }, { bucket: "scene-pictures", path: (job) => `${uid}/fix/${job}`, url: () => signed("scene-pictures", `${uid}/fix/${jid}`), link: () => Promise.resolve({ error: null }) })); }
    const open = await going(uid, "pack", spot, a.again === true); if (open) return out(open);
    if (!current) return out(CHANGED);
    const { data: ch } = await db.from("characters").select("id,name,lock,face_path").eq("id", cid).eq("user_id", uid).maybeSingle();
    if (!ch) return out({ error: "I couldn't find that character. Refresh and try again." }, 404);
    if (isKid(ch.lock)) return out({ error: "This is for grown-up characters." }, 400);
    if (!clearFace(ch.face_path)) return out({ error: `${ch.name} needs an approved close-up first. Nothing was charged.` });
    const part = a.part === "hair" || a.part === "face" ? a.part : "both", p = pictureOf(a.crop); if (!p) return out({ error: "Couldn't read that part of the picture. Nothing was charged." }, 400);
    const cut = `${uid}/fix/${crypto.randomUUID().slice(0, 13)}-cut`; if ((await B.upload(cut, p.buf, { upsert: false, contentType: p.type })).error) return out({ error: NORECORD });
    const cu = await signed("scene-pictures", cut), fu = await signed("scene-pictures", ch.face_path!); if (!cu || !fu) return out({ error: `I couldn't open ${ch.name}'s approved close-up just now. Nothing was charged. Tap again.` });
    return out(await launch(key, uid, "pack", spot, { character_id: cid, engine: "gpt" }, { model: GPT_EDIT, input: { prompt: fixPrompt(ch.name, part), input_urls: [cu, fu], aspect_ratio: "1:1", resolution: "1K", quality: "high", output_format: "png" } }, a.job_id, PAY));
  }

  // ---- film_ready: before the price, who still needs her own look? The film step below asks the same question again. ----
  if (a.action === "film_ready") {
    const sid = String(a.series_id || ""), epn = parseInt(String(a.episode), 10) || 0, ns = (Array.isArray(a.scenes) ? a.scenes : []).map((x) => parseInt(String(x), 10)).filter(Boolean).slice(0, 40);
    if (!UUID.test(sid) || !epn || !ns.length) return out({ error: "Pick a scene first." }, 400);
    const { data: sr } = await db.from("story_series").select("cast_list").eq("id", sid).eq("user_id", uid).maybeSingle();
    const { data: rows, error } = await db.from("story_scenes").select("n,who,action,picture_prompt,picture_path,picture_check,updated_at").eq("series_id", sid).eq("user_id", uid).eq("episode", epn).in("n", ns);
    if (error || !sr || !rows) return out({ error: "Couldn't check the pictures just now. Nothing was charged. Tap again." });
    return out({ ok: true, scenes: rows.map((q) => ({ n: q.n, path: q.picture_path, version: q.updated_at, people: needsLook(q.picture_check, q.picture_path, sceneCast((sr.cast_list || []) as CastMember[], q).slice(0, 3).map((c) => c.name)) })) });
  }

  // ---- film: this scene's picture becomes a moving clip, on her own kie.ai key ----
  if (a.action === "film") {
    const sid = String(a.series_id || ""), epn = parseInt(String(a.episode), 10) || 0, n = parseInt(String(a.scene), 10) || 0;
    if (!UUID.test(sid) || !epn || !n) return out({ error: "Pick a scene first." }, 400);
    const one = (cols: string) => db.from("story_scenes").select(cols).eq("series_id", sid).eq("user_id", uid).eq("episode", epn).eq("n", n).maybeSingle();
    let got: any = await one("id,place,who,line,action,picture_prompt,film_prompt,picture_path,picture_check,film_fix,updated_at");
    if (got.error) got = await one("id,place,who,line,action,picture_prompt,film_prompt,picture_path,updated_at"); // before sets.sql is run
    const sc: any = got.data;
    if (!sc) return out({ error: "That scene isn't saved yet. Refresh and try again." }, 404);
    if (!sc.picture_path) return out({ error: `Scene ${n} needs its picture first.` });
    const spot = `${sid}:e${epn}:s${n}`, open = await going(uid, "film", spot, a.again === true); if (open) return out(open);
    const { data: sr } = await db.from("story_series").select("choices,cast_list").eq("id", sid).eq("user_id", uid).maybeSingle();
    let cv: any = await db.from("characters").select("name,lock,voice").eq("user_id", uid);
    if (cv.error) cv = await db.from("characters").select("name,lock").eq("user_id", uid); // before the voice column
    const chars = (cv.data || null) as { name: string; lock: string; voice?: { direction?: string } | null }[] | null;
    const choices = (sr?.choices || null) as Record<string, unknown> | null, kids = isKidsShow(choices) || kidIn(sceneCast((sr?.cast_list || []) as CastMember[], sc), chars);
    const realFaces = lookOf(choices) === "Realistic" && !kids && sceneCast((sr?.cast_list || []) as CastMember[], sc).length > 0;
    // Every new realistic clip needs her explicit review of the exact current picture, even if the model passed it.
    // Existing jobs returned by going() above stay recoverable.
    if (realFaces && !reviewCurrent(sc.picture_path, sc.updated_at, a.face_review)) return out({ error: "Look at this scene's current picture and confirm the faces before filming. Nothing was charged.", need_face_review: true });
    // A person the check called wrong, wasn't sure about or never looked at needs her yes by name. "Yes to all the pictures" is not enough.
    const lookFor = (check: unknown, path: unknown) => lookedAt(needsLook(check, path, sceneCast((sr?.cast_list || []) as CastMember[], sc).slice(0, 3).map((c) => c.name)), a.face_review);
    if (realFaces) { const need = lookFor(sc.picture_check, sc.picture_path); if (need.length) return out({ error: `Scene ${n}: look at ${andNames(need.map((q) => q.name))} first and fix it or say yes. Nothing was charged.`, need_face_review: true, need_people: need }); }
    const stop = kidStop(uid, choices, kids, [sc.action, sc.line, sc.film_prompt]);
    if (stop) return out({ error: stop });
    // Pictures saved under a long name (one morning, Dec 26) get a short one for the video maker.
    let shot = String(sc.picture_path);
    if (shot.length > 90) { const to = `${uid}/s/${shot.slice(-36)}`, { error } = await db.storage.from("scene-pictures").copy(shot, to); if (!error || /exist|duplicate/i.test(error.message)) shot = to; }
    const u = await signed("scene-pictures", shot); if (!u) return out({ error: "Couldn't reach the scene picture. Tap again." });
    const engine = a.engine === "veo" ? "veo" : a.engine === "sound" ? "sound" : "lite", sound = engine !== "lite";
    const want = Number(a.seconds); const secs = Number.isFinite(want) && want > 0 ? Math.max(4, Math.min(15, Math.round(want))) : 5;
    const speaks = sc.who && sc.line && !/^no one$/i.test(String(sc.who));
    // Her saved voice for the speaker, as words: the video model makes its own voice, so this keeps the accent and tone the same.
    const sw = String(sc.who || "").trim().toLowerCase(), sf = sw.split(/\s+/)[0];
    const spk = speaks && chars ? (chars.find((c) => c.name.toLowerCase() === sw) || chars.find((c) => c.name.toLowerCase().split(/\s+/)[0] === sf)) : null;
    const vw = kids ? "" : String(spk?.voice?.direction || "").replace(/^Say this (in the voice of|as) /i, "").replace(/\s+/g, " ").trim().slice(0, 300);
    // Fix my clip: the member's picks, as plain lines. They come first so the short silent prompt never cuts them off.
    const fixes = (Array.isArray(sc.film_fix) ? sc.film_fix : []).map((k: string) => FIXES[k]).filter(Boolean).filter((t: string) => sound || t !== FIXES.words).join(" ");
    // Smooth cuts: when the next scene is in the same place and has its picture, this clip ends right on it.
    let last: string | null = null;
    if (!realFaces && a.link !== false && sc.place) {
      const { data: nx } = await db.from("story_scenes").select("place,who,action,picture_prompt,picture_path").eq("series_id", sid).eq("user_id", uid).eq("episode", epn).eq("n", n + 1).maybeSingle();
      // Only with the same people in both: gliding into a scene with somebody else in it turns one person into another.
      const list = (sr?.cast_list || []) as CastMember[], who = (q: any) => sceneCast(list, q).map((m) => m.name).sort().join("|");
      if (nx?.picture_path && here(nx.place) === here(sc.place) && who(nx) === who(sc) && String(nx.who || "").trim().toLowerCase() === String(sc.who || "").trim().toLowerCase()) last = await signed("scene-pictures", nx.picture_path);
    }
    const ending = last ? "The clip ends exactly on the second picture: move naturally from the first picture into it." : "In the last second everyone settles and the camera holds still.";
    // Who they are, so a face stays that face when the camera comes closer.
    const faces = sound && !kids ? sceneCast((sr?.cast_list || []) as CastMember[], sc).slice(0, 3).map((m) => faceLine(m.name, chars?.find((c) => c.name.toLowerCase() === m.name.toLowerCase())?.lock || m.look || "")).filter(Boolean).join(" ") : "";
    // Dec 26: a woman with her back to us turned around, and the video maker gave her a new face. It can only copy a face the picture shows.
    const hold1 = sound && !kids ? "One unbroken shot, no cuts to another angle. A face we see at the start stays in view and stays that same face. Anyone whose back or side is to us at the start stays turned that way until the end: they never turn to show their face. " : "";
    const what = clip(sc.film_prompt || sc.action, sound ? 1200 : Math.max(120, 300 - fixes.length));
    const keep = `${realFaces ? HOLD_LOOK + " Keep the starting head angle; do not reveal an unseen side or turn the head. " : ""}Keep everyone exactly as in the picture: same faces, skin tone, hair, bodies and outfits. Same place and light. No extra people. Each hand has five fingers. Nothing warps. No text or captions on screen.`;
    const prompt = sound
      ? `${kids ? `${KID_FILM} ` : ""}${fixes ? `${fixes} ` : ""}Vertical 9:16 video starting from this exact picture. ${what}${speaks ? (isNarrator(sc.who) ? ` An off-screen narrator says, as a calm voice-over: "${clip(sc.line, 300).replace(/"/g, "'")}" No one on screen speaks or moves their lips.` : ` ${clip(sc.who, 60)} says: "${clip(sc.line, 300).replace(/"/g, "'")}" ${vw ? `Voice: ${vw}` : `in a ${kids ? "cheerful cartoon" : "natural"} voice.`} Lips in sync. Only ${clip(sc.who, 60)} speaks; everyone else keeps their lips still.`) : " No one speaks."} ${faces ? `THE PEOPLE (nobody gets older, younger, grayer or grows a beard when the camera moves closer): ${faces} ` : ""}${hold1}${ending} ${keep} Natural room sound, no music.`
      : `${realFaces ? HOLD_LOOK + " Keep the starting head angle. " : ""}${kids ? `${KID_FILM} ` : ""}${fixes ? `${fixes} ` : ""}${what} ${fixes.includes("tripod") ? "" : "Slow gentle camera movement. "}${ending} ${keep} No one talks.`.slice(0, 640);
    const input = engine === "veo"
      ? { prompt, image_urls: last ? [u, last] : [u], aspect_ratio: "9:16", generation_type: "FIRST_AND_LAST_FRAMES_2_VIDEO", enable_translation: false }
      : { prompt, first_frame_url: u, ...(last ? { last_frame_url: last } : {}), aspect_ratio: "9:16", resolution: "720p", duration: secs, generate_audio: sound };
    if (realFaces) {
      const { data: latest } = await one("picture_path,picture_check,updated_at");
      if (!reviewCurrent(latest?.picture_path, latest?.updated_at, a.face_review) || lookFor((latest as { picture_check?: unknown } | null)?.picture_check, latest?.picture_path).length) return out({ error: "This scene changed while you were preparing to film. Review the new picture first. Nothing was charged.", need_face_review: true });
    }
    console.log("film", epn, n, engine, fixes ? "fixes" : "", last ? "smooth cut" : "");
    return out(await launch(key, uid, "film", spot, { series_id: sid, episode: epn, scene: n, engine }, { model: engine === "veo" ? MOVE_VEO : MOVE_LITE, input }, a.job_id, PAY));
  }

  // ---- film_check: is the clip ready? When it is, save it on the scene card. task_id is optional, as in check. ----
  if (a.action === "film_check") {
    const sid = String(a.series_id || ""), epn = parseInt(String(a.episode), 10) || 0, n = parseInt(String(a.scene), 10) || 0;
    if (!UUID.test(sid) || !epn || !n) return out({ error: "Unknown clip." }, 400);
    const { data: sc, error: se } = await db.from("story_scenes").select("id").eq("series_id", sid).eq("user_id", uid).eq("episode", epn).eq("n", n).maybeSingle();
    if (se) return out({ status: "working", note: "We couldn't check just now. Trying again." });
    if (!sc) return out({ error: "That scene isn't saved anymore." }, 404);
    // Each clip has its own file, and the scene card only moves to it once it is fully saved, so her old clip stays until then.
    return out(await settle(key, uid, "film", `${sid}:e${epn}:s${n}`, a, { series_id: sid, episode: epn, scene: n }, {
      bucket: "my-videos", path: (job) => `${uid}/story/${sid}/e${epn}-s${n}-${job}.mp4`,
      link: (p) => db.from("story_scenes").update({ clip_path: p, filmed: true, updated_at: now() }).eq("id", sc.id).eq("user_id", uid),
      url: async () => { const { data } = await db.from("story_scenes").select("clip_path").eq("id", sc.id).maybeSingle(); return data?.clip_path ? await signed("my-videos", data.clip_path) : null; },
    }));
  }

  // ---- faces_find: where is each person's face? The page cuts the faces out, so the next look is at faces only. ----
  if (a.action === "faces_find") {
    const p = pictureOf(a.image), who = (Array.isArray(a.people) ? a.people : []).map((x) => clip(x, 80)).filter(Boolean).slice(0, 3); if (!p || !who.length) return out({ error: "Nothing to look at." }, 400);
    let cq: any = await db.from("characters").select("id,name,lock,sheet_path,face_path,pack").eq("user_id", uid);
    if(cq.error) cq = await db.from("characters").select("id,name,lock,sheet_path,face_path").eq("user_id", uid);
    const chars = cq.data as (Char & {pack?: Record<string,string>})[] | null;
    // "one": a finished scene picture, not a sheet or a strip of frames. Then the saved close-ups go along, so it goes by the face and not by the jacket.
    const one = a.one === true, parts: Part[] = [{ text: "THE PICTURE to search:" }, { url: String(a.image) }], of = (n: string) => (chars || []).find((x) => x.name.toLowerCase() === n.toLowerCase());
    if (one || a.of === "clip") for (const n of who) { const c = of(n), u = clearFace(c?.face_path) ? await signed("scene-pictures", c!.face_path!) : null; if (u) parts.push({ text: `CLOSE-UP of ${n}, only to know who is who:` }, { url: u }); const board=angleBoard(c), b=board?await signed("scene-pictures",board):null; if(b) parts.push({text:`Approved angles of ${n}, same person:`},{url:b}); }
    const got = await lookAt(key, [...parts, { text: findAsk(who.map((n) => ({ name: n, look: clip(of(n)?.lock, 400) })), one, parts.length > 2) }]);
    const faces = "said" in got ? readFaces(got.said, who, one) : null; if (!faces || !("said" in got)) return out({ error: "The face check isn't answering right now." });
    return out({ ok: true, faces, credits: got.credits });
  }
  // ---- faces_compare: two faces, same size, side by side. LEFT is always the real one. One look per person. ----
  if (a.action === "faces_compare") {
    const pairs = (Array.isArray(a.pairs) ? a.pairs : []).slice(0, 9) as { name?: string; image?: string; angle_match?: boolean }[];
    const list = pairs.filter(q => clip(q.name, 80) && pictureOf(q.image));
    const sid = String(a.series_id || ""), epn = parseInt(String(a.episode), 10) || 0, n = parseInt(String(a.scene), 10) || 0;
    const isClip = a.of === "clip", col = isClip ? "clip_path" : "picture_path";
    const sc = UUID.test(sid) && epn && n ? (await db.from("story_scenes").select("id,clip_path,picture_path,picture_check,updated_at,who,action,picture_prompt").eq("series_id", sid).eq("user_id", uid).eq("episode", epn).eq("n", n).maybeSingle()).data : null;
    if (sid && (!sc || !sc[col] || sc[col] !== a.asset_path || sc.updated_at !== a.asset_version)) return out({ error: "The scene changed. Check the new version.", stale: true });
    // Count every expected cast member and every requested clip frame, even if the browser
    // could not find a head or supply a crop. Never mistake a partial comparison for a pass.
    const { data: sr } = sc ? await db.from("story_series").select("cast_list").eq("id", sid).eq("user_id", uid).maybeSingle() : { data:null };
    if (sc && !sr) return out({ error:"Couldn't check the saved cast. Try again." });
    const expected = sc ? sceneCast((sr?.cast_list || []) as CastMember[], sc).slice(0,3).map(c=>c.name) : [];
    const once = (q: { image?: string }) => lookAt(key, [{ url: String(q.image) }, { text: COMPARE }], "medium");
    const said = await Promise.all(list.map(async q => {
      const g = await once(q);
      return "said" in g && compared(g.said, "x").match !== "unseen" ? g : await once(q);
    }));
    const people = said.map((g, i) => {
      const name = clip(list[i].name, 80);
      const v = "said" in g ? compared(g.said, name) : { name, match: "unseen", text: "" };
      return { ...v, ok: v.match !== "unseen", ...(v.match === "yes" && list[i].angle_match !== true ? { match: "ask", text: `Look closely at ${name}: no approved reference from this angle.` } : {}) };
    });
    const missing = expected.filter(name => people.filter(q => q.name.toLowerCase()===name.toLowerCase() && q.ok).length < (isClip?2:1));
    const unseen = [...new Set([...missing,...(Array.isArray(a.unseen) ? a.unseen : []).map(x => clip(x,80)).filter(x => !sc || expected.some(q => q.toLowerCase() === x.toLowerCase())), ...people.filter(q => !q.ok || q.match === "unseen").map(q => q.name)])].filter(Boolean).slice(0,3);
    const problems = people.filter(q=>q.match==="no" || q.match==="ask").sort((a,b)=>Number(b.match==="no")-Number(a.match==="no")).filter((q,i,l)=>l.findIndex(z=>z.name===q.name)===i).map(q=>({kind:"face",text:q.text}));
    let check: Record<string, any> | null = null;
    if (sc) {
      const had = (sc.picture_check || {}) as Record<string, any>, complete = expected.length > 0 && people.length > 0 && !unseen.length && people.every(q=>q.match==="yes");
      check = isClip ? { ...had, clip: { path: sc.clip_path, good: complete, problems, unseen, at: now(), samples: people } } :
        { ...had, path: sc.picture_path, problems: [...problems, ...(had.problems || []).filter((p: { kind: string; text: string }) => p.kind !== "face" || /isn't in this picture\.$/.test(p.text))], checked: { ...(had.checked || { room:false }), people:[...new Set(people.map(q=>q.name))], faces:complete, unseen }, at:now(), samples:people };
      if (!isClip) check.good = complete && !check.problems.length;
      const { data: saved, error } = await db.from("story_scenes").update({ picture_check: check }).eq("id", sc.id).eq("user_id", uid).eq(col, sc[col]).eq("updated_at",sc.updated_at).select("id").maybeSingle();
      if (error || !saved) return out({ error:"This scene changed or the check could not be saved. Check again.", stale:true });
    }
    return out({ ok: true, people, problems, unseen, check, credits: said.reduce((n,g)=>n+("said" in g ? g.credits || 0 : 0),0) });
  }

  // ---- One real face per character. Nothing becomes the face without her yes. ----
  if (a.action === "face_make" || a.action === "face_check" || a.action === "face_use") {
    const cid = String(a.character_id || ""); if (!UUID.test(cid)) return out({ error: "Pick a character first." }, 400);
    const { data: ch } = await db.from("characters").select("id,name,lock,sheet_path,face_path").eq("id", cid).eq("user_id", uid).maybeSingle();
    if (!ch) return out({ error: "I couldn't find that character. Refresh and try again." }, 404);
    if (isKid(ch.lock)) return out({ error: "This is for grown-up characters." }, 400);
    const B = db.storage.from("scene-pictures"), dir = `${uid}/closeup`, tryPath = `${dir}/${cid}-try`, spot = `${cid}:close`;
    const notFace = async (img: unknown, name: string) => { const g = await lookAt(key, [{ url: String(img) }, { text: FACE_IN }]), ok = "said" in g ? faceIn(g.said) : null;
      return ok ? null : { error: ok === null ? "I couldn't check that picture just now. Nothing was charged. Tap again." : `I can't see ${name}'s whole face in that cut-out. Nothing was charged. Tap the face again, right on the nose.`, no_face: ok === false }; };
    if (a.action === "face_use") {
      // Not in /face/: that folder is for real photos she uploads, which outlive a new sheet. This one came from the sheet, so a new sheet retires it.
      const to = `${dir}/${cid}-${Date.now()}`; let bad: unknown;
      if (a.image) { const p = pictureOf(a.image); if (!p) return out({ error: "Couldn't read that picture. Try again." }, 400); const no = await notFace(a.image, ch.name); if (no) return out(no); bad = (await B.upload(to, p.buf, { upsert: true, contentType: p.type })).error; }
      else bad = (await B.copy(tryPath, to)).error;
      if (bad) return out({ error: "Couldn't save it. Tap again." });
      const { error } = await db.from("characters").update({ face_path: to, updated_at: now() }).eq("id", cid).eq("user_id", uid);
      if (error) { await B.remove([to]); return out({ error: "Couldn't save it. Tap again." }); }
      await B.remove([tryPath]); return out({ ok: true, face_path: to });
    }
    if (a.action === "face_make") {
      const open = await going(uid, "pack", spot, a.again === true); if (open) return out(open);
      const p = pictureOf(a.crop); if (!p) return out({ error: `Tap ${ch.name}'s face first.` }, 400);
      const no = await notFace(a.crop, ch.name); if (no) return out(no); // before anything is held or paid
      const cut = `${dir}/${cid}-cut`; if ((await B.upload(cut, p.buf, { upsert: true, contentType: p.type })).error) return out({ error: NORECORD });
      const cu = await signed("scene-pictures", cut), sheet = ch.sheet_path ? await signed("character-sheets", ch.sheet_path) : null; if (!cu) return out({ error: NORECORD });
      const prompt = `A sharp, clear close-up photograph of the person in the first attached picture. The first picture is ${ch.name}'s real face, cut out and enlarged, so it may be blurry: make it sharp WITHOUT changing who it is. ${sheet ? "The second picture is the full character sheet of the same person. " : ""}Same length and width of the face, same jaw, cheeks and neck, same eyes, nose and lips, same skin tone, same hairline, hair length and texture, same age. Gray hair stays gray, in the same places. Keep every mark. Do not make the person younger, more muscular, heavier, slimmer or better looking.

Head and shoulders, facing the camera straight on, calm neutral face, mouth closed. Plain light-gray background, soft even light, plain dark top. One person only. A real photo, natural skin. No text, logos or watermarks.

${ch.name}: ${clip(ch.lock, 1200)} If these words disagree with the pictures, follow the pictures.`;
      return out(await launch(key, uid, "pack", spot, { character_id: cid, engine: "gpt" }, { model: GPT_EDIT, input: { prompt, input_urls: [cu, ...(sheet ? [sheet] : [])], aspect_ratio: "1:1", resolution: "1K", quality: "high", output_format: "png" } }, a.job_id, PAY));
    }
    const c = await settle(key, uid, "pack", spot, a, { character_id: cid }, { bucket: "scene-pictures", path: () => tryPath, url: () => signed("scene-pictures", tryPath), link: () => Promise.resolve({ error: null }) });
    // "from" is the very picture the close-up was made from, never what happens to be on her screen.
    if (c.status === "none") { const { data } = await B.list(dir, { search: `${cid}-try`, limit: 1 }); if (data?.length) return out({ status: "done", url: await signed("scene-pictures", tryPath), from: await signed("scene-pictures", `${dir}/${cid}-cut`) }); }
    return out(c.status === "done" ? { ...c, from: await signed("scene-pictures", `${dir}/${cid}-cut`) } : c);
  }

  // ---- Sets: one Set Card and wide shot per place, so every scene there shows the same room ----
  if (a.action === "set_card" || a.action === "set_start" || a.action === "set_check") {
    const sid = String(a.series_id || ""), place = clip(a.place, 200), pk = here(place);
    if (!UUID.test(sid) || !pk) return out({ error: "Pick a place first." }, 400);
    const { data: sr } = await db.from("story_series").select("id,title,choices,story").eq("id", sid).eq("user_id", uid).maybeSingle();
    if (!sr) return out({ error: "I couldn't find that series. Refresh and try again." }, 404);
    const lk = lookOf(sr.choices as Record<string, unknown> | null);

    // set_card: the Studio reads every scene written in this place and writes the card. Text only, on her key, under a cent.
    if (a.action === "set_card") {
      const { data: rows } = await db.from("story_scenes").select("episode,n,place,action,picture_prompt").eq("series_id", sid).eq("user_id", uid).order("episode").order("n");
      const here_ = (rows || []).filter((q) => here(q.place) === pk).slice(0, 10);
      const notes = here_.map((q) => `- ${clip(q.picture_prompt || q.action, 400)}`).join("\n") || "- (no scenes written here yet)";
      const ask = `You design one reusable film set for a ${lk === "Realistic" ? "realistic" : lk} mini series called "${clip(sr.title, 120)}". The place: ${place}.
Scenes that happen here:
${notes}

Design ONE fixed set that works for all of these scenes. Reply with ONLY this JSON:
{"layout":"where the door, windows, main furniture and open floor are (left, right, back wall, center), 1-2 sentences","landmarks":["3 to 5 things that never move and make this place easy to recognize"],"materials":"floors, walls, counters, fabrics and their colors, 1 sentence","lighting":"light sources, direction, color and time of day, 1 sentence","props":["things that can move between scenes: cups, bags, papers"]}
Plain words. No people, no brand names, no writing on signs.`;
      const got = await lookAt(key, [{ text: ask }]);
      if (!("said" in got)) return out({ error: [401, 402, 429].includes(got.code) ? kieWhy(got.code, got.msg) : "The set writer isn't answering right now. Try again in a minute. If you want to be sure about cost, your kie.ai log shows every charge.", detail: `kie.ai said: ${got.code} ${got.msg}`.slice(0, 200) });
      let card: any = null;
      try { const t = got.said, i = t.indexOf("{"), j = t.lastIndexOf("}"); card = JSON.parse(t.slice(i, j + 1)); } catch { card = null; }
      if (!card || !card.layout) return out({ error: "The set writer gave an answer I couldn't read. Tap again. It cost less than a cent." });
      const list = (v: unknown) => (Array.isArray(v) ? v : []).map((x) => clip(x, 120)).filter(Boolean).slice(0, 6);
      const c = { layout: clip(card.layout, 400), landmarks: list(card.landmarks), materials: clip(card.materials, 300), lighting: clip(card.lighting, 300), props: list(card.props) };
      const text = `${place}. Layout: ${c.layout} Landmarks that never move: ${c.landmarks.join("; ")}. Materials and colors: ${c.materials} Lighting: ${c.lighting} Things that can move: ${c.props.join("; ") || "none"}.`;
      const { data: row, error } = await db.from("story_sets").upsert({ series_id: sid, user_id: uid, place, place_key: pk, card: c, card_text: text, updated_at: new Date().toISOString() }, { onConflict: "series_id,place_key" }).select("id,place,place_key,card,card_text,picture_path,night_path,reverse_path").single();
      if (error) { console.log("set_card save", error.message); return out({ error: /story_sets/.test(error.message) ? "Sets aren't switched on yet. (Run sets.sql in Supabase.)" : "Couldn't save the set. Tap again." }); }
      return out({ ok: true, set: row, credits: got.credits });
    }

    const set = await setFor(uid, sid, place);
    if (!set) return out({ error: "Write the Set Card first." }, 400);
    const view = ["night", "reverse", "fix"].includes(String(a.view)) ? String(a.view) : "wide";

    // set_start: the empty wide shot, or a view of it. Views start from the wide shot, so the room stays the same.
    const spot = `${sid}:${pk}:${view}`;
    if (a.action === "set_start") {
      const open = await going(uid, "set", spot, a.again === true); if (open) return out(open);
      const base = set.picture_path ? await signed("scene-pictures", set.picture_path) : null;
      if (view !== "wide" && !base) return out({ error: "Make the wide shot of this set first." });
      const fix = clip(a.fix, 300);
      if (view === "fix" && !fix) return out({ error: "Tell me what to change." });
      const tail = (lk === "Realistic" ? await avoidText() : "Vertical 9:16. No text, speech bubbles, logos or watermarks.") + " Never show real brand names, logos or writing on signs or products.";
      const card = `SET CARD: ${clip(set.card_text || place, 1500)}`;
      const ask = view === "night" ? "The SAME room as the attached picture, same camera, same layout, landmarks and materials. The only change: it is night. Lamps and lights are on, the windows are dark, the light is warmer."
        : view === "reverse" ? "The SAME room as the attached picture, seen from the opposite side: the camera stands near the back wall and looks back toward where the first camera stood. Same materials, colors, style and light. Every landmark stays where it really is in the room."
        : view === "fix" ? `The same picture as the attached one. Change only this: ${fix}. Keep everything else exactly the same: camera, layout, landmarks, colors and light.`
        : "An establishing wide shot of this place: eye level, wide lens, the whole room in view, clear layout, ready for scenes to be filmed here.";
      const prompt = `${ask}\n\n${card}\n\nNo people at all: an empty set, before the story happens. Leave out anything the story moves, breaks or brings in (signs, boxes, papers, bags).\n\nSTYLE (every picture in this series): ${STYLE[lk]}\n\n${tail}`.slice(0, 8000);
      const engine = a.engine === "gpt" ? "gpt" : "budget";
      const model = engine === "gpt" ? (base && view !== "wide" ? GPT_EDIT : GPT_TEXT) : base && view !== "wide" ? EDIT_MODEL : TEXT_MODEL;
      const imgs = base && view !== "wide" ? [base] : [];
      const input = engine === "gpt"
        ? { prompt, ...(imgs.length ? { input_urls: imgs } : {}), aspect_ratio: "9:16", resolution: "1K", quality: "high", output_format: "png" }
        : { prompt, ...(imgs.length ? { image_urls: imgs } : {}), output_format: "png", aspect_ratio: "9:16" };
      return out(await launch(key, uid, "set", spot, { series_id: sid, engine }, { model, input }, a.job_id, PAY));
    }

    // set_check: when it's ready, keep it on the set
    const path = setPath(uid, sid, set.id, view);
    const col = view === "night" ? "night_path" : view === "reverse" ? "reverse_path" : "picture_path";
    return out(await settle(key, uid, "set", spot, a, { series_id: sid }, {
      bucket: "scene-pictures", path: () => path, url: () => signed("scene-pictures", path),
      link: (p) => {
        // A new or fixed wide shot means the old night and other-side views no longer match it.
        const patch: Record<string, unknown> = { [col]: p, updated_at: now() };
        if (col === "picture_path") { patch.night_path = null; patch.reverse_path = null; }
        return db.from("story_sets").update(patch).eq("id", set.id).eq("user_id", uid);
      },
    }));
  }

  // ---- Expression pack: one picture per tap, on her own key. The page runs the 25 slots, a few at a time. ----
  if (a.action === "pack_start" || a.action === "pack_check") {
    const cid = String(a.character_id || ""), slot = String(a.slot || "");
    if (!UUID.test(cid) || !PACK[slot]) return out({ error: "Pick a character first." }, 400);
    const { data: ch } = await db.from("characters").select("id,name,lock,sheet_path,face_path").eq("id", cid).eq("user_id", uid).maybeSingle();
    if (!ch) return out({ error: "I couldn't find that character. Refresh and try again." }, 404);
    const spot = `${cid}:${slot}`;
    if (a.action === "pack_start") {
      const open = await going(uid, "pack", spot, a.again === true); if (open) return out(open);
      if (isKid(ch.lock)) return out({ error: "Expression packs are for grown-up characters." });
      const face = ch.face_path ? await signed("scene-pictures", ch.face_path) : null, sheet = ch.sheet_path ? await signed("character-sheets", ch.sheet_path) : null;
      if (!face && !sheet) return out({ error: `${ch.name} needs a character sheet first.` });
      const imgs = [face, sheet].filter(Boolean) as string[];
      const prompt = `The SAME person as the attached ${imgs.length > 1 ? "pictures (a face close-up and a character sheet)" : "picture"}: copy the face shape, eyes, nose, lips, skin tone, hair, age, build and every mark (freckles, beauty marks, piercings) exactly. Do not beautify, lighten skin, slim or change the age. Same art style as the attached sheet: photo-real if it is a photo, the same 3D or drawn style if it is not.

THIS PICTURE: ${PACK[slot]}.

Plain light-gray studio background, soft even light, sharp focus. Clothes: the same outfit as the sheet. One person only. Vertical 9:16. No text, logos or watermarks.

${ch.name}: ${clip(ch.lock, 1500)}`;
      const engine = a.engine === "gpt" ? "gpt" : "budget";
      const input = engine === "gpt" ? { prompt, input_urls: imgs, aspect_ratio: "9:16", resolution: "1K", quality: "high", output_format: "png" } : { prompt, image_urls: imgs, output_format: "png", aspect_ratio: "9:16" };
      return out(await launch(key, uid, "pack", spot, { character_id: cid, engine }, { model: engine === "gpt" ? GPT_EDIT : EDIT_MODEL, input }, a.job_id, PAY));
    }
    const path = `${uid}/pack/${cid}/${slot}`;
    return out(await settle(key, uid, "pack", spot, a, { character_id: cid }, {
      bucket: "scene-pictures", path: () => path, url: () => signed("scene-pictures", path),
      link: (p) => db.rpc("pack_put", { cid, uid, slot, path: p }),
    }));
  }

  return out({ error: "Unknown action." }, 400);
});
