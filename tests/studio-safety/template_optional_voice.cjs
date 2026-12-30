"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const dir=path.resolve(__dirname,"../.."),src=fs.readFileSync(dir+"/hq/ready/ready.js","utf8");
const part=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
class E {
 constructor(tag,cls,text){this.tag=tag;this.cls=cls;this.textContent=text||"";this.children=[];this.dataset={};this.style={};this.attrs={};this.isConnected=true;}
 append(...xs){this.children.push(...xs)} replaceChildren(...xs){this.children=xs}
 setAttribute(k,v){this.attrs[k]=v}
}
const all=e=>[e,...e.children.filter(c=>c instanceof E).flatMap(all)];
let writes=0,recordings=0,opened=0,changes=[],copied=[],live=true,pendingResolve;
const storage=new Map(), star={id:"char",name:"Ann",lock:"realistic"},m={id:"car-review",t:"In the Car Review",product:1,d:"Parked car, show your product."};
const ctx={el:(...v)=>new E(...v),ls:{get:(k,d)=>storage.get(k)??d,set:(k,v)=>{storage.set(k,v);return true;}},me:{id:"owner"},isToon:()=>false,isKidToon:()=>false,
  scriptFor:()=>async prompt=>{writes++;assert.match(prompt,/In the Car Review/);assert.match(prompt,/Do not invent product claims/);return await new Promise(resolve=>pendingResolve=resolve);},
  productClaimProblem:t=>/miracle cure/i.test(t)?"Unsupported claim":"",copyText:t=>copied.push(t),DC_CREATIVE:{realismPrompt:s=>s},
  inlineMoveBox:(row,opts,st)=>{assert.equal(row.id,"approved");assert.equal(st.id,star.id);assert.equal(opts.words,"My approved words.");assert.equal(opts.validateWords("miracle cure"),"Unsupported claim");assert.equal(opts.still(),true);opened++;const el=new E("details");el.startTalking=()=>{};return el;}};
vm.createContext(ctx);vm.runInContext(part("const speechModes=","const productPictureKey="),ctx);ctx.m=m;ctx.star=star;
const host=new E("div");ctx.host=host;ctx.still=()=>live;ctx.change=x=>changes.push(x);
const render=how=>{host.replaceChildren();ctx.how=how;vm.runInContext('speechChoices({host,m,star,sayKey:"k",how,change,still,product:()=>({title:"Lip gloss"})})',ctx);};
const button=s=>all(host).find(e=>e.tag==="button"&&e.textContent===s);
(async()=>{
 render("none");assert.deepEqual(all(host).filter(e=>e.dataset.say).map(e=>e.textContent),["No talking","Add a voiceover","Talk to the camera"]);assert.equal(all(host).filter(e=>e.tag==="textarea").length,0);assert.equal(writes,0);
 button("Add a voiceover").onclick();assert.deepEqual(changes,["voice"]);assert.equal(writes,0);
 render("voice");const script=all(host).find(e=>e.attrs["aria-label"]==="Your script");
 script.value="My approved words.";script.oninput();assert.equal(storage.get("k").script,"My approved words.");
 button("Copy script").onclick();assert.equal(copied.at(-1),"My approved words.");button("Copy ChatGPT script prompt").onclick();assert.match(copied.at(-1),/Lip gloss/);assert.equal(writes,0);
 button("Help me write").onclick();assert.equal(writes,1);script.value="Edited while waiting.";script.oninput();pendingResolve({text:"AI suggestion"});await new Promise(r=>setImmediate(r));assert.equal(storage.get("k").script,"Edited while waiting.");
 button("Help me write").onclick();pendingResolve({text:"A miracle cure"});await new Promise(r=>setImmediate(r));assert.equal(storage.get("k").script,"Edited while waiting.");
 render("talk");const input=all(host).find(e=>e.attrs["aria-label"]==="Your script");input.value="My approved words.";input.oninput();ctx.row={id:"approved"};vm.runInContext('mountTemplateTalking(host,{m,star,row,sayKey:"k",still})',ctx);assert.equal(opened,1);assert.equal(recordings,0);
 live=false;vm.runInContext('mountTemplateTalking(host,{m,star,row,sayKey:"k",still})',ctx);assert.equal(opened,1);
 assert(src.includes('if(simple&&sayHow==="talk"&&!usesWorldTalking&&!n)'));assert(src.includes('if(!got?.ok||!got.storage_verified||!got.creation_id)'));assert(src.includes('const id=ls.get(memo,null)||crypto.randomUUID()'));assert(src.includes('if(how==="voice")q=q.ilike("title","Signature Lip Combo%")'));
 console.log("PASS optional speaking for silent/voice/talk, script typing and copy free, stale AI response rejected, claim guard, verified talking source and premium video selection");
})().catch(e=>{console.error(e);process.exit(1)});
