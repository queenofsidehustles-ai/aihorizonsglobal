// Guided product journey: actual renderer with a small DOM double, no external services.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),path=require("node:path");
const html=fs.readFileSync(path.join(__dirname,"../../hq/index.html"),"utf8");
const source=html.slice(html.indexOf("function resetVideo("),html.indexOf("function productNext("))+html.slice(html.indexOf("const ugcKindNow="),html.indexOf("function ugcTalkDraw("));
let root, starts=0, requests=[], rendered=0;
class E{
 constructor(tag,cl="",text=""){this.tag=tag;this.className=cl||"";this.textContent=text||"";this.children=[];this.style={};this.dataset={};this.attrs={};this.hidden=false;this.classList={add:c=>{this.className+=" "+c}};}
 append(...es){for(const e of es){if(e instanceof E){e.parent=this;this.children.push(e);}else if(e!=null){this.append(new E("text","",String(e)));}}}
 after(e){if(this.parent){const i=this.parent.children.indexOf(this);this.parent.children.splice(i+1,0,e);e.parent=this.parent;}}
 replaceWith(e){const i=this.parent.children.indexOf(this);this.parent.children[i]=e;e.parent=this.parent;this.parent=null;}
 remove(){if(this.parent){this.parent.children=this.parent.children.filter(c=>c!==this);this.parent=null;}}
 replaceChildren(...es){for(const c of this.children)c.parent=null;this.children=[];this.append(...es);}
 set innerHTML(v){this.replaceChildren();}
 setAttribute(k,v){this.attrs[k]=v;} getAttribute(k){return this.attrs[k];}
 focus(){} scrollIntoView(){} click(){return this.onclick?.();}
 querySelectorAll(q){return this.walk().filter(e=>q.startsWith(".")?e.className.split(/\s+/).includes(q.slice(1)):e.tag===q);}
 querySelector(q){return this.querySelectorAll(q)[0]||null;}
 walk(){return [this,...this.children.flatMap(c=>c.walk())];} get isConnected(){return root?.walk().includes(this);}
}
const el=(...args)=>new E(...args), $=id=>root?.walk().find(e=>e.id===id)||null;
const star={id:"ann",name:"Ann",sheet_path:"sheet"}, product={id:"p",title:"Perfume",image_path:"photo"};
const draft={pid:"p",pname:"Perfume",key:"k",photo:"photo",vision:"",purpose:"",brief:"",format:"",place:"",words:false,kind:"talk",talk:"one",what:"other",wear:false,hook:0,secs:8};
let reject=false;
const ctx={pvAccountIds:()=>null,pvAccountLoad(){},pvAccountList:async()=>[],pvPaidPending:()=>false,pvCloud:new Map(),pvCloudStatus(){},toast(){},pvSilentDraw:()=>{rendered++;},pvShowQuote:()=>({cents:45,estimate:0}),pvPicPart:()=>0,walPays:()=>false,wal:{prices:null},PV_SILENT_SLOTS:[],pvSilentSpecs:()=>[{title:"Close-up"},{title:"Full look"}],pvTryOn:()=>({}),el,$,ugc:draft,scWho:star,scAll:[star],myProds:[product],me:{id:"u"},draftKey:()=>"k",readDraft:()=>null,saveProductDraft(){},showProductResume(){},shootUrl:async()=>"",castPick:(w)=>w.append(el("button","","Ann")),ugcGuess:()=>"other",prodWears:()=>false,UGC_WHAT:[["other","Other"]],UGC_KINDS:[["one","One","Single"],["show","Show","Close-ups"],["shots","Shots","Montage"]],UGC_FORMATS:[["demo","Demo"]],SBL:null,clipCents:b=>Math.round(b.seconds*4.1),ugcFacts:()=>({}),ugcCall:async b=>{requests.push(b);if(reject)return {ok:false,error:"Unavailable"};return {ok:true,plan:b.talk?{talk:b.talk,concept:"An elegant reveal",place:"Vanity",hero:"Bottle",hooks:["Look at this"],clips:[{line:"Here is the product"}]}:{format:"Montage",shots:[{title:"One",picture:"Bottle",action:"Show it",line:"Hello"},{title:"Two",picture:"Bottle",action:"Show it",line:"Hello"}]}};},ugcTalkDraw:()=>{rendered++;root.append(el("div","","Creation controls"));},ugcPlanDraw:()=>{rendered++;root.append(el("div","","Creation controls"));},sbS:{mode:"ugc"},window:{},toast(){},confirm:()=>true,isMan:()=>false,setTimeout:()=>{},console};
vm.createContext(ctx);vm.runInContext(source,ctx);ctx.sbDraw=()=>{root=el("div");ctx.ugcDraw(root);};ctx.sbDraw();
const find=t=>root.walk().find(e=>e.textContent===t), click=async t=>{const e=find(t);assert.ok(e,t);await e.click();};
(async()=>{
  assert.equal($("pvAdvanced"),null);assert.equal($("pvReview"),null);assert.equal(rendered,0);
  reject=true;await $("pvPrepare").click();assert.equal($("pvAdvanced"),null);assert.equal($("pvReview"),null);assert.equal(draft.advancedUnlocked,undefined);reject=false;requests=[];
  assert.equal(find("What’s your idea?"),undefined);assert.ok(find("3. What’s your idea?"));assert.ok($("pvPrepare"));
  await click("Give me 3 ideas");assert.equal(root.querySelectorAll(".pv-idea").length,3);
  assert.deepEqual(root.walk().filter(e=>e.tag==="em").map(e=>e.textContent),["Your lane","A fresh perspective","Something unexpected"]);
  {const seen=new Set();for(let i=0;i<4;i++){const t=ctx.pvIdeas({...draft,ideaTurn:i});assert.equal(t.length,3);seen.add(t[2].title);for(const x of t){assert.match(x.vision,/Perfume/);assert.match(x.vision,/only the product facts I gave/i);assert.ok(!/\{/.test(x.vision+x.title+x.desc));assert.ok(fs.existsSync(path.join(__dirname,"../..",x.pic)),x.pic);}}assert.equal(seen.size,4);
   for(const what of ["lips","skin","body","hair","outfit","food","other"])for(const x of ctx.pvIdeas({pname:"$& thing",what}))assert.ok(x.vision.includes("$& thing")&&fs.existsSync(path.join(__dirname,"../..",x.pic)));}
  const card=root.querySelectorAll(".pv-idea")[0];await card.click();assert.equal(card.attrs["aria-pressed"],"true");assert.match(draft.vision,/Perfume/);assert.equal(requests.length,0);
  await $("pvPrepare").click();assert.equal(requests.length,1);assert.ok($("pvReview"));assert.ok($("pvAdvanced"));assert.equal($("pvAdvanced").open,false);assert.equal(rendered,0);assert.equal(draft.approved,false);assert.equal(ctx.pvSpeechFit(draft),true);const originalLine=draft.plan.clips[0].line;draft.plan.clips[0].line="word ".repeat(30);assert.equal(ctx.pvSpeechFit(draft),false);ctx.sbDraw();assert.equal(find("I love it · Continue to create").disabled,true);assert.ok(find("Shorten my script · free"));draft.plan.clips[0].line=originalLine;ctx.sbDraw();
  const change=$("pvRevision").querySelector("textarea");change.value="Make it outdoors";change.oninput();await $("pvRevision").querySelector("button").click();assert.match(requests.at(-1).brief,/Make it outdoors/);assert.match(requests.at(-1).brief,/Current plan to revise/);assert.equal(rendered,0);
  await click("I love it · Continue to create");assert.equal(draft.approved,true);assert.equal(rendered,1);assert.equal(starts,0);
  assert.equal($("pvVision"),null);assert.equal(root.querySelectorAll(".pv-done").length,3);await click("Change idea");assert.ok($("pvReview"));
  const v=$("pvVision");v.value="Make it silent";v.oninput();assert.equal(draft.approved,false);assert.equal($("pvReview"),null);assert.equal($("pvPrepare").hidden,false);
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.pvSuggestedFormat("No talking"))),{kind:"shots",silent:true});assert.equal(ctx.pvSuggestedFormat("two close-ups").kind,"show");assert.equal(ctx.pvSuggestedFormat("talk to the camera").kind,"one");assert.equal(ctx.pvRecommendedFormat({vision:"Show how to apply perfume"}).kind,"show");assert.equal(ctx.pvRecommendedFormat({vision:"Tell the viewer about this bottle"}).kind,"one");
  draft.plan=null;draft.planStale=false;draft.advancedUnlocked=false;ctx.sbDraw();await $("pvPrepare").click();assert.equal(requests.at(-1).talk,undefined);assert.equal(draft.plan.shots[0].line,"");assert.match(draft.plan.shots[0].action,/No speech/);assert.equal(draft.approved,false);
  reject=true;const rev=$("pvRevision").querySelector("textarea");rev.value="Try a garden";rev.oninput();const prior=draft.plan;await $("pvRevision").querySelector("button").click();assert.equal(draft.plan,prior);assert.equal(starts,0);reject=false;ctx.videoFormat("one");assert.equal(draft.formatOverride,"one");assert.equal(draft.plan,null);assert.match($("pvFormatHint").textContent,/Your choice: Talk to the camera/);await $("pvPrepare").click();assert.equal(requests.at(-1).talk,"one");assert.equal(draft.approved,false);await click("Let Dramatina choose");assert.equal(draft.formatOverride,null);assert.equal($("pvAdvanced"),null);assert.match($("pvFormatHint").textContent,/Dramatina suggests: Show my product without talking/);
  console.log("PASS: guided rendering, 3 ideas, no advanced decisions before plan, revision, approval gate, stale plan, format suggestion, silent script, failure preserves plan");
})().catch(e=>{console.error(e);process.exit(1)});
