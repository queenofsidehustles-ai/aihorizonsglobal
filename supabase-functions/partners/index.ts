// Dream Cast Studio partner program API.
// Public:  click, invite            (no sign-in)
// Partner: me, accept_terms, join, connect, stripe_login
// Schedule/webhook: payday, autopay
// Owner:   owner, add, set_status, pay
// All tables are locked by RLS; this function is the only way in.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
// Monica's two accounts always own the affiliate back office; PARTNER_OWNER_EMAILS can add more.
const OWNER_EMAILS = [...new Set(["queenofsidehustles@gmail.com", "sosaidemo@gmail.com", ...(Deno.env.get("PARTNER_OWNER_EMAILS") ?? "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean)])];
const SITE = "https://aihorizonsglobal.com";
const HOLD_DAYS = 7; // each sale's share is ready to send 7 days after the sale (fraud and dispute window, matches Stripe's payout timing)
// Monica pays partners by hand for now (Dec 26): the hourly schedule, the Stripe webhook and finishing
// Stripe setup no longer send money. The owner's "Pay" button still works. Set true to go back to automatic.
const AUTO_PAYOUTS = false;
// Bump this when partners/terms.html changes: every partner must accept the new version before their dashboard opens.
const TERMS_VERSION = "2026-12-28.1";
const CODE_RE = /^[a-z0-9][a-z0-9_-]{1,29}$/;
const DAY = 86400000;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const fail = (msg: string, s = 400) => json({ error: msg }, s);

// ---------- Stripe (Dream Cast account) ----------
async function stripeKey(): Promise<string> {
  let k = Deno.env.get("STRIPE_SECRET_KEY_DC") ?? "";
  if (!k) {
    const { data } = await admin.from("app_secrets").select("value").eq("name", "STRIPE_SECRET_KEY_DC").maybeSingle();
    k = data?.value ?? "";
  }
  return k;
}
function form(obj: Record<string, unknown>, prefix = ""): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === "object") out.push(...form(v as Record<string, unknown>, key));
    else out.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
  }
  return out;
}
async function stripe(method: string, path: string, body?: Record<string, unknown>, idem?: string) {
  const key = await stripeKey();
  if (!key) throw new Error("Payouts aren't switched on yet. Monica needs to add the Stripe key.");
  const headers: Record<string, string> = { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" };
  if (idem) headers["Idempotency-Key"] = idem;
  const res = await fetch(`https://api.stripe.com/v1/${path}`, { method, headers, body: body ? form(body).join("&") : undefined });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message ?? `Stripe error ${res.status}`);
  return data;
}

// ---------- helpers ----------
async function userFrom(req: Request) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user?.email) return null;
  return { id: data.user.id, email: data.user.email.toLowerCase(), meta: data.user.user_metadata ?? {} };
}
const isOwner = (email: string) => OWNER_EMAILS.includes(email);
const maskEmail = (e: string) => {
  const [u, d] = (e ?? "").split("@");
  return u ? `${u.slice(0, 2)}${"•".repeat(Math.max(2, Math.min(6, u.length - 2)))}@${d ?? ""}` : "";
};
// Partners share the Dream Cast domain; it forwards to the sales page and keeps ?ref= (and ?promo=).
const partnerLink = (code: string) => `https://mydreamcaststudio.com/?ref=${code}`;
// Invites also use the Dream Cast address; its forwarding page sends ?by= on to the portal.
const inviteLink = (code: string) => `https://mydreamcaststudio.com/?by=${code}`;
const isReady = (c: { status: string; created_at: string; role: string }) =>
  c.status === "pending" && (c.role === "clawback" || Date.now() - new Date(c.created_at).getTime() >= HOLD_DAYS * DAY);

function series(days: number, rows: { at: string; v: number; k: string }[]) {
  const start = new Date(); start.setUTCHours(0, 0, 0, 0); start.setTime(start.getTime() - (days - 1) * DAY);
  const out = Array.from({ length: days }, (_, i) => ({ d: new Date(start.getTime() + i * DAY).toISOString().slice(0, 10), sales: 0, earned: 0, clicks: 0 }));
  for (const r of rows) {
    const i = Math.floor((new Date(r.at).getTime() - start.getTime()) / DAY);
    if (i < 0 || i >= days) continue;
    const row = out[i] as unknown as Record<string, number>;
    row[r.k] = (row[r.k] ?? 0) + r.v;
  }
  return out;
}

