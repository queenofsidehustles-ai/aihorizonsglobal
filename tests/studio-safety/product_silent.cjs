/* No network or paid generation. Exercises actual silent reel controls with simulated paid jobs. */
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const h=fs.readFileSync(require("node:path").join(__dirname,"../../hq/index.html"),"utf8");
const rules=h.slice(h.indexOf("function pvSuggestedFormat("),h.indexOf("function pvPlanningBrief("));
const claims=h.slice(h.indexOf("function productClaimProblem("),h.indexOf("function pvSpeechFit("));
const cut=(a,b)=>h.slice(h.indexOf(a),h.indexOf(b));
const helpers=cut("const PV_WORN=","function pvSuggestedFormat(")+cut("function pvCheckLine(","// What the studio reads")+cut("const pvPicPart=","const pvShowActive=");
const source=h.slice(h.indexOf("const PV_SILENT_SLOTS="),h.indexOf("function ugcPlanDraw("));
class Node{
  constructor(tag,text=""){this.tag=tag;this.textContent=text;this.children=[];this.style={};this.attrs={};this.checked=false;}
  append(...items){this.children.push(...items);}
  replaceChildren(...items){this.children=items;}
  setAttribute(k,v){this.attrs[k]=v;}
}
const all=(node,p)=>[...(p(node)?[node]:[]),...(node.children||[]).flatMap(c=>typeof c==="object"?all(c,p):[])];
const d={key:"member-product-star",owner:"m",pid:"p",photo:"reference",pname:"Black boots",wear:true,approved:true,begun:1,plan:{silent:true,place:"street",shots:[{picture:"shoe detail"},{picture:"walking"}]}};
const paid=[],checks=[],approvals=[],finished=[],saves=[], fail={};let allow=false,missing=false;
const x={pvCanon:x=>JSON.stringify(x,(k,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(n=>[n,v[n]])):v),console,ugc:d,scWho:{id:"s",name:"Ann",sheet_path:"sheet"},me:{id:"m"},myProds:[{id:"p",title:"Black boots",image_path:"reference"}],prodWears:p=>/boots/.test(p.title),
  el:(tag,cls,text)=>new Node(tag,text),pvShowActive:new Set(),pvPaidPending:()=>false,pvJournalRead(){},saveProductDraft(){},shootUrl:async id=>"url:"+id,sbShrink:async()=>"original-bytes",walPays:()=>true,wal:{prices:{}},payMoney:c=>c+" cents",pvReadProduct:async()=>{},pvShowQuote:parts=>({cents:parts.length,estimate:parts.length*3,max:parts.length*6}),kieKeyGet:()=>true,mkNoKey(){},pvAccountRefreshSlots:async()=>true,pvAccountFlush:async()=>true,payHold:async q=>{approvals.push(q);return allow;},pvShowJob:async(d,r,slot,body,say,active,start)=>{assert(active());if(!r.jobs[slot]&&start){paid.push({slot,body});if(fail[slot]){r.jobs[slot]={state:"pending",id:slot};return null;}r.jobs[slot]={state:"done",id:slot,shoot_id:slot};}else checks.push(slot);if(missing&&slot==="clip1")return null;if(r.jobs[slot]?.state==="pending"){r.jobs[slot]={state:"done",id:slot,shoot_id:slot};}return r.jobs[slot]?{shoot_id:slot,url:"saved:"+slot}:null;},pvSilentJoin:async(...args)=>{finished.push(args);return {url:"blob:fake",ext:"mp4",phone:true};},reelShow(){},reelSave:async(...args)=>saves.push(args),projectDone:(mode,d)=>d.done=true,productNext(){},URL:{revokeObjectURL(){}},window:{MediaRecorder:{isTypeSupported:()=>true}}};
