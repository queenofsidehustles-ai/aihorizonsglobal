"use strict";
// Isolated UI and approval tests. Every provider operation is mocked or forbidden.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),path=require("node:path");
const html=fs.readFileSync(path.join(__dirname,"../../hq/index.html"),"utf8"),source=fs.readFileSync(path.join(__dirname,"../../hq/world/inline-voice.js"),"utf8");
class E {
 constructor(tag,cls,text){this.tag=tag;this.className=cls;this.textContent=text||"";this.children=[];this.style={};this.dataset={};this.attrs={};this.isConnected=true;}
 append(...xs){for(const x of xs){this.children.push(x);if(x instanceof E)x.parentNode=this;}}
 replaceChildren(...xs){this.children=[];this.append(...xs);}
 setAttribute(k,v){this.attrs[k]=v;}
 remove(){this.isConnected=false;if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(x=>x!==this);}
 focus(){}
}
const flat=x=>[x,...x.children.filter(y=>y instanceof E).flatMap(flat)],find=(h,t)=>flat(h).find(n=>n.textContent===t),field=(h,label)=>flat(h).find(n=>n.attrs["aria-label"]===label),settle=()=>new Promise(r=>setImmediate(r));
const part=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert(i>=0&&j>i);return html.slice(i,j);};
let requests=[],silent=[],copied=[],notes=[],paidStarts=0,timers=0,clock=1000,active=true;
const body=new E("body"),context={document:{createElement:t=>new E(t),body,activeElement:null,addEventListener(){},removeEventListener(){}},el:(...xs)=>new E(...xs),$:id=>flat(body).find(n=>n.id===id),
 walPays:()=>true,walFmt:String,wal:{balance:438},freeGptWay:()=>true,toast:t=>notes.push(t),Date:{now:()=>clock},setTimeout:(f,ms)=>ms===12000?1:f(),clearTimeout(){},setInterval:()=>{timers++;},clearInterval(){},kieKeyGet:()=>true,
 payFor:async()=>({who:"Auntie Lux",what:"Make a 5-second clip",price:"about 31 credits",reserve:62}),mkId:()=>"mock-only",mkCall:async()=>{paidStarts++;return {ok:true,job_id:"mock-only"};},mkWait:async()=>({url:"mock",path:"mock"}),curPane:"scenes",mkOk(){},mkRefresh(){}};
