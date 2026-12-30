"use strict";
// Pure client-state fixtures. No network, paid provider calls, or real account.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
class E {
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.dataset={};this.attrs={};this.isConnected=true;this.textContent="";this.open=false;}
 append(...xs){this.children.push(...xs);for(const x of xs)if(x instanceof E)x.parentNode=this;}
 replaceChildren(...xs){this.children=[];this.append(...xs);}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(k,fn){this["event_"+k]=fn;}
 focus(){} remove(){this.parentNode.children=this.parentNode.children.filter(x=>x!==this);}
 play(){return Promise.resolve();}
}
const flat=h=>[h,...h.children.filter(x=>x instanceof E).flatMap(flat)],find=(h,t)=>flat(h).find(n=>n.textContent===t),field=(h,label)=>flat(h).find(n=>n.attrs["aria-label"]===label),settle=()=>new Promise(r=>setImmediate(r));
const ctx={document:{createElement:t=>new E(t)},IS_LIVE:false,navigator:{clipboard:{writeText:async t=>{clipboard=t;}}},confirm:()=>true,alert(){},setTimeout:()=>1,clearTimeout(){},Date};
let clipboard="",requests=[],tts=0,films=0,recordKey="",pause=0,writer=0,pictures=0,chosen=0;
ctx.DCVoiceAudio={synthesize:async()=>{tts++;return "mock-wav";}};
vm.createContext(ctx);for(const f of ["voice-ui.js","influencer-ui.js","inline-voice.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../../hq/world/",f),"utf8"),ctx);
const V={name:"Kore",voice:"Kore",provider:"google",model:"gemini-3.8-flash-tts"},C={id:"lux",name:"Auntie Lux"},script="Start small. Choose one idea today.",base={id:"run",inline_mode:true,portrait_id:"p",state:"draft",script,voice:V,picture_url:"mock-pic",can_cancel:true},quoted={...base,state:"quoted",audio_url:"mock-audio",payment:"credits",estimate:50,cap:90,quote_id:"q",quote_until:new Date(Date.now()+600000).toISOString()};
let current=base;
const client={functions:{invoke:async(name,{body})=>{requests.push(body.action);assert.equal(name,"studio-voice");switch(body.action){
case "inline_status":return {data:{enabled:true,character_voice:V,run:null}};
case "inline_prepare":assert.equal(body.script,script);assert(body.accept);current=base;break;
case "tts_claim":assert(body.accept);current={...base,state:"tts_starting"};return {data:{enabled:true,run:current,claimed:true}};
case "audio":assert.equal(body.wav,"mock-wav");current={...base,state:"audio_ready",audio_url:"mock-audio"};break;
case "inline_quote":current=quoted;break;
case "inline_film":assert.equal(body.quote_id,"q");assert(body.accept);films++;current={...quoted,state:"done",video_url:"mock-video"};break;
default:throw Error("Unexpected "+body.action);
}return {data:{enabled:true,run:current}};}}};
const h=new E("div");
const opts={host:h,owner:"member",character:C,picture:{id:"p",picture_path:"mock"},simpleMotion:true,simpleTalk:true,still:()=>true,client,getVoiceKey:()=>recordKey,setVoiceKey:()=>{},getPayment:()=>({payment:"credits"}),chooseVoice:()=>{chosen++;},onPause:()=>{pause++;},silentLabel:()=>"Review video cost",silent:async()=>{throw Error("silent not requested");}};
(async()=>{
 const controller=ctx.DCInlineVoice.mount(opts);await settle();assert.deepEqual(requests,["inline_status"]);assert.equal(tts,0);
 controller.showTalking();assert(find(h,"Saved voice: Kore"));assert(find(h,"Movement (optional)").parentNode.open===false);
 assert(find(h,"0/60 words · up to 400 characters. Aim for 35–45 words."));await find(h,"Copy ChatGPT script prompt").onclick();assert(clipboard.includes("Auntie Lux")&&clipboard.includes("signature greeting"));assert.equal(requests.length,1);
 const f=field(h,"What should they say?");f.value=script;f.oninput();assert(find(h,"Your saved voice is ready. Connect your Google voice account on this device to record. No recording has started."));assert(!find(h,"Record voice · hear it first"));assert.equal(chosen,0);
 recordKey="mock";ctx.DCInlineVoice.mount(opts);await settle();const record=find(h,"Record voice · hear it first");assert(record);assert(find(h,"Recording only · your Google account may charge. No Molew Studio video credits yet. You'll approve the video cost after listening."));
 await record.onclick();assert.equal(tts,1);assert.equal(films,0);assert.deepEqual(requests,["inline_status","inline_prepare","tts_claim","audio","inline_quote"]);
 const approve=find(h,"Approve video · up to 90 credits");assert(approve.disabled);assert(find(h,"Estimated video cost: 50 credits. You need 90 available to start; that is a temporary hold, not a second charge. Unused credits come back."));
 find(h,"Not now — keep my recording").onclick();assert.equal(pause,1);assert.equal(films,0);
 await approve.onclick();assert.equal(films,0);const audio=flat(h).find(n=>n.tag==="audio");audio.onended();const go=find(h,"Approve video · up to 90 credits");assert(!go.disabled);await go.onclick();assert.equal(films,1);assert.equal(tts,1);assert(find(h,"Your talking video is ready!"));
 // Existing My World form, saved room, saved voice, local copy without writer or picture requests.
 const world=new E("div"),wc={...C,id:"world",voice:V};
 ctx.DCInfluencer.mount({host:world,owner:"member",character:wc,activity:{id:"world-today-s-lesson",t:"Today's lesson"},initial:{enabled:true,project:null,character_voice:V},still:()=>true,
 client:{rpc:async()=>({data:{slots:[{active:true,slot:"podcast_room",approved:{id:"room",path:"mock"}}]}}),storage:{from:()=>({createSignedUrl:async()=>({data:{signedUrl:"mock"}})})},functions:{invoke:async()=>{pictures++;throw Error("not allowed");}}},
 openWorld(){},chooseVoice:()=>{chosen++;},getVoiceKey:()=>"mock",getPayment:()=>({payment:"credits"}),writeScript:async()=>{writer++;return {text:script}},chatPicture:async()=>{throw Error("not allowed");},picturePrice:()=> "about 8 credits"});
 await settle();assert(find(world,"Location: Podcast room (change if you like)").parentNode.open===false);assert(find(world,"Help me write a script").parentNode.open===false);assert(field(world,"Your script"));assert(find(world,"Saved voice: Kore"));assert(find(world,"Change voice (optional)").parentNode.open===false);
 const w=field(world,"Your script");w.value=script;w.oninput();await find(world,"Copy ChatGPT script prompt").onclick();assert(clipboard.includes("Today's")||clipboard.includes("practical tip"));assert.equal(writer,0);assert.equal(pictures,0);assert.equal(chosen,0);
 // Linked voice price uses same quote and separate approval; no duplicated get-price button.
 const linked=new E("div"),linkedRun={...quoted,id:"linked",inline_mode:false,portrait_id:"portrait"};
 let actions=[];
 ctx.DCVoiceUI.mount({host:linked,simpleTalk:true,owner:"member",character:{...C,id:"linked"},lockedRunId:"linked",still:()=>true,getPortrait:()=>"portrait",getScript:()=>script,getVoiceKey:()=>"mock",getPayment:()=>({payment:"credits"}),client:{functions:{invoke:async(name,{body})=>{actions.push(body.action);return {data:{enabled:true,run:linkedRun}};}}}});
 await settle();assert.deepEqual(actions,["view"]);assert(find(linked,"Approve video · up to 90 credits"));assert(find(linked,"Need to refresh the price?").parentNode.open===false);assert(!find(linked,"Get filming price"));assert.equal(tts,1);assert.equal(films,1);
 console.log("PASS saved voice upfront, optional movement/voice change, word count, free prompt, missing key safety, explicit mocked record/quote/listen/film, pause, saved room, linked price, no real provider calls");
})().catch(e=>{console.error(e);process.exit(1)});
