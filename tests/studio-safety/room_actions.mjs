// What she does in each room, and the names Dramatina hears. No browser, no paid services.
import assert from "node:assert/strict";
import fs from "node:fs";
import {ACTIONS,actionOf,pickAction,talkingMotion} from "../../supabase-functions/studio-influencer/actions.mjs";
import {LOCATIONS,portraitTask} from "../../supabase-functions/studio-influencer/portrait.mjs";
import {talkingTask} from "../../supabase-functions/studio-voice/voice.mjs";
import {roomPrompt} from "../../supabase-functions/studio-world/plan.mjs";
import {TALK} from "../../supabase-functions/studio-influencer/templates.mjs";
import {kitchenDetailPng,encodePng,decodePng} from "../../supabase-functions/studio-influencer/crop.mjs";
import {namedIn,heardRight,aboutStudio,plainVideo} from "../../supabase-functions/studio-make/named.mjs";
let n=0;const ok=(v,t)=>{assert.ok(v,t);console.log("PASS",t);n++;};
const refs={face:"f",sheet:"s",room:"r"};
ok(Object.keys(LOCATIONS).every(k=>k==="away"||ACTIONS[k]?.length>=4)&&Object.keys(ACTIONS).every(k=>LOCATIONS[k]),"every room has its own actions");
const ui=fs.readFileSync(new URL("../../hq/world/influencer-ui.js",import.meta.url),"utf8"),m=/const actions=(\{[\s\S]*?\n\});/.exec(ui);
assert.deepEqual(Function("return "+m[1])(),Object.fromEntries(Object.entries(ACTIONS).map(([k,v])=>[k,v.map(a=>[a.id,a.label])])));ok(true,"the page and the server list the same actions");
let longest=0;
for(const [slot,list] of Object.entries(ACTIONS)){
 assert.equal(new Set(list.map(a=>a.id)).size,list.length);
 for(const a of list){const p=portraitTask("world-mic-check",slot,"Camel blazer",{...refs,...(slot==="kitchen"?{roomDetail:"d"}:{})},a.id).input.prompt;longest=Math.max(longest,p.length);
  assert.ok(p.includes(a.pose)&&p.includes("NOT IN FRONT OF IT")&&!/undefined|null/.test(p),slot+a.id);
  assert.ok(talkingMotion(slot,a.id).includes(a.move));assert.ok(a.id.length<=40);}
}
ok(true,"every action reaches both the picture and the talking video");console.log("longest picture prompt",longest);
ok(portraitTask("world-poolside-office","pool","",refs,"feet-in").input.prompt.includes("feet and lower legs are in the water")&&!portraitTask("world-poolside-office","pool","",refs,"feet-in").input.prompt.includes("not in the water"),"feet in the water isn't contradicted");
ok(portraitTask("world-poolside-office","pool","",refs,"lounge").input.prompt.includes("head to about the knees"),"lounge chair shows enough of her body");
ok(!portraitTask("world-mic-check","living_room","",refs).input.prompt.includes("WHAT THE CHARACTER IS DOING")&&talkingMotion("living_room","")===""&&!talkingTask("a","b").input.prompt.includes("While talking"),"older projects keep the original words");
ok(actionOf("pool","cocoa")===null&&actionOf("__proto__","x")===null,"an action from another room is refused");
for(const slot of Object.keys(ACTIONS))for(let i=0;i<40;i++)assert.notEqual(pickAction(slot,ACTIONS[slot][0].id,()=>i/40).id,ACTIONS[slot][0].id);ok(true,"surprise me never repeats the last one");
ok(roomPrompt({},"gym","living_room").includes("SAME home. Preserve")&&roomPrompt({},"gym").includes("weight rack"),"the gym matches the rest of the house");
// Talks to the camera, for the videos that started without talking.
const cat={};cat.window=cat;(await import("node:vm")).default.runInNewContext(fs.readFileSync(new URL("../../hq/world/tapgo-catalog.js",import.meta.url),"utf8"),cat);
const quiet=JSON.parse(JSON.stringify(cat.DCWorldActivities)).filter(m=>!m.talking);
assert.deepEqual(quiet.filter(m=>!m.product).map(m=>m.id).sort(),Object.keys(TALK).sort());ok(quiet.length===37&&quiet.filter(m=>m.product).every(m=>!TALK[m.id]),"every video without a product can talk; product ones never invent the product");
ok(quiet.filter(m=>!m.product).every(m=>TALK[m.id].slot===(m.worldActivity.slot||"away")&&!!TALK[m.id].place===!m.worldActivity.slot&&TALK[m.id].title.toLowerCase()===m.t.toLowerCase()),"rooms and names match the catalog");
for(const [id,t] of Object.entries(TALK)){assert.ok(ui.includes(JSON.stringify(id)+":["+JSON.stringify(t.slot)+","+JSON.stringify(t.topic)+"]"),id);
 const x=portraitTask(id,t.slot,"",t.slot==="away"?{face:"f",sheet:"s"}:{...refs,roomDetail:"d"},"template").input;assert.ok(x.prompt.includes(t.pose)&&!/undefined|null/.test(x.prompt)&&x.image_urls.length===(t.slot==="away"?2:3)&&(t.slot==="away"?x.prompt.includes(t.place):x.image_urls[2]==="d"));assert.ok(talkingMotion(t.slot,"template",id).includes(t.move));}