vm.createContext(x);vm.runInContext(rules+claims+helpers+source,x);
const reviewImpl=x.pvClipReview;const qualityChecks=[];x.pvClipReview=async(d,r,slot,clip)=>{qualityChecks.push(slot);return {job:r.jobs[slot].id,match:slot==="clip0",sure:true,note:slot==="clip1"?"The color changed.":""};};
x.pvPictureJob=async(...a)=>{const q=await x.pvShowJob(...a);if(q)d.checks={...d.checks,[a[2]]:{match:true,sure:true}};return q;};
x.pvSilentJoin=async(...args)=>{finished.push(args);return {url:"blob:fake",ext:"mp4",phone:true};};
const root=new Node("div");x.pvSilentDraw(root,d);
const action=()=>all(root,n=>n.id==="pvSilentAction")[0],checkboxes=()=>all(root,n=>n.tag==="input"&&n.type==="checkbox"),fields=()=>all(root,n=>n.tag==="input"&&n.type==="text");
let n=0;const pass=s=>{console.log("PASS",s);n++};
(async()=>{
  {const reqs=[];let captures=0;
  x.pvAccountIds=()=>({product_id:"p",character_id:"s"});x.pvClipFrames=async()=>{captures++;return ["a","b","c"];};
  x.pvAccountCall=async(_d,body)=>{reqs.push(body);return body.status_only?{ok:true,needed:true}:{ok:true,match:true,sure:true};};
  const r={signature:"sig",jobs:{clip0:{id:"j"}}},c={url:"saved:clip0",job_id:"j"};
  let q=await reviewImpl(d,r,"clip0",c,()=>{});assert.equal(q.match,true);assert.equal(captures,1);assert.equal(reqs[0].status_only,true);assert.equal(reqs[1].frames.length,3);
  x.pvAccountCall=async()=>({ok:true,match:false,sure:true,note:"Color change"});q=await reviewImpl(d,r,"clip0",c,()=>{});assert.equal(q.match,false);assert.equal(captures,1);
  x.pvAccountCall=async()=>({ok:true,needed:true});x.pvClipFrames=async()=>{throw Error("decode")};q=await reviewImpl(d,r,"clip0",c,()=>{});assert.equal(q.skipped,true);pass("clip review reads cached verdict first and gracefully skips unreadable frames without starting work");}
  await Promise.resolve();assert.equal(x.pvChoice({formatOverride:"silent"}).silent,true);assert.equal(x.pvSuggestedFormat("No talking").silent,true);assert.equal(x.pvChoice({formatOverride:"one",vision:"silent"}).kind,"one");pass("explicit silent choice and vision work; talking override stays talking");
  const spec=x.pvSilentSpecs(d);assert.match(spec[0].picture,/never holds it/);assert.match(spec[1].picture,/WEARS/);assert.match(spec[0].picture,/No face in the picture/);assert.match(spec[0].picture,/height or length/);pass("footwear worn, true reference, product-first close-up");
  await action().onclick();assert.equal(paid.length,0);assert.equal(approvals.length,1);pass("cancel picture price, no jobs start");
  allow=true;await action().onclick();assert.deepEqual(paid.map(x=>x.slot),["picture1","picture0"]);assert.equal(approvals.length,2);assert.equal(paid[0].body.product_id,"p");assert.equal(paid[0].body.wear,true);assert.equal(paid[0].body.match_shoot,undefined);assert.equal(paid[1].body.match_shoot,"picture1");assert.equal(action().disabled,true);pass("one picture approval, two pictures, then review required");
  await action().onclick();assert.equal(paid.length,2);assert.equal(approvals.length,2);pass("cannot skip picture review");
  checkboxes()[0].checked=true;checkboxes()[0].onchange();fail.clip1=true;await action().onclick();assert.deepEqual(paid.map(x=>x.slot),["picture1","picture0","clip0","clip1"]);assert.equal(paid[2].body.pv_shot,"close");assert.equal(paid[3].body.pv_shot,"full");assert.equal(paid[3].body.wear,true);assert.equal(paid[2].body.engine,"lite");assert.equal(paid[2].body.seconds,5);assert(paid.slice(2).every(q=>q.body.face_refs===false&&q.body.free_end===undefined));assert.equal(approvals.length,3);pass("one video approval, two silent clips; close-up does not use face refs");
  assert.match(action().textContent,/Check progress/);await action().onclick();assert.equal(paid.length,4);assert.equal(approvals.length,3);assert.equal(x.pvSilentStage(d.showRun),"finish");pass("uncertain clip checked free with no double charge");
  assert.deepEqual(qualityChecks,["clip0","clip1"]);assert.ok(all(root,n=>typeof n.textContent==="string"&&n.textContent.includes("Sampled frames look consistent")).length);assert.ok(all(root,n=>typeof n.textContent==="string"&&n.textContent.includes("Needs attention: The color changed.")).length);assert.equal(approvals.length,3);pass("both saved clips get a free advisory check; a fault is visible and no new paid job starts");
  await action().onclick();assert.equal(finished.length,0);pass("truth confirmation required");
  checkboxes()[1].checked=true;fields()[0].value="I've been using this for a week";await action().onclick();assert.equal(finished.length,0);pass("false personal-use overlay blocked");
  fields()[0].value="Black boots";fields()[0].oninput();missing=true;await action().onclick();assert.equal(finished.length,0);assert.equal(paid.length,4);pass("missing saved clip blocks assembly, no new filming");
  missing=false;await action().onclick();assert.equal(finished.length,1);assert.deepEqual(Array.from(finished[0][0]),["saved:clip1","saved:clip0"]);assert.equal(finished[0][3],true);assert(!JSON.stringify(finished[0]).includes("reference"));assert.equal(approvals.length,3);pass("full look first, close-up last, never the uploaded photo, free preview");
  const save=all(root,n=>n.tag==="button"&&n.textContent==="Save to My creations · free")[0];await save.onclick();assert.equal(saves.length,0);checkboxes()[2].checked=true;await save.onclick();assert.equal(saves.length,1);assert.equal(d.done,true);assert.equal(paid.length,4);pass("save finished MP4 free");
  fields()[1].value="See the details";fields()[1].oninput();await action().onclick();assert.equal(finished.length,2);assert.equal(finished[1][1][1],"See the details");assert.equal(approvals.length,3);assert.equal(paid.length,4);assert.deepEqual(qualityChecks,["clip0","clip1"]);pass("edit words and rebuild for free, no repeated clip check");
  assert.equal(x.pvSilentWordsProblem(["I use this every day",""])!=="",true);assert.equal(x.pvSilentWordsProblem(["A".repeat(61),""])!=="",true);assert.equal(x.pvSilentWordsProblem(["Black boots","See product details"]),"");pass("overlay checks for length, claims and safe words");
  x.window.MediaRecorder.isTypeSupported=()=>false;assert.equal(x.pvSilentMime(),undefined);pass("incompatible browser never masquerades as MP4");
  assert(h.includes("ugc.plan.silent ? pvSilentDraw(box,ugc) : ugc.plan.talk ? ugcTalkDraw"));{const j=h.slice(h.indexOf("async function pvSilentJoin("),h.indexOf("async function pvClipFrames("));assert(!/photo\)|new Image/.test(j));}pass("silent path separated from talking and legacy montage; no still photo in the reel");
  console.log(n+" passed, 0 failed");
})().catch(e=>{console.error(e);process.exit(1)});
