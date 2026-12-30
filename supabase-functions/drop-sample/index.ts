// Dream Cast: put one of the host's own pictures or clips on a ready-made look as the sample every member sees.
// POST { shoot_id, kind: "image" | "video", look } or { finished_id, expected_updated_at, kind: "video", look, collection }  (the host's Supabase login in the Authorization header)
// Copies the file into the public "samples" bucket and records it in drop_samples (look name → file).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const URL_ = Deno.env.get("SUPABASE_URL")!;
const db = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const ORIGINS = ["https://aihorizonsglobal.com", "https://www.aihorizonsglobal.com", "https://mydreamcaststudio.com", "https://www.mydreamcaststudio.com"];
// On the test database only, the test site's addresses are allowed too.
const TEST_OK = (o: string) => !URL_.includes("npomhoaxigydsxgqziwd") && /^https:\/\/([a-z0-9-]+\.)?aihorizonsglobal\.pages\.dev$/.test(o);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "look";

Deno.serve(async (req) => {
  const o = req.headers.get("origin") || "";
  const CORS = { "Access-Control-Allow-Origin": (ORIGINS.includes(o) || TEST_OK(o)) ? o : ORIGINS[0], "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
  const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return out({ error: "POST only" }, 405);

  const auth = req.headers.get("authorization") || "";
  const { data: { user } } = await db.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
  if (!user) return out({ error: "Please sign in again." }, 401);
  const asUser = createClient(URL_, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: admin } = await asUser.rpc("can_set_samples");
  if (admin !== true) return out({ error: "This account can't set samples." }, 403);

  const a = await req.json().catch(() => ({})) as { shoot_id?: string; finished_id?: string; expected_updated_at?: string; kind?: string; look?: string; collection?: string };
  const look = String(a.look || "").replace(/\s+/g, " ").trim().slice(0, 120);
  const kind = a.kind === "video" ? "video" : "image";
  if (!look) return out({ error: "Which look is it for?" }, 400);
  const finished = a.finished_id !== undefined;
  if (!UUID.test(String(finished ? a.finished_id : a.shoot_id || "")) || (finished && a.shoot_id !== undefined)) return out({ error: "Pick a picture or clip." }, 400);
  const collection = String(a.collection || "").replace(/\s+/g, " ").trim().slice(0, 60) || null; // set only for a brand-new look of her own
  let src: string | null = null;
  let scene: string | null = null;
  const bucket = kind === "video" ? "my-videos" : "scene-pictures";
  if (finished) {
    // Finished sources are supported only in the two approved Studio projects.
    if (!["bmxlqgnutzwjaphqxrak.supabase.co", "npomhoaxigydsxgqziwd.supabase.co"].includes(new URL(URL_).hostname)) return out({ error: "Finished-video samples are not available here yet." }, 403);
    if (a.kind !== "video" || collection !== "Ready-made videos" || !look.startsWith("Ready-made · ") || look.endsWith(" · cover") || typeof a.expected_updated_at !== "string" || !a.expected_updated_at)
      return out({ error: "Pick a finished video and a template." }, 400);
    const { data: plan, error } = await db.from("video_plans").select("video_path,updated_at").eq("id", a.finished_id).eq("user_id", user.id).eq("filmed", true).maybeSingle();
    if (error || !plan || plan.updated_at !== a.expected_updated_at || typeof plan.video_path !== "string" || !plan.video_path.startsWith(user.id + "/reels/"))
      return out({ error: "Couldn't verify this finished video. Refresh My creations and try again." }, 400);
    if (!/^[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/.test(plan.video_path.slice((user.id + "/reels/").length))) return out({ error: "Invalid finished video path." }, 400);
    src = plan.video_path;
    // Never copy a private script, packet, or scene description from a finished plan.
  } else {
    const { data: row, error } = await db.from("shoot_list").select("picture_path,video_path,scene").eq("id", a.shoot_id).eq("user_id", user.id).maybeSingle();
    if (error) return out({ error: "Couldn't verify this creation." }, 400);
    src = kind === "video" ? row?.video_path : row?.picture_path;
    scene = row?.scene ? String(row.scene).slice(0, 4000) : null;
  }
  if (!src) return out({ error: kind === "video" ? "That one has no clip yet." : "That one has no picture." }, 400);
  const ext = finished ? src.split(".").pop()?.toLowerCase() || "" : "";
  const formats: Record<string,string> = {mp4:"video/mp4",webm:"video/webm",mov:"video/quicktime",m4v:"video/x-m4v"};
  if (finished && !Object.hasOwn(formats, ext)) return out({ error: "This video format is not supported as a sample." }, 400);
  const { data: file, error: dl } = await db.storage.from(bucket).download(src);
  if (dl || !file) return out({ error: "Couldn't read the file. Tap again." });
  const type = finished ? formats[ext] : kind === "video" ? "video/mp4" : (file.type || "image/png");
  const path = `${slug(look)}-${finished ? crypto.randomUUID() : Date.now()}.${finished ? ext : kind === "video" ? "mp4" : type.includes("jpeg") ? "jpg" : type.includes("webp") ? "webp" : "png"}`;
  const up = await db.storage.from("samples").upload(path, file, { contentType: type, upsert: !finished });
  if (up.error) return out({ error: "Couldn't save the sample. Tap again." });
  const { data: old } = await db.from("drop_samples").select("path").eq("look", look).maybeSingle();
  const { error } = await db.from("drop_samples").upsert({ look, kind, path, collection, scene, updated_at: new Date().toISOString() });
  if (error) { if (finished) await db.storage.from("samples").remove([path]); return out({ error: "Couldn't save the sample. Tap again." }); }
  if (old?.path && old.path !== path) await db.storage.from("samples").remove([old.path]);
  return out({ ok: true, url: db.storage.from("samples").getPublicUrl(path).data.publicUrl });
});
