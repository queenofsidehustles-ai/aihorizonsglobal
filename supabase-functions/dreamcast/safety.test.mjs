// Offline safety checks. No database, no keys, no providers, no credits.
// Run: node supabase-functions/dreamcast/safety.test.mjs
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import assert from "node:assert/strict";
import vm from "node:vm";

const source = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
stripTypeScriptTypes(source); // the whole file must still parse
const block = (first, last) => {
  const i = source.indexOf(first), j = source.indexOf(last, i + 1);
  assert.ok(i >= 0 && j > i, first);
  return source.slice(i, j);
};

// Storage paths must stay inside the member's own folder.
const ctx = vm.createContext({ URL, AbortSignal, Uint8Array, Response, console: { log() {} },
  Deno: { env: { get: () => undefined } } });
vm.runInContext(stripTypeScriptTypes(block("function ownedPath", "async function callTool") +
  "\nglobalThis.api={ownedPath,grabPicture};"), ctx);
const { ownedPath, grabPicture } = ctx.api;
assert.equal(ownedPath("member", "member/photo"), "member/photo");
for (const path of ["other/photo", "member/../photo", "member/%2e%2e/photo", "member//photo", null]) {
  assert.equal(ownedPath("member", path), null, String(path));
}

// Attachments: trusted hosts only, no redirects, size capped, real image bytes.
let calls = 0;
ctx.fetch = async (_url, options) => {
  calls++;
  assert.equal(options.redirect, "error");
  const data = new Uint8Array(2048);
  data.set([255, 216, 255]);
  return new Response(data);
};
for (const bad of ["https://evil.blob.core.windows.net/p", "https://oaisdmntpreastus2.blob.core.windows.net.evil.com/p", "https://example.org/p", "http://files.oaiusercontent.com/p", "https://files.oaiusercontent.com:8443/p", "https://127.0.0.1/p", "not a url"]) {
  assert.equal(await grabPicture({ download_url: bad }), null, bad);
}
assert.equal(calls, 0);
const file = { download_url: "https://files.oaiusercontent.com/photo" };
assert.equal(await grabPicture(file, 1000), null);
assert.equal((await grabPicture(file)).type, "image/jpeg");
for (const h of ["oaisdmntpreastus2", "oaisdmntpreastus3", "oaisdmntprcentralus"]) {
  assert.ok(await grabPicture({ download_url: `https://${h}.blob.core.windows.net/p` }), h);
}
ctx.fetch = async () => new Response(new Uint8Array(2048)); // not an image
assert.equal(await grabPicture(file), null);

