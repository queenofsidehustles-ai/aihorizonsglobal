import { realismPrompt } from "../_shared/realism.mjs";
// Dream Cast Studio v2, phase 1: make pictures right in the Studio (no ChatGPT, no copy-paste).
// The member's own kie.ai key comes from her device with every request. It is used for that one call and never stored here
// (the one exception is whole-video, which holds it locked for one Make the whole video and deletes it when done),
// so she pays kie.ai directly and Monica never holds or carries anyone's credits.
// Actions (POST JSON, member's Supabase login in the Authorization header):
//   credit  {key}                                   → checks the key works and returns her kie.ai credit balance
//   start   {key, mode, character_id, ...}          → starts one picture; returns the job id
//            mode try_on: first picture of a character from her Step 1 taps
//            mode change: {source_job, changes}      → same person with her changes
//            mode sheet:  {source_job, changes?}     → her character sheet (saved under Your characters)
//            mode scene:  {scene, title, category} or {shoot_id} → a post picture (saved in My creations)
//            (a twin's try_on, change and sheet also use her own uploaded photo)
//            (a character started "From a picture" uses the picture saved with upload_ref for her try_on)
//            mode scene with product_id uses the photo of her own product; product_only: no character in it
//            mode scene with outfit_image: her character wears the outfit in that screenshot (Pinterest, a shop, anywhere)
//   read_photo {image, kind?}                       → reads the features from a photo (on her own kie.ai key). kind "start" = a starting picture, not a twin
//   upload_ref {character_id, image}                → the starting picture for a character made "From a picture"
//   product_photo {product_id, image}               → her photo of her own product
//            mode outfit: {outfit, color?} or {outfit_image} → her, head to toe, in that outfit (for a ready-made video)
//            (outfit and scene also take finish: {makeup, lips, ears, ...} from Complete My Look, see _shared/styling.ts)
//            mode ready:  {looks:[outfit job ids], faces?, place, shots, sounds, product_id?} → one finished 15-second video
//   ready_faces {key, character_id, image}          → where the two face close-ups are on her sheet
//   ready_cover {shoot_id, image}                   → a real frame of the video becomes its picture in My creations
//   check   {key, job_id}                           → asks kie.ai if it's ready; when ready, saves it and returns its link
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { askKie, WHY } from "../_shared/kie_ai.ts";
import { cast } from "./cast.ts";
import { namedIn, heardRight, aboutStudio, plainVideo } from "./named.mjs";
import { talkPlan, wantsTalk } from "./talk.mjs";
import { director } from "./director.ts";
import { film } from "./film.ts";
import { sameClothes, sameMoment, productClip, tryAgain, wornProduct } from "./product.ts";
import { AGENT_PRICE_DEFAULT, check as agentCheck, plan as agentPlan, productCheck, productClipCheck, type Plan as AgentPlan, shotCheck } from "./agent.ts";
import { isWorldMoment, selectWorldActivity, resolveWorldActivity, appendWorldReference, activityPlace, selectWorldPicture, worldPictureMatches, attachWorldPicture } from "./world-ready.mjs";
import { roomCompatible, roomLabel, lookRoom, sameRoom } from "../../hq/ready/template-locations.mjs";
import { cleanShots, FACE_ASK, faceBox, outfitPrompt, READY_CAT, READY_EXTEND_KIE, READY_MODEL, READY_VEO, readyClipPrompt, readyExtendPrompt, readyPrompt, shootPrompt } from "./ready.ts";
import { dayStart, LIMITS, mayGo, pocket, PRICE } from "./pocket.ts";
import { finishWords, readFinish, wantsOriginal } from "../_shared/styling.ts";
import { balance as walletBalance, readyPrice, charEngine, charPrices, clipKie, packBack, packUse, hold, holdFor, KIE_EST, NOCREDITS, picKie, POOL_LOW, price as creditPrice, prices as creditPrices, productPrice, release, settings as creditSettings, settle, watchPool } from "../_shared/wallet.ts";
import { isKid, kidChange, kidMove, kidProblem, KIDS_WHY, kidScene, kidSheet, kidsOpen, kidTryOn } from "../_shared/kids.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const db = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const KIE = "https://api.kie.ai/api/v1";
// Owner-approved release; explicit host allowlist, not any deployment.
const READY_PRODUCT_ENABLED = ["bmxlqgnutzwjaphqxrak.supabase.co","npomhoaxigydsxgqziwd.supabase.co"].includes(new URL(URL_).hostname);
// Models on kie.ai (change here if kie.ai renames them).
const TEXT_MODEL = "google/nano-banana";      // a picture from words only (first try-on)
const EDIT_MODEL = "google/nano-banana-edit"; // a picture from a reference picture (sheet, changes, scenes)
const PRO_MODEL = "nano-banana-pro";          // stronger likeness, about 9 cents (Post ideas "Pro look")
const GPT_TEXT = "gpt-image-2-6/sunburst-text-to-image"; // same engine, for a character's very first picture
const GPT_MODEL = "gpt-image-2-6/sunburst-image-to-image"; // the engine behind ChatGPT pictures and the main "Make it here" button, about 5 cents. Billed by size, so the real cost is saved in make_jobs.credits
// Make it move (picture → short clip). "lite" = Seedance lite, silent, cheapest; "veo" = Google Veo 3.1, with sound.
const MOVE_LITE = "bytedance/seedance-2-mini"; // cheapest current Seedance on kie.ai (v1-lite and 1.5 Pro were retired, Dec 2026)
const MOVE_VEO = "veo-3-1";
const MAX_WORKING = 4;

const ORIGINS = ["https://aihorizonsglobal.com", "https://www.aihorizonsglobal.com", "https://mydreamcaststudio.com", "https://www.mydreamcaststudio.com"];
// On the test database only, the test site's addresses are allowed too.
const TEST_OK = (o: string) => !URL_.includes("npomhoaxigydsxgqziwd") && (/^https:\/\/([a-z0-9-]+\.)?aihorizonsglobal\.pages\.dev$/.test(o) || o === "https://deploy-preview-331--celebrated-pika-89ca04.netlify.app");
const cors = (req: Request) => {
  const o = req.headers.get("origin") || "";
  return {
    "Access-Control-Allow-Origin": (ORIGINS.includes(o) || TEST_OK(o)) ? o : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
};

const AVOID_DEFAULT = "Real, unretouched look: visible skin texture, natural light, no plastic skin, no beauty filters. Vertical 9:16. No text, logos or watermarks.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const clip = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);

type Char = { id: string; name: string; lock: string; status: string; start_prompt: string | null; sheet_path: string | null; face_path: string | null };

// The same wording Dream Cast uses in ChatGPT (supabase-functions/dreamcast/index.ts), so pictures match either way.
const isMan = (lock?: string) => { const s = String(lock || "").split(/[.;]/)[0]; return /\b(man|male|gentleman|guy|boy|father|husband)\b/i.test(s) && !/\b(woman|female|lady|girl)\b/i.test(s); };
const pron = (c: Char) => (isMan(c.lock) ? { his: "his", one: "him" } : { his: "her", one: "her" });
const refLock = (c: Char, face = false) => { const p = pron(c); return `${face ? `Picture 1 is a close-up of ${c.name}'s face: copy ${p.his} face exactly from it (face shape, eyes, nose, lips, smile, skin tone, hairline, facial hair). Picture 2 is ${c.name}'s character sheet: use it for ${p.his} hair, skin tone and body. ` : ""}Use the attached ${face ? "pictures" : "character sheet"} of ${c.name} as the exact reference. Keep ${p.his} face, skin tone, undertone, hair and body shape exactly the same. Do not beautify, slim or change ${p.his} age. The sheet shows ${c.name} from several angles: it is the SAME person. Show only ONE ${c.name} in the picture. The sheet sets only ${p.his} face, skin, hair and body, never the clothes: dress ${p.one} for the scene (if no outfit is named, a stylish outfit that fits the scene, never the sheet's plain top or workout clothes).\n\nWho ${c.name} is: ${c.lock}`; };
const sheetPrompt = (c: Char) => { const p = pron(c); return `Create a professional character reference sheet of this exact person, ${c.name}. One wide 16:9 image on a plain light gray background, laid out like this:\n- Top row: 4 full-body views of ${c.name} standing relaxed: front, left side, right side and back.\n- Bottom left: 2 face close-ups: straight on, and three-quarter.\n- Right side: a clean panel with the name "${c.name}" at the top and short labeled lines: age, face shape, skin tone and undertone, eyes, nose, lips, brows, hair, body type, makeup, and any jewelry or piercings (say which side).\n\nIt is the SAME person in every view. Keep the face, skin tone, hair, makeup, body shape and proportions exactly the same as the attached picture. Do not beautify or change ${p.his} age.\nThe body: show the build written below exactly (plus-size stays plus-size and full-figured, curvy stays curvy, muscular stays muscular). If the attached picture only shows the face or upper body, take the body from that written build. Never slim, shrink or reshape the body.\nSame plain fitted black top and pants and white sneakers in every view. Soft even studio light, calm expression with a slight smile. No props, no logos, no watermark. Spell every word clearly.\n\nWho ${c.name} is: ${c.lock}`; };
const tryOnPrompt = (c: Char) => c.start_prompt && c.start_prompt.length > 40 ? c.start_prompt
  : `Make a realistic photo of ${c.name}: ${c.lock}\n\nNatural photo look: real skin texture, healthy glow, flattering natural light, a warm, relaxed expression. Vertical 9:16. No text, logos or watermarks.`;
const changePrompt = (c: Char, changes: string) => `Make a new picture of this same person, ${c.name}, with these changes: ${changes}.\nKeep everything else exactly the same as the attached picture: same face, same person, same setting and light. Show only one person.\nNatural photo look: real skin texture, flattering natural light. Vertical 9:16. No text, logos or watermarks.`;

// A twin: she uploaded her own photo and the Studio wrote the prompt from it. Her real photo leads every step, and it stays her face reference.
const TWIN_MARK = "Use my attached photo as the exact reference";
const isTwin = (c: Char) => !!c.face_path && /\/face\//.test(c.face_path) && String(c.start_prompt || "").startsWith(TWIN_MARK);
const twinRef = (c: Char) => `\n\nThe LAST attached picture is a real photo of ${c.name}. It is the truth for ${pron(c).his} face: match the face shape, eyes, nose, lips, skin tone, hairline and age to it exactly. Use it only for ${pron(c).his} likeness, not for the clothes, pose or background.`;
// "From a picture (keep some, change some)": the page writes the prompt with what to keep, and the picture waits here until she tries her on.
const START_MARK = "Use my attached picture only";
const refPath = (uid: string, cid: string) => `${uid}/ref/${cid}`;
// What the Studio can tick from a photo (same labels as the taps in hq/index.html, CB).
const PICKS: Record<string, string[]> = {
  gender: ["Woman", "Man"], age: ["Early 20s", "Mid 20s", "Late 20s", "30s", "40s", "50s", "60+"],
  face: ["Oval", "Round", "Heart", "Square", "Long", "Diamond"],
  depth: ["Fair", "Light", "Light-medium", "Medium", "Tan", "Brown", "Deep brown", "Rich deep"],
  under: ["Cool (pink)", "Warm (golden)", "Neutral", "Olive", "Red-brown"],
  eyes: ["Almond", "Round", "Hooded", "Monolid", "Deep-set", "Upturned"], eyecolor: ["Dark brown", "Brown", "Hazel", "Green", "Blue", "Gray"],
  nose: ["Straight", "Small", "Broad", "Wide bridge", "Aquiline"], lips: ["Full", "Medium", "Thin", "Full lower lip", "Defined bow"],
  brows: ["Natural full", "Thin arched", "Straight", "Soft feathered"],
  hair: ["Straight", "Wavy", "Curly", "Coily", "Locs", "Braids", "Twists", "Short cut", "Bald"], hlen: ["Very short", "Chin", "Shoulder", "Mid-back", "Long"],
  hstyle: ["Worn down", "Ponytail", "Bun", "Afro / picked out", "Half up", "Silk press"],
  hcolor: ["Black", "Dark brown", "Brown", "Honey blonde", "Blonde", "Auburn", "Burgundy", "Gray / silver"],
  mcut: ["Low fade", "Taper fade", "Waves", "Buzz cut", "Textured crop", "Twists on top", "Curly top", "Curly afro", "Long curls", "Locs", "Styled back", "Bald"],
  fhair: ["Clean-shaven", "Light stubble", "Short beard", "Full beard", "Goatee"],
  body: ["Slim", "Athletic", "Average", "Curvy", "Plus-size", "Muscular"], makeup: ["Bare", "Natural", "Soft glam", "Full glam"],
};
const PHOTO_WHY: Record<string, string> = {
  no_face: "I couldn't find a clear face in that photo. Try a close, front-facing one.",
  many: "There's more than one person in that photo. Use one with only you in it.",
  covered: "Your face is partly covered in that photo. Take off sunglasses or anything over your face and try again.",
  blurry: "That photo is too dark or blurry to read. Face a window and try again.",
  child: "Twins are for adults only. Use a photo of yourself, 18 or older.",
};
const START_WHY: Record<string, string> = {
  many: "There's more than one person in that picture. Use one with only one person in it.",
  covered: "The face is partly covered in that picture. Try one without sunglasses or anything over the face.",
  blurry: "That picture is too dark or blurry to read. Try a clearer one.",
  child: "Characters here are adults only. Use a picture of someone 18 or older.",
};
// A picture sent from the page (data URL) → bytes, or why not.
function dataPic(v: unknown, min: number, what: string): { buf: Uint8Array; type: string } | { error: string } {
  const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(String(v || ""));
  if (!m) return { error: `Pick a ${what}.` };
  let buf: Uint8Array; try { buf = Uint8Array.from(atob(m[2]), (ch) => ch.charCodeAt(0)); } catch { return { error: `Couldn't read that ${what}.` }; }
  if (buf.length < min || buf.length > 8 * 1024 * 1024) return { error: `That ${what} is too small or too big. Try another.` };
  return { buf, type: `image/${m[1]}` };
}

let avoidCache: { at: number; text: string } | null = null;
async function avoidText(): Promise<string> {
  if (avoidCache && Date.now() - avoidCache.at < 600000) return avoidCache.text;
  let text = AVOID_DEFAULT;
  try { const { data } = await db.from("kit_resources").select("body").eq("slug", "scenes").maybeSingle(); if (data) text = JSON.parse(data.body).avoid || AVOID_DEFAULT; } catch { /* keep default */ }
  avoidCache = { at: Date.now(), text };
  return text;
}

// kie.ai calls with the member's own key.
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
  } catch (e) { return { code: 503, msg: `unavailable: ${String(e).slice(0, 80)}`, data: null, sure: false }; }
}
const UNSURE = "The connection dropped while this was starting, so we can't tell if kie.ai began it. Look at your kie.ai log before you make it again.";
const UNSURE_CREDITS = "The connection dropped while this was starting. Your credits for it came back, so you can make it again.";
async function charged(job: string): Promise<number | null> {
  const { data } = await db.from("credit_ledger").select("kind,credits").eq("job_id", job);
  if (!data?.length) return null;
  const h = data.find((r: { kind: string }) => r.kind === "hold"), b = data.find((r: { kind: string }) => r.kind === "settle" || r.kind === "release");
  return h && b ? -Number(h.credits) - Number(b.credits) : null;
}
const costOf = (d: any) => d?.creditsConsumed != null && Number(d.creditsConsumed) === 0 ? " kie.ai shows 0 credits used." : Number(d?.creditsConsumed) > 0 ? ` kie.ai shows ${Number(d.creditsConsumed)} credits used. Check your kie.ai log for a refund.` : " kie.ai normally refunds ones that fail. Your kie.ai log shows for sure.";
const kieWhy = (code: number, msg: string) =>
  code === 401 || /auth|key|token/i.test(msg) ? "Your kie.ai key didn't work. Copy the whole key from kie.ai again and save it under My keys."
  : code === 402 || /credit|balance|insufficient/i.test(msg) ? "Your kie.ai account is out of credits. Add credits on kie.ai, then tap again."
  : code === 429 ? "kie.ai is busy. Wait a minute, then tap again."
  : /sensitive|policy|nsfw|safety/i.test(msg) ? "kie.ai said no to this picture. Try different words for the scene."
  : "kie.ai couldn't make it this time. Tap again.";

// A cartoon kid: their look says so, or they were made as one (so rewriting the words can't turn them into a realistic person).
// Which of her characters she named in her request. Whole names first (longest wins, so "Nia Brooks" beats "Nia"),
// then a first name that only one character has. Two with that first name: ask which one. A name with no sheet yet: say so.
// TWIN EXTRA PHOTOS (Dec 20 2026): up to 2 more real photos (another angle, smiling) next to her main photo, so the
// AI sees her face from more than one side and changes don't drift. Kept in twin-more/, sent with every twin picture.
const twinMorePath = (uid: string, cid: string, n: number) => `${uid}/twin-more/${cid}-${n}`;
async function twinMore(uid: string, cid: string): Promise<string[]> {
  const out: string[] = [];
  for (const n of [2, 3]) { const u = await signed("scene-pictures", twinMorePath(uid, cid, n)); if (u) out.push(u); }
  return out;
}
const twinMoreWords = (name: string, n: number) => n ? `\nThe ${n === 1 ? "next attached picture is another real photo" : `next ${n} attached pictures are more real photos`} of ${name} from other angles. Use them with the first photo for ${name}'s likeness only (face, skin, hair), never for clothes, pose or background.` : "";

// TALKING CLIP (Dec 20 2026, the UGC masterclass method): WHAT she says, HOW she says it, WHAT her face and body do,
// on a timeline matched to the words, with a locked camera. Built here from the writer's fields so it is never thin.
function productClaimProblem(value: unknown) {
  const s=String(value||"").normalize("NFKC").replace(/[’‘]/g,"'").replace(/\s+/g," ").toLowerCase();
  if (/\b(?:i|we)\s+(?:(?:have|had|really|personally|always|usually|just|finally|absolutely|honestly)\s+)*(?:use[ds]?|using|tried|try|bought|purchased|ordered|owned|wear|wore|worn|love[ds]?|prefer|recommend|rely|reach|swear|noticed|experienced|tested|chose|choose|keep|kept|found|felt|saw|switched|started)\b|\b(?:i|we)'(?:ve|d|m|re)\s+(?:(?:been|really|personally|always|just|finally|absolutely|honestly)\s+)*(?:us(?:e[ds]?|ing)|tried|trying|bought|purchased|owned|wearing|worn|lov(?:e[ds]?|ing)|relying|noticed|experienced|tested|chosen|found|felt|seen|switched|started)\b|\b(?:my|our)\s+(?:go[- ]to|favou?rite|daily routine|secret weapon|holy grail|skin|hair|results)\b|\b(?:works? for me|changed my life|every morning i|can't live without)\b/.test(s)) return "The AI avatar cannot claim personal use, preference or results. Describe the product instead.";
  if (/\b(?:cures?|treats?|heals?)\s+(?:acne|eczema|diabetes|cancer|depression|arthritis|disease)|\b(?:guaranteed results|miracle cure|risk[- ]free results)\b/.test(s)) return "Remove medical or guaranteed-results claims.";
  return "";
}

