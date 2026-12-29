// Test-preview flow. Every provider and server operation is mocked. No credentials or network.
"use strict";
const {readFileSync}=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
class E {
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.dataset={};this.attrs={};this.isConnected=true;this.value="";}
 append(...v){this.children.push(...v);} replaceChildren(...v){this.children=v;}
 setAttribute(k,v){this.attrs[k]=v;} addEventListener(k,f){this["event_"+k]=f;}
 play(){return Promise.resolve();}
}
const code=readFileSync(require("node:path").join(__dirname,"../../hq/world/inline-voice.js"),"utf8");
const flush=()=>new Promise(r=>setImmediate(r));
const voice={voice:"Kore",provider:"google",model:"gemini-3.8-flash-tts"};
let num=0;
function setup({saved=voice,voiceKey="fake-key",blocked=false,open=null,state=null,payment="credits"}={}){
 const host=new E("div"),calls=[],tts=[],silent=[],picked=[],notified=[];let run=state,current=true,pay=payment;
 const ctx={document:{createElement:t=>new E(t)},Date,Map,Promise,setTimeout,clearTimeout,confirm:()=>true,
  DCVoiceAudio:{synthesize:async(...a)=>{tts.push(a);return "mock-exact-wav";}},
  DCVoiceUI:{keySetup:(v,setKey,redraw)=>{const b=new E("button");b.textContent="Save voice key";b.onclick=()=>{setKey(v,"fake-key");redraw()};return b;}}};
 vm.createContext(ctx);vm.runInContext(code,ctx);
 const opts={owner:"u"+(++num),character:{id:"c"},picture:{id:"p"},host,still:()=>current,hearLabel:"Hear her",motion:"Gentle swim",
  getVoiceKey:()=>voiceKey,setVoiceKey:(v,k)=>{voiceKey=k;},getPayment:()=>({payment:pay}),silentLabel:()=>"Make my video · about 15 credits",
  silent:async m=>{silent.push(m);return true;},chooseVoice:cb=>{picked.push(true);saved=voice;cb();},onDone:async r=>{notified.push(r.id);},
  client:{functions:{invoke:async(name,{body:b})=>{
   assert.equal(name,"studio-voice");assert.equal(b.character_id,"c");assert.equal(b.portrait_id,"p");calls.push(b);
   let extra={};switch(b.action){
   case "status":assert.equal(b.only_active,true);return {data:{enabled:true,run:open}};
   case "cancel":assert.equal(b.accept,true);assert.equal(b.run_id,open.id);blocked=false;return {data:{enabled:true,run:{...open,state:"cancelled"}}};
   case "inline_status":return {data:{enabled:true,character_voice:saved,run,blocked,other_picture:"other",other_inline:true}};
   case "inline_prepare":assert.equal(b.accept,true);run={id:"r",portrait_id:"p",inline_mode:true,state:"draft",script:b.script,motion:b.motion,voice:saved,picture_url:"pic",can_cancel:true};break;
   case "tts_claim":assert.equal(b.accept,true);assert.equal(run.state,"draft");run={...run,state:"tts_starting"};extra.claimed=true;break;
   case "audio":assert.equal(b.wav,"mock-exact-wav");run={...run,state:"audio_ready",audio_url:"audio",duration_ms:18000};break;
   case "inline_quote":run={...run,payment:b.payment,estimate:164,cap:328,quote_id:"quote-"+run.id,quote_until:new Date(Date.now()+600000).toISOString()};break;
   case "inline_film":assert.equal(b.accept,true);assert.equal(b.quote_id,run.quote_id);run={...run,state:"failed"};break;
   case "inline_retry":assert.equal(b.previous_voice_id,run.id);run={...run,id:"retry",state:"audio_ready",quote_id:null};break;
   default:throw Error("Unexpected action "+b.action);
   }return {data:{enabled:true,run,...extra}};
  }}}};
 ctx.DCInlineVoice.mount(opts);
 const nodes=()=>{const a=[];function f(n){if(n instanceof E){a.push(n);n.children.forEach(f);}}f(host);return a;};
 const find=t=>nodes().find(n=>n.textContent===t);
 const input=(label,v)=>{const n=nodes().find(n=>n.attrs["aria-label"]===label);assert(n,label);n.value=v;n.oninput();};
 const tap=async t=>{const n=find(t);assert(n,t);assert(!n.disabled,t+" disabled");await n.onclick();await flush();};
 return {opts,host,calls,tts,silent,picked,notified,find,nodes,input,tap,detach:()=>{current=false;}};
}
(async()=>{
 let a=setup();await flush();
 assert.deepEqual(a.calls.map(x=>x.action),["inline_status"]);assert.equal(a.tts.length,0);
 await a.tap("Make my video · about 15 credits");assert.deepEqual(a.silent,["Gentle swim"]);assert.equal(a.tts.length,0);
 a.input("What do they say? (optional)","word ".repeat(61));assert(!a.find("Hear her"));assert.equal(a.tts.length,0);
 a.input("What do they say? (optional)","Hello from the pool.");
 await a.tap("Hear her");assert.equal(a.tts.length,1);assert.deepEqual(a.calls.map(x=>x.action),["inline_status","inline_prepare","tts_claim","audio","inline_quote"]);assert.equal(a.calls[1].motion,"Gentle swim");
 const film=a.find("Make my video · up to 328 credits");assert(film.disabled);assert.equal(a.calls.filter(x=>x.action==="inline_film").length,0);
 a.nodes().find(n=>n.tag==="audio").onended();assert(!film.disabled);await a.tap("Make my video · up to 328 credits");
 assert.equal(a.calls.filter(x=>x.action==="inline_film").length,1);assert(a.find("Use saved recording again"));assert.equal(a.tts.length,1);
 await a.tap("Use saved recording again");assert.equal(a.tts.length,1);assert.equal(a.calls.at(-1).action,"inline_quote");assert(a.find("Make my video · up to 328 credits").disabled);
 a=setup({saved:null});await flush();a.input("What do they say? (optional)","Hello there.");assert(a.find("Choose a voice"));await a.tap("Choose a voice");assert.equal(a.picked.length,1);assert(a.find("Hear her"));assert.equal(a.tts.length,0);
 a=setup({voiceKey:""});await flush();a.input("What do they say? (optional)","Hello there.");assert(a.find("Save voice key"));await a.tap("Save voice key");assert(a.find("Hear her"));assert.equal(a.tts.length,0);
 a=setup({blocked:true});await flush();a.input("What do they say? (optional)","Hello there.");assert(a.find("Open that picture"));assert(!a.find("Hear her"));assert(!a.find("Set that one aside and use this picture"));
 const old={id:"old",portrait_id:"other",inline_mode:true,state:"audio_ready",script:"This cloth is a work of art.",audio_url:"x",picture_url:"y",can_cancel:true};
 a=setup({blocked:true,open:old});await flush();a.input("What do they say? (optional)","Baby, you see this pool?");assert(a.find("Go finish that one instead"));assert(!a.calls.some(x=>x.action==="cancel"));
 await a.tap("Set that one aside and use this picture");assert.equal(a.calls.filter(x=>x.action==="cancel").length,1);assert(a.find("Hear her"));assert.equal(a.tts.length,0);await a.tap("Hear her");assert.equal(a.calls.find(x=>x.action==="inline_prepare").script,"Baby, you see this pool?");
 for(const st of ["starting","working","uncertain","tts_starting"]){a=setup({blocked:true,open:{...old,state:st,can_cancel:st==="uncertain"}});await flush();a.input("What do they say? (optional)","Hello there.");assert(!a.find("Set that one aside and use this picture"));assert(a.find("Check again"));assert(!a.find("Hear her"));}
 a=setup();await flush();a.input("What do they say? (optional)","Hello there.");a.detach();await a.tap("Hear her");assert.equal(a.tts.length,0);assert.equal(a.calls.length,1);
 console.log("PASS inline picture voice: no spend on open, silent path, long lines, same picture + voice, explicit listening and quoted filming, failed video reuse, missing voice/key, and account isolation");
})().catch(e=>{console.error(e);process.exitCode=1;});
