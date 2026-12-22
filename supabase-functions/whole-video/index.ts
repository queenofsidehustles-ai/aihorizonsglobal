// Make the whole video (Viral Drops): every scene becomes a picture, then a 5-second clip, while her page is closed.
// The member's kie.ai key is held locked (AES-GCM) in whole_keys only while her video is being made, then deleted.
// Joining the clips into one video happens in her browser the next time Dream Cast Studio is open (status "join").
//
// action "start"  {key, character_id, title, scenes:[{text, motion}]}  (member) -> new whole video, starts the pictures
// action "resume" {key, id}                                            (member) -> a stopped one picks up where it left off
// action "tick"                                                        (cron, every minute while one is running)
import { createClient } from "jsr:@supabase/supabase-js@2";
import { decodeBase64, encodeBase64 } from "jsr:@std/encoding/base64";

const URL_ = Deno.env.get("SUPABASE_URL")!, SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(URL_, SERVICE, { auth: { persistSession: false } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const CLIP_SECONDS = 5, MAX_SCENES = 8, TRIES = 3, GIVE_UP_HOURS = 3;
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info, x-cron-key", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const clip = (v: unknown, n: number) => String(v ?? "").slice(0, n);

type Scene = { text: string; motion: string; co?: string | null; pid?: string | null; wear?: boolean; hd?: boolean; secs?: number; pic_job?: string | null; shoot_id?: string | null; clip_job?: string | null; clip_ok?: boolean; pic_tries?: number; clip_tries?: number; pic_gone?: boolean; clip_gone?: boolean };

let cronKey = "";
async function getCronKey() { if (!cronKey) { const { data } = await db.from("hot_private").select("cron_key").eq("id", 1).maybeSingle(); cronKey = data?.cron_key || ""; } return cronKey; }

// ---- the locked key ----
let aes: CryptoKey | null = null;
async function lock() {
  if (aes) return aes;
  const { data } = await db.from("app_secrets").select("value").eq("name", "WHOLE_KEY_SECRET").maybeSingle();
  if (!data?.value) throw new Error("no secret");
  const raw = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data.value));
  aes = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
  return aes;
}
async function keep(wholeId: string, key: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await lock(), new TextEncoder().encode(key)));
  const both = new Uint8Array(iv.length + ct.length); both.set(iv); both.set(ct, iv.length);
  await db.from("whole_keys").upsert({ whole_id: wholeId, enc: encodeBase64(both) });
}
async function open(wholeId: string) {
  const { data } = await db.from("whole_keys").select("enc").eq("whole_id", wholeId).maybeSingle(); if (!data) return "";
  try { const b = decodeBase64(data.enc); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, await lock(), b.slice(12))); } catch { return ""; }
}
const forget = (wholeId: string) => db.from("whole_keys").delete().eq("whole_id", wholeId);

