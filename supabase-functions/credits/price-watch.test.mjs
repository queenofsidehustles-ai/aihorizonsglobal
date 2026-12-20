import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import vm from "node:vm";
const source = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
const wallet = readFileSync(new URL("../_shared/wallet.ts", import.meta.url), "utf8");
stripTypeScriptTypes(source);
const price = wallet.split("\n").find(line => line.startsWith("export const price =")).slice(7);
const predicate = source.slice(source.indexOf("const capped = rows.filter"), source.indexOf("const veo = rows.filter"));
const fixed = {what:"Dramatina video: sample", note:"Charged 199 of 199 held", credits:0, kie_credits:141.19};
const rows = [fixed, {...fixed,kie_credits:138.35}, {...fixed,kie_credits:140.62},
  {...fixed,kie_credits:205}, {...fixed,what:"Video"}, {...fixed,note:"Charged 0 of 0 held"},
  {...fixed,what:"New character"}, {...fixed,credits:2,note:"Charged 197 of 199 held"}];
const flagged = vm.runInNewContext(stripTypeScriptTypes(price+"\n"+predicate+"\ncapped"), {rows,cs:{video_markup:2}});
assert.deepEqual(Array.from(flagged),[rows[3],rows[4]]);
console.log("Price watch passed for 8 synthetic settlements.");
