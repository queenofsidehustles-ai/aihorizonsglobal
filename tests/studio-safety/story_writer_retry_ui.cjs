// Execute the Story Room retry controls in a tiny DOM/network stand-in. No live calls.
const assert=require("node:assert/strict"), fs=require("node:fs"), vm=require("node:vm"), path=require("node:path");
const source=fs.readFileSync(path.resolve(__dirname,"../../hq/index.html"),"utf8");
const snippet=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
class Elem {
  constructor(tag,text=""){this.tag=tag;this.text=text;this.children=[];this.isConnected=true;this.disabled=false;}
  set textContent(t){this.text=t;this.children=[];}
  get textContent(){return this.text+this.children.map(x=>typeof x==="string"?x:x.textContent).join("");}
  append(...xs){this.children.push(...xs);if(this.tag==="select"&&!this.value)this.value=this.options[0]?.value;}
  get options(){return this.children.filter(x=>x.tag==="option");}
  setAttribute(k,v){this[k]=v;}
}
const calls=[], pending=[], context={
  el:(tag,cls,text)=>new Elem(tag,text),srBtn:(txt)=>new Elem("button",txt),
  kieOwnKey:()=>"personal-mock-key",wal:{on:true,ownOk:true},walPays:()=>true,
  swCall:async(body,payment)=>{calls.push({body,payment});return {started:true}},
  sbBgSet:(...args)=>pending.push(args),sbBgDone:()=>{},swInfo:null,srAllBg:()=>{},swSay:r=>r.error,
  location:{hash:"#story"},clearInterval:()=>{},setInterval:()=>1,setTimeout:()=>{},
};
vm.createContext(context);
vm.runInContext(snippet("function swRetryChoice(","// What planning one episode")+
  snippet("function srRetryBatch(","function srAllBg(")+
  snippet("function sbBgWatch(","const SW_NOKEY"),context);
const get=(msg,tag)=>msg.children.filter(x=>x?.tag===tag);
const lock={episode:3,retry_token:"challenge"};
let n=0;
const check=(x,m)=>{assert(x,m);n++};
(async()=>{
  let msg=new Elem("p"), b=new Elem("button");
  context.srRetryBatch({id:"series"},b,msg,3,lock);
  check(msg.textContent.includes("may already have been charged")&&msg.textContent.includes("may charge you again"),"plain charge warning");
  check(get(msg,"select")[0].options.map(o=>o.value).join()==="key,credits","both eligible payment methods offered");
  check(calls.length===0,"warning itself submits nothing");
  get(msg,"button").find(x=>x.text==="Cancel").onclick();
  check(calls.length===0&&!b.disabled,"Cancel submits nothing and unlocks button");
  context.srRetryBatch({id:"series"},b,msg,3,lock);
  get(msg,"select")[0].value="key";
  const again=get(msg,"button").find(x=>x.text==="Try again");
  again.onclick();again.onclick();
  await new Promise(r=>setImmediate(r));
  check(calls.length===1&&calls[0].payment==="key","double tap sends one personal retry");
  check(calls[0].body.retry_token==="challenge"&&calls[0].body.episode===3&&calls[0].body.series_id==="series"&&!Object.hasOwn(calls[0].body,"rest"),"confirmation is scoped to one exact episode");
  check(pending.length===1&&pending[0][1].join()==="3"&&pending[0][2]===true,"next episodes are not queued and retry-only state is preserved");
  context.srRetryBatch({id:"series"},b,msg,3,lock);
  get(msg,"button").find(x=>x.text==="Try again").onclick();
  await new Promise(r=>setImmediate(r));
  check(calls.length===2&&calls[1].payment==="credits","credit retry uses selected payment");
  context.wal.ownOk=false;
  context.srRetryBatch({id:"series"},b,msg,3,lock);
  check(get(msg,"select")[0].options.map(o=>o.value).join()==="credits","ineligible personal key not offered");
  // A batch can hit a locked episode after it was accepted. Poll only the next
  // unsaved episode and stop the batch's pending display when that lock appears.
  let tick,gotLock=null;
  context.setInterval=fn=>(tick=fn,1);
  context.sb={from:()=>({select(){return this},eq(){return this},in:async()=>({data:[{episode:1}],error:null})})};
  context.swCall=async body=>{calls.push({body});return {uncertain:[{episode:2,retry_token:"next-lock"}]};};
  context.sbBgWatch("series",[1,2,3],()=>{},r=>{gotLock=r;});
  await tick();
  check(calls.at(-1).body.episodes.join()==="2","status polls only the next unfinished episode");
  check(gotLock?.retry_token==="next-lock"&&pending.at(-1)[1].length===0,"later background lock stops pending display and supplies a fresh warning");
  console.log("story_writer_retry_ui: "+n+" mocked UI checks passed.");
})().catch(e=>{console.error(e);process.exitCode=1});
