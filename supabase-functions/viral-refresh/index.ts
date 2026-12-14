// Viral Drops: each week, find the TikTok videos that did far better than their creator usually does,
// and have Gemini watch each winner once and write a plain-words breakdown members can read instantly.
//
// action "start"   -> one Apify search run per active niche (admin or cron)
// action "tick"    -> does whatever is next (admin or cron, every few minutes):
//                       1. saves finished search runs: picks the top 10 per niche, copies the cover pictures
//                       2. once every search is saved, starts ONE Apify run that downloads just the winners' videos
//                       3. when that's done, notes where each video file is
//                       4. Gemini watches up to 2 videos and writes their breakdowns
// action "status"  -> last runs and counts (admin)
// action "set_key" -> saves Monica's Gemini key server-side (admin). Never sent back to the page.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { encodeBase64 } from "jsr:@std/encoding/base64";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const db = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const ACTOR = "clockworks~tiktok-scraper";
const PER_QUERY = 15;            // videos looked at per search word (lighter search: about $2.50 a refresh, Dec 2026)
const TOP_N = 10;                // winners kept per niche
const MIN_VIEWS = 20000;         // ignore small videos
const MAX_DAYS = 21;             // only fresh videos
const MAX_USD_SCAN = 0.5;        // spending cap per niche search (Apify's minimum). Real cost comes from PER_QUERY: about 15-25 cents a niche
const MAX_USD_DOWNLOAD = 0.5;    // spending cap for the one winners' download
const PER_TICK = 2;              // breakdowns written per tick (keeps each call well under the time limit)
const MAX_VIDEO_BYTES = 18_000_000; // Gemini takes the video inline; bigger ones are skipped
const GEMINI_MODELS = ["gemini-flash-latest", "gemini-3.5-flash", "gemini-3.1-flash-lite"]; // gemini-2.5-flash was retired for new users (Dec 2026)

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info, x-cron-key", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const num = (v: unknown) => (v == null || v === "" || isNaN(Number(v)) ? null : Number(v));

async function allowed(req: Request): Promise<string | null> {
  const given = req.headers.get("x-cron-key");
  if (given) {
    const { data: k } = await db.from("hot_private").select("cron_key").eq("id", 1).maybeSingle();
    if (k && given === k.cron_key) return "schedule";
  }
  const auth = req.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const u = createClient(URL_, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data } = await u.rpc("is_admin");
  return data === true ? "admin" : null;
}

async function geminiKey(): Promise<string | null> {
  const { data } = await db.from("app_secrets").select("value").eq("name", "GEMINI_API_KEY").maybeSingle();
  return data?.value || Deno.env.get("GEMINI_API_KEY") || null;
}

async function apifyStart(token: string, input: unknown, maxUsd: number) {
  const r = await fetch(`https://api.apify.com/v2/acts/${ACTOR}/runs?maxTotalChargeUsd=${maxUsd}`, {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(input),
  });
  const j = await r.json().catch(() => ({}));
  return r.ok ? { id: String(j.data.id) } : { error: j?.error?.message || `Apify said ${r.status}` };
}
async function apifyRun(token: string, runId: string) {
  const r = await fetch(`https://api.apify.com/v2/actor-runs/${runId}`, { headers: { Authorization: `Bearer ${token}` } });
  return (await r.json().catch(() => ({}))).data || null;
}
async function apifyItems(token: string, datasetId: string): Promise<Record<string, any>[]> {
  const r = await fetch(`https://api.apify.com/v2/datasets/${datasetId}/items?clean=true&limit=2000`, { headers: { Authorization: `Bearer ${token}` } });
  const j = await r.json().catch(() => []);
  return Array.isArray(j) ? j : [];
}
const costOf = (run: any) => (run?.usageTotalUsd != null ? `$${Number(run.usageTotalUsd).toFixed(2)}` : "");
const idOf = (it: Record<string, any>) => String(it.id || String(it.webVideoUrl || "").match(/video\/(\d+)/)?.[1] || "");

