"use strict";
// Local contract checks only: these do NOT execute PL/pgSQL or call the live system.
const assert=require("node:assert/strict"), fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.join(__dirname,"../.."),read=p=>fs.readFileSync(path.join(root,p),"utf8");
const sql=read("supabase-functions/sql/studio_credit_atomic_dec26.sql"), server=read("supabase-functions/studio-make/index.ts"),html=read("hq/index.html"),agent=read("hq/agent.js");
let n=0;const check=(label,condition)=>{assert.ok(condition,label);n++;console.log("PASS",label)};
const between=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)+a.length));
const start=between(sql,"function public.studio_credit_start(","function public.studio_credit_return_failed(");
const back=between(sql,"function public.studio_credit_return_failed(","function public.studio_agent_approve(");
check("job lock and duplicate response precede all pack, hold and insert work",start.indexOf("pg_advisory_xact_lock")<start.indexOf("'started',false")&&start.indexOf("'started',false")<start.indexOf("public.credits_pack_use"));
check("price and balance rejection rolls back the pack and hold in same transaction",/begin[\s\S]*credits_pack_use[\s\S]*need>p_max[\s\S]*credits_hold[\s\S]*insert into public.make_jobs[\s\S]*exception[\s\S]*DC001[\s\S]*DC002/.test(start));
check("only confirmed first starts reach the provider",server.indexOf('if (!recorded.started) return')<server.indexOf('await kie(key, "/jobs/createTask", { model, input })')&&server.includes('if (recordError || !recorded)'));
check("return is locked, checks durable marker and restores only original pack",back.includes("for update")&&back.indexOf("if j.studio_credit_returned_at is not null")<back.indexOf("redos_left=redos_left+")&&back.includes("paid_job is not distinct from j.studio_credit_pack_job"));
check("unknown legacy included return cannot silently increase entitlements",back.includes("else legacy:=true;")&&server.includes("returned.legacy_pack_review"));
check("migration restricted to service role",sql.includes("from public,anon,authenticated")&&sql.includes("to service_role"));
check("wallet recovery only targets guarded no-task or failed jobs",sql.includes("studio_credit_guarded")&&sql.includes("task_id is null and made_at is null and result_path is null")&&sql.includes("studio_credit_returned_at is null"));
check("Dramatina approval and finalization are separate locked transactions",sql.includes("function public.studio_agent_approve")&&sql.includes("function public.studio_agent_finish")&&sql.includes("where id=p_run and user_id=p_user for update")&&agent.includes("max_credits:S.price"));
check("product free remake is zero-capped",html.includes('approved_pay:"credits",max_credits:0,product_job:true,remake_of:old'));
(async()=>{
 const calls=[], ctx={kieKeyGet:()=>"key",payFor:async()=>({who:"Test",ask:true,approvedPay:"credits",maxCredits:7}),payHold:async()=>true,mkId:()=>"job",mkCall:async b=>{calls.push(b);return {ok:false,error:"busy"}},mkBusy:()=>true,mkErr:()=>{},MK_DOWN:"busy",mkSleep:()=>{throw Error("should not retry");}};
 vm.createContext(ctx);vm.runInContext(between(html,"async function mkRun(","// Did it start?"),ctx);
 await ctx.mkRun({mode:"scene"});
 check("one approved paid tap sends exact maximum and never retries automatically",calls.length===1&&calls[0].max_credits===7&&calls[0].approved_pay==="credits");
 ctx.payFor=async()=>({priceUnavailable:true});await ctx.mkRun({mode:"scene"});
 check("unavailable quote starts nothing",calls.length===1);
 console.log(n+" atomic-credit contract checks passed (local only).");
})().catch(e=>{console.error(e);process.exitCode=1});
