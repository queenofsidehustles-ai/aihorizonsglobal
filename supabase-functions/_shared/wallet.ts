// Dream Cast credits (see _database/dream_credits.sql). 1 credit = 1 cent of the member's money.
// A member who pays with credits never needs her own kie.ai key: her jobs run on the studio's key (HOST_KIE_KEY),
// credits are held when a job starts and settled from kie.ai's real cost when it finishes.
// kie.ai bills in its own credits, 0.5 cent each.

export type Kind = "picture" | "video";
export type Settings = { enabled: boolean; picture_markup: number; video_markup: number; low_alert_cents: number; packs: Pack[]; welcome_credits: number; welcome_on: boolean; char_prices: Record<string, number>; char_redos: number; ready_markup: number; product_markup: number | null };
export type Pack = { id: string; name: string; price_cents: number; credits: number; tag?: string };

// What kie.ai usually charges (kie.ai credits), from the studio's own records, Dec 2026.
// Only used for the price shown before a tap and for how much to hold; the member is charged the real cost.
export const KIE_EST = {
  budget: 4,          // Nano Banana picture, about 2 cents
  gpt: 15,            // HD (ChatGPT engine) picture: 9 to 16.7 seen on Dec 2026 jobs. Quoted at 12 credits, and that quote is the most she pays (holdHd)
  productGpt: 15,     // Product Video high-quality edit: observed 11–15 Kie credits; quote the upper observed cost
  pro: 18,            // Nano Banana Pro, about 9 cents
  perSecond: 8.2,     // Seedance 2 Mini clip, silent or with sound, per second
  veo: 30,            // Google Veo 3.1 clip, about 15 cents (sometimes up to 30)
  ready: 123,         // Tap & Go: Seedance, 15 seconds with sound (the Veo version looked softer, Dec 18)
};

// deno-lint-ignore no-explicit-any
type DB = any;

let cache: { at: number; s: Settings } | null = null;
export async function settings(db: DB): Promise<Settings | null> {
  if (cache && Date.now() - cache.at < 30000) return cache.s;
  const { data, error } = await db.from("credit_settings").select("*").eq("id", 1).maybeSingle();
  if (error || !data) return null; // before dream_credits.sql: credits are simply off
  const s: Settings = { ...data, picture_markup: Number(data.picture_markup), video_markup: Number(data.video_markup), packs: Array.isArray(data.packs) ? data.packs : [],
    char_prices: data.char_prices && typeof data.char_prices === "object" ? data.char_prices : { budget: 10, gpt: 25, pro: 45 }, char_redos: Number(data.char_redos ?? 1), ready_markup: Number(data.ready_markup ?? data.video_markup), product_markup: Number(data.product_markup) >= 1 ? Number(data.product_markup) : null };
  cache = { at: Date.now(), s };
  return s;
}

// Member credits for a kie.ai cost.
export const price = (s: Settings, kind: Kind, kie: number) => Math.max(1, Math.ceil(kie * 0.5 * (kind === "video" ? s.video_markup : s.picture_markup) - 1e-9));
// How much to hold: room for kie.ai charging more than usual. She's never charged more than this.
export const holdFor = (s: Settings, kind: Kind, kie: number) => { const p = price(s, kind, kie); return kind === "video" ? p * 2 : Math.max(p * 2, p + 4); };

// An HD picture varies a lot, so what she saw is the most she can be charged. A cheaper one still gives the rest back.
export const holdHd = (s: Settings) => price(s, "picture", KIE_EST.gpt);

// The estimated kie.ai cost of a picture engine or a clip.
export const picKie = (q: unknown) => q === "pro" ? KIE_EST.pro : q === "gpt" ? KIE_EST.gpt : KIE_EST.budget;
export const clipKie = (engine: unknown, secs: number) => engine === "veo" ? KIE_EST.veo : Math.round(Math.max(4, Math.min(15, secs || 5)) * KIE_EST.perSecond);

// The price list the page shows next to every button (member credits).
export function prices(s: Settings) {
  const v = (k: number) => price(s, "video", k), p = (k: number) => price(s, "picture", k);
  const secs: Record<string, number> = {}; for (let n = 4; n <= 15; n++) secs[n] = v(n * KIE_EST.perSecond);
  return { budget: p(KIE_EST.budget), gpt: p(KIE_EST.gpt), pro: p(KIE_EST.pro), veo: v(KIE_EST.veo), ready: readyPrice(s, KIE_EST.ready), ready_markup: s.ready_markup, per_second: secs, character: charPrices(s), char_redos: s.char_redos, picture_markup: s.picture_markup, video_markup: s.video_markup, product_hd_kie: KIE_EST.productGpt, ...(s.product_markup ? { product_markup: s.product_markup } : {}) };
}

// Product Video has its own markup and a fixed price: what she saw is what she pays, with one free remake per part inside it.
// null until product_markup is set (product-video-checks.sql), and then everything works as before.
export const productPrice = (s: Settings, kie: number): number | null => s.product_markup ? Math.max(1, Math.ceil(kie * 0.5 * s.product_markup - 1e-9)) : null;

// Tap & Go has its own markup (1.5x at launch), so the showpiece stays affordable while everything else is 2x.
export const readyPrice = (s: Settings, kie: number) => Math.max(1, Math.ceil(kie * 0.5 * (Number(s.ready_markup) || s.video_markup) - 1e-9));

// One price for a new character (first picture + free redos + the sheet), by engine.
export const charPrices = (s: Settings) => ({ budget: Number(s.char_prices?.budget) || 10, gpt: Number(s.char_prices?.gpt) || 25, pro: Number(s.char_prices?.pro) || 45 });
export const charEngine = (q: unknown) => q === "pro" ? "pro" : q === "gpt" ? "gpt" : "budget";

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
export async function settle(db: DB, s: Settings | null, job: string, kind: Kind, kie: number | null, flat?: number | null): Promise<void> {
  const charge = flat != null && flat > 0 ? flat : s && kie != null && kie >= 0 ? price(s, kind, kie) : null;
  const { error } = await db.rpc("credits_settle", { p_job: job, p_charge: charge, p_kie: kie });
  if (error) console.log("credits_settle", job, error.message);
}
// Character packs (dream_credits.sql): which part of the pack this job is, and giving it back when a job fails.
export async function packUse(db: DB, uid: string, cid: string, part: "picture" | "sheet", engine: string, job: string, price: number, redos: number): Promise<string> {
  const { data, error } = await db.rpc("credits_pack_use", { p_user: uid, p_char: cid, p_part: part, p_engine: engine, p_job: job, p_price: price, p_redos: redos });
  if (error) { console.log("credits_pack_use", error.message); return "normal"; }
  return String(data || "normal");
}
export async function packBack(db: DB, uid: string, cid: string | null, part: string | null, job: string): Promise<void> {
  if (!cid || !part || part === "normal") return;
  const { error } = await db.rpc("credits_pack_back", { p_user: uid, p_char: cid, p_part: part, p_job: job });
  if (error) console.log("credits_pack_back", error.message);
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