vm.createContext(context);
vm.runInContext(source,context);vm.runInContext(part("let payOpen=false;","const payName="),context);vm.runInContext(part("async function mkRun(","// Did it start?"),context);
const host=new E("div"),picture={id:"p",picture_path:"user/p",video_path:""};
const opts=(host,picture,extra={})=>({host,owner:"user",character:{id:"lux"},picture,simpleMotion:true,still:()=>active,client:{functions:{invoke:async(name,{body})=>{requests.push(body.action);assert.equal(body.action,"inline_status");return {data:{enabled:true,run:null}};}}},silentLabel:()=>"Review video cost · about 31 credits",silent:async motion=>{silent.push(motion);return false;},copyMotion:(motion,b)=>copied.push(motion),motionRisk:t=>t==="Spin",...extra});
(async()=>{
 context.DCInlineVoice.mount(opts(host,picture));await settle();
 assert.deepEqual(requests,["inline_status"]);assert(find(host,"Make a video without speaking"));assert(find(host,"5 seconds · no voice or sound. Your picture stays saved."));
 assert(!field(host,"What should they say?"));assert(!field(host,"What do they say? (optional)"));assert(field(host,"How should they move?").value.includes("Natural small movement"));assert.equal(silent.length,0);
 find(host,"Small wave").onclick();assert.equal(field(host,"How should they move?").value,"Small wave");find(host,"Copy movement prompt").onclick();assert.deepEqual(copied,["Small wave"]);assert.equal(silent.length,0);
 find(host,"I want them to speak").onclick();assert(field(host,"What should they say?"));assert(!find(host,"Review video cost · about 31 credits"));field(host,"What should they say?").value="Hello friends";field(host,"What should they say?").oninput();
 find(host,"Movement only (no speaking)").onclick();assert(!field(host,"What should they say?"));assert(find(host,"Review video cost · about 31 credits"));find(host,"I want them to speak").onclick();assert.equal(field(host,"What should they say?").value,"Hello friends");find(host,"Movement only (no speaking)").onclick();
 const b=find(host,"Review video cost · about 31 credits");await b.onclick();assert.deepEqual(silent,["Small wave"]);assert(find(host,"Review video cost · about 31 credits"));
 // Existing video cannot be overwritten by movement-only CTA.
 const saved=new E("div");context.DCInlineVoice.mount(opts(saved,{...picture,id:"saved",video_path:"keep"}));await settle();assert(!find(saved,"Review video cost · about 31 credits"));assert(find(saved,"This picture already has a saved video. Use a different picture for another movement-only video."));
 // Existing saved-voice project resumes instead of replacing it.
 const resume=new E("div"),run={id:"r",inline_mode:true,portrait_id:"resume",state:"working",script:"Saved script",voice:{name:"Saved voice"}};
 context.DCInlineVoice.mount(opts(resume,{...picture,id:"resume"},{client:{functions:{invoke:async()=>({data:{enabled:true,run}})}}}));await settle();assert(find(resume,"Saved script"));assert(find(resume,"Check progress"));assert(!find(resume,"Review video cost · about 31 credits"));
 // Non-preview UI unaffected.
 const old=new E("div");context.DCInlineVoice.mount(opts(old,{...picture,id:"old"},{simpleMotion:false}));await settle();assert(field(old,"What do they say? (optional)"));assert(field(old,"What do they do? (optional)"));assert(!find(old,"I want them to speak"));assert(!find(old,"Copy movement prompt"));
 // Actual mkRun approval: no provider start on open, no countdown and explicit cancellation.
 const args={mode:"move",shoot_id:"p",engine:"lite",seconds:5,motion:"Small wave",confirm:true,videoReview:true,quiet:true,reviewStill:()=>active};
 const q=context.mkRun(args,()=>{});await settle();assert(find(body,"Review video cost"));assert(find(body,"Estimated video cost"));assert(find(body,"Credits held until finished"));assert.equal(context.$("payCost").textContent,"about 31 credits");assert.equal(context.$("payReserve").textContent,"62 credits");assert(find(body,"One 5-second video with movement only, no voice or sound. Your existing picture stays saved. Nothing starts until you approve."));assert.equal(context.$("payGo").textContent,"Yes, make my video · about 31 credits");assert.equal(paidStarts,0);assert.equal(timers,0);assert(!find(body,"💬 Rather not spend credits? Do it free in ChatGPT →"));context.$("payNo").onclick();assert.equal(await q,null);assert.equal(paidStarts,0);
 context.wal.balance=61;const short=context.mkRun(args,()=>{});await settle();assert(context.$("payGo").disabled);context.$("payNo").onclick();await short;assert.equal(paidStarts,0);
 context.wal.balance=438;const stale=context.mkRun(args,()=>{});await settle();active=false;clock+=1000;context.$("payGo").onclick();assert.equal(await stale,null);assert.equal(paidStarts,0);
 active=true;const mock=context.mkRun(args,()=>{});await settle();clock+=1000;context.$("payGo").onclick();assert.equal((await mock).url,"mock");assert.equal(paidStarts,1);
 assert(html.includes("simpleTalk=!IS_LIVE&&ccLeanOn(),simpleMotion=simpleTalk"));assert(html.includes("latest.picture_path!==x.picture_path"));assert(html.includes("if(latest.video_path)throw"));assert(html.includes("videoReview, reviewStill, ...send"));
 console.log("PASS movement-only defaults, copy without spending, retained talking words, previous clip and voice recovery, original UI, explicit cost/hold, cancel/insufficient balance, stale account, single mocked approval");
})().catch(e=>{console.error(e);process.exit(1);});
