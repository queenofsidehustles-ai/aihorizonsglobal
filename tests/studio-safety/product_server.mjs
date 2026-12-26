// Runs the real studio-make server code with a pretend database, a pretend video service and a pretend Claude.
// No network, no credits. Usage: node --experimental-strip-types tests/studio-safety/product_server.mjs
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
const U="11111111-1111-4111-8111-111111111111", P="22222222-2222-4222-8222-222222222222", C="33333333-3333-4333-8333-333333333333", W="44444444-4444-4444-8444-444444444444";
const T={ characters:[{id:C,user_id:U,name:"Ann",lock:"A woman. Her face is oval with brown eyes.",status:"kept",start_prompt:null,sheet_path:"sheet",face_path:"face"}],
  my_products:[{id:P,user_id:U,title:"Black rhinestone knee high boots",image_path:"real-boots",ideas:{img:"real-boots",keep:["knee-high shaft","pointed toe","slim 3.5 inch heel"]}}],
  shoot_list:[{id:W,user_id:U,character_id:C,title:"Full look",scene:"x",category:"UGC Brief",picture_path:"wide-picture"}],
  credit_settings:[{id:1,enabled:true,picture_markup:1.5,video_markup:1.5,ready_markup:1.5,low_alert_cents:0,packs:[],welcome_credits:0,welcome_on:false,char_prices:{},char_redos:1,product_markup:2}],
  make_jobs:[],product_video_slots:[],credit_ledger:[],credit_wallets:[{user_id:U,balance:1000}],studio_ai_usage:[],dramatina_settings:[] };
const rpcs=[], holds=[], tasks=[], asks=[], directorReserved=new Set(); let second=true;const looks=[]; let verdict={match:true,sure:true,note:"",fix:""}, kieDown=false, record={state:"success",creditsConsumed:10};
const q=(t)=>{ const f=[]; let op="select",val=null,one=false; const run=()=>{ T[t]??=[]; let rows=T[t].filter(r=>f.every(x=>x(r)));
    if(op==="insert"){ const a=(Array.isArray(val)?val:[val]).map(v=>({created_at:new Date().toISOString(),status:"working",...v})); T[t].push(...a); rows=a; }
    if(op==="update") rows.forEach(r=>Object.assign(r,val)); if(op==="delete") T[t]=T[t].filter(r=>!rows.includes(r));
    return { data:one?rows[0]??null:rows, error:null, count:rows.length }; };
  const o=new Proxy({},{ get(_,k){ if(k==="then") return (ok,no)=>Promise.resolve(run()).then(ok,no);
    return (...a)=>{ if(k==="eq") f.push(r=>r[a[0]]===a[1]); if(k==="neq") f.push(r=>r[a[0]]!==a[1]); if(k==="is") f.push(r=>(r[a[0]]??null)===a[1]); if(k==="in") f.push(r=>a[1].includes(r[a[0]]));
      if(["insert","update","delete","upsert"].includes(k)){op=k==="upsert"?"insert":k;val=a[0];} if(k==="single"||k==="maybeSingle") one=true; return o; }; } }); return o; };
