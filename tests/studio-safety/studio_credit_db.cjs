// Runs studio_credit_atomic_dec26.sql on a throwaway local Postgres (/tmp:5544). Never point it at Supabase.
// Setup: load credit_db/base.sql once, then for a database named live or test: schema.sql, hold_<name>.sql, the SQL file. PG_MODULE=<path to the pg package> node studio_credit_db.cjs live
const {Pool}=require(process.env.PG_MODULE||'pg');const crypto=require('crypto');
const pool=new Pool({host:'/tmp',port:5544,user:'postgres',database:process.argv[2],max:30});const Q=(s,v)=>pool.query(s,v).then(r=>r.rows);const id=()=>crypto.randomUUID();
let ok=0,bad=0;const T=(n,c,x='')=>{c?ok++:bad++;console.log((c?'PASS ':'FAIL ')+n+(c?'':'  ['+x+']'))};
const mem=async b=>{const u=id(),c=id();await Q('insert into auth.users values($1)',[u]);await Q('insert into credit_wallets(user_id,balance) values($1,$2)',[u,b]);await Q("insert into credit_ledger(user_id,kind,credits) values($1,'purchase',$2)",[u,b]);return{u,c}};
const bal=async m=>(await Q('select balance from credit_wallets where user_id=$1',[m.u]))[0].balance;
const sum=async m=>Number((await Q('select sum(credits) s from credit_ledger where user_id=$1',[m.u]))[0].s);
const st=(m,j,need,o={})=>Q('select studio_credit_start($1,$2,$3,$4,$5,$6,$7) r',[m.u,JSON.stringify({user_id:m.u,mode:'scene',paid_with:'credits',...j}),need,'t',o.pack?JSON.stringify(o.pack):null,o.max??null,o.run||null]).then(r=>r[0].r).catch(e=>({err:e.message}));
const ret=(m,j,s=false)=>Q('select studio_credit_return_failed($1,$2,$3) r',[m.u,j,s]).then(r=>r[0].r).catch(e=>({err:e.message}));
const fail=j=>Q("update make_jobs set status='failed',error='x' where id=$1",[j]);
const S=JSON.stringify;
(async()=>{
 {const m=await mem(100),j=id();const a=await Promise.all(Array.from({length:20},()=>st(m,{id:j},7,{max:7})));T('20 taps at once: one start, one hold',a.filter(x=>x.started).length===1&&await bal(m)===93,S(a[0]));
  const b=await Promise.all(Array.from({length:20},()=>ret(m,j)));T('return refused while still working',b.every(x=>x.ok===false),S(b[0]));
  await fail(j);const r=await Promise.all(Array.from({length:20},()=>ret(m,j)));T('failed: 20 return checks at once give back exactly once',r.every(x=>x.ok)&&await bal(m)===100&&await sum(m)===100,S(r[0])+' bal '+await bal(m));}
 {const m=await mem(5),j=id();const a=await st(m,{id:j},7);T('too few credits: nothing saved',a.reason==='nocredits'&&await bal(m)===5&&!(await Q('select 1 from make_jobs where id=$1',[j])).length,S(a));}
 {const m=await mem(50);const a=await st(m,{id:id()},9,{max:7});T('price above what she approved: refused',a.reason==='price_changed'&&await bal(m)===50,S(a));}
 {const m=await mem(50),n=await mem(50),j=id();await st(m,{id:j},7);const a=await st(n,{id:j},7);T("another member can't use her request",a.ok===false&&await bal(n)===50,S(a));}
 {const m=await mem(100),pk={engine:'gpt',price:25,redos:1,label:'New character'},j1=id(),j2=id(),j3=id();
  const a=await st(m,{id:j1,mode:'try_on',character_id:m.c},15,{pack:pk});T('new character: one price',a.credit_part==='pack'&&await bal(m)===75,S(a));
  const w=await st(m,{id:j2,mode:'change',character_id:m.c},15,{pack:pk});T('free redo waits for first picture',w.reason==='pack_pending',S(w));
  await Q("update make_jobs set status='done',result_path='p' where id=$1",[j1]);
  const r=await st(m,{id:j2,mode:'change',character_id:m.c},15,{pack:pk});T('free redo is free',r.credit_part==='redo'&&await bal(m)===75,S(r));
  await fail(j2);const back=[await ret(m,j2),await ret(m,j2)];const p=(await Q('select * from credit_character_packs where user_id=$1',[m.u]))[0];T('failed free redo comes back once',p.redos_left===1&&back.every(x=>x.ok),S(back)+S(p));
  const s=await st(m,{id:j3,mode:'sheet',character_id:m.c},15,{pack:pk});await fail(j3);const sb=await ret(m,j3);const p2=(await Q('select * from credit_character_packs where user_id=$1',[m.u]))[0];T('failed free sheet comes back',s.credit_part==='sheet'&&sb.ok&&p2.sheet_left===1,S(sb));}
 {const m=await mem(100),pk={engine:'gpt',price:25,redos:1,label:'x'},j=id();await st(m,{id:j,mode:'try_on',character_id:m.c},15,{pack:pk});await fail(j);const r=await ret(m,j);T('failed first picture: full price back, she can start over',r.ok&&await bal(m)===100&&!(await Q('select 1 from credit_character_packs where user_id=$1',[m.u])).length,S(r));const a=await st(m,{id:id(),mode:'try_on',character_id:m.c},15,{pack:pk});T('starting over works',a.started&&await bal(m)===75,S(a));}
 {const m=await mem(100),j=id(),k=id(),y=id();await st(m,{id:j},7);await st(m,{id:k},7);await st(m,{id:y},7);await Q("update make_jobs set created_at=now()-interval '4 min' where id=$1",[j]);await Q("update make_jobs set created_at=now()-interval '4 min',task_id='t' where id=$1",[k]);
  const e=await Q('select studio_credit_sweep($1) n',[m.u]).then(r=>r[0].n).catch(e=>e.message);T('dropped connection: only the dead start is returned',e===1&&await bal(m)===86,String(e)+' bal '+await bal(m));}
 {const m=await mem(100),j=id();await st(m,{id:j},7);await Q("update make_jobs set status='done',result_path='p' where id=$1",[j]);await Q('select credits_settle($1,5,10)',[j]);T('finished: charged 5 of 7',await bal(m)===95);await fail(j);const r=await ret(m,j);T('a charged job is never refunded by mistake',r.ok===false&&await bal(m)===95,S(r));}
 {const m=await mem(100),j=id();await Q("insert into make_jobs(id,user_id,mode,paid_with) values($1,$2,'scene','credits')",[j,m.u]);await Q("select credits_hold($1,$2,7,'old')",[m.u,j]);await fail(j);const r=await ret(m,j);T('job started before the update and failed after it: credits return',r.ok&&await bal(m)===100,S(r)+' bal '+await bal(m));}
 {const m=await mem(300);const run=(await Q("insert into dramatina_runs(user_id,command,price) values($1,'x',199) returning id",[m.u]))[0].id;
  const ap=()=>Q('select studio_agent_approve($1,$2,199,null,$3) r',[m.u,run,'D']).then(r=>r[0].r).catch(e=>({err:e.message}));const a=await Promise.all(Array.from({length:20},ap));T('Dramatina: 20 approvals, one charge',await bal(m)===101&&a.every(x=>x.ok),S(a.find(x=>!x.ok)));
  const l=id(),v=id();const x1=await st(m,{id:l,mode:'outfit'},0,{run}),x2=await st(m,{id:v,mode:'ready'},0,{run});T('Dramatina parts are included',x1.started&&x2.started&&await bal(m)===101,S([x1,x2]));
  const fin=ab=>Q('select studio_agent_finish($1,$2,$3) r',[m.u,run,ab]).then(r=>r[0].r).catch(e=>({err:e.message}));T('no refund while still cooking',(await fin(true)).reason==='working');
  await Q("update make_jobs set status='done',result_path='p',credits=100 where id=any($1)",[[l,v]]);const f=await Promise.all(Array.from({length:10},()=>fin(false)));T('finish 10 times: charged once',f.every(x=>x.ok&&x.charged===199)&&await bal(m)===101&&await sum(m)===101,S(f[0]));}
 {const m=await mem(300);const run=(await Q("insert into dramatina_runs(user_id,command,price) values($1,'x',199) returning id",[m.u]))[0].id;await Q('select studio_agent_approve($1,$2,199,null,$3)',[m.u,run,'D']);const f=(await Q('select studio_agent_finish($1,$2,true) r',[m.u,run]))[0].r;T('Dramatina fails: every credit back',f.released&&await bal(m)===300,S(f));}
 const g=(await Q("select count(*)::int n from pg_proc where proname like 'studio_%' and (has_function_privilege('anon',oid,'execute') or has_function_privilege('authenticated',oid,'execute'))"))[0].n;T('members cannot call these directly',g===0,g);
 console.log(process.argv[2]+': '+ok+' passed, '+bad+' failed');await pool.end();
})();
