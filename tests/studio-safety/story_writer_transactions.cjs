// Real PostgreSQL semantics through PGlite, entirely local. No connection, keys or credits.
// npm i --prefix /tmp/writer-db @electric-sql/pglite
// PGLITE=/tmp/writer-db/node_modules/@electric-sql/pglite node tests/studio-safety/story_writer_transactions.cjs
const assert=require("node:assert/strict"), fs=require("node:fs"), path=require("node:path"), {randomUUID}=require("node:crypto");
const {PGlite}=require(process.env.PGLITE||"@electric-sql/pglite");
const root=path.resolve(__dirname,"../.."), read=p=>fs.readFileSync(path.join(root,p),"utf8");
const db=new PGlite(), uid=randomUUID(), other=randomUUID(), series=randomUUID(), draft=randomUUID();
const wallet=read("supabase-functions/_database/dream_credits.sql"), story=read("supabase-functions/dreamcast/storyroom.sql");
const q=async(sql,params=[])=> (await db.query(sql,params)).rows;
const value=async(sql,params=[])=>Object.values((await q(sql,params))[0])[0];
const balance=()=>value("select balance from credit_wallets where user_id=$1",[uid]);
const claim=async(s,e,t,pay=true,pass=null,exp=null,user=uid)=>value("select story_writer_claim($1,$2,$3,$4,$5,10,$6,$7)",[user,s,e,t,pay,pass,exp]);
const stage=(s,e,t,result)=>value("select story_writer_stage($1,$2,$3,$4,$5::jsonb)",[uid,s,e,t,JSON.stringify(result)]);
const abort=(s,e,t,uncertain=false)=>q("select story_writer_abort($1,$2,$3,$4,$5)",[uid,s,e,t,uncertain]);
const finish=(s,e,t,rows,amount=3)=>value("select story_writer_finish($1,$2,$3,$4,$5::jsonb,$6,3)",[uid,s,e,t,JSON.stringify(rows),amount]);
const episodes=Array.from({length:3},(_,i)=>({n:i+1,title:"Episode "+(i+1),hook:"h",cliffhanger:"c"}));
const rows=Array.from({length:5},(_,i)=>({n:i+1,place:"Kitchen",who:"A",line:"Stop.",action:"A waits",picture_prompt:"still",film_prompt:"film"}));
const result={ok:true,args:{scenes:rows},credits:3,reviewed:true};
const storyData={title:"New title",logline:"l",story:"s",cast_list:[{name:"A"}],episodes};
let checks=0;
const eq=(a,b,why)=>{assert.deepEqual(a,b,why);checks++};
(async()=>{
 await db.exec("create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql as 'select null::uuid';");
 // Use the real repository's table definitions and wallet functions, not a fake settlement implementation.
 await db.exec(story.slice(story.indexOf("create table if not exists public.story_series"),story.indexOf("alter table public.story_series enable")));
 await db.exec(wallet.slice(wallet.indexOf("create table if not exists public.credit_wallets"),wallet.indexOf("alter table public.make_jobs")));
 await db.exec(wallet.slice(wallet.indexOf("create or replace function public.credits_hold"),wallet.indexOf("-- A paid pack")));
 await db.exec(read("supabase-functions/dreamcast/story_writer_safety.sql"));
 await db.exec(read("supabase-functions/dreamcast/story_writer_safety.sql")); // idempotent migration
 await q("insert into auth.users values ($1),($2)",[uid,other]);
 await q("insert into credit_wallets(user_id,balance) values ($1,100),($2,100)",[uid,other]);
 await q("insert into story_series(id,user_id,status,choices,episodes) values ($1,$2,'written','{\"len\":\"Under 1 minute\"}',$3::jsonb),($4,$2,'brief','{\"eps\":\"3\"}','[]')",[series,uid,JSON.stringify(episodes),draft]);
 eq(await value("select has_table_privilege('authenticated','story_writer_runs','SELECT')"),false,"private staged drafts");
 eq(await value("select has_function_privilege('authenticated','story_writer_claim(uuid,uuid,integer,uuid,boolean,integer,text,timestamp with time zone)','EXECUTE')"),false,"members cannot call service claim");
 eq(await value("select has_function_privilege('service_role','story_writer_finish(uuid,uuid,integer,uuid,jsonb,integer,numeric)','EXECUTE')"),true,"server can finalize");
 eq((await claim(series,1,randomUUID(),true,null,null,other)).status,"missing","other member cannot claim");
 let token=randomUUID(), duplicate=randomUUID();
 const both=await Promise.all([claim(series,1,token),claim(series,1,duplicate)]);
 eq(both.map(x=>x.status).sort(),["busy","write"],"only one request can start");
 if(both[0].status!=="write") [token,duplicate]=[duplicate,token];
 eq(await balance(),90,"one hold only");eq(await stage(series,1,token,result),true,"durable draft staged");
 eq(await finish(series,1,token,rows.slice(0,4)),false,"incomplete scene count not saved or settled");
 eq(await value("select count(*)::int from story_scenes"),0,"no partial storyboard");
 await abort(series,1,token);eq(await balance(),100,"all credits returned after failure");
 token=randomUUID();let again=await claim(series,1,token);eq(again.status,"ready","recover without another provider call");eq(again.result,result,"same result and cost recovered");
 // Simulate an accounting failure after insertion: both row writes and settlement must roll back.
 await db.exec("create function fail_settle() returns trigger language plpgsql as $$begin if new.kind='settle' then raise exception 'simulated settlement failure'; end if; return new; end$$; create trigger fail_settle before insert on credit_ledger for each row execute function fail_settle();");
 await assert.rejects(()=>finish(series,1,token,rows),/simulated settlement failure/);checks++;
 eq(await value("select count(*)::int from story_scenes"),0,"settle failure rolls back scene save");
 await abort(series,1,token);eq(await balance(),100,"settlement failure refunds hold");
 await db.exec("drop trigger fail_settle on credit_ledger; drop function fail_settle();");
 token=randomUUID();eq((await claim(series,1,token)).status,"ready","retry saved draft");eq(await finish(series,1,token,rows),true,"save and settle together");
 eq(await balance(),97,"charged once, actual cost");eq(await value("select count(*)::int from credit_ledger where kind='settle'"),1,"only one settle");
 eq((await claim(series,1,randomUUID())).status,"saved","repeat cannot charge");eq(await balance(),97,"repeat has no cost");
 // Valid server pass can be consumed only once, even after a user deletes a saved board.
 const sig="a".repeat(64),exp=new Date(Date.now()+300000).toISOString(); token=randomUUID();
 eq((await claim(series,2,token,false,sig,exp)).status,"write","single signed continuation");
 eq((await claim(series,2,randomUUID(),false,sig,exp)).status,"replayed","replay rejected");
 eq(await stage(series,2,token,result),true,"personal-key answer kept");await abort(series,2,token);
 token=randomUUID();eq((await claim(series,2,token,false)).status,"ready","personal-key result recovered");
 eq(await finish(series,2,token,rows,null),true,"personal-key save completes without wallet");
 eq(await balance(),97,"personal-key wallet untouched");
 // Uncertain personal-key outcome and expired wallet-hold reconciliation.
 token=randomUUID();eq((await claim(series,3,token,false)).status,"write","personal-key write starts");
 await q("update story_writer_runs set lease_until=now()-interval '1 minute' where token=$1",[token]);
 eq(await value("select story_writer_reap($1)",[uid]),1,"expired personal job reconciled");
 eq((await claim(series,3,randomUUID(),false)).status,"uncertain","no blind personal-key retry");
 // Series write exactly once, one charge; editing during a write cannot erase a changed story.
 token=randomUUID();eq((await claim(draft,0,token)).status,"write","series claim");
 eq((await claim(draft,0,randomUUID())).status,"busy","concurrent series refused");
 eq(await stage(draft,0,token,{ok:true,args:storyData}),true,"series draft kept");
 eq(await finish(draft,0,token,{...storyData,episodes:episodes.slice(0,2)}),false,"series count checked");
 await q("update story_series set idea='changed by member',updated_at=now()+interval '1 second' where id=$1",[draft]);
 eq(await finish(draft,0,token,storyData),false,"stale story does not overwrite edit");
 await abort(draft,0,token);eq(await balance(),97,"stale story hold returned");
 token=randomUUID();eq((await claim(draft,0,token)).status,"write","member can request changed story");
 await q("update story_writer_runs set lease_until=now()-interval '1 minute' where token=$1",[token]);
 eq(await value("select story_writer_reap($1)",[uid]),1,"expired wallet run reaped");eq(await balance(),97,"expired wallet hold returned");
 token=randomUUID();eq((await claim(draft,0,token)).status,"write","new series attempt");
 eq(await stage(draft,0,token,{ok:true,args:storyData}),true,"ready series staged");
 eq(await finish(draft,0,token,storyData),true,"series saved and charged together");
 eq(await balance(),94,"series charged once");eq((await claim(draft,0,randomUUID())).status,"saved","series replay not paid");
 console.log("story_writer_transactions: "+checks+" local PostgreSQL checks passed (no live database or credits).");
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>db.close());
