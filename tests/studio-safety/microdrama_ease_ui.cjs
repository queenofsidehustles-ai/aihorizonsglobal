"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const src=fs.readFileSync(require("node:path").join(__dirname,"../../hq/microdrama.js"),"utf8");
class E{
 constructor(tag,cls,t){this.tag=tag;this.cls=cls;this.textContent=t||"";this.children=[];this.style={};this.attrs={};this.isConnected=true;}
 append(...x){this.children.push(...x)}insertBefore(x,y){this.children.splice(this.children.indexOf(y),0,x)}setAttribute(k,v){this.attrs[k]=v;}
}
const flat=e=>[e,...e.children.flatMap(flat)], at=(t)=>flat(root).find(e=>e.textContent===t), active=()=>flat(root).filter(e=>e.attrs["aria-current"]==="step");
const storage=new Map();let calls=[],approvals=[],notices=[],accept=false,moveAway=false,quoteError=false;
let root=new E("root");
const sr={view:"md-form",cur:null,chars:[{id:"one",name:"Maya",status:"kept",lock:"Adult"},{id:"two",name:"Jonah",status:"kept",lock:"Adult"},{id:"child",name:"Child",status:"kept",lock:"cartoon girl"}],scenes:[],urls:{}};
const ctx={el:(...args)=>new E(...args),sr,IS_LIVE:false,me:{id:"member"},crypto:require("node:crypto").webcrypto,structuredClone,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},isKidToon:x=>/cartoon girl/.test(x||""),
srBtn:(t,cls,fn)=>Object.assign(new E("button",cls,t),{onclick:fn}),srCopyBtn:(t,_,cls)=>new E("button",cls,t),
srGo:v=>{sr.view=v;draw()},srDraw:()=>draw(),walPays:()=>true,wal:{balance:100},walFmt:String,toast:t=>notices.push(t),epVid:x=>x.choices.videos?.["1"],epCard:async()=>new E("div",null,"Finished video saved"),srJob:()=>null,
payHold:async o=>{approvals.push(o);if(moveAway)sr.view="list";return accept},ssCall:async body=>{calls.push(body.action);if(body.action==="micro_quote")return {ok:true,balance:100,clips:[{seconds:15,picture:5,picture_max:10,film:30,film_max:40}]};throw Error("Paid generation forbidden")}};
vm.createContext(ctx);vm.runInContext(src,ctx);ctx.mdCall=async body=>{calls.push(body.action);if(body.action==="status")return {ok:true};if(body.action==="quote"){assert(body.castIds.length===2);return quoteError?{error:"Maya needs a saved face close-up. Nothing was charged."}:{ok:true,available:true,balance:100,maximum:20};}throw Error("Paid generation forbidden")};
function draw(){root=new E("root");if(sr.view==="md-form")ctx.mdForm(root);if(sr.view==="md-project")ctx.mdProject(root)}
(async()=>{
 draw();assert.equal(active()[0].textContent,"Choose story");assert.equal(root.children[2].children[0].textContent,"See a free example of the story plan");assert(at("Review writing cost").disabled);assert(!at("Child"));assert(at("0 selected · Choose at least 2 to continue."));
 at("Maya").onclick();at("Jonah").onclick();assert(at("Review writing cost").disabled);assert(at("Copy story request").disabled);at("Cliffhanger episode").onclick();assert(!at("Review writing cost").disabled);assert(!at("Copy story request").disabled);assert(at("2 selected · You can continue."));await at("Review writing cost").onclick();assert.deepEqual(calls,["status","quote"]);assert(approvals[0].ask);assert.equal(approvals[0].reserve,20);
 accept=true;moveAway=true;await at("Review writing cost").onclick();assert.deepEqual(calls,["status","quote","status","quote"]);assert(notices.at(-1).includes("choices changed"));
 moveAway=false;sr.view="md-form";draw();quoteError=true;const n=approvals.length;await at("Review writing cost").onclick();assert.equal(approvals.length,n);assert(notices.at(-1).includes("Maya needs"));quoteError=false;
 const clip={seconds:15,cast:["Maya","Jonah"],opening:"At the table",final:"Door opens",shots:[]};const p={premise:"A secret",story:"The story",location:"Kitchen",continuity:"Same set",editing:"Cut",caption:"What next?",next:"Cliffhanger",clips:[clip]};
 const x={id:"story",title:"Story",choices:{microdrama:{state:"ready",settings:{seconds:15},plan:p,approved:false}}};sr.cur=x;sr.view="md-project";draw();assert.equal(active()[0].textContent,"Review story");assert(at("Approve story & prepare clip cards"));
 x.choices.microdrama.approved=true;sr.scenes=[{n:1,id:"scene",picture_prompt:"picture",film_prompt:"film"}];draw();assert.equal(active()[0].textContent,"Make clips");assert(at("Review picture cost"));assert(!at("Review video cost"));assert(at("Copy prompts or use another AI tool"));assert(at("Copy picture prompt"));assert(at("Copy video prompt"));assert(at("Add my own picture"));
 moveAway=false;accept=false;await at("Review picture cost").onclick();assert(approvals.at(-1).pictureReview);assert(approvals.at(-1).ask);assert(!calls.includes("start"));
 sr.scenes[0].picture_path="pic";sr.urls.pic={url:"pic"};draw();assert(at("Review video cost"));await at("Review video cost").onclick();assert(approvals.at(-1).videoReview);assert(!calls.includes("film"));
 sr.scenes[0].clip_path="video";sr.urls.video={url:"video"};x.choices.videos={"1":{path:"done"}};ctx.ccNote=()=>null;draw();await Promise.resolve();assert.equal(active()[0].textContent,"Finish video");assert(at("Finished video saved"));assert(at("Replace finished video"));assert(!calls.includes("write"));
 const failed={id:"failed-draft",choices:{microdrama:{state:"failed",settings:{idea:"Our original idea",seconds:45,ending:"standalone",place:"Kitchen",culture:"",accent:"",feedback:""},castIds:["one","two"]}}};
 sr.cur=failed;sr.view="md-project";draw();at("Use the same choices").onclick();const restored=vm.runInContext("MD.draft",ctx);assert.equal(restored.idea,"Our original idea");assert.equal(restored.ending,"standalone");assert.equal(restored.castIds.join(","),"one,two");assert.notEqual(restored.id,failed.id);
 console.log("PASS: Microdrama free preview, explicit stage, adult cast, cancel and stale approval, picture-first actions, prompt access and saved video recovery; zero paid calls");
})().catch(e=>{console.error(e);process.exit(1)});