// Score = views compared with the creator's followers. A 2,000-follower account with 300K views is a format worth copying.
function pickWinners(items: Record<string, any>[]) {
  const cutoff = Date.now() - MAX_DAYS * 864e5;
  const seen = new Set<string>(), authors = new Set<string>();
  const ok = items.filter((it) => {
    const id = idOf(it), views = num(it.playCount) || 0, dur = num(it.videoMeta?.duration) || 0;
    const t = it.createTimeISO ? Date.parse(it.createTimeISO) : (num(it.createTime) || 0) * 1000;
    if (!id || seen.has(id) || it.isAd || it.isSponsored || views < MIN_VIEWS || (dur && dur > 180) || (t && t < cutoff)) return false;
    seen.add(id); return true;
  }).map((it) => {
    const fans = num(it.authorMeta?.fans) || 0;
    return { it, outlier: (num(it.playCount) || 0) / Math.max(fans, 500) };
  }).sort((a, b) => b.outlier - a.outlier || (num(b.it.playCount) || 0) - (num(a.it.playCount) || 0));
  const top: typeof ok = [];
  for (const x of ok) { // one video per creator, so the list has variety
    const who = String(x.it.authorMeta?.name || x.it.authorMeta?.id || "");
    if (who && authors.has(who)) continue;
    authors.add(who); top.push(x);
    if (top.length >= TOP_N) break;
  }
  return top;
}

async function copyCover(niche: string, id: string, src: string | undefined): Promise<string | null> {
  if (!src) return null;
  try {
    const r = await fetch(src);
    if (!r.ok) return null;
    const buf = new Uint8Array(await r.arrayBuffer());
    if (buf.length > 2_000_000) return null;
    const path = `${niche}/${id}.jpg`;
    const up = await db.storage.from("viral-covers").upload(path, buf, { upsert: true, contentType: r.headers.get("content-type") || "image/jpeg" });
    return up.error ? null : path;
  } catch { return null; }
}

async function saveScan(token: string, row: any, run: any) {
  const items = run.defaultDatasetId ? await apifyItems(token, run.defaultDatasetId) : [];
  const top = pickWinners(items);
  if (top.length) {
    const { data: old } = await db.from("viral_videos").select("id,cover_path").eq("niche", row.niche);
    const rows = [];
    for (let i = 0; i < top.length; i++) {
      const it = top[i].it, id = idOf(it);
      rows.push({
        niche: row.niche, rank: i + 1, tiktok_id: id, url: it.webVideoUrl || null,
        caption: String(it.text || "").slice(0, 600), author: it.authorMeta?.name || it.authorMeta?.nickName || null,
        author_fans: num(it.authorMeta?.fans), views: num(it.playCount), likes: num(it.diggCount), comments: num(it.commentCount),
        shares: num(it.shareCount), saves: num(it.collectCount), outlier: Math.round(top[i].outlier * 10) / 10,
        duration: num(it.videoMeta?.duration), posted_at: it.createTimeISO || null,
        music: it.musicMeta?.musicName ? `${it.musicMeta.musicName}${it.musicMeta.musicAuthor ? " · " + it.musicMeta.musicAuthor : ""}`.slice(0, 200) : null,
        cover_path: await copyCover(row.niche, id, it.videoMeta?.coverUrl || it.videoMeta?.originalCoverUrl || it.covers?.[0]),
        status: "picked", breakdown: null, refreshed_at: new Date().toISOString(),
      });
    }
    // Replace last week's list for this niche only once the new one is ready.
    if (old?.length) {
      await db.from("viral_videos").delete().in("id", old.map((o) => o.id));
      const keep = new Set(rows.map((r) => r.cover_path));
      const gone = old.map((o) => o.cover_path).filter((p) => p && !keep.has(p));
      if (gone.length) await db.storage.from("viral-covers").remove(gone);
    }
    await db.from("viral_videos").insert(rows);
  }
  await db.from("viral_runs").update({ finished_at: new Date().toISOString(), status: run.status, rows: top.length, cost: costOf(run), error: run.status === "SUCCEEDED" ? null : run.status }).eq("id", row.id);
  return top.length;
}