type Talk = { line: string; voice: { accent?: string; tone?: string; pace?: string; emotion?: string }; beats: { t: string; do: string }[]; hold?: string; cta?: boolean; pod?: boolean };
function talkOf(v: unknown): Talk | null {
  const t = v as Record<string, unknown> | null; if (!t || typeof t !== "object") return null;
  const line = clip(t.line, 400).replace(/"/g, "'").trim(); if (line.split(/\s+/).length < 3) return null;
  const vo = (t.voice || {}) as Record<string, unknown>;
  const beats = (Array.isArray(t.beats) ? t.beats : []).slice(0, 6).map((b: Record<string, unknown>) => ({ t: clip(b?.t, 12), do: clip(b?.do, 200) })).filter((b) => b.t && b.do);
  return { line, voice: { accent: clip(vo.accent, 40), tone: clip(vo.tone, 60), pace: clip(vo.pace, 40), emotion: clip(vo.emotion, 60) }, beats, hold: clip(t.hold, 200), cta: t.cta === true, pod: t.set === "podcast" };
}
function talkPrompt(t: Talk, man: boolean, product: boolean, face: string): string {
  const her = man ? "his" : "her", she = man ? "he" : "she", v = t.voice;
  const voice = [`a ${man ? "man" : "woman"}'s natural voice`, v.accent ? `${v.accent} accent` : "", v.tone ? `${v.tone} tone` : "", v.pace ? `${v.pace} pace` : "", v.emotion ? `feeling ${v.emotion}` : ""].filter(Boolean).join(", ");
  return [
    t.pod ? `Vertical 9:16 podcast clip, starting from this exact picture. One continuous take: ${she} is the host, seated at the microphone, talking on ${her} show.` : "Vertical 9:16 talking-to-camera video, starting from this exact picture. One continuous take, filmed like a real person talking to their phone.",
    `WHAT ${she.toUpperCase()} SAYS (these exact words, nothing added, nothing left out): "${t.line}"`,
    `HOW ${she.toUpperCase()} SAYS IT: ${voice}. Real, relaxed speech with small natural pauses, not an announcer. Precise lip-sync: ${her} lips match every word.`,
    t.beats.length ? `TIMELINE, matched to the words: ${t.beats.map((b) => `${b.t}: ${b.do}`).join(" ")}` : "",
    t.pod ? `FACE AND BODY: ${she} talks into the microphone like a real host: mostly looking at the camera, sometimes glancing away for a second to think, natural blinking, small nods, hands moving naturally above the table. ${she === "he" ? "He" : "She"} stays seated. The microphone and everything on the table stay exactly where they are, and the microphone never covers ${her} mouth.` : `FACE AND BODY: eye contact with the camera most of the time, natural blinking, a real smile when it fits the words. Small natural hand gestures only.${product ? ` ${t.hold || "Hold the product naturally at chest height with the label toward the camera; don't swing, tilt or wave it."} There is exactly ONE of the product, and it never changes shape, color or label.` : ""}${t.cta ? ` This is the call to action: ${she} says it straight to the camera with warm confidence.` : ""}`,
    "CAMERA: completely still, locked off on a tripod, the same framing as the first frame the whole time. No zoom, no push-in, no pan, no tilt, no cuts, no shake.",
    `CONTINUITY: the same person, face, hair, outfit, makeup, place and light from the first frame to the last.${face ? ` ${man ? "His" : "Her"} face is always this face: ${face}` : ""}`,
    "DON'T: no zooming or camera moves, no cuts, no exaggerated gestures, no stiff or robotic acting, no product morphing, no extra fingers (five on each hand), no extra people, no captions, subtitles or text on screen, no music.",
  ].filter(Boolean).join("\n");
}

// The product read-back saved on a product by spot-ideas: the details she saw, at most 6 short lines.
function keepOf(p: { ideas?: unknown } | null | undefined): string[] {
  const k = (p?.ideas as { keep?: unknown } | null)?.keep;
  return Array.isArray(k) ? k.map((x) => String(x ?? "").replace(/\s+/g, " ").trim().slice(0, 120)).filter(Boolean).slice(0, 6) : [];
}
// TikTok-safe: on unless the member switches it off. Keeps the picture or clip inside TikTok's rules (Dec 19 2026).
// Bold looks stay allowed (fitted, short, cut out), as in the fashion standards; only what gets posts restricted is ruled out.
const SAFE_PIC = "TIKTOK-SAFE: keep this safe to post on TikTok and Instagram. No nudity, nothing see-through, no lingerie, underwear, bra-only or towel-only looks, and no open robe. Swimwear only at a beach or pool, or when the outfit itself is swimwear. No poses or camera angles that focus on the chest, bottom or crotch. Fitted, short and cut-out clothes are fine.";
const SAFE_VID = SAFE_PIC + " No suggestive dancing, body rolls or slow pans over the body.";
function safeAdd(p: string, video: boolean, max: number): string {
  const add = "\n\n" + (video ? SAFE_VID : SAFE_PIC);
  return p.length + add.length <= max ? p + add : (video ? SAFE_VID : SAFE_PIC) + "\n\n" + p; // a long prompt gets it at the top, where it can't be cut off
}
async function kidChar(uid: string, c: { id: string; lock?: string | null }): Promise<boolean> {
  if (isKid(c.lock)) return true;
  const { count } = await db.from("make_jobs").select("id", { count: "exact", head: true }).eq("user_id", uid).eq("character_id", c.id).eq("category", "kid");
  return (count || 0) > 0;
}

// Her face close-ups for a clip: the newest pair the page cut from her sheet for Tap & Go, else her saved face picture.
async function moveFaces(uid: string, cid: string, facePath: string | null): Promise<string[]> {
  const out: string[] = [];
  try {
    const { data } = await db.storage.from("character-sheets").list(uid, { search: `ready2-${cid}-`, sortBy: { column: "created_at", order: "desc" }, limit: 40 });
    const hit = (data || []).map(f => f.name).find(nm => /-[0-9a-f]{12}-1$/.test(nm));
    if (hit) for (const k of [1, 2]) { const u = await signed("character-sheets", `${uid}/${hit.replace(/-1$/, "-" + k)}`); if (u) out.push(u); }
  } catch { /* fall through to her face picture */ }
  if (!out.length && facePath) { const u = await signed("scene-pictures", facePath); if (u) out.push(u); }
  return out;
}
async function signed(bucket: string, path: string, secs = 3600): Promise<string | null> {
  const { data } = await db.storage.from(bucket).createSignedUrl(path, secs);
  return data?.signedUrl ?? null;
}

// A product with nobody in the picture: the product is the star, so nothing here talks about a face.
const productMove = (motion: string, sound: boolean, asmr: string) => `Vertical 9:16 video starting from this exact picture. ${motion || "Slow, smooth camera push-in on the product while soft light moves across it."}
There is exactly ONE of the product the whole time: it never doubles, splits or appears a second time. The product stays exactly the same the whole time: same shape, size, colors, label and packaging. Never change or add words on it. Same place and light. If a hand shows, it has five fingers. Nothing appears, disappears or warps. No added text or captions.${sound ? (asmr ? ` ${asmrLine(asmr)}` : " Natural room sound, no music.") : ""}`;
const asmrLine = (asmr: string) => `Sound is the star: crisp, quiet, close-up ASMR of ${asmr}, in time with what we see. Silent room, no music.`;
// Her face, in words, from her look (face, skin, eyes, nose, lips only). Her body is copied from the picture, never from words:
// a written build can disagree with her real pictures and would reshape her.
const faceWords = (lock: string) => String(lock || "").split(/(?<=\.)\s+/).filter(t => /\b(face|cheeks|skin|eyes|nose|lips|brows|jaw|chin)\b/i.test(t) && !/\b(build|body|figure|waist|hips|tall|height|beautiful|attractive)\b/i.test(t)).join(" ").slice(0, 360);
const movePrompt = (who: string, motion: string, sound: boolean, asmr = "", face = "") => sound
  ? `Vertical 9:16 video starting from this exact picture. ${motion || `${who} moves naturally: a small smile, a slight turn of the head, relaxed hands, a slow gentle camera push-in.`}
Keep the same person from start to finish: same face, skin tone, hair, body, outfit, makeup and jewelry.${face ? ` Her face is always this face: ${face}` : ""} If she turns her head or looks away, the exact same face comes back; her face never changes into someone else's. Her body keeps exactly the size and shape it has in the first frame: never slimmer, thinner, taller or reshaped. Turns stay small, so her face stays in view. Keep the place and the light exactly the same. Anything in their hands stays ONE single item the whole time: it never doubles, multiplies or appears a second time, and no new objects float in. No extra people. Exactly two arms; each hand has five fingers. Nothing appears, disappears or warps. No text or captions on screen. ${asmr ? asmrLine(asmr) : "Natural room sound, no music."}`
  : `${(motion || `${who} smiles softly, turns ${who === "The man" ? "his" : "her"} head slightly and moves ${who === "The man" ? "his" : "her"} hands naturally`).slice(0, 230).replace(/[.!?\s]+$/, "")}. Slow gentle camera push-in. Keep the exact same person the whole time: same face, skin tone, hair, makeup, jewelry and outfit, and the same body size and shape, never slimmer. Her face stays in view. Anything in their hands stays one item. Same place and light. No extra people.`.slice(0, 480);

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

// The live switch for the Lip Combo template. A missing column or an error counts as off.
async function lipComboOn(db: { from: (t: string) => any }): Promise<boolean> {
  const { data, error } = await db.from("credit_settings").select("lip_combo_on").eq("id", 1).maybeSingle();
  return !error && data?.lip_combo_on === true;
}

Deno.serve(async (req) => {
  const CORS = cors(req);
  const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return out({ error: "POST only" }, 405);

  const a = await req.json().catch(() => ({})) as Record<string, unknown>;

  // The whole-video runner (whole-video function) works for a member while her page is closed.
  // It proves itself with the server's cron key, says which member, and may only start and check jobs.
  // That member was checked when she tapped Make the whole video.
  const cronKey = req.headers.get("x-cron-key") || "";
  let uid = "", asMember: ReturnType<typeof createClient>;
  const auth = req.headers.get("authorization") || "";
  if (cronKey) {
    const { data: k } = await db.from("hot_private").select("cron_key").eq("id", 1).maybeSingle();
    if (!k || cronKey !== k.cron_key || !UUID.test(String(a.as_user || "")) || !["start", "check"].includes(String(a.action))) return out({ error: "Not allowed." }, 403);
    uid = String(a.as_user); asMember = db;
  } else {
    // Who is asking: a signed-in Dream Cast Studio member.
    const { data: { user } } = await db.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
    if (!user) return out({ error: "Please sign in again." }, 401);
    asMember = createClient(URL_, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
    const { data: member } = await asMember.rpc("is_member");
    if (member !== true) return out({ error: "This is for Dream Cast Studio members." }, 403);
    uid = user.id;
  }

  // My World Tap & Go is restricted to approved projects and explicit member preview.
  const worldReadyEnabled=async()=>{
    if(cronKey||!["bmxlqgnutzwjaphqxrak.supabase.co","npomhoaxigydsxgqziwd.supabase.co"].includes(new URL(URL_).hostname)||Deno.env.get("DC_WORLD_TAPGO_ENABLED")!=="true")return false;
    const {data,error}=await asMember.rpc("dc_world_enabled");return !error&&data===true;
  };
  if(a.action==="world_ready_status")return out({ok:true,world_ready:await worldReadyEnabled()});
  // Separate, schema-gated capability: do not advertise until BOTH the edge
  // and the database snapshot migration are installed.
  const worldPictureEnabled=async()=>{
    if(cronKey||!["bmxlqgnutzwjaphqxrak.supabase.co","npomhoaxigydsxgqziwd.supabase.co"].includes(new URL(URL_).hostname))return false;
    const {data:member,error:me}=await asMember.rpc("dc_world_enabled");
    if(me||member!==true)return false;
    const {data,error}=await db.rpc("dc_world_picture_schema");
    return !error&&data===true;
  };
  if(a.action==="world_picture_status")return out({ok:true,world_picture:await worldPictureEnabled()});
  const templateLocationEnabled=async()=>{
    if(!READY_PRODUCT_ENABLED||!await worldPictureEnabled())return false;
    const {data,error}=await db.rpc("dc_world_template_location_schema");
    return !error&&data===true;
  };

  // Product Video account state is independent of device-local storage and needs no generation key.
  if(a.action==="pv_account"){
    if(cronKey)return out({error:"Not allowed."},403);
    if(a.list===true){
      const {data,error}=await db.from("product_video_drafts").select("product_id,character_id,state,updated_at").eq("user_id",uid).order("updated_at",{ascending:false}).limit(50);
      if(error)return out({error:"Couldn't load account drafts."},503);
      return out({ok:true,drafts:(data||[]).filter(d=>!d.state?.done).map(d=>({pid:d.product_id,star:d.character_id,photo:d.state?.photo}))});
    }
    const product=String(a.product_id||""),character=String(a.character_id||"");
    if(!UUID.test(product)||!UUID.test(character))return out({error:"Choose a product and avatar."},400);
    const [p,c]=await Promise.all([db.from("my_products").select("id").eq("id",product).eq("user_id",uid).maybeSingle(),db.from("characters").select("id").eq("id",character).eq("user_id",uid).maybeSingle()]);
    if(p.error||c.error)return out({error:"Couldn't reach the account."},503);
    if(!p.data||!c.data)return out({error:"Not your project."},403);
    if(a.save===true){
      const revision=Number(a.revision);
      if(!Number.isSafeInteger(revision)||revision<0||!a.state||typeof a.state!=="object"||Array.isArray(a.state)||JSON.stringify(a.state).length>200000)return out({error:"Invalid draft."},400);
      const {data,error}=await db.rpc("pv_account_save",{p_user:uid,p_product:product,p_character:character,p_revision:revision,p_state:a.state});
      if(error)return out({error:"Couldn't save the account draft."},503);
      return data?.revision?out({ok:true,revision:data.revision}):out({error:data?.error||"conflict"},409);
    }
    const [draft,slots]=await Promise.all([db.from("product_video_drafts").select("revision,state").eq("user_id",uid).eq("product_id",product).eq("character_id",character).maybeSingle(),db.from("product_video_slots").select("signature,slot,job_id,state,shoot_id").eq("user_id",uid).eq("product_id",product).eq("character_id",character)]);
    if(draft.error||slots.error)return out({error:"Couldn't load your account draft."},503);
    return out({ok:true,draft:draft.data,slots:slots.data||[]});
  }

  // Product Video: compare one finished picture with the real product photo. Once per picture, on the studio's own key, free to her.
  if(a.action==="pv_check"){
    if(cronKey)return out({error:"Not allowed."},403);
    const product=String(a.product_id||""),character=String(a.character_id||""),slot=String(a.slot||""),sig=String(a.signature||"");
    if(!UUID.test(product)||!UUID.test(character)||!["hero","picture0","picture1"].includes(slot)||!sig||sig.length>65536)return out({error:"Choose a picture."},400);
    const hash=[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(sig)))].map(b=>b.toString(16).padStart(2,"0")).join("");
    // deno-lint-ignore no-explicit-any
    const at=(q:any)=>q.eq("user_id",uid).eq("product_id",product).eq("character_id",character).eq("slot",slot).eq("signature_hash",hash);
    const {data:s,error:se}=await at(db.from("product_video_slots").select("job_id,state,remade,check_result")).maybeSingle();
    if(se||!s||s.state!=="done")return out({ok:true,skipped:true});
    const tell=(c:Record<string,unknown>)=>out({ok:true,job_id:s.job_id,match:c.match,sure:c.sure,note:c.note||"",remade:s.remade===true,remake:c.match===false&&c.sure===true&&s.remade!==true});
    if(s.check_result?.job===s.job_id)return tell(s.check_result);
    const CK=(Deno.env.get("DREAMCAST_STYLIST_KEY")||Deno.env.get("ANTHROPIC_API_KEY")||"").trim();
    if(!CK)return out({ok:true,skipped:true});
    const [j,p]=await Promise.all([db.from("make_jobs").select("result_path,source_path").eq("id",s.job_id).eq("user_id",uid).eq("mode","scene").eq("status","done").maybeSingle(),db.from("my_products").select("title,image_path").eq("id",product).eq("user_id",uid).maybeSingle()]);
    if(!j.data?.result_path||!p.data?.image_path)return out({ok:true,skipped:true});
    const [pic,real]=await Promise.all([signed("scene-pictures",j.data.result_path,900),signed("scene-pictures",p.data.image_path,900)]);
    if(!pic||!real)return out({ok:true,skipped:true});
    // The close-up is cut together with the full look, so its clothes have to match too.
    let wide:string|null=null;
    if(a.close===true){
      // New pictures record their exact source, for both Try-on and Talk + Show.
      if(j.data.source_path)wide=await signed("scene-pictures",j.data.source_path,900);
      else {
        // Older drafts: distinguish silent reels (picture1 is wide) from Talk + Show
        // (both numbered pictures are close-ups; the hero shoot is the wide reference).
        let parts:unknown[]=[];
        try { const v=JSON.parse(sig); if(Array.isArray(v))parts=v; } catch { /* legacy signature */ }
        if(parts[0]==="silent-reel-v2"&&slot==="picture0"){
          const {data:w}=await db.from("product_video_slots").select("job_id").eq("user_id",uid).eq("product_id",product).eq("character_id",character).eq("slot","picture1").eq("signature_hash",hash).eq("state","done").maybeSingle();
          const {data:wj}=w?await db.from("make_jobs").select("result_path").eq("id",w.job_id).eq("user_id",uid).eq("status","done").maybeSingle():{data:null};
          if(wj?.result_path)wide=await signed("scene-pictures",wj.result_path,900);
        } else if(parts[0]===product&&UUID.test(String(parts[1]||""))&&slot!=="hero"){
          const {data:w}=await db.from("shoot_list").select("picture_path").eq("id",parts[1]).eq("user_id",uid).eq("character_id",character).maybeSingle();
          if(w?.picture_path)wide=await signed("scene-pictures",w.picture_path,900);
        }
      }
      // Never report a full comparison when the reference cannot be loaded.
      if(!wide)return out({ok:true,skipped:true});
    }
    const r=await productCheck(CK,real,pic,{wide,worn:a.worn===true,carry:a.carry===true,close:a.close===true,title:String(p.data.title||"")});
    if(!r.ok)return out({ok:true,skipped:true});
    const {error:ue}=await db.from("studio_ai_usage").insert({user_id:uid,kind:"pv_check",tokens_in:r.usage?.input_tokens||0,tokens_out:r.usage?.output_tokens||0});
    if(ue)console.log("pv_check usage",ue.message); // only for the cost report, but never lost silently again
    const c={job:s.job_id,match:r.match,sure:r.sure,note:r.note,fix:r.fix,at:new Date().toISOString()};
    const {error:ce}=await at(db.from("product_video_slots").update({check_result:c})).eq("job_id",s.job_id);
    if(ce)return out({ok:true,skipped:true});
    return tell(c);
  }

  // Silent Product Video: sampled-frame quality review. Browser-supplied frames are advisory only.
  if(a.action==="pv_clip_check"){
    if(cronKey)return out({error:"Not allowed."},403);
    const product=String(a.product_id||""),character=String(a.character_id||""),slot=String(a.slot||""),sig=String(a.signature||""),jid=String(a.job_id||"");
    if(!UUID.test(product)||!UUID.test(character)||!UUID.test(jid)||!["clip0","clip1"].includes(slot)||sig.length>65536)return out({error:"Choose a saved silent product clip."},400);
    let parts:unknown[]=[];try{const v=JSON.parse(sig);if(Array.isArray(v))parts=v;}catch{}
    if(parts[0]!=="silent-reel-v2"||parts[2]!==product)return out({error:"Choose a saved silent product clip."},400);
    const hash=[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(sig)))].map(b=>b.toString(16).padStart(2,"0")).join("");
    // deno-lint-ignore no-explicit-any
    const at=(q:any)=>q.eq("user_id",uid).eq("product_id",product).eq("character_id",character).eq("signature_hash",hash).eq("slot",slot).eq("job_id",jid).eq("state","done");
    const {data:s,error:se}=await at(db.from("product_video_slots").select("job_id,check_result")).maybeSingle();
    if(se||!s)return out({ok:true,skipped:true});
    const report=(c:Record<string,unknown>)=>out({ok:true,job_id:jid,...(c.pending?{pending:Date.now()-Date.parse(String(c.at))<120000,skipped:Date.now()-Date.parse(String(c.at))>=120000}:c.skipped?{skipped:true}:{match:c.match,sure:c.sure,note:c.note||""})});
    if(s.check_result?.job===jid)return report(s.check_result);
    if(a.status_only===true)return out({ok:true,job_id:jid,needed:true});
    const frames=Array.isArray(a.frames)?a.frames:[];
    if(frames.length!==3||frames.some(f=>typeof f!=="string"||f.length<2000||f.length>500000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(f)))return out({error:"Three valid video frames are needed."},400);
    const key=(Deno.env.get("DREAMCAST_STYLIST_KEY")||Deno.env.get("ANTHROPIC_API_KEY")||"").trim();
    if(!key)return out({ok:true,skipped:true});
    const [j,p]=await Promise.all([db.from("make_jobs").select("source_path,result_path").eq("id",jid).eq("user_id",uid).eq("character_id",character).eq("mode","move").eq("status","done").maybeSingle(),db.from("my_products").select("image_path").eq("id",product).eq("user_id",uid).maybeSingle()]);
    if(!j.data?.result_path||!j.data?.source_path||!p.data?.image_path||p.data.image_path!==parts[3])return out({ok:true,skipped:true});
    const [approved,real]=await Promise.all([signed("scene-pictures",j.data.source_path,900),signed("scene-pictures",p.data.image_path,900)]);
    if(!approved||!real)return out({ok:true,skipped:true});
    const started={job:jid,pending:true,at:new Date().toISOString()};
    // Claim the once-per-job advisory check before AI. No extra schema or generation calls.
    const {data:claimed,error:ce}=await at(db.from("product_video_slots").update({check_result:started})).is("check_result",null).select("job_id").maybeSingle();
    if(ce||!claimed)return out({ok:true,job_id:jid,pending:true});
    const r=await productClipCheck(key,real,approved,frames as string[],slot==="clip0");
    if(r.ok){const {error:ue}=await db.from("studio_ai_usage").insert({user_id:uid,kind:"pv_check",tokens_in:r.usage.input_tokens||0,tokens_out:r.usage.output_tokens||0});if(ue)console.log("pv_clip_check usage",ue.message);}
    const c={job:jid,at:new Date().toISOString(),...(r.ok?{match:r.match,sure:r.sure,note:r.note}:{skipped:true})};
    const {error:save}=await at(db.from("product_video_slots").update({check_result:c}));
    return save?out({ok:true,skipped:true}):report(c);
  }

  // Read-only capability check: never send a look to a legacy backend that cannot verify a receipt.
  if(a.action==="import_status"){
    const project=new URL(URL_).hostname.split(".")[0];
    const environment=project==="bmxlqgnutzwjaphqxrak"?"test":project==="npomhoaxigydsxgqziwd"?"live":"unknown";
    return out({ok:true,import_version:2,environment});
  }

  // ---- Dream Cast credits (see _shared/wallet.ts). A member who pays with credits needs no kie.ai key of her own:
  // her jobs run on the studio's key and her credits pay for them. Her own key (if she has one) is kept for her older jobs.
  const HOST_KIE = (Deno.env.get("HOST_KIE_KEY") ?? "").trim();
  const CS = await creditSettings(db);
  const credOn = !!CS?.enabled && HOST_KIE.length >= 16;
  const ownKey = clip(a.key, 300);
  // Members who joined after credits opened always pay with credits; earlier members may still use their own key.
  const ownKeyOk = !credOn || cronKey ? true : (await db.rpc("credits_own_key_ok", { p_user: uid })).data !== false;
  const payCredits = credOn && !cronKey && (a.pay === "credits" || !ownKeyOk);
  if (payCredits) a.key = HOST_KIE;

  // Read-only capability and quote: no provider calls, holds, or generation.
  if (a.action === "ready_product_picture_status") {
    if (cronKey) return out({error:"Sign in first."},403);
    const est=picKie("gpt");
    const worldLocation=await templateLocationEnabled();
    return out({ok:true,open:READY_PRODUCT_ENABLED,version:1,world_location:worldLocation,world_import:worldLocation,credits:CS&&credOn?creditPrice(CS,"picture",est):null,reserve:CS&&credOn?holdFor(CS,"picture",est):null});
  }

  // The Director is test only, except its lip combo recipe: that is the Lip Combo template in Tap & Go. On the live site it has its
  // own switch, credit_settings.lip_combo_on. Off, or not there yet, means closed: nothing new starts and nothing else changes.
  if (typeof a.action === "string" && a.action.startsWith("director_")) {
    const testDb = new URL(URL_).hostname === "bmxlqgnutzwjaphqxrak.supabase.co", lips = !testDb && await lipComboOn(db);
    if (cronKey) return out({ error: "Sign in first." }, 403);
    if (!testDb) {
      if (a.action === "director_capability" && !lips) return out({ ok: true, open: false });
      if (a.action === "director_quote" && (!lips || a.recipe !== "combo" || a.type !== "lip")) return out({ error: "This kind of video isn't open yet." }, 403);
    }
    return await director(a, { db, uid, CS, credOn, enabled: !testDb ? lips : Deno.env.get("DIRECTOR_RUN_TEST") === "true" || (globalThis as Record<string, unknown>).DIRECTOR_RUN_TEST === true, out, signed, kie, host: HOST_KIE, safeAdd, kidChar, look: async (o: Parameters<typeof shotCheck>[1]) => {
      const CK = (Deno.env.get("DREAMCAST_STYLIST_KEY") || Deno.env.get("ANTHROPIC_API_KEY") || "").trim(); if (!CK) return null;
      const c = await shotCheck(CK, o); if (c.ok) { const { error: ue } = await db.from("studio_ai_usage").insert({ user_id: uid, kind: "pv_check", tokens_in: c.usage.input_tokens, tokens_out: c.usage.output_tokens }); if (ue) console.log("director check usage", ue.message); }
      return c;
    } });
  }

  // ---- wallet: her credit balance, the packs and the price of everything. Costs nothing. Gives the welcome credits once. ----
  if (a.action === "wallet") {
    if (!CS || !credOn) return out({ ok: true, on: false });
    // A Director video left unfinished for days gives its credits back before the balance is read. Test only, like the Director.
    if (new URL(URL_).hostname === "bmxlqgnutzwjaphqxrak.supabase.co") { const { error: se } = await db.rpc("director_sweep", { p_user: uid }); if (se) console.log("director_sweep", se.message); }
    const { data: w, error } = await db.rpc("credits_wallet", { p_user: uid });
    if (error) return out({ ok: true, on: false, note: "Couldn't open your credits just now." });
    const { data: led } = await db.from("credit_ledger").select("kind,credits,what,created_at,note").eq("user_id", uid).neq("kind", "hold").order("created_at", { ascending: false }).limit(15);
    return out({ ok: true, on: true, balance: Number(w?.balance) || 0, gift: Number(w?.gift) || 0, packs: CS.packs, prices: creditPrices(CS), history: led || [], own_key_ok: ownKeyOk, test: !URL_.includes("npomhoaxigydsxgqziwd") });
  }

  // ---- buy: the checkout link for a pack. The Stripe webhook adds the credits when it's paid. ----
  // On the test database only, the host can add a pretend pack (no card) to try everything end to end.
  if (a.action === "buy") {
    if (!CS || !credOn) return out({ error: "Credits aren't open yet." });
    const pack = CS.packs.find((p) => p.id === a.pack);
    if (!pack) return out({ error: "Pick a pack." }, 400);
    if (!URL_.includes("npomhoaxigydsxgqziwd")) {
      const { data: host } = await asMember.rpc("is_admin");
      if (host !== true) return out({ error: "Buying works on the real studio. On the test site only the host can add a pretend pack." });
      const fee = Math.round(pack.price_cents * 0.029) + 30, aside = Math.ceil(pack.credits / CS.video_markup);
      const { data: b, error } = await db.rpc("credits_buy", { p_user: uid, p_session: "test_" + crypto.randomUUID(), p_pi: null, p_pack: pack.id, p_credits: pack.credits, p_gross: pack.price_cents, p_fee: fee, p_set_aside: aside });
      if (error) return out({ error: "Couldn't add the pretend pack: " + error.message });
      return out({ ok: true, pretend: true, balance: Number(b) || 0 });
    }
    const { data: link } = await db.from("app_secrets").select("value").eq("name", "CREDIT_LINK_" + pack.id.toUpperCase()).maybeSingle();
    if (!link?.value) return out({ error: "This pack isn't for sale yet." });
    const { data: { user: u } } = await db.auth.admin.getUserById(uid);
    const url = new URL(link.value);
    url.searchParams.set("client_reference_id", uid);
    if (u?.email) url.searchParams.set("prefilled_email", u.email);
    return out({ ok: true, url: url.toString() });
  }

  // ---- set_face: pick one of her pictures as this character's face close-up (no kie.ai key needed) ----
  if (a.action === "set_face") {
    const sid = String(a.shoot_id || "");
    if (!UUID.test(sid)) return out({ error: "Pick a picture first." }, 400);
    const { data: row } = await db.from("shoot_list").select("character_id,picture_path").eq("id", sid).eq("user_id", uid).maybeSingle();
    if (!row?.picture_path || !row.character_id) return out({ error: "That picture isn't linked to a character." });
    const { error } = await db.from("characters").update({ face_path: row.picture_path, updated_at: new Date().toISOString() }).eq("id", row.character_id).eq("user_id", uid);
    return out(error ? { error: "Couldn't save it. Tap again." } : { ok: true });
  }

  // ---- upload_face: her own clear close-up (for a twin, her real photo) becomes the face reference ----
  if (a.action === "upload_face") {
    const cid = String(a.character_id || "");
    if (!UUID.test(cid)) return out({ error: "Pick a character first." }, 400);
    const { data: c } = await db.from("characters").select("id,lock").eq("id", cid).eq("user_id", uid).maybeSingle();
    if (!c) return out({ error: "I couldn't find that character." }, 404);
    if (await kidChar(uid, c)) return out({ error: KIDS_WHY.photo }, 400);
    const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(String(a.image || ""));
    if (!m) return out({ error: "Pick a photo." }, 400);
    let buf: Uint8Array; try { buf = Uint8Array.from(atob(m[2]), (ch) => ch.charCodeAt(0)); } catch { return out({ error: "Couldn't read that photo." }, 400); }
    if (buf.length < 5000 || buf.length > 8 * 1024 * 1024) return out({ error: "That photo is too small or too big. Try another." }, 400);
    const path = `${uid}/face/${cid}-${Date.now()}`;
    const up = await db.storage.from("scene-pictures").upload(path, buf, { upsert: true, contentType: `image/${m[1]}` });
    if (up.error) return out({ error: "Couldn't save it. Tap again." });
    const { error } = await db.from("characters").update({ face_path: path, updated_at: new Date().toISOString() }).eq("id", cid).eq("user_id", uid);
    return out(error ? { error: "Couldn't save it. Tap again." } : { ok: true });
  }

  // ---- upload_twin_more {character_id, image, n: 2|3}: another real photo of her for a twin (another angle, smiling). Free. ----
  if (a.action === "upload_twin_more") {
    const cid = String(a.character_id || ""), n = Number(a.n);
    if (!UUID.test(cid) || ![2, 3].includes(n)) return out({ error: "Pick a character first." }, 400);
    const { data: c } = await db.from("characters").select("id,lock").eq("id", cid).eq("user_id", uid).maybeSingle();
    if (!c) return out({ error: "I couldn't find that character." }, 404);
    if (await kidChar(uid, c)) return out({ error: KIDS_WHY.photo }, 400);
    const pic = dataPic(a.image, 5000, "photo"); if ("error" in pic) return out({ error: pic.error }, 400);
    const up = await db.storage.from("scene-pictures").upload(twinMorePath(uid, cid, n), pic.buf, { upsert: true, contentType: pic.type });
    return out(up.error ? { error: "Couldn't save it. Tap again." } : { ok: true });
  }

  // ---- upload_ref: the starting picture for a character made "From a picture" (one per character, replaced each time) ----
  if (a.action === "upload_ref") {
    const cid = String(a.character_id || "");
    if (!UUID.test(cid)) return out({ error: "Pick a character first." }, 400);
    const { data: c } = await db.from("characters").select("id,lock").eq("id", cid).eq("user_id", uid).maybeSingle();
    if (!c) return out({ error: "I couldn't find that character." }, 404);
    if (await kidChar(uid, c)) return out({ error: KIDS_WHY.photo }, 400);
    const p = dataPic(a.image, 5000, "picture"); if ("error" in p) return out({ error: p.error }, 400);
    const up = await db.storage.from("scene-pictures").upload(refPath(uid, cid), p.buf, { upsert: true, contentType: p.type, cacheControl: "0" });
    return out(up.error ? { error: "Couldn't save your picture. Tap again." } : { ok: true });
  }

  // ---- import_pic: a picture she made FREE in her own ChatGPT comes back into the studio. No credits, nothing made.
  // target "look": becomes a finished look for Tap & Go / the Closet (so she pays only to film it).
  // target "scene": goes on a Story Room scene card. The picture is her upload, or one already in My creations (shoot_id).
  if (a.action === "import_pic") {
    const target = String(a.target || "");
    if (!["look", "scene", "ref", "director"].includes(target) || (target === "director" && new URL(URL_).hostname !== "bmxlqgnutzwjaphqxrak.supabase.co" && !await lipComboOn(db))) return out({ error: "Unknown place for this picture." }, 400);
    let buf: Uint8Array, type: string;
    if (a.shoot_id) {
      if (!UUID.test(String(a.shoot_id))) return out({ error: "Pick a picture first." }, 400);
      const { data: sh } = await db.from("shoot_list").select("picture_path,character_id").eq("id", String(a.shoot_id)).eq("user_id", uid).maybeSingle();
      if (!sh?.picture_path || !sh.picture_path.startsWith(uid+"/") || (target==="look" && sh.character_id!==a.character_id)) return out({ error: "That picture is not in this character’s creations in this Studio." }, 404);
      const dl = await db.storage.from("scene-pictures").download(sh.picture_path);
      if (dl.error || !dl.data) return out({ error: "Couldn't open that picture. Tap again." });
      buf = new Uint8Array(await dl.data.arrayBuffer()); type = dl.data.type || "image/jpeg";
    } else { const p = dataPic(a.image, 5000, "picture"); if ("error" in p) return out({ error: p.error }, 400); buf = p.buf; type = p.type; }
    // "ref": an outfit picture the Studio sends along to ChatGPT with her look request (the plugin attaches it for her).
    if (target === "ref") {
      const path = `${uid}/gptref/${Date.now()}`;
      const up = await db.storage.from("scene-pictures").upload(path, buf, { upsert: true, contentType: type });
      return out(up.error ? { error: "Couldn't send the outfit picture. Tap again." } : { ok: true, path });
    }
    // "director": a reference picture from her phone or computer. Members can't write to this storage themselves, so the server saves it.
    if (target === "director") {
      if (!["image/jpeg", "image/png", "image/webp"].includes(type)) return out({ error: "Use a JPG, PNG or WebP picture." }, 400);
      const path = `${uid}/director/${crypto.randomUUID()}`;
      const up = await db.storage.from("scene-pictures").upload(path, buf, { upsert: false, contentType: type });
      return out(up.error ? { error: "Couldn't save your picture. Tap again." } : { ok: true, path });
    }
    if (target === "look") {
      const cid = String(a.character_id || ""); if (!UUID.test(cid)) return out({ error: "Pick who's starring first." }, 400);
      const { data: c } = await db.from("characters").select("id,lock").eq("id", cid).eq("user_id", uid).maybeSingle();
      if (!c) return out({ error: "I couldn't find that character." }, 404);
      if (await kidChar(uid, c)) return out({ error: KIDS_WHY.photo }, 400);
      // A member can bring back a finished picture she reviewed in her saved place.
      // This is an explicitly selected import, NOT a claim that Studio generated it.
      let importedRoom: Awaited<ReturnType<typeof resolveWorldActivity>>|null=null;
      if(a.ready_import_location!==undefined){
        const q=a.ready_import_location as Record<string,unknown>|null;
        if(!q||q.accept!==true||!a.import_id||!UUID.test(String(a.import_id))||typeof q.template!=="string"||!roomCompatible(q.template,q.slot)||isWorldMoment(q.template)||!await templateLocationEnabled())
          return out({error:"Choose an approved saved place before bringing back your picture. No credits were spent."},400);
        try{
          const selection=selectWorldPicture({slot:q.slot,version:q.version});
          importedRoom=await resolveWorldActivity(selection,async(slot:string,version:string)=>{
            const {data,error}=await db.rpc("dc_world_ready_resolve",{p_user:uid,p_character:cid,p_slot:slot,p_version:version});
            if(error)throw Error("Location unavailable");return data;
          },(path:string)=>signed("character-worlds",path,3600));
        }catch{return out({error:"Your saved place changed or couldn't be opened. Pick it again. No credits were spent."},409);}
      }
      const importFields=READY_PRODUCT_ENABLED?"id,result_path,shoot_id,world_scene_kind,world_location_slot,world_location_version,world_location_path":"id,result_path,shoot_id";
      const sameImportRoom=(row:Record<string,unknown>)=>importedRoom?row.world_scene_kind==="saved"&&row.world_location_slot===importedRoom.slot&&row.world_location_version===importedRoom.snapshot.world_location_version&&row.world_location_path===importedRoom.snapshot.world_location_path:!row.world_scene_kind;
      const id = String(a.import_id || crypto.randomUUID());
      if (!UUID.test(id)) return out({error:"Invalid picture retry. Choose the picture again."},400);
      const path = `${uid}/looks/${cid}-gpt-${id}`;
      const fail = () => out({error:"Could not verify your picture in this Studio. Retry the same picture."},503);
      const {data:existing,error:lookupError}=await db.from("make_jobs").select(importFields).eq("id",id).eq("user_id",uid).eq("character_id",cid).eq("mode","outfit").eq("status","done").maybeSingle();
      if(lookupError) return fail();
      if(existing && (existing.result_path!==path||!sameImportRoom(existing as unknown as Record<string,unknown>))) return fail();
      const creation = String(a.shoot_id || id);
      if(!existing){
        const up=await db.storage.from("scene-pictures").upload(path,buf,{upsert:true,contentType:type});
        if(up.error) return fail();
      }
      const check=await db.storage.from("scene-pictures").download(path);
      if(check.error||!check.data||check.data.size!==buf.byteLength) return fail();
      const url=await signed("scene-pictures",path); if(!url) return fail();
      if(!a.shoot_id){
        const {error:albumError}=await db.from("shoot_list").upsert({id:creation,user_id:uid,character_id:cid,title:"My ChatGPT picture",scene:clip(a.outfit,300)||"Made in ChatGPT",category:"Saved from ChatGPT",done:true,picture_path:path},{onConflict:"id",ignoreDuplicates:true});
        if(albumError) return fail();
      }
      const {data:album,error:albumCheck}=await db.from("shoot_list").select("id,picture_path").eq("id",creation).eq("user_id",uid).eq("character_id",cid).maybeSingle();
      if(albumCheck||!album?.picture_path||(!a.shoot_id&&album.picture_path!==path)) return fail();
      if(!existing){
        const {error}=await db.from("make_jobs").upsert({id,user_id:uid,character_id:cid,mode:"outfit",status:"done",result_path:path,shoot_id:creation,title:"My ChatGPT picture",scene:clip(a.outfit,300)||"Made in ChatGPT",...(importedRoom?importedRoom.snapshot:{})},{onConflict:"id",ignoreDuplicates:true});
        if(error) return fail();
      }
      const {data:row,error}=await db.from("make_jobs").select(importFields).eq("id",id).eq("user_id",uid).eq("character_id",cid).eq("mode","outfit").eq("status","done").maybeSingle();
      if(error||!row||row.result_path!==path||row.shoot_id!==creation||!sameImportRoom(row as unknown as Record<string,unknown>)) return fail();
      return out({ok:true,job_id:row.id,creation_id:album.id,url,storage_verified:true,...(importedRoom?{room:{slot:importedRoom.slot,version:importedRoom.snapshot.world_location_version}}:{})});

    }
    const sid = String(a.series_id || ""), epn = parseInt(String(a.episode), 10) || 0, n = parseInt(String(a.scene), 10) || 0;
    if (!UUID.test(sid) || !epn || !n) return out({ error: "Pick a scene first." }, 400);
    const { data: sc } = await db.from("story_scenes").select("id").eq("series_id", sid).eq("user_id", uid).eq("episode", epn).eq("n", n).maybeSingle();
    if (!sc) return out({ error: "I couldn't find that scene." }, 404);
    const path = `${uid}/${sid}/e${epn}-s${n}`;
    const up = await db.storage.from("scene-pictures").upload(path, buf, { upsert: true, contentType: type, cacheControl: "0" });
    if (up.error) return out({ error: "Couldn't save your picture. Tap again." });
    const { error } = await db.from("story_scenes").update({ picture_path: path, updated_at: new Date().toISOString() }).eq("id", sc.id).eq("user_id", uid);
    return out(error ? { error: "Couldn't save your picture. Tap again." } : { ok: true, path });
  }

  // ---- product_photo: her photo of her own product, used in every picture of it ----
  if (a.action === "product_photo") {
    const pid = String(a.product_id || "");
    if (!UUID.test(pid)) return out({ error: "Pick a product first." }, 400);
    const { data: prod } = await db.from("my_products").select("id,image_path").eq("id", pid).eq("user_id", uid).maybeSingle();
    if (!prod) return out({ error: "I couldn't find that product." }, 404);
    const p = dataPic(a.image, 2000, "product photo"); if ("error" in p) return out({ error: p.error }, 400);
    const path = `${uid}/products/${pid}-${Date.now()}`;
    const up = await db.storage.from("scene-pictures").upload(path, p.buf, { upsert: true, contentType: p.type });
    if (up.error) return out({ error: "Couldn't save the product photo. Tap again." });
    const { error } = await db.from("my_products").update({ image_path: path }).eq("id", pid).eq("user_id", uid);
    if (error) { await db.storage.from("scene-pictures").remove([path]); return out({ error: "Couldn't save the product photo. Tap again." }); }
    if (prod.image_path) await db.storage.from("scene-pictures").remove([prod.image_path]);
    return out({ ok: true, path });
  }

  // ---- import_picture: a picture she already has (made somewhere else) goes into this character's album ----
  if (a.action === "import_picture") {
    const cid = String(a.character_id || "");
    if (!UUID.test(cid)) return out({ error: "Pick a character first." }, 400);
    const { data: c } = await db.from("characters").select("id,name,lock").eq("id", cid).eq("user_id", uid).maybeSingle();
    if (!c) return out({ error: "I couldn't find that character." }, 404);
    if (await kidChar(uid, c)) return out({ error: KIDS_WHY.photo }, 400);
    const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(String(a.image || ""));
    if (!m) return out({ error: "Pick a picture." }, 400);
    let buf: Uint8Array; try { buf = Uint8Array.from(atob(m[2]), (ch) => ch.charCodeAt(0)); } catch { return out({ error: "Couldn't read that picture." }, 400); }
    if (buf.length < 5000 || buf.length > 8 * 1024 * 1024) return out({ error: "That picture is too small or too big. Try another." }, 400);
    const path = `${uid}/shoot/${crypto.randomUUID()}-${Date.now()}`;
    const up = await db.storage.from("scene-pictures").upload(path, buf, { upsert: true, contentType: `image/${m[1]}` });
    if (up.error) return out({ error: "Couldn't save it. Tap again." });
    const { data: row, error } = await db.from("shoot_list").insert({ user_id: uid, character_id: cid, title: clip(a.title, 120) || `${c.name} · my picture`, scene: "Uploaded picture", category: "My uploads", done: true, picture_path: path }).select("id").single();
    if (error) { await db.storage.from("scene-pictures").remove([path]); return out({ error: "Couldn't save it. Tap again." }); }
    if (a.as_face) await db.from("characters").update({ face_path: path, updated_at: new Date().toISOString() }).eq("id", cid).eq("user_id", uid);
    return out({ ok: true, id: row.id });
  }

  // ---- ready_cover: a ready-made video's own frame becomes its picture in My creations ----
  if (a.action === "ready_cover") {
    const sid = String(a.shoot_id || ""); if (!UUID.test(sid)) return out({ error: "Unknown video." }, 400);
    const { data: row } = await db.from("shoot_list").select("picture_path").eq("id", sid).eq("user_id", uid).eq("category", READY_CAT).maybeSingle();
    if (!row) return out({ error: "Unknown video." }, 404);
    const p = dataPic(a.image, 5000, "picture"); if ("error" in p) return out({ error: p.error }, 400);
    const path = `${uid}/shoot/${sid}-cover`;
    const up = await db.storage.from("scene-pictures").upload(path, p.buf, { upsert: true, contentType: p.type });
    if (up.error) return out({ error: "Couldn't save it." });
    const { error } = await db.from("shoot_list").update({ picture_path: path }).eq("id", sid).eq("user_id", uid);
    return out(error ? { error: "Couldn't save it." } : { ok: true });
  }

  // ---- cast: Dramatina's casting talk. Only the two host accounts for now; opening it to members means removing this check. ----
  if (a.action === "cast") {
    const { data: host } = await asMember.rpc("is_admin");
    if (host !== true) return out({ error: "Casting with Dramatina isn't open yet." }, 403);
    return out(await cast(a.key, a.turns, a.look));
  }

  // ---- film: Dramatina plans a scene picture and its clip with the member. Thinking only. Host accounts only for now. ----
  if (a.action === "film") {
    const { data: host } = await asMember.rpc("is_admin");
    if (host !== true) return out({ error: "Scenes with Dramatina aren't open yet." }, 403);
    const cid = String(a.character_id || ""); if (!UUID.test(cid)) return out({ error: "Pick who's starring first." }, 400);
    const { data: c } = await db.from("characters").select("id,name,lock").eq("id", cid).eq("user_id", uid).maybeSingle();
    if (!c) return out({ error: "I couldn't find that character. Refresh and try again." }, 404);
    if (await kidChar(uid, c)) return out({ error: KIDS_WHY.dramatina });
    return out(await film(a.key, { name: String(c.name), lock: String(c.lock || "") }, a.stage, a.turns, a.plan));
  }

  // ---- pocket: Dramatina's "Just go" switch, her daily limit, and what she has spent today. Costs nothing. Host accounts only for now. ----
  if (a.action === "pocket") {
    const { data: host } = await asMember.rpc("is_admin");
    if (host !== true) return out({ error: "Casting with Dramatina isn't open yet." }, 403);
    if (a.on !== undefined || a.limit !== undefined) {
      const row: Record<string, unknown> = { user_id: uid, updated_at: new Date().toISOString() };
      if (a.on !== undefined) row.just_go = a.on === true;
      if (a.limit !== undefined) { if (!LIMITS.includes(Number(a.limit))) return out({ error: "Pick one of the limits shown." }, 400); row.daily_cents = Number(a.limit); }
      const { error } = await db.from("dramatina_settings").upsert(row, { onConflict: "user_id" });
      if (error) return out({ error: "Couldn't save that. Tap again." });
    }
    const p = await pocket(db, uid, dayStart(a.day_start));
    return out(p ? { ok: true, ...p } : { error: "I couldn't check today's spending. I'll ask before each picture." });
  }

  // ---- Dramatina the agent (agent.ts). One sentence in, one finished reel out. Host accounts only for now. ----
  // agent_plan: thinking only, costs the member nothing. agent_go: holds the one Dramatina price under the run's id.
  // Jobs started with that run_id are covered by it (the look, the video and one free redo). agent_done charges it, agent_fail gives it back.
  if (typeof a.action === "string" && a.action.startsWith("agent_")) {
    const { data: host } = await asMember.rpc("is_admin");
    if (host !== true) return out({ error: "Dramatina's one-sentence videos aren't open yet." }, 403);
    const AKEY = (Deno.env.get("DREAMCAST_STYLIST_KEY") || Deno.env.get("ANTHROPIC_API_KEY") || "").trim();
    const price = Number((await db.from("credit_settings").select("agent_price").eq("id", 1).maybeSingle()).data?.agent_price) || AGENT_PRICE_DEFAULT;
    const runOf = async (id: unknown) => UUID.test(String(id || "")) ? (await db.from("dramatina_runs").select("*").eq("id", String(id)).eq("user_id", uid).maybeSingle()).data : null;
    const usage = async (kind: string, u: { input_tokens?: number; output_tokens?: number } | undefined) => { try { await db.from("studio_ai_usage").insert({ user_id: uid, kind, tokens_in: u?.input_tokens || 0, tokens_out: u?.output_tokens || 0 }); } catch { /* only a record */ } };

    // Can this character make a talking video, and in which saved rooms? Only looked up; nothing is started. Null: My World isn't open for this member.
    const talkFor = async (c: { id: string; name: string }, o: { text: string; topic: string; wanted: boolean }) => {
      try {
        const { data: open } = await db.from("dc_world_preview_members").select("user_id").eq("user_id", uid).maybeSingle(); if (!open) return null;
        const { data: v } = await db.from("characters").select("voice").eq("id", c.id).eq("user_id", uid).maybeSingle(); if (v?.voice?.age === "Kid") return null;
        const { data: s } = await db.from("dc_world_slots").select("slot,active,approved_version").eq("character_id", c.id);
        return talkPlan({ ...o, name: c.name, rooms: (s || []).filter((x) => x.active && x.approved_version).map((x) => x.slot), voice: !!v?.voice });
      } catch (e) { console.log("agent talk", String(e)); return null; }
    };
    if (a.action === "agent_plan") {
      if (!AKEY) return out({ error: "Dramatina is being set up. Try again soon." });
      const command = heardRight(clip(a.command, 600)); if (command.length < 3) return out({ error: "Tell Dramatina what you'd like to make." }, 400);
      // Her answer to Dramatina's question comes with the request it belongs to (Dec 28 2026: "Ann" alone became a coffee run).
      const before = heardRight(clip(a.before, 600));
      const cat = (a.catalog && typeof a.catalog === "object" ? a.catalog : {}) as Record<string, unknown>;
      // Her whole cast, newest first (was a 60-character limit in no order, so newer characters never reached Dramatina, Dec 20 2026).
      const { data: mine } = await db.from("characters").select("id,name,lock,sheet_path,face_path").eq("user_id", uid).order("created_at", { ascending: false }).limit(500);
      const ready = (mine || []).filter((c) => c.sheet_path && !isKid(c.lock || ""));
      const chars = ready.map((c) => ({ id: c.id, name: c.name, man: isMan(c.lock || "") }));
      const { data: prods } = await db.from("my_products").select("id,title,image_path").eq("user_id", uid).not("image_path", "is", null).order("created_at", { ascending: false }).limit(20);
      const { data: hot } = await db.from("hot_products").select("id,category,rank,title,growth_pct,image_url").lte("rank", 10).order("category").order("rank").limit(130);
      const catalog = { characters: chars, tap_and_go: Array.isArray(cat.templates) ? cat.templates.filter((t: { id?: unknown }) => !isWorldMoment(t?.id)).slice(0, 200) : [], closet: Array.isArray(cat.closet) ? cat.closet.slice(0, 200) : [],
        my_products: (prods || []).map((p) => ({ id: p.id, title: clip(p.title, 80) })), hot_products: (hot || []).map((h) => ({ id: String(h.id), category: h.category, rank: h.rank, title: clip(h.title, 90), growth_pct: h.growth_pct, ...(h.image_url ? {} : { no_photo: true }) })) };
      if (!chars.length) return out({ ok: true, plan: { kind: "ask", say: "Let's make your first character together. Once they have a character sheet, I can make whole videos for you." }, no_chars: true });
      // The name she says is matched here, so Dramatina can't swap in a look-alike (Anthony became Kojo, Nia Brooks became Nia Boateng).
      const unfinished = (mine || []).filter((c) => !c.sheet_path && !isKid(c.lock || ""));
      const tapped = UUID.test(String(a.star_id || "")) ? chars.find((c) => c.id === String(a.star_id)) : null; // she tapped a name under the question
      let named = tapped ? { star: tapped } : namedIn(command, chars, unfinished);
      if (!named.star && !named.ask && before) {
        named = namedIn(before, chars, unfinished);
        if (named.pick?.length === 1 && /^\W*(yes|yeah|yep|yup|correct|right|that's right|exactly|sure|ok|okay)\b/i.test(command)) named = { star: named.pick[0] }; // "Did you mean Ann?" "Yes"
        else if (named.lost) named = {}; // asked once already
      }
      if (named.ask) return out({ ok: true, plan: { kind: "ask", say: named.ask }, pick: named.pick || [], cast: chars });
      if (named.star) (catalog as Record<string, unknown>).named_in_request = named.star.name;
      // A product she just added with the 📎 button: Dramatina sees its picture, and it's the one she means.
      const fresh = UUID.test(String(a.new_product_id || "")) ? (prods || []).find((x) => x.id === String(a.new_product_id)) : null;
      if (fresh) (catalog.my_products as Record<string, unknown>[]).forEach((x) => { if (x.id === fresh.id) x.just_added = true; });
      const freshPic = fresh?.image_path ? await signed("scene-pictures", fresh.image_path, 900) : null;
      const r = await agentPlan(AKEY, command, catalog, freshPic, before); await usage("agent_plan", r.ok ? r.usage : undefined);
      if (!r.ok) return out({ error: r.why });
      const p = r.plan;
      let who = p.kind === "ask" && !named.star; // she asks who stars: the page shows the cast to choose from
      if (named.star && p.kind !== "ask") p.character_id = named.star.id; // the one she named, always
      if (p.kind !== "ask" && !chars.some((c) => c.id === p.character_id)) { p.kind = "ask"; p.character_id = ""; p.say = "Which character should star?"; who = true; }
      if (p.product_source === "mine" && !(prods || []).some((x) => x.id === p.product_id)) { p.product_source = "none"; p.product_id = ""; }
      if (p.product_source === "hot" && !(hot || []).some((x) => String(x.id) === p.product_id)) { p.product_source = "none"; p.product_id = ""; }
      // The best-seller list often comes without pictures (Dec 22 2026). Name the product and ask for its photo, instead of acting like there was no match.
      if (p.kind === "reel" && p.product_source === "hot") {
        const h = (hot || []).find((x) => String(x.id) === p.product_id);
        if (h && !h.image_url) { p.kind = "ask"; p.product_source = "none"; p.product_id = ""; p.say = `I found a best seller for this: "${clip(h.title, 90)}". I don't have its picture yet. Find it in Trends, take a screenshot, tap 📎 to add it, then ask me again.`; }
      }
      if (fresh && p.kind === "reel" && p.product_source === "none") { p.product_source = "mine"; p.product_id = fresh.id; }
      if (p.product_source === "none") p.wear = false; else p.mode = "product";
      const star = chars.find((c) => c.id === p.character_id) || null;
      // Dream Cast itself is what she talks about, never an item to add a photo of (Dec 29 2026).
      const topic = p.kind === "reel" && p.product_source === "none" && !fresh && aboutStudio(`${before} ${command}`);
      if (topic) {
        p.mode = "lifestyle"; const T = (Array.isArray(cat.templates) ? cat.templates : []).filter((t: { id?: unknown }) => !isWorldMoment(t?.id)), now = T.find((t: { id: string }) => t.id === p.template_id);
        if (now?.product) { const t = plainVideo(T, (x: { men?: boolean }) => !star?.man || !!x.men, before || command); if (t) { p.template_id = t.id; p.say = `I'll put ${star?.name || "your character"} in "${clip(t.t, 60)}".`; } }
      }
      if (p.kind === "reel" && p.mode === "product" && p.product_source === "none") { p.kind = "ask"; p.say = "Which product should I use? Tap 📎 to add its photo, or name one from My products."; }
      // The rules for a product video are checked here, not only asked of Dramatina: a worn product gets a one-outfit video, a held one a product video.
      if (p.kind === "reel") {
        type T = { id: string; c?: string; men?: boolean; product?: boolean; looks?: number };
        const T: T[] = (Array.isArray(cat.templates) ? (cat.templates as T[]) : []).filter((t) => !isWorldMoment(t?.id));
        const fits = (t?: T) => !!t && (!star?.man || !!t.men) && (p.mode !== "product" ? true : p.wear ? Number(t.looks) === 1 && !t.product : !!t.product);
        const was = T.find((t) => t.id === p.template_id);
        if (T.length && !fits(was)) { const t = T.find((x) => fits(x) && x.c === was?.c) || T.find((x) => fits(x)); if (t) p.template_id = t.id; else { p.kind = "ask"; p.say = "I don't have a video that fits that yet. Try a different idea?"; } }
        if (p.wear) p.closet_id = "";
      }
      const hp = p.product_source === "hot" ? (hot || []).find((x) => String(x.id) === p.product_id) : null;
      const mp = p.product_source === "mine" ? (prods || []).find((x) => x.id === p.product_id) : null;
      // Talking or no talking: her choice, with talking first when she asked for it. A product she sells talks in Product Video, never here.
      const asks = [before, command].filter(Boolean).join("\n"), wanted = wantsTalk(asks) || (p.talk === true && !/\b(no|without|not) (any )?talk/i.test(asks)), topic2 = p.talk_topic || "";
      delete p.talk; delete p.talk_topic;
      if (p.kind === "reel" && p.mode === "lifestyle" && star) { const t = await talkFor(star, { text: asks, topic: topic2, wanted }); if (t) p.talk = t; }
      if (p.kind === "reel" && wanted && !p.talk) p.say = clip(`${p.say} This reel has no talking.${p.mode === "product" ? " To talk about a product, use Product Video." : ""}`, 360);
      const { data: run, error } = await db.from("dramatina_runs").insert({ user_id: uid, command: before ? `${before} / ${command}` : command, plan: p, status: p.kind === "reel" ? "planned" : p.kind }).select("id").single();
      if (error || !run) return out({ error: "Couldn't save Dramatina's plan. Tap again." });
      return out({ ok: true, run_id: run.id, plan: p, price, star, cast: p.kind === "reel" || (p.kind === "ask" && who) ? chars : undefined, product: hp ? { title: hp.title, image: hp.image_url, hot: true } : mp ? { title: mp.title, image: await signed("scene-pictures", mp.image_path!, 1800) } : null });
    }

    // agent_add_product: the 📎 button. Her photo becomes one of her products, ready for Dramatina's plan. Costs nothing.
    if (a.action === "agent_add_product") {
      const pic = dataPic(a.image, 2000, "product photo"); if ("error" in pic) return out({ error: pic.error }, 400);
      const { data: row, error } = await db.from("my_products").insert({ user_id: uid, title: clip(a.title, 200) || "My product" }).select("id").single();
      if (error || !row) return out({ error: "Couldn't add that product. Tap again." });
      const path = `${uid}/products/${row.id}-${Date.now()}`;
      const up = await db.storage.from("scene-pictures").upload(path, pic.buf, { upsert: true, contentType: pic.type });
      if (up.error) { await db.from("my_products").delete().eq("id", row.id); return out({ error: "Couldn't save that photo. Tap again." }); }
      await db.from("my_products").update({ image_path: path }).eq("id", row.id);
      return out({ ok: true, product_id: row.id, image: await signed("scene-pictures", path, 1800) });
    }

    // agent_star: she picked someone else from the Starring list on the plan card. Checked and saved here, so the video uses who she chose. Free.
    if (a.action === "agent_star") {
      const run = await runOf(a.run_id); if (!run) return out({ error: "I lost that plan. Ask Dramatina again." }, 404);
      if (run.status !== "planned") return out({ error: "This video has already started, so the star can't change now." });
      const cid = String(a.character_id || ""); if (!UUID.test(cid)) return out({ error: "Pick who's starring." }, 400);
      const { data: c } = await db.from("characters").select("id,name,lock,sheet_path").eq("id", cid).eq("user_id", uid).maybeSingle();
      if (!c) return out({ error: "I can't find that character." }, 404);
      if (!c.sheet_path) return out({ error: `${c.name} doesn't have a character sheet yet. Finish ${c.name} in My cast first.` });
      if (isKid(c.lock || "")) return out({ error: "Dramatina's reels are for grown-up characters." });
      const p = { ...(run.plan as AgentPlan), character_id: c.id };
      if (typeof a.template_id === "string" && a.template_id) p.template_id = clip(a.template_id, 60);
      if (typeof a.closet_id === "string") p.closet_id = clip(a.closet_id, 60);
      if (p.mode === "lifestyle") { const was = p.talk as { wanted?: boolean; topic?: string } | undefined, t = await talkFor(c, { text: String(run.command || ""), topic: was?.topic || "", wanted: was?.wanted === true }); if (t) p.talk = t; else delete p.talk; }
      const { error } = await db.from("dramatina_runs").update({ plan: p, updated_at: new Date().toISOString() }).eq("id", run.id).eq("user_id", uid).eq("status", "planned");
      if (error) return out({ error: "Couldn't change the star. Tap again." });
      return out({ ok: true, plan: p, star: { id: c.id, name: c.name, man: isMan(c.lock || "") } });
    }

    if (a.action === "agent_go") {
      if (!CS || !credOn || !payCredits) return out({ error: "Dramatina's videos are paid with Dream Cast credits. Turn credits on first." });
      const run = await runOf(a.run_id); if (!run) return out({ error: "I lost that plan. Ask Dramatina again." }, 404);
      if (run.status === "paid") return out({ ok: true, run_id: run.id, resumed: true, product_id: run.product_id });
      if (run.status !== "planned") return out({ error: "That plan is finished. Ask Dramatina for a new one." });
      const p = run.plan as AgentPlan;
      // A hot product becomes one of her products first (its photo copied into her Studio), so the video can use it.
      let productId: string | null = p.product_source === "mine" ? p.product_id : null;
      if (p.product_source === "hot") {
        const { data: h } = await db.from("hot_products").select("product_id,title,url,image_url,category").eq("id", Number(p.product_id)).maybeSingle();
        if (!h?.image_url) return out({ error: "That product's photo isn't available. Ask again and I'll pick another." });
        let buf: Uint8Array | null = null, type = "image/jpeg";
        try { const r = await fetch(h.image_url, { signal: AbortSignal.timeout(15000) }); if (r.ok) { type = (r.headers.get("content-type") || type).split(";")[0]; buf = new Uint8Array(await r.arrayBuffer()); } } catch { /* below */ }
        if (!buf || buf.length < 2000 || buf.length > 8_000_000 || !/^image\/(jpeg|png|webp)$/.test(type)) return out({ error: "Couldn't get that product's photo. Ask again and I'll pick another." });
        const { data: had } = await db.from("my_products").select("id").eq("user_id", uid).eq("source_product_id", String(h.product_id || p.product_id)).not("image_path", "is", null).limit(1).maybeSingle();
        if (had) productId = had.id;
        else {
          const { data: row, error } = await db.from("my_products").insert({ user_id: uid, title: clip(h.title, 200) || "Trending product", url: h.url, category: h.category, source_product_id: String(h.product_id || p.product_id) }).select("id").single();
          if (error || !row) return out({ error: "Couldn't add that product to your Studio. Tap again." });
          const path = `${uid}/products/${row.id}-${Date.now()}`;
          const up = await db.storage.from("scene-pictures").upload(path, buf, { upsert: true, contentType: type });
          if (up.error) { await db.from("my_products").delete().eq("id", row.id); return out({ error: "Couldn't save that product's photo. Tap again." }); }
          await db.from("my_products").update({ image_path: path }).eq("id", row.id);
          productId = row.id;
        }
      }
      const left = await hold(db, uid, run.id, price, `Dramatina video: ${clip(p.title, 60) || "reel"}`);
      if (left === -2) return out({ error: "We couldn't reach your credits, so we didn't start anything. Tap again." });
      if (left < 0) return out({ error: NOCREDITS, need: price, price, balance: await walletBalance(db, uid) }, 402);
      await db.from("dramatina_runs").update({ status: "paid", price, product_id: productId, updated_at: new Date().toISOString() }).eq("id", run.id).eq("user_id", uid);
      return out({ ok: true, run_id: run.id, product_id: productId, balance: left });
    }

    if (a.action === "agent_check") {
      const run = await runOf(a.run_id); if (!run) return out({ error: "I lost that video." }, 404);
      const note = async (why: string) => { const checks = [...((run.checks as unknown[]) || []), { skipped: why, video: clip(a.video_job, 40), at: new Date().toISOString() }]; await db.from("dramatina_runs").update({ checks, updated_at: new Date().toISOString() }).eq("id", run.id); return out({ ok: true, skipped: true, why }); };
      if (!AKEY) return await note("no Claude key");
      if (a.failed) return await note("page couldn't read the video: " + clip(a.failed, 150));
      const { data: c } = await db.from("characters").select("face_path,sheet_path").eq("id", (run.plan as AgentPlan).character_id).eq("user_id", uid).maybeSingle();
      const ref = c?.face_path ? await signed("scene-pictures", c.face_path, 900) : c?.sheet_path ? await signed("character-sheets", c.sheet_path, 900) : null;
      if (!ref) return await note("no face picture");
      const frames = Array.isArray(a.frames) ? a.frames.map(String) : [];
      const r = await agentCheck(AKEY, ref, frames); await usage("agent_check", r.ok ? r.usage : undefined);
      if (!r.ok) return await note(r.why);
      const checks = [...((run.checks as unknown[]) || []), { same: r.same, sure: r.sure, note: r.note, video: clip(a.video_job, 40), at: new Date().toISOString() }];
      await db.from("dramatina_runs").update({ checks, updated_at: new Date().toISOString() }).eq("id", run.id);
      return out({ ok: true, same: r.same, sure: r.sure, note: r.note, redo_left: Number(run.videos || 0) < 2 });
    }

    if (a.action === "agent_done" || a.action === "agent_fail") {
      const run = await runOf(a.run_id); if (!run) return out({ error: "I lost that video." }, 404);
      if (run.status !== "paid") return out({ ok: true, already: run.status });
      const jobs = [...((run.look_jobs as string[]) || []), ...((run.video_jobs as string[]) || [])];
      const { data: js } = jobs.length ? await db.from("make_jobs").select("id,mode,status,credits").in("id", jobs) : { data: [] };
      const doneVid = (js || []).some((j) => j.mode === "ready" && j.status === "done");
      const working = (js || []).some((j) => j.status === "working");
      const kieUsed = (js || []).reduce((t, j) => t + (j.status === "done" ? Number(j.credits) || 0 : 0), 0);
      if (a.action === "agent_done") {
        if (!doneVid) return out({ error: "The video isn't finished yet." });
        if (working) return out({ error: "One more part is still being made. Check again in a minute." });
        await settle(db, CS, run.id, "video", kieUsed || null, Number(run.price) || price);
        await db.from("dramatina_runs").update({ status: "done", updated_at: new Date().toISOString() }).eq("id", run.id);
        return out({ ok: true, charged: Number(run.price) || price, balance: await walletBalance(db, uid) });
      }
      if (doneVid) return out({ error: "Your video was made, so this one is kept." });
      if (working) return out({ error: "Something is still being made. Let it finish first." });
      await release(db, run.id, "Dramatina couldn't finish it, so every credit came back");
      await db.from("dramatina_runs").update({ status: "failed", updated_at: new Date().toISOString() }).eq("id", run.id);
      return out({ ok: true, released: true, balance: await walletBalance(db, uid) });
    }
    return out({ error: "Unknown request." }, 400);
  }

  // ---- describe: write her look (the "lock") from her sheet or face picture, so every prompt keeps her the same ----
  if (a.action === "describe") {
    const cid = String(a.character_id || "");
    if (!UUID.test(cid)) return out({ error: "Pick a character first." }, 400);
    const { data: c } = await db.from("characters").select("id,name,lock,sheet_path,face_path").eq("id", cid).eq("user_id", uid).maybeSingle();
    if (!c) return out({ error: "I couldn't find that character." }, 404);
    if (await kidChar(uid, c)) return out({ error: KIDS_WHY.photo });
    const src = c.sheet_path ? ["character-sheets", c.sheet_path] : c.face_path ? ["scene-pictures", c.face_path] : null;
    if (!src) return out({ error: "Add her picture first." });
    const dl = await db.storage.from(src[0]).download(src[1]);
    if (dl.error || !dl.data) return out({ error: "Couldn't open her picture." });
    const bytes = new Uint8Array(await dl.data.arrayBuffer());
    const mt = bytes[0] === 0x89 ? "image/png" : bytes[0] === 0x52 ? "image/webp" : "image/jpeg";
    let b64 = ""; for (let i = 0; i < bytes.length; i += 32768) b64 += String.fromCharCode(...bytes.subarray(i, i + 32768)); b64 = btoa(b64);
    const ask = "This is an AI-generated fictional character (not a real person). Write the look description an image generator needs to draw this exact same character every time. One paragraph, 90 to 150 words, plain words. Start with 'A woman' or 'A man' and the age range (for example 'A woman in her mid 20s'). Cover: skin tone and undertone, face shape, eyes, brows, nose, lips, hair (texture, length, color, style), makeup, freckles, marks, piercings, tattoos, jewelry, build, then her signature outfit. Describe bags and clothes without brand names or logos. No names, no story, no camera or background words. Output only the paragraph.";
    const r = await askKie(a.key, { prompt: ask, image: `data:${mt};base64,${b64}` });
    if (!r.ok) return out({ error: WHY[r.why], why: r.why });
    const lock = clip(r.text, 1500);
    if (!lock || !/^A (woman|man|girl|boy|person)/i.test(lock)) return out({ error: "Couldn't describe her this time." });
    const start = `Vertical full-body portrait. Head to feet fully in frame. Looking at the camera with a natural, confident expression.\n\n${lock}`;
    await db.from("characters").update({ lock, start_prompt: start, updated_at: new Date().toISOString() }).eq("id", cid).eq("user_id", uid);
    return out({ ok: true, lock });
  }

  // ---- read_photo: look at her own photo and write her features for her (nothing is saved here) ----
  if (a.action === "read_photo") {
    const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(a.image || ""));
    if (!m) return out({ error: "Pick a photo." }, 400);
    if (m[2].length < 7000 || m[2].length > 7 * 1024 * 1024) return out({ error: "That photo is too small or too big. Try another." }, 400);
    const bring = a.kind === "bring", start = a.kind === "start" || bring; // bring: an influencer she already has. Only the words are needed, so the question is short and quick.
    const ask = `${start ? "A member uploaded this picture (their own photo, or one AI made) as the starting point for a new, made-up character." : "A member uploaded this photo of themselves to make their own digital twin."} Write down only what is visible, so an image generator can match it. Do not name or identify the person and do not guess ethnicity. Be accurate, not flattering.

Answer with JSON only: {"problem": null, "look": "..."${bring ? "" : `, "picks": {...}`}}

"problem": null when the photo is usable. Otherwise one of: "no_face" (no clear human face), "many" (more than one person is prominent), "covered" (sunglasses, mask or hand hides the face), "blurry" (too dark or blurry), "child" (the person looks under 18). With a problem, leave look empty${bring ? "" : " and picks {}"}.

"look": one paragraph, 90 to 150 plain words. Start with "A woman in her" or "A man in his" and the age range. Cover: face shape, skin tone and undertone, eyes and eye color, brows, nose, lips, hair (texture, color, length, how it is worn), facial hair, makeup, freckles or marks, glasses, piercings${bring ? "" : " and jewelry"} (which side of the picture), and build if it shows. No clothes,${bring ? " necklaces, earrings, bracelets, hats," : ""} background, camera or personality words.

${bring ? "" : `"picks": the closest label for each key, copied exactly from these lists. Leave out a key you can't see.
${JSON.stringify(PICKS)}`}`;
    const r = await askKie(a.key, { prompt: ask, image: `data:image/${m[1]};base64,${m[2]}`, ...(bring ? { effort: "none" as const, each: 80000, ms: 120000 } : {}) });
    if (!r.ok) return out({ error: WHY[r.why], why: r.why });
    const text = r.text;
    let got: { problem?: string | null; look?: string; picks?: Record<string, unknown> } | null = null;
    try { got = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)); } catch { /* handled below */ }
    if (got?.problem) return out({ error: (start && START_WHY[got.problem]) || PHOTO_WHY[got.problem] || PHOTO_WHY.no_face });
    const look = clip(got?.look, 1500);
    if (!got || !/^A (woman|man|person)\b/i.test(look)) { console.log("read_photo failed", r.model); return out({ error: "I couldn't read that photo this time. Tap to try again." }); }
    const picks: Record<string, string> = {};
    for (const k of Object.keys(PICKS)) { const v = got.picks?.[k]; if (typeof v === "string" && PICKS[k].includes(v)) picks[k] = v; }
    return out({ ok: true, look, picks });
  }

  // ---- free first pictures: a new member sees her character before any setup. Her first few run on the studio's
  // own kie.ai key (HOST_KIE_KEY). Pictures only, never clips. After that everything runs on her own key.
  const HOST_KEY = (Deno.env.get("HOST_KIE_KEY") ?? "").trim();
  const FREE_EACH = Number(Deno.env.get("FREE_PICTURES") ?? "3"), FREE_DAY = Number(Deno.env.get("FREE_PICTURES_DAY") ?? "90");
  const freeLeft = async () => { if (HOST_KEY.length < 16) return 0; const { count, error } = await db.from("free_pictures").select("id", { count: "exact", head: true }).eq("user_id", uid); return error ? 0 : Math.max(0, FREE_EACH - (count || 0)); };
  const freeBack = async (col: "id" | "job_id", v: string) => { await db.from("free_pictures").delete().eq(col, v).eq("user_id", uid); };
  if (a.action === "free_left") return out({ ok: true, on: HOST_KEY.length >= 16, left: await freeLeft(), total: FREE_EACH });

  let key = clip(a.key, 300), trial = false;
  if (key.length < 16) {
    key = "";
    if (a.action === "start" && !cronKey && a.auto !== true && !["move", "ready", "outfit"].includes(String(a.mode || ""))) {
      if (await freeLeft() < 1) return out({ error: "nokey", free_done: HOST_KEY.length >= 16 }, 400);
      key = HOST_KEY; trial = true;
    } else if (a.action !== "check") return out({ error: "nokey" }, 400);
  }

  // ---- credit: is the key good? ----
  if (a.action === "credit") {
    if (payCredits) return out({ ok: true, dream: true, credits: await walletBalance(db, uid) });
    const r = await kie(key, "/chat/credit");
    if (r.code !== 200) { console.log("credit failed", r.code, r.msg, "keylen", key.length); return out({ ok: false, error: kieWhy(r.code, r.msg), detail: `kie.ai said: ${r.code} ${r.msg}`.slice(0, 200) }); }
    return out({ ok: true, credits: Number(r.data) || 0 });
  }

  // ---- ready_faces: where are the face close-ups on her sheet? Nothing is saved; the page cuts them out. ----
  if (a.action === "ready_faces") {
    const p = dataPic(a.image, 5000, "sheet"); if ("error" in p) return out({ error: p.error }, 400);
    const r = await askKie(key, { prompt: FACE_ASK, image: String(a.image), ms: 75000 });
    if (!r.ok) return out({ error: WHY[r.why], why: r.why });
    let got: Record<string, unknown> = {}; try { got = JSON.parse(r.text.slice(r.text.indexOf("{"), r.text.lastIndexOf("}") + 1)); } catch { /* none found */ }
    return out({ ok: true, front: faceBox(got?.front), side: faceBox(got?.side), full: faceBox(got?.full) });
  }

  // ---- start: one picture ----
  if (a.action === "start") {
    const mode = String(a.mode || "");
    if (!["try_on", "change", "sheet", "scene", "move", "outfit", "ready"].includes(mode)) return out({ error: "Unknown picture type." }, 400);
    // The page picks this job's id before it asks. Asking twice with the same id can never make (or pay for) two.
    const once = UUID.test(String(a.job_id || "")) ? String(a.job_id) : "";
    let featured: {title:string;url:string;template:string}|null=null;
    if(a.ready_product!==undefined){
      const q=a.ready_product as Record<string,unknown>|null;
      if(!READY_PRODUCT_ENABLED||cronKey||mode!=="outfit"||!once||!q||q.accept!==true||a.auto===true||a.run_id||a.product_job||a.outfit_product_id||a.product_id||a.product_image||a.product_url||a.by==="dramatina"||
        !UUID.test(String(q.id||""))||typeof q.path!=="string"||typeof q.template!=="string"||!/^[-a-z0-9]{1,80}$/.test(q.template))
        return out({error:"Review your chosen product and picture first. Nothing was started."},400);
      if(payCredits&&(!CS||q.credits!==creditPrice(CS,"picture",picKie("gpt"))||q.reserve!==holdFor(CS,"picture",picKie("gpt"))))
        return out({error:"The picture price changed. Review it again. Nothing was started."},409);
      const {data:product,error:pe}=await db.from("my_products").select("title,image_path").eq("id",String(q.id)).eq("user_id",uid).maybeSingle();
      if(pe||!product?.image_path||product.image_path!==q.path)
        return out({error:"Your product photo changed or isn't available. Choose it again. Nothing was started."},409);
      const url=await signed("scene-pictures",product.image_path);
      if(!url)return out({error:"Couldn't open your product photo. Nothing was started."},400);
      featured={title:clip(product.title,160)||"Selected product",url,template:q.template};
    }
    let templateSelection: ReturnType<typeof selectWorldPicture>|null=null;
    let templateId="", templateAction="";
    if(a.ready_location!==undefined){
      const q=a.ready_location as Record<string,unknown>|null;
      if(!q||q.accept!==true||!once||!["outfit","ready"].includes(mode)||a.auto===true||a.run_id||a.by==="dramatina"||a.product_job||a.outfit_product_id||a.world_scene!==undefined||a.world_picture!==undefined||isWorldMoment(a.moment)||!await templateLocationEnabled())
        return out({error:"Saved locations aren't ready for this template. Nothing was started."},403);
      if(typeof q.template!=="string"||!roomCompatible(q.template,q.slot)||mode==="ready"&&q.template!==a.moment||featured&&q.template!==featured.template)
        return out({error:"Choose a location that fits this template. Nothing was started."},400);
      try{templateSelection=selectWorldPicture({slot:q.slot,version:q.version});}
      catch{return out({error:"Choose an approved saved location. Nothing was started."},400);}
      templateId=q.template;templateAction=clip(q.action,260);
      if(mode==="outfit"&&payCredits&&(!CS||q.credits!==creditPrice(CS,"picture",picKie("gpt"))||q.reserve!==holdFor(CS,"picture",picKie("gpt"))))
        return out({error:"The picture price changed. Review it again. Nothing was started."},409);
    }
    let worldSelection: ReturnType<typeof selectWorldActivity>|null=null;
    let pictureSelection: ReturnType<typeof selectWorldPicture>|null=null;
    if(a.world_picture!==undefined){
      if(mode!=="scene"||!once||a.world_picture_accept!==true||a.auto===true||a.run_id||a.by==="dramatina"||
         a.product_job===true||a.product_only===true||a.product_id||a.product_image||a.product_url||a.wear===true||
         a.co_id||a.shoot_id||a.fix||a.source_job||a.world_scene!==undefined||isWorldMoment(a.moment)||!await worldPictureEnabled())
        return out({error:"Saved-location pictures are not available for this request. No picture was started."},403);
      try{pictureSelection=selectWorldPicture(a.world_picture);}
      catch{return out({error:"Choose an approved saved location. No picture was started."},400);}
    }
    if(isWorldMoment(a.moment)||a.world_scene!==undefined){
      if(mode!=="ready"||!once||a.auto===true||a.run_id||a.product_job===true||a.world_accept!==true||!await worldReadyEnabled())
        return out({error:"My World filming is not available. No video was started."},403);
      try{worldSelection=selectWorldActivity(String(a.moment||""),a.world_scene);}
      catch{return out({error:"Choose and review the location for this activity. No video was started."},400);}
    }
    if (once) {
      // Director owns its package ID and component IDs. Ordinary jobs must never consume those holds.
      if(new URL(URL_).hostname === "bmxlqgnutzwjaphqxrak.supabase.co" || await lipComboOn(db)){
        const {data:reserved,error:re}=await db.rpc("director_reserved_id",{p_id:once});
        if(re||reserved!==false)return out({error:"This request ID cannot start an ordinary Studio job. Start a new request."},409);
      }
      const { data: had, error: he } = await db.from("make_jobs").select((worldSelection||pictureSelection||templateSelection)?"id,mode,character_id,changes,world_scene_kind,world_location_slot,world_location_version":"id").eq("id", once).eq("user_id", uid).maybeSingle();
      if (he) return out({ error: "We couldn't reach your Studio's records, so we didn't start anything. Tap again." });
      if(had&&worldSelection){
        const old=had as Record<string,unknown>;
        if(old.mode!=="ready"||old.character_id!==a.character_id||old.changes!==a.moment||old.world_scene_kind!==worldSelection.kind||
           (worldSelection.kind==="saved"&&old.world_location_version!==worldSelection.version))
          return out({error:"That request belongs to a different activity or location. Check the earlier film."},409);
      }
      if(had&&pictureSelection&&!worldPictureMatches(had,a.character_id,pictureSelection))
        return out({error:"That request belongs to a different picture or location. Check My creations."},409);
      if(had&&templateSelection){
        const old=had as Record<string,unknown>;
        if(old.mode!==mode||old.character_id!==a.character_id||!sameRoom(lookRoom(old),templateSelection)||mode==="ready"&&old.changes!==a.moment)
          return out({error:"That request belongs to a different picture or location. Check the earlier request."},409);
      }
      if (had) return out({ ok: true, job_id: had.id, resumed: true });
    }
    if(a.product_job===true && mode==="move" && a.talk && typeof a.talk==="object"){
      const t=a.talk as Record<string,unknown>;
      const beats=Array.isArray(t.beats)?t.beats:[];
      const problem=[t.line,...beats.map(b=>b?.do)].map(productClaimProblem).find(Boolean);
      if(problem)return out({error:problem},400);
    }
    const { count } = await db.from("make_jobs").select("id", { count: "exact", head: true }).eq("user_id", uid).eq("status", "working").gt("created_at", new Date(Date.now() - 15 * 60000).toISOString());
    if ((count || 0) >= MAX_WORKING) return out({ error: `You have ${count} pictures cooking. Wait for one to finish, then tap again.` });

    const job: Record<string, unknown> = { user_id: uid, mode };
    if (a.by === "dramatina") job.by_dramatina = true;
    // Dramatina's one-sentence video: this job is covered by the price already held under her run (looks up to 3, the video and one redo).
    let runId = "", runPlan: AgentPlan | null = null;
    let keepNotes: string[] = []; // the product read-back she was shown (spot-ideas), added to the prompt
    const pvJob = a.product_job === true, remakeOf = pvJob && UUID.test(String(a.remake_of || "")) ? String(a.remake_of) : "";
    let remakeFix = ""; // what the picture check said was wrong
    if (remakeOf) {
      if (!payCredits) return out({ error: "The free remake is part of videos paid with credits." }, 400);
      const account = a.product_account as Record<string, unknown> | undefined;
      // A free picture correction must never authorize filming or a different product.
      if (mode !== "scene" || !account || !["hero","picture0","picture1"].includes(String(account.slot)) || !UUID.test(String(a.product_id || "")) || String(account.product) !== String(a.product_id) || String(account.character) !== String(a.character_id) || a.product_image || a.product_url || a.outfit_image || a.co_id || a.shoot_id || a.fix || a.source_job) return out({ error: "A free remake must correct the same product picture." }, 400);
      const { data: was } = await db.from("product_video_slots").select("check_result").eq("user_id", uid).eq("job_id", remakeOf).eq("product_id", account.product).eq("character_id", account.character).eq("slot", account.slot).maybeSingle();
      remakeFix = clip(was?.check_result?.fix || was?.check_result?.note, 260);
    }
    let twinNote = ""; // a twin's extra photos, explained in the scene prompt
    if (a.run_id) {
      if (!UUID.test(String(a.run_id)) || !["outfit", "ready"].includes(mode) || !payCredits) return out({ error: "That Dramatina plan can't make this. Ask her again." }, 400);
      const { data: run } = await db.from("dramatina_runs").select("id,status,plan").eq("id", String(a.run_id)).eq("user_id", uid).maybeSingle();
      if (!run || run.status !== "paid") return out({ error: "That Dramatina plan is finished. Ask her for a new one." });
      if (String(a.character_id || "") !== String((run.plan as AgentPlan)?.character_id || "")) return out({ error: "That's not the character in Dramatina's plan." }, 400);
      runId = run.id; runPlan = run.plan as AgentPlan; job.by_dramatina = true;
    }
    // "Just go": nobody tapped yes for this one, so it has to fit her daily limit. Pictures only, never video.
    if (a.auto === true) {
      const cents = PRICE[String(a.quality)], { data: host } = await asMember.rpc("is_admin");
      if (host !== true || !job.by_dramatina || !cents || !["try_on", "change", "sheet", "scene"].includes(mode)) return out({ error: "I need your yes for that one.", why: "ask" });
      if (!mayGo(await pocket(db, uid, dayStart(a.day_start)), cents)) return out({ error: "That would go past today's limit, so I need your yes first. Nothing was spent.", why: "ask" });
    }
    let shoot: { id: string; title: string; scene: string; category: string | null; character_id: string | null; picture_path?: string | null } | null = null;
    if ((mode === "scene" || mode === "move") && a.shoot_id) {
      if (!UUID.test(String(a.shoot_id))) return out({ error: "That picture isn't in your Studio." }, 400);
      const { data } = await db.from("shoot_list").select("id,title,scene,category,character_id,picture_path").eq("id", String(a.shoot_id)).eq("user_id", uid).maybeSingle();
      if (!data) return out({ error: "That picture isn't in your Studio." }, 404);
      shoot = data;
    }
    // A product picture with nobody in it, or a clip made from one, has no character.
    const productOnly = mode === "scene" && a.product_only === true;
    const noChar = productOnly || (mode === "move" && !!shoot && !shoot.character_id);
    const cid = String(a.character_id || shoot?.character_id || "");
    if (!noChar && !UUID.test(cid)) return out({ error: "Pick who's starring first." }, 400);
    const { data: c } = noChar ? { data: { id: "", name: "The product", lock: "", status: "kept", start_prompt: null, sheet_path: null, face_path: null } as Char } : await db.from("characters").select("id,name,lock,status,start_prompt,sheet_path,face_path").eq("id", cid).eq("user_id", uid).maybeSingle() as { data: Char | null };
    if (!c) return out({ error: "I couldn't find that character. Refresh and try again." }, 404);
    job.character_id = noChar ? null : c.id;
    const kid = !noChar && await kidChar(uid, c);
    let templateWorld: Awaited<ReturnType<typeof resolveWorldActivity>>|null=null;
    if(templateSelection){
      if(kid||noChar)return out({error:"Choose a grown-up character for a saved location."},400);
      try{
        templateWorld=await resolveWorldActivity(templateSelection,async(slot:string,version:string)=>{
          const {data,error}=await db.rpc("dc_world_ready_resolve",{p_user:uid,p_character:c.id,p_slot:slot,p_version:version});
          if(error)throw Error("Location unavailable");return data;
        },(path:string)=>signed("character-worlds",path,3600));
        Object.assign(job,templateWorld.snapshot);
      }catch{return out({error:"Your saved location changed or couldn't be opened. Choose it again. Nothing was started."},409);}
    }
    let pictureWorld: Awaited<ReturnType<typeof resolveWorldActivity>>|null=null;
    if(pictureSelection){
      if(kid||noChar)return out({error:"Choose a grown-up character for a saved-location picture."},400);
      try{
        pictureWorld=await resolveWorldActivity(pictureSelection,async(slot:string,version:string)=>{
          const {data,error}=await db.rpc("dc_world_ready_resolve",{p_user:uid,p_character:c.id,p_slot:slot,p_version:version});
          if(error)throw Error("Location unavailable");return data;
        },(path:string)=>signed("character-worlds",path,3600));
        Object.assign(job,pictureWorld.snapshot);
      }catch{return out({error:"Your saved location changed or couldn't be opened. Choose it again. No picture was started."},409);}
    }
    if (kid) {
      if (!kidsOpen(uid)) return out({ error: KIDS_WHY.closed });
      const bad = kidProblem(c.lock.replace(/ Updated look:/g, " "), a.changes, a.motion, a.fix, a.asmr, shoot?.scene, a.scene);
      if (bad) return out({ error: bad });
      if (a.product_image || a.product_id || a.product_url) return out({ error: KIDS_WHY.product });
      if (mode === "outfit" || mode === "ready") return out({ error: "Ready-made videos are for grown-up characters. Pick one of those for this one." });
      if (a.outfit_image) return out({ error: "Outfit swap is for grown-up characters. Pick one of those for this one." });
    }

    const closeUps = async (v: unknown) => { // the two close-ups the page cut from this sheet, else the saved face picture
      const h = String(v || ""), faces: string[] = [];
      if (/^[0-9a-f]{12}$/.test(h)) for (const pre of ["ready2", "ready"]) if (!faces.length) for (const k of [1, 2]) { const u = await signed("character-sheets", `${uid}/${pre}-${c.id}-${h}-${k}`); if (u) faces.push(u); }
      if (!faces.length && c.face_path) { const u = await signed("scene-pictures", c.face_path); if (u) faces.push(u); }
      return faces;
    };
    // Complete My Look: checked before anything is paid for. Never for cartoon kids or product-only pictures.
    const look = !kid && !noChar && (mode === "outfit" || mode === "scene") ? readFinish(a.finish, isMan(c.lock)) : { fin: {}, bad: "" };
    if (look.bad) return out({ error: look.bad }, 400);
    let model = EDIT_MODEL, prompt = "", images: string[] = [], ratio = "9:16";
    let input: Record<string, unknown> | null = null;
    if (mode === "move") {
      if (!shoot?.picture_path) return out({ error: "Pick a picture to make it move." }, 400);
      const u = await signed("scene-pictures", shoot.picture_path); if (!u) return out({ error: "Couldn't reach that picture. Tap again." });
      const veo = a.engine === "veo", talk = a.engine === "seedance_sound";
      const want = Number(a.seconds); const secs = Number.isFinite(want) && want > 0 ? Math.max(4, Math.min(15, Math.round(want))) : (talk ? 8 : 5); // Seedance 2 Mini takes 4 to 15 seconds
      const asmr = clip(a.asmr, 160);
      const said = !noChar && !kid && (veo || talk) ? talkOf(a.talk) : null; // a talking ad clip (UGC Brief)
      prompt = said ? talkPrompt(said, isMan(c.lock), !!a.talk_product, faceWords(c.lock))
        : noChar ? productMove(clip(a.motion, 600), veo || talk, asmr) : kid ? kidMove(clip(a.motion, 600), veo || talk) : movePrompt(isMan(c.lock) ? "The man" : "The woman", clip(a.motion, 600), veo || talk, asmr, faceWords(c.lock));
      // Any clip where she speaks a line keeps a still camera too (the old UGC montage said "push-in").
      if (!said && (veo || talk) && /\bsays\s+["“']/i.test(clip(a.motion, 600))) prompt += " CAMERA: completely still, the same framing as the first frame, no zoom, no push-in, no pan, no tilt, no cuts. Precise lip-sync on every word.";
      model = veo ? MOVE_VEO : MOVE_LITE;
      // FACE LOCK: a character's clip starts AND ends on her real picture, so the engine has to bring back her
      // exact face and body. It can't drift into someone else, whatever the move. (a.free_end turns it off.)
      // Smart: a clip where she GOES somewhere (out the door, into the car, walks away) keeps a free ending, so she can leave.
      const goes = /\b(walk(s|ing|ed)?\s+(out|away|off|to|into|toward|towards|down|up|across|past|through the door)|leav(e|es|ing)|exit(s|ing)?|get(s|ting)?\s+(in|into|out)|step(s|ping)?\s+(out|into|off|inside|outside)|driv(e|es|ing)|run(s|ning)?|head(s|ing)?\s+(out|to|off)|go(es|ing)?\s+(out|to|inside|outside)|enter(s|ing)?|arriv(e|es|ing)|board(s|ing)?|climb(s|ing)?|out the door|out of the (house|room|car)|into the (car|house|room)|away from|walks? off|(sit|sits|sitting|lie|lies|lying|flop|flops|flopping|sink|sinks|sinking|kneel|kneels|kneeling|stand|stands|standing)\s+(down|up|back|onto|into|on)|onto the (couch|sofa|bed|chair)|into the (couch|sofa|bed|chair)|curls? up)\b/i.test(String(a.motion || "").replace(/["“][^"”]*["”]/g, " "));
      const lock = !noChar && a.free_end !== true && !goes;
      if (lock) prompt += " The clip ends back on the starting picture: same face, body, pose and framing as the first frame.";
      input = veo
        ? { prompt, image_urls: lock ? [u, u] : [u], aspect_ratio: "9:16", generation_type: "FIRST_AND_LAST_FRAMES_2_VIDEO", enable_translation: false }
        : { prompt, first_frame_url: u, ...(lock ? { last_frame_url: u } : {}), aspect_ratio: "9:16", resolution: "720p", duration: secs, generate_audio: talk };
      // FACE REFERENCES (Dec 19 2026): with only the start picture, Seedance invented a new face whenever she turned or the
      // scene changed (her twin's gray-set clip). Tap & Go never drifts because it sends her face close-ups. So a grown-up
      // character's Seedance clip now sends her picture AND her face close-ups. Seedance can't take a start frame and
      // references together, so the picture becomes reference 1 and the prompt tells it to open on that picture.
      if (!veo && !noChar && !kid && a.face_refs !== false) {
        const faces = await moveFaces(uid, c.id, c.face_path);
        if (faces.length) {
          const who = isMan(c.lock) ? "his" : "her", n = faces.length;
          const refs = `Image 1 is the opening shot: start the video looking exactly like image 1 (same place, outfit, pose, framing and light). ${n > 1 ? `Images 2 to ${n + 1} are` : "Image 2 is a"} close-up${n > 1 ? "s" : ""} of ${who} face: in every frame ${who} face matches ${n > 1 ? "them" : "it"} exactly, also after ${isMan(c.lock) ? "he" : "she"} turns or looks away. Never a different person.`;
          const base = prompt.replace(" The clip ends back on the starting picture: same face, body, pose and framing as the first frame.", "");
          prompt = `${refs} ${base}`;
          input = { prompt, reference_image_urls: [u, ...faces], aspect_ratio: "9:16", resolution: "720p", duration: secs, generate_audio: talk };
        }
      }
      // PRODUCT VIDEO: one small move, filmed from her approved picture. The normal clip words ask to keep her face in view,
      // which is what pulled product close-ups up to the face. First and last frame are both the approved picture.
      if (pvJob && !veo && !talk && !kid && (a.pv_shot === "close" || a.pv_shot === "full")) {
        const loop = a.free_end !== true;
        prompt = productClip({ shot: a.pv_shot, move: clip(a.motion, 260) || "the light moves softly across the product", man: isMan(c.lock), worn: a.wear === true, carry: a.carry === true, face: a.pv_shot === "full" && !noChar ? faceWords(c.lock) : "", loop });
        input = { prompt, first_frame_url: u, ...(loop ? { last_frame_url: u } : {}), aspect_ratio: "9:16", resolution: "720p", duration: secs, generate_audio: false };
      }
      job.shoot_id = shoot.id; job.title = shoot.title; job.source_path = shoot.picture_path; job.changes = clip(a.motion, 600) || null; job.category = veo ? "veo" : talk ? "seedance_sound" : "lite";
    } else if (mode === "outfit") {
      if (!c.sheet_path) return out({ error: `${c.name} needs a character sheet first (tap My cast).` });
      const u = await signed("character-sheets", c.sheet_path); if (!u) return out({ error: "Couldn't reach the character sheet. Tap again." });
      const faces = await closeUps(a.faces), body = faces.length && /^[0-9a-f]{12}$/.test(String(a.faces || "")) ? await signed("character-sheets", `${uid}/ready2-${c.id}-${a.faces}-full`) : null;
      images = body ? [body, ...faces] : [...faces, u]; const outfit = clip(a.outfit, 400), color = clip(a.color, 40); let own = false, orig = "";
      // "Keep original": her makeup and earrings come from the picture she started from, because her sheet is made plain.
      const keeps = wantsOriginal(look.fin, isMan(c.lock)); if (!look.fin.ears && /\b(earrings?|hoops|studs)\b/i.test(outfit)) keeps.ears = false; // the outfit brings its own
      const wants = [keeps.face ? (isMan(c.lock) ? "grooming" : "makeup") : "", keeps.ears ? "earrings" : ""].filter(Boolean).join(" and ");
      if (wants && c.face_path && !isTwin(c)) { const first = await signed("scene-pictures", c.face_path); if (first && !images.includes(first)) { images.push(first); orig = `\nPicture ${images.length} is ${c.name}'s original picture. Use it ONLY to copy ${pron(c).his} ${wants}${keeps.ears ? " (the earrings only if the outfit doesn't name its own)" : ""}. Never copy its clothes, necklace, background, light or pose.`; } }
      if (a.outfit_product_id) {
        if (!UUID.test(String(a.outfit_product_id))) return out({ error: "Pick a product first." }, 400);
        const { data: wp } = await db.from("my_products").select("image_path,ideas").eq("id", String(a.outfit_product_id)).eq("user_id", uid).maybeSingle();
        keepNotes = keepOf(wp);
        const wu = wp?.image_path ? await signed("scene-pictures", wp.image_path) : null;
        if (!wu) return out({ error: "Add a photo of this product first." });
        images.push(wu); own = true;
      } else if (a.outfit_image) {
        const o = dataPic(a.outfit_image, 2000, "outfit picture"); if ("error" in o) return out({ error: o.error }, 400);
        const op = `${uid}/outfits/${Date.now()}`;
        const up = await db.storage.from("scene-pictures").upload(op, o.buf, { upsert: true, contentType: o.type });
        if (up.error) return out({ error: "Couldn't save the outfit picture. Tap again." });
        const ou = await signed("scene-pictures", op); if (!ou) return out({ error: "Couldn't reach the outfit picture. Tap again." });
        images.push(ou); own = true;
      } else if (!outfit) return out({ error: "Pick an outfit first." }, 400);
      const touches = finishWords(look.fin, c.name, pron(c).his, isMan(c.lock), true) + orig;
      const shoot2 = own || a.quality === "gpt" || !!featured || !!templateWorld; // a photo outfit, or a brand-new design from the stylist
      prompt = shoot2 ? shootPrompt(c.name, c.lock, pron(c).his, outfit, color, faces.length, !!body, templateWorld?"the exact approved "+roomLabel(templateWorld.slot):clip(a.place, 160), touches, own) : outfitPrompt(c.name, c.lock, pron(c).his, outfit, color, own, faces.length, !!body, touches);
      if (featured) {
        // shootPrompt historically says LAST picture = outfit. Give it a numbered role BEFORE adding the separate product.
        const outfitNumber=images.length;
        if(own)prompt=prompt.replaceAll("LAST attached picture","attached picture "+outfitNumber).replaceAll("LAST picture","picture "+outfitNumber);
        images.push(featured.url);
        const directions:Record<string,string>={
          "quiet-unboxing":"Show the exact item clearly emerging from an open, plain package; natural hands and a clean counter.",
          "package-day":"Show the exact item beside its open delivery package, easy to recognize.",
          "gift-idea":"Present the exact item with a simple gift box and tissue paper.",
          "style-it":"Wear or carry the exact item naturally if it is wearable; otherwise present it clearly.",
          "three-ways":"Style this same exact item with this outfit; never change the item's color or design.",
          "beauty-find":"Present the exact beauty item near the face or on a clean vanity, label toward camera.",
          "skin-prep":"Show the exact skincare item on the vanity or in one hand; keep its container recognizable.",
          "lip-combo":"Show the exact selected lip item near the face; keep its container, shade and design.",
          "hair-day":"Show the exact hair item near the hair or on the vanity; keep its label and shape.",
          "wig-reveal":"Show the exact hair item clearly, as appropriate to the item. Preserve the character's identity.",
          "everything-shower":"Show the exact body-care item on a clean bathroom surface, with modest clothing.",
          "signature-scent":"Present the exact fragrance container if it is a fragrance; do not invent another bottle.",
          "kitchen-helper":"Show the exact product in the kitchen, on a counter or in appropriate use.",
          "party-table":"Show the exact product on or beside the party table; do not substitute decorations.",
          "car-review":"Show the exact product clearly in the parked car; no driving.",
          "product-ad":"Present the exact item prominently in the selected setting, ready to demonstrate.",
          "stop-scrolling":"Present the exact item in a clear, attention-catching pose.",
          "secret-find":"Show the exact item in a natural discovery moment."
        };
        // These override the outfit-only pose, accessory and logo rules, NOT the person's identity.
        prompt += `

FEATURED PRODUCT (HIGHEST PRIORITY FOR THE ITEM): Picture ${images.length} is the exact product photo, titled "${featured.title}". Use it ONLY as the product reference. Match the actual color, shape, size, material, label, logo, hardware and design. Replace any competing item of the same type from the outfit, styling or scene: if the product is a handbag, remove the original handbag; if shoes, replace the shoes; if a garment, replace only that garment. Do not keep a second conflicting item or invent a substitute. Preserve the character identity and all other clothing. Keep original product markings only, no added text. ${directions[featured.template]||"Show the exact product clearly in a natural way suited to the selected scene."} This product instruction overrides the earlier 'nothing held', pose, framing, logo and accessory instructions as needed. Frame both the recognizable product and the same character's face clearly.`;
      }
      if(templateWorld){
        // The outfit reference is already numbered if a product was attached.
        // The exact EMPTY location gets its own final reference, never a product/face role.
        if(own&&!featured)prompt=prompt.replaceAll("LAST attached picture","attached picture "+images.length).replaceAll("LAST picture","picture "+images.length);
        const room=attachWorldPicture(images,prompt,templateWorld,false);
        images=room.images;prompt=room.prompt+"\n\nKeep the character physically inside this exact saved "+roomLabel(templateWorld.slot)+". Natural contact shadows and room lighting. No other setting, no moving furniture or architecture. Adapt the template "+templateId.replaceAll("-"," ")+" to this room."+(!featured&&templateAction?" Starting activity: "+templateAction:"")+" Keep a recognizable face and, if selected, the real product clearly visible.";
      }
      if (shoot2) model = GPT_MODEL; // the cheaper engine traced the body of whoever wears the clothes in the outfit photo (Efua, Dec 15)
      job.scene = outfit || "Own outfit"; job.changes = color || null; // a Closet look sends its picture and its words
    } else if (mode === "ready") {
      const ids = Array.isArray(a.looks) ? a.looks.map(String).slice(0, 3) : [];
      let shots=cleanShots(a.shots),place=clip(a.place,400);
      let worldRef: Awaited<ReturnType<typeof resolveWorldActivity>>|null=templateWorld;
      if(templateWorld)place="The exact approved saved "+roomLabel(templateWorld.slot)+". All shots stay in this same location. Adapt the activity to the room and keep the recognizable architecture and furniture.";

      if(worldSelection){
        if(ids.length!==1||worldSelection.product!==!!a.product_id)return out({error:"Review the outfit and product for this activity."},400);
        try{
          worldRef=await resolveWorldActivity(worldSelection,async(slot:string,version:string)=>{
            const {data,error}=await db.rpc("dc_world_ready_resolve",{p_user:uid,p_character:c.id,p_slot:slot,p_version:version});
            if(error)throw Error("Location unavailable");return data;
          },(path:string)=>signed("character-worlds",path,3600));
        }catch{return out({error:"Your saved location changed or couldn't be opened. Review it again. No video was started."},409);}
        Object.assign(job,worldRef.snapshot);place=activityPlace(worldRef);shots=worldRef.shots;
      }
      if (!ids.length || ids.some((i) => !UUID.test(i)) || shots.length !== 5 || !place) return out({ error: "Pick a video and see the look first." }, 400);
      const { data: lk,error:le } = await db.from("make_jobs").select(READY_PRODUCT_ENABLED?"id,result_path,world_scene_kind,world_location_slot,world_location_version,world_location_path":"id,result_path").in("id", ids).eq("user_id", uid).eq("character_id", c.id).eq("mode", "outfit").eq("status", "done");
      if(le)return out({error:"Couldn't check your pictures. No video was started."},409);
      if(READY_PRODUCT_ENABLED&&(lk||[]).some((row)=>{
        const record=row as Record<string,unknown>, saved=lookRoom(record);
        return templateWorld?(!sameRoom(saved,templateSelection)||record.world_location_path!==templateWorld.snapshot.world_location_path):!!saved;
      }))return out({error:"Make and review a picture in the selected place before filming. No video was started."},409);
      const paths = ids.map((i) => (lk || []).find((x) => x.id === i)?.result_path);
      if (paths.some((p) => !p)) return out({ error: "Make the look first, then film it." });
      // The face: two close-ups the page cut from this sheet. Without them, the character's saved face picture.
      const faces = await closeUps(a.faces);
      if(worldSelection&&!faces.length)return out({error:"Couldn't reach the character's face reference. No video was started."},409);
      const worn: string[] = []; for (const p of paths) { const u = await signed("scene-pictures", p!); if (!u) return out({ error: "Couldn't reach the look. Tap again." }); worn.push(u); }
      let prod: string | null = null;
      if (a.product_id) {
        if (!UUID.test(String(a.product_id))) return out({ error: "Pick a product first." }, 400);
        const { data: mine } = await db.from("my_products").select("image_path,ideas").eq("id", String(a.product_id)).eq("user_id", uid).maybeSingle();
        prod = mine?.image_path ? await signed("scene-pictures", mine.image_path) : null;
        if (!prod) return out({ error: "Add a photo of this product first." });
        keepNotes = keepOf(mine);
      }
      // Seedance with her face close-ups and outfit as references, one 15-second pass. (A Veo version was tried Dec 18 and looked softer: see ready.ts.)
      model = READY_MODEL; prompt = readyPrompt({ faces: faces.length, looks: worn.length, place, shots, sounds: clip(a.sounds, 200) || "natural room sound", product: !!prod, strict: runPlan?.mode === "product" ? (runPlan.wear ? "worn" : "held") : "", world:!!worldRef?.url });
      input = { prompt, reference_image_urls: appendWorldReference(faces,worn,prod,worldRef), aspect_ratio: "9:16", resolution: "720p", duration: 15, generate_audio: true };
      job.title = clip(a.title, 120) || "Ready-made video"; job.category = READY_CAT; job.source_path = paths[paths.length - 1];
      job.changes = clip(a.moment, 60) || null; job.scene = `${place}. ${shots.join(" ")}`.slice(0, 3900);
    } else if (mode === "try_on") {
      model = a.quality === "gpt" ? GPT_TEXT : TEXT_MODEL; prompt = kid ? kidTryOn(c) : tryOnPrompt(c);
      if (kid) job.category = "kid"; // made from words only, never from a photo
      else if (isTwin(c)) { // made from her own photos, not from words
        const u = await signed("scene-pictures", c.face_path!); if (!u) return out({ error: "Couldn't reach your photo. Tap again." });
        const more = await twinMore(uid, c.id); images = [u, ...more]; model = a.quality === "gpt" ? GPT_MODEL : EDIT_MODEL;
        // Not a photocopy (Dec 20 2026): a brand-new portrait of the same person. Only the face comes from the photos.
        prompt = prompt.replaceAll("attached photo", "attached photos") + twinMoreWords(c.name, more.length) + `\n\nThis is a NEW photo, not a copy of the uploaded one: a new pose, the outfit, background and light written above, and a fresh camera framing. Do not copy the uploaded photo's pose, framing, clothes, background or lighting. Only ${pron(c).his} face, skin, hair and build come from the photos.`;
      } else if (String(c.start_prompt || "").startsWith(START_MARK)) { // made from the picture she started with
        const u = await signed("scene-pictures", refPath(uid, c.id)); if (!u) return out({ error: "Upload your starting picture again in part A, then tap Create." });
        images = [u]; model = a.quality === "gpt" ? GPT_MODEL : EDIT_MODEL;
      }
    } else if (mode === "change" || mode === "sheet") {
      // from_face: an influencer she brought in. The sheet is made from the one picture she uploaded, never for a cartoon kid.
      const brought = mode === "sheet" && a.from_face === true, src = String(a.source_job || "");
      if (brought && kid) return out({ error: KIDS_WHY.photo }, 400);
      if (brought ? !c.face_path : !UUID.test(src)) return out({ error: brought ? `Add ${c.name}'s picture first.` : "Make her first picture first." }, 400);
      const { data: s } = brought ? { data: { result_path: c.face_path, category: null } } : await db.from("make_jobs").select("result_path,category").eq("id", src).eq("user_id", uid).eq("status", "done").maybeSingle();
      if (kid && s?.category !== "kid") return out({ error: `Make ${c.name}'s first picture first.` }, 400);
      if (!s?.result_path) return out({ error: "Make her first picture first." }, 400);
      const u = await signed("scene-pictures", s.result_path); if (!u) return out({ error: "Couldn't reach her picture. Tap again." });
      images = [u]; job.source_path = s.result_path;
      if (a.quality === "gpt") model = GPT_MODEL;
      let changes = clip(a.changes, 600);
      if (changes && changes === changes.toUpperCase()) changes = changes.toLowerCase(); // typed in all caps
      if (changes) job.changes = changes;
      if (mode === "change") { if (!changes) return out({ error: "Tell me what to change." }, 400); prompt = kid ? kidChange(c, changes) : changePrompt(c, changes); }
      else { prompt = (kid ? kidSheet(c) : sheetPrompt(c)) + (changes ? `\n${isMan(c.lock) ? "His" : "Her"} look includes these changes: ${changes}.` : ""); ratio = "16:9"; }
      if (brought) prompt += `\nThe attached picture may show ${c.name} dressed up. Leave out any hat, necklace, bracelet, watch and big earrings from it, so every later outfit can bring its own. Small plain stud earrings are fine.`;
      if (kid) job.category = "kid";
      else if (isTwin(c)) { const f = await signed("scene-pictures", c.face_path!); if (f) { images.push(f); prompt = prompt.replaceAll("attached picture", "first attached picture") + twinRef(c) + (changes ? ` The only differences from the photo are the changes asked for: ${changes}.` : ""); const more = await twinMore(uid, c.id); if (more.length) { images.push(...more); prompt += twinMoreWords(c.name, more.length); } } }
    } else {
      let f: string | null = null;
      if (!noChar) {
        if (!c.sheet_path) return out({ error: `${c.name} needs a character sheet first (Step 1).` });
        const u = await signed("character-sheets", c.sheet_path); if (!u) return out({ error: "Couldn't reach her sheet. Tap again." });
        if (kid) { // only a sheet made here counts, so a photo can't slip in
          const { count: made } = await db.from("make_jobs").select("id", { count: "exact", head: true }).eq("user_id", uid).eq("character_id", c.id).eq("mode", "sheet").eq("category", "kid").eq("status", "done");
          if (!made) return out({ error: `${c.name} needs a character sheet made here first (Step 1).` });
        }
        f = c.face_path && (!kid || c.face_path.includes("/tryon/")) ? await signed("scene-pictures", c.face_path) : null;
        images = f ? [f, u] : [u];
        if (isTwin(c) && f) { const more = await twinMore(uid, c.id); if (more.length) { images.push(...more); twinNote = twinMoreWords(c.name, more.length); } }
      }
      // A product video: the real product picture goes last, so the product looks exactly right.
      let prod: string | null = null;
      const pm = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(String(a.product_image || ""));
      if (pm) {
        let pb: Uint8Array; try { pb = Uint8Array.from(atob(pm[2]), (ch) => ch.charCodeAt(0)); } catch { return out({ error: "Couldn't read that product photo." }, 400); }
        if (pb.length < 2000 || pb.length > 8 * 1024 * 1024) return out({ error: "That product photo is too small or too big. Try another." }, 400);
        const pp = `${uid}/products/${Date.now()}`;
        const up = await db.storage.from("scene-pictures").upload(pp, pb, { upsert: true, contentType: `image/${pm[1]}` });
        if (up.error) return out({ error: "Couldn't save the product photo. Tap again." });
        prod = await signed("scene-pictures", pp);
      } else if (a.product_id) {
        if (!UUID.test(String(a.product_id))) return out({ error: "Pick a product first." }, 400);
        const { data: mine } = await db.from("my_products").select("image_path,ideas").eq("id", String(a.product_id)).eq("user_id", uid).maybeSingle();
        if (pvJob && mine?.ideas && mine.ideas.img !== mine.image_path) mine.ideas = null; // details read from an older photo
        if (!mine?.image_path) return out({ error: "Add a photo of this product first." });
        keepNotes = keepOf(mine);
        prod = await signed("scene-pictures", mine.image_path);
        if (!prod) return out({ error: "Couldn't reach the product photo. Tap again." });
      } else if (/^https:\/\/[^\s]+$/.test(String(a.product_url || ""))) prod = String(a.product_url).slice(0, 2000);
      if (noChar && !prod) return out({ error: "Add a photo of this product first." });
      // Product Video: the close-up follows the wide picture she already has, so the clothes, place and light match.
      let matched = false;
      if (pvJob && prod && !noChar && UUID.test(String(a.match_shoot || ""))) {
        const { data: w } = await db.from("shoot_list").select("picture_path").eq("id", String(a.match_shoot)).eq("user_id", uid).eq("character_id", c.id).maybeSingle();
        const wu = w?.picture_path ? await signed("scene-pictures", w.picture_path) : null;
        if (!wu) return out({ error: "I couldn't reach your other picture. Tap again." });
        images.push(wu); matched = true; job.source_path = w.picture_path; // the actual wide reference used for this picture
      }
      if (prod) images.push(prod);
      // wear: the product is clothing (an outfit from My Products). She wears it instead of holding it.
      const wearIt = a.wear === true && !!prod && !noChar;
      if (wearIt) { if (a.outfit_image) return out({ error: "One extra picture at a time: pick the outfit or the product, not both." }, 400); prod = null; }
      // Outfit swap: a screenshot of clothes she loves goes last. Only the clothes come from it, never the person wearing them.
      let outfit = wearIt; // her worn product is already attached last, as the outfit picture
      if (a.outfit_image) {
        if (noChar) return out({ error: "Pick who's wearing it first." }, 400);
        if (prod) return out({ error: "One extra picture at a time: do the outfit first, then the product with that new picture." }, 400);
        const o = dataPic(a.outfit_image, 2000, "outfit picture"); if ("error" in o) return out({ error: o.error }, 400);
        const op = `${uid}/outfits/${Date.now()}`;
        const up = await db.storage.from("scene-pictures").upload(op, o.buf, { upsert: true, contentType: o.type });
        if (up.error) return out({ error: "Couldn't save the outfit picture. Tap again." });
        const ou = await signed("scene-pictures", op); if (!ou) return out({ error: "Couldn't reach the outfit picture. Tap again." });
        images.push(ou); outfit = true;
      }
      // Fixing a scene: the picture they already have goes last, and only what they asked for changes.
      const fix = clip(a.fix, 600); let fixOf = "";
      if (fix && !noChar) {
        if (!UUID.test(String(a.source_job))) return out({ error: "I couldn't find the picture to fix. Start a new one." }, 400);
        const { data: old } = await db.from("make_jobs").select("result_path").eq("id", String(a.source_job)).eq("user_id", uid).eq("character_id", c.id).eq("mode", "scene").eq("status", "done").maybeSingle();
        const ou = old?.result_path ? await signed("scene-pictures", old.result_path) : null;
        if (!ou) return out({ error: "I couldn't reach the picture to fix. Tap again." });
        images.push(ou);
        fixOf = `\n\nTHE LAST attached picture is the version we have now. Make the same picture again: same place, framing, pose, light and clothes${prod ? ", and the same product in the same hand" : ""}. Change ONLY this: ${fix}. If this change disagrees with the scene above, follow the change.`;
      }
      if (a.quality === "pro") model = trial ? GPT_MODEL : PRO_MODEL; // free pictures stay on the everyday engines
      if (a.quality === "gpt") model = GPT_MODEL;
      const pvWorn = pvJob && wearIt;
      if (pvWorn) model = GPT_MODEL; // the cheaper engine copied the body of whoever wears the product in the photo
      const scene = shoot ? shoot.scene : clip(a.scene, 4000);
      if (!scene) return out({ error: "Pick a scene first." }, 400);
      job.scene = scene; job.title = shoot ? shoot.title : (clip(a.title, 200) || "My picture");
      job.shoot_id = null; // a new My creations card is made when it's ready (a redo keeps the old one too)
      job.category = shoot ? shoot.category : clip(a.category, 60);
      const fixWords = !!fixOf; // a fix changes one thing and keeps the rest of the picture as it is
      prompt = noChar ? `Make a realistic photo starring this product.\n\nSCENE: ${scene}. Fill in natural, believable details (surface, setting, light) that fit this product. Show the product at its true size.\n\nTHE PRODUCT: the attached picture is the real product. Show this exact product: same shape, colors, label, logo and packaging. Do not change, redesign or invent the product or the words on it. Use the picture only for the product, not for its background.\n\nReal, unretouched look with natural light. If hands show, they have five natural fingers. Never show a face. Vertical 9:16. No added text, captions or watermarks.`
        : kid ? kidScene(c, scene, !!f)
        : `${refLock(c, !!f)}\n\nSCENE: ${scene}. Fill in natural, believable details (setting, light, pose, expression) that fit this scene.${model === GPT_MODEL ? `\n\nThe attached pictures of ${c.name} are the truth. If the written description disagrees with them (face shape, skin tone, age, hair), follow the pictures.` : ""}${fixWords ? "" : `\n\n${finishWords(look.fin, c.name, pron(c).his, isMan(c.lock), false)}`}${prod ? "\n\nTHE PRODUCT: the last attached picture is the real product. Show this exact product: same shape, colors, label, logo and packaging. Do not change, redesign or invent the product or the words on it. Show exactly ONE of it, in her hand or hands: never a second copy anywhere in the picture. The only words in the picture are the ones printed on the real product: no captions, titles, stickers, TikTok-style text boxes or overlays, even if the scene mentions TikTok or a review." : ""}\n\n${await avoidText()}`;
      if (matched) prompt += sameMoment;
      if (pvWorn) prompt += wornProduct(c.name, a.brand_deal === true, a.carry === true);
      else if (outfit) prompt += `\n\nTHE OUTFIT: the LAST attached picture shows clothes ${c.name} should wear. Dress ${c.name} in exactly this outfit: same pieces, style, colors, pattern, fabric and fit, and the same shoes and accessories if they show. Use that picture ONLY for the clothes. Never copy the face, hair, skin, body or identity of anyone in it, and never copy its background or pose. ${c.name}'s face and body come only from ${c.name}'s own pictures. Leave out any logos, brand names, text or watermarks from it.`;
      if (matched) prompt += sameClothes;
      // With a fix, the picture being fixed is last, so the product or outfit picture is the one before it.
      if (fixOf && (prod || outfit)) prompt = prompt.replace("the last attached picture is the real product", "the second-to-last attached picture is the real product").replace("THE OUTFIT: the LAST attached picture", "THE OUTFIT: the second-to-last attached picture").replace("THE PRODUCT, WORN: the LAST attached picture", "THE PRODUCT, WORN: the second-to-last attached picture").replace("THE PRODUCT, CARRIED: the LAST attached picture", "THE PRODUCT, CARRIED: the second-to-last attached picture");
      // Brand deal (Dec 20 2026): a paid brand deal may show the brand's own logo from their outfit photo. Off by default (TikTok Shop).
      if (outfit && a.brand_deal === true) prompt = prompt.replace("Leave out any logos, brand names, text or watermarks from it.", "This is a paid brand deal: keep the brand's own logo exactly as it appears on these clothes. No other brands, text or watermarks.");
      prompt += fixOf + twinNote;
      // Two of her characters in one picture (Viral Drops "Who else is in it?"): both faces and sheets go along, in order.
      const coId = String(a.co_id || "");
      if (UUID.test(coId) && coId !== c.id && !noChar && !kid && !prod && !fixOf) {
        const { data: c2 } = await db.from("characters").select("id,name,lock,status,start_prompt,sheet_path,face_path").eq("id", coId).eq("user_id", uid).maybeSingle() as { data: Char | null };
        if (!c2) return out({ error: "I couldn't find the second character. Refresh and try again." }, 404);
        if (!c2.sheet_path) return out({ error: `${c2.name} needs a character sheet first (Step 1).` });
        if (await kidChar(uid, c2)) return out({ error: "Two-person pictures are for grown-up characters only." });
        const s2 = await signed("character-sheets", c2.sheet_path), f2 = c2.face_path ? await signed("scene-pictures", c2.face_path) : null;
        if (!s2) return out({ error: `Couldn't reach ${c2.name}'s sheet. Tap again.` });
        const sheet1 = images[images.length - 1], face1 = images.length > 1 ? images[0] : null, refs: string[] = [];
        images = [];
        const add = (u: string | null, t: string) => { if (u) { images.push(u); refs.push(`Picture ${images.length}: ${t}`); } };
        add(face1, `a close-up of ${c.name}'s face.`); add(sheet1, `${c.name}'s character sheet (several angles of the same one person).`);
        add(f2, `a close-up of ${c2.name}'s face.`); add(s2, `${c2.name}'s character sheet (several angles of the same one person).`);
        prompt = `ATTACHED PICTURES, in order:\n${refs.join("\n")}\nThe close-ups and sheets are the truth for each person: copy each face shape, eyes, nose, lips, skin tone, hair, age and build exactly. If any written words disagree with them, follow the pictures. Do not beautify, lighten skin, slim, or change anyone's age. Sheets never set the clothes: dress both people for the scene.\n\nWho is in it (show each of them exactly once, both clearly visible, and nobody else in front):\n- ${c.name}: ${clip(c.lock, 700)}\n- ${c2.name}: ${clip(c2.lock, 700)}\n\nSCENE: ${scene}\nIn this scene, "the character" means ${c.name}. The other person, friend, partner or second person in the scene is ${c2.name}.\n\nFill in natural, believable details (setting, light, pose, expression). Real, unretouched photo look. Vertical 9:16. No text, logos or watermarks, and no real brand names on anything.`;
        job.changes = `with ${c2.name}`;
      }
      if(pictureWorld){
        const result=attachWorldPicture(images,prompt,pictureWorld,outfit);
        images=result.images;prompt=result.prompt;
      }
    }

    // The product read-back (spot-ideas "keep"): the exact details she was shown, so the product can't drift.
    if (keepNotes.length) { const kp = `\n\nPRODUCT DETAILS TO KEEP EXACTLY (read from the real product photo): ${keepNotes.join("; ")}.`; if (input && typeof (input as { prompt?: unknown }).prompt === "string") (input as { prompt: string }).prompt += kp; else prompt += kp; }
    if (remakeFix && mode === "scene") prompt += tryAgain(remakeFix);
    // TikTok-safe (on unless she switched it off): keeps outfits and moves inside TikTok's rules. Bold, fitted and cut-out clothes stay allowed.
    if (!kid && a.tiktok_safe !== false && mode !== "sheet") {
      const vid = mode === "move" || mode === "ready";
      if (input && typeof (input as { prompt?: unknown }).prompt === "string") (input as { prompt: string }).prompt = safeAdd((input as { prompt: string }).prompt, vid, 4900);
      else prompt = safeAdd(prompt, vid, model === GPT_MODEL || model === GPT_TEXT ? 19000 : 4900);
    }
    // Photographic Studio work only; cartoon kids and Story Room are separate.
    if(!kid&&mode!=="change"&&!remakeFix){
      const video=mode==="move"||mode==="ready";
      if(input&&typeof (input as {prompt?:unknown}).prompt==="string"){
        const task=input as {prompt:string};
        task.prompt=realismPrompt(task.prompt,video,4900);
      }else prompt=realismPrompt(prompt,video,model===GPT_MODEL||model===GPT_TEXT?19000:4900);
    }
    if (!input && (model === GPT_MODEL || model === GPT_TEXT)) input = { prompt: prompt.slice(0, 20000), ...(images.length ? { input_urls: images } : {}), aspect_ratio: ratio, resolution: "1K", quality: "high", output_format: "png" };
    if (!input) input = model === PRO_MODEL
      ? { prompt: prompt.slice(0, 5000), image_input: images, aspect_ratio: ratio, resolution: "1K", output_format: "png" }
      : { prompt: prompt.slice(0, 5000), ...(images.length ? { image_urls: images } : {}), output_format: "png", aspect_ratio: ratio };
    // A server-side claim serializes the same approved slot across all devices, before any hold.
    let accountSlot=false;
    if(a.product_job===true){
      const p=a.product_account as Record<string,unknown>|undefined;
      if(!p||!once||!UUID.test(String(p.product||""))||!UUID.test(String(p.character||""))||String(p.character)!==String(job.character_id)||!["scene","move"].includes(mode)||!Number.isSafeInteger(p.revision)||typeof p.signature!=="string"||p.signature.length>65536)return out({error:"Reload your account draft before starting paid work."},409);
      const {data,error}=remakeOf
        ? await db.rpc("pv_account_remake",{p_user:uid,p_product:p.product,p_character:p.character,p_signature:p.signature,p_slot:p.slot,p_old:remakeOf,p_new:once})
        : await db.rpc("pv_account_claim",{p_user:uid,p_product:p.product,p_character:p.character,p_revision:p.revision,p_signature:p.signature,p_slot:p.slot,p_job:once});
      if(error)return out({error:"Couldn't verify the saved paid slot. Nothing new was started.",unsure:true},503);
      if(remakeOf&&!data?.job_id)return out({error:"The free remake for this part isn't available."},409);
      if(!data?.job_id)return out({error:"This project changed on another device. Reload it before making anything.",account_conflict:true},409);
      if(!data.claimed)return out({ok:true,job_id:data.job_id,resumed:true});
      accountSlot=true;
    }
    // Only explicit, verified no-start/refund outcomes unlock a slot for another approval.
    const slotRetry=async()=>{
      if(!accountSlot)return true;
      if(remakeOf){const {data:back,error:be}=await db.rpc("pv_account_unremake",{p_user:uid,p_job:once});return !be&&back===true;} // nothing was charged: her first picture comes back
      const {data:led,error:le}=await db.from("credit_ledger").select("kind,credits").eq("job_id",once).eq("user_id",uid);
      if(le||!led)return false;
      if(led.some(x=>x.kind==="hold")&&(!led.some(x=>x.kind==="release")||led.reduce((n,x)=>n+Number(x.credits),0)!==0))return false;
      const {error}=await db.from("product_video_slots").update({state:"retry"}).eq("user_id",uid).eq("job_id",once).eq("state","reserved");
      return !error;
    };
    // Only the gated World activities reserve their character/activity slot before a hold.
    // A missing/failed previous attempt needs specific explicit consent to open a new one.
    if(worldSelection){
      const previous=typeof a.world_retry_job==="string"&&UUID.test(a.world_retry_job)?a.world_retry_job:null;
      const {data:claim,error:claimError}=await db.rpc("dc_world_ready_claim",{p_user:uid,p_character:c.id,p_moment:String(a.moment),p_job:once,p_previous:previous,p_retry:!!previous&&a.world_retry_accept===true});
      if(claimError||!claim?.claimed)return out({error:"Check your previous film first. No new video was started.",unsure:true,job_id:claim?.job_id||once});
    }
    // Paying with credits: hold enough for this job before anything is asked of kie.ai.
    let held = 0;
    const kindOf = mode === "move" || mode === "ready" ? "video" as const : "picture" as const;
    if (runId) {
      job.id = once || crypto.randomUUID(); job.paid_with = "credits"; // runs on the studio key like any credits job; the run holds the price, so its own hold, settle and release do nothing
      const { data: took, error: te } = await db.rpc("dramatina_take", { p_run: runId, p_user: uid, p_kind: mode === "ready" ? "video" : "look", p_job: job.id });
      if (te) return out({ error: "We couldn't reach your Studio's records, so we didn't start anything. Tap again." });
      if (took !== true) return out({ error: mode === "ready" ? "This plan already made its video and its free redo." : "This plan already made its looks." });
    }
    if (payCredits && CS && !runId) {
      const est = mode === "ready" ? KIE_EST.ready : model === MOVE_VEO ? KIE_EST.veo : model === MOVE_LITE ? clipKie("lite", Number((input as { duration?: number })?.duration) || 5)
        : model === PRO_MODEL ? picKie("pro") : model === GPT_MODEL || model === GPT_TEXT ? (pvJob ? KIE_EST.productGpt : picKie("gpt")) : picKie("budget");
      let need = holdFor(CS, kindOf, est);
      job.id = once || crypto.randomUUID(); job.paid_with = "credits";
      let what = mode === "move" ? `Clip · ${model === MOVE_VEO ? "Veo, with sound" : `${Number((input as { duration?: number })?.duration) || 5} sec`}` : mode === "ready" ? "Tap & Go video" : mode === "sheet" ? "Character sheet" : "Picture";
      // Making a character: one price covers the first picture, the free redo(s) and the sheet.
      if ((mode === "try_on" || mode === "change" || mode === "sheet") && job.character_id && !kid) {
        const eng = charEngine(model === PRO_MODEL ? "pro" : model === GPT_MODEL || model === GPT_TEXT ? "gpt" : "budget"), cp = charPrices(CS)[eng];
        const part = await packUse(db, uid, String(job.character_id), mode === "sheet" ? "sheet" : "picture", eng, String(job.id), cp, CS.char_redos);
        if (part !== "normal") job.credit_part = part;
        if (part === "pack") { need = cp; job.credit_flat = cp; what = `New character: ${c.name}`; }
        else if (part === "redo" || part === "sheet") need = 0; // included in her character's price
      }
      if (mode === "ready") { job.credit_flat = readyPrice(CS, est); need = Math.ceil(job.credit_flat as number * 1.5); } // Tap & Go: its own markup, fixed price
      // Product Video: its own markup, one fixed price per part. The remake after a failed check is free.
      const flat = pvJob ? productPrice(CS, est) : null;
      if (flat) { job.credit_flat = flat; need = flat; }
      if (remakeOf) { need = 0; job.credit_flat = null; what = "Free remake"; }
      if (need > 0) {
        const left = await hold(db, uid, String(job.id), need, what);
        if (left < 0) await packBack(db, uid, (job.character_id as string) ?? null, (job.credit_part as string) ?? null, String(job.id));
        if (left === -2) return out({ error: "We couldn't reach your credits, so we didn't start anything. Tap again.", ...(accountSlot?{unsure:true}: {}) });
        if (left < 0){
          if(worldSelection)await db.rpc("dc_world_ready_drop",{p_user:uid,p_job:once});
          return out({ error: NOCREDITS, need, price: job.credit_flat || creditPrice(CS, kindOf, est), balance: await walletBalance(db, uid), ...(accountSlot?{unsure:!await slotRetry()}: {}) }, 402);
        }
        held = need;
      }
    }
    const giveBack = async (why?: string) => { if (runId) await db.rpc("dramatina_untake", { p_run: runId, p_job: String(job.id) }); if (held) await release(db, String(job.id), why); if (job.credit_part) await packBack(db, uid, (job.character_id as string) ?? null, job.credit_part as string, String(job.id)); };
    let claim = "";
    if (trial) {
      const { data: got } = await db.rpc("claim_free_picture", { p_user: uid, p_each: FREE_EACH, p_day: FREE_DAY });
      if (!got) { await slotRetry(); return out({ error: "nokey", free_done: true }, 400); }
      claim = String(got); job.trial = true;
    }
    // Saved BEFORE kie.ai is asked, so a closed page or a dropped connection can't lose a paid job.
    if (once) job.id = once;
    const { data: row, error } = await db.from("make_jobs").insert(job).select("id").single();
    if (error || !row) {
      if (trial) await freeBack("id", claim);
      if (once && error?.code === "23505" && held) return out({ ok: true, job_id: once, resumed: true });
      await giveBack("It didn't start, so every credit came back");
      if (once && error?.code === "23505") { const { data: had } = await db.from("make_jobs").select("id").eq("id", once).eq("user_id", uid).maybeSingle(); if (had) return out({ ok: true, job_id: had.id, resumed: true }); }
      console.log("job insert failed", error?.message); return out({ error: "We couldn't reach your Studio's records, so we didn't start anything. Tap again.", ...(accountSlot?{unsure:!await slotRetry()}: {}) });
    }
    if (trial) await db.from("free_pictures").update({ job_id: row.id }).eq("id", claim);
    const r = await kie(key, "/jobs/createTask", { model, input });
    if (r.code !== 200 || !r.data?.taskId) { console.log("createTask failed", trial ? "FREE" : "", model, r.code, r.msg, r.sure ? "" : "(no clear answer)");
      if((worldSelection||pictureSelection)&&(!r.sure||![400,401,402,403,422,429].includes(r.code)||r.data?.taskId))return out({error:pictureSelection?"This picture may already have started. Check My creations before paying again.":"This film may already have started. Check the previous film before paying again.",unsure:true,job_id:row.id});
      if (!r.sure || r.code === 200) return out({ error: held ? UNSURE_CREDITS : UNSURE, unsure: true, job_id: row.id }); // the job stays on file; check says what is known
      const removed=await db.from("make_jobs").delete().eq("id", row.id).is("task_id", null); // kie.ai said no, so there is nothing to follow
      if (held) {
        await giveBack("It didn't start, so every credit came back");
        if(accountSlot&&(removed.error||!await slotRetry()))return out({error:"The studio is verifying the refund. Check progress.",unsure:true,job_id:row.id});
        if (r.code === 401 || r.code === 402 || /credit|balance|insufficient/i.test(r.msg)) {
          await watchPool(db, CS, 0);
          return out({ error: POOL_LOW, pool: true, balance: await walletBalance(db, uid) });
        }
        return out({ error: kieWhy(r.code, r.msg).replace(/ Add credits on kie\.ai, then tap again\./, ""), balance: await walletBalance(db, uid) });
      }
      if(accountSlot&&(removed.error||!await slotRetry()))return out({error:"The studio is verifying the job. Check progress.",unsure:true,job_id:row.id});
      if (trial) { await freeBack("id", claim); if (r.code === 401 || r.code === 402) return out({ error: "nokey", free_off: true }, 400); }
      return out({ error: kieWhy(r.code, r.msg), detail: `kie.ai said: ${r.code} ${r.msg}`.slice(0, 200) }); }
    const keep = () => db.from("make_jobs").update({ task_id: String(r.data.taskId), updated_at: new Date().toISOString() }).eq("id", row.id);
    let kept = await keep(); if (kept.error) kept = await keep();
    if (kept.error) { console.log("task not saved", row.id, r.data.taskId, kept.error.message); return out({ error: UNSURE, unsure: true, job_id: row.id }); }
    // Remember the engine she built this character with, so Story Room scenes start on the same one.
    if ((mode === "try_on" || mode === "sheet") && a.from_face !== true && (a.quality === "gpt" || a.quality === "budget")) await db.from("characters").update({ engine: a.quality }).eq("id", c.id).eq("user_id", uid);
    if (trial) return out({ ok: true, job_id: row.id, trial: true, free_left: await freeLeft() });
    if (held) return out({ ok: true, job_id: row.id, credits_held: held, balance: await walletBalance(db, uid) });
    return out({ ok: true, job_id: row.id });
  }

  // ---- check: is it ready? ----
  if (a.action === "check") {
    const jid = String(a.job_id || ""); if (!UUID.test(jid)) return out({ error: "Unknown picture." }, 400);
    const { data: j, error: je } = await db.from("make_jobs").select("*").eq("id", jid).eq("user_id", uid).maybeSingle();
    if (je) return out({ status: "working", note: "We couldn't check just now. Trying again." });
    if (!j) return out({ error: "Unknown picture.", missing: true }, 404);
    let used: number | null = null;
    const done = async () => {
      const bucket = j.mode === "sheet" ? "character-sheets" : j.mode === "move" || j.mode === "ready" ? "my-videos" : "scene-pictures";
      const { data: k } = await db.from("make_jobs").select("status,result_path,shoot_id,error").eq("id", jid).single();
      const paid = j.paid_with === "credits";
      if (k!.status === "failed" && j.mode !== "ready") { const { data: back } = await db.rpc("pv_account_unremake", { p_user: uid, p_job: jid }); if (back === true) return out({ status: "failed", remake_failed: true, error: "The free remake didn't finish, so your first picture is kept. Nothing was charged." }); }
      if (paid && k!.status === "failed" && !j.director_run_id) { await release(db, jid); await packBack(db, uid, j.character_id, j.credit_part, jid); }
      const charge=paid?await charged(jid):null;
      const uncertain=k!.error===UNSURE||k!.error===UNSURE_CREDITS;
      const slotState=k!.status==="done"&&k!.result_path?"done":k!.status==="failed"&&!uncertain&&paid&&charge===0?"retry":null;
      let slotRetryVerified=false;
      if(slotState){
        const {data,error}=await db.from("product_video_slots").update({state:slotState,shoot_id:k!.shoot_id}).eq("user_id",uid).eq("job_id",jid).select("job_id");
        slotRetryVerified=!error&&!!data?.length&&slotState==="retry";
      }
      if (j.director_run_id && ["done", "failed"].includes(k!.status)) await db.rpc("director_finish", { p_user: uid, p_run: j.director_run_id, p_abort: false });
      return out({ status: k!.status, error: k!.error, ...(k!.status === "failed" && (k!.error === UNSURE || k!.error === UNSURE_CREDITS) ? { unsure: true } : {}), shoot_id: k!.shoot_id, credits: used,
        ...(paid ? { paid_credits: true, balance: await walletBalance(db, uid), charged: charge } : {}), account_retry:slotRetryVerified, url: k!.result_path ? await signed(bucket, k!.result_path) : null });
    };
    if (j.status !== "working") return done();
    if (!j.task_id) { // its spot was saved, but kie.ai's answer never came back
      if (Date.now() - new Date(j.created_at).getTime() < 180000) return out({ status: "working", note: "Just starting." });
      const why = j.paid_with === "credits" ? UNSURE_CREDITS : UNSURE;
      await db.from("make_jobs").update({ status: "failed", error: why, updated_at: new Date().toISOString() }).eq("id", jid).eq("status", "working").is("task_id", null);
      if (j.director_run_id) await db.rpc("director_finish", { p_user: uid, p_run: j.director_run_id, p_abort: false });
      else if (j.paid_with === "credits") { await release(db, jid, "The connection dropped while it started, so every credit came back"); await packBack(db, uid, j.character_id, j.credit_part, jid); }
      const { data: back } = await db.rpc("pv_account_unremake", { p_user: uid, p_job: jid }); if (back === true) return out({ status: "failed", remake_failed: true, error: "The free remake didn't start, so your first picture is kept. Nothing was charged." });
      return out({ status: "failed", error: why, unsure: true });
    }

    const jobKey = j.trial || j.paid_with === "credits" ? HOST_KEY : (ownKey || key); // looked up with the key that made it
    if (jobKey.length < 16) return out({ error: "nokey" }, 400);
    let r = await kie(jobKey, `/jobs/recordInfo?taskId=${encodeURIComponent(j.task_id)}`);
    // Tap & Go on Veo: start photo, then an 8-second clip, then kie.ai extends it to 16 seconds (one file).
    if (j.mode === "ready" && j.stage) {
      const step = String(j.stage), plan = (j.stage_data || {}) as Parameters<typeof readyClipPrompt>[0];
      const fail = async (why: string) => {
        await db.from("make_jobs").update({ status: "failed", error: why + (j.paid_with === "credits" ? " Your credits for it came back." : ""), updated_at: new Date().toISOString() }).eq("id", jid).eq("status", "working");
        return done();
      };
      // A step being started by another check: wait. If it never got going (a crash), let the next check redo it.
      if (step.endsWith("_go")) {
        if (Date.now() - new Date(j.updated_at).getTime() > 180000) await db.from("make_jobs").update({ stage: step === "clip_go" ? "pic" : "clip", updated_at: new Date().toISOString() }).eq("id", jid).eq("stage", step);
        return out({ status: "working", note: "Filming…" });
      }
      if (step === "pic" || step === "clip") {
        if (r.code !== 200) return out({ status: "working", note: kieWhy(r.code, r.msg) });
        const st = String(r.data?.state || "");
        if (st === "fail") return fail(kieWhy(0, String(r.data?.failMsg || "")) + (r.data?.failMsg ? ` (kie.ai: ${String(r.data.failMsg).slice(0, 120)})` : ""));
        if (st !== "success") return out({ status: "working", progress: r.data?.progress ?? null, note: step === "pic" ? "Step 1 of 3: the start picture…" : "Step 2 of 3: filming the first 8 seconds…" });
        let got: string[] = []; try { got = JSON.parse(r.data?.resultJson || "{}").resultUrls || []; } catch { got = []; }
        if (step === "pic" && !got[0]) return fail("The start picture didn't come back. Tap Film it again.");
        const spent = Number(j.stage_credits || 0) + (Number(r.data?.creditsConsumed) || 0);
        // Only one check may start the next step, so it is never paid for twice.
        const { data: mine } = await db.from("make_jobs").update({ stage: step + "_go", stage_credits: spent, updated_at: new Date().toISOString() }).eq("id", jid).eq("stage", step).select("id");
        if (!mine || !mine.length) return out({ status: "working", note: "Filming…" });
        const nx = step === "pic"
          ? await kie(jobKey, "/jobs/createTask", { model: READY_VEO, input: { prompt: realismPrompt(readyClipPrompt(plan),true,4900), image_urls: [got[0]], aspect_ratio: "9:16", generation_type: "FIRST_AND_LAST_FRAMES_2_VIDEO", enable_translation: false } })
          : await kie(jobKey, "/veo/extend", { taskId: j.task_id, prompt: realismPrompt(readyExtendPrompt(plan),true,4900) });
        if (nx.code !== 200 || !nx.data?.taskId) {
          if (!nx.sure) { await db.from("make_jobs").update({ stage: step, updated_at: new Date().toISOString() }).eq("id", jid); return out({ status: "working", note: "Trying again…" }); }
          return fail(kieWhy(nx.code, nx.msg));
        }
        await db.from("make_jobs").update({ task_id: String(nx.data.taskId), stage: step === "pic" ? "clip" : "ext", updated_at: new Date().toISOString() }).eq("id", jid);
        return out({ status: "working", note: step === "pic" ? "Step 2 of 3: filming the first 8 seconds…" : "Step 3 of 3: filming the last 8 seconds…" });
      }
      if (step === "ext") {
        const e = await kie(jobKey, `/veo/record-info?taskId=${encodeURIComponent(j.task_id)}`);
        if (e.code !== 200) return out({ status: "working", note: kieWhy(e.code, e.msg) });
        const flag = Number(e.data?.successFlag);
        if (flag === 2 || flag === 3) return fail(kieWhy(0, String(e.data?.errorMessage || "")) + (e.data?.errorMessage ? ` (kie.ai: ${String(e.data.errorMessage).slice(0, 120)})` : ""));
        if (flag !== 1) return out({ status: "working", note: "Step 3 of 3: filming the last 8 seconds…" });
        const res = e.data?.response || {}, list: string[] = res.resultUrls || res.fullResultUrls || res.full_result_urls || [];
        // From here it is saved like any finished job: the whole 16-second video is one file.
        r = { code: 200, msg: "success", sure: true, data: { state: "success", creditsConsumed: Number(j.stage_credits || 0) + READY_EXTEND_KIE, resultJson: JSON.stringify({ resultUrls: list }) } };
      }
    }
    if (r.code !== 200) return out({ status: "working", note: kieWhy(r.code, r.msg) });
    const state = String(r.data?.state || "");
    if (state === "fail") {
      console.log("task failed", j.mode, j.category, r.data?.failCode, r.data?.failMsg);
      const why = kieWhy(0, String(r.data?.failMsg || "")) + (r.data?.failMsg ? ` (kie.ai: ${String(r.data.failMsg).slice(0, 120)})` : "") + (j.paid_with === "credits" ? " Your credits for it came back." : costOf(r.data));
      await db.from("make_jobs").update({ status: "failed", error: why, credits: j.director_run_id&&r.data?.creditsConsumed!=null&&Number.isFinite(Number(r.data.creditsConsumed))?Number(r.data.creditsConsumed):Number(r.data?.creditsConsumed)||null, updated_at: new Date().toISOString() }).eq("id", jid).eq("status", "working");
      if (j.trial) await freeBack("job_id", jid); // it didn't work, so she gets that free one back
      return done();
    }
    if (state !== "success") return out({ status: "working", progress: r.data?.progress ?? null });
    used = j.director_run_id&&r.data?.creditsConsumed!=null&&Number.isFinite(Number(r.data.creditsConsumed))?Number(r.data.creditsConsumed):Number(r.data?.creditsConsumed)||null;

    // One save at a time, so two checks at once don't save it twice. The job stays "working" until everything is saved:
    // if a step breaks, the next check repeats only the saving. It is never made (or paid for) again.
    const iso = new Date().toISOString(), what = j.mode === "move" ? "clip" : j.mode === "ready" ? "video" : "picture";
    const { data: claim } = await db.from("make_jobs").update({ made_at: j.made_at || iso, claimed_at: iso, credits: used, updated_at: iso }).eq("id", jid).eq("status", "working")
      .or(`claimed_at.is.null,claimed_at.lt.${new Date(Date.now() - 150000).toISOString()}`).select("id");
    if (!claim || !claim.length) { const { data: k } = await db.from("make_jobs").select("status").eq("id", jid).single(); return k && k.status !== "working" ? done() : out({ status: "working", made: true, note: "Saving it now." }); }
    const later = async (step: string, why = "") => {
      const note = `Your ${what} is made, but it isn't saved here yet. We'll keep trying. You don't need to make it again.`;
      console.log("made but not saved", j.mode, jid, step, why);
      await db.from("make_jobs").update({ error: `${note} (${step})`, claimed_at: null }).eq("id", jid);
      return out({ status: "working", made: true, step, note });
    };
    let urls: string[] = [];
    try { urls = JSON.parse(r.data?.resultJson || "{}").resultUrls || []; } catch { urls = []; }
    const pic = urls[0] ? await grab(urls[0], j.mode === "move" || j.mode === "ready") : null;
    if (!pic) return later("download");

    let path = "", shootId: string | null = null;
    if (j.mode === "move") {
      shootId = j.shoot_id;
      path = `${uid}/clips/${j.shoot_id}-${jid}.mp4`;
      const up = await db.storage.from("my-videos").upload(path, pic.buf, { upsert: true, contentType: "video/mp4" });
      if (up.error) return later("storage", up.error.message);
      const { error: le } = await db.from("shoot_list").update({ video_path: path }).eq("id", j.shoot_id).eq("user_id", uid); if (le) return later("card", le.message);
    } else if (j.mode === "ready") {
      // One card in My creations: the video, with her in the outfit as its picture until the page sends a real frame.
      path = `${uid}/clips/${jid}.mp4`;
      const up = await db.storage.from("my-videos").upload(path, pic.buf, { upsert: true, contentType: "video/mp4" });
      if (up.error) return later("storage", up.error.message);
      const { data: had } = await db.from("shoot_list").select("picture_path").eq("id", jid).maybeSingle();
      let cover = had?.picture_path || "";
      if (!cover) {
        cover = `${uid}/shoot/${jid}`;
        const { data: f } = await db.storage.from("scene-pictures").download(j.source_path);
        const cu = f ? await db.storage.from("scene-pictures").upload(cover, f, { upsert: true, contentType: f.type || "image/png" }) : { error: { message: "no look picture" } };
        if (cu.error) cover = j.source_path; // the outfit picture itself still works as the cover
      }
      const { error: re } = await db.from("shoot_list").upsert({ id: jid, user_id: uid, title: j.title, scene: j.scene, category: j.category === "Director" ? "Director" : READY_CAT, character_id: j.character_id, done: true, picture_path: cover, video_path: path }); if (re) return later("card", re.message);
      shootId = jid;
    } else if (j.mode === "sheet") {
      path = `${uid}/${j.character_id}`;
      const up = await db.storage.from("character-sheets").upload(path, pic.buf, { upsert: true, contentType: pic.type });
      if (up.error) return later("storage", up.error.message);
      const { data: c } = await db.from("characters").select("lock,start_prompt,face_path").eq("id", j.character_id).single();
      const upd: Record<string, unknown> = { sheet_path: path, status: "kept", updated_at: new Date().toISOString() };
      if (j.source_path && !(c && isTwin(c as Char))) upd.face_path = j.source_path; // the close-up she loved becomes the face reference for every picture
      if (j.changes && c && !String(c.lock).includes(j.changes)) upd.lock = `${c.lock} Updated look: ${j.changes}.`.slice(0, 4000);
      const { error: ue } = await db.from("characters").update(upd).eq("id", j.character_id).eq("user_id", uid); if (ue) return later("card", ue.message);
    } else if (j.mode === "scene") {
      // The creation uses the job's own id, so saving again can't make a second copy.
      const { data: row, error } = await db.from("shoot_list").upsert({ id: jid, user_id: uid, title: j.title, scene: j.scene, category: j.category || "Made in Studio", character_id: j.character_id, done: true }).select("id").single();
      if (error || !row) return later("card", error?.message);
      shootId = row.id;
      path = `${uid}/shoot/${row.id}`;
      const up = await db.storage.from("scene-pictures").upload(path, pic.buf, { upsert: true, contentType: pic.type });
      if (up.error) { await db.from("shoot_list").delete().eq("id", row.id).is("picture_path", null); return later("storage", up.error.message); }
      const { error: pe } = await db.from("shoot_list").update({ picture_path: path }).eq("id", row.id).eq("user_id", uid); if (pe) return later("card", pe.message);
    } else {
      path = `${uid}/tryon/${jid}`;
      const up = await db.storage.from("scene-pictures").upload(path, pic.buf, { upsert: true, contentType: pic.type });
      if (up.error) return later("storage", up.error.message);
    }
    const { error: fe } = await db.from("make_jobs").update({ status: "done", error: null, claimed_at: null, result_path: path, shoot_id: shootId, credits: used, updated_at: new Date().toISOString() }).eq("id", jid);
    if (fe) return later("record", fe.message);
    if (j.paid_with === "credits") {
      if (!j.director_run_id) await settle(db, CS, jid, j.mode === "move" || j.mode === "ready" ? "video" : "picture", used, j.mode === "ready" && CS && used ? readyPrice(CS, used) : j.credit_flat);
      const bal = await kie(HOST_KEY, "/chat/credit"); if (bal.code === 200) await watchPool(db, CS, Number(bal.data));
    }
    return done();
  }

  return out({ error: "Unknown action." }, 400);
});

