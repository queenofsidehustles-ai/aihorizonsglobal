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
  if (account === "dc") return s.metadata?.track === "biz" ? "biz" : "dc"; // every sale on the Dream Cast account is Dream Cast
  if (SOS_PAYMENT_LINK && s.payment_link === SOS_PAYMENT_LINK) return "biz";
  const listPrice = s.amount_subtotal ?? s.amount_total;
  return KIT_PRICES.includes(listPrice) && (s.currency ?? "").toLowerCase() === "usd" ? "biz" : null;
}

async function grant(s: any, account: "sos" | "dc") {
  if (!["paid", "no_payment_required"].includes(s.payment_status)) return json({ ignored: "not paid yet" });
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

  const note = track === "dc" ? "Stripe: Dream Cast Studio" : "Stripe: Build Your AI Team";
  const { error: allowErr } = await admin.from("member_allowlist").upsert({ email, note }, { onConflict: "email", ignoreDuplicates: true });
  if (allowErr) return json({ error: allowErr.message }, 500);

  if (!inserted || inserted.length === 0) return json({ ok: true, note: "already processed" });

  // The door travels in the link, so she lands on the right side on any device.
  const { error: otpErr } = await admin.auth.signInWithOtp({ email, options: { emailRedirectTo: `${HQ_URL}?door=${track}`, shouldCreateUser: true } });
  if (!otpErr) await admin.from("purchases").update({ invite_sent: true }).eq("stripe_session_id", s.id);
  return json({ ok: true, invite_sent: !otpErr, invite_error: otpErr?.message ?? null });
}

// Full refund or a dispute: take access away, unless she has another paid purchase.
async function revoke(paymentIntent: string | null, reason: string) {
  if (!paymentIntent) return json({ ignored: "no payment intent" });
  const { data: rows, error } = await admin.from("purchases").update({ revoked_at: new Date().toISOString(), revoked_reason: reason })
    .eq("payment_intent", paymentIntent).is("revoked_at", null).select("email");
  if (error) return json({ error: error.message }, 500);
  if (!rows?.length) return json({ ok: true, note: "no matching purchase" });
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
