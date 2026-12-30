// Clips with several people. Reads only local files: no network, no credits. Run: node tests/studio-safety/castfilm.mjs
import assert from "node:assert/strict"; import fs from "node:fs"; import { stripTypeScriptTypes } from "node:module";
const src = fs.readFileSync(new URL("../../supabase-functions/_shared/castfilm.ts", import.meta.url), "utf8");
const m = await import("data:text/javascript;base64," + Buffer.from(stripTypeScriptTypes(src)).toString("base64"));
let n = 0; const ok = (v, w) => { assert.ok(v, w); n++; }, W = ["Nova", "Malik Grant"], J = JSON.stringify;
ok(!m.tooMany(["a", "b", "c"], 1), "three is fine"); ok(/two scenes.*Nothing was filmed/.test(m.tooMany(["a", "b", "c", "d"], 3)), "four is stopped");
ok(m.clipSecs("drama, 8 seconds, two shots") === 8 && m.clipSecs("") === 15 && m.clipSecs("90 seconds") === 15 && m.clipSecs("1 seconds") === 4, "length");
const p = (a, b, more = {}) => m.readPlan(J({ people: [{ name: "Nova", there: a, spot: "left", wears: "orange dress" }, { name: "malik grant", there: b, spot: "right", wears: "gray shirt" }], ...more }), W);
ok(m.planStop(p("yes", "yes"), 3) === "", "both there"); ok(/^Nova doesn't seem/.test(m.planStop(p("no", "yes"), 3)), "missing stops"); ok(/^Nova doesn't/.test(m.planStop(p("unsure", "yes"), 3)), "unsure stops");
ok(m.readPlan(J({ people: [{ name: "Nova", there: "yes" }] }), W).missing[0] === "Malik Grant", "left out = missing"); ok(p("yes", "yes", { seen: [{ is: "Malik Grant" }, { is: "nobody" }] }).missing.join() === "Nova", "who the drawn people are decides"); ok(m.readPlan("sorry", W) === null, "no answer is never a yes");
const s = m.seating(p("yes", "yes", { others: [{ who: "man in green", spot: "far right" }], empty: ["front chair"] })); ok(/Nova: left, wearing orange dress/.test(s) && /man in green/.test(s) && /front chair/.test(s), "seating");
ok(m.propNotes(p("yes", "yes", { props: [{ thing: "a paper plate", there: "different", looks: "a china plate" }, { thing: "letter", there: "yes" }] })).length === 1, "props");
const c = (a, more = {}) => m.readClip(J({ people: [{ name: "Nova", match: a, at: 7, why: "Nova's hair is half curls." }, { name: "Malik Grant", match: "yes" }], swaps: [], extra: [], ...more }), W);
ok(c("yes").good, "good clip"); ok(!c("no").good && c("no").problems[0].at === 7, "drift is caught"); ok(!c("unseen").good && c("unseen").unseen[0] === "Nova", "unseen is never called good"); ok(c("yes", { swaps: [{ at: 1, why: "Zara is in Marjorie's chair." }] }).problems[0].kind === "place", "swap"); ok(m.readClip("{}", W) === null, "bad answer");
const st = (a, b) => m.startSwaps(J({ a: a.map((name) => ({ name })), b: b.map((name) => ({ name })) }), ["Nova", "Malik", "Marjorie", "Zara"]);
ok(/^Zara is there at the start instead of Marjorie/.test(st(["Nova", "Malik", "Marjorie"], ["Nova", "Malik", "Zara"])[0].text), "chair swap is caught"); ok(!st(["Nova", "Malik"], ["Nova", "Malik"]).length && !st(["Nova", "Malik"], ["Nova"]).length && !st([], ["Nova"]).length, "no false alarm");
ok(/aren't in the opening picture/.test(st(["Nova", "Malik"], ["Nova", "Malik", "Marjorie", "Zara"])[0].text), "a clip that starts with people from another picture is caught");
// The page and the server read a clip's length the same way, and the new filming stays off outside the test page.
const page = fs.readFileSync(new URL("../../hq/index.html", import.meta.url), "utf8"), fn = fs.readFileSync(new URL("../../supabase-functions/studio-story/index.ts", import.meta.url), "utf8");
const ccSecs = eval(/const ccSecs=(s=>\{.*?\});\n/.exec(page)[1]); for (const f of ["x, 8 seconds, y", "", "20 seconds", "2 seconds"]) ok(ccSecs({ film_prompt: f }) === m.clipSecs(f), "same length: " + f);
ok(/const CAST_TEST = !IS_LIVE &&/.test(page) && /\.\.\.\(CAST_TEST\?\{ cast_refs:true \}/.test(page), "off on the live page");
ok(/if\(!r \|\| \(!r\.error && !r\.checked\)\) return null;/.test(page), "a checked clip with an unchecked picture still draws its card");
const film = fn.slice(fn.indexOf("a.cast_refs === true")); ok(film.indexOf("tooMany(") < film.indexOf("lookAt(") && film.indexOf("planStop(") < film.indexOf("launch("), "every stop comes before paying");
console.log(`PASS ${n} checks`);
