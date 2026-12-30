// New, isolated test-only writer. No modifications to the established series writer.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { askKie } from "../_shared/kie_ai.ts";
import { balance, hold, price, release, settings as walletSettings } from "../_shared/wallet.ts";
import { isKid, kidUnsafe } from "../_shared/kids.ts";
import { WRITING_CAP, settings, brief, PLAN_TOOL, validatePlan, buildScenes } from "../_shared/microdrama.mjs";
const URL = Deno.env.get("SUPABASE_URL") || "";
const TEST = URL === "https://bmxlqgnutzwjaphqxrak.supabase.co";
const db = createClient(URL, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fields="id,status,title,choices,idea,cast_list,story,episodes,film_tool,picture_engine,logline,updated_at";
const no=(error:string)=>({error});
Deno.serve(async req=>{
  const origin=req.headers.get("origin")||"";
  const cors={"Access-Control-Allow-Origin":/^https:\/\/([a-z0-9-]+\.)?aihorizonsglobal\.pages\.dev$/.test(origin)?origin:"https://aihorizonsglobal.pages.dev","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS","Vary":"Origin"};
  const out=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json"}});
  if(!TEST)return out(no("Microdrama is available only on the test Studio."),403);
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
  if(req.method!=="POST")return out(no("POST only"),405);
  const auth=req.headers.get("authorization")||"";
  const {data:{user}}=await db.auth.getUser(auth.replace(/^Bearer\s+/i,""));
  if(!user)return out(no("Please sign in again."),401);
  const member=await createClient(URL,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:auth}},auth:{persistSession:false}}).rpc("is_member");
  if(member.data!==true)return out(no("Members only."),403);
  const a=await req.json().catch(()=>({}));
  const uid=user.id;
  const host=(Deno.env.get("HOST_KIE_KEY")||"").trim(),wallet=await walletSettings(db);
  const getCast=async(ids:unknown)=>{
    if(!Array.isArray(ids)||ids.length<2||ids.length>4||new Set(ids).size!==ids.length||ids.some(x=>typeof x!=="string"||!uuid.test(x)))throw Error("Choose two to four saved characters.");
    const r=await db.from("characters").select("id,name,lock,bio,voice,status,face_path,sheet_path").eq("user_id",uid).in("id",ids);
    if(r.error||r.data?.length!==ids.length)throw Error("One of these characters isn't available.");
    const cast=ids.map(id=>r.data!.find(x=>x.id===id)!);
    for(const c of cast){
      if(c.status!=="kept"||isKid(c.lock))throw Error(c.name+" is not a finished adult character. Choose someone else.");
      if(!c.face_path?.startsWith(uid+"/")||!c.sheet_path?.startsWith(uid+"/"))throw Error(c.name+" needs a saved face close-up and character sheet. Choose another character or finish this one in My cast.");
    }
    return cast;
  };
  const checkDraft=async()=>{const cast=await getCast(a.castIds),p=settings(a,cast);if(kidUnsafe(p.idea))throw Error("Choose a safe, fictional adult story.");return {cast,p};};
  if(a.action==="quote"||a.action==="chat_prompt"){
    if(a.action==="chat_prompt"||a.castIds!==undefined){
      try{const {cast,p}=await checkDraft();if(a.action==="chat_prompt")return out({ok:true,prompt:brief(p,cast)+"\n\nCreate a downloadable file named molew-story.json containing ONLY one JSON object matching this schema. Validate the timing, cast, all required fields and the 3000-character per-clip limit before you return it. Do not make images or videos. Return the downloadable file, not pasted code. Plain-language summary is optional.\nSCHEMA: "+JSON.stringify(PLAN_TOOL.parameters)});}
      catch(e){return out(no(String((e as Error).message)+" Nothing was charged."),400);}
    }
    return out({ok:true,available:!!wallet?.enabled&&host.length>=16,maximum:WRITING_CAP,balance:await balance(db,uid)});
  }
  if(!uuid.test(String(a.id||"")))return out(no("Choose a draft first."),400);
  const id=String(a.id);
  const mine=()=>db.from("story_series").select(fields).eq("id",id).eq("user_id",uid).maybeSingle();
  const existing=await mine();
  if(existing.error)return out(no("Couldn't check this draft. Nothing started."),503);
  const old=existing.data, detail=old?.choices?.microdrama;
  if(old&&!detail)return out(no("This is not a Microdrama project."),409);
  if(a.action==="status")return out({ok:true,project:old||null});
  if(a.action==="approve"){
    if(!old||detail.state!=="ready"||!detail.plan)return out(no("Write and review your story first."));
    let cast;try{cast=await getCast(detail.castIds);}catch(e){return out(no(String((e as Error).message)));}
    const p=detail.settings, plan=detail.plan;
    const valid=validatePlan(plan,p,cast);
    if(!valid.ok)return out(no("The plan no longer passes its checks."));
    const scenes=buildScenes(plan,p,cast);
    const current=await db.from("story_scenes").select("n,picture_prompt,film_prompt").eq("series_id",id).eq("user_id",uid).eq("episode",1).order("n");
    if(current.error)return out(no("Couldn't check the saved clips. No changes made."));
    if(current.data?.length){
      if(current.data.length!==scenes.length||current.data.some((s,i)=>s.n!==scenes[i].n||s.picture_prompt!==scenes[i].picture_prompt||s.film_prompt!==scenes[i].film_prompt))return out(no("Existing clip plans were preserved. Open your saved story instead."));
    }else{
      const insert=await db.from("story_scenes").insert(scenes.map(s=>({...s,series_id:id,user_id:uid})));
      if(insert.error)return out(no("Couldn't save the clip plan. Your story is kept; open it again."),409);
    }
    const u=await db.from("story_series").update({choices:{...old.choices,microdrama:{...detail,approved:true}},updated_at:new Date().toISOString()}).eq("id",id).eq("user_id",uid).select(fields).single();
    return u.error?out(no("The clip plan is saved. Reopen your story to continue.")):out({ok:true,project:u.data});
  }
  if(a.action==="import"){
    if(old)return detail.state==="ready"?out({ok:true,project:old}):out(no("That draft is not ready. Use the same choices in a fresh draft before importing."),409);
    let cast,p;try{({cast,p}=await checkDraft());}catch(e){return out(no(String((e as Error).message)),400);}
    const plan=a.plan;if(!plan||JSON.stringify(plan).length>150000)return out(no("Choose a valid Molew story file under 150 KB."),400);const valid=validatePlan(plan,p,cast);
    if(!valid.ok)return out(no(valid.error||"This story file doesn't match your choices. Ask ChatGPT to correct it."),400);
    const meta={state:"ready",castIds:a.castIds,settings:p,plan,approved:false,source:"chatgpt"};
    const choices={genre:["Drama"],look:"Realistic",len:"Under 1 minute",eps:"1",microdrama:meta};
    const saved=await db.from("story_series").insert({id,user_id:uid,status:"written",title:plan.title,logline:plan.premise,story:plan.story,episodes:[{n:1,title:plan.title,hook:plan.premise,cliffhanger:plan.next}],choices,idea:p.idea,film_tool:"Film here",picture_engine:"gpt",cast_list:cast.map(c=>({name:c.name,look:c.lock,about:"Saved character",role:"Cast",character_id:c.id}))}).select(fields).single();
    if(saved.error){const same=await mine();return same.data?.choices?.microdrama?out({ok:true,project:same.data}):out(no("Couldn't save the story file. Nothing was charged."),409);}
    return out({ok:true,project:saved.data,charged:0});
  }
  if(a.action!=="write")return out(no("Unknown action."),400);
  // Claim the ID BEFORE holding funds or asking the model. Repeated requests return the same draft, never a second charge.
  if(old)return out({ok:true,project:old});
  if(a.approved!==true||a.maximum!==WRITING_CAP||a.pay!=="credits")return out(no("Review and approve the writing cost first."),400);
  if(!wallet?.enabled||host.length<16)return out(no("Writing with Studio credits is unavailable. Nothing started."));
  if(await balance(db,uid)<WRITING_CAP)return out(no("Not enough credits to start. Nothing was spent."));
  let cast,p;try{({cast,p}=await checkDraft());}catch(e){return out(no(String((e as Error).message)),400);}
  const meta={state:"writing",castIds:a.castIds,settings:p};
  const choices={genre:["Drama"],look:"Realistic",len:"Under 1 minute",eps:"1",microdrama:meta};
  const claimed=await db.from("story_series").insert({id,user_id:uid,status:"brief",title:"Microdrama draft",choices,idea:p.idea,film_tool:"Film here",picture_engine:"gpt",cast_list:cast.map(c=>({name:c.name,look:c.lock,about:"Saved character",role:"Cast",character_id:c.id}))}).select(fields).single();
  if(claimed.error){const same=await mine();return same.data?.choices?.microdrama?out({ok:true,project:same.data}):out(no("Couldn't reserve the draft. Nothing started."),409);}
  const state=async(s:string,message?:string)=>db.from("story_series").update({choices:{...choices,microdrama:{...meta,state:s,message}},updated_at:new Date().toISOString()}).eq("id",id).eq("user_id",uid);
  const held=await hold(db,uid,id,WRITING_CAP,"Microdrama story and directing plan");
  if(held<0){await state("failed","No generation was started. Open a new draft after checking your credit balance.");return out(no("Couldn't reserve the writing credits. Nothing started."));}
  // One request only. Never automatically ask a second provider, retry, or issue another charge.
  let result;try{result=await askKie(host,{prompt:brief(p,cast),tool:PLAN_TOOL,models:["gpt-6-1-terra"],effort:"low",ms:105000});}catch{result=null;}
  const plan=result?.ok?result.args:null;
  const valid=validatePlan(plan,p,cast);
  if(!result?.ok||!valid.ok||!plan){
    // Record only the bounded diagnostic, never the story text or account details.
    const diagnostic=result?.ok?(valid.error||"No plan returned"):("Provider: "+(result?.why||"no response"));
    console.warn("Microdrama writer failed:",diagnostic);
    await release(db,id,"Microdrama draft didn't pass the writing checks");
    await state("failed","The writer didn't return a complete usable plan. No automatic retry. Check your credits before starting a fresh draft.");
    return out(no("The story couldn't be completed. We requested return of the writing credits. Your choices are saved."));
  }
  const saved=await db.from("story_series").update({status:"written",title:plan.title,logline:plan.premise,story:plan.story,episodes:[{n:1,title:plan.title,hook:plan.premise,cliffhanger:plan.next}],choices:{...choices,microdrama:{...meta,state:"ready",plan,approved:false}},updated_at:new Date().toISOString()}).eq("id",id).eq("user_id",uid).select(fields).single();
  if(saved.error){await release(db,id,"Couldn't save story");await state("failed","Couldn't save the story; no automatic retry.");return out(no("Couldn't save the story. We requested return of the writing credits."));}
  const charged=typeof result.credits==="number"&&result.credits>0?Math.min(WRITING_CAP,price(wallet,"picture",result.credits)):WRITING_CAP;
  const settlement=await db.rpc("credits_settle",{p_job:id,p_charge:charged,p_kie:result.credits??null});
  return out({ok:true,project:saved.data,...(settlement.error?{note:"Your story is saved. The writing credit settlement needs checking."}:{charged})});
});