function money(rows: { amount_cents: number; status: string; created_at: string; role: string }[]) {
  const t = { earned: 0, ready: 0, waiting: 0, held: 0, paid: 0 };
  for (const c of rows) {
    if (c.status === "void") continue;
    t.earned += c.amount_cents;
    if (c.status === "paid") t.paid += c.amount_cents;
    else if (c.status === "held") t.held += c.amount_cents;
    else if (isReady(c)) t.ready += c.amount_cents;
    else t.waiting += c.amount_cents;
  }
  if (t.ready < 0) { t.waiting += t.ready; t.ready = 0; }
  return t;
}

// Refresh a partner's Stripe status when it might have changed.
async function refreshStripe(p: any) {
  if (!p.stripe_account || p.payouts_enabled) return p;
  try {
    const a = await stripe("GET", `accounts/${p.stripe_account}`);
    const ok = !!a.payouts_enabled && a.capabilities?.transfers === "active";
    if (ok) {
      await admin.from("partners").update({ payouts_enabled: true }).eq("id", p.id); p.payouts_enabled = true;
      if (AUTO_PAYOUTS) try { await payPartner(p.id); } catch (_) { /* Monica can pay from her dashboard */ }
    }
    p.stripe_needs = a.requirements?.currently_due?.length ? "more info" : null;
  } catch (_) { /* keep going without Stripe */ }
  return p;
}

// ---------- partner dashboard data ----------
async function partnerData(p: any) {
  const since = new Date(Date.now() - 365 * DAY).toISOString();
  const [{ data: comms }, { data: clicks }, { data: team }, { data: payouts }] = await Promise.all([
    admin.from("commissions").select("id,role,amount_cents,status,created_at,purchase_session,purchases(email,partner_id,amount_cents)")
      .eq("partner_id", p.id).order("created_at", { ascending: false }).limit(1000),
    admin.from("partner_clicks").select("created_at").eq("partner_id", p.id).gte("created_at", since).limit(20000),
    admin.from("partners").select("id,name,code,status,created_at").eq("recruiter_id", p.id).order("created_at"),
    admin.from("partner_payouts").select("amount_cents,status,created_at,error").eq("partner_id", p.id).gt("amount_cents", 0).order("created_at", { ascending: false }).limit(100),
  ]);
  const c: any[] = comms ?? [];
  const teamIds = (team ?? []).map((t) => t.id);
  const nameById: Record<string, string> = Object.fromEntries((team ?? []).map((t) => [t.id, t.name]));

  // Team stats: their clicks and own sales, plus what you earned from them.
  let teamRows: any[] = [];
  if (teamIds.length) {
    const [{ data: tc }, { data: tclk }] = await Promise.all([
      admin.from("commissions").select("partner_id,role,amount_cents,status").in("partner_id", teamIds).eq("role", "seller"),
      admin.from("partner_clicks").select("partner_id").in("partner_id", teamIds).gte("created_at", since).limit(20000),
    ]);
    teamRows = (team ?? []).map((t) => {
      const sales = (tc ?? []).filter((x) => x.partner_id === t.id && x.status !== "void");
      const mine = c.filter((x) => x.role === "recruiter" && x.status !== "void" && x.purchases?.partner_id === t.id);
      return {
        name: t.name, code: t.code, status: t.status, joined: t.created_at,
        clicks: (tclk ?? []).filter((x) => x.partner_id === t.id).length,
        sales: sales.length,
        you_earned: mine.reduce((s, x) => s + x.amount_cents, 0),
      };
    });
  }

  const sales = c.filter((x) => x.role !== "clawback").map((x) => ({
    at: x.created_at, buyer: maskEmail(x.purchases?.email ?? ""), role: x.role,
    by: x.role === "recruiter" ? (nameById[x.purchases?.partner_id] ?? "Your team") : "You",
    sale_cents: x.purchases?.amount_cents ?? 0, amount_cents: x.amount_cents,
    status: x.status === "pending" ? (isReady(x) ? "ready" : "waiting") : x.status,
    ready_on: new Date(new Date(x.created_at).getTime() + HOLD_DAYS * DAY).toISOString(),
  }));
  const pts = [
    ...c.filter((x) => x.role === "seller" && x.status !== "void").map((x) => ({ at: x.created_at, v: 1, k: "sales" })),
    ...c.filter((x) => x.status !== "void").map((x) => ({ at: x.created_at, v: x.amount_cents, k: "earned" })),
    ...(clicks ?? []).map((x) => ({ at: x.created_at, v: 1, k: "clicks" })),
  ];
  const ownSales = c.filter((x) => x.role === "seller" && x.status !== "void").length;
  const clickCount = (clicks ?? []).length;
  return {
    partner: {
      name: p.name, email: p.email, code: p.code, status: p.status, country: p.country,
      link: partnerLink(p.code),
      can_recruit: !p.recruiter_id, invite: !p.recruiter_id ? inviteLink(p.code) : null,
      payouts_enabled: p.payouts_enabled, stripe_connected: !!p.stripe_account, stripe_needs: p.stripe_needs ?? null,
    },
    stats: { clicks: clickCount, sales: ownSales, team_sales: teamRows.reduce((s, t) => s + t.sales, 0), conversion: clickCount ? Math.round((ownSales / clickCount) * 1000) / 10 : 0, ...money(c) },
    series: series(90, pts),
    sales, team: teamRows, payouts: payouts ?? [], hold_days: HOLD_DAYS,
  };
}