async function saveDownload(token: string, row: any, run: any) {
  const items = run.defaultDatasetId ? await apifyItems(token, run.defaultDatasetId) : [];
  const { data: vids } = await db.from("viral_videos").select("id,tiktok_id").eq("status", "picked");
  const byId = new Map((vids || []).map((v) => [v.tiktok_id, v.id]));
  let found = 0;
  for (const it of items) {
    const vid = byId.get(idOf(it));
    const media = (Array.isArray(it.mediaUrls) && it.mediaUrls[0]) || it.videoMeta?.downloadAddr;
    if (!vid || !media) continue;
    await db.from("viral_media").upsert({ video_id: vid, media_url: media, attempts: 0, error: null });
    await db.from("viral_videos").update({ status: "ready" }).eq("id", vid);
    found++;
  }
  // Anything Apify couldn't download stays unexplained rather than blocking the rest.
  const missed = (vids || []).filter((v) => !items.some((it) => idOf(it) === v.tiktok_id)).map((v) => v.id);
  if (missed.length && run.status !== "RUNNING") await db.from("viral_videos").update({ status: "failed" }).in("id", missed).eq("status", "picked");
  await db.from("viral_runs").update({ finished_at: new Date().toISOString(), status: run.status, rows: found, cost: costOf(run), error: run.status === "SUCCEEDED" ? null : run.status }).eq("id", row.id);
  return found;
}

const BREAKDOWN_PROMPT = `You are helping beginner creators (many are 45 to 60 and new to AI) learn why this short TikTok video went viral, so they can make their OWN version with their own AI character. Watch and listen to the whole video.
Write at a 5th-grade reading level. Short sentences. No jargon. Never tell them to copy the exact words, people, music or footage: teach the FORMAT.
The video's caption was: "{caption}". Niche: {niche}. It got {views} views; the creator has {fans} followers.
Return JSON only, with these keys:
- "format": a 2 to 5 word name for the format (like "POV storytime", "Before and after reveal", "Plot twist mini drama").
- "hook": what happens and what is said or shown in the first 3 seconds, and why it makes people stop scrolling (2 sentences max).
- "beats": the video scene by scene, 3 to 7 items, each {"time": "0-3s", "what": "one short sentence"}.
- "why": 3 short reasons it worked.
- "copy": 3 things to copy in your own version.
- "skip": 2 things NOT to copy (anything that belongs to this creator, or things that would hurt a beginner).
- "idea": one sentence: how a Dream Cast Studio member could make their own version starring their AI character.
- "story_idea": 2 or 3 sentences a member can drop into a mini series planner: a NEW original premise in the same format (new characters, new setting, same kind of hook and twist). Under 500 characters.
- "shots": one picture description for EACH item in "beats", same order, so a member can remake that exact moment with their AI character. Describe what is really in that moment of the video: the place, what she is doing with her hands, the props (plain, no brand names or logos), her expression, the light, and how close and from what angle the camera is. Say "the character" instead of a name. No real people, no text on screen. Each under 350 characters.
- "first_shot": the same as the first item of "shots" (the real opening moment of this video, not a new idea).
- "people": how many main people are on camera in the video (1, 2, 3 or more). Count only people who matter, not passers-by.
- "beat_people": one number for EACH item in "beats", same order: how many main people are on camera in that moment.
- "on_screen_text": true or false: does the video rely on words written on screen?
- "talking": true or false: does someone talk to the camera?`;

const SCHEMA = {
  type: "OBJECT",
  properties: {
    format: { type: "STRING" }, hook: { type: "STRING" },
    beats: { type: "ARRAY", items: { type: "OBJECT", properties: { time: { type: "STRING" }, what: { type: "STRING" } }, required: ["time", "what"] } },
    why: { type: "ARRAY", items: { type: "STRING" } }, copy: { type: "ARRAY", items: { type: "STRING" } }, skip: { type: "ARRAY", items: { type: "STRING" } },
    idea: { type: "STRING" }, story_idea: { type: "STRING" }, first_shot: { type: "STRING" }, shots: { type: "ARRAY", items: { type: "STRING" } }, people: { type: "INTEGER" }, beat_people: { type: "ARRAY", items: { type: "INTEGER" } }, on_screen_text: { type: "BOOLEAN" }, talking: { type: "BOOLEAN" },
  },
  required: ["format", "hook", "beats", "why", "copy", "skip", "idea", "story_idea", "first_shot", "shots"],
};

