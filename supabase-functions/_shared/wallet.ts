// Dream Cast credits (see _database/dream_credits.sql). 1 credit = 1 cent of the member's money.
// A member who pays with credits never needs her own kie.ai key: her jobs run on the studio's key (HOST_KIE_KEY),
// credits are held when a job starts and settled from kie.ai's real cost when it finishes.
// kie.ai bills in its own credits, 0.5 cent each.

export type Kind = "picture" | "video";
export type Settings = { enabled: boolean; picture_markup: number; video_markup: number; low_alert_cents: number; packs: Pack[]; welcome_credits: number; welcome_on: boolean };
export type Pack = { id: string; name: string; price_cents: number; credits: number; tag?: string };

// What kie.ai usually charges (kie.ai credits), from the studio's own records, Dec 2026.
// Only used for the price shown before a tap and for how much to hold; the member is charged the real cost.
export const KIE_EST = {
  budget: 4,          // Nano Banana picture, about 2 cents
  gpt: 10,            // ChatGPT engine picture, about 5 cents (billed by size)
  pro: 18,            // Nano Banana Pro, about 9 cents
  perSecond: 8.2,     // Seedance 2 Mini clip, silent or with sound, per second
  veo: 30,            // Google Veo 3.1 clip, about 15 cents (sometimes up to 30)
  ready: 123,         // Tap & Go: 15 seconds with sound
};

// deno-lint-ignore no-explicit-any
type DB = any;

let cache: { at: number; s: Settings } | null = null;
export async function settings(db: DB): Promise<Settings | null> {
  if (cache && Date.now() - cache.at < 30000) return cache.s;
  const { data, error } = await db.from("credit_settings").select("enabled,picture_markup,video_markup,low_alert_cents,packs,welcome_credits,welcome_on").eq("id", 1).maybeSingle();
  if (error || !data) return null; // before dream_credits.sql: credits are simply off
  const s: Settings = { ...data, picture_markup: Number(data.picture_markup), video_markup: Number(data.video_markup), packs: Array.isArray(data.packs) ? data.packs : [] };
  cache = { at: Date.now(), s };
  return s;
}

// Member credits for a kie.ai cost.
export const price = (s: Settings, kind: Kind, kie: number) => Math.max(1, Math.ceil(kie * 0.5 * (kind === "video" ? s.video_markup : s.picture_markup) - 1e-9));
// How much to hold: room for kie.ai charging more than usual. She's never charged more than this.
export const holdFor = (s: Settings, kind: Kind, kie: number) => { const p = price(s, kind, kie); return kind === "video" ? Math.ceil(p * 1.5) : Math.max(p * 2, p + 4); };

// The estimated kie.ai cost of a picture engine or a clip.
export const picKie = (q: unknown) => q === "pro" ? KIE_EST.pro : q === "gpt" ? KIE_EST.gpt : KIE_EST.budget;
export const clipKie = (engine: unknown, secs: number) => engine === "veo" ? KIE_EST.veo : Math.round(Math.max(4, Math.min(15, secs || 5)) * KIE_EST.perSecond);

// The price list the page shows next to every button (member credits).
export function prices(s: Settings) {
  const v = (k: number) => price(s, "video", k), p = (k: number) => price(s, "picture", k);
  const secs: Record<string, number> = {}; for (let n = 4; n <= 15; n++) secs[n] = v(n * KIE_EST.perSecond);
  return { budget: p(KIE_EST.budget), gpt: p(KIE_EST.gpt), pro: p(KIE_EST.pro), veo: v(KIE_EST.veo), ready: v(KIE_EST.ready), per_second: secs, picture_markup: s.picture_markup, video_markup: s.video_markup };
}

export async function balance(db: DB, uid: string): Promise<number> {
  const { data } = await db.from("credit_wallets").select("balance").eq("user_id", uid).maybeSingle();
  return Number(data?.balance) || 0;
}

// Take credits for one job before it starts. Returns her new balance, or -1 when she doesn't have enough.
export async function hold(db: DB, uid: string, job: string, credits: number, what: string): Promise<number> {
  const { data, error } = await db.rpc("credits_hold", { p_user: uid, p_job: job, p_amount: credits, p_what: what });
  if (error) { console.log("credits_hold", error.message); return -2; }
  return Number(data);
}
// The job is made: charge the real cost (never more than held), the rest goes back. kie is what kie.ai charged, or null.
export async function settle(db: DB, s: Settings | null, job: string, kind: Kind, kie: number | null): Promise<void> {
  const charge = s && kie != null && kie >= 0 ? price(s, kind, kie) : null;
  const { error } = await db.rpc("credits_settle", { p_job: job, p_charge: charge, p_kie: kie });
  if (error) console.log("credits_settle", job, error.message);
}
// It failed or never started: every held credit goes back.
export async function release(db: DB, job: string, note?: string): Promise<void> {
  const { error } = await db.rpc("credits_release", { p_job: job, p_note: note ?? null });
  if (error) console.log("credits_release", job, error.message);
}

// Text Monica (owner-text sends it), at most once every 6 hours for the same kind of warning.
export async function alert(db: DB, body: string, urgent = true): Promise<void> {
  try {
    const { data: s } = await db.from("credit_settings").select("last_low_alert").eq("id", 1).maybeSingle();
    if (s?.last_low_alert && Date.now() - new Date(s.last_low_alert).getTime() < 6 * 3600000) return;
    await db.from("credit_settings").update({ last_low_alert: new Date().toISOString() }).eq("id", 1);
    await db.from("owner_texts").insert({ agent: "Dream Cast credits", body: body.slice(0, 300), urgent });
  } catch (e) { console.log("credit alert", String(e)); }
}

// Is the studio's kie.ai balance still enough for what members are owed? If not, text Monica.
// kieCredits: the balance kie.ai reports (its own credits). Never blocks anything.
export async function watchPool(db: DB, s: Settings | null, kieCredits: number): Promise<{ kie_cents: number; owed_cents: number } | null> {
  if (!s || !Number.isFinite(kieCredits)) return null;
  const { data } = await db.from("credit_wallets").select("balance");
  const owedCredits = (data || []).reduce((t: number, w: { balance: number }) => t + Number(w.balance || 0), 0);
  const owed = Math.ceil(owedCredits / s.video_markup), have = Math.floor(kieCredits * 0.5);
  if (have - owed < s.low_alert_cents) {
    const add = Math.max(500, Math.ceil((owed + s.low_alert_cents * 2 - have) / 100) * 100);
    await alert(db, `Top up kie.ai: it has $${(have / 100).toFixed(2)}, members are owed about $${(owed / 100).toFixed(2)}. Add about $${(add / 100).toFixed(0)} so nobody gets stuck.`);
  }
  return { kie_cents: have, owed_cents: owed };
}

export const NOCREDITS = "nocredits";
export const POOL_LOW = "The studio is topping up right now. Your credits are safe and nothing was taken. Try again in a few minutes.";
