"use strict";
// Actual client result and price approval functions, in isolated fake DOM; no network.
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const html=fs.readFileSync(path.join(__dirname,"../../hq/index.html"),"utf8");
const part=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert(i>=0&&j>i);return html.slice(i,j);};
class E {
 constructor(tag,cls,text){this.tagName=tag.toUpperCase();this.cls=cls;this.textContent=text||"";this.children=[];this.style={};this.attrs={};this.isConnected=true;this.open=false;}
 append(...xs){for(const x of xs){this.children.push(x);if(x instanceof E)x.parentNode=this;}}
 setAttribute(k,v){this.attrs[k]=v;}
 get firstElementChild(){return this.children.find(x=>x instanceof E);}
 focus(){}
 remove(){this.isConnected=false;if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(x=>x!==this);}
}
const flat=x=>[x,...x.children.filter(y=>y instanceof E).flatMap(flat)];
const get=(root,id)=>flat(root).find(x=>x.id===id);
const byText=(root,t)=>flat(root).find(x=>x.textContent===t);
let body=new E("body"),paidStarts=0,downloads=[],notes=[],timers=0,filmKind="details",saved={id:"p",character_id:"lux",picture_path:"member/p.jpg",video_path:""};
const context={el:(...args)=>new E(...args),document:{body,activeElement:null,addEventListener(){},removeEventListener(){}},$:id=>get(body,id),Date:{now:()=>1000},setTimeout:f=>f(),setInterval:()=>{timers++;},clearInterval(){},
 walPays:()=>true,walFmt:String,wal:{balance:438},freeGptWay:()=>false,toast:t=>notes.push(t),
 me:{id:"member"},CREATE_CONTENT:{captionGoal:()=>""},sb:{from:()=>({select(){return this;},eq(){return this;},maybeSingle:async()=>({data:saved})})},
 goLink:t=>new E("a",null,t),mkCost:()=> "8 credits",saveFile:p=>downloads.push(p),shootUrl:async()=> "mock",
 ccFilmBox:()=>{const e=new E(filmKind);if(filmKind==="details")e.append(new E("summary",null,"Make it move"));return e;},
 mkMoveBox:()=>new E("details"),kieKeyGet:()=>true,payFor:async()=>({who:"Auntie Lux",what:"Make a picture",price:"about 8 credits",reserve:16}),
 mkCall:async()=>{paidStarts++;throw Error("No generation allowed in this fixture");}};
vm.createContext(context);
vm.runInContext(part("let payOpen=false;","const payName="),context);
vm.runInContext(part("async function mkRun(","// Did it start?"),context);
vm.runInContext(part("function ccPostActions(","// 🛍️ UGC Brief"),context);
(async()=>{
 const requested=context.mkRun({mode:"scene",confirm:true,pictureReview:true},()=>{});
 await new Promise(r=>setImmediate(r));
 assert(byText(body,"Review picture cost"));
 assert(byText(body,"Estimated picture cost"));
 assert.equal(get(body,"payCost").textContent,"about 8 credits");
 assert(byText(body,"Credits held until finished"));
 assert.equal(get(body,"payReserve").textContent,"16 credits");
 assert(byText(body,"This makes one picture, not a video. Nothing starts until you approve."));
 assert.equal(get(body,"payGo").textContent,"Yes, make my picture · about 8 credits");
 assert.equal(paidStarts,0);assert.equal(timers,0);
 get(body,"payNo").onclick();assert.equal(await requested,null);assert.equal(paidStarts,0);assert(notes.includes("Canceled ✓ Nothing was spent."));
 // The reserve is still enforced.
 context.wal.balance=15;
 const blocked=context.payHold({pictureReview:true,bulk:true,price:"about 8 credits",reserve:16});assert(get(body,"payGo").disabled);get(body,"payNo").onclick();assert.equal(await blocked,false);
 // Other flows keep their original payment wording.
 context.wal.balance=438;
 const legacy=context.payHold({bulk:true,price:"about 8 credits",reserve:16});assert(byText(body,"Estimated charge"));assert(byText(body,"Temporarily reserved"));get(body,"payNo").onclick();await legacy;
 // Existing actual saved picture, both video control implementations.
 const L={creative:true,pictureOnly:true,uid:"member",character_id:"lux",shoot_id:"p",title:"Coffee",url:"mock"};
 for(const kind of ["details","div"]){
   filmKind=kind;const out=new E("div");await context.sbShowResult(out,L);
   assert(byText(out,"Your picture is ready!"));assert(byText(out,"My creations →"));
   const video=flat(out).find(x=>x.tagName==="DETAILS");assert(video&&!video.open);assert(byText(video,"Make it move (optional)"));
   const download=byText(out,"Download my picture");assert(download);download.onclick();assert.equal(downloads.at(-1),"member/p.jpg");
 }
 // Original explicit-video path stays open and keeps original labels.
 filmKind="details";const out=new E("div");await context.sbShowResult(out,{...L,pictureOnly:false});
 assert(byText(out,"Your picture"));assert(byText(out,"Save picture"));assert(flat(out).find(x=>x.tagName==="DETAILS").open);
 assert.equal(paidStarts,0);
 console.log("PASS picture-only approval wording, unchanged quote/hold, cancellation and insufficient balance, no auto start, saved-picture download, lazy optional video, original video route");
})().catch(e=>{console.error(e);process.exit(1);});
