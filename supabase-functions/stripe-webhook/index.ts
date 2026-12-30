// Stripe -> SOS HQ / Dream Cast Studio.
// When someone pays, add their email to the member allowlist and email them a sign-in link.
// Two Stripe accounts send here:
//   STRIPE_WEBHOOK_SECRET     -> original account (Build Your AI Team kit)
//   STRIPE_WEBHOOK_SECRET_DC  -> Dream Cast Studio account (Yaa Mansa LLC)
// A full refund or a dispute takes access away again.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

// The Dream Cast secret can live in Edge Function secrets or in the private app_secrets table.
let SECRETS: { secret: string; account: "sos" | "dc" }[] | null = null;
async function secrets() {
  if (SECRETS) return SECRETS;
  let dc = Deno.env.get("STRIPE_WEBHOOK_SECRET_DC") ?? "";
  if (!dc) {
    const { data } = await admin.from("app_secrets").select("value").eq("name", "STRIPE_WEBHOOK_SECRET_DC").maybeSingle();
    dc = data?.value ?? "";
  }
  SECRETS = [
    { secret: Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "", account: "sos" as const },
    { secret: dc, account: "dc" as const },
  ].filter((s) => s.secret);
  return SECRETS;
}
const SOS_PAYMENT_LINK = Deno.env.get("SOS_PAYMENT_LINK") ?? ""; // optional plink_... on the original account
const KIT_PRICES = [4700, 6700, 9700]; // original account only: list price in cents, before any coupon
const HQ_URL = "https://aihorizonsglobal.com/hq/";
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function sign(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Returns which account signed the event, or null if no secret matches.
async function verify(body: string, header: string | null): Promise<"sos" | "dc" | null> {
  if (!header) return null;
  const parts = header.split(",");
  const t = parts.find((p) => p.startsWith("t="))?.slice(2);
  const sigs = parts.filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  if (!t || !sigs.length) return null;
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return null;
  for (const s of await secrets()) {
    const expected = await sign(s.secret, `${t}.${body}`);
    if (sigs.some((v) => safeEqual(v, expected))) return s.account;
  }
  return null;
}

// Which side of the portal this purchase unlocks, or null if it isn't a membership purchase.
function trackFor(s: any, account: "sos" | "dc"): "dc" | "biz" | null {
  if (account === "dc") return s.metadata?.track === "biz" ? "biz" : "dc"; // every sale on the Molew Studio account is Molew Studio
  if (SOS_PAYMENT_LINK && s.payment_link === SOS_PAYMENT_LINK) return "biz";
  const listPrice = s.amount_subtotal ?? s.amount_total;
  return KIT_PRICES.includes(listPrice) && (s.currency ?? "").toLowerCase() === "usd" ? "biz" : null;
}

// A Dream Cast credit pack (payment link with metadata.kind = "credits"): add the credits to her wallet.
// The sale is split right away: Stripe's fee, the kie.ai set-aside (enough for every credit even if all go on video) and Monica's share.
async function credits(s: any) {
  const UUIDRE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  const { data: st } = await admin.from("credit_settings").select("packs,video_markup").eq("id", 1).maybeSingle();
  const pack = (st?.packs || []).find((p: any) => p.id === s.metadata?.pack);
  if (!pack) return json({ error: "unknown credit pack " + s.metadata?.pack }, 500);
  let uid = UUIDRE.test(String(s.client_reference_id || "")) ? String(s.client_reference_id) : "";
  if (!uid) { // bought from the link without opening it in the Studio: find her by email
    const email = (s.customer_details?.email ?? s.customer_email ?? "").trim().toLowerCase();
    const { data } = await admin.rpc("credits_user_by_email", { p_email: email });
    uid = data ? String(data) : "";
  }
  if (!uid) {
    await admin.from("owner_texts").insert({ agent: "Molew Studio credits", body: `A ${pack.name} pack was paid but I couldn't match it to a member (${s.customer_details?.email || "no email"}). Add the credits by hand on the Money page.`, urgent: true });
    return json({ ok: true, note: "no member found, Monica was told" });
  }
  const gross = s.amount_total ?? pack.price_cents, net = await netAfterFee(s);
  const pi = typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent?.id ?? null;
  const { data: bal, error } = await admin.rpc("credits_buy", { p_user: uid, p_session: s.id, p_pi: pi, p_pack: pack.id, p_credits: pack.credits, p_gross: gross, p_fee: gross - net, p_set_aside: Math.ceil(pack.credits / Number(st?.video_markup || 1.5)) });
  if (error) return json({ error: error.message }, 500); // Stripe retries
  return json({ ok: true, credits: pack.credits, balance: bal });
}

async function grant(s: any, account: "sos" | "dc") {
  if (!["paid", "no_payment_required"].includes(s.payment_status)) return json({ ignored: "not paid yet" });
  if (account === "dc" && s.metadata?.kind === "credits") return credits(s);
  const track = trackFor(s, account);
  if (!track) return json({ ignored: "other product" });

  const email = (s.customer_details?.email ?? s.customer_email ?? "").trim().toLowerCase();
  if (!email) return json({ error: "no email on session" }, 500); // let Stripe retry and show the failure

  // Log once per checkout so Stripe retries never double-send.
  const { data: inserted, error: logErr } = await admin.from("purchases")
    .upsert({
      stripe_session_id: s.id, email, amount_cents: s.amount_total, currency: s.currency,
      payment_intent: typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent?.id ?? null,
      account, track, referrer: s.client_reference_id ?? null,
      promo_code: s.discounts?.[0]?.promotion_code ?? null,
    }, { onConflict: "stripe_session_id", ignoreDuplicates: true })
    .select();
  if (logErr) return json({ error: logErr.message }, 500);

  const note = track === "dc" ? "Stripe: Molew Studio" : "Stripe: Build Your AI Team";
  const { error: allowErr } = await admin.from("member_allowlist").upsert({ email, note }, { onConflict: "email", ignoreDuplicates: true });
  if (allowErr) return json({ error: allowErr.message }, 500);

  // Partner program: split this sale between the partner, her recruiter and Monica.
  // Safe to repeat. A problem here never blocks the buyer's access.
  if (account === "dc") {
    try { await recordPartnerSale(s); } catch (e) { console.error("partner split failed", (e as Error).message); }
  }

  if (!inserted || inserted.length === 0) return json({ ok: true, note: "already processed" });

  // The door travels in the link, so she lands on the right side on any device.
  const { error: otpErr } = await admin.auth.signInWithOtp({ email, options: { emailRedirectTo: `${HQ_URL}?door=${track}`, shouldCreateUser: true } });
  if (!otpErr) await admin.from("purchases").update({ invite_sent: true }).eq("stripe_session_id", s.id);

  // Dream Cast buyers also get Monica's welcome email. Access and the sign-in link are already done by now,
  // so a problem here never blocks the buyer.
  const welcome = track === "dc" ? await welcomeBuyer(email, s.customer_details?.name) : null;
  return json({ ok: true, invite_sent: !otpErr, invite_error: otpErr?.message ?? null, welcome });
}

// Adds the buyer to a MailerLite group. Joining the group sends the welcome email.
const ML_BUYERS = "207029980994995925";
async function welcomeBuyer(email: string, name?: string | null): Promise<string> {
  let result = "";
  try {
    let key = Deno.env.get("MAILERLITE_API_KEY") ?? "";
    if (!key) {
      const { data } = await admin.from("app_secrets").select("value").eq("name", "MAILERLITE_API_KEY").maybeSingle();
      key = data?.value ?? "";
    }
    if (!key) throw new Error("MailerLite key not set");
    const first = String(name ?? "").trim().split(/\s+/)[0];
    const r = await fetch("https://connect.mailerlite.com/api/subscribers", {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email, groups: [ML_BUYERS], ...(first ? { fields: { name: first } } : {}) }),
    });
    if (!r.ok) throw new Error(`MailerLite answered ${r.status}`);
    return "queued";
  } catch (e) { result = `failed: ${(e as Error).message}`; }
  console.error("buyer welcome email", result);
  // Tell Monica, so she can send it by hand.
  try { await admin.rpc("text_monica", { p_agent: "Molew Studio", p_body: `The welcome email did not go to ${email} (${result}). Their access and sign-in link are fine. Please send the welcome by hand.` }); } catch (_) { /* optional */ }
  return result;
}

