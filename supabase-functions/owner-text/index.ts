// SOS HQ owner texts: sends queued notes from the agents to Monica's cell ONLY.
// Recipient is fixed by the OWNER_CELL secret; this function can text no one else.
// Secrets (set in Supabase > Edge Functions > Secrets): TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM, OWNER_CELL
import { createClient } from "jsr:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });
const DAILY_CAP = 25;   // texts per 24 hours, so a runaway agent can't flood her phone
const BATCH = 5;
const MAX_TRIES = 3;

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ ok: true, service: "owner-text" });
  const { data: priv } = await db.from("owner_text_private").select("send_key").eq("id", 1).single();
  if (!priv?.send_key || req.headers.get("x-send-key") !== priv.send_key) return json({ error: "unauthorized" }, 401);

  const sid = Deno.env.get("TWILIO_ACCOUNT_SID") || "";
  const token = Deno.env.get("TWILIO_AUTH_TOKEN") || "";
  const from = Deno.env.get("TWILIO_FROM") || "";
  const to = Deno.env.get("OWNER_CELL") || "";
  if (!sid || !token || !from || !to) return json({ waiting: "Twilio keys or OWNER_CELL not set yet; texts stay queued" });

  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await db.from("owner_texts").select("id", { count: "exact", head: true }).eq("status", "sent").gte("sent_at", since);
  let room = DAILY_CAP - (count || 0);

  const { data: rows } = await db.from("owner_texts").select("id,agent,body,urgent,attempts")
    .eq("status", "queued").order("urgent", { ascending: false }).order("created_at").limit(BATCH);
  const out: unknown[] = [];
  for (const r of rows || []) {
    if (room <= 0) {
      await db.from("owner_texts").update({ status: "held", error: "daily cap reached" }).eq("id", r.id).eq("status", "queued");
      out.push({ id: r.id, held: true }); continue;
    }
    // claim it so two runs never send the same text
    const { data: claimed } = await db.from("owner_texts").update({ status: "sending", attempts: r.attempts + 1 })
      .eq("id", r.id).eq("status", "queued").select("id");
    if (!claimed?.length) continue;
    const text = `${r.agent}: ${r.body}`.slice(0, 320);
    try {
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: "POST",
        headers: { Authorization: "Basic " + btoa(`${sid}:${token}`), "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ To: to, From: from, Body: text }),
      });
      const j = await res.json().catch(() => ({}));
      if (res.ok && j.sid) {
        await db.from("owner_texts").update({ status: "sent", twilio_sid: j.sid, sent_at: new Date().toISOString(), error: null }).eq("id", r.id);
        room--; out.push({ id: r.id, sent: true });
      } else {
        const err = String(j.message || `Twilio ${res.status}`).slice(0, 300);
        const done = r.attempts + 1 >= MAX_TRIES;
        await db.from("owner_texts").update({ status: done ? "failed" : "queued", error: err }).eq("id", r.id);
        out.push({ id: r.id, error: err });
      }
    } catch (e) {
      const done = r.attempts + 1 >= MAX_TRIES;
      await db.from("owner_texts").update({ status: done ? "failed" : "queued", error: String((e as Error).message || e).slice(0, 300) }).eq("id", r.id);
      out.push({ id: r.id, error: "network" });
    }
  }
  return json({ ok: true, results: out });
});