async function explainOne(token: string, key: string, v: any, m: any, nicheLabel: string): Promise<string | null> {
  const fr = await fetch(m.media_url, { headers: m.media_url.includes("api.apify.com") ? { Authorization: `Bearer ${token}` } : {} });
  if (!fr.ok) return `Couldn't fetch the video (${fr.status}).`;
  const len = Number(fr.headers.get("content-length") || 0);
  if (len > MAX_VIDEO_BYTES) return "Video too big to send to Gemini.";
  const buf = new Uint8Array(await fr.arrayBuffer());
  if (buf.length > MAX_VIDEO_BYTES) return "Video too big to send to Gemini.";
  const prompt = BREAKDOWN_PROMPT.replace("{caption}", String(v.caption || "").slice(0, 300)).replace("{niche}", nicheLabel)
    .replace("{views}", String(v.views ?? "many")).replace("{fans}", String(v.author_fans ?? "few"));
  const body = JSON.stringify({
    contents: [{ role: "user", parts: [{ inline_data: { mime_type: "video/mp4", data: encodeBase64(buf) } }, { text: prompt }] }],
    generationConfig: { responseMimeType: "application/json", responseSchema: SCHEMA, temperature: 0.4 },
  });
  let last = "";
  for (const model of GEMINI_MODELS) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body,
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { last = `${model}: ${j?.error?.message || r.status}`; continue; } // busy, retired or over quota: try the next model
    const txt = j?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || "").join("") || "";
    try {
      const breakdown = JSON.parse(txt);
      await db.from("viral_videos").update({ breakdown, status: "done" }).eq("id", v.id);
      return null;
    } catch { last = `${model}: answer wasn't readable`; }
  }
  return last.slice(0, 300) || "Gemini didn't answer.";
}

