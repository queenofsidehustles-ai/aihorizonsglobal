"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const base=path.resolve(__dirname,"../.."), html=fs.readFileSync(path.join(base,"hq/index.html"),"utf8"), backend=fs.readFileSync(path.join(base,"supabase-functions/dreamcast/index.ts"),"utf8");
const hold=Number(/const WRITE_HOLD = (\d+)/.exec(backend)[1]);
const storyHold=Number(/STORY_HOLD = (\d+)/.exec(backend)[1]);
const src=html.slice(html.indexOf("const SR_WRITE_HOLD="),html.indexOf("function srPlan(",html.indexOf("const SR_WRITE_HOLD=")));
let useCredits=true;const result=vm.runInNewContext(src+"\n({hold:SR_WRITE_HOLD,story:SR_STORY_HOLD,series:srStoryPrice,scene:srScenePrice,note:srWriteHoldNote})",{walPays:()=>useCredits});
assert.equal(result.hold,hold);assert.equal(result.story,storyHold);assert.equal(storyHold,20);assert.equal(result.series(),"8 to 20 credits");assert.match(result.note(true),/20 credits available/);assert(backend.includes('payHold(pay, "Write series", STORY_HOLD)'));assert.equal((backend.match(/creditBalance\(db, uid\) < STORY_HOLD/g)||[]).length,1);assert.equal(result.scene(),"about 3 credits (up to 14)");assert.match(result.note(),/14 credits available.*Unused credits are returned/);
useCredits=false;assert.equal(result.series(),"8 to 20¢");assert.equal(result.scene(),"about 3¢");assert.equal(result.note(),"");
assert(html.includes('You need at least "+(story?SR_STORY_HOLD:SR_WRITE_HOLD)+" Dream Cast credits'));
assert(html.includes('(SR_WRITE_HOLD*n)+" total)'));assert(html.includes("b+=planMax"));assert(html.includes("c.setupHigh+c.high"));assert(html.includes('reserve:walPays()?SR_WRITE_HOLD:undefined'));
for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)){if(m[1].trim())new vm.Script(m[1]);}
// HD pictures: 12 on the button, and never more than 12 charged. The real wallet math.
{const {stripTypeScriptTypes}=require("node:module"),w=stripTypeScriptTypes(fs.readFileSync(path.join(base,"supabase-functions/_shared/wallet.ts"),"utf8").replace(/^import .*$/gm,""),{mode:"strip"}).replace(/^export /gm,"");
 const o=vm.runInNewContext(w+"\n;({price,holdHd,picKie})",{Deno:{env:{get:()=>""}},console}),S={picture_markup:1.5,video_markup:1.5};
 assert.equal(o.price(S,"picture",o.picKie("gpt")),12);assert.equal(o.holdHd(S),12);assert(/name:"HD \(ChatGPT engine\)", cents:8,/.test(html));assert.equal(Math.ceil(8*1.5),12);
 for(const f of ["studio-story","studio-make"])assert(fs.readFileSync(path.join(base,"supabase-functions",f,"index.ts"),"utf8").includes("holdHd(CS)"),f);}
console.log("PASS: story and storyboard quotes disclose actual hold, bulk cap, accurate low-credit message; inline scripts parse.");
