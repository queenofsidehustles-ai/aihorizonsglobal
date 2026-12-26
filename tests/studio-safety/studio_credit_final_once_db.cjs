"use strict";
// LOCAL THROWAWAY POSTGRES ONLY. No Supabase, network, provider, or live account.
// Create database launch_credit_test on your local /tmp socket port 5544,
// load credit_db/base.sql once on the cluster (roles), then credit_db/schema.sql
// and credit_db/hold_live.sql into launch_credit_test. Run this script from the repo.
// PG_MODULE=/path/to/pg node tests/studio-safety/studio_credit_final_once_db.cjs
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const {Pool}=require(process.env.PG_MODULE||"pg");
const root=path.join(__dirname,"../.."),read=p=>fs.readFileSync(path.join(root,p),"utf8");
const pool=new Pool({host:"/tmp",port:5544,user:"postgres",database:"launch_credit_test",max:8});
const Q=async(s,a)=> (await pool.query(s,a)).rows;
const uid=()=>crypto.randomUUID();
// Use the exact old definitions in the repo, not the shortened locked fixture.
// The currently deployed production definitions still need a read-only comparison.
const legacy=read("supabase-functions/_database/dream_credits.sql");
const definition=name=>{
 const start=legacy.indexOf("create or replace function public."+name+"(");
 assert(start>=0);const stop=legacy.indexOf("end $$;",start);assert(stop>start);
 return legacy.slice(start,stop+"end $$;".length);
};
async function race(reverse){
 const m=uid(),j=uid();
 await Q("insert into auth.users values($1)",[m]);
 await Q("insert into credit_wallets(user_id,balance) values($1,100)",[m]);
 await Q("insert into credit_ledger(user_id,kind,credits) values($1,'purchase',100)",[m]);
 await Q("select credits_hold($1,$2,7,'test')",[m,j]);
 const lock=await pool.connect();
 try{
  await lock.query("begin");
  // Make both legacy functions reach their update together.
  await lock.query("select balance from credit_wallets where user_id=$1 for update",[m]);
  const finish=()=>Q("select public.credits_settle($1,3,4)",[j]);
  const refund=()=>Q("select public.credits_release($1,'test')",[j]);
  const first=reverse?refund:finish, second=reverse?finish:refund;
  const work=Promise.allSettled([first(),second()]);
  let waiting=false;
  for(let i=0;i<100;i++){
   const r=await Q("select count(*)::int as n from pg_stat_activity where datname=current_database() and wait_event_type='Lock' and (query like 'select public.credits_settle(%' or query like 'select public.credits_release(%')");
   if(r[0].n>=2){waiting=true;break;}
   await new Promise(r=>setTimeout(r,20));
  }
  await lock.query("commit");
  const result=await work;
  assert(waiting,"test did not force both old finalizers to compete");
  assert.equal(result.filter(r=>r.status==="fulfilled").length,1);
  assert.equal(result.find(r=>r.status==="rejected").reason.code,"23505");
  const final=await Q("select kind,credits from credit_ledger where job_id=$1 and kind in ('settle','release')",[j]);
  assert.equal(final.length,1);
  const [{balance}]=await Q("select balance from credit_wallets where user_id=$1",[m]);
  const [{total}]=await Q("select sum(credits)::int as total from credit_ledger where user_id=$1",[m]);
  assert.equal(balance,total);
  assert.equal(balance,final[0].kind==="settle"?97:100);
  // Repeated checks, even through the older functions, cannot change this outcome.
  await Promise.all([finish(),refund(),finish(),refund()]);
  assert.equal((await Q("select balance from credit_wallets where user_id=$1",[m]))[0].balance,balance);
 }finally{
  try{await lock.query("rollback");}catch{}lock.release();
 }
}
(async()=>{
 assert.equal((await Q("select current_database() as db, inet_server_addr() is null as local"))[0].db,"launch_credit_test");
 assert.equal((await Q("select inet_server_addr() is null as local"))[0].local,true);
 await Q(definition("credits_settle"));await Q(definition("credits_release"));
 const migration=read("supabase-functions/sql/studio_credit_final_once_dec26.sql");
 await Q(migration);await Q(migration);
 await race(false);await race(true);
 console.log("PASS: migration twice; exact repo-era settle/release race in both orders; one final entry, correct balance, repeats harmless.");
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>pool.end());