// ---- the studio does the actual pictures and clips, on her key, as her ----
async function studio(uid: string, key: string, body: Record<string, unknown>) {
  try {
    const r = await fetch(`${URL_}/functions/v1/studio-make`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${SERVICE}`, "x-cron-key": await getCronKey() }, body: JSON.stringify({ ...body, key, as_user: uid }) });
    return await r.json().catch(() => ({ error: "studio didn't answer", unclear: true }));
  } catch (e) { return { error: String(e).slice(0, 200), unclear: true }; }
}
const UNSURE_STOP = (i: number, what: string) => `The connection dropped while scene ${i + 1}'s ${what} was starting, so we can't tell if kie.ai began it. Look at your kie.ai log, then tap Finish my whole video.`;

// One step at a time: the minute timer and her own tap can't both start the same scene.
async function step(w: any) {
  const { data: mine } = await db.from("viral_wholes").update({ step_at: new Date().toISOString() }).eq("id", w.id).or(`step_at.is.null,step_at.lt.${new Date(Date.now() - 420000).toISOString()}`).select("*");
  if (!mine?.length) return;
  try { await work(mine[0]); } finally { await db.from("viral_wholes").update({ step_at: null }).eq("id", w.id); }
}
async function work(w: any) {
  const now = new Date().toISOString(), scenes: Scene[] = Array.isArray(w.scenes) ? w.scenes : [];
  const stop = async (why: string) => { await db.from("viral_wholes").update({ status: "failed", error: why, scenes, updated_at: now }).eq("id", w.id); await forget(w.id); };
  if (Date.now() - new Date(w.created_at).getTime() > GIVE_UP_HOURS * 3600e3 && Date.now() - new Date(w.updated_at).getTime() > 3600e3) return stop("It took too long. Tap Finish my whole video to pick up where it stopped.");
  const key = await open(w.id); if (!key) return stop("Your key was cleared. Tap Finish my whole video to pick up where it stopped.");
  let status = w.status as string; if (!["pictures", "clips"].includes(status)) return;
  // The job's id is picked and saved here first. If the answer gets lost, the next check finds that same job instead of paying for another.
  const note = async () => { const { error } = await db.from("viral_wholes").update({ scenes }).eq("id", w.id); return !error; };

  if (status === "pictures") {
    for (const [i, s] of scenes.entries()) {
      if (s.shoot_id) continue;
      if (s.pic_job) {
        const c = await studio(w.user_id, key, { action: "check", job_id: s.pic_job });
        if (c.status === "done" && c.shoot_id) s.shoot_id = c.shoot_id;
        else if (c.unsure) { s.pic_gone = true; return stop(UNSURE_STOP(i, "picture")); }
        else if (c.missing) s.pic_job = null; // it never got as far as starting
        else if (c.status === "failed") { s.pic_job = null; s.pic_tries = (s.pic_tries || 0) + 1; }
        if (!s.pic_job && (s.pic_tries || 0) >= TRIES) return stop(`Scene ${i + 1}'s picture didn't work after ${TRIES} tries${c.error ? ` (${clip(c.error, 160)})` : ""}. Change its words, then tap Finish my whole video.`);
      }
      if (!s.shoot_id && !s.pic_job) {
        s.pic_job = crypto.randomUUID(); if (!await note()) { s.pic_job = null; continue; }
        const r = await studio(w.user_id, key, { action: "start", job_id: s.pic_job, mode: "scene", character_id: w.character_id, ...(s.co ? { co_id: s.co } : {}), ...(s.pid ? { product_id: s.pid, ...(s.wear ? { wear: true } : {}), ...(s.hd ? { quality: "gpt" } : {}) } : {}), scene: clip(s.text, 4000), title: clip(`${w.title} · scene ${i + 1}`, 200), category: "Viral Drops" });
        if (r.ok && r.job_id) { s.pic_job = r.job_id; continue; }
        if (r.unclear || r.unsure) continue; // the next check says what happened to it
        s.pic_job = null;
        if (r.error === "nokey" || /key/i.test(String(r.error || "")) && !/busy/i.test(String(r.error || ""))) return stop(`kie.ai didn't accept your key: ${clip(r.error, 160)}. Check it in My keys, then tap Finish my whole video.`);
        else { s.pic_tries = (s.pic_tries || 0) + 1; if (s.pic_tries >= TRIES * 2) return stop(`Scene ${i + 1}'s picture couldn't start: ${clip(r.error, 160)}`); }
      }
    }
    if (scenes.every((s) => s.shoot_id)) status = "clips";
  }

  if (status === "clips") {
    for (const [i, s] of scenes.entries()) {
      if (s.clip_ok) continue;
      if (s.clip_job) {
        const c = await studio(w.user_id, key, { action: "check", job_id: s.clip_job });
        if (c.status === "done") s.clip_ok = true;
        else if (c.unsure) { s.clip_gone = true; return stop(UNSURE_STOP(i, "clip")); }
        else if (c.missing) s.clip_job = null;
        else if (c.status === "failed") { s.clip_job = null; s.clip_tries = (s.clip_tries || 0) + 1; }
        if (!s.clip_ok && !s.clip_job && (s.clip_tries || 0) >= TRIES) return stop(`Scene ${i + 1}'s clip didn't work after ${TRIES} tries${c.error ? ` (${clip(c.error, 160)})` : ""}. Tap Finish my whole video to try again.`);
      }
      if (!s.clip_ok && !s.clip_job) {
        s.clip_job = crypto.randomUUID(); if (!await note()) { s.clip_job = null; continue; }
        const r = await studio(w.user_id, key, { action: "start", job_id: s.clip_job, mode: "move", shoot_id: s.shoot_id, engine: "seedance_sound", motion: clip(s.motion, 600), asmr: "", seconds: s.secs || CLIP_SECONDS });
        if (r.ok && r.job_id) { s.clip_job = r.job_id; continue; }
        if (r.unclear || r.unsure) continue;
        s.clip_job = null; { s.clip_tries = (s.clip_tries || 0) + 1; if (s.clip_tries >= TRIES * 2) return stop(`Scene ${i + 1}'s clip couldn't start: ${clip(r.error, 160)}`); }
      }
    }
    if (scenes.every((s) => s.clip_ok)) status = "join";
  }

  await db.from("viral_wholes").update({ status, scenes, error: null, updated_at: now }).eq("id", w.id).in("status", ["pictures", "clips"]);
  if (status === "join") await forget(w.id); // done with her key
}

