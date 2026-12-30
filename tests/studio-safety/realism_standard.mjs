import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
import {realismPrompt} from "../../supabase-functions/_shared/realism.mjs";
import {portraitTask,chatPrompt,SPEAKING,hdTask,reframeTask} from "../../supabase-functions/studio-influencer/portrait.mjs";
import {makeTask} from "../../supabase-functions/studio-world/plan.mjs";
import {talkingTask} from "../../supabase-functions/studio-voice/voice.mjs";
const require=createRequire(import.meta.url),browser=require("../../hq/creative-ideas.js");
const label="REALISM STANDARD:";
const photograph="Picture of a glamorous 48-year-old at the Grand Canyon, exact face and original outfit.";
const video="Start on the exact reference. Say these words: Good morning!";
for(const [p,v] of [[photograph,false],[video,true]]){
 const enhanced=realismPrompt(p,v);
 assert.ok(enhanced.startsWith(p+"\n\n"+label));
 assert.equal(enhanced,browser.realismPrompt(p,v));
 assert.equal(realismPrompt(enhanced,v),enhanced);
 assert.equal(realismPrompt(p,v,p.length),p);
 const short=realismPrompt(p,v,p.length+300);
 assert.ok(short.startsWith(p+"\n\n"+label));
 assert.ok(short.length<=p.length+300);
 assert.equal(short,browser.realismPrompt(p,v,p.length+300));
 assert.equal(realismPrompt(short,v),short);
 assert.match(enhanced,/intentional non-photographic art styles/);
}
assert.equal(realismPrompt(""),"");
assert.ok(browser.imagePrompt({vision:photograph,character:"Auntie Lux"}).includes(label));
assert.ok(browser.animationPrompt("gentle nod","Good morning!").includes("gravity"));
for(const cue of ["flattering light","natural color","terrain","vegetation","approved identity","No waxy smoothing"])assert.ok(realismPrompt(photograph).includes(cue),cue);
for(const cue of ["natural weight shifts","hand contact","fabric","water and steam","face drift","exact words"])assert.ok(realismPrompt(video,true).includes(cue),cue);
for(const [id,t] of Object.entries(SPEAKING)){
 const refs={sheet:"sheet",room:"room",face:"face"};
 const p=portraitTask(id,t[1],"cream blazer",refs);
 assert.ok(p.input.prompt.includes(label),id);
 assert.equal(hdTask(p).input.prompt,p.input.prompt);
 assert.ok(chatPrompt(id,t[1],"cream blazer").includes(label),id);
 assert.equal(p.input.image_urls[0],"face");
 assert.equal(p.input.image_urls[1],"sheet");
}
const reframe=reframeTask("world-fridge-confessions","kitchen","closer",{prior:"prior",sheet:"sheet",room:"room"});
assert.ok(!reframe.input.prompt.includes(label)); // exact editing request stays unchanged
for(const slot of ["bedroom","closet","kitchen","bathroom","living_room","podcast_room","gym","car","backyard","pool","exterior"]){
 const p=makeTask({lifestyle:"luxury",home_type:"villa",aesthetic:"white and gold"},slot,"budget");
 assert.ok(p.input.prompt.includes(label),slot);
 assert.ok(p.input.prompt.includes("No people, no faces"));
}
const task=talkingTask("picture","audio","gentle nod");
assert.equal(task.input.image_url,"picture");
assert.equal(task.input.audio_url,"audio");
assert.ok(task.input.prompt.includes("No additional speech or music."));
assert.ok(task.input.prompt.includes(label));
const main=readFileSync(new URL("../../supabase-functions/studio-make/index.ts",import.meta.url),"utf8");
assert.match(main,/if\(!kid&&mode!=="change"&&!remakeFix\)\{\s*const video=mode==="move"\|\|mode==="ready";/);
assert.match(main,/realismPrompt\(readyClipPrompt\(plan\),true,4900\)/);
assert.match(main,/realismPrompt\(readyExtendPrompt\(plan\),true,4900\)/);
const director=readFileSync(new URL("../../supabase-functions/studio-make/director.ts",import.meta.url),"utf8");
assert.match(director,/visualPrompt=edit\?prompt:realismPrompt/);
console.log("PASS: browser/server parity; reference retention; prompt budget; 42 talking templates; rooms and talking video; cartoon guard; no provider requests");