// ---------- owner data ----------
async function ownerData() {
  const since = new Date(Date.now() - 365 * DAY).toISOString();
  const [{ data: partners }, { data: comms }, { data: purchases }, { data: clicks }] = await Promise.all([
    admin.from("partners").select("*").order("created_at"),
    admin.from("commissions").select("partner_id,role,amount_cents,status,created_at,purchase_session").limit(20000),
    admin.from("purchases").select("stripe_session_id,email,amount_cents,net_cents,created_at,partner_id,referrer,revoked_at,account")
      .eq("account", "dc").order("created_at", { ascending: false }).limit(5000),
    admin.from("partner_clicks").select("partner_id,created_at").gte("created_at", since).limit(50000),
  ]);
  const P = partners ?? [], C = comms ?? [], S = purchases ?? [], K = clicks ?? [];
  const byId: Record<string, any> = Object.fromEntries(P.map((p) => [p.id, p]));
  const rows = P.map((p) => {
    const mine = C.filter((c) => c.partner_id === p.id);
    return {
      id: p.id, name: p.name, email: p.email, code: p.code, status: p.status, country: p.country, social: p.social,
      recruiter: p.recruiter_id ? byId[p.recruiter_id]?.name ?? "" : "", joined: p.created_at,
      payouts_enabled: p.payouts_enabled, stripe_connected: !!p.stripe_account,
      terms_signed: termsDone(p) ? p.terms_accepted_at : null, terms_name: p.terms_signed_name ?? null,
      clicks: K.filter((k) => k.partner_id === p.id).length,
      sales: mine.filter((c) => c.role === "seller" && c.status !== "void").length,
      link: partnerLink(p.code), ...money(mine),
    };
  });
  const live = S.filter((s) => !s.revoked_at);
  const partnerComm = C.filter((c) => c.partner_id);
  const owed = money(partnerComm);
  const pts = [
    ...live.map((s) => ({ at: s.created_at, v: 1, k: "sales" })),
    ...live.map((s) => ({ at: s.created_at, v: s.net_cents ?? s.amount_cents, k: "earned" })),
    ...K.map((k) => ({ at: k.created_at, v: 1, k: "clicks" })),
  ];
  const split: Record<string, Record<string, number>> = {};
  for (const c of C) { (split[c.purchase_session] ??= {})[c.role] = c.amount_cents; }
  const sales = S.slice(0, 300).map((s) => ({
    at: s.created_at, buyer: maskEmail(s.email), gross_cents: s.amount_cents, net_cents: s.net_cents,
    partner: s.partner_id ? byId[s.partner_id]?.name ?? "" : "", code: s.partner_id ? byId[s.partner_id]?.code ?? "" : "",
    recruiter: s.partner_id && byId[s.partner_id]?.recruiter_id ? byId[byId[s.partner_id].recruiter_id]?.name ?? "" : "",
    you_cents: split[s.stripe_session_id]?.owner ?? s.net_cents ?? null,
    revoked: !!s.revoked_at,
  }));
  return {
    owner: true,
    stats: {
      sales: live.length, partner_sales: live.filter((s) => s.partner_id).length,
      gross: live.reduce((a, s) => a + (s.amount_cents ?? 0), 0),
      net: live.reduce((a, s) => a + (s.net_cents ?? s.amount_cents ?? 0), 0),
      you_kept: C.filter((c) => c.role === "owner" && c.status !== "void").reduce((a, c) => a + c.amount_cents, 0),
      clicks: K.length, partners: P.filter((p) => p.status === "approved").length,
      pending_partners: P.filter((p) => p.status === "pending").length,
      owe_ready: owed.ready, owe_waiting: owed.waiting, owe_held: owed.held, paid_out: owed.paid,
      owe_setup: rows.filter((r) => !r.payouts_enabled).reduce((a, r) => a + r.ready + r.waiting, 0),
    },
    series: series(90, pts), partners: rows, sales, hold_days: HOLD_DAYS,
    stripe_ready: !!(await stripeKey()), stripe_available: await stripeAvailable(),
  };
}

