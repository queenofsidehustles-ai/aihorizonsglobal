"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),{stripTypeScriptTypes}=require("node:module");
const base=path.resolve(__dirname,"../.."), read=p=>fs.readFileSync(path.join(base,p),"utf8");
const plain=p=>stripTypeScriptTypes(read(p),{mode:"strip"}).replace(/^import .*$/gm,"").replace(/\bexport /g,"");
const ctx={console:{log(){}}};vm.createContext(ctx);
vm.runInContext(plain("supabase-functions/_shared/wallet.ts")+"\n"+plain("supabase-functions/studio-make/ordinary-credit.ts")+"\nthis.api={price,readyPrice,holdFor,holdHd,prices,savedCharge,providerCredits,reconcileSavedCredits};",ctx);
const {prices,readyPrice,holdFor,holdHd,savedCharge,providerCredits,reconcileSavedCredits}=ctx.api;
const settings={picture_markup:1.5,video_markup:2,ready_markup:1.5,char_prices:{},char_redos:1};
const baseJob={id:"j",user_id:"member",mode:"ready",credit_flat:93,credits:123};
function fake(initial=[{kind:"hold",credits:-140}]){
  const rows=initial.map(r=>({...r,job_id:"j",user_id:"member"}));
  let attempts=0,fail=false,readFails=false,lose=false;
  return {rows,get attempts(){return attempts;},fail:v=>fail=v,readFails:v=>readFails=v,lose:v=>lose=v,db:{
    from(table){assert.equal(table,"credit_ledger");let selected=rows;const q={select(){return q;},eq(k,v){selected=selected.filter(r=>r[k]===v);return q;},then(resolve){resolve(readFails?{error:{message:"unavailable"}}:{data:selected});}};return q;},
    async rpc(name,a){assert.equal(name,"credits_settle");assert.equal(a.p_job,"j");attempts++;if(fail)return{error:{message:"unavailable"}};
      if(!rows.some(r=>["settle","release"].includes(r.kind))){const held=-rows.find(r=>r.kind==="hold").credits,charged=Math.min(held,a.p_charge??held);rows.push({kind:"settle",credits:held-charged,job_id:"j",user_id:"member"});}
      return lose?{error:{message:"response lost"}}:{data:true};
    }
  }};
}
(async()=>{
  const tests=[];const check=(label,condition)=>{assert(condition,label);tests.push(label);};
  check("ready maximum exactly equals the published price",readyPrice(settings,123)===prices(settings).ready&&prices(settings).ready===93);
  check("ordinary ready settles below the original cap",savedCharge(settings,{...baseJob,credits:80})===60);
  check("legacy ready hold cannot exceed the originally approved cap",savedCharge(settings,{...baseJob,credits:200})===93);
  check("zero provider usage is distinguished from missing usage",providerCredits(0)===0&&providerCredits(null)===null&&providerCredits("")===null&&providerCredits(-4)===null&&savedCharge(settings,{...baseJob,credits:0})===0);
  check("pack fixed price remains fixed",savedCharge(settings,{...baseJob,mode:"sheet",credit_flat:25,credits:0})===25);
  check("ordinary HD variable cost is still limited by its existing hold",savedCharge(settings,{...baseJob,mode:"outfit",credit_flat:null,credits:4})===3);
  const f=fake();f.fail(true);check("temporary settlement error leaves saved job pending",!(await reconcileSavedCredits(f.db,settings,baseJob)).ok);
  f.fail(false);check("later check settles the very same saved job", (await reconcileSavedCredits(f.db,settings,baseJob)).charged===93);
  check("retry returns the recorded charge without any second settlement",(await reconcileSavedCredits(f.db,settings,baseJob)).charged===93&&f.attempts===2&&f.rows.length===2);
  const lost=fake();lost.lose(true);check("lost RPC response is reconciled from the ledger",(await reconcileSavedCredits(lost.db,settings,baseJob)).charged===93&&lost.rows.length===2);
  const unavailable=fake();unavailable.readFails(true);check("ledger read failure does not settle blindly",!(await reconcileSavedCredits(unavailable.db,settings,baseJob)).ok&&unavailable.attempts===0);
  const s=fake();check("missing price settings do not charge the whole reserve",!(await reconcileSavedCredits(s.db,null,baseJob)).ok&&s.attempts===0);
  const free=fake([]);check("included picture or free redo does not touch the wallet",(await reconcileSavedCredits(free.db,settings,baseJob)).ok&&free.attempts===0);
  const release=fake([{kind:"hold",credits:-140},{kind:"release",credits:140}]);check("already refunded job remains free",(await reconcileSavedCredits(release.db,settings,baseJob)).charged===0&&release.attempts===0);
  const race=fake();const both=await Promise.all([reconcileSavedCredits(race.db,settings,baseJob),reconcileSavedCredits(race.db,settings,baseJob)]);check("concurrent checks see only one final ledger entry",both.every(x=>x.ok&&x.charged===93)&&race.rows.length===2);
  // Evaluate the real Tap & Go page pricing helpers, without mounting the page or calling any service.
  const ready=read("hq/ready/ready.js"),start=ready.indexOf("const  cents="),end=ready.indexOf("const ls=",start);
  const ui={wal:{prices:prices(settings)},walPays:()=>true,walFmt:String};vm.createContext(ui);
  vm.runInContext("const OWN_CR=15,FILM_CR=123;"+ready.slice(start,end)+"\nthis.api={needIn,lookEstimate,priceLabel,filmIn,filmCost,approval,samePay};",ui);
  check("Tap & Go HD look uses the server hold",ui.api.needIn(15)===holdHd(settings));
  check("Tap & Go budget look displays its full maximum",ui.api.needIn(4)===holdFor(settings,"picture",4));
  const budget=ui.api.lookEstimate(4), budgetMax=ui.api.needIn(4), lookApproval=ui.api.approval(budgetMax,budget);
  check("Standard outfit distinguishes the usual cost from maximum",budget===3&&budgetMax===7&&ui.api.priceLabel(budgetMax,budget)==="Usually 3 credits · max 7 credits");
  check("Standard outfit approval sets the actual maximum and reservation",lookApproval.price==="about 3 credits"&&lookApproval.reserve===7&&lookApproval.maxCredits===7&&lookApproval.ask);
  check("HD outfit does not invent a lower estimate",ui.api.lookEstimate(15)===ui.api.needIn(15)&&!ui.api.approval(ui.api.needIn(15),ui.api.lookEstimate(15)).reserve);
  check("mixed outfits preserve the exact sum of estimates and caps",ui.api.priceLabel(ui.api.needIn(4)+ui.api.needIn(15),ui.api.lookEstimate(4)+ui.api.lookEstimate(15))==="Usually 15 credits · max 19 credits");
  check("Tap & Go film explicitly asks to approve the server maximum",ui.api.filmCost()==="up to 93 credits"&&ui.api.approval(93).ask);
  check("multiple looks add their individual maximums",ui.api.needIn(15)+2*ui.api.needIn(4)===holdHd(settings)+2*holdFor(settings,"picture",4));
  ui.walPays=()=>false;check("own-key mode stays in provider units and is not a credits approval",ui.api.needIn(15)===15&&ui.api.lookEstimate(15)===15&&ui.api.priceLabel(15,15)==="about 8¢"&&ui.api.filmIn()===123&&!ui.api.approval(123).ask&&!ui.api.samePay(true));
  const server=read("supabase-functions/studio-make/index.ts");
  const sql=read("supabase-functions/sql/studio_credit_atomic_dec26.sql");
  check("price/payment mismatch is rejected before the hold",sql.indexOf("need>p_max")<sql.indexOf("public.credits_hold(p_user,j.id")&&server.includes('(approvedPay === "credits") !== payCredits'));
  check("saved working result is retried before any media provider check",server.indexOf("return finishSaved(j);")<server.indexOf("let r = await kie(jobKey,")&&server.includes("if (!settled.ok) return creditPending();"));
  const finalOnce=read("supabase-functions/sql/studio_credit_final_once_dec26.sql");
  check("additional schema safeguard requires a single final outcome per job",/create unique index if not exists credit_ledger_final_once\s+on public.credit_ledger\(job_id\)\s+where job_id is not null and kind in \('settle','release'\)/i.test(finalOnce)&&finalOnce.includes("having count(*) > 1"));
  check("all three Tap & Go entry points carry the approved maximum",(ready.match(/confirm:paid, max_credits:paid\?/g)||[]).length===3);
  for(const t of tests)console.log("PASS",t);
  console.log(tests.length+" ordinary-credit checks passed with mocked data; no provider or database calls.");
})().catch(e=>{console.error(e);process.exitCode=1;});
