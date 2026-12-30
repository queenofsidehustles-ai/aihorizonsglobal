// Dream Cast credits: Monica's Money page and the daily report (see _database/dream_credits.sql, _shared/wallet.ts).
// Actions (POST JSON):
//   money    (host login)  → today, yesterday, this month and all-time numbers, every member's credits, and the live kie.ai balance
//   adjust   (host login)  {email, credits, note} → add (or take back, with a minus) credits by hand. Logged.
//   settings (host login)  {picture_markup?, video_markup?, welcome_credits?, welcome_on?, enabled?, low_alert_cents?} → change them
//   daily    (x-cron-key)  → yesterday's report: texts Monica the short version and saves the full one in credit_reports
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { settings as creditSettings, price, watchPool } from "../_shared/wallet.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const db = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const ORIGINS = ["https://aihorizonsglobal.com", "https://www.aihorizonsglobal.com", "https://mydreamcaststudio.com", "https://www.mydreamcaststudio.com"];
const TEST_OK = (o: string) => !URL_.includes("npomhoaxigydsxgqziwd") && /^https:\/\/([a-z0-9-]+\.)?aihorizonsglobal\.pages\.dev$/.test(o);
const TZ = "America/New_York";

const usd = (c: number) => (c < 0 ? "-" : "") + "$" + (Math.abs(c) / 100).toFixed(2);

// Midnight in New York, n days from today (n = 0 today, -1 yesterday).
function nyParts(d: Date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: TZ, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(d).map((x) => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, min: +p.minute };
}
const nyOffset = (d: Date) => { const p = nyParts(d); return Math.round((Date.UTC(p.y, p.m - 1, p.d, p.h, p.min) - d.getTime()) / 60000); };
function nyMidnight(n: number, dayOverride?: number): Date {
  const now = new Date(), p = nyParts(now);
  const guess = new Date(Date.UTC(p.y, p.m - 1, dayOverride ?? p.d + n));
  return new Date(guess.getTime() - nyOffset(guess) * 60000);
}
const nyMonthStart = () => nyMidnight(0, 1);

async function hostKieCents(): Promise<number | null> {
  const key = (Deno.env.get("HOST_KIE_KEY") ?? "").trim();
  if (key.length < 16) return null;
  try {
    const r = await fetch("https://api.kie.ai/api/v1/chat/credit", { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(20000) });
    const j = await r.json(); return j?.code === 200 ? Math.floor(Number(j.data) * 0.5) : null;
  } catch { return null; }
}

// deno-lint-ignore no-explicit-any
const period = async (from: Date, to: Date): Promise<any> => {
  const { data, error } = await db.rpc("credits_money", { p_from: from.toISOString(), p_to: to.toISOString() });
  if (error) throw new Error(error.message);
  return data;
};
// What Monica keeps from the sales in a period: what was paid, less Stripe's fee, less what was set aside for kie.ai.
// deno-lint-ignore no-explicit-any
const yours = (p: any) => Number(p.gross_cents) - Number(p.fee_cents) - Number(p.set_aside_cents);

