// SOS HQ Live Office for Genesis Live (Monica's Mac). Locked with the office key kept on her Mac.
// Actions: feed, result {id}, latest {agent}, start {agent, task}.
import { createClient } from "jsr:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ ok: true, service: "sos-office" });
  const { data: priv } = await db.from("studio_private").select("office_key").eq("id", 1).single();
  const key = req.headers.get("x-office-key") || "";
  if (!priv || !priv.office_key || key !== priv.office_key) return json({ error: "unauthorized" }, 401);
  const b = await req.json().catch(() => ({}));
  const a = String(b.action || "");
  try {
    if (a === "feed") {
      const { data, error } = await db.rpc("office_api", { p: { action: "feed" } });
      if (error) throw error; return json(data);
    }
    if (a === "result") {
      const { data, error } = await db.rpc("office_api", { p: { action: "result", id: String(b.id || "") } });
      if (error) throw error; return json(data || {});
    }
    if (a === "latest") {
      let q = db.from("agent_activity").select("id,agent,task,status,note,link,result,finished_at").eq("status", "done").neq("result", "").order("finished_at", { ascending: false }).limit(1);
      if (b.agent) q = q.ilike("agent", String(b.agent));
      const { data, error } = await q; if (error) throw error;
      return json((data && data[0]) || {});
    }
    if (a === "start") {
      const { data, error } = await db.rpc("office_api", { p: { action: "start", agent: String(b.agent || "Genesis").slice(0, 40), task: String(b.task || "").slice(0, 400), source: "genesis-live" } });
      if (error) throw error; return json(data);
    }
    return json({ error: "unknown action" }, 400);
  } catch (e) {
    return json({ error: (e as Error).message || String(e) }, 500);
  }
});
