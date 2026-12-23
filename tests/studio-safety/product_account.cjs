const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const h=fs.readFileSync(path.join(__dirname,'../../hq/index.html'),'utf8');
const source=h.slice(h.indexOf('function pvJournalKey('),h.indexOf('function pvShowControls('));
const account=h.slice(h.indexOf('const pvCloud=new WeakMap();'),h.indexOf('function saveProductDraft('));
const server=new Map();let calls=0,charged=0,seq=0;
function tab(){
 const cache=new Map(), c={ready:true,error:"",revision:1,slots:new Map()};
 const x={navigator:{},localStorage:{getItem:k=>cache.get(k)??null,setItem:(k,v)=>cache.set(k,v)},Date,mkId:()=>String(++seq),draftKey:()=> 'project',saveProductDraft(){},pvCloud:{get:()=>c},pvAccountIds:()=>({product_id:'p',character_id:'c'}),pvCloudStatus(){},pvCloudSlot:(d,r,s)=>c.slots.get(r.signature+s),pvCloudSet:(d,r,s,j)=>c.slots.set(r.signature+s,{job_id:j.id,state:j.state==="done"?"done":"reserved"}),mkCall:async b=>{if(b.action==='start'){calls++;const k=b.product_account.signature+b.product_account.slot;if(server.has(k))return {ok:true,resumed:true,job_id:server.get(k)};server.set(k,b.job_id);charged++;return {ok:true,job_id:b.job_id};}return {status:'done',url:'fake',shoot_id:'saved'};},mkWait:async()=>({url:'fake',shoot_id:'saved'})};
 vm.createContext(x);vm.runInContext(source,x);return {x,c};
}
(async()=>{
 const a=tab(),b=tab(),d={key:'project'},r={signature:'plan',jobs:{}},s={signature:'plan',jobs:{}};
 await Promise.all([a.x.pvShowJob(d,r,'clip0',{},()=>{},()=>true),b.x.pvShowJob(d,s,'clip0',{},()=>{},()=>true)]);
 assert.equal(calls,2);assert.equal(charged,1);assert.equal(r.jobs.clip0.id,s.jobs.clip0.id);
 const c=tab(),z={signature:'plan',jobs:{}};c.c.slots.set('planclip0',{job_id:r.jobs.clip0.id,state:'done',shoot_id:'saved'});await c.x.pvShowJob(d,z,'clip0',{},()=>{},()=>true,false);assert.equal(calls,2);assert.equal(z.jobs.clip0.id,r.jobs.clip0.id);
 const blocked=tab();blocked.c.error="conflict";await blocked.x.pvShowJob(d,{signature:'different',jobs:{}},'clip0',{},()=>{},()=>true);assert.equal(calls,2);
 let saved=0,rev=0,remote=null;
 const ctx={me:{id:'member'},sb:{auth:{getSession:async()=>({data:{session:{access_token:'mock'}}})}},MK_URL:'mock',SB_KEY:'mock',AbortSignal,fetch:async(u,o)=>{const b=JSON.parse(o.body);if(b.save){saved++;if(b.revision!==rev)return {json:async()=>({error:'conflict'})};remote=b.state;return {json:async()=>({ok:true,revision:++rev})};}return {json:async()=>({ok:true,draft:remote?{revision:rev,state:remote}:null,slots:[]})};},$:()=>null,ugc:null,sbS:{mode:'scene'},newProductDraft:()=>({}),refreshDraftPictures(){},sbDraw(){}};
 vm.createContext(ctx);vm.runInContext(account,ctx);
 const first={key:JSON.stringify(['product-video-v1','member','avatar','product']),owner:'member',pid:'product',photo:'path',vision:'new idea'},other={...first,vision:''};
 await ctx.pvAccountLoad(first);assert.equal(await ctx.pvAccountFlush(first),true);assert.equal(saved,1);
 await ctx.pvAccountLoad(other);assert.equal(other.vision,'new idea');first.vision='changed';assert.equal(await ctx.pvAccountFlush(first),true);other.vision='stale';assert.equal(await ctx.pvAccountFlush(other),false);assert.equal(remote.vision,'changed');
 console.log('8 account recovery checks passed (mock devices, actual browser recovery functions)');
})().catch(e=>{console.error(e);process.exit(1)});
