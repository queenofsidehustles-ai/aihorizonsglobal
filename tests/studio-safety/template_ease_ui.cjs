"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const root=path.resolve(__dirname,"../.."),source=fs.readFileSync(root+"/hq/ready/ready.js","utf8"),html=fs.readFileSync(root+"/hq/index.html","utf8"),voice=fs.readFileSync(root+"/hq/world/influencer-ui.js","utf8");
const part=(a,b)=>{let i=source.indexOf(a),j=source.indexOf(b,i);assert(i>=0&&j>i);return source.slice(i,j)};
class E{constructor(tag,cls,text){this.tag=tag;this.cls=cls;this.text=text||"";this.children=[];this.style={};this.attrs={};this.dataset={};this.classList={add(){}};}append(...v){this.children.push(...v)}replaceChildren(...v){this.children=v}set innerHTML(v){this.children=[]}setAttribute(k,v){this.attrs[k]=v}querySelectorAll(cls){return flat(this).filter(x=>"."+x.cls===cls)}focus(){}}
const flat=e=>[e,...e.children.filter(c=>c instanceof E).flatMap(flat)];
const data={window:{}};vm.createContext(data);vm.runInContext(fs.readFileSync(root+"/hq/ready/data.js","utf8"),data);vm.runInContext(fs.readFileSync(root+"/hq/world/tapgo-catalog.js","utf8"),data);
const R=data.window.READY;R.list.push(...data.window.DCWorldActivities);
const box=new E("root"),storage=new Map(),ctx={R,IS_LIVE:false,ccLeanOn:()=>true,selectedProduct:()=>null,el:(...x)=>new E(...x),$r:()=>box,ownVideos:()=>{},ls:{get:(k,d)=>storage.get(k)??d,set:(k,v)=>storage.set(k,v)},me:{id:"user"},chars:[],find:"",sampleOf:()=>null,cardPic:()=>"",poster:()=>{},tapped:""};
vm.createContext(ctx);vm.runInContext(part("const productPicturePreview=", "const productPictureKey=")+part("let expandedCount=6","// What the records say"),ctx);
const evalIn=x=>vm.runInContext(x,ctx);
const count=R.list.filter(m=>m.worldActivity&&!m.product).length;
const actualIds=[...voice.slice(voice.indexOf("const speaking={"),voice.indexOf("const AWAY=")).matchAll(/"(world-[^"]+)":/g)].map(m=>m[1]);
assert.equal(count,42);assert.equal(actualIds.length,42);assert.deepEqual(Array.from(R.list.filter(m=>m.worldActivity&&!m.product),m=>m.id).sort(),actualIds.sort());
assert.equal(evalIn('templateSpeech(R.list.find(m=>m.id==="quick-tip"))'),"optional");assert.equal(evalIn('templateSpeech(R.list.find(m=>m.id==="world-today-s-lesson"))'),"optional");assert.equal(evalIn('templateSpeech(R.list.find(m=>m.id==="world-pack-with-me"))'),"optional");
ctx.all();const button=t=>flat(box).find(x=>x.text===t&&x.onclick);
assert(button("Can speak")&&button("No script needed"));button("Can speak").onclick();assert(flat(box).some(x=>x.text===evalIn("templateCatalog().length")+ " matching templates"));assert(flat(box).filter(x=>x.cls==="rd-card").every(x=>evalIn('templateSpeech(templateCatalog().find(m=>m.id==="'+x.href.split("/").at(-1)+'"))')!=="none"));
const q=flat(box).find(x=>x.type==="search");q.value="Today's Lesson";q.oninput();assert(flat(box).some(x=>x.text==="Can speak · optional script"));q.value="";q.oninput();button("No script needed").onclick();assert(flat(box).filter(x=>x.cls==="rd-card").every(x=>evalIn('templateSpeech(templateCatalog().find(m=>m.id==="'+x.href.split("/").at(-1)+'"))')!=="required"));ctx.IS_LIVE=true;ctx.all();assert(!button("Can speak"));
const approvals=[],notes=[];let accepted=false,stale=false;
const m={id:"coffee-run",t:"Coffee Run"},star={id:"lux",name:"Lux"},look={job:"saved",url:"pic"},x={looks:[look],pid:""},c={simple:true,world:null,busy:{},key:"k",star,who:star,me:{id:"user"},m,x,walPays:()=>true,here:()=>!stale,nativeNeeded:()=>false,nativeProductLooks:()=>{throw Error("Unexpected native call")},todo:()=>[look],costOf:()=>4,needIn:n=>n,costTxt:n=>n+" credits",kieKeyGet:()=>true,toast:t=>notes.push(t),payHold:async o=>{approvals.push(o);return accepted},work:()=>{throw Error("Generation should never start")},roomReady:()=>true,selectedRoom:()=>null,roomScope:()=>"",pictureNeeded:()=>false,prod:null,featuredProduct:()=>null,productPictureKey:()=>"",productScope:()=>"",scene:()=>"coffee",shots:()=>["sip"],crOn:()=>true,filmCost:()=>"123 credits",FILM_CR:123};
vm.createContext(c);vm.runInContext(part("  async function looks(){","  async function refreshWorldClaim(){")+part("  async function film(){","  function show(r)"),c);
(async()=>{
 await c.looks();await c.film();assert.equal(approvals.length,2);assert(approvals[0].ask&&approvals[0].pictureReview);assert(approvals[1].ask&&approvals[1].videoReview);assert(approvals[0].note.includes("Video costs extra"));
 accepted=true;stale=true;await c.looks();await c.film();assert.equal(notes.length,2);assert(notes.every(x=>x.includes("choices changed")));
 assert(source.includes("p.append(scenePanel,L,...productBlocks)"));assert(source.includes("if(!simple||m.tr){review.append"));assert(source.includes("Character: "+'"+who.name+"'));assert(source.includes("Review video cost"));assert(html.includes("20261229world-ease")&&html.includes('["ready/ready.js","world/tapgo.js","world/influencer-ui.js"]'));
 console.log("PASS universal optional scripts, existing native pilot unchanged, filter and search, legacy unchanged, explicit separate picture/video approval, cancel and stale selection blocked, shared location-outfit-product order; no provider or wallet calls");
})().catch(e=>{console.error(e);process.exit(1)});