// ---------- welcome ----------
// Adds an approved partner to the MailerLite "Dream Cast Partners" group, which sends the welcome email,
// then texts Monica. Never blocks the approval if something is missing.
const ML_GROUP = Deno.env.get("MAILERLITE_PARTNER_GROUP") ?? "206547602541381264";
async function welcome(p: any): Promise<string> {
  let key = Deno.env.get("MAILERLITE_API_KEY") ?? "";
  if (!key) {
    const { data } = await admin.from("app_secrets").select("value").eq("name", "MAILERLITE_API_KEY").maybeSingle();
    key = data?.value ?? "";
  }
  let emailed = "not sent (MailerLite key not set)";
  if (key) {
    try {
      const r = await fetch("https://connect.mailerlite.com/api/subscribers", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          email: p.email, groups: [ML_GROUP],
          fields: { name: String(p.name).split(/\s+/)[0], last_name: String(p.name).split(/\s+/).slice(1).join(" ") || null,
            partner_link: partnerLink(p.code), partner_invite_link: p.recruiter_id ? null : inviteLink(p.code) },
        }),
      });
      emailed = r.ok ? "welcome email sent" : `welcome email failed (${r.status})`;
    } catch (e) { emailed = `welcome email failed (${(e as Error).message})`; }
  }
  try { await admin.rpc("text_monica", { p_agent: "Partners", p_body: `${p.name} is now a Molew Studio partner (${partnerLink(p.code)}). ${emailed}.` }); } catch (_) { /* optional */ }
  return emailed;
}

// ---------- payouts ----------
// The charge behind a sale. Sending a share "from" that charge means Stripe moves it to the partner as soon as
// the buyer's money clears, even while Stripe is still holding Dream Cast's own balance (new-account holds).
async function chargeFor(session: string): Promise<string | undefined> {
  const { data: pur } = await admin.from("purchases").select("payment_intent").eq("stripe_session_id", session).maybeSingle();
  if (!pur?.payment_intent) return undefined;
  try {
    const pi = await stripe("GET", `payment_intents/${pur.payment_intent}`);
    return typeof pi.latest_charge === "string" ? pi.latest_charge : pi.latest_charge?.id;
  } catch (_) { return undefined; }
}

// The ready sales for a partner, one group per sale, oldest first. A refund or dispute claw-back is
// taken out of the next sale that's big enough to cover it. With maxCents, only whole sales that fit
// in that amount are kept (oldest first), so Monica can pay part of what's owed.
async function readyPlan(id: string, maxCents?: number) {
  const { data: comms } = await admin.from("commissions").select("id,amount_cents,status,created_at,role,purchase_session")
    .eq("partner_id", id).eq("status", "pending").order("created_at");
  const ready = (comms ?? []).filter(isReady);
  const sales = new Map<string, any[]>();
  for (const c of ready.filter((c) => c.amount_cents > 0)) sales.set(c.purchase_session, [...(sales.get(c.purchase_session) ?? []), c]);
  const debts = ready.filter((c) => c.amount_cents < 0);
  const plan = [...sales.entries()].map(([session, lines]) => ({ session, lines, amount: lines.reduce((s, c) => s + c.amount_cents, 0) }));
  for (const d of debts) {
    const g = plan.find((g) => g.amount + d.amount_cents >= 100);
    if (g) { g.lines.push(d); g.amount += d.amount_cents; }
  }
  let left = maxCents ?? Infinity;
  return plan.filter((g) => {
    if (g.amount < 100 || g.amount > left) return false;
    left -= g.amount;
    return true;
  });
}
const usdText = (c: number) => `$${(c / 100).toFixed(2)}`;
const amountCap = (v: unknown) => {
  if (v === undefined || v === null || v === "") return undefined;
  const n = Math.round(Number(v));
  if (!Number.isFinite(n) || n < 100) throw new Error("Enter an amount of at least $1");
  return n;
};