ok(true,"each one has its own action, place and words on both sides");
assert.throws(()=>portraitTask("world-mic-check","away","",{sheet:"s"},"host"));ok(true,"only the away-from-home videos can go without a room");
ok(Object.keys(ACTIONS).every(k=>k==="kitchen"||ACTIONS[k].every(a=>{const p=portraitTask("world-mic-check",k,"",{...refs,roomDetail:"d"},a.id).input;return p.image_urls[2]==="d"&&/FINAL FRAMING CHECK/.test(p.prompt)&&!/Use a natural medium camera distance/.test(p.prompt);})),"every room uses the close view, not the whole room");
{const w=768,h=1344,px=new Uint8Array(w*h*3).fill(9),big=kitchenDetailPng(encodePng(w,h,3,px)),near=kitchenDetailPng(encodePng(w,h,3,px),{tight:true}),jpg=kitchenDetailPng(new Uint8Array(5),{tight:true,decode:()=>({w,h,channels:3,pixels:px})}),bad=kitchenDetailPng(new Uint8Array(5),{decode:()=>{throw Error("x")}});
 ok(near.rect.w<big.rect.w&&decodePng(near.bytes).w===near.rect.w&&jpg.rect.w===near.rect.w&&bad===null,"JPG rooms get the close view too; an unreadable one falls back");}
const cast=["Ann","Anna","Anthony","Auntie Lux","Auntie Mansa Mensah","Leana","Nova","Kojo","Nia Brooks","Nia Boateng"].map((name,i)=>({id:String(i),name}));
const q=t=>namedIn(t,cast,[{name:"Zola"}]),picks=t=>(q(t).pick||[]).map(c=>c.name).join("|");
ok(picks("Make a reel with ants in a luxurious kitchen talking to a camera")==="Ann","ants: did you mean Ann");
ok(picks("Make a reel with Anne sits in a luxurious kitchen talking to the camera")==="Ann|Anna","Anne: Ann or Anna");
ok(q("Make a reel with Ann in a kitchen").star.name==="Ann"&&q("ANN").star.name==="Ann","Ann is Ann");
ok(picks("Put Antilax in her kitchen")==="Auntie Lux"&&picks("Put auntie lucks in her kitchen")==="Auntie Lux","Auntie Lux heard wrong");
ok(q("Auntie Lux by the pool").star.name==="Auntie Lux"&&q("a reel with Nia").pick.length===2&&/Zola/.test(q("a reel with Zola").ask),"older rules still hold");
for(const t of ["Make a reel with any product","Find this week's top fashion product and make a fit check reel","Put my character in a cozy kitchen with my product","Make a get-ready-with-me reel for a night out","Start a 3-episode romance drama set in Accra with my characters","Make a video with an ant farm toy","a reel with new boots for winter","make lena dance"])ok(!q(t).star,"no wrong star: "+t+" -> "+(q(t).ask||"none"));
// Dec 29 2026: her two real requests, as the microphone wrote them.
const h=t=>picks(heardRight(t));
ok(h("Make it real off and in a luxurious kitchen talking about Dreamcast")==="Ann"&&h("Make it real off and and luxurious kitchen talking about Dreamcast")==="Ann","real off and in: did you mean Ann");
ok(q("a reel with in the kitchen").lost&&namedIn("a reel of and in a kitchen",[{id:"1",name:"Nova"},{id:"2",name:"Kojo"}],[]).lost,"no name heard: asks who stars");
for(const t of ["Make a reel of an outfit for winter","a reel with and without makeup","Make a reel of Nova and Kojo in a cafe","a reel in a luxurious kitchen","make it real and fun","Make a reel with any product"]){const z=q(heardRight(t));ok(!z.lost&&!/^Did you mean/.test(z.ask||""),"not a lost name: "+t);}
ok(aboutStudio("Ann in a kitchen talking about Dreamcast")&&aboutStudio("tell them about Dream Cast"),"Dream Cast is a topic");
ok(!aboutStudio("Ann wearing my red dress talking about Dream Cast")&&!aboutStudio("review this lipstick for Dream Cast")&&!aboutStudio("show my new blender"),"a real product is still a product");
{const T=[{id:"kh",t:"Kitchen Helper",product:true,men:true},{id:"a",t:"Beach Walk",d:"sand"},{id:"b",t:"Soup Day",d:"Cooking in a cozy kitchen",men:false},{id:"c",t:"Garage",men:true}];ok(plainVideo(T,()=>true,"a luxurious kitchen talking about Dreamcast").id==="b"&&plainVideo(T,t=>t.men,"kitchen").id==="c"&&plainVideo([T[0]],()=>true,"kitchen")===null,"a plain video in the place she named");}
console.log(n+" checks passed");
