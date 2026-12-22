// Product video: simulate server jobs, payment approval, and browser assembly. No paid calls.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),path=require("node:path");
const html=fs.readFileSync(path.join(__dirname,"../../hq/index.html"),"utf8");
const source=html.slice(html.indexOf("function pvShowQuote("),html.indexOf("function ugcPlanDraw("));
let n=0, approvals=[], starts=[], checks=[], jobs={}, failAt="", uncertainAt="", allow=true, joined=0,saved=0, failJoin=false;
class E { constructor(tag,cl,t){this.tag=tag;this.textContent=t||"";this.children=[];} append(...x){this.children.push(...x);}setAttribute(){} }
const star={id:"a",name:"Ann"}, mkId=()=>String(++n), el=(...x)=>new E(...x);
const makeDraft=()=>({key:"test",owner:"member",pid:"p",hero:{shoot_id:"hero"},shows:[null,null],plan:{place:"Cafe",shows:[{title:"Bottle",picture:"Bottle",action:"turn"},{title:"Hand",picture:"Hand",action:"lift"}]}});
const c={el,me:{id:"member"},scWho:star,walPays:()=>true,wal:{prices:{picture_markup:2,video_markup:1.5}},payMoney:x=>x+" cents",saveProductDraft(){},kieKeyGet:()=>true,mkId,pvSpeechFit:()=>true,payHold:async o=>{approvals.push(o);return allow;},mkCall:async b=>{if(b.action==="check"){checks.push(b.job_id);return jobs[b.job_id]||{status:"working"};}starts.push(b);if(b.title.includes(failAt)&&failAt)return {ok:false,error:"Not started"};if(b.title.includes(uncertainAt)&&uncertainAt)return {lost:true};jobs[b.job_id]={status:"done",url:"url-"+b.job_id,shoot_id:"shot-"+b.job_id};return {ok:true};},mkWait:async id=>jobs[id],vdJoin:async()=>{joined++;if(failJoin)throw Error("join");return {url:"blob:result",ext:"webm"};},reelShow(){},reelSave:async()=>{saved++},projectDone:(m,d)=>{d.done=true},productNext(){},window:{},console};
vm.createContext(c);vm.runInContext(source,c);
const take=()=>({shoot_id:"hero",character_id:"a",mode:"move",title:"Talking ad",engine:"seedance_sound",seconds:15});
function render(d){c.ugc=d;const host=el("div");c.pvShowControls(host,d,star,take,async()=>({product_id:"p"}));return host.children[0];}
(async()=>{
 const q=c.pvShowQuote([0,0,15,5,5],c.wal.prices);assert.equal(q.estimate,163);assert.equal(q.max,326);
 let d=makeDraft(), b=render(d);assert.match(b.textContent,/163 credits/);
 allow=false;await b.onclick();assert.equal(starts.length,0);allow=true;
 await b.onclick();assert.equal(starts.length,5);assert.equal(approvals.length,2);assert.equal(joined,0);assert.equal(b.textContent,"Finish my video · free");assert.deepEqual(starts.map(x=>x.mode),["scene","scene","move","move","move"]);
 d=JSON.parse(JSON.stringify(d,(k,v)=>k==="url"?undefined:v));b=render(d);failJoin=true;await b.onclick();assert.equal(starts.length,5);assert.equal(saved,0);assert.match(b.textContent,/Finish/);failJoin=false;await b.onclick();assert.equal(starts.length,5);assert.equal(approvals.length,2);assert.equal(saved,1);assert.equal(b.disabled,true);
 d=makeDraft();b=render(d);failAt="Hand";let before=starts.length;await b.onclick();assert.equal(starts.length-before,2);assert.equal(b.textContent,"Create my video · about 159 credits");failAt="";before=starts.length;await b.onclick();assert.equal(starts.length-before,4);assert.equal(b.textContent,"Finish my video · free");
 d=makeDraft();b=render(d);uncertainAt="Bottle";before=starts.length;await b.onclick();assert.equal(starts.length-before,1);assert.equal(b.textContent,"Check progress · free");const id=d.showRun.jobs.picture0.id;uncertainAt="";before=starts.length;let count=approvals.length;await b.onclick();assert.equal(starts.length,before);assert.equal(approvals.length,count);jobs[id]={status:"done",url:"url-recovered",shoot_id:"recovered"};await b.onclick();assert.equal(starts.length,before);assert.match(b.textContent,/Create my video/);await b.onclick();assert.equal(starts.length-before,4);
 console.log("PASS: two-stage price, cancellation, five jobs after one approval, saved-job recovery, free assembly, failure/retry, uncertain-start check, no duplicate starts");
})().catch(e=>{console.error(e);process.exitCode=1});