// One Stripe transfer per sale, each tied to that sale's charge.
async function payPartner(id: string, maxCents?: number) {
  const { data: p } = await admin.from("partners").select("*").eq("id", id).maybeSingle();
  if (!p) throw new Error("Partner not found");
  if (!p.stripe_account) throw new Error(`${p.name} hasn't set up payouts yet`);
  if (!p.payouts_enabled) {
    const a = await stripe("GET", `accounts/${p.stripe_account}`);
    if (!(a.payouts_enabled && a.capabilities?.transfers === "active")) throw new Error(`${p.name} hasn't finished Stripe setup yet`);
    await admin.from("partners").update({ payouts_enabled: true }).eq("id", id); p.payouts_enabled = true;
  }
  const plan = await readyPlan(id, maxCents);
  if (!plan.length && maxCents) throw new Error(`No single sale fits in ${usdText(maxCents)}. Try a bigger amount.`);
  let paid = 0;
  const errors: string[] = [];
  for (const g of plan) {
    const { data: payout, error } = await admin.from("partner_payouts").insert({ partner_id: id, amount_cents: 0, status: "sent" }).select().single();
    if (error) throw new Error(error.message);
    // Claim the lines first, so two payouts running at once can never pay the same sale twice.
    const { data: claimed } = await admin.from("commissions").update({ status: "paid", payout_id: payout.id })
      .in("id", g.lines.map((c) => c.id)).eq("status", "pending").select("id,amount_cents");
    const total = (claimed ?? []).reduce((s, c) => s + c.amount_cents, 0);
    const release = async (why: string) => {
      if (claimed?.length) await admin.from("commissions").update({ status: "pending", payout_id: null }).in("id", claimed.map((c) => c.id));
      await admin.from("partner_payouts").update({ status: "failed", error: why }).eq("id", payout.id);
    };
    if ((claimed?.length ?? 0) !== g.lines.length || total < 100) { await release("already paid or changed"); continue; }
    try {
      const charge = await chargeFor(g.session);
      const t = await stripe("POST", "transfers", {
        amount: total, currency: "usd", destination: p.stripe_account,
        ...(charge ? { source_transaction: charge } : {}),
        transfer_group: g.session,
        description: `Molew Studio partner payout · ${p.name}`,
        metadata: { partner_id: id, payout_id: payout.id, sale: g.session },
      }, `payout-${payout.id}`);
      await admin.from("partner_payouts").update({ stripe_transfer_id: t.id, amount_cents: total }).eq("id", payout.id);
      paid += total;
    } catch (e) {
      await release(String((e as Error).message));
      errors.push((e as Error).message);
    }
  }
  if (!paid && errors.length) throw new Error(errors[0]);
  return { name: p.name, paid_cents: paid, ...(paid ? {} : { note: "Nothing ready to pay" }), ...(errors.length ? { errors } : {}) };
}

// What an outside (Zelle) payment of exactly `cents` covers: whole ready sales, oldest first, plus
// any leftover cents paid early on the next sale (that sale's line is split: the part paid now
// becomes an "advance" line, the rest stays owed).
async function manualPlan(id: string, cents: number) {
  const all = await readyPlan(id);
  const owed = all.reduce((s, g) => s + g.amount, 0);
  if (cents > owed) throw new Error(`That's more than the ${usdText(owed)} ready to pay`);
  const plan = await readyPlan(id, cents);
  const whole = plan.reduce((s, g) => s + g.amount, 0);
  const advance = cents - whole;
  let target: any = null;
  if (advance > 0) {
    const used = new Set(plan.map((g) => g.session));
    const { data: had } = await admin.from("commissions").select("purchase_session").eq("partner_id", id).eq("role", "advance");
    const hadAdvance = new Set((had ?? []).map((x) => x.purchase_session));
    for (const g of all) {
      if (used.has(g.session) || hadAdvance.has(g.session)) continue;
      target = g.lines.find((c: any) => c.amount_cents > advance && c.role !== "clawback");
      if (target) break;
    }
    if (!target) throw new Error(`Couldn't split ${usdText(advance)} onto a sale. Try ${usdText(whole)}.`);
  }
  return { plan, whole, advance, owed, target };
}

