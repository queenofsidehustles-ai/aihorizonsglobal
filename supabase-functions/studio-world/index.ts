// Build My World image-generation edge function. Separate from Story Writer.
// Disabled by default. Do not deploy/enable in production pending payment and Storage review.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { makeTask } from "./plan.mjs";
import { start, check, downloadPicture } from "./provider.mjs";
const URL_=Deno.env.get("SUPABASE_URL")!;
const db=createClient(URL_,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false}});
const ANON=Deno.env.get("SUPABASE_ANON_KEY")!;
const HOST=(Deno.env.get("HOST_KIE_KEY")||"").trim();
const BINDING=(Deno.env.get("DC_WORLD_GEN_BINDING_SECRET")||"").trim();
const OUTPUT_HOSTS=(Deno.env.get("DC_WORLD_GEN_OUTPUT_HOSTS")||"").split(",").map(x=>x.trim().toLowerCase()).filter(x=>/^[a-z0-9][a-z0-9.-]+$/.test(x));
const ENABLED=Deno.env.get("DC_WORLD_GEN_ENABLED")==="true"&&BINDING.length>=32&&OUTPUT_HOSTS.length>0;
const ORIGINS=["https://aihorizonsglobal.com","https://www.aihorizonsglobal.com","https://mydreamcaststudio.com","https://www.mydreamcaststudio.com",...(Deno.env.get("DC_WORLD_GEN_TEST_ORIGINS")||"").split(",").map(x=>x.trim()).filter(x=>/^https:\/\/[a-z0-9.-]+$/.test(x))];
// Same rule as studio-make: the test database also accepts this project's own branch previews; the live one never does.
const fromHere=(o:string)=>ORIGINS.includes(o)||(new URL(URL_).hostname==="bmxlqgnutzwjaphqxrak.supabase.co"&&/^https:\/\/[a-z0-9-]+\.aihorizonsglobal\.pages\.dev$/.test(o));
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BUCKET="character-worlds";
const enc=new TextEncoder();
async function fingerprint(key:string):Promise<string>{
 const k=await crypto.subtle.importKey("raw",enc.encode(BINDING),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return [...new Uint8Array(await crypto.subtle.sign("HMAC",k,enc.encode(key)))].map(x=>x.toString(16).padStart(2,"0")).join("");
}
function errorText(e:unknown){
 const s=String((e as {message?:string})?.message||e||"");
 // Never return provider errors, credentials, raw DB objects or stack traces.
 for(const x of ["World build unavailable","Personal key unavailable","Credits unavailable","Confirm the quoted payment","Quote expired","World changed; get a new quote","World changed; cancel and get a new quote","Resume the existing build first","Review or recover existing pictures first","All selected locations already have approved pictures","Not enough credits for quoted maximum","Not enough credits; no picture started","Use the quoted payment method","Anchor changed; cancel and get a new quote","Approved anchor unavailable","Location history is full","Picture may still be running","Explicit confirmation required","Choose payment and picture quality"])if(s.includes(x))return x;
 return "Couldn't complete that step. Refresh the build; do not start another paid request automatically.";
}
async function rpc(name:string,args:Record<string,unknown>){
 const r=await db.rpc("dc_wg_"+name,args);
 if(r.error)throw Error(r.error.message);return r.data;
}
async function batch(uid:string,cid:string,id:string){
 const r=await db.from("dc_wg_batches").select("id,user_id,character_id,payment,key_hash,state,engine").eq("id",id).eq("user_id",uid).eq("character_id",cid).maybeSingle();
 if(r.error||!r.data)throw Error("World build unavailable");return r.data;
}
async function latest(uid:string,cid:string){
 const q=await db.from("dc_wg_batches").select("id,state,dc_wg_steps(status)").eq("user_id",uid).eq("character_id",cid).order("created_at",{ascending:false}).limit(50);
 if(q.error)throw Error("World build unavailable");
 const a=q.data||[], recover=a.find((b:any)=>b.state==="active"||b.dc_wg_steps?.some((s:any)=>["starting","working","uncertain"].includes(s.status)));
 return recover?.id||a[0]?.id||null;
}
function personalKey(raw:unknown){const s=typeof raw==="string"?raw.trim():"";return s.length>=16&&s.length<=300?s:"";}
async function payFor(mode:string,raw:unknown){
 if(mode==="credits"){if(HOST.length<16)throw Error("Credits unavailable");return {key:HOST,hash:""};}
 if(mode!=="key")throw Error("Choose payment and picture quality");
 const k=personalKey(raw);if(!k)throw Error("Personal key unavailable");
 return {key:k,hash:await fingerprint(k)};
}
async function publish(uid:string,jid:string,mime:string){return await rpc("publish",{p_user:uid,p_step:jid,p_mime:mime});}
// Recover a stored image even when the original upload/DB response was lost.
async function stored(uid:string,jid:string){
 for(const mime of ["image/png","image/jpeg","image/webp"]){try{if(await publish(uid,jid,mime))return true;}catch{/* storage not there yet */}}
 return false;
}
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("origin")||"";
 const headers={"Access-Control-Allow-Origin":fromHere(origin)?origin:ORIGINS[0],"Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","Content-Type":"application/json"};
 const out=(v:unknown,s=200)=>new Response(JSON.stringify(v),{status:s,headers});
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return out({error:"POST only"},405);
 if(origin&&!fromHere(origin))return out({error:"Origin unavailable"},403);
 const auth=req.headers.get("authorization")||"";
 const userRes=await db.auth.getUser(auth.replace(/^Bearer\s+/i,"")).catch(()=>null);
 const uid=userRes?.data?.user?.id;if(!uid)return out({error:"Sign in again"},401);
 const member=createClient(URL_,ANON,{global:{headers:{Authorization:auth}},auth:{persistSession:false}});
 const checkMember=await member.rpc("dc_world_enabled");
 if(checkMember.error||checkMember.data!==true)return out({enabled:false},403);
 const a=await req.json().catch(()=>null);
 if(!a||typeof a!=="object")return out({error:"Choose your world"},400);
 const cid=String(a.character_id||"");if(!UUID.test(cid))return out({error:"Choose your character"},400);
 if(!ENABLED)return out({enabled:false}); // even an enrolled user cannot launch a provider request by default
 try{
  if(!await rpc("access",{p_user:uid,p_character:cid}))return out({enabled:false},403);
  const view=async(id:string)=>({enabled:true,build:await rpc("view",{p_user:uid,p_batch:id})});
  if(a.action==="status"){
   const id=await latest(uid,cid);return out(id?await view(id):{enabled:true,build:null});
  }
  if(a.action==="quote"){
   const method=String(a.payment||"");const pay=await payFor(method,a.key);
   return out({enabled:true,build:await rpc("quote",{p_user:uid,p_character:cid,p_engine:String(a.engine||"budget"),p_payment:method,p_key_hash:pay.hash})});
  }
  const bid=String(a.batch_id||"");if(!UUID.test(bid))return out({error:"Choose your build"},400);
  const b=await batch(uid,cid,bid);
  if(a.action==="cancel")return out({enabled:true,build:await rpc("cancel",{p_user:uid,p_batch:bid})});
  if(a.action==="abandon"){
   if(a.accept!==true||!UUID.test(String(a.step_id||"")))return out({error:"Explicit confirmation required"},400);
   return out({enabled:true,build:await rpc("abandon",{p_user:uid,p_batch:bid,p_step:String(a.step_id),p_accept:true})});
  }
  const pay=await payFor(b.payment,a.key);
  if(pay.hash!==b.key_hash)return out({error:"Use the quoted payment method"},400);
  if(a.action==="confirm"){
   if(a.accept!==true)return out({error:"Confirm the quoted payment"},400);
   return out({enabled:true,build:await rpc("confirm",{p_user:uid,p_batch:bid,p_key_hash:pay.hash,p_accept:true})});
  }
  if(a.action==="advance"){
   // Reconcile a dropped response before considering another start.
   await view(bid);
   const c=await rpc("claim",{p_user:uid,p_batch:bid,p_key_hash:pay.hash});
   if(c.state!=="claimed")return out({...await view(bid),waiting:c.state});
   const sid=String(c.step);
   let task;
   try{
    let image:null|string=null;
    if(c.reference_path){const signed=await db.storage.from(BUCKET).createSignedUrl(c.reference_path,300);image=signed.data?.signedUrl||null;if(signed.error||!image)throw Error("Anchor unavailable");}
    task=makeTask(c.design,c.slot,c.engine,image,c.reference_slot||null);
   }catch{await rpc("fail",{p_user:uid,p_step:sid,p_uncertain:false,p_known_failure:true});return out({...await view(bid),note:"Approved reference unavailable. No picture request was sent."});}
   // This is the only paid call. No loops/fallbacks around POST.
   const got=await start(pay.key,task);
   if(got.kind==="working"){
    try{await rpc("task",{p_user:uid,p_step:sid,p_task:got.task});}
    catch{try{await rpc("task",{p_user:uid,p_step:sid,p_task:got.task});}catch{return out({...await view(bid),note:"Provider response not saved yet. Do not start another request."});}}
   }else await rpc("fail",{p_user:uid,p_step:sid,p_uncertain:got.kind==="uncertain",p_known_failure:got.kind==="rejected"});
   return out(await view(bid));
  }
  if(a.action==="check"){
   // Only server-persisted task IDs of this batch can be polled. No client-supplied task ID.
   await view(bid);
   const q=await db.from("dc_wg_steps").select("id,slot,status,provider_task,result_ready").eq("batch_id",bid).eq("status","working").maybeSingle();
   if(q.error)throw Error("World build unavailable");const j=q.data;
   if(!j||!j.provider_task)return out(await view(bid));
   if(j.result_ready&&await stored(uid,j.id))return out(await view(bid));
   const result=await check(pay.key,j.provider_task);
   if(result.kind==="failed"){await rpc("fail",{p_user:uid,p_step:j.id,p_uncertain:false,p_known_failure:true});return out(await view(bid));}
   if(result.kind!=="success")return out(await view(bid));
   await rpc("result_ready",{p_user:uid,p_step:j.id,p_kie:result.cost});
   if(await stored(uid,j.id))return out(await view(bid));
   const picture=await downloadPicture(result.url,OUTPUT_HOSTS);
   if(!picture)return out({...await view(bid),note:"Picture made; still saving it. Check progress again without creating another."});
   const path=uid+"/"+cid+"/"+j.slot+"/"+j.id+"."+picture.ext;
   const up=await db.storage.from(BUCKET).upload(path,picture.bytes,{contentType:picture.mime,upsert:false});
   // A duplicate upload may indicate earlier successful bytes. Publish validates exact path and metadata.
   try{if(await publish(uid,j.id,picture.mime))return out(await view(bid));}
   catch{/* leave the existing paid output recoverable */}
   return out({...await view(bid),note:up.error?"Picture made; storage not confirmed. Check progress again.":"Picture made; save not confirmed. Check progress again."});
  }
  return out({error:"Unknown action"},400);
 }catch(e){return out({error:errorText(e)},200);}
});