Deno.serve(async (req) => {
  const o = req.headers.get("origin") || "";
  const CORS = { "Access-Control-Allow-Origin": ORIGINS.includes(o) || TEST_OK(o) ? o : ORIGINS[0], "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-key", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
  const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return out({ error: "POST only" }, 405);
  const a = await req.json().catch(() => ({})) as Record<string, unknown>;

  // ---- daily: the 7 a.m. report (pg_cron) ----
  const cron = req.headers.get("x-cron-key") || "";
  if (cron) {
    const { data: k } = await db.from("hot_private").select("cron_key").eq("id", 1).maybeSingle();
    if (!k || cron !== k.cron_key || a.action !== "daily") return out({ error: "Not allowed." }, 403);
    const y = await period(nyMidnight(-1), nyMidnight(0)), m = await period(nyMonthStart(), new Date(Date.now() + 60000));
    const kie = await hostKieCents(), owed = Number(y.owed_kie_cents), cs = await creditSettings(db);
    if (kie != null) await watchPool(db, cs, kie * 2);
    const covered = kie == null ? "kie.ai balance: couldn't check" : kie >= owed ? `kie.ai ${usd(kie)} covers members (${usd(owed)}) ✅` : `kie.ai ${usd(kie)} is SHORT of ${usd(owed)}. Add ${usd(Math.ceil((owed - kie) / 100) * 100 + 1000)} ⚠️`;
    const text = `Yesterday: ${y.packs_sold} pack${y.packs_sold == 1 ? "" : "s"}, ${usd(Number(y.gross_cents))} in. Kie set-aside ${usd(Number(y.set_aside_cents))}, yours ${usd(yours(y))}. Kie spent ${usd(Number(y.kie_spent_cents))}. Month: ${usd(Number(m.gross_cents))} in, yours ${usd(yours(m))}. ${covered}`;
    // Price watch: members always pay Kie's real cost x the markup, so a Kie price rise is passed on by itself.
    // Two things still need Monica: a job that cost more than was held (charged only what was held), and prices shown before a tap that are now too low.
    let watch = "";
    try {
      const { data: st } = await db.from("credit_ledger").select("what,note,kie_credits,credits").eq("kind", "settle").gte("created_at", new Date(Date.now() - 7 * 86400000).toISOString());
      const rows = (st || []) as { what: string; note: string; kie_credits: number | null; credits: number }[];
      // Settlement credits are the unused hold returned, not the amount paid.
      // Dramatina holds its fixed price, so consuming the hold alone is expected.
      const capped = rows.filter((r) => {
        const m = /Charged (\d+) of (\d+) held/.exec(r.note || "");
        if (!m || Number(m[1]) <= 0 || m[1] !== m[2] || Number(r.credits) !== 0 ||
            r.kie_credits == null || /^New character/.test(r.what || "")) return false;
        if (/^Dramatina video:/.test(r.what || "")) {
          return !cs || price(cs, "video", Number(r.kie_credits)) > Number(m[1]);
        }
        return true;
      });
      const veo = rows.filter((r) => /Veo/.test(r.what || "") && Number(r.kie_credits) > 0).map((r) => Number(r.kie_credits));
      const avg = veo.length ? veo.reduce((t, n) => t + n, 0) / veo.length : 0;
      if (capped.length) watch += ` ⚠️ Kie charged more than expected on ${capped.length} thing${capped.length == 1 ? "" : "s"} this week (${[...new Set(capped.map((r) => r.what))].slice(0, 3).join(", ")}). Kie may have raised prices: raise the markup on the Money page.`;
      if (veo.length >= 3 && avg > 30 * 1.25) watch += ` ⚠️ Veo clips now average ${Math.round(avg)} Kie credits (was 30). Members pay the real cost, but the price shown before tapping is low.`;
    } catch (e) { console.log("price watch", String(e)); }
    const day = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short", month: "short", day: "numeric" }).format(nyMidnight(-1));
    await db.from("credit_reports").upsert({ day: nyMidnight(-1).toISOString().slice(0, 10), text: text + watch, data: { yesterday: y, month: m, kie_cents: kie } }, { onConflict: "day" });
    await db.from("owner_texts").insert({ agent: "Molew Studio money " + day, body: text.slice(0, 300), urgent: false });
    if (watch) await db.from("owner_texts").insert({ agent: "Molew Studio price watch", body: watch.trim().slice(0, 300), urgent: true });
    return out({ ok: true, text });
  }

  // ---- everything else: Monica's own login ----
  const auth = req.headers.get("authorization") || "";
  const { data: { user } } = await db.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
  if (!user) return out({ error: "Please sign in again." }, 401);
  const asHost = createClient(URL_, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: host } = await asHost.rpc("is_admin");
  if (host !== true) return out({ error: "This page is for the studio owner." }, 403);

  if (a.action === "money") {
    try {
      const [today, yesterday, month, all, kie] = await Promise.all([
        period(nyMidnight(0), new Date(Date.now() + 60000)), period(nyMidnight(-1), nyMidnight(0)),
        period(nyMonthStart(), new Date(Date.now() + 60000)), period(new Date("2020-01-01"), new Date(Date.now() + 60000)), hostKieCents(),
      ]);
      const { data: reports } = await db.from("credit_reports").select("day,text").order("day", { ascending: false }).limit(14);
      const { data: recent } = await db.from("credit_ledger").select("created_at,kind,credits,what,gross_cents,note,user_id").neq("kind", "hold").order("created_at", { ascending: false }).limit(40);
      return out({ ok: true, today, yesterday, month, all, kie_cents: kie, reports: reports || [], recent: recent || [], test: !URL_.includes("npomhoaxigydsxgqziwd") });
    } catch (e) { return out({ error: "Couldn't add it up: " + String(e).slice(0, 160) }); }
  }

  if (a.action === "adjust") {
    const n = Math.trunc(Number(a.credits));
    if (!n || Math.abs(n) > 100000) return out({ error: "Type how many credits (use a minus to take some back)." }, 400);
    const { data, error } = await asHost.rpc("credits_adjust", { p_email: String(a.email || ""), p_credits: n, p_note: String(a.note || "").slice(0, 200) });
    return out(error ? { error: /no member/.test(error.message) ? "No member has that email." : error.message } : { ok: true, balance: data });
  }

  if (a.action === "settings") {
    const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
    const num = (k: string, lo: number, hi: number) => { if (a[k] === undefined) return true; const v = Number(a[k]); if (!Number.isFinite(v) || v < lo || v > hi) return false; row[k] = v; return true; };
    if (!num("picture_markup", 1, 5) || !num("video_markup", 1, 5) || !num("welcome_credits", 0, 5000) || !num("low_alert_cents", 0, 100000)) return out({ error: "That number is out of range." }, 400);
    for (const k of ["welcome_on", "enabled"]) if (typeof a[k] === "boolean") row[k] = a[k];
    const { error } = await asHost.from("credit_settings").update(row).eq("id", 1);
    return out(error ? { error: error.message } : { ok: true });
  }

  return out({ error: "Unknown action." }, 400);
});
