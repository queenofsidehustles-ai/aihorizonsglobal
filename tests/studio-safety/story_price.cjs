"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const base=path.resolve(__dirname,"../.."), html=fs.readFileSync(path.join(base,"hq/index.html"),"utf8"), backend=fs.readFileSync(path.join(base,"supabase-functions/dreamcast/index.ts"),"utf8");
const hold=Number(/const WRITE_HOLD = (\d+)/.exec(backend)[1]);
const src=html.slice(html.indexOf("const SR_WRITE_HOLD="),html.indexOf("function srPlan(",html.indexOf("const SR_WRITE_HOLD=")));
let useCredits=true;const result=vm.runInNewContext(src+"\n({hold:SR_WRITE_HOLD,series:srStoryPrice,scene:srScenePrice,note:srWriteHoldNote})",{walPays:()=>useCredits});
assert.equal(result.hold,hold);assert.equal(result.series(),"about 8 credits (up to 14)");assert.equal(result.scene(),"about 3 credits (up to 14)");assert.match(result.note(),/14 credits available.*Unused credits are returned/);
useCredits=false;assert.equal(result.series(),"about 8¢");assert.equal(result.scene(),"about 3¢");assert.equal(result.note(),"");
assert(html.includes('You need at least "+SR_WRITE_HOLD+" Dream Cast credits'));
assert(html.includes('(SR_WRITE_HOLD*n)+" total)'));assert(html.includes("b+=planMax"));assert(html.includes("c.setupHigh+c.high"));assert(html.includes('reserve:walPays()?SR_WRITE_HOLD:undefined'));
for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)){if(m[1].trim())new vm.Script(m[1]);}
console.log("PASS: story and storyboard quotes disclose actual hold, bulk cap, accurate low-credit message; inline scripts parse.");
