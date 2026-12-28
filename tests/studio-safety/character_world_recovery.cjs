// Only a new disposable loopback PostgreSQL database. No provider or cloud calls.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {Client}=require(process.env.PG_MODULE||"pg");
const url=process.env.WORLD_PG_URL;
if(!url||!/^postgres(?:ql)?:\/\/(?:[^@/]+@)?(?:localhost|127\.0\.0\.1)(?::\d+)?\/dc_world_test(?:\?|$)/.test(url))throw Error("Use a fresh local dc_world_test database.");
const U="11111111-1111-4111-8111-111111111111", V="22222222-2222-4222-8222-222222222222";
const C="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", D="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const slots=["bedroom","closet","kitchen","bathroom","living_room","podcast_room","car","backyard","pool"];
let n=0;const ok=(cond,msg)=>{assert.ok(cond,msg);n++;console.log("PASS",msg);};
const denied=async(fn,msg)=>{await assert.rejects(fn);ok(true,msg);};
const read=f=>fs.readFileSync(path.join(__dirname,"../../supabase-functions/_database",f),"utf8");
(async()=>{
const db=new Client({connectionString:url});await db.connect();
try{
if((await db.query("select to_regclass('public.characters') as existing")).rows[0].existing)throw Error("Test DB is not empty");
await db.query(`
 create role anon;create role authenticated;create role service_role bypassrls;
 create schema auth;create schema storage;
 create table auth.users(id uuid primary key,email text);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create table public.characters(id uuid primary key,user_id uuid not null references auth.users(id), voice jsonb, lock text, sheet_path text, face_path text);
 create table public.make_jobs(id uuid primary key,user_id uuid not null,character_id uuid references public.characters(id) on delete set null,mode text not null,changes text,status text default 'working',result_path text);
 create table public.shoot_list(id uuid primary key,user_id uuid,character_id uuid,title text,scene text,category text,done boolean,picture_path text,video_path text);
 create table public.members(user_id uuid primary key);
 create table public.member_allowlist(email text,added_at timestamptz);
 create function public.is_member() returns boolean language sql stable security definer set search_path='' as $$select exists(select 1 from public.members where user_id=auth.uid())$$;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,metadata jsonb,unique(bucket_id,name));
 alter table storage.objects enable row level security;
 grant usage on schema storage,auth to authenticated,anon;
 grant select,insert,update,delete on storage.objects to authenticated,anon;
 create policy broad on storage.objects for all to authenticated,anon using(true) with check(true);
`);
await db.query("insert into auth.users values($1,'one@example.test'),($2,'two@example.test')",[U,V]);
await db.query("insert into public.members values($1),($2)",[U,V]);
await db.query("insert into public.characters(id,user_id) values($1,$2),($3,$4)",[C,U,D,V]);
await db.query(read("character_worlds.sql"));
await db.query("insert into public.dc_world_preview_members values($1),($2)",[U,V]);
const credit=read("dream_credits.sql");
await db.query(credit.slice(credit.indexOf("create table if not exists public.credit_settings"),credit.indexOf("alter table public.make_jobs")));
await db.query("alter table public.credit_settings add column own_key_until timestamptz");
for(const name of ["credits_hold","credits_settle","credits_release","credits_own_key_ok"]){const at=credit.indexOf("create or replace function public."+name+"(");assert.ok(at>=0);await db.query(credit.slice(at,credit.indexOf("$$;",at)+3));}
await db.query("insert into public.credit_wallets(user_id,balance) values($1,1000),($2,1000)",[U,V]);


await db.query(read("character_world_generation.sql"));
await db.query(read("character_world_tapgo.sql"));
await db.query(read("character_voice_projects.sql"));
await db.query(read("character_influencer_projects.sql"));
await db.query(read("character_world_recovery.sql"));await db.query(read("character_world_recovery.sql"));
const rpc=async(name,...args)=>(await db.query("select public."+name+"("+args.map((_,i)=>"$"+(i+1)).join(",")+") as result",args)).rows[0].result;
const g=(name,...args)=>rpc("dc_wg_"+name,...args);
const status=async id=>(await db.query("select status from public.dc_wg_steps where id=$1",[id])).rows[0].status;
const balance=async()=>(await db.query("select balance from public.credit_wallets where user_id=$1",[U])).rows[0].balance;
const reap=()=>rpc("dc_world_reap_stalled");
const hash="a".repeat(64);
await db.query("update public.credit_settings set own_key_until=null");
const setup=async(mode="credits",state="working",age="3 days",ready=false,mime=null)=>{
 const id=require("node:crypto").randomUUID();
 await db.query("insert into public.characters(id,user_id) values($1,$2)",[id,U]);
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[U]);await db.query("set role authenticated");
 await rpc("dc_world_save",id,0,"Luxury","Home","Cream","Car","",["living_room","kitchen"]);
 await db.query("reset role");
 const key=mode==="key"?hash:"",b=await g("quote",U,id,"budget",mode,key);
 const before=await balance();await g("confirm",U,b.id,key,true);const j=await g("claim",U,b.id,key);
 if(state==="working")await g("task",U,j.step,"mock-"+j.step);
 if(state==="uncertain")await g("fail",U,j.step,true,false);
 if(ready)await g("result_ready",U,j.step,4);
 if(mime){const ext={"image/png":"png","image/jpeg":"jpg","image/webp":"webp"}[mime];await db.query("insert into storage.objects(bucket_id,name,metadata) values('character-worlds',$1,$2)",[U+"/"+id+"/"+j.slot+"/"+j.step+"."+ext,{mimetype:mime,size:1234}]);}
 await db.query("update public.dc_wg_steps set started_at=clock_timestamp()-$2::interval where id=$1",[j.step,age]);
 return {id,b,j,before,key};
};
await db.query("set role authenticated");await denied(reap,"authenticated users cannot run recovery");await db.query("reset role");
const a=await setup("credits","working","3 days",true);
await denied(()=>g("abandon",U,a.b.id,a.j.step,true),"ready but unsaved picture cannot be manually abandoned");
await denied(()=>g("quote",U,a.id,"budget","credits",""),"stalled room blocks a fresh quote before recovery");
const other=new Client({connectionString:url});await other.connect();
try {
 await db.query("begin");await db.query("select id from public.dc_wg_batches where id=$1 for update",[a.b.id]);
 await other.query("set statement_timeout='3s'");
 ok((await other.query("select public.dc_world_reap_stalled() as r")).rows[0].r.room_recovered===0,"locked batch skipped");
 await db.query("rollback");
 await db.query("begin");await db.query("select id from public.dc_wg_steps where id=$1 for update",[a.j.step]);
 ok((await other.query("select public.dc_world_reap_stalled() as r")).rows[0].r.room_recovered===0,"locked step skipped");
 await db.query("rollback");
 await db.query("begin");ok((await reap()).room_recovered===1,"expired ready room without saved image recovered");
 ok((await other.query("select public.dc_world_reap_stalled() as r")).rows[0].r.room_recovered===0,"overlapping recovery skips locked batch");
 await db.query("commit");
}finally{await db.query("rollback");await other.end();}
ok(await balance()===a.before&&await status(a.j.step)==="abandoned","expired hold returned exactly once");
ok((await db.query("select state from public.dc_wg_batches where id=$1",[a.b.id])).rows[0].state==="cancelled"&&(await db.query("select count(*)::int as n from public.dc_wg_steps where batch_id=$1 and status='queued'",[a.b.id])).rows[0].n===0,"batch and queued steps cancelled");
ok((await reap()).room_recovered===0&&await balance()===a.before,"replay cannot refund twice");
await denied(()=>g("result_ready",U,a.j.step,4),"late result cannot charge");
await db.query("insert into storage.objects(bucket_id,name,metadata) values('character-worlds',$1,$2)",[U+"/"+a.id+"/"+a.j.slot+"/"+a.j.step+".png",{mimetype:"image/png",size:1234}]);
await denied(()=>g("publish",U,a.j.step,"image/png"),"late uploaded result cannot publish or settle");
ok((await g("quote",U,a.id,"budget","credits","")).count===2,"member can quote again after recovery");
const fresh=await setup("credits","working","1 hour"), grace=await setup("credits","working","23 hours",true);
const start=await setup("credits","starting","3 hours"),uncertain=await setup("credits","uncertain","3 hours"),working=await setup("credits","working","3 hours");
const k=await setup("key","working","3 days",true);
const before=await balance();
ok((await reap()).room_recovered===4,"all three expired in-flight states plus personal-key job unlocked");
ok(await balance()===before+start.b.maximum_each+uncertain.b.maximum_each+working.b.maximum_each,"only Dream Cast credit holds released");
ok(await status(fresh.j.step)==="working"&&await status(grace.j.step)==="working","active jobs and 24-hour ready grace left untouched");
ok(await status(k.j.step)==="abandoned"&&(await g("quote",U,k.id,"budget","key",hash)).count===2,"personal-key room unlocked with no credit refund");
for(const mime of ["image/png","image/jpeg","image/webp"]){
 const s=await setup("credits","working","3 days",true,mime);
 await reap();
 ok(await status(s.j.step)==="saved"&&await balance()===s.before-s.b.estimated_each,"saved "+mime+" published instead of discarded");
 const paid=await balance();await reap();ok(await balance()===paid,"published "+mime+" settled once");
}
console.log(n+" room recovery checks passed");
}finally{await db.end();}
})().catch(e=>{console.error(e);process.exitCode=1;});