globalThis.__db={ from:q, auth:{getUser:async()=>({data:{user:{id:U}},error:null})},
  storage:{from:b=>({createSignedUrl:async p=>({data:{signedUrl:"https://files.test/"+b+"/"+p}}),list:async()=>({data:[]}),upload:async()=>({error:null}),remove:async()=>({})})},
  rpc:async(n,a)=>{ rpcs.push([n,a]); const s=T.product_video_slots;
    if(n==="director_reserved_id")return {data:directorReserved.has(a.p_id)};
    if(n==="credits_hold"){holds.push(a);T.credit_ledger.push({user_id:U,job_id:a.p_job,kind:"hold",credits:-a.p_amount});return {data:500};}
    // Same answers as studio_credit_atomic_dec26.sql; the real SQL is tested in studio_credit_db.cjs.
    if(n==="studio_credit_start"){const had=T.make_jobs.find(x=>x.id===a.p_job.id);if(had)return {data:{ok:true,started:false,job_id:had.id}};if(a.p_max!=null&&a.p_need>a.p_max)return {data:{ok:false,reason:"price_changed",need:a.p_need}};
      if(a.p_need>0){holds.push({p_user:a.p_user,p_job:a.p_job.id,p_amount:a.p_need,p_what:a.p_what});T.credit_ledger.push({user_id:U,job_id:a.p_job.id,kind:"hold",credits:-a.p_need});}
      T.make_jobs.push({created_at:new Date().toISOString(),status:"working",...a.p_job,studio_credit_guarded:true});return {data:{ok:true,started:true,job_id:a.p_job.id,held:a.p_need}};}
    if(n==="studio_credit_return_failed"){const h=T.credit_ledger.find(x=>x.job_id===a.p_job&&x.kind==="hold"),j=T.make_jobs.find(x=>x.id===a.p_job);if(!j||j.status!=="failed")return {data:{ok:false}};if(h&&!T.credit_ledger.some(x=>x.job_id===a.p_job&&x.kind!=="hold"))T.credit_ledger.push({user_id:U,job_id:a.p_job,kind:"release",credits:-h.credits});return {data:{ok:true,legacy_pack_review:false}};}
    if(n==="credits_release"){const h=T.credit_ledger.find(x=>x.job_id===a.p_job);if(h)T.credit_ledger.push({user_id:U,job_id:a.p_job,kind:"release",credits:-h.credits});return {data:0};}
    if(n==="pv_account_claim"){s.push({user_id:U,product_id:P,character_id:C,slot:a.p_slot,signature_hash:hash(a.p_signature),job_id:a.p_job,state:"reserved",remade:false});return {data:{job_id:a.p_job,claimed:true}};}
    if(n==="pv_account_remake"){const r=s.find(x=>x.job_id===a.p_old);if(!r||r.remade||r.check_result?.match!==false)return {data:{error:"used"}};Object.assign(r,{prev_job:r.job_id,job_id:a.p_new,state:"reserved",remade:true});return {data:{job_id:a.p_new,claimed:true}};}
    if(n==="pv_account_unremake"){const r=s.find(x=>x.job_id===a.p_job&&x.remade);if(!r)return {data:false};Object.assign(r,{job_id:r.prev_job,state:"done",remade:false});return {data:true};}
    if(n==="is_member"||n==="credits_own_key_ok")return {data:true}; return {data:null}; } };
import { createHash } from "node:crypto"; const hash=x=>createHash("sha256").update(x).digest("hex");
let handler; globalThis.Deno={ env:{get:k=>({SUPABASE_URL:"https://bmxlqgnutzwjaphqxrak.supabase.co",SUPABASE_SERVICE_ROLE_KEY:"s",SUPABASE_ANON_KEY:"a",HOST_KIE_KEY:"h".repeat(32),DREAMCAST_STYLIST_KEY:"c"})[k]}, serve:f=>{handler=f;} };
globalThis.EdgeRuntime={waitUntil(){}};
globalThis.fetch=async(u,o={})=>{ u=String(u); const j=x=>new Response(JSON.stringify(x),{headers:{"Content-Type":"application/json"}});
  if(u.includes("anthropic")){const b=JSON.parse(o.body);if(/Another checker/.test(b.system)){looks.push(b);return second===null?new Response("{}",{status:500}):j({content:[{type:"text",text:JSON.stringify({real:second})}],usage:{input_tokens:2500,output_tokens:8}});}asks.push(b);return j({content:[{type:"text",text:JSON.stringify(verdict)}],usage:{input_tokens:2700,output_tokens:40}});}
  if(u.includes("createTask")){if(kieDown)return j({code:500,msg:"bad input"});tasks.push(JSON.parse(o.body));return j({code:200,data:{taskId:"t"+tasks.length}});}
  if(u.includes("recordInfo"))return j({code:200,data:record}); throw Error("Unexpected network call: "+u); };
registerHooks({ resolve(s,c,n){ if(s.startsWith("npm:@supabase"))return {url:"data:text/javascript,export const createClient=()=>globalThis.__db",shortCircuit:true}; if(/^(npm:|https:)/.test(s))return {url:"data:text/javascript,export default {}",shortCircuit:true}; return n(s,c); } });
await import(new URL("../../supabase-functions/studio-make/index.ts",import.meta.url));
const call=async b=>{ const r=await handler(new Request("https://x.test",{method:"POST",headers:{Authorization:"Bearer t",Origin:"https://aihorizonsglobal.com","Content-Type":"application/json"},body:JSON.stringify(b)})); return {code:r.status,...await r.json()}; };
let n=0; const pass=t=>{console.log("PASS",t);n++;}, id=()=>crypto.randomUUID();
const acct=(slot,signature="sig")=>({product:P,character:C,revision:1,signature,slot});
const pic=(o={})=>({action:"start",pay:"credits",mode:"scene",character_id:C,product_id:P,wear:true,title:"T",scene:"SCENE: hotel room\nACTION: wearing them",product_job:true,job_id:id(),...o});

