// Test UI contracts with a fake DOM and fake edge; no browser keys or provider calls.
import assert from "node:assert/strict";
import fs from "node:fs";
class Node{
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.dataset={};this.attrs={};this.isConnected=true;this.textContent="";}
 append(...xs){this.children.push(...xs);}
 replaceChildren(...xs){this.children.forEach(x=>{if(x instanceof Node)x.isConnected=false});this.children=xs;}
 setAttribute(k,v){this.attrs[k]=v;}
}
globalThis.window=globalThis;globalThis.document={createElement:t=>new Node(t)};globalThis.alert=()=>{};globalThis.confirm=()=>{throw Error("Unexpected redundant confirmation")};
await import("../../hq/world/tapgo.js");await import("../../hq/world/voice-ui.js");await import("../../hq/world/influencer-ui.js");await import("../../hq/world/voice-audio.js");
let n=0;const ok=(x,m)=>{assert.ok(x,m);console.log("PASS "+m);n++};
const flush=()=>new Promise(r=>setTimeout(r,0));
const nodes=h=>[h,...h.children.flatMap(x=>x instanceof Node?nodes(x):[])],find=(h,t)=>nodes(h).find(x=>x.textContent===t);
const legacy={id:"legacy"},world={id:"world-content-before-coffee",worldActivity:true};globalThis.DCWorldActivities=[world];
const R={list:[legacy,world],cats:[]};let resolve,active=true;const delayed=new Promise(r=>resolve=r);
const pending=DCWorldTapGo.sync(R,{functions:{invoke:()=>delayed}},()=>active);
ok(R.list.length===1&&R.list[0]===legacy,"legacy templates available synchronously during pending feature check");
active=false;resolve({data:{world_ready:true}});await pending;
ok(R.list.length===1,"late enabled response after account or page change cannot expose member cards");
await DCWorldTapGo.sync(R,{functions:{invoke:async()=>({data:{world_ready:true}})}},()=>true);
ok(R.list.includes(world)&&R.list.includes(legacy),"eligible member's cards appear without replacing legacy cards");
let oldResolve;const old=DCWorldTapGo.sync(R,{functions:{invoke:()=>new Promise(r=>oldResolve=r)}},()=>true);
await DCWorldTapGo.sync(R,{functions:{invoke:async()=>({data:{world_ready:false}})}},()=>true);
oldResolve({data:{world_ready:true}});await old;ok(!R.list.includes(world),"out-of-order old account response cannot unlock cards");
const patch=fs.readFileSync(new URL("../../hq/world/release-fixes-integration.patch",import.meta.url),"utf8");
ok(patch.includes("const worldCheck=")&&patch.includes("worldCheck.then")&&patch.includes("-  if(window.DCWorldTapGo&&window.DCWorldActivities)await"),"actual integration removes the blocking await");
const voice={voice:"Aoede",model:"gemini-3.8-flash-tts",age:"Adult"},script="Plan three posts before your coffee gets cold.",host=new Node("div");
const person={id:"c1",name:"Ann",voice},calls=[];let run={id:"r1",state:"draft",voice,script,portrait_id:"pic1",picture_url:"fake-picture"},recorded=0;
globalThis.DCVoiceAudio={...DCVoiceAudio,synthesize:async(v,s,k)=>{ok(v===voice&&s===script&&k==="mock-key","only explicitly approved saved voice and exact script are recorded");recorded++;return "fake-wav";}};
const opts={host,owner:"owner1",character:person,still:()=>true,chooseVoice:()=>{},getVoiceKey:()=>"mock-key",getPayment:()=>({payment:"credits"}),getPortrait:()=>run.portrait_id,getScript:()=>script,lockedRunId:run.id,
 client:{functions:{invoke:async(name,{body})=>{calls.push(body);switch(body.action){case "tts_claim":run={...run,state:"tts_starting"};return {data:{enabled:true,run,claimed:true}};case "audio":run={...run,state:"audio_ready",audio_url:"fake",duration_ms:16740};break;case "approve":run={...run,state:"audio_approved"};break;case "quote":run={...run,state:"quoted",payment:"credits",quote_id:"q1",estimate:151,cap:302};break;case "film":run={...run,state:"done",video_url:"fake"};break;}return {data:{enabled:true,run}};}}}};
