// Microdrama, story first. TEST SITE ONLY. Writes words: three directions, the story (two reads), and the shot plan once the story is approved.
// Never makes a picture or a clip. The regular Story Room writer is separate and unchanged.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { askKie } from "../_shared/kie_ai.ts";
import { balance, hold, price, release, settings as walletSettings } from "../_shared/wallet.ts";
import { isKid, kidUnsafe } from "../_shared/kids.ts";
import { activeMeta, draftRow, nextApproved, snapshot, same } from "../_shared/showrunner.mjs";
import { buildPlan, buildScenes, CALL, CAP, changeLine, CHANGES, chatShots, chatStory, directionsBrief, DIRECTIONS_TOOL, directShots, ENDINGS, readDirections, readStory, readText, remember, settings, validatePlan, writeStory } from "../_shared/microstory.mjs";

// deno-lint-ignore-file no-explicit-any
const URL_ = Deno.env.get("SUPABASE_URL") || "", TEST = URL_ === "https://bmxlqgnutzwjaphqxrak.supabase.co";
const db: any = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLS = "id,status,title,choices,idea,cast_list,story,episodes,film_tool,picture_engine,logline,updated_at";
const LONG = 138000, STUCK = 200000; // one request may run this long; after STUCK a draft that never answered can be picked up again
const no = (error: string, more = {}) => ({ error, ...more });

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "";
  const cors = { "Access-Control-Allow-Origin": /^https:\/\/([a-z0-9-]+\.)?aihorizonsglobal\.pages\.dev$/.test(origin) ? origin : "https://aihorizonsglobal.pages.dev", "Access-Control-Allow-Headers": "authorization,apikey,content-type,x-client-info", "Access-Control-Allow-Methods": "POST,OPTIONS", "Vary": "Origin" };
  const out = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json" } });
  if (!TEST) return out(no("Microdrama is only on the test Studio."), 403);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return out(no("POST only"), 405);
  const auth = req.headers.get("authorization") || "", { data: { user } } = await db.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
  if (!user) return out(no("Please sign in again."), 401);
  const member = await createClient(URL_, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } }).rpc("is_member");
  if (member.data !== true) return out(no("Members only."), 403);
  const a: any = await req.json().catch(() => ({})), uid = user.id, t0 = Date.now(), left = () => LONG - (Date.now() - t0);
  const host = (Deno.env.get("HOST_KIE_KEY") || "").trim(), wallet: any = await walletSettings(db);

  const getCast = async (ids: unknown): Promise<any[]> => {
    if (!Array.isArray(ids) || ids.length < 2 || ids.length > 4 || new Set(ids).size !== ids.length || ids.some((x) => typeof x !== "string" || !UUID.test(x))) throw Error("Choose two to four saved characters.");
    const r = await db.from("characters").select("id,name,lock,bio,voice,status,face_path,sheet_path").eq("user_id", uid).in("id", ids);
    if (r.error || r.data?.length !== ids.length) throw Error("One of these characters isn't available.");
    const cast = ids.map((id) => r.data.find((x: any) => x.id === id));
    for (const c of cast) {
      if (c.status !== "kept" || isKid(c.lock)) throw Error(c.name + " is not a finished adult character. Choose someone else.");
      if (!c.face_path?.startsWith(uid + "/") || !c.sheet_path?.startsWith(uid + "/")) throw Error(c.name + " needs a saved face close-up and character sheet. Finish them in My cast, or choose someone else.");
    }
    return cast;
  };
  const load = async (id: string) => { const r = await db.from("story_series").select(COLS).eq("id", id).eq("user_id", uid).maybeSingle(); if (r.error) throw Error("Couldn't open this draft. Nothing started."); return r.data; };
  // The next part starts from what the last part left behind. It is read from her own saved story, never from the page.
  const before = async (prev: unknown) => { if (!prev) return null; if (!UUID.test(String(prev))) throw Error("Choose the story this continues."); const r = await load(String(prev)), m = r?.choices?.microdrama; if (!m?.story) throw Error("That story can't be continued yet. Start a new one."); return { memory: remember(m.story, m.plan, m.settings?.part || 1), part: (m.settings?.part || 1) + 1 }; };
  const checked = async () => { const cast = await getCast(a.castIds), prev = await before(a.prev), p = settings({ ...a, part: prev?.part || 1 }, cast); if (kidUnsafe(p.idea)) throw Error("Please choose a safe, made-up story for adults."); return { cast, p, memory: prev?.memory || null }; };
  const said = (e: unknown) => String((e as Error)?.message || "Something went wrong.");

  if (a.action === "quote") { if (a.castIds !== undefined) try { await checked(); } catch (e) { return out(no(said(e) + " Nothing was charged."), 400); } return out({ ok: true, available: !!wallet?.enabled && host.length >= 16, maximum: CAP, step: CALL, balance: await balance(db, uid) }); }
  if (a.action === "chat_story") { try { const { cast, p, memory } = await checked(); return out({ ok: true, prompt: chatStory(p, cast, memory) }); } catch (e) { return out(no(said(e)), 400); } }

  const id = String(a.id || ""); if (!UUID.test(id)) return out(no("Choose a draft first."), 400);
  let row: any; try { row = await load(id); } catch (e) { return out(no(said(e)), 503); }
  let m: any = row?.choices?.microdrama || null; if (row && !m) return out(no("This is not a Microdrama."), 409);
  const put = async (micro: any, extra: any = {}, seen = row.updated_at) => { // seen: only the newest copy may be changed, so two taps can never both run
    const u = await db.from("story_series").update({ ...extra, choices: { ...row.choices, microdrama: micro }, updated_at: new Date().toISOString() }).eq("id", id).eq("user_id", uid).eq("updated_at", seen).select(COLS).maybeSingle();
    if (u.error || !u.data) return null; row = u.data; m = micro; return row; };
  const stuck = () => m?.state === "writing" && Date.now() - Date.parse(row.updated_at) > STUCK;
  if (a.action === "status") {
    if (row && stuck()) { if (m.call) await release(db, m.call, "The writer never answered"); await put({ ...m, state: m.back || "failed", call: null, message: "The writer didn't answer, so your credits went back. Everything you had is still here." }); }
    return out({ ok: true, project: row || null });
  }
  const fresh = (p: any, state: string, more = {}) => ({ v: 2, state, castIds: a.castIds, settings: p, approved: false, budget: { max: 0, used: 0 }, ...more });
  const shelf = (p: any, cast: any[], micro: any, story?: any) => ({ id, user_id: uid, status: story ? "written" : "brief", title: story?.title || "Microdrama draft", ...(story ? { logline: story.premise, story: story.told, episodes: [{ n: 1, title: story.title, hook: story.premise, cliffhanger: story.next || "" }] } : {}),
    choices: { genre: ["Drama"], look: "Realistic", len: "Under 1 minute", eps: "1", microdrama: micro }, idea: p.idea.slice(0, 600), film_tool: "Film here", picture_engine: "gpt", cast_list: cast.map((c) => ({ name: c.name, look: c.lock, about: "Saved character", role: "Cast", character_id: c.id })) });
  const shown = (s: any) => ({ status: "written", title: s.title, logline: s.premise, story: s.told, episodes: [{ n: 1, title: s.title, hook: s.premise, cliffhanger: s.next || "" }] });

  // Chat handoff is a text-only draft, protected by the authenticated member and the test environment.
  if (a.action === "showrunner_start") {
    if (row) return activeMeta(row) ? out({ok:true,project:row,charged:0}) : out(no("This story ID is already in use."),409);
    let c; try { c=await checked(); } catch(e) { return out(no(said(e)),400); }
    const count=Number(a.count);
    if(!Number.isInteger(count)||count<1||count>8||a.prev) return out(no("Choose one to eight episodes for a new story."),400);
    const inserted=await db.from("story_series").insert(draftRow(id,uid,c.p,c.cast,count)).select(COLS).single();
    if(inserted.error){const same=await load(id).catch(()=>null);return activeMeta(same)?out({ok:true,project:same,charged:0}):out(no("Couldn't save your choices. Nothing was charged."),409);}
    return out({ok:true,project:inserted.data,charged:0});
  }
  if (a.action === "showrunner_next") {
    try { const cast=await getCast(m?.castIds); return out({ok:true,project:await nextApproved(db,uid,row,cast),charged:0}); }
    catch(e){return out(no(said(e)),409);}
  }
  // The exact approved script cannot be changed by the old writer or by manual import.
  if (activeMeta(row) && ["import_story","directions","story","line","undo","change","check"].includes(a.action))
    return out(no("This is a Showrunner story. Make revisions in Chat before approving a new draft."),409);

  // ---- her own finished story, pasted in or as a file: no credits, and never rewritten ----
  if (a.action === "import_story") {
    if (row && !["failed", "directions", "story"].includes(m.state)) return out(no("This draft already has its story."), 409);
    let c; try { c = await checked(); } catch (e) { return out(no(said(e)), 400); }
    let r: any, p: any = c.p;
    if (typeof a.text === "string") {
      if (!a.text.trim() || a.text.length > 20000) return out(no("Paste your whole story first."), 400); if (kidUnsafe(a.text)) return out(no("Please choose a safe, made-up story for adults."), 400);
      const g: any = readText(a.text, c.p, c.cast, a.people && typeof a.people === "object" && !Array.isArray(a.people) ? a.people : {}); if (g.missing) return out({ missing: g.missing }); if (g.error) return out(no(g.error), 400);
      p = g.p; r = { story: g.story, soft: [], hard: [] };
    } else {
    if (!a.file || JSON.stringify(a.file).length > 150000) return out(no("Choose the small story file ChatGPT made."), 400);
    r = readStory(a.file, c.p, c.cast); if (r.hard.length || !r.story) return out(no("This story file isn't ready yet. Ask ChatGPT to fix this: " + r.hard.slice(0, 3).join(" ")), 400);
    }
    const micro = { ...(m || {}), ...fresh(p, "story", { story: r.story, notes: r.soft, message: p.seconds !== c.p.seconds ? `Your story fits ${p.seconds} seconds best, so we set it to that. Every word is kept.` : null, wrong: [], memory: c.memory, prev: a.prev || null, source: "chatgpt", budget: m?.budget || { max: 0, used: 0 } }) };
    if (row) { const u = await put(micro, shown(r.story)); return u ? out({ ok: true, project: u, charged: 0 }) : out(no("This draft just changed. Open it again."), 409); }
    const s = await db.from("story_series").insert(shelf(p, c.cast, micro, r.story)).select(COLS).single(); return s.error ? out(no("Couldn't save the story file. Nothing was charged."), 409) : out({ ok: true, project: s.data, charged: 0 });
  }

  // ---- first tap: keep her choices, then five ideas ----
  const first = a.action === "directions" && !row;
  if (first) {
    let c; try { c = await checked(); } catch (e) { return out(no(said(e)), 400); }
    if (a.approved !== true || a.maximum !== CAP || a.pay !== "credits") return out(no("Review and approve the writing cost first."), 400);
    if (!wallet?.enabled || host.length < 16) return out(no("Writing with Studio credits isn't open. Nothing started."));
    if (await balance(db, uid) < CAP) return out(no("Not enough credits to start. Nothing was spent."));
    const micro = fresh(c.p, "failed", { memory: c.memory, prev: a.prev || null, budget: { max: CAP, used: 0 } });
    const s = await db.from("story_series").insert(shelf(c.p, c.cast, micro)).select(COLS).single();
    if (s.error) { const same = await load(id).catch(() => null); return same?.choices?.microdrama ? out({ ok: true, project: same }) : out(no("Couldn't save your choices. Nothing started."), 409); }
    row = s.data; m = micro;
  }
  if (!row) return out(no("Start from your idea first."), 404);
  if (m.state === "writing") return out({ ok: true, project: row, busy: true });
  let cast: any[]; try { cast = await getCast(m.castIds); } catch (e) { return out(no(said(e))); }
  const p: any = settings(m.settings, cast), memory = m.memory || null;
  if(activeMeta(row)) {
    if(!m.storyLocked || m.showrunner.version!==1) return out(no("Finish and approve your story in Chat first."),409);
    if(!same(snapshot(cast),m.showrunner.cast)) return out(no("Your saved cast or references changed. Restore them before planning this approved story."),409);
  }


  // ---- free: change one line, go back one version, save the clip cards ----
  if (a.action === "line" || a.action === "undo") {
    if (m.state !== "story") return out(no("Open the story first."), 409);
    if (a.action === "undo") { if (!m.last) return out(no("There is no earlier version.")); const u = await put({ ...m, story: m.last, last: m.story, notes: [] }, shown(m.last)); return u ? out({ ok: true, project: u }) : out(no("This draft just changed. Open it again."), 409); }
    const r: any = changeLine(m.story, Number(a.n), String(a.line ?? ""), p); if (r.error) return out(no(r.error)); if (kidUnsafe(a.line)) return out(no("Please choose different words."));
    const u = await put({ ...m, story: r.story, last: m.story, wrong: [] }); return u ? out({ ok: true, project: u }) : out(no("This draft just changed. Open it again."), 409);
  }
  const cards = async (plan: any): Promise<string> => {
    const scenes = buildScenes(plan, p, cast), had = await db.from("story_scenes").select("n,picture_path,clip_path,place,who,line,action,picture_prompt,film_prompt").eq("series_id", id).eq("user_id", uid).eq("episode", 1);
    if (had.error) return "Couldn't check the saved clips. Nothing changed."; if (had.data?.length) {
      const matches=had.data.length===scenes.length&&(!m.storyLocked||scenes.every((s:any)=>{const old=had.data.find((c:any)=>c.n===s.n);return old&&["place","who","line","action","picture_prompt","film_prompt"].every(k=>old[k]===s[k]);}));
      return matches?"":"Your earlier clip cards were kept. Open your saved story instead.";
    }
    const s = await db.from("story_scenes").insert(scenes.map((x: any) => ({ ...x, series_id: id, user_id: uid }))); return s.error ? "Couldn't save the clip cards. Your story is kept." : "";
  };
  if (a.action === "approve") { // a plan written before Dec 30's story-first version
    if (m.state !== "ready" || !m.plan) return out(no("Write and read your story first.")); if (!validatePlan(m.plan, p, cast).ok) return out(no("This older plan can't be filmed. Use the same idea in a new story."));
    const bad = await cards(m.plan); if (bad) return out(no(bad)); const u = await put({ ...m, approved: true }); return u ? out({ ok: true, project: u }) : out(no("The clip cards are saved. Open your story again."));
  }
  if (a.action === "chat_shots" || a.action === "import_shots") {
    if (m.state !== "story") return out(no("Read and approve your story first."), 409);
    if (a.action === "chat_shots") return out({ ok: true, prompt: chatShots(m.story, p, cast, memory) });
    if (m.storyLocked) {
      const indices=(Array.isArray(a.file?.clips)?a.file.clips:[]).flatMap((c:any)=>(Array.isArray(c?.shots)?c.shots:[]).map((s:any)=>Number(s.moment)));
      if(indices.length!==m.story.beats.length || new Set(indices).size!==indices.length || indices.some((n:number)=>!Number.isInteger(n)||n<1||n>m.story.beats.length)) return out(no("The shot file must include every approved moment exactly once."),400);
    }
    const plan = a.file && JSON.stringify(a.file).length < 150000 ? buildPlan(a.file, m.story, p, cast) : null; if (!plan) return out(no("This isn't the shot file for this story. Copy the request again."), 400);
    if(m.storyLocked){
      const old=m;
      if(!await put({...m,state:"writing",step:"shots",back:"story",call:null})) return out(no("Another plan is being saved. Open your story again."),409);
      const bad=await cards(plan);
      if(bad){await put(old);return out(no(bad),409);}
      const u=await put({...old,state:"ready",plan,approved:true});
      return u?out({ok:true,project:u,charged:0}):out(no("Clip cards saved; reopen this same story to verify."),409);
    }
    const bad = await cards(plan); if (bad) return out(no(bad)); const u = await put({ ...m, state: "ready", plan, approved: true }); return u ? out({ ok: true, project: u, charged: 0 }) : out(no("The clip cards are saved. Open your story again."));
  }

  // ---- paid writing steps. One hold for each step, one step at a time, never more than she approved ----
  const step = String(a.action || ""), allowed: Record<string, string[]> = { directions: ["failed", "directions"], story: ["failed", "directions"], change: ["story"], check: ["story"], shots: ["story"] };
  if (!allowed[step]) return out(no("Unknown action."), 400); if (!allowed[step].includes(m.state)) return out({ ok: true, project: row });
  const dir = step === "story" && Array.isArray(m.directions) ? m.directions[Number(a.pick)] || null : m.direction || null;
  if (step === "change" && !(CHANGES as any)[a.kind]) return out(no("Choose what to change."), 400);
  if (step === "change" && a.kind === "words" && !String(a.said || "").trim()) return out(no("Tell us what to change."), 400);
  if (step === "check" && (m.reviewed !== false || m.checked)) return out({ ok: true, project: row });
  if (kidUnsafe(a.said)) return out(no("Please choose different words."));
  if (!wallet?.enabled || host.length < 16 || a.pay !== "credits") return out(no("Choose Studio credits to write here, or use ChatGPT."));
  let budget = { max: Number(m.budget?.max) || 0, used: Number(m.budget?.used) || 0 };
  if (budget.max - budget.used < (step === "check" ? 2 : 5)) { if (a.approved !== true || a.more !== CALL) return out({ ok: false, need_more: true, more: CALL, balance: await balance(db, uid) }); budget = { ...budget, max: budget.used + CALL }; }
  const most = Math.min(CALL, budget.max - budget.used), call = crypto.randomUUID(), back = m.state, was = m;
  const now = step === "change" && a.kind === "ending" && Object.prototype.hasOwnProperty.call(ENDINGS, a.ending) ? { ...p, ending: a.ending } : p;
  if (!await put({ ...m, state: "writing", step, back, call, budget, message: null })) { const same = await load(id).catch(() => null); return out({ ok: true, project: same, busy: true }); }
  const what = { directions: "Microdrama · five ideas", story: "Microdrama · story", change: "Microdrama · story change", check: "Microdrama · story check", shots: "Microdrama · shot plan" }[step]!;
  const held = await hold(db, uid, call, most, what);
  if (held < 0) { await put({ ...was, budget, state: back }); return out(no("Not enough credits for this step. Nothing was spent.")); }

  // Ask, and remember what it cost and why it failed. Never the story text.
  let kie = 0, why = ""; const asked: string[] = [];
  const ask = async (prompt: string, tool: any, effort: "low" | "medium", ms: number, each?: number) => { const s0 = Date.now(); const r: any = await askKie(host, { prompt, tool, effort, ms: Math.min(ms, left()), ...(each ? { each } : {}) }).catch(() => null); if (r?.ok) kie += Number(r.credits) || 0; else why = "provider: " + (r?.why || "no answer"); asked.push(`${tool.name} ${r?.ok ? r.model : why} ${Math.round((Date.now() - s0) / 1000)}s`); return r?.ok ? r.args : null; };
  const done: any = {}; let extra: any = {};
  if (step === "directions") { const d = readDirections(await ask(directionsBrief(p, cast, memory), DIRECTIONS_TOOL, "medium", 130000, 80000)); if (d) Object.assign(done, { state: "directions", directions: d }); else why ||= "the ideas were incomplete"; }
  if (step === "story" || step === "change" || step === "check") {
    const w = await writeStory({ ask, left, p: now, cast, dir, memory, change: step === "change" ? { old: m.story, kind: a.kind, said: a.said } : null, check: step === "check" ? m.story : null });
    if (w.got) { Object.assign(done, { state: "story", story: w.got.story, notes: w.got.soft, wrong: w.wrong, reviewed: w.reviewed, checked: step === "check", direction: dir, settings: now, ...(step === "change" ? { last: m.story } : {}) }); extra = shown(w.got.story); } else why ||= "story: " + (w.faults.slice(0, 3).join(" ") || "nothing usable");
  }
  if (step === "shots") {
    const d = await directShots({ ask, left, story: m.story, p, cast, memory }), plan = d?.plan; if (plan) { const bad = await cards(plan); if (bad) why = bad; else Object.assign(done, { state: "ready", plan, approved: true }); } else why ||= "shots: the plan didn't fit the story"; }

  const log = [...(Array.isArray(m.log) ? m.log : []), { step, at: new Date().toISOString(), ok: !!done.state, kie, asked, ...(done.state ? { soft: (done.notes || []).length } : { why: why.slice(0, 300) }) }].slice(-20);
  if (!done.state) {
    console.warn("microdrama", step, "failed:", why.slice(0, 300)); await release(db, call, "The writer didn't finish this step");
    const u = await put({ ...was, budget, state: back, log, message: "The writer didn't finish that step. Your credits went back, and everything you had is still here." }); return out(no("The writer didn't finish that step. Your credits went back. You can try again.", { project: u }));
  }
  const charged = kie > 0 ? Math.min(most, price(wallet, "picture", kie)) : most;
  const u = await put({ ...was, ...done, call: null, message: null, log, budget: { ...budget, used: budget.used + charged } }, extra);
  if (!u) { await release(db, call, "Couldn't save the story"); return out(no("Couldn't save that step. Your credits went back. Try again.")); }
  const paid = await db.rpc("credits_settle", { p_job: call, p_charge: charged, p_kie: kie || null });
  return out({ ok: true, project: u, charged, ...(paid.error ? { note: "Saved. The credit record needs a check." } : {}) });
});