// Monica paid outside Stripe (Zelle): record exactly what she sent. Whole sales are marked paid; any
// leftover is taken off the next sale's line and booked as a paid "advance" line on that same sale,
// so "owed" drops by exactly the amount sent and the sale's total share doesn't change.
async function recordManual(id: string, cents: number) {
  const { data: p } = await admin.from("partners").select("id,name").eq("id", id).maybeSingle();
  if (!p) throw new Error("Partner not found");
  const { plan, advance, target } = await manualPlan(id, cents);
  const lines = plan.flatMap((g) => g.lines);
  const { data: payout, error } = await admin.from("partner_payouts")
    .insert({ partner_id: id, amount_cents: 0, status: "sent", stripe_transfer_id: "zelle-manual" }).select().single();
  if (error) throw new Error(error.message);
  let total = 0;
  if (lines.length) {
    const { data: claimed } = await admin.from("commissions").update({ status: "paid", payout_id: payout.id })
      .in("id", lines.map((c) => c.id)).eq("status", "pending").select("id,amount_cents");
    total = (claimed ?? []).reduce((s, c) => s + c.amount_cents, 0);
  }
  if (advance > 0 && target) {
    // Shrink the sale's line only if it's still unpaid and unchanged, then add the paid part beside it.
    const { data: cut } = await admin.from("commissions").update({ amount_cents: target.amount_cents - advance })
      .eq("id", target.id).eq("status", "pending").eq("amount_cents", target.amount_cents).select("id");
    if (cut?.length) {
      const { error: e2 } = await admin.from("commissions").insert({
        purchase_session: target.purchase_session, partner_id: id, role: "advance",
        amount_cents: advance, status: "paid", payout_id: payout.id, created_at: target.created_at,
      });
      if (e2) await admin.from("commissions").update({ amount_cents: target.amount_cents }).eq("id", target.id);
      else total += advance;
    }
  }
  await admin.from("partner_payouts").update({ amount_cents: total }).eq("id", payout.id);
  return { name: p.name, paid_cents: total, method: "zelle" };
}

// Money Dream Cast's Stripe can send right now (USD), or null if unknown.
async function stripeAvailable(): Promise<number | null> {
  try {
    const b = await stripe("GET", "balance");
    return (b.available ?? []).filter((x: any) => x.currency === "usd").reduce((s: number, x: any) => s + x.amount, 0);
  } catch (_) { return null; }
}

async function payEveryone() {
  const ids = ((await admin.from("partners").select("id").eq("payouts_enabled", true).eq("status", "approved")).data ?? []).map((x) => x.id);
  const results = [];
  for (const id of ids) {
    try { results.push(await payPartner(id)); } catch (e) { results.push({ id, error: (e as Error).message }); }
  }
  return results;
}

const termsDone = (p: any) => !!p.terms_accepted_at && p.terms_version === TERMS_VERSION;
async function logTerms(p: any, signedName: string, req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || null;
  const row = {
    terms_accepted_at: new Date().toISOString(), terms_version: TERMS_VERSION, terms_signed_name: signedName,
  };
  await admin.from("partners").update(row).eq("id", p.id);
  await admin.from("partner_terms_log").insert({
    partner_id: p.id, email: p.email, version: TERMS_VERSION, signed_name: signedName,
    ip, user_agent: (req.headers.get("user-agent") ?? "").slice(0, 300) || null,
  });
}