{const reserved=id();directorReserved.add(reserved);const r=await call(pic({job_id:reserved,product_account:acct("picture1")}));assert.equal(r.code,409);assert.equal(holds.length,0);assert.equal(tasks.length,0);directorReserved.delete(reserved);pass("ordinary product jobs cannot consume Director package or component IDs");}
let a=pic({product_account:acct("picture1")}), r=await call(a); assert.equal(r.ok,true,JSON.stringify(r)); let t=tasks.at(-1), text=t.input.prompt;
assert.match(t.model,/gpt-image/); assert.equal(t.input.input_urls.at(-1),"https://files.test/scene-pictures/real-boots"); assert.match(text,/THE PRODUCT, WORN/); assert.match(text,/never held/); assert.match(text,/its own label or logo/); assert.doesNotMatch(text,/Leave out any logos|THE OUTFIT:/);
assert.match(text,/PRODUCT DETAILS TO KEEP EXACTLY.*knee-high shaft; pointed toe/); assert.equal(holds.at(-1).p_amount,15); assert.equal(T.make_jobs.at(-1).credit_flat,15); pass("worn picture: better engine, real photo last, saved details sent, own logo kept, fixed 15 credits at 2x");

T.make_jobs.at(-1).status="done"; T.make_jobs.at(-1).result_path="made-1"; const s=T.product_video_slots[0]; s.state="done";
const ck={action:"pv_check",product_id:P,character_id:C,signature:"sig",slot:"picture1",worn:true,close:false};
verdict={match:false,sure:true,note:"The boots stop at the ankle.",fix:"Make the shaft reach just below the knee."}; r=await call(ck);
assert.equal(r.match,false); assert.equal(r.remake,true); assert.deepEqual(asks[0].messages[0].content.slice(0,2).map(x=>x.source.url),["https://files.test/scene-pictures/real-boots","https://files.test/scene-pictures/made-1"]);
await call(ck); assert.equal(asks.length,1); assert.equal(looks.length,1); assert.equal(T.studio_ai_usage[0].kind,"pv_check"); assert.equal(T.studio_ai_usage[0].tokens_in,5200);
const kept=s.check_result; s.check_result=null; second=false; r=await call(ck); assert.equal(r.match,true); assert.equal(r.remake,false); s.check_result=null; second=null; r=await call(ck); assert.equal(r.sure,false); assert.equal(r.remake,false); second=true; s.check_result=kept; pass("a no needs a second look to agree, or nothing is remade");
 pass("check compares the real photo with the new picture, once per picture");

const h0=holds.length; let b=pic({product_account:acct("picture1"),remake_of:a.job_id}); r=await call(b); assert.equal(r.ok,true,JSON.stringify(r)); assert.equal(holds.length,h0); assert.match(tasks.at(-1).input.prompt,/THE LAST TRY WAS WRONG.*just below the knee/); assert.equal(T.make_jobs.at(-1).credit_flat,null); pass("free remake: nothing held, told what to correct");
r=await call(pic({product_account:acct("picture1"),remake_of:b.job_id})); assert.equal(r.code,409); assert.equal(holds.length,h0); pass("a second free remake is refused");
T.make_jobs.at(-1).status="failed"; T.make_jobs.at(-1).error="It didn't work"; r=await call({action:"check",pay:"credits",job_id:b.job_id}); assert.equal(r.remake_failed,true); assert.equal(s.job_id,a.job_id); assert.equal(s.state,"done"); assert.equal(s.remade,false); pass("a remake that fails gives the first picture back");
kieDown=true; r=await call(pic({product_account:acct("picture1"),remake_of:a.job_id})); assert.ok(r.error); assert.equal(s.job_id,a.job_id); assert.equal(s.state,"done"); kieDown=false; pass("a remake the maker refuses also gives the first picture back");