async function tick(token: string) {
  const report: Record<string, unknown> = {};
  // 1 + 3. Save any finished Apify runs.
  const { data: open } = await db.from("viral_runs").select("*").is("finished_at", null).order("id");
  let waiting = 0;
  for (const row of open || []) {
    const run = await apifyRun(token, row.run_id);
    if (!run) continue;
    if (["READY", "RUNNING"].includes(run.status)) { waiting++; continue; }
    if (row.kind === "scan") report[row.niche] = await saveScan(token, row, run);
    else report.downloaded = await saveDownload(token, row, run);
  }
  // 2. All searches saved and winners waiting with no download run yet → download just the winners.
  if (!waiting) {
    const { data: picked } = await db.from("viral_videos").select("url").eq("status", "picked").not("url", "is", null);
    const { count: dlOpen } = await db.from("viral_runs").select("id", { count: "exact", head: true }).eq("kind", "download").is("finished_at", null);
    if (picked?.length && !dlOpen) {
      const s = await apifyStart(token, { postURLs: picked.map((p) => p.url), resultsPerPage: 1, shouldDownloadVideos: true }, MAX_USD_DOWNLOAD);
      if ("id" in s) { await db.from("viral_runs").insert({ run_id: s.id, kind: "download", triggered_by: "tick" }); report.download_started = picked.length; }
      else report.download_error = s.error;
    }
  }
  // 4. Breakdowns, a few at a time.
  const key = await geminiKey();
  const { data: ready } = await db.from("viral_videos").select("*").eq("status", "ready").order("rank").limit(PER_TICK);
  if (ready?.length && !key) report.breakdowns = "Waiting for the Gemini key.";
  else if (ready?.length) {
    const { data: niches } = await db.from("viral_niches").select("slug,label");
    const label = new Map((niches || []).map((n) => [n.slug, n.label]));
    let done = 0;
    for (const v of ready) {
      const { data: m } = await db.from("viral_media").select("*").eq("video_id", v.id).maybeSingle();
      if (!m?.media_url) { await db.from("viral_videos").update({ status: "failed" }).eq("id", v.id); continue; }
      const err = await explainOne(token, key!, v, m, String(label.get(v.niche) || v.niche));
      if (!err) { done++; continue; }
      const tries = (m.attempts || 0) + 1;
      await db.from("viral_media").update({ attempts: tries, error: err }).eq("video_id", v.id);
      if (tries >= 3) await db.from("viral_videos").update({ status: "failed" }).eq("id", v.id);
      report.last_error = err;
      if (/quota|429|exhausted/i.test(err)) break; // Gemini's free allowance is used up for now; try again next tick
    }
    report.breakdowns = done;
  }
  const { count: left } = await db.from("viral_videos").select("id", { count: "exact", head: true }).in("status", ["picked", "ready"]);
  report.still_working = (left || 0) + waiting;
  return report;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const who = await allowed(req);
  if (!who) return out({ error: "Only Monica can refresh Viral Drops." }, 403);
  const { action = "tick", key } = await req.json().catch(() => ({}));
  const token = Deno.env.get("APIFY_TOKEN");

  if (action === "set_key") {
    if (who !== "admin") return out({ error: "Only Monica can do this." }, 403);
    // Pasted keys often carry spaces, line breaks or quotes from the copy; strip them.
    const raw = String(key || "").replace(/[\u200B-\u200D\uFEFF]/g, "");
    const k = raw.match(/AIza[0-9A-Za-z_\-]{30,}/)?.[0] ?? raw.replace(/[\s"'`]/g, "");
    if (!/^[A-Za-z0-9_.\-]{20,200}$/.test(k)) return out({ error: "That doesn't look like a Gemini key. Copy it again from Google AI Studio; it starts with AIza." }, 400);
    const { error } = await db.from("app_secrets").upsert({ name: "GEMINI_API_KEY", value: k, updated_at: new Date().toISOString() });
    return error ? out({ error: "Couldn't save the key." }, 500) : out({ saved: true });
  }
  if (action === "status") {
    const { data: log } = await db.from("viral_runs").select("*").order("id", { ascending: false }).limit(12);
    const counts: Record<string, number> = {};
    for (const s of ["picked", "ready", "done", "failed"]) {
      const { count } = await db.from("viral_videos").select("id", { count: "exact", head: true }).eq("status", s);
      counts[s] = count || 0;
    }
    return out({ log: log || [], counts, hasApify: !!token, hasGemini: !!(await geminiKey()) });
  }
  if (!token) return out({ error: "The Apify key isn't added yet." }, 400);

  if (action === "start") {
    const { count: busy } = await db.from("viral_runs").select("id", { count: "exact", head: true }).is("finished_at", null);
    if (busy) return out({ error: "An update is already running. Give it a few minutes." }, 409);
    const { data: niches } = await db.from("viral_niches").select("*").eq("active", true).order("sort");
    const started: string[] = [], failed: string[] = [];
    for (const n of niches || []) {
      const s = await apifyStart(token, {
        searchQueries: n.queries, searchSection: "/video", resultsPerPage: PER_QUERY,
        videoSearchSorting: "MOST_LIKED", videoSearchDateFilter: "PAST_WEEK", proxyCountryCode: "US",
      }, MAX_USD_SCAN);
      if ("id" in s) { await db.from("viral_runs").insert({ run_id: s.id, niche: n.slug, kind: "scan", triggered_by: who }); started.push(n.slug); }
      else { await db.from("viral_runs").insert({ run_id: "none", niche: n.slug, kind: "scan", triggered_by: who, error: s.error, finished_at: new Date().toISOString() }); failed.push(n.slug); }
    }
    return out({ started, failed }, started.length ? 200 : 502);
  }
  if (action === "tick") return out(await tick(token));
  return out({ error: "Unknown action" }, 400);
});