// Check my Studio can look without using up the request.
const tool = block('{ name: "studio_request"', "\n  {");
assert.match(tool, /preview: \{ type: "boolean"/);
const req = block('case "studio_request":', 'const pl = (r.payload');
assert.ok(req.indexOf('a.preview === true') < req.indexOf('.update({ done: true })'));
assert.match(req, /\.eq\("done", false\)\.select\("id"\)\.maybeSingle\(\)/);

// Exercise payment selection without loading a key or invoking a provider.
const guard = vm.runInNewContext(stripTypeScriptTypes(
  'async (a,credOn,db)=>{const kind="board",uid="member",left=0,json=x=>x;'+
  block('const paysCredits =', 'const passParts =')+
  block('const PAY = paysCredits(a)', 'if (PAY) a.key = HOST;')+
  'return PAY;}'
));
const denied = {rpc:async()=>({data:false})};
assert.ok((await guard({},true,denied)).error);
assert.ok((await guard({pay:'credits'},false,denied)).error);
assert.equal(await guard({pay:'credits'},true,denied),true);
assert.equal((await guard({preview:true},true,{})).preview,true);
assert.equal(await guard({},true,{rpc:async()=>({data:true})}),false);
assert.match(source, /rest.length && r.ok && !r.error && !r.why/);
assert.doesNotMatch(block("async function savePlan", "const GEN"), /filmed: false/);
assert.match(block('case "product_video":','case "video_prompt":'), /eq\("id", pr\[0\].id\)/);
assert.match(source, /if \(!saved\) return "Plan save failed/);
assert.match(source, /SAVING RULE: save every picture in the same reply/);
assert.match(block('case "reel_kit":', 'case "studio_request":'), /await savePlan\(/);

// Storyboard chain never repeats an episode.
assert.match(source, /const rest = \[\.\.\.new Set\(/);
console.log("Passed offline storage, attachment, preview and unchanged-behaviour checks.");

// Exercise the actual save branch with a simulated missing update response.
assert.match(tool, /enum: \[[^\]]*"look"/);
assert.match(req, /if \(r.kind !== "look"\)/);
const requestId = crypto.randomUUID();
const tables = {
  studio_requests: [{ id: requestId, kind: "look", title: "Blue jacket", user_id: "alice", done: false, payload: { character_id: "c" } }],
  make_jobs: [],
};
let updates = 0, uploads = 0;
const fakeDB = {
  storage: { from: () => ({ upload: async () => { uploads++; return {}; } }) },
  from(table) {
    const rows = tables[table], filters = [];
    let changes;
    return {
      select() { return this; },
      order() { return this; },
      limit() { return this; },
      then(resolve) { resolve({ data: (rows || []).filter(row => filters.every(test => test(row))) }); },
      eq(key, value) { filters.push(row => row[key] === value); return this; },
      update(values) { changes = values; return this; },
      insert(row) { rows.push(row); return { single: async () => ({ data: row }), select() { return this; } }; },
      async maybeSingle() {
        const row = rows.find(row => filters.every(test => test(row)));
        if (changes && ++updates === 1) return { data: null };
        if (changes && row) Object.assign(row, changes);
        return { data: row };
      },
    };
  },
};
const code = 'async (uid,a) => { switch("save_look") { ' +
  block('case "save_look":', 'case "save_character_picture":') + ' } }';
const save = vm.runInNewContext(stripTypeScriptTypes(code), {
  db: fakeDB, UUID: /^[0-9a-f-]{36}$/, crypto, ownedPath, isKid: () => false,
  chars: [{ id: "c", name: "Example" }], clip: () => "", grabPicture: async () => ({}),
  lighten: async () => ({ buf: [], type: "image/jpeg" }),
});
const open = vm.runInNewContext(stripTypeScriptTypes(
  'async (uid,a) => { const chars=[{id:"c"}]; switch("studio_request") { ' + req + ' return r.title; } } }'
), { db: fakeDB });
assert.match(await open("bob", { kind: "look", preview: true }), /No waiting/);
assert.match(await open("alice", { kind: "look", preview: true }), /PREVIEW ONLY.*Blue jacket/);
assert.equal(await open("alice", { kind: "look" }), "Blue jacket");
assert.equal(updates, 0);
const args = { request_id: requestId };
assert.match(await save("bob", args), /couldn't/);
assert.match(await save("alice", { request_id: "invalid" }), /couldn't/);
assert.equal(uploads, 0);
assert.match(await save("alice", args), /unconfirmed/);
assert.equal(tables.studio_requests[0].done, false);
assert.match(await save("alice", args), /ready/);
assert.equal(tables.studio_requests[0].payload.result_job, requestId);
assert.equal(tables.studio_requests[0].done, true);
assert.match(await save("alice", args), /ready/);
assert.equal(uploads, 1);
assert.equal(tables.make_jobs.length, 1);

// A text preview must leave Ready to film untouched. A failed save must not
// promise success. Existing callers still save when they omit preview.
tables.shoot_list = [{id:requestId,user_id:'alice',character_id:'c',kit:{shots:[['Intro',2.5,'Close','Wave']]}}];
let writes = 0;
const reel = vm.runInNewContext(stripTypeScriptTypes(
  'async a=>{const uid="alice"; switch("reel_kit"){'+
  block('case "reel_kit":','case "studio_request":')+'}}'
), {
  db:fakeDB, chars:[{id:'c'}], UUID:/^[0-9a-f-]{36}$/, ownedPath,
  isOwner:async()=>false, reelPlan:()=> 'DIRECTOR PACKET:\nTest\n\nCLIP PROMPTS:\nTest',
  savePlan:async()=>{ writes++; return false; }
});
assert.match(await reel({id:requestId,preview:true}), /PREVIEW ONLY/);
assert.match(await reel({id:requestId,save:false}), /PREVIEW ONLY/);
assert.equal(writes,0);
assert.match(await reel({id:requestId}), /save failed/);
assert.equal(writes,1);
