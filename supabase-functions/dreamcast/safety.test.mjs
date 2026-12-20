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
for (const bad of ["https://example.org/p", "http://files.oaiusercontent.com/p", "https://files.oaiusercontent.com:8443/p", "https://127.0.0.1/p", "not a url"]) {
  assert.equal(await grabPicture({ download_url: bad }), null, bad);
}
assert.equal(calls, 0);
const file = { download_url: "https://files.oaiusercontent.com/photo" };
assert.equal(await grabPicture(file, 1000), null);
assert.equal((await grabPicture(file)).type, "image/jpeg");
ctx.fetch = async () => new Response(new Uint8Array(2048)); // not an image
assert.equal(await grabPicture(file), null);

// Check my Studio can look without using up the request.
const tool = block('{ name: "studio_request"', "\n  {");
assert.match(tool, /preview: \{ type: "boolean"/);
const req = block('case "studio_request":', 'const pl = (r.payload');
assert.ok(req.indexOf('a.preview === true') < req.indexOf('.update({ done: true })'));
assert.match(req, /\.eq\("done", false\)\.select\("id"\)\.maybeSingle\(\)/);

// Kept as they are today: automatic credit switch and auto-saving.
assert.match(source, /credits_own_key_ok", \{ p_user: uid \}\)\)\.data === false\)/);
assert.match(source, /SAVING RULE: save every picture in the same reply/);
assert.match(block('case "reel_kit":', 'case "studio_request":'), /await savePlan\(/);

// Storyboard chain never repeats an episode.
assert.match(source, /const rest = \[\.\.\.new Set\(/);
console.log("Passed offline storage, attachment, preview and unchanged-behaviour checks.");