// What's left after Stripe's fee. Uses the real fee when the Dream Cast key is set,
// otherwise Stripe's standard US card fee (2.9% + 30c).
async function netAfterFee(s: any): Promise<number> {
  const gross = s.amount_total ?? 0;
  if (gross <= 0) return 0;
  const pi = typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent?.id;
  let key = Deno.env.get("STRIPE_SECRET_KEY_DC") ?? "";
  if (!key) {
    const { data } = await admin.from("app_secrets").select("value").eq("name", "STRIPE_SECRET_KEY_DC").maybeSingle();
    key = data?.value ?? "";
  }
  if (key && pi) {
    try {
      const r = await fetch(`https://api.stripe.com/v1/payment_intents/${pi}?expand[]=latest_charge.balance_transaction`, { headers: { Authorization: `Bearer ${key}` } });
      const d = await r.json();
      const bt = d?.latest_charge?.balance_transaction;
      if (r.ok && bt && typeof bt.fee === "number") return gross - bt.fee;
    } catch (_) { /* fall back to the estimate */ }
  }
  return gross - (Math.round(gross * 0.029) + 30);
}

async function recordPartnerSale(s: any) {
  const net = await netAfterFee(s);
  const { error } = await admin.rpc("record_commissions", { p_session: s.id, p_net: net });
  if (error) throw new Error(error.message);
  // Partner shares are ready 7 days after the sale by the hourly payday schedule; this pays anything already due.
  const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/partners`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}` },
    body: JSON.stringify({ action: "autopay", session: s.id }),
  });
  if (!r.ok) console.error("partner autopay failed", r.status, await r.text());
}

