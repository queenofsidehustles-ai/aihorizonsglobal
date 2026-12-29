"use strict";
// The lip combo recipe, from price to joined clips, on the real SQL files in an in-memory Postgres. No provider calls, no network.
// Needs @electric-sql/pglite (npm i @electric-sql/pglite anywhere, then PGLITE=<path to node_modules>).
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),{stripTypeScriptTypes}=require("node:module"),crypto=require("node:crypto");
const base=path.resolve(__dirname,"../.."),read=f=>fs.readFileSync(path.join(base,f),"utf8");
let PGlite;try{({PGlite}=require(process.env.PGLITE?path.join(process.env.PGLITE,"@electric-sql/pglite"):"@electric-sql/pglite"));}catch{console.log("SKIPPED: @electric-sql/pglite isn't installed");process.exit(0);}
const LIVE=process.env.LIVE==="1";
const plain=t=>stripTypeScriptTypes(t,{mode:"strip"}).replace(/^import .*$/gm,"").replace(/\bexport /g,"");
const c={crypto};vm.createContext(c);vm.runInContext("const L=(()=>{"+plain(read("supabase-functions/studio-make/lipcombo.ts"))+";return{isCombo,comboParts,comboStill,comboClip,PICS,CLIPS}})();const {isCombo,comboParts,comboStill,comboClip,PICS,CLIPS}=L;"+plain(read("supabase-functions/studio-make/director.ts"))+"\nthis.api={director,PICS,CLIPS,comboParts};",c);
const {director,PICS,CLIPS,comboParts}=c.api;
const uid="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",other="eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",cid="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",pid=n=>"cccccccc-cccc-4ccc-8ccc-cccccccccc0"+n;
const plan={character_id:cid,type:"lip",sound:"natural",recipe:"combo",vision:"Lip combo by my window",title:"My lip combo",shots:[2,3,3,3,4].map(seconds=>({seconds,camera:"Close-up",action:"Apply",ending:"Done"}))};
const refs={liner:{kind:"product",id:pid(1)},color:{kind:"product",id:pid(2)},gloss:{kind:"product",id:pid(3)}};
async function world(balance=300){
  const pg=new PGlite();
  const credits=read("supabase-functions/_database/dream_credits.sql"),fn=n=>{const i=credits.search(new RegExp("create or replace function public\\."+n+"\\(","i")),end=credits.indexOf("$$;",credits.indexOf("$$",i)+2);assert(i>=0,n);return credits.slice(i,end+3);};
  await pg.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);
   create table credit_wallets(user_id uuid primary key,balance int not null,updated_at timestamptz);create table credit_ledger(id serial,user_id uuid,kind text,credits int,balance_after int,job_id uuid,what text,kie_credits numeric,note text,created_at timestamptz default now());
   create table make_jobs(id uuid primary key,user_id uuid,character_id uuid,mode text,title text,scene text,category text,source_path text,paid_with text,by_dramatina boolean,task_id text,status text not null default 'working',result_path text,error text,credits numeric,updated_at timestamptz default now(),created_at timestamptz default now());
   create table characters(id uuid primary key,user_id uuid,name text,lock text,sheet_path text,face_path text);create table my_products(id uuid primary key,user_id uuid,image_path text);create table shoot_list(id uuid,user_id uuid,character_id uuid,picture_path text);create table story_sets(id uuid,user_id uuid,picture_path text);create table video_plans(id uuid default gen_random_uuid(),user_id uuid, ref text,filmed boolean,video_path text);
   insert into auth.users values('${uid}'),('${other}');insert into credit_wallets values('${uid}',${balance},now());insert into characters values('${cid}','${uid}','Ann','','${uid}/sheet',null);
   insert into my_products values('${pid(1)}','${uid}','${uid}/liner'),('${pid(2)}','${uid}','${uid}/color'),('${pid(3)}','${uid}','${uid}/gloss');`);
  for(const n of ["credits_hold","credits_settle","credits_release"])await pg.exec(fn(n));
  if(LIVE)await pg.exec("create table credit_settings(id int primary key,enabled boolean);insert into credit_settings values(1,true);");
  // LIVE=1: the one file for the live database. Either way it runs twice at the end: safe to run again.
  for(const f of LIVE?["lip_combo_live.sql","lip_combo_live.sql"]:["director.sql","director2.sql","director3.sql","director4.sql","director4.sql"])await pg.exec(read("supabase-functions/studio-make/"+f)); // the last one twice: safe to run again
  const one=async(q,v)=>(await pg.query(q,v)).rows[0],calls=[];
  const db={from(t){const w=[],v=[];let op="select",data,lim="";const add=(k,o,x)=>{v.push(x);w.push(`"${k}"${o}$${v.length}`);};
    const run=async()=>{try{if(op==="update"){const set=Object.entries(data).map(([k,x])=>{v.push(x&&typeof x==="object"?JSON.stringify(x):x);return `"${k}"=$${v.length}`;}).join(",");return{data:(await pg.query(`update ${t} set ${set} where ${w.join(" and ")} returning *`,v)).rows};}return{data:(await pg.query(`select * from ${t} where ${w.join(" and ")||"true"}${lim}`,v)).rows};}catch(e){return{error:e};}};
    const q={select:()=>q,eq(k,x){add(k,"=",x);return q},in(k,x){w.push(`"${k}" in (${x.map(y=>{v.push(y);return "$"+v.length;}).join(",")||"null"})`);return q},is(k){w.push(`"${k}" is null`);return q},limit(n){lim=" limit "+n;return q},update(d){op="update";data=d;return q},maybeSingle:async()=>{const r=await run();return r.error?r:{data:r.data[0]||null};},then:(ok,no)=>run().then(ok,no)};return q;},
   async rpc(n,a){const k=Object.keys(a);try{const r=await pg.query(`select public.${n}(${k.map((x,i)=>`${x}=>$${i+1}`).join(",")}) r`,k.map(x=>a[x]&&typeof a[x]==="object"?JSON.stringify(a[x]):a[x]));return{data:r.rows[0].r};}catch(e){return{error:e};}}};
  const ctx={db,uid,CS:{picture_markup:1.5,video_markup:1.5},credOn:true,enabled:true,out:(d,http=200)=>({...d,http}),signed:async(b,p)=>"https://x.invalid/"+b+"/"+p,kie:async(k,route,body)=>{calls.push(body);return{code:200,data:{taskId:"t"+calls.length}};},host:"k",safeAdd:s=>s,kidChar:async()=>false};
  const call=(action,x={},u=ctx)=>director({action,...x},u);
  const end=(id,o={})=>pg.query("update make_jobs set status=$2,credits=$3,result_path=$4 where id=$1",[id,o.status||"done",o.credits===undefined?12:o.credits,o.status==="failed"?null:uid+"/shoot/"+id]);
  const bal=async()=>(await one("select balance from credit_wallets where user_id=$1",[uid])).balance;
  const start=async()=>{const q=await call("director_quote",{...plan,refs});assert(q.ok,q.error);const a=await call("director_approve",{run_id:q.run_id,max:q.max});assert(a.ok,a.error);return q.run_id;};
  const next=id=>call("director_next",{run_id:id});
  // Makes parts until the run asks for something.
  const go=async(id,o)=>{for(let i=0;i<40;i++){const j=await next(id);assert(j.ok,j.error);if(j.status==="retry")continue;if(j.status!=="working")return j;await end(j.job_id,o?.(j)||{});}throw Error("never stops");};
  return {pg,one,db,ctx,calls,call,end,bal,start,next,go};
}
const T=[];
T.push(["the price is 200 at most, and the page works it out the same way",async()=>{
  const p=comboParts(1.5,1.5,()=>"x");assert.equal(p.max,200);assert.equal(p.jobs.length,12);assert(CLIPS.every(x=>x.prompt.length<=1500));
  const m={exports:{}},g={window:{}};vm.createContext(g);vm.runInContext(read("hq/create-content.js"),g);const cc=g.window.CREATE_CONTENT||vm.runInContext("CREATE_CONTENT",g);
  for(const k of [1,1.5,2]){assert.equal(cc.comboEstimate({picture_markup:k,video_markup:k}).max,comboParts(k,k,()=>"x").max);}assert.equal(cc.comboEstimate({}),null);
}]);
T.push(["whole recipe: two approvals, eight pictures, four clips, one charge, then the join",async()=>{
  const w=await world(),id=await w.start();assert.equal(await w.bal(),100);
  let j=await w.go(id);assert.equal(j.status,"approve");assert.equal(j.gate,"look");assert.equal(w.calls.length,1);assert.equal(j.pictures.length,1);
  assert.equal((await w.next(id)).status,"approve");assert.equal(w.calls.length,1);
  assert((await w.call("director_answer",{run_id:id,gate:"pictures",use:true})).error,"can't skip ahead");
  assert((await w.call("director_answer",{run_id:id,gate:"look",use:true})).ok);
  j=await w.go(id);assert.equal(j.gate,"pictures");assert.equal(w.calls.length,8);assert.equal(j.pictures.map(x=>x.label).join("|"),"Bare lips|Liner done|Lip color next|Lip color on|Lip color on, gloss next|Gloss on|Finished look|Showing it off");
  assert(w.calls.every(x=>x.model.includes("sunburst")),"no video before her approval");
  assert((await w.call("director_answer",{run_id:id,gate:"pictures",use:true})).ok);
  j=await w.go(id,x=>x.mode==="ready"?{credits:41}:{});assert.equal(j.status,"done");
  const v=w.calls.slice(8);assert.equal(v.length,4);assert.equal(v.map(x=>x.input.duration).join(),"5,4,5,4");
  for(const x of v){assert.equal(x.model,"bytedance/seedance-2-mini");assert(x.input.first_frame_url&&x.input.last_frame_url&&!x.input.reference_image_urls);assert.equal(x.input.generate_audio,false);}
  const run=await w.one("select * from director_runs where id=$1",[id]),at=k=>run.manifest.jobs.find(x=>x.step===k&&x.mode==="scene").id;
  assert(v[0].input.first_frame_url.endsWith(at("liner0"))&&v[0].input.last_frame_url.endsWith(at("liner1")));assert(v[1].input.first_frame_url.endsWith(at("color0")));assert(v[2].input.first_frame_url.endsWith(at("gloss0")));assert(v[3].input.last_frame_url.endsWith(at("face1")));
  assert.equal(j.charged,8*9+31+25+31+25);assert.equal(await w.bal(),300-j.charged);
  const a=await w.call("director_active");assert.equal(a.status,"join");assert.equal(a.run_id,id);
  const cl=await w.call("director_clips",{run_id:id});assert.equal(Object.keys(cl.clips).sort().join(),"color,gloss,liner,look");
  assert.equal((await w.call("director_status",{run_id:id})).status,"join");assert((await w.call("director_joined",{run_id:id})).error);await w.pg.query("insert into video_plans(user_id,ref,filmed,video_path) values($1,$2,true,$3)",[uid,"combo-"+id,uid+"/reels/combo-"+id+".mp4"]);assert((await w.call("director_joined",{run_id:id})).ok);assert.equal((await w.call("director_active")).status,"none");assert.equal(await w.bal(),300-j.charged);
}]);
T.push(["each picture sees only its own product, and copies the right one",async()=>{
  const w=await world(),id=await w.start();await w.go(id);await w.call("director_answer",{run_id:id,gate:"look",use:true});await w.go(id);
  const by=Object.fromEntries(PICS.map((x,i)=>[x.key,w.calls[i].input]));
  assert(by.gloss0.prompt.startsWith("EXTREME CLOSE-UP"));assert(by.gloss0.prompt.includes("quarter of the lip deep"));assert(!/caramel|brown/i.test(PICS.map(x=>x.change||"").join()+Object.values(by).map(x=>x.prompt).join()+CLIPS.map(x=>x.prompt).join()),"no shade of ours in her video");
  for(const [k,tool] of [["gloss1","gloss"],["liner1","liner"],["liner0","liner"],["color0","color"],["color1","color"]]){assert(by[k].prompt.startsWith("Edit Picture 1"));assert.equal(by[k].input_urls.length,2);assert(by[k].input_urls[1].endsWith("/"+tool));}
  assert.equal(by.face1.input_urls.length,1);assert(by.face0.input_urls.some(u=>u.includes("/shoot/")));assert(by.face0.prompt.includes("No products in view"));assert(by.face0.prompt.includes(plan.vision));
}]);
T.push(["stopping costs only the pictures made",async()=>{
  const w=await world(),id=await w.start();await w.go(id);let j=await w.call("director_answer",{run_id:id,gate:"look",use:false});assert.equal(j.status,"stopped");assert.equal(j.charged,9);assert.equal(await w.bal(),291);assert.equal((await w.next(id)).status,"stopped");assert.equal(w.calls.length,1);
  assert((await w.call("director_answer",{run_id:id,gate:"look",use:false})).error);assert.equal(await w.bal(),291);
}]);
T.push(["free fixes: one per picture, two per video, never charged, nothing filmed meanwhile",async()=>{
  const w=await world(),id=await w.start();let j=await w.go(id);
  assert((await w.call("director_fix",{run_id:id,job_id:j.pictures[0].job_id,fix:"x"})).error);assert((await w.call("director_fix",{run_id:id,job_id:j.pictures[0].job_id,fix:"Make the liner thicker"})).ok);
  j=await w.go(id);assert.equal(j.gate,"look");assert.equal(j.pictures.length,1);assert.equal(j.pictures[0].fixed,true);assert.equal(j.fixes_left,1);assert(w.calls[1].input.prompt.includes("Change ONLY this: Make the liner thicker"));
  assert((await w.call("director_fix",{run_id:id,job_id:j.pictures[0].job_id,fix:"Thicker again"})).error);
  await w.call("director_answer",{run_id:id,gate:"look",use:true});j=await w.go(id);const n=w.calls.length,p=j.pictures.find(x=>x.label==="Finished look");
  assert((await w.call("director_fix",{run_id:id,job_id:p.job_id,fix:"Her face looks different"})).ok);j=await w.go(id);assert.equal(j.gate,"pictures");assert.equal(w.calls.length,n+1);assert(!w.calls[n].input.prompt.startsWith("Edit"),"a wrong person starts that picture again");assert(w.calls[n].input.prompt.includes("Her face looks different"));assert.equal(j.fixes_left,0);
  assert((await w.call("director_fix",{run_id:id,job_id:j.pictures[0].job_id,fix:"One more please"})).error);
  await w.call("director_answer",{run_id:id,gate:"pictures",use:true});j=await w.go(id,x=>x.mode==="ready"?{credits:41}:{});assert.equal(j.charged,8*9+112);
  assert.equal(Number((await w.one("select kie_credits k from credit_ledger where kind='settle'")).k),10*12+4*41,"the studio's own cost counts the fixes");
}]);
T.push(["a clip that fails free is tried once more, then everything comes back",async()=>{
  for(const twice of [false,true]){const w=await world(),id=await w.start();await w.go(id);await w.call("director_answer",{run_id:id,gate:"look",use:true});await w.go(id);await w.call("director_answer",{run_id:id,gate:"pictures",use:true});
    let fails=0;const j=await w.go(id,x=>x.mode==="ready"&&x.n===2&&(twice||!fails)&&++fails?{status:"failed",credits:0}:x.mode==="ready"?{credits:41}:{});
    assert.equal(j.status,twice?"failed":"done");assert.equal(fails,twice?2:1);assert.equal(await w.bal(),twice?300:300-184);}
  // A failure the provider charged for is never tried again.
  const w=await world(),id=await w.start(),j=await w.go(id,()=>({status:"failed",credits:12}));assert.equal(j.status,"failed");assert.equal(w.calls.length,1);assert.equal(await w.bal(),300);
}]);
T.push(["off switch: nothing new is paid for",async()=>{
  const w=await world(),id=await w.start();await w.go(id);await w.call("director_answer",{run_id:id,gate:"look",use:true});w.ctx.enabled=false;assert.equal((await w.next(id)).status,"off");assert.equal(w.calls.length,1);
  w.ctx.enabled=true;await w.go(id);w.ctx.enabled=false;const j=await w.next(id);assert.equal(j.open,false);assert.equal((await w.call("director_fix",{run_id:id,job_id:j.pictures[0].job_id,fix:"Make it thicker"})).http,503);
  await w.call("director_answer",{run_id:id,gate:"pictures",use:true});assert.equal((await w.next(id)).status,"off");assert.equal(w.calls.length,8);
}]);
T.push(["nobody else can see, answer, fix or open it, and a member can't send her own clip",async()=>{
  const w=await world(),id=await w.start(),j=await w.go(id),o={...w.ctx,uid:other};
  for(const [a,x] of [["director_next",{}],["director_answer",{gate:"look",use:true}],["director_fix",{job_id:j.pictures[0].job_id,fix:"Change it all"}],["director_clips",{}],["director_joined",{}],["director_status",{}]])assert.equal((await w.call(a,{run_id:id,...x},o)).http,404,a);
  const q=await w.call("director_quote",{...plan,refs:{...refs,shot0:{kind:"picture",id:pid(1)}},clip:{prompt:"mine"},jobs:[],recipe:"combo"});assert(q.error);
  const r=await w.call("director_quote",{...plan,refs,clip:{prompt:"mine"},jobs:[]}),m=(await w.one("select manifest from director_runs where id=$1",[r.run_id])).manifest;assert.equal(m.clip,undefined);assert.equal(m.jobs.length,12);assert.equal(m.sound,"silent");
}]);
T.push(["two open pages can't start a part twice, and the database refuses a clip without her approval",async()=>{
  const w=await world(),id=await w.start();const [a,b]=await Promise.all([w.next(id),w.next(id)]);assert.equal(w.calls.length,1);assert([a,b].some(x=>x.status==="working"));
  await w.end((await w.one("select id from make_jobs")).id);const jobs=(await w.one("select manifest from director_runs where id=$1",[id])).manifest.jobs;
  const r=await w.db.rpc("director_claim",{p_user:uid,p_run:id,p_job:jobs[1].id,p_scene:"x",p_title:"x",p_source:null});assert.equal(r.data,false);
}]);
T.push(["left alone before filming: finished pictures cost only their actual charge, even between approvals",async()=>{
  for(const waiting of [true,false]){const w=await world(),id=await w.start();await w.go(id);if(!waiting)await w.call("director_answer",{run_id:id,gate:"look",use:true});
    await w.pg.exec("update director_runs set updated_at=now()-interval '4 days'");await w.db.rpc("director_sweep_due",{});assert.equal(await w.bal(),291);assert.equal((await w.one("select status from director_runs where id=$1",[id])).status,"stopped");}
}]);
T.push(["hidden hold, reserved job IDs, zero costs and unknown failure do not trigger a second payment",async()=>{
  const w=await world(),id=await w.start(),r=await w.one("select hold_id,manifest from director_runs where id=$1",[id]);
  assert.notEqual(r.hold_id,id);assert.equal((await w.one("select job_id from credit_ledger where kind='hold'")).job_id,r.hold_id);
  for(const k of [id,r.hold_id,r.manifest.jobs[0].id]){
    assert.equal((await w.db.rpc("director_reserved_id",{p_id:k})).data,true);
    assert.equal((await w.db.rpc("credits_hold",{p_user:uid,p_job:k,p_amount:10,p_what:"Picture"})).data,-1);
  }
  const j=await w.next(id);await w.end(j.job_id,{credits:0});await w.go(id);assert.equal((await w.call("director_answer",{run_id:id,gate:"look",use:false})).charged,0);assert.equal(await w.bal(),300);
  const id2=await w.start(),j2=await w.next(id2);await w.end(j2.job_id,{status:"failed",credits:null});assert.equal((await w.next(id2)).status,"failed");assert.equal(await w.bal(),300);
}]);
T.push(["real SQL pauses with credits disabled and refuses foreign picture paths",async()=>{
  const w=await world(),id=await w.start();w.ctx.credOn=false;assert.equal((await w.next(id)).status,"off");assert.equal(w.calls.length,0);
  w.ctx.credOn=true;await w.pg.query("update characters set sheet_path=$1 where id=$2",[other+"/sheet",cid]);assert((await w.call("director_quote",{...plan,refs})).error);
}]);
if(!LIVE)T.push(["real SQL claims an automatic picture check exactly once",async()=>{
  const w=await world(),q=await w.call("director_quote",{...plan,refs,recipe:"other"});
  assert(q.ok);assert((await w.call("director_approve",{run_id:q.run_id,max:q.max})).ok);
  const j=await w.next(q.run_id);await w.end(j.job_id);let count=0;
  w.ctx.look=async()=>{count++;await new Promise(r=>setTimeout(r,40));return{ok:true,match:true,sure:true};};
  await Promise.all(Array.from({length:6},()=>w.next(q.run_id)));assert.equal(count,1);
  assert.equal(w.calls.length,2);
}]);
(async()=>{for(const [n,f] of T){try{await f();console.log("PASS "+n);}catch(e){console.error("FAIL "+n,e);process.exitCode=1;}}if(!process.exitCode)console.log(T.length+" lip combo recipe checks passed (real SQL, no provider calls)");})();