r=await call(pic({product_account:acct("picture0"),match_shoot:W})); t=tasks.at(-1); assert.deepEqual(t.input.input_urls.slice(-2),["https://files.test/scene-pictures/wide-picture","https://files.test/scene-pictures/real-boots"]); assert.match(t.input.prompt,/THE SAME MOMENT/); assert.match(t.input.prompt,/Do NOT copy its framing/); assert.match(t.input.prompt,/THE CLOTHES: exactly the garments/); assert.ok(t.input.prompt.indexOf("THE CLOTHES")>t.input.prompt.indexOf("THE PRODUCT, WORN")); pass("close-up is made from the full look, with the real product last");
r=await call(pic({carry:true,product_account:acct("picture1","bag")})); t=tasks.at(-1); assert.match(t.model,/gpt-image/); assert.match(t.input.prompt,/THE PRODUCT, CARRIED/); assert.doesNotMatch(t.input.prompt,/never held, carried/); pass("a bag is carried by its handles or strap");
T.make_jobs.forEach(x=>{x.status="done";});
r=await call(pic({wear:false,product_account:acct("hero","h")})); t=tasks.at(-1); assert.match(t.model,/nano-banana-edit/); assert.match(t.input.prompt,/THE PRODUCT: the last attached/); assert.ok(t.input.prompt.length<5000,"held prompt fits: "+t.input.prompt.length); assert.match(t.input.prompt,/PRODUCT DETAILS TO KEEP/); assert.equal(holds.at(-1).p_amount,4); pass("held product: everyday engine, whole prompt fits");
T.make_jobs.forEach(x=>{x.status="done";});