// Full refund or a dispute: take access away, unless she has another paid purchase.
async function revoke(paymentIntent: string | null, reason: string) {
  if (!paymentIntent) return json({ ignored: "no payment intent" });
  // A credit pack: take back what's left of those credits. Her Studio access stays.
  const { data: took } = await admin.rpc("credits_refund", { p_pi: paymentIntent, p_reason: reason });
  if (took != null && Number(took) >= 0) {
    await admin.from("owner_texts").insert({ agent: "Molew Studio credits", body: `A credit pack was ${reason}. I took back ${took} unused credits from that member.`, urgent: false });
    return json({ ok: true, credits_taken_back: took });
  }
  const { data: rows, error } = await admin.from("purchases").update({ revoked_at: new Date().toISOString(), revoked_reason: reason })
    .eq("payment_intent", paymentIntent).is("revoked_at", null).select("email,stripe_session_id");
  if (error) return json({ error: error.message }, 500);
  if (!rows?.length) return json({ ok: true, note: "no matching purchase" });
  for (const r of rows) {
    try { await admin.rpc("reverse_commissions", { p_session: r.stripe_session_id }); } catch (e) { console.error("partner reverse failed", (e as Error).message); }
  }
  const email = rows[0].email;
  const { count } = await admin.from("purchases").select("stripe_session_id", { count: "exact", head: true }).eq("email", email).is("revoked_at", null);
  if ((count ?? 0) === 0) await admin.from("member_allowlist").delete().eq("email", email);
  return json({ ok: true, revoked: email, still_has_access: (count ?? 0) > 0 });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ ok: true });
  const body = await req.text();
  const account = await verify(body, req.headers.get("stripe-signature"));
  if (!account) return json({ error: "bad signature" }, 400);

  const event = JSON.parse(body);
  const o = event.data.object;
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      return grant(o, account);
    case "charge.refunded":
      return o.refunded ? revoke(o.payment_intent, "refunded") : json({ ignored: "partial refund" });
    case "charge.dispute.created":
      return revoke(o.payment_intent, "disputed");
    default:
      return json({ ignored: event.type });
  }
});

