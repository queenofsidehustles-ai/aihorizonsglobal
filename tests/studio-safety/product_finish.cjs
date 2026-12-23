// Product video: simulate server jobs, payment approval, and browser assembly. No paid calls.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),path=require("node:path");
const html=fs.readFileSync(path.join(__dirname,"../../hq/index.html"),"utf8");
const source=html.slice(html.indexOf("function pvShowQuote("),html.indexOf("function ugcPlanDraw("));
let audioOrder=[], n=0, approvals=[], starts=[], checks=[], jobs={}, failAt="", uncertainAt="", allow=true, joined=0,saved=0, failJoin=false;
class E { constructor(tag,cl,t){this.tag=tag;this.textContent=t||"";this.children=[];} append(...x){this.children.push(...x);}setAttribute(){} }
const star={id:"a",name:"Ann"}, mkId=()=>String(++n), el=(...x)=>new E(...x);
let turn=0;
const makeDraft=()=>({key:"test"+(++turn),begun:turn,owner:"member",pid:"p",hero:{shoot_id:"hero"+turn},shows:[null,null],plan:{place:"Cafe",shows:[{title:"Bottle",picture:"Bottle",action:"turn"},{title:"Hand",picture:"Hand",action:"lift"}]}});
// Tonight's account saving, played back by a pretend account: slots live here, and a journal per part.
const store=new Map(), slots=new Map(), sk=(r,s)=>JSON.stringify([r.signature,s]);
const c={pvWorn:d=>!!d.wear,pvCarry:()=>false,pvTryOn:()=>({}),localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},navigator:{},pvCloud:{get:()=>({ready:true,revision:1})},pvAccountIds:()=>({product_id:"p",character_id:"a"}),pvCloudStatus(){},pvCloudSlot:(d,r,s)=>slots.get(sk(r,s)),pvCloudSet:(d,r,s,j)=>slots.set(sk(r,s),{job_id:j.id,state:j.state==="done"?"done":j.state==="retry"?"retry":"reserved",shoot_id:j.shoot_id}),pvAccountRefreshSlots:async()=>{audioOrder.push("network");return true;},pvAccountFlush:async()=>true,pvClaimProblem:()=>"",toast(){},myProds:[],vdTapPlayers:n=>Array(n).fill({}),saveFile(){},el,me:{id:"member"},scWho:star,walPays:()=>true,wal:{prices:{picture_markup:2,video_markup:1.5}},payMoney:x=>x+" cents",saveProductDraft(){},kieKeyGet:()=>true,mkId,pvSpeechFit:()=>true,payHold:async o=>{approvals.push(o);return allow;},mkCall:async b=>{if(b.action==="pv_check")return {ok:true,match:true,sure:true,note:""};if(b.action==="check"){checks.push(b.job_id);return jobs[b.job_id]||{status:"working"};}starts.push(b);if(b.title.includes(failAt)&&failAt)return {ok:false,error:"Not started"};if(b.title.includes(uncertainAt)&&uncertainAt)return {lost:true};jobs[b.job_id]={status:"done",url:"url-"+b.job_id,shoot_id:"shot-"+b.job_id};return {ok:true};},mkWait:async id=>jobs[id],vdJoin:async(_urls,_say,options)=>{assert.equal(options.requireSound,true);joined++;if(failJoin)throw Error("join");return {url:"blob:result",ext:"webm"};},reelShow(){},reelSave:async()=>{saved++},projectDone:(m,d)=>{d.done=true},productNext(){},window:{AudioContext:class {constructor(){audioOrder.push("audio");} resume(){return Promise.resolve();} close(){this.state="closed";return Promise.resolve();}}},console};
vm.createContext(c);vm.runInContext(source,c);
const take=()=>({shoot_id:"hero",character_id:"a",mode:"move",title:"Talking ad",engine:"seedance_sound",seconds:15});
function render(d){c.ugc=d;const host=el("div");c.pvShowControls(host,d,star,take,async()=>({product_id:"p"}));return host.children[0];}
(async()=>{
 const q=c.pvShowQuote([0,0,15,5,5],c.wal.prices);assert.equal(q.estimate,163);assert.equal(q.max,326);
 let d=makeDraft(), b=render(d);assert.match(b.textContent,/163 credits/);
 allow=false;await b.onclick();assert.equal(starts.length,0);allow=true;
 await b.onclick();assert.equal(starts.length,5);assert.equal(approvals.length,2);assert.equal(joined,0);assert.equal(b.textContent,"Finish my video · free");assert.deepEqual(starts.map(x=>x.mode),["scene","scene","move","move","move"]);
 d=JSON.parse(JSON.stringify(d,(k,v)=>k==="url"?undefined:v));b=render(d);failJoin=true;audioOrder=[];await b.onclick();assert.deepEqual(audioOrder.slice(0,2),["audio","network"]);assert.equal(starts.length,5);assert.equal(saved,0);assert.match(b.textContent,/Finish/);failJoin=false;await b.onclick();assert.equal(starts.length,5);assert.equal(approvals.length,2);assert.equal(saved,1);assert.equal(b.disabled,true);
 d=makeDraft();b=render(d);failAt="Hand";let before=starts.length;await b.onclick();assert.equal(starts.length-before,2);assert.equal(b.textContent,"Create my video · about 159 credits");failAt="";before=starts.length;await b.onclick();assert.equal(starts.length-before,4);assert.equal(b.textContent,"Finish my video · free");
 d=makeDraft();b=render(d);uncertainAt="Bottle";before=starts.length;await b.onclick();assert.equal(starts.length-before,1);assert.equal(b.textContent,"Check progress · free");const id=d.showRun.jobs.picture0.id;uncertainAt="";before=starts.length;let count=approvals.length;await b.onclick();assert.equal(starts.length,before);assert.equal(approvals.length,count);jobs[id]={status:"done",url:"url-recovered",shoot_id:"recovered"};await b.onclick();assert.equal(starts.length,before);assert.match(b.textContent,/Create my video/);await b.onclick();assert.equal(starts.length-before,4);
 // One take: a single clip, shown straight away, never joined. Leaving and coming back never films it twice.
 joined=0;saved=0;allow=true;failAt="";uncertainAt="";
 const as=(talk)=>{const x=makeDraft();x.plan.talk=talk;x.plan.shows=[];return x;};
 const three=()=>[1,2,3].map(i=>({shoot_id:"hero",character_id:"a",mode:"move",title:"Piece "+i,engine:"veo",seconds:8,talk:{line:"L"+i}}));
 const show2=(d,t)=>{c.ugc=d;const host=el("div");c.pvShowControls(host,d,star,t,async()=>({product_id:"p"}));return host.children;};
 d=as("one");b=show2(d,take)[0];assert.match(b.textContent,/Create my video · about 93 credits/);before=starts.length;await b.onclick();assert.equal(starts.length-before,1);assert.equal(joined,0);assert.equal(d.done,true);assert.match(b.textContent,/saved/);
 d=as("one");b=show2(d,take)[0];uncertainAt="Talking";before=starts.length;await b.onclick();assert.equal(starts.length-before,1);d=JSON.parse(JSON.stringify(d,(k,v)=>k==="url"?undefined:v));uncertainAt="";let kids=show2(d,take);b=kids[0];assert.equal(b.textContent,"Check progress · free");assert.match(kids[1].textContent,/won't charge you again/);
 jobs[d.showRun.jobs.clip0.id]={status:"done",url:"back",shoot_id:"hero"};count=approvals.length;await b.onclick();assert.equal(starts.length-before,1);assert.equal(approvals.length,count);assert.equal(d.done,true);
 // Three clips: one fails, only that one is paid for again.
 d=as("pieces");b=show2(d,three)[0];assert.match(b.textContent,/about 69 credits/);failAt="Piece 2";before=starts.length;await b.onclick();assert.equal(starts.length-before,3);assert.match(b.textContent,/about 23 credits/);
 failAt="";before=starts.length;await b.onclick();assert.deepEqual(starts.slice(before).map(x=>x.title),["Piece 2"]);assert.equal(b.textContent,"Finish my video · free");saved=0;await b.onclick();assert.equal(saved,1);assert.equal(starts.length-before,1);
 // A paid job is only let go once the account shows every credit came back. A lost or unsure answer keeps "Check progress", never a second charge.
 for(const [answer,next] of [[{error:"Unknown picture.",missing:true},/Check progress/],[{status:"failed",unsure:true,paid_credits:true},/Check progress/],[{status:"failed",account_retry:true,paid_credits:true,charged:0},/Create my video/]]){
  d=as("one");b=show2(d,take)[0];uncertainAt="Talking";await b.onclick();uncertainAt="";const j=d.showRun.jobs.clip0;jobs[j.id]=answer;before=starts.length;await b.onclick();assert.equal(starts.length,before);assert.match(b.textContent,next);}
 console.log("PASS: one take and three clips: no double charge, only the missing clip again, recovery after leaving, no dead end");
 console.log("PASS: two-stage price, cancellation, five jobs after one approval, saved-job recovery, free assembly, failure/retry, uncertain-start check, no duplicate starts");
})().catch(e=>{console.error(e);process.exitCode=1});