DCVoiceUI.mount(opts);await flush();ok(recorded===0&&!calls.some(x=>x.action==="tts_claim"),"opening a saved recording draft makes no paid request");
await find(host,"Make my voice recording").onclick();ok(recorded===1&&run.state==="audio_ready","one explicit recording action produces one recording");
await find(host,"I listened — approve and get film price").onclick();ok(run.state==="quoted"&&calls.at(-2).action==="approve"&&calls.at(-1).action==="quote","listening approval gets a free filming quote in one action");
ok(!!find(host,"Estimated 151 Dream Cast credits · maximum 302 credits")&&!calls.some(x=>x.action==="film"),"visible actual quote and maximum before filming");
await find(host,"Film · reserve up to 302 credits").onclick();const film=calls.filter(x=>x.action==="film");
ok(film.length===1&&film[0].accept===true&&film[0].quote_id==="q1","one explicitly priced film action sends exact accepted quote once");
// Combined reviewed picture and recording button: mount gets a one-use consent for its exact run.
const otherHost=new Node("div");run={id:"r2",state:"draft",voice,script,portrait_id:"pic1",picture_url:"fake-picture"};
DCVoiceUI.mount({...opts,host:otherHost,owner:"owner2",lockedRunId:run.id,recordConsentRunId:run.id});await flush();await flush();
ok(recorded===2&&run.state==="audio_ready","combined picture/recording click records exact linked run once");
DCVoiceUI.mount({...opts,host:otherHost,owner:"owner2",lockedRunId:run.id,recordConsentRunId:run.id});await flush();ok(recorded===2,"remount or replay cannot trigger another paid recording");
// Old picker route migrated to tested Interactions helper, avoiding silent storage changes.
const vp=fs.readFileSync(new URL("../../hq/world/voice-picker-successor.patch",import.meta.url),"utf8");
ok(vp.includes('VC_MODEL="gemini-3.8-flash-tts"')&&vp.includes("legacyPlayback")&&vp.includes("updated Google voice engine before saving"),"legacy voice picker uses successor and explicitly reviewed save");
// Real free-crop control: local preview and sliders cannot start or quote a paid job.
const kitchenHost=new Node("div"),cropCalls=[];
const source={id:"kitchen-src",activity:"world-content-before-coffee",activity_label:"Content Before Coffee",state:"portrait_ready",scope_slot:"kitchen",voice,script,picture_url:"mock-png"};
DCInfluencer.mount({host:kitchenHost,owner:"owner3",character:person,activity:{id:source.activity,t:source.activity_label},initial:{project:source},still:()=>true,getVoiceKey:()=>"mock-key",getPayment:()=>{throw Error("No payment needed for crop");},
 client:{functions:{invoke:async(name,{body})=>{cropCalls.push(body);return {data:{enabled:true,project:{...source,id:"kitchen-crop",picture_url:"mock-cropped-png"}}};}}}});
ok(!!find(kitchenHost,"Resume existing video")&&!!find(kitchenHost,"Start new video")&&cropCalls.length===0,"saved activity offers a free explicit resume or start-new choice");
await find(kitchenHost,"Resume existing video").onclick();
ok(!!find(kitchenHost,"Review full-size picture")&&nodes(kitchenHost).some(x=>x.alt==="Full-size talking picture for checking face quality"&&x.src===source.picture_url),"full-size review shows the actual paid portrait without another call");
ok(!!find(kitchenHost,"Bring camera closer · free"),"saved portrait offers free closer framing");
await find(kitchenHost,"Bring camera closer · free").onclick();
const preview=nodes(kitchenHost).find(x=>x.alt==="Preview of the free closer framing");
ok(preview&&cropCalls.length===0&&!find(kitchenHost,"Use picture · make voice recording"),"opening crop is local only and hides recording approval");
const save=find(kitchenHost,"Save this framing · free");
ok(save.disabled===true,"save disabled until preview has loaded");
preview.naturalWidth=768;preview.naturalHeight=1344;preview.onload();
ok(save.disabled===false&&parseFloat(preview.style.width)>125,"actual source dimensions enable exact closer preview");
const zoom=nodes(kitchenHost).find(x=>x.attrs["aria-label"]==="Camera distance");
ok(Number(zoom.max)===150,"only modest closer crop is offered, not the grainy threefold zoom");
zoom.value="300";zoom.oninput();ok(save.disabled&&cropCalls.length===0,"invalid large zoom cannot save or charge");
zoom.value="125";zoom.oninput();
const pan=nodes(kitchenHost).find(x=>x.attrs["aria-label"]==="Move left / right");pan.value="61";pan.oninput();
ok(cropCalls.length===0,"dragging free framing controls never invokes edge or payment");
await save.onclick();
ok(cropCalls.length===1&&cropCalls[0].action==="crop"&&cropCalls[0].project_id===source.id&&cropCalls[0].accept===true&&cropCalls[0].zoom===125&&cropCalls[0].x===61&&cropCalls[0].y===50,"only explicitly saved local framing invokes free crop with exact geometry");
ok(nodes(kitchenHost).some(x=>x.src==="mock-cropped-png")&&!!find(kitchenHost,"Use picture · make voice recording"),"saved child picture becomes the reviewed picture without changing voice");
// The name shown on migration audition and sent to the synthesizer must match.
const nameHost=new Node("div"),nameCharacter={id:"c2",name:"Auntie Lux",voice:{...voice,model:"gemini-3.1-flash-tts-preview"}};
let auditionWords=null;
globalThis.confirm=()=>true;
globalThis.DCVoiceAudio={...DCVoiceAudio,synthesize:async(v,words,key)=>{auditionWords=words;const a=new Uint8Array(144044);a.fill(3,44);return Buffer.from(a).toString("base64");}};
DCInfluencer.mount({host:nameHost,owner:"owner4",character:nameCharacter,activity:{id:"world-content-before-coffee",t:"Content Before Coffee"},initial:{project:null},still:()=>true,getVoiceKey:()=>"mock-key",client:{rpc:async()=>({data:{slots:[]}})}});
await flush();
const exact=nodes(nameHost).find(x=>x.textContent.startsWith("Listen for these exact words: "))?.textContent;
ok(exact?.includes("Hi, I’m Auntie Lux.")&&!exact.includes("I’m Ann."),"voice audition displays selected character’s name");
await find(nameHost,"Hear the updated voice").onclick();
ok(auditionWords===exact?.replace("Listen for these exact words: ",""),"mock recording uses the exact displayed audition words");
console.log(n+" launch UI checks passed");
