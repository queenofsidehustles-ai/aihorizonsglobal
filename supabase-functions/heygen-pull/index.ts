import { createClient } from "jsr:@supabase/supabase-js@2";

const ALLOWED = ["resource2.heygen.ai", "files2.heygen.ai"];

Deno.serve(async (req) => {
  try {
    const { url, path } = await req.json();
    const u = new URL(url);
    if (!ALLOWED.includes(u.hostname)) return new Response(JSON.stringify({ error: "host not allowed" }), { status: 400 });
    if (!/^flowdrop\/[A-Za-z0-9_.-]+$/.test(path)) return new Response(JSON.stringify({ error: "bad path" }), { status: 400 });
    const r = await fetch(url);
    if (!r.ok) return new Response(JSON.stringify({ error: "fetch " + r.status }), { status: 502 });
    const buf = new Uint8Array(await r.arrayBuffer());
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const ct = r.headers.get("content-type") ?? "application/octet-stream";
    const { error } = await sb.storage.from("studio").upload(path, buf, { contentType: ct, upsert: true });
    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500 });
    return new Response(JSON.stringify({ ok: true, bytes: buf.length, path }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500 });
  }
});