// ---------- router ----------
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ ok: true });
  let body: any = {};
  try { body = await req.json(); } catch (_) { /* empty */ }
  const action = String(body.action ?? "");

  try {
    // ----- public -----
    if (action === "click") {
      const code = String(body.code ?? "").toLowerCase().trim();
      if (!CODE_RE.test(code)) return json({ ok: false });
      const { data: p } = await admin.from("partners").select("id,status").eq("code", code).maybeSingle();
      if (!p || p.status === "declined") return json({ ok: false });
      await admin.from("partner_clicks").insert({ partner_id: p.id });
      return json({ ok: true });
    }
    if (action === "invite") {
      const code = String(body.code ?? "").toLowerCase().trim();
      const { data: p } = await admin.from("partners").select("name,status,recruiter_id").eq("code", code).maybeSingle();
      if (!p || p.status !== "approved" || p.recruiter_id) return json({ ok: false });
      return json({ ok: true, name: p.name.split(/\s+/)[0] });
    }

    // ----- internal: payouts run by the hourly schedule (x-cron-key) or the Stripe webhook (service key) -----
    if (action === "autopay" || action === "payday") {
      const auth = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
      const cronKey = req.headers.get("x-cron-key");
      let ok = !!auth && auth === Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      if (!ok && cronKey) {
        const { data: k } = await admin.from("hot_private").select("cron_key").eq("id", 1).maybeSingle();
        ok = !!k?.cron_key && cronKey === k.cron_key;
      }
      if (!ok) return fail("Not allowed", 403);
      if (!AUTO_PAYOUTS) return json({ ok: true, results: [], note: "Automatic payouts are off; Monica pays by hand" });
      return json({ ok: true, results: await payEveryone() });
    }

    // ----- signed in -----
    const user = await userFrom(req);
    if (!user) return fail("Please sign in", 401);
    const owner = isOwner(user.email);

    if (action === "me") {
      const { data: p } = await admin.from("partners").select("*").eq("email", user.email).maybeSingle();
      const out: any = { email: user.email, owner };
      if (p && p.status !== "declined" && !termsDone(p)) {
        out.needs_terms = { name: p.name, version: TERMS_VERSION, updated: !!p.terms_accepted_at };
      } else if (p) out.dashboard = await partnerData(await refreshStripe(p));
      if (owner && body.view !== "partner") out.ownerData = await ownerData();
      return json(out);
    }

    if (action === "accept_terms") {
      const { data: p } = await admin.from("partners").select("*").eq("email", user.email).maybeSingle();
      if (!p) return fail("No partner account");
      const signed = String(body.signed_name ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
      if (signed.length < 3 || !signed.includes(" ")) return fail("Type your full legal name to sign");
      if (!body.agree) return fail("Tick the box to agree to the partner terms");
      if (String(body.version ?? "") !== TERMS_VERSION) return fail("The terms were just updated. Reload the page to read the new version.");
      await logTerms(p, signed, req);
      try { await admin.rpc("text_monica", { p_agent: "Partners", p_body: `${p.name} signed the Molew Studio partner terms (version ${TERMS_VERSION}) as "${signed}".` }); } catch (_) { /* optional */ }
      return json({ ok: true });
    }

    if (action === "join") {
      const { data: existing } = await admin.from("partners").select("id").eq("email", user.email).maybeSingle();
      if (existing) return fail("You already have a partner account");
      const name = String(body.name ?? "").trim().slice(0, 60);
      const code = String(body.code ?? "").toLowerCase().trim();
      if (!name) return fail("Please add your name");
      if (!CODE_RE.test(code)) return fail("Your link name can use letters, numbers, - and _ (2 to 30 characters)");
      if (["admin", "monica", "dreamcast", "dream-cast", "owner", "sos", "test"].includes(code)) return fail("That link name is taken");
      if (!body.agree) return fail("Please agree to the partner terms");
      let recruiter_id: string | null = null;
      const by = String(body.by ?? "").toLowerCase().trim();
      if (by) {
        const { data: r } = await admin.from("partners").select("id,status,recruiter_id").eq("code", by).maybeSingle();
        if (r && r.status === "approved" && !r.recruiter_id) recruiter_id = r.id; // two levels only
      }
      const { data: created, error } = await admin.from("partners").insert({
        email: user.email, name, code, recruiter_id,
        country: String(body.country ?? "US").toUpperCase().slice(0, 2),
        social: String(body.social ?? "").trim().slice(0, 120) || null,
      }).select().single();
      if (error) return fail(error.code === "23505" ? "That link name is taken. Try another." : error.message);
      await logTerms(created, name, req);
      try { await admin.rpc("text_monica", { p_agent: "Partners", p_body: `New Molew Studio partner request: ${name} (${user.email}), link name "${code}". Approve in your partner dashboard.` }); } catch (_) { /* text is optional */ }
      return json({ ok: true });
    }

    if (action === "connect" || action === "stripe_login") {
      const { data: p } = await admin.from("partners").select("*").eq("email", user.email).maybeSingle();
      if (!p) return fail("No partner account");
      if (p.status !== "approved") return fail("You can set up payouts once Monica approves you");
      if (!termsDone(p)) return fail("Please accept the partner terms first");
      if (action === "stripe_login") {
        if (!p.stripe_account) return fail("Set up payouts first");
        const l = await stripe("POST", `accounts/${p.stripe_account}/login_links`);
        return json({ url: l.url });
      }
      let acct = p.stripe_account;
      if (!acct) {
        const country = (p.country || "US").toUpperCase();
        const a = await stripe("POST", "accounts", {
          type: "express", country, email: p.email,
          capabilities: { transfers: { requested: true } },
          ...(country !== "US" ? { tos_acceptance: { service_agreement: "recipient" } } : {}),
          business_profile: { product_description: "Affiliate partner promoting Molew Studio", url: partnerLink(p.code) },
          metadata: { partner_id: p.id, code: p.code },
        }, `acct-${p.id}`);
        acct = a.id;
        await admin.from("partners").update({ stripe_account: acct }).eq("id", p.id);
      }
      const link = await stripe("POST", "account_links", {
        account: acct, type: "account_onboarding",
        refresh_url: `${SITE}/partners/?stripe=retry`, return_url: `${SITE}/partners/?stripe=done`,
      });
      return json({ url: link.url });
    }

    // ----- owner only -----
    if (!owner) return fail("Not allowed", 403);

    if (action === "add") {
      const email = String(body.email ?? "").toLowerCase().trim();
      const name = String(body.name ?? "").trim();
      const code = String(body.code ?? "").toLowerCase().trim();
      if (!email.includes("@") || !name || !CODE_RE.test(code)) return fail("Add a name, an email and a link name");
      let recruiter_id: string | null = null;
      if (body.recruiter) {
        const { data: r } = await admin.from("partners").select("id,recruiter_id").eq("code", String(body.recruiter).toLowerCase()).maybeSingle();
        if (!r) return fail("Recruiter not found");
        if (r.recruiter_id) return fail("Two levels only: that recruiter was recruited by someone else");
        recruiter_id = r.id;
      }
      const { error } = await admin.from("partners").insert({
        email, name, code, recruiter_id, status: "approved", approved_at: new Date().toISOString(),
        country: String(body.country ?? "US").toUpperCase().slice(0, 2),
      });
      if (error) return fail(error.code === "23505" ? "That email or link name is already used" : error.message);
      const welcomed = await welcome({ email, name, code, recruiter_id });
      return json({ ok: true, link: partnerLink(code), welcome: welcomed });
    }

    if (action === "set_status") {
      const status = String(body.status ?? "");
      if (!["approved", "paused", "declined"].includes(status)) return fail("Bad status");
      const patch: any = { status };
      if (status === "approved") patch.approved_at = new Date().toISOString();
      const { data: before } = await admin.from("partners").select("*").eq("id", body.id).maybeSingle();
      const { error } = await admin.from("partners").update(patch).eq("id", body.id);
      if (error) return fail(error.message);
      let welcomed: string | null = null;
      if (status === "approved") {
        await admin.from("commissions").update({ status: "pending" }).eq("partner_id", body.id).eq("status", "held");
        if (before && !before.approved_at) welcomed = await welcome(before); // first approval only
      }
      return json({ ok: true, welcome: welcomed });
    }

    if (action === "pay") {
      if (body.all) return json({ ok: true, results: await payEveryone() });
      try {
        const max = amountCap(body.amount_cents);
        if (body.preview && body.method === "zelle" && max) {
          const m = await manualPlan(String(body.id), max);
          return json({ ok: true, sales: m.plan.length, total_cents: max, advance_cents: m.advance, owed_cents: m.owed });
        }
        if (body.preview) {
          const plan = await readyPlan(String(body.id), max);
          return json({ ok: true, sales: plan.length, total_cents: plan.reduce((s, g) => s + g.amount, 0) });
        }
        if (body.method === "zelle") {
          if (!max) return fail("Enter the amount you sent");
          return json({ ok: true, results: [await recordManual(String(body.id), max)] });
        }
        return json({ ok: true, results: [await payPartner(String(body.id), max)] });
      }
      catch (e) { return json({ ok: true, results: [{ id: body.id, error: (e as Error).message }] }); }
    }

    return fail("Unknown action");
  } catch (e) {
    return fail((e as Error).message ?? "Something went wrong", 500);
  }
});