const clip=(o)=>({action:"start",pay:"credits",mode:"move",character_id:C,shoot_id:W,engine:"lite",seconds:5,wear:true,product_job:true,job_id:id(),...o});
await call(clip({pv_shot:"full",motion:"she turns her body slightly to one side, then back to where she started",product_account:acct("clip1")})); t=tasks.at(-1);
assert.equal(t.input.first_frame_url,"https://files.test/scene-pictures/wide-picture"); assert.equal(t.input.last_frame_url,t.input.first_frame_url); assert.equal(t.input.reference_image_urls,undefined); assert.equal(t.input.duration,5); assert.equal(t.input.generate_audio,false); assert.match(t.input.prompt,/ONE small, slow/); assert.match(t.input.prompt,/never taken off or held/); assert.equal(holds.at(-1).p_amount,41); pass("full look clip starts and ends on the approved picture, one move, fixed 41 credits");
await call(clip({pv_shot:"close",motion:"she turns the front foot slightly outward",product_account:acct("clip0")})); t=tasks.at(-1); assert.doesNotMatch(t.input.prompt,/face stays in view|push-in/); assert.match(t.input.prompt,/never moves up to a face/); pass("close-up clip is never told to show her face");
T.make_jobs.forEach(x=>{x.status="done";});
await call({action:"start",pay:"credits",mode:"move",character_id:C,shoot_id:W,engine:"lite",seconds:5,motion:"smiles",job_id:id()}); assert.equal(holds.at(-1).p_amount,62); assert.ok(tasks.at(-1).input.reference_image_urls); assert.equal(T.make_jobs.at(-1).credit_flat,undefined); pass("regular clips keep their old price and wording");
T.make_jobs.forEach(x=>{x.status="done";});
await call({action:"start",pay:"credits",mode:"scene",character_id:C,product_id:P,wear:true,scene:"x",job_id:id()}); assert.match(tasks.at(-1).input.prompt,/THE OUTFIT:/); assert.equal(holds.at(-1).p_amount,7); pass("regular outfit pictures are unchanged");
{ const job=T.make_jobs.find(x=>x.id===a.job_id), c2=id(); T.make_jobs.push({...job,id:c2,result_path:"close-1",source_path:"made-1",status:"done"}); s.state="done"; T.product_video_slots=T.product_video_slots.filter(q=>q.slot!=="picture0"); T.product_video_slots.push({...s,slot:"picture0",job_id:c2,check_result:null,remade:false}); const was=asks.length; verdict={match:true,sure:true,note:"",fix:""}; r=await call({...ck,slot:"picture0",close:true}); assert.equal(r.match,true,JSON.stringify(r)); assert.equal(asks.length,was+1); assert.deepEqual(asks.at(-1).messages[0].content.filter(x=>x.source).map(x=>x.source.url.split("/").pop()),["real-boots","close-1","made-1"]); assert.match(asks.at(-1).system,/Picture 3 is the wider shot/); pass("the close-up is also compared with the full look, for the clothes"); }
// The original checked picture is eligible for a free correction, not a free video or another product.
s.state="done"; s.remade=false; s.check_result={job:a.job_id,match:false,sure:true,note:"Wrong height",fix:"Correct height"};
{ const h=holds.length,k=tasks.length; r=await call(clip({product_account:acct("picture1"),remake_of:a.job_id,pv_shot:"full",seconds:15})); assert.equal(r.code,400); assert.equal(holds.length,h); assert.equal(tasks.length,k); assert.equal(s.job_id,a.job_id); pass("free picture remake cannot film a video");
  r=await call(pic({product_id:W,product_account:acct("picture1"),remake_of:a.job_id})); assert.equal(r.code,400); assert.equal(tasks.length,k); pass("free picture remake cannot change the product"); }
{ const j=T.make_jobs.find(x=>x.id===a.job_id), id2=id(); T.make_jobs.push({...j,id:id2,result_path:"talk-close",source_path:"hero-wide",status:"done"}); const sig=JSON.stringify([P,W,{},"room",[],true,false]); T.product_video_slots.push({user_id:U,product_id:P,character_id:C,slot:"picture1",signature_hash:hash(sig),job_id:id2,state:"done",remade:false}); verdict={match:false,sure:true,note:"The jacket changed color.",fix:"Use the cream jacket."}; second=true; r=await call({...ck,signature:sig,slot:"picture1",close:true}); assert.equal(r.match,false); assert.equal(r.remake,true); assert.deepEqual(asks.at(-1).messages[0].content.filter(x=>x.source).map(x=>x.source.url.split("/").pop()),["real-boots","talk-close","hero-wide"]); assert.deepEqual(looks.at(-1).messages[0].content.filter(x=>x.source).map(x=>x.source.url.split("/").pop()),["real-boots","talk-close","hero-wide"]); pass("Talk + Show second close-up compares its actual wide reference in both checks"); }
{ const sig=JSON.stringify(["silent-reel-v2",1,P,"real-boots","room",[],false]),jid=id();
  T.make_jobs.push({id:jid,user_id:U,character_id:C,mode:"move",status:"done",source_path:"approved-close",result_path:"made-clip"});
  T.product_video_slots.push({user_id:U,product_id:P,character_id:C,signature_hash:hash(sig),slot:"clip0",job_id:jid,state:"done",check_result:null});
  const request={action:"pv_clip_check",product_id:P,character_id:C,signature:sig,slot:"clip0",job_id:jid}, h=holds.length,k=tasks.length, num=asks.length;
  r=await call({...request,status_only:true});assert.equal(r.needed,true);assert.equal(asks.length,num);
  r=await call({...request,frames:["bad"]});assert.equal(r.code,400);assert.equal(asks.length,num);
  const frames=["A","B","C"].map(c=>"data:image/jpeg;base64,"+c.repeat(3000));
  verdict={match:false,sure:true,note:"The bag changes color."};
  const both=await Promise.all([call({...request,frames}),call({...request,frames})]);
  assert.ok(both.some(q=>q.match===false&&q.sure===true));assert.equal(asks.length,num+1);assert.equal(holds.length,h);assert.equal(tasks.length,k);
  assert.deepEqual(asks.at(-1).messages[0].content.slice(0,2).map(x=>x.source.url.split("/").pop()),["real-boots","approved-close"]);
  assert.equal(asks.at(-1).messages[0].content.filter(x=>x.source?.type==="base64").length,3);assert.match(asks.at(-1).system,/do not require a face/);
  r=await call({...request,status_only:true});assert.equal(r.match,false);assert.equal(r.sure,true);assert.equal(asks.length,num+1);assert.equal(T.studio_ai_usage.at(-1).kind,"pv_check");
  r=await call({...request,job_id:id(),frames});assert.equal(r.skipped,true);assert.equal(asks.length,num+1);
  pass("saved silent clip review checks three frames against product and approved picture, once, without generation or a hold"); }
console.log(n+" passed, 0 failed");
