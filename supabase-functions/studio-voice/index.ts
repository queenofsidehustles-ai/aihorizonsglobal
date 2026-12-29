// Saved-voice videos for eligible Studio members. No Google/ElevenLabs keys are received by this edge.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { voiceProfile,wavDuration,talkingTask,downloadVideo,inlineMotion,inlineScript } from "./voice.mjs";
import { talkingMotion } from "../studio-influencer/actions.mjs";
import { start,check } from "../studio-world/provider.mjs";
const url=Deno.env.get("SUPABASE_URL")||"";
const db=createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false}});
const secret=Deno.env.get("DC_WORLD_VOICE_BINDING_SECRET")||"";
const hostKey=Deno.env.get("HOST_KIE_KEY")||"";
const hosts=(Deno.env.get("DC_WORLD_VOICE_OUTPUT_HOSTS")||"").split(",").map(x=>x.trim()).filter(x=>/^[a-z0-9][a-z0-9.-]+$/.test(x));
const origins=(Deno.env.get("DC_WORLD_VOICE_TEST_ORIGINS")||"").split(",").map(x=>x.trim()).filter(x=>/^https:\/\/[a-z0-9.-]+$/.test(x));
const enabled=["bmxlqgnutzwjaphqxrak.supabase.co","npomhoaxigydsxgqziwd.supabase.co"].includes(new URL(url).hostname)&&Deno.env.get("DC_WORLD_VOICE_ENABLED")==="true"&&secret.length>=32&&hosts.length>0&&origins.length>0;
// The test database also accepts this project's own branch previews. Sign-in and every member check still apply; the live database never does.
const fromHere=(o:string)=>origins.includes(o)||(new URL(url).hostname==="bmxlqgnutzwjaphqxrak.supabase.co"&&/^https:\/\/[a-z0-9-]+\.aihorizonsglobal\.pages\.dev$/.test(o));
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const bucket="character-voice-runs",portraitBucket="character-voice-portraits",enc=new TextEncoder();
async function rpc(fn:string,args:Record<string,unknown>){const q=await db.rpc("dc_voice_"+fn,args);if(q.error)throw Error(q.error.message);return q.data;}
async function payment(mode:string,key:unknown){
 if(mode==="credits"&&hostKey.length>=16)return {key:hostKey,hash:""};
 if(mode!=="key"||typeof key!=="string"||key.length<16||key.length>300)throw Error("Payment unavailable");
 const k=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return {key,hash:[...new Uint8Array(await crypto.subtle.sign("HMAC",k,enc.encode(key)))].map(v=>v.toString(16).padStart(2,"0")).join("")};
}
async function signed(b:string,p:string){const q=await db.storage.from(b).createSignedUrl(p,900);if(q.error||!q.data?.signedUrl)throw Error("Approved sources unavailable");return q.data.signedUrl;}
const publicErrors=["Keep your words short (up to 60 words and 400 characters)","Keep the movement under 400 characters","Finish the open voice project first","Voice unavailable","Voice changed; review again","Choose an approved picture","Resume your existing project","Audio not saved","Listen and approve audio first","Payment unavailable","Credits unavailable","Confirm the current quote","Approved sources unavailable","Not enough credits","Explicit confirmation required","Check progress; cannot abandon yet","Choose an adult saved voice","Choose a supported saved voice; no model substitution","Voice audio must be 1–30 seconds","Unsupported voice audio format","Audio is silent"];
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("origin")||"";
 const headers={"Access-Control-Allow-Origin":fromHere(origin)?origin:"null","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","Content-Type":"application/json","Vary":"Origin"};
 const out=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return out({error:"POST only"},405);
 if(!enabled||!fromHere(origin))return out({enabled:false});
 try{
 const token=(req.headers.get("authorization")||"").replace(/^Bearer\s+/i,"");
 const auth=await db.auth.getUser(token);const u=auth.data?.user?.id;if(!u)return out({error:"Sign in again"},401);
 const member=createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:"Bearer "+token}},auth:{persistSession:false}});
 const m=await member.rpc("dc_world_enabled");if(m.error||m.data!==true)return out({enabled:false},403);
 if(Number(req.headers.get("content-length")||0)>2100000)return out({error:"Voice audio too large"},413);
 const raw=await req.text();if(raw.length>2100000)return out({error:"Voice audio too large"},413);
 const a=JSON.parse(raw),c=String(a.character_id||"");if(!uuid.test(c)||!await rpc("access",{u,c}))return out({enabled:false},403);
 const get=async(id:string)=>{const q=await db.from("dc_voice_runs").select("*").eq("id",id).eq("user_id",u).eq("character_id",c).maybeSingle();if(q.error||!q.data)throw Error("Voice unavailable");return q.data;};
 const step=(id:string,action:string,p:Record<string,unknown>={})=>rpc("step",{u,r:id,a:action,p});
 const wav=(id:string)=>u+"/"+c+"/"+id+".wav";
 const portrait=(id:string)=>u+"/"+c+"/"+id;
 const vid=(id:string)=>u+"/clips/"+id+".mp4";
 const cover=(id:string)=>u+"/shoot/"+id;
 const view=async(id:string)=>{const j=await step(id,"view");
 if(j.duration_ms){try{j.audio_url=await signed(bucket,wav(id));}catch{/* recover later */}}
 if(j.state==="done"){try{j.video_url=await signed("my-videos",vid(id));}catch{/* already saved */}}
 try{j.picture_url=await signed(portraitBucket,portrait(id));}catch{/* source no longer accessible */}
 return {enabled:true,run:j};};
 // The inline path is separately gated to supported Studio projects and schema.
 const inlineRequested=typeof a.action==="string"&&a.action.startsWith("inline_");
 if(inlineRequested&&(!["bmxlqgnutzwjaphqxrak.supabase.co","npomhoaxigydsxgqziwd.supabase.co"].includes(new URL(url).hostname)||!await rpc("inline_schema",{})))return out({enabled:false});
 const inlinePortrait=async(id:string,source:string|null=null)=>{
   const j=await get(id);
   const b=source?portraitBucket:"scene-pictures",path=source?portrait(source):j.portrait_path;
   // Recover a reply lost after upload without replacing any approved source.
   try{await signed(portraitBucket,portrait(id));return;}catch{/* copy only if missing */}
   const pic=await db.storage.from(b).download(path);
   if(pic.error||!pic.data||!["image/png","image/jpeg","image/webp"].includes(pic.data.type))throw Error("Approved sources unavailable");
   const saved=await db.storage.from(portraitBucket).upload(portrait(id),pic.data,{contentType:pic.data.type,upsert:false});
   if(saved.error)await signed(portraitBucket,portrait(id));
 };
 if(a.action==="inline_status"){
   const p=String(a.portrait_id||"");if(!uuid.test(p))throw Error("Choose an approved picture");
   const sh=await db.from("shoot_list").select("id,picture_path").eq("id",p).eq("user_id",u).eq("character_id",c).maybeSingle();
   if(sh.error||!sh.data?.picture_path?.startsWith(u+"/"))throw Error("Choose an approved picture");
   const ch=await db.from("characters").select("voice").eq("id",c).eq("user_id",u).single();if(ch.error)throw Error("Voice unavailable");
   const open=await db.from("dc_voice_runs").select("id,portrait_id,inline_mode").eq("user_id",u).eq("character_id",c).not("state","in","(done,failed,cancelled)").limit(1).maybeSingle();
   if(open.error)throw Error("Voice unavailable");
   if(open.data&&(!open.data.inline_mode||open.data.portrait_id!==p))return out({enabled:true,character_voice:ch.data.voice,blocked:true,other_picture:open.data.portrait_id,other_inline:open.data.inline_mode});
   if(open.data)return out({...await view(open.data.id),character_voice:ch.data.voice});
   if(a.only_active!==true){
     const last=await db.from("dc_voice_runs").select("id").eq("user_id",u).eq("character_id",c).eq("portrait_id",p).eq("inline_mode",true).order("created_at",{ascending:false}).limit(1).maybeSingle();
     if(last.error)throw Error("Voice unavailable");if(last.data)return out({...await view(last.data.id),character_voice:ch.data.voice});
   }
   return out({enabled:true,run:null,character_voice:ch.data.voice});
 }
 if(a.action==="inline_prepare"){
   const p=String(a.portrait_id||"");if(a.accept!==true||!uuid.test(p))throw Error("Choose an approved picture");
   const s=inlineScript(a.script),motion=inlineMotion(a.motion);
   const ch=await db.from("characters").select("voice").eq("id",c).eq("user_id",u).single();if(ch.error)throw Error("Voice unavailable");voiceProfile(ch.data.voice);
   const id=await rpc("prepare_inline",{u,c,p,s,v:ch.data.voice,m:motion});await inlinePortrait(id);return out(await view(id));
 }
 if(a.action==="inline_retry"){
   const oldId=String(a.previous_voice_id||"");if(a.accept!==true||!uuid.test(oldId))throw Error("Explicit confirmation required");
   const old=await get(oldId);if(!old.inline_mode||!["failed","cancelled"].includes(old.state)||!old.duration_ms)throw Error("Audio not saved");
   const id=await rpc("retry_inline",{u,c,old_id:oldId});
   await inlinePortrait(id,oldId);
   const stored=await db.storage.from(bucket).download(wav(oldId));if(stored.error||!stored.data)throw Error("Audio not saved");
   const exactBytes=new Uint8Array(await stored.data.arrayBuffer());if(wavDuration(exactBytes)!==old.duration_ms)throw Error("Audio not saved");
   const copied=await db.storage.from(bucket).upload(wav(id),stored.data,{contentType:"audio/wav",upsert:false});
   if(copied.error){const existing=await db.storage.from(bucket).download(wav(id));if(existing.error||!existing.data)throw Error("Audio not saved");const actual=new Uint8Array(await existing.data.arrayBuffer());if(actual.length!==exactBytes.length||!actual.every((byte,i)=>byte===exactBytes[i]))throw Error("Audio not saved");}
   await step(id,"reuse_audio");return out(await view(id));
 }
 if(a.action==="pictures"){
   const q=await db.from("shoot_list").select("id,title,picture_path").eq("user_id",u).eq("character_id",c).not("picture_path","is",null).order("created_at",{ascending:false}).limit(24);
   if(q.error)throw Error("Voice unavailable");
   const pictures=[];
   for(const p of q.data||[]){if(!p.picture_path?.startsWith(u+"/"))continue;try{pictures.push({id:p.id,title:String(p.title||"My picture").slice(0,120),url:await signed("scene-pictures",p.picture_path)});}catch{/* ignore deleted picture */}}
   return out({enabled:true,pictures});
 }
 if(a.action==="status"){
   const q=await db.from("dc_voice_runs").select("id").eq("user_id",u).eq("character_id",c).not("state","in","(done,failed,cancelled)").limit(1).maybeSingle();
   if(q.error)throw Error("Voice unavailable");if(q.data)return out(await view(q.data.id));
   if(a.only_active!==true){const last=await db.from("dc_voice_runs").select("id").eq("user_id",u).eq("character_id",c).order("created_at",{ascending:false}).limit(1).maybeSingle();if(last.error)throw Error("Voice unavailable");if(last.data)return out(await view(last.data.id));}
   const ch=await db.from("characters").select("voice").eq("id",c).eq("user_id",u).single();if(ch.error)throw Error("Voice unavailable");
   return out({enabled:true,run:null,character_voice:ch.data.voice});
 }
 if(a.action==="prepare"){
   const p=String(a.portrait_id||""),s=String(a.script||"").trim();if(a.accept!==true||!uuid.test(p)||s.length<3||s.length>1200)throw Error("Choose an approved picture");
   const q=await db.from("characters").select("voice").eq("id",c).eq("user_id",u).single();if(q.error)throw Error("Voice unavailable");voiceProfile(q.data.voice);
   const id=await rpc("prepare",{u,c,p,s,v:q.data.voice});
   const j=await get(id),pic=await db.storage.from("scene-pictures").download(j.portrait_path);
   if(pic.error||!pic.data||!["image/png","image/jpeg","image/webp"].includes(pic.data.type))throw Error("Approved sources unavailable");
   const saved=await db.storage.from(portraitBucket).upload(portrait(id),pic.data,{contentType:pic.data.type,upsert:false});
   if(saved.error)throw Error("Approved sources unavailable");
   return out(await view(id));
 }
 const id=String(a.run_id||"");if(!uuid.test(id))throw Error("Voice unavailable");let j=await get(id);
 if(a.action==="view")return out(await view(id));
 if(a.action==="tts_claim"){voiceProfile(j.voice);const r=await step(id,"tts_claim",{accept:a.accept===true});return out({...await view(id),claimed:r.claimed===true});}
 if(a.action==="audio"){
   if(j.state!=="tts_starting")return out(await view(id));
   if(typeof a.wav==="string"&&a.wav.length<=1920060) {
     const b=Uint8Array.from(atob(a.wav),x=>x.charCodeAt(0));wavDuration(b);
     await db.storage.from(bucket).upload(wav(id),b,{contentType:"audio/wav",upsert:false});
   }
   // Always validate the actual saved bytes, not the client duration.
   const stored=await db.storage.from(bucket).download(wav(id));
   if(stored.error||!stored.data)throw Error("Audio not saved");
   const duration=wavDuration(new Uint8Array(await stored.data.arrayBuffer()));
   await step(id,"audio_saved",{duration_ms:duration});return out(await view(id));
 }
 if(a.action==="approve"||a.action==="cancel"){await step(id,a.action,{accept:a.accept===true});return out(await view(id));}
 if(a.action==="quote"||a.action==="inline_quote"){
   if(a.action==="inline_quote"&&!j.inline_mode)throw Error("Voice unavailable");
   const pay=await payment(a.payment,a.key);await step(id,a.action,{payment:a.payment,hash:pay.hash});return out(await view(id));
 }
 if(a.action==="film"||a.action==="inline_film"){
   if(a.action==="inline_film"&&!j.inline_mode)throw Error("Voice unavailable");
   if(j.state!=="quoted"&&!(a.action==="inline_film"&&j.state==="audio_ready"))return out(await view(id));
   const pay=await payment(j.payment,a.key);
    // Her own words for a picture; a talking template knows what she is doing in the room. Any trouble reading it: the original words, never a blocked film.
    let motion=j.inline_mode?inlineMotion(j.motion,true):"";
    if(!j.inline_mode)try{const p=await db.from("dc_influencer_projects").select("slot,action,activity").eq("voice_id",id).eq("user_id",u).limit(1).maybeSingle();if(p.data)motion=talkingMotion(p.data.slot,p.data.action,p.data.activity);}catch{/* original words */}
    const task=talkingTask(await signed(portraitBucket,portrait(id)),await signed(bucket,wav(id)),motion);
    const claim=await step(id,a.action==="inline_film"?"inline_film_claim":"film_claim",{quote_id:a.quote_id,accept:a.accept===true,hash:pay.hash});
   if(!claim.claimed)return out(await view(id));
   const got=await start(pay.key,task); // exactly one paid provider start
   if(got.kind==="working"){try{await step(id,"task",{task:got.task});}catch{await step(id,"task",{task:got.task});}}
   else await step(id,got.kind==="rejected"?"fail":"uncertain");
   return out(await view(id));
 }
 if(a.action==="check"){
   await step(id,"view");j=await get(id);
   if(j.state!=="working"||!j.provider_task)return out(await view(id));
   const pay=await payment(j.payment,a.key);if(pay.hash!==j.key_hash)throw Error("Payment unavailable");
   if(j.result_ready){try{await step(id,"publish");return out(await view(id));}catch{/* complete save below */}}
   const got=await check(pay.key,j.provider_task);
   if(got.kind==="failed"){await step(id,"fail");return out(await view(id));}
   if(got.kind!=="success")return out(await view(id));
   const resultState=await step(id,"result",{cost:got.cost});
   if(resultState.state!=="working")return out(await view(id)); // recovery may already have returned the hold
   // No repeat of the paid task: only fetch and save the existing completed result.
   const b=await downloadVideo(got.url,hosts);if(!b)return out({...await view(id),note:"Filmed; still saving. Check progress again."});
   await db.storage.from("my-videos").upload(vid(id),b,{contentType:"video/mp4",upsert:false});
   const picture=await db.storage.from(portraitBucket).download(portrait(id));
   if(picture.data&&["image/png","image/jpeg","image/webp"].includes(picture.data.type))await db.storage.from("scene-pictures").upload(cover(id),picture.data,{contentType:picture.data.type,upsert:false});
   await step(id,"publish");return out(await view(id));
 }
 return out({error:"Unknown action"},400);
 }catch(e){const msg=String((e as Error)?.message||"");return out({error:publicErrors.find(x=>msg.includes(x))||"Could not finish this step. Check progress before trying again."});}
});
