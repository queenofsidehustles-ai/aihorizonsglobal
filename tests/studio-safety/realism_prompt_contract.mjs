// Pure prompt checks only; no external providers, billing, network or production state.
import assert from "node:assert/strict";
import {realismPrompt} from "../../supabase-functions/_shared/realism.mjs";

const scenarios=[
 ["Auntie Lux, 48, at a luxury hotel. Preserve exact face, age, complexion, body, and silver streak.",false,["flattering light","natural expression","approved identity","No waxy smoothing","exaggerated pores"]],
 ["Hiking at Grand Canyon National Park. Reference landscape is authoritative.",false,["terrain","vegetation","architecture","artificial backdrop"]],
 ["Ann cooks spaghetti in her saved kitchen. Keep her original outfit and exact kitchen.",false,["natural color","texture","moisture","plausible preparation","plastic shine"]],
 ["Advertise the exact red handbag. Preserve all seams, dimensions, materials and logo.",false,["materials","scale","perspective","Exact source references"]],
 ["Walk along the beach in a silk dress. Exact opening and ending frames.",true,["natural weight shifts","gravity","fabric","water and steam","stable anatomy"]],
 ["Apply lip liner, lipstick, gloss, then smile. Exact product packaging.",true,["hand contact","product details","face drift"]],
 ["Talking portrait. Say exactly: Hello, my beautiful friends!",true,["exact words","chosen movement","source frames"]],
 ["An intentionally illustrated watercolor scene, not a photographic one.",false,["When the requested style is photographic","intentional non-photographic art styles"]],
 ["Original stylized animation with a chosen deliberate movement.",true,["When the requested style is photographic","intentional non-photographic art styles"]]
];
for(const [p,video,cues] of scenarios){
 const result=realismPrompt(p,video);
 assert.ok(result.startsWith(p+"\n\nREALISM STANDARD:"));
 for(const cue of cues)assert.ok(result.includes(cue),cue);
 assert.equal(realismPrompt(result,video),result);
 const short=realismPrompt(p,video,p.length+300);
 assert.ok(short.startsWith(p+"\n\nREALISM STANDARD:"));
 assert.ok(short.length<=p.length+300);
 assert.equal(realismPrompt(short,video),short);
 assert.equal(realismPrompt(p,video,p.length+10),p);
}
const long="Keep the approved face and scene. DO NOT ALTER THE PRODUCT. ".repeat(90);
assert.equal(realismPrompt(long,false,long.length),long);
assert.equal(realismPrompt(""),"");
assert.equal(realismPrompt(null),null);
console.log("PASS 9 realism use cases; full and compact budgets; unchanged chosen style, exact refs, and original directions; idempotent; no external calls.");

const {portraitTask,chatPrompt,SPEAKING,hdTask,reframeTask}=await import("../../supabase-functions/studio-influencer/portrait.mjs");
const {makeTask}=await import("../../supabase-functions/studio-world/plan.mjs");
for(const [id,t] of Object.entries(SPEAKING)){
 const task=portraitTask(id,t[1],"cream blazer",{sheet:"sheet",room:"room",face:"face"});
 assert.ok(task.input.prompt.includes("REALISM STANDARD:"),id);
 assert.equal(hdTask(task).input.prompt,task.input.prompt);
 assert.equal(task.input.image_urls[0],"face");
 assert.equal(task.input.image_urls[1],"sheet");
}
const edit=reframeTask("world-fridge-confessions","kitchen","closer",{prior:"prior",sheet:"sheet",room:"room"});
assert.ok(!edit.input.prompt.includes("REALISM STANDARD:"));
for(const slot of ["bedroom","closet","kitchen","bathroom","living_room","podcast_room","gym","car","backyard","pool","exterior"]){
 for(const engine of ["budget","gpt"]){
  const task=makeTask({lifestyle:"luxury",home_type:"villa",aesthetic:"white and gold"},slot,engine);
  assert.ok(task.input.prompt.includes("REALISM STANDARD:"),slot);
  assert.ok(task.input.prompt.includes("No people, no faces"));
 }
}
console.log("PASS 42 portrait options, HD preserves exact prompt, pure edit unchanged, 22 room/engine combinations; no provider calls.");
