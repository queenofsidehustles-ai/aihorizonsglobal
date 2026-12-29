// Phase 5 test-only. The existing studio-voice edge owns audio and video after handoff.
import {createClient} from "npm:@supabase/supabase-js@2.45.4";
import {portraitTask,reframeTask,hdTask,chatPrompt,SPEAKING,LOCATIONS} from "./portrait.mjs";
import {talkOf} from "./templates.mjs";
import {actionOf,pickAction} from "./actions.mjs";
import {cropPng,kitchenDetailPng} from "./crop.mjs";
import {voiceProfile,wavDuration} from "../studio-voice/voice.mjs";
import {start,check,downloadPicture} from "../studio-world/provider.mjs";
const url=Deno.env.get("SUPABASE_URL")||"";
const db=createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false}});
const secret=Deno.env.get("DC_WORLD_VOICE_BINDING_SECRET")||"",hostKey=Deno.env.get("HOST_KIE_KEY")||"";
const hosts=(Deno.env.get("DC_WORLD_VOICE_OUTPUT_HOSTS")||"").split(",").map(x=>x.trim()).filter(x=>/^[a-z0-9][a-z0-9.-]+$/.test(x));
const origins=(Deno.env.get("DC_WORLD_VOICE_TEST_ORIGINS")||"").split(",").map(x=>x.trim()).filter(x=>/^https:\/\/[a-z0-9.-]+$/.test(x));
const enabled=["bmxlqgnutzwjaphqxrak.supabase.co","npomhoaxigydsxgqziwd.supabase.co"].includes(new URL(url).hostname)&&Deno.env.get("DC_WORLD_TAPGO_ENABLED")==="true"&&Deno.env.get("DC_WORLD_VOICE_ENABLED")==="true"&&Deno.env.get("DC_WORLD_INFLUENCER_ENABLED")==="true"&&secret.length>=32&&hosts.length>0&&origins.length>0;
// The test database also accepts this project's own branch previews. Sign-in and every member check still apply; the live database never does.
const fromHere=(o:string)=>origins.includes(o)||(new URL(url).hostname==="bmxlqgnutzwjaphqxrak.supabase.co"&&/^https:\/\/[a-z0-9-]+\.aihorizonsglobal\.pages\.dev$/.test(o));
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i, bucket="character-influencer-refs",enc=new TextEncoder();
const errors=["Influencer unavailable","Voice changed; review again","Character or voice changed; get a new quote","Character sheet unavailable","Character face unavailable","Location unavailable","Resume your existing project","Payment unavailable","Credits unavailable","Confirm the current quote","Approved sources unavailable","Not enough credits","Portrait not saved","Explicit confirmation required","Approve the generated portrait first","Check progress; cannot abandon yet","Choose an adult saved voice","Choose a supported saved voice; no model substitution","Choose an approved character and location","Re-approve the saved Google voice","Review the script","Recording unavailable; choose record again","Voice unavailable","Audio not saved","This picture cannot be cropped safely","Please resume an existing framing attempt","Refresh to use free framing","Choose a smaller framing adjustment"];
async function rpc(name:string,args:Record<string,unknown>){const q=await db.rpc(name,args);if(q.error)throw Error(q.error.message);return q.data;}
async function payment(mode:string,key:unknown){
 if(mode==="credits"&&hostKey.length>=16)return {key:hostKey,hash:""};
 if(mode!=="key"||typeof key!=="string"||key.length<16||key.length>300)throw Error("Payment unavailable");
 const k=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return {key,hash:[...new Uint8Array(await crypto.subtle.sign("HMAC",k,enc.encode(key)))].map(v=>v.toString(16).padStart(2,"0")).join("")};
}
async function sign(b:string,p:string){const q=await db.storage.from(b).createSignedUrl(p,900);if(q.error||!q.data?.signedUrl)throw Error("Approved sources unavailable");return q.data.signedUrl;}
async function existing(b:string,p:string){return await rpc("dc_influencer_image_exists",{b,n:p})===true;}
async function copy(source:string,path:string,target:string,dest:string){
 if(await existing(target,dest))return;
 const q=await db.storage.from(source).download(path);
 if(q.error||!q.data||q.data.size<1||q.data.size>20971520||!["image/png","image/jpeg","image/webp"].includes(q.data.type))throw Error("Approved sources unavailable");
 // Deterministic write-once paths. A duplicate means another request may have completed the copy.
 const up=await db.storage.from(target).upload(dest,q.data,{contentType:q.data.type,upsert:false});
 if(up.error&&!await existing(target,dest))throw Error("Approved sources unavailable");
}
async function jpgReader(){
 try{const m=await import("npm:jpeg-js@0.4.4"),read=(m.default?.decode||m.decode) as (b:Uint8Array,o:unknown)=>{width:number,height:number,data:Uint8Array};
  return (b:Uint8Array)=>{const j=read(b,{useTArray:true,formatAsRGBA:false,maxResolutionInMP:8,maxMemoryUsageInMB:160});return {w:j.width,h:j.height,channels:3,pixels:j.data};};
 }catch{return undefined;}
}
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("origin")||"",headers={"Access-Control-Allow-Origin":fromHere(origin)?origin:"null","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","Content-Type":"application/json","Vary":"Origin"};
 const out=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return out({error:"POST only"},405);
 if(!enabled||!fromHere(origin))return out({enabled:false});
 try{
   const token=(req.headers.get("authorization")||"").replace(/^Bearer\s+/i,"");
   const auth=await db.auth.getUser(token),u=auth.data?.user?.id;if(!u)return out({error:"Sign in again"},401);
   const member=createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:"Bearer "+token}},auth:{persistSession:false}});
   const m=await member.rpc("dc_world_enabled");if(m.error||m.data!==true)return out({enabled:false},403);
   const raw=await req.text();if(raw.length>12000)return out({error:"Request too large"},413);
   const a=JSON.parse(raw),c=String(a.character_id||"");if(!uuid.test(c)||!await rpc("dc_voice_access",{u,c}))return out({enabled:false},403);
   const get=async(id:string)=>{const q=await db.from("dc_influencer_projects").select("*").eq("id",id).eq("user_id",u).eq("character_id",c).maybeSingle();if(q.error||!q.data)throw Error("Influencer unavailable");return q.data;};
   const step=(id:string,action:string,p:Record<string,unknown>={})=>rpc("dc_influencer_step",{u,r:id,a:action,p});
   const base=(id:string)=>u+"/"+c+"/"+id,album=(id:string)=>u+"/shoot/"+id,voicePath=(id:string)=>u+"/"+c+"/"+id;
   const view=async(id:string)=>{
     let j=await step(id,"view");const row=await get(id);
     if(["portrait_ready","linked","complete"].includes(j.state)){try{j.picture_url=await sign(bucket,base(id)+"/result");}catch{}}
     if(j.state==="linked"&&j.voice_id&&j.voice_state==="draft"){
       // A lost handoff response or failed snapshot upload can be recovered from the already paid picture.
       try{
         const voiceId=String(j.voice_id);
         await copy(bucket,base(id)+"/result","character-voice-portraits",voicePath(voiceId));
         const run=await db.from("dc_voice_runs").select("audio_retry_from").eq("id",voiceId).eq("user_id",u).eq("character_id",c).single();
         if(run.error)throw Error("Voice unavailable");
         if(run.data.audio_retry_from){
           // Copy validated private WAV only. The SQL retry grant came from the exact previous terminal run.
           const source=voicePath(run.data.audio_retry_from)+".wav",dest=voicePath(voiceId)+".wav";
           const old=await db.storage.from("character-voice-runs").download(source);
           if(old.error||!old.data||old.data.size<48044||old.data.size>1440044)throw Error("Audio not saved");
           const bytes=new Uint8Array(await old.data.arrayBuffer());wavDuration(bytes);
           await db.storage.from("character-voice-runs").upload(dest,bytes,{contentType:"audio/wav",upsert:false});
           const saved=await db.storage.from("character-voice-runs").download(dest);
           if(saved.error||!saved.data)throw Error("Audio not saved");
           const savedBytes=new Uint8Array(await saved.data.arrayBuffer());
           if(savedBytes.length!==bytes.length||!savedBytes.every((b,i)=>b===bytes[i]))throw Error("Audio not saved");
           await rpc("dc_voice_step",{u,r:voiceId,a:"reuse_audio",p:{}});
           j=await step(id,"view");
         }
         j.voice_snapshot_ready=j.voice_id===voiceId;
       }catch{j.voice_snapshot_ready=false;}
     }else if(j.voice_id)j.voice_snapshot_ready=true;
     const doing=actionOf(row.slot,row.action,row.activity);if(doing){j.action=doing.id;j.action_label=doing.label;}
     if(row.reframe_direction)j.reframe_direction=row.reframe_direction;
     j.made_at=row.created_at;j.quality=row.quality||"";j.chosen_action=row.action||"";j.location_label=LOCATIONS[row.slot as keyof typeof LOCATIONS];j.activity_label=SPEAKING[row.activity as keyof typeof SPEAKING]?.[0];
     return {enabled:true,project:j};
   };
   if(a.action==="status"){
     const q=await db.from("dc_influencer_projects").select("id").eq("user_id",u).eq("character_id",c).not("state","in","(complete,failed,cancelled)").limit(1).maybeSingle();
     if(q.error)throw Error("Influencer unavailable");
     if(q.data)return out(await view(q.data.id));
     if(a.only_active!==true){const last=await db.from("dc_influencer_projects").select("id").eq("user_id",u).eq("character_id",c).order("created_at",{ascending:false}).limit(1).maybeSingle();if(last.error)throw Error("Influencer unavailable");if(last.data)return out(await view(last.data.id));}
     const ch=await db.from("characters").select("voice").eq("id",c).eq("user_id",u).single();if(ch.error)throw Error("Voice unavailable");
     return out({enabled:true,project:null,character_voice:ch.data.voice});
   }
   if(a.action==="update_voice"){
     const profile=voiceProfile(a.old_voice);if(profile.provider!=="google"||a.accept!==true)throw Error("Explicit confirmation required");
     const v=await rpc("dc_influencer_update_voice",{u,c,old_voice:a.old_voice,accept:true});
     voiceProfile(v);return out({enabled:true,voice:v});
   }
   if(a.action==="chatgpt_prompt"){ // free: words only, nothing is saved, quoted or started
     const activity=String(a.activity||""),slot=String(a.slot||""),outfit=String(a.outfit||"").trim();
     if(!Object.hasOwn(SPEAKING,activity)||!Object.hasOwn(LOCATIONS,slot)||(slot==="away")!==!!talkOf(activity)?.place||outfit.length>160)throw Error("Choose an approved character and location");
     const doing=actionOf(slot,String(a.move||""),activity)||(talkOf(activity)&&a.move!=="surprise"?null:pickAction(slot,""))||actionOf(slot,"template",activity);
     return out({enabled:true,prompt:chatPrompt(activity,slot,outfit,doing?.id)});
   }
   if(a.action==="quote"){
     if(a.quality&&a.quality!=="hd")throw Error("Confirm the current quote");
     const activity=String(a.activity||""),slot=String(a.slot||""),version=String(a.version||""),script=String(a.script||"").trim(),outfit=String(a.outfit||"").trim();
     if(!Object.hasOwn(SPEAKING,activity)||!Object.hasOwn(LOCATIONS,slot)||(slot==="away")!==!!talkOf(activity)?.place||!uuid.test(version)||script.length<3||script.length>1200||outfit.length>160)throw Error("Choose an approved character and location");
     const q=await db.from("characters").select("voice").eq("id",c).eq("user_id",u).single();if(q.error)throw Error("Influencer unavailable");voiceProfile(q.data.voice);
     // Bind the price to the exact voice the member saw.
     if(!a.voice||typeof a.voice!=="object"||Array.isArray(a.voice))throw Error("Voice changed; review again");
     const pay=await payment(a.payment,a.key);
     const id=await rpc("dc_influencer_quote",{u,c,m:activity,s:slot,v:version,words:script,wear:outfit,pay:a.payment,h:pay.hash,expected_voice:a.voice});
     // What she does in the room: her pick, or a new one that this room didn't have last time. Saved with the project, so a retry keeps it.
     const last=await db.from("dc_influencer_projects").select("action").eq("user_id",u).eq("character_id",c).eq("slot",slot).neq("id",id).order("created_at",{ascending:false}).limit(1).maybeSingle();
     const doing=actionOf(slot,String(a.move||""),activity)||(talkOf(activity)&&a.move!=="surprise"?null:pickAction(slot,last.data?.action||""))||actionOf(slot,"template",activity);
     const kept=await db.from("dc_influencer_projects").update({action:doing?.id||""}).eq("id",id).eq("user_id",u).eq("state","quoted");
     if(kept.error)throw Error("Influencer unavailable");
     if(a.quality==="hd")await rpc("dc_influencer_quality",{u,r:id,q:"hd"}); // the HD price, before she sees any price
     return out(await view(id));
   }
   const id=String(a.project_id||"");if(!uuid.test(id))throw Error("Influencer unavailable");let j=await get(id);
   if(a.action==="view")return out(await view(id));
   if(a.action==="crop"){
     const z=a.zoom,px=a.x,py=a.y;
     if(a.accept!==true||![z,px,py].every(Number.isInteger)||z<110||z>350||px<0||px>100||py<0||py>100)throw Error("Explicit confirmation required");
     if(z>150)throw Error("Choose a smaller framing adjustment. Large crops lose facial detail.");
     const dest=String(await rpc("dc_influencer_crop_prepare",{u,r:id,z,px,py,accept:true}));
     if(!uuid.test(dest))throw Error("Influencer unavailable");
     // Network replay after the commit returns the same saved project, not a second crop.
     const reservation=await db.from("dc_influencer_crop_drafts").select("published_at").eq("id",dest).eq("user_id",u).eq("character_id",c).single();
     if(reservation.error)throw Error("Influencer unavailable");
     if(reservation.data.published_at)return out(await view(dest));
     const destPath=base(dest)+"/result";
     if(!await existing(bucket,destPath)){
       const prior=await db.storage.from(bucket).download(base(id)+"/result");
       if(prior.error||!prior.data||prior.data.size>20971520)throw Error("Portrait not saved");
       if(prior.data.type!=="image/png")throw Error("This picture cannot be cropped safely. Your original is saved and no credits were used.");
       const cropped=cropPng(new Uint8Array(await prior.data.arrayBuffer()),z,px,py);
       const up=await db.storage.from(bucket).upload(destPath,cropped.bytes,{contentType:"image/png",upsert:false});
       if(up.error&&!await existing(bucket,destPath))throw Error("Portrait not saved");
     }
     await copy(bucket,destPath,"scene-pictures",album(dest));
     await rpc("dc_influencer_crop_finish",{u,r:id,dest});
     if(j.action)await db.from("dc_influencer_projects").update({action:j.action}).eq("id",dest).eq("user_id",u);
     return out(await view(dest));
   }
   if(a.action==="reframe_quote"){
     if(a.direction==="closer")throw Error("Refresh to use free framing. No picture request was started.");
     if(a.accept!==true||!["closer","wider"].includes(a.direction))throw Error("Explicit confirmation required");
     const next=await rpc("dc_influencer_reframe_quote",{u,r:id,d:a.direction,accept:true});
     if(j.action)await db.from("dc_influencer_projects").update({action:j.action}).eq("id",next).eq("user_id",u);
     if(j.quality==="hd")await rpc("dc_influencer_quality",{u,r:next,q:"hd"});
     return out(await view(next));
   }
   if(a.action==="start"){
     if(j.state==="quoted"&&j.reframe_direction==="closer")throw Error("Refresh to use free framing. No picture request was started.");
     if(j.state!=="quoted")return out(await view(id));
     if(a.accept!==true||a.quote_id!==id||new Date(j.quote_until).getTime()<Date.now())throw Error("Confirm the current quote");
     const pay=await payment(j.payment,a.key);if(pay.hash!==j.key_hash)throw Error("Payment unavailable");
     // Lock reference bytes into private write-once objects prior to claiming spend.
     if(j.slot!=="away")await copy("character-worlds",j.location_path,bucket,base(id)+"/room");
     await copy("character-sheets",j.sheet_path,bucket,base(id)+"/sheet");
     if(j.face_path)await copy("scene-pictures",j.face_path,bucket,base(id)+"/face");
     const refs={room:j.slot==="away"?"":await sign(bucket,base(id)+"/room"),sheet:await sign(bucket,base(id)+"/sheet"),face:j.face_path?await sign(bucket,base(id)+"/face"):null};
     let task;
     if(j.reframe_from){
       const prior=await get(String(j.reframe_from));
       if(prior.state!=="cancelled"||!prior.result_ready||prior.activity!==j.activity||prior.slot!==j.slot||prior.location_version!==j.location_version||prior.location_path!==j.location_path||prior.sheet_path!==j.sheet_path||prior.face_path!==j.face_path||prior.script!==j.script||prior.outfit!==j.outfit)throw Error("Approved sources unavailable");
       await copy(bucket,base(prior.id)+"/result",bucket,base(id)+"/reframe");
       task=reframeTask(j.activity,j.slot,j.reframe_direction,{...refs,prior:await sign(bucket,base(id)+"/reframe")});
     }else {
       // Use a native-pixel square detail of the approved kitchen rather than
       // competing with the portrait composition using a whole-room camera view.
       // The original room remains in the private immutable snapshot. No paid
       // request is sent until the reference is prepared and the existing claim succeeds.
       let roomDetail:string|undefined;
       if(j.slot!=="away"){
         const path=base(id)+"/room-detail",tight=j.slot!=="kitchen"&&actionOf(j.slot,j.action,j.activity)?.frame!=="seated";
         if(!await existing(bucket,path)){
           const source=await db.storage.from(bucket).download(base(id)+"/room");
           if(source.error||!source.data)throw Error("Approved sources unavailable");
           const jpg=source.data.type==="image/jpeg";
           if((source.data.type==="image/png"||jpg)&&source.data.size<=20971520){
             // A JPG room (made in ChatGPT or on a phone) gets the same close view. If it can't be read, the whole room is used as before.
             const decode=jpg?await jpgReader():undefined;
             const detail=jpg&&!decode?null:kitchenDetailPng(new Uint8Array(await source.data.arrayBuffer()),{tight,...(decode?{decode}:{})});
             if(detail){
               const up=await db.storage.from(bucket).upload(path,detail.bytes,{contentType:"image/png",upsert:false});
               if(up.error&&!await existing(bucket,path))throw Error("Approved sources unavailable");
             }
           }
         }
         if(await existing(bucket,path))roomDetail=await sign(bucket,path);
       }
       task=portraitTask(j.activity,j.slot,j.outfit,{...refs,roomDetail},j.action);
     }
     if(j.quality==="hd")task=hdTask(task);
     const claim=await step(id,"claim",{accept:true,quote_id:id,hash:pay.hash});
     if(!claim.claimed)return out(await view(id));
     const result=await start(pay.key,task); // one paid POST only
     if(result.kind==="working"){try{await step(id,"task",{task:result.task});}catch{await step(id,"task",{task:result.task});}}
     else await step(id,result.kind==="rejected"?"fail":"uncertain");
     return out(await view(id));
   }
   if(a.action==="check"){
     await step(id,"view");j=await get(id);
     if(j.state!=="working"||!j.provider_task)return out(await view(id));
     const pay=await payment(j.payment,a.key);if(pay.hash!==j.key_hash)throw Error("Payment unavailable");
     if(!j.result_ready||!await existing(bucket,base(id)+"/result")){
       const got=await check(pay.key,j.provider_task);
       if(got.kind==="failed"&&!j.result_ready){await step(id,"fail");return out(await view(id));}
       if(got.kind!=="success")return out(await view(id));
       const resultState=await step(id,"result",{cost:got.cost});
   if(resultState.state!=="working")return out(await view(id)); // recovery may already have returned the hold
       // HD comes from another engine: the provider's own picture storage is accepted too. A refused address is logged by name only, so a paid picture can be recovered.
       const from=j.quality==="hd"?[...hosts,"tempfile.aiquickdraw.com","file.aiquickdraw.com","static.aiquickdraw.com"]:hosts;
       const pic=await downloadPicture(got.url,from);if(!pic){try{const h=new URL(got.url).hostname;if(!from.includes(h))console.error("Talking picture host not approved:",h);}catch{/* no address */}}
       if(!pic)return out({...await view(id),note:"Portrait made. Check progress to finish saving it."});
       const up=await db.storage.from(bucket).upload(base(id)+"/result",pic.bytes,{contentType:pic.mime,upsert:false});
       if(up.error&&!await existing(bucket,base(id)+"/result"))throw Error("Portrait not saved");
     }
     await copy(bucket,base(id)+"/result","scene-pictures",album(id));
     await step(id,"publish");return out(await view(id));
   }
   if(a.action==="retry_voice"){
     const old=String(a.previous_voice_id||""),script=String(a.script||"").trim();
     if(a.accept!==true||!uuid.test(old)||script.length<3||script.length>1200)throw Error("Explicit confirmation required");
     await step(id,"retry_voice",{accept:true,previous_voice_id:old,script,reuse_audio:a.reuse_audio===true});return out(await view(id));
   }
   if(a.action==="link"||a.action==="cancel"||a.action==="finish"){await step(id,a.action,{accept:a.accept===true});return out(await view(id));}
   return out({error:"Unknown action"},400);
 }catch(e){const msg=String((e as Error)?.message||"");return out({error:errors.find(x=>msg.includes(x))||"Could not complete this step. Check progress before trying again."});}
});