async function member(req: Request) {
  const auth = req.headers.get("authorization") || "";
  const { data: { user } } = await db.auth.getUser(auth.replace(/^Bearer\s+/i, "")); if (!user) return null;
  const as = createClient(URL_, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: ok } = await as.rpc("is_member"); return ok === true ? user.id : null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const a = await req.json().catch(() => ({})) as Record<string, any>;

  if (a.action === "tick") {
    if (req.headers.get("x-cron-key") !== await getCronKey() || !cronKey) return out({ error: "Not allowed." }, 403);
    const { data: rows } = await db.from("viral_wholes").select("*").in("status", ["pictures", "clips"]).order("updated_at").limit(6);
    for (const w of rows || []) { try { await step(w); } catch (e) { console.log("whole step failed", w.id, String(e)); } }
    return out({ ok: true, worked: (rows || []).length });
  }

  const uid = await member(req); if (!uid) return out({ error: "Please sign in again." }, 401);
  const key = clip(a.key, 300); if (key.length < 16) return out({ error: "nokey" }, 400);

  if (a.action === "start") {
    const cid = String(a.character_id || ""); if (!UUID.test(cid)) return out({ error: "Pick who's starring first." }, 400);
    const { data: c } = await db.from("characters").select("id,sheet_path").eq("id", cid).eq("user_id", uid).maybeSingle();
    if (!c) return out({ error: "Pick who's starring first." }, 400);
    if (!c.sheet_path) return out({ error: "She needs a character sheet first (Step 1)." }, 400);
    let co: string | null = null;
    if (a.co_id) {
      const id2 = String(a.co_id); if (!UUID.test(id2) || id2 === cid) return out({ error: "Pick a different second character." }, 400);
      const { data: c2 } = await db.from("characters").select("id,name,sheet_path").eq("id", id2).eq("user_id", uid).maybeSingle();
      if (!c2) return out({ error: "I couldn't find the second character." }, 400);
      if (!c2.sheet_path) return out({ error: `${c2.name} needs a character sheet first (Step 1).` }, 400);
      co = c2.id;
    }
    let pid: string | null = null;
    if (a.product_id) {
      const p = String(a.product_id); if (!UUID.test(p)) return out({ error: "Pick a product first." }, 400);
      const { data: mine } = await db.from("my_products").select("id,image_path").eq("id", p).eq("user_id", uid).maybeSingle();
      if (!mine?.image_path) return out({ error: "Add a photo of this product first (My Products)." }, 400);
      pid = mine.id;
    }
    const secs = [5, 8, 10].includes(Number(a.seconds)) ? Number(a.seconds) : CLIP_SECONDS;
    const scenes: Scene[] = (Array.isArray(a.scenes) ? a.scenes : []).slice(0, MAX_SCENES).map((s: any) => ({ text: clip(s?.text, 4000), motion: clip(s?.motion, 600), co: co && s?.two !== false ? co : null, pid: pid && s?.prod !== false ? pid : null, wear: !!pid && a.wear === true && s?.prod !== false, hd: !!pid && a.wear === true && a.hd === true && s?.prod !== false, secs })).filter((s: Scene) => s.text.trim());
    if (scenes.length < 2) return out({ error: "This video needs at least 2 scenes." }, 400);
    const { count } = await db.from("viral_wholes").select("id", { count: "exact", head: true }).eq("user_id", uid).in("status", ["pictures", "clips"]);
    if ((count || 0) >= 2) return out({ error: "You already have 2 whole videos being made. Start this one when one finishes." }, 400);
    const { data: w, error } = await db.from("viral_wholes").insert({ user_id: uid, character_id: cid, video_ref: clip(a.ref, 64) || null, title: clip(a.title || "My whole video", 200), scenes }).select("*").single();
    if (error || !w) return out({ error: "Couldn't start it. Tap again." }, 500);
    await keep(w.id, key);
    await step(w); // start the pictures right away
    return out({ ok: true, id: w.id });
  }

  if (a.action === "resume") {
    const id = String(a.id || ""); if (!UUID.test(id)) return out({ error: "Unknown video." }, 400);
    const { data: w } = await db.from("viral_wholes").select("*").eq("id", id).eq("user_id", uid).maybeSingle();
    if (!w) return out({ error: "Unknown video." }, 404);
    if (w.status !== "failed") return out({ ok: true, id });
    // Jobs that were already started are kept and checked first, so nothing that finished is paid for twice.
    // Only a picture whose words she changed, or one we lost track of, starts fresh.
    const scenes: Scene[] = (w.scenes || []).map((s: Scene, i: number) => { const text = Array.isArray(a.texts) && a.texts[i] ? clip(a.texts[i], 4000) : s.text;
      return { ...s, text, pic_tries: 0, clip_tries: 0, pic_job: !s.shoot_id && (s.pic_gone || text !== s.text) ? null : s.pic_job, clip_job: !s.clip_ok && s.clip_gone ? null : s.clip_job, pic_gone: false, clip_gone: false }; });
    const status = scenes.every((s) => s.shoot_id) ? (scenes.every((s) => s.clip_ok) ? "join" : "clips") : "pictures";
    const now = new Date().toISOString();
    await db.from("viral_wholes").update({ status, scenes, error: null, created_at: now, updated_at: now }).eq("id", id);
    if (status !== "join") { await keep(id, key); const { data: w2 } = await db.from("viral_wholes").select("*").eq("id", id).single(); await step(w2); }
    return out({ ok: true, id });
  }

  return out({ error: "Unknown action." }, 400);
});
