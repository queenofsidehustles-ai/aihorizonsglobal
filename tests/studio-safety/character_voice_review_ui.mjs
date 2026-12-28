// Minimal isolated UI-contract fixture. No browser/provider or cloud operations.
import assert from "node:assert/strict";
import fs from "node:fs";
class Node {
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.dataset={};this.isConnected=true;this.attrs={};this.textContent="";}
 append(...xs){this.children.push(...xs);}
 replaceChildren(...xs){this.children=xs;}
 setAttribute(k,v){this.attrs[k]=v;}
}
globalThis.document={createElement:tag=>new Node(tag)};
globalThis.confirm=()=>true;globalThis.alert=()=>{};
await import("../../hq/world/voice-ui.js");
await import("../../hq/world/influencer-ui.js");
const V={voice:"Kore",model:"gemini-3.8-flash-tts",age:"Adult"},C={id:"c",name:"Anne"},u="user",script="One helpful tip.";
const settle=()=>new Promise(r=>setTimeout(r,0));
const nodes=h=>[h,...h.children.flatMap(n=>typeof n==="object"?nodes(n):[])];
const find=(h,t)=>nodes(h).find(n=>n.textContent===t);
let count=0;const ok=(v,msg)=>{assert.ok(v,msg);console.log("PASS",msg);count++;};
const opts=host=>({host,owner:u,character:{...C},still:()=>true,chooseVoice:()=>{throw Error("unexpected voice replacement");},getVoiceKey:()=>"",setVoiceKey:()=>{},getPayment:()=>({payment:"credits"}),getPortrait:()=>null,getScript:()=>script});
const host=new Node("div");let req=[];
DCVoiceUI.mount({...opts(host),client:{functions:{invoke:async(name,{body})=>{req.push(body);return {data:{enabled:true,run:null,character_voice:V}};}}}});
await settle();
ok(find(host,"Saved voice: Kore")&&!find(host,"Choose a voice"),"My Voice loads server's saved profile even if cast payload omitted voice");
ok(req.length===1&&req[0].action==="status","opening saved voice never changes it or pays");
const h2=new Node("div"),c2={id:"i",name:"Anne"};
DCInfluencer.mount({...opts(h2),character:c2,activity:{id:"world-today-s-lesson",t:"Today's lesson"},initial:{enabled:true,project:null,character_voice:V},
 client:{rpc:async()=>({data:{slots:[]}}),functions:{invoke:async()=>{throw Error("unexpected paid request");}}},openWorld:()=>{},writeScript:async()=>script});
await settle();
ok(find(h2,"Kore")&&!find(h2,"Choose Anne’s voice")&&find(h2,"Change saved voice"),"Tap & Go displays saved voice without forcing replacement");
const run={id:"v1",voice:V,script,state:"failed",portrait_id:"portrait",picture_url:"picture",audio_url:"wav",duration_ms:2000};
let retry;
const h3=new Node("div");
DCVoiceUI.mount({...opts(h3),character:{id:"j",name:"Anne"},lockedRunId:"v1",getPortrait:()=>run.portrait_id,onRetry:async data=>{retry=data;},
 client:{functions:{invoke:async()=>({data:{enabled:true,run}})}}});
await settle();
ok(find(h3,"Your paid picture is saved. Try again without buying another picture."),"failed linked film visibly preserves paid image");
await find(h3,"Use the saved recording again").onclick();
ok(retry.reuse_audio===true&&retry.script===script&&retry.previous_voice_id==="v1"&&retry.accept===true,"explicit reuse sends exact old recording and script");
const t=nodes(h3).find(n=>n.attrs["aria-label"]==="Shorten or edit the script before recording again");t.value="Shorter.";t.oninput();await find(h3,"Keep picture · record again").onclick();
ok(retry.reuse_audio===false&&retry.script==="Shorter.","edited retry requests a distinct recording, not a new portrait");
let keySaved;const k=DCVoiceUI.keySetup(V,(v,key)=>{keySaved={v,key}},()=>{});const inp=nodes(k).find(n=>n.tag==="input");inp.value="mock-test-key-1234567890";find(k,"Save voice key").onclick();
ok(keySaved.v===V&&keySaved.key==="mock-test-key-1234567890"&&inp.value==="","local provider key setup preserves voice identity");
const patch=fs.readFileSync(new URL("../../hq/world/critical-review-integration.patch",import.meta.url),"utf8");ok(patch.includes("status,sheet_path,face_path,updated_at,voice")&&patch.includes("face_path,engine,updated_at,voice"),"both cast projections include voice");
console.log(count+" critical review UI checks passed");
