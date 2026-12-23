// Isolated test-only Director. All paid work uses the existing provider job/check path.
type Ref={role:string,path:string,bucket:string};
type Shot={seconds:number,camera:string,action:string,ending:string};
type Part={id:string,mode:"scene"|"ready",cap:number,markup:number,index?:number};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const clip=(x:unknown,n:number)=>typeof x==="string"?x.trim().slice(0,n):"";
const types=["lip","skincare","church","cooking","skit","custom"];
export function validatePlan(a:any){
  if(!a||!UUID.test(a.character_id||"")||!types.includes(a.type)||!["silent","natural"].includes(a.sound)||!clip(a.vision,600)||!Array.isArray(a.shots)||a.shots.length<3||a.shots.length>6)return null;
  const shots:Shot[]=[];
  for(const x of a.shots){
    if(!x||!Number.isInteger(x.seconds)||x.seconds<1||x.seconds>8)return null;
    const camera=clip(x.camera,100),action=clip(x.action,280),ending=clip(x.ending,180);
    if(!camera||!action||!ending)return null;
    shots.push({seconds:x.seconds,camera,action,ending});
  }
  if(shots.reduce((n,x)=>n+x.seconds,0)!==15)return null;
  return {character_id:a.character_id,type:a.type,sound:a.sound,vision:clip(a.vision,600),title:clip(a.title,100)||"Director video",shots};
}
export const requiredRoles=(t:string)=>t==="lip"?["liner","color","gloss"]:["skincare","skit"].includes(t)?["product"]:[];
const roles=(t:string,n:number)=>["outfit","place",...(t==="lip"?requiredRoles(t):t==="cooking"?["ingredients"]:["product"]),...Array.from({length:n},(_,i)=>"shot"+i)];
const productRole=(r:string)=>["liner","color","gloss","product"].includes(r);
export function makeParts(shots:Shot[],reused:Record<string,Ref>,pm:number,vm:number,id:()=>string){
  if(!Number.isFinite(pm)||pm<=0||pm>10||!Number.isFinite(vm)||vm<=0||vm>10)return null;
  // Actual HD picture cost varies. 15 kie credits is the conservative test cap;
  // any overage is absorbed by the studio, never charged to the member.
  const picture=Math.ceil(15*0.5*pm-1e-9),video=Math.ceil(123*0.5*vm-1e-9);
  const jobs:Part[]=shots.flatMap<Part>((_,i)=>reused["shot"+i]?[]:[{id:id(),mode:"scene",cap:picture,markup:pm,index:i}]);
  jobs.push({id:id(),mode:"ready",cap:video,markup:vm});
  return {jobs,max:jobs.reduce((sum,j)=>sum+j.cap,0),picture,video};
}
const continuity=(t:string)=>"Use the same exact character, face, skin, body, hair, clothing, accessories, location and light. Product shape, real size, packaging and label stay exact. Worn items must be worn, never held; bags are carried appropriately. No invented claims, people or props, no captions or added text. "+(t==="lip"?"Keep all makeup except the lips unchanged; lip makeup must evolve from bare lips through liner, color and gloss to finished look.":"Change only what the action requires.");
export function stillPrompt(p:any,i:number,labels:string[]){
  const shot=p.shots[i];
  const start=i===0?(p.type==="lip"?"Bare lips, before liner, color or gloss.":"Opening situation before the action."):"Previous shot end: "+p.shots[i-1].ending;
  return ["A realistic vertical 9:16 starting still for a short film.",p.vision,continuity(p.type),labels.join(". "), "Framing: "+shot.camera,"Start state: "+start,"The next action is "+shot.action+". It has not happened yet. Show only its starting state, not its finished result."].join("\n");
}
export function moviePrompt(p:any,labels:string[]){
  let t=0;const shots=p.shots.map((s:Shot,i:number)=>{const start=t;t+=s.seconds;return start+"–"+t+" seconds: reference shot "+(i+1)+". "+s.camera+". "+s.action+". End: "+s.ending;});
  return ["Original 15-second vertical 9:16 film. Clean deliberate cuts, smooth natural motions. One action per shot. "+p.vision,continuity(p.type),labels.join(". "),...shots,p.sound==="natural"?"Natural synchronized room and product sounds, no music or speech.":"Silent, no speech or music."].join("\n");
}
export async function director(a:any,ctx:any){
  const {db,uid,CS,credOn,enabled,out,signed,kie,host,safeAdd,kidChar}=ctx;
  const fail=(message:string,status=400)=>out({error:message},status);
  const read=async(q:any)=>{const r=await q;if(r.error)throw Error("records");return r.data;};
  const runOf=async(id:unknown)=>UUID.test(String(id||""))?await read(db.from("director_runs").select("*").eq("id",id).eq("user_id",uid).maybeSingle()):null;
  const view=(r:any)=>({ok:true,run_id:r.id,status:r.status,max:r.max_credits,charged:r.charged,expires_at:r.expires_at,job_count:r.manifest.jobs.length,video_id:r.manifest.jobs.at(-1).id});
  const finish=async(r:any,abort=false)=>{const f=await read(db.rpc("director_finish",{p_user:uid,p_run:r.id,p_abort:abort}));return out({ok:true,run_id:r.id,video_id:r.manifest.jobs.at(-1).id,...f});};
  const source=async(ref:any,role:string,character:string):Promise<Ref|null>=>{
    if(!ref)return null;
    if(ref.kind==="upload"){
      const path=clip(ref.path,200);
      if(!path.startsWith(uid+"/director/")||!UUID.test(path.slice((uid+"/director/").length)))return null;
      return await signed("scene-pictures",path)?{role,path,bucket:"scene-pictures"}:null;
    }
    if(!UUID.test(String(ref.id||"")))return null;
    const kind=productRole(role)?"product":role==="place"?"place":"picture";
    if(ref.kind!==kind)return null;
    const q=kind==="product"?db.from("my_products").select("image_path").eq("id",ref.id).eq("user_id",uid):kind==="place"?db.from("story_sets").select("picture_path").eq("id",ref.id).eq("user_id",uid):db.from("shoot_list").select("picture_path").eq("id",ref.id).eq("user_id",uid).eq("character_id",character);
    const row=await read(q.maybeSingle()),path=row?.image_path||row?.picture_path;
    return path&&await signed("scene-pictures",path)?{role,path,bucket:"scene-pictures"}:null;
  };
  try{
    if(a.action==="director_capability")return enabled&&credOn&&CS?out({ok:true}):fail("Director filming is not open on this test site yet.",503);
    if(a.action==="director_active"){
      const r=await read(db.from("director_runs").select("*").eq("user_id",uid).eq("status","paid").limit(1).maybeSingle());
      return out(r?view(r):{ok:true,status:"none"});
    }
    if(a.action==="director_quote"){
      if(!enabled||!credOn||!CS)return fail("Director filming is not open on this test site yet.",503);
      const p=validatePlan(a);if(!p)return fail("Review your 15-second shot plan first.");
      const c=await read(db.from("characters").select("id,name,lock,sheet_path,face_path").eq("id",p.character_id).eq("user_id",uid).maybeSingle());
      if(!c?.sheet_path||await kidChar(uid,c))return fail("Pick a grown-up character with a saved sheet.");
      const identity:Ref={role:"character sheet",path:c.sheet_path,bucket:"character-sheets"};
      if(!await signed(identity.bucket,identity.path))return fail("Couldn't reach the character sheet.");
      const face:Ref|null=c.face_path&&await signed("scene-pictures",c.face_path)?{role:"face",path:c.face_path,bucket:"scene-pictures"}:null;
      const refs:Record<string,Ref>={};
      for(const role of roles(p.type,p.shots.length)){
        if(!a.refs?.[role])continue;
        const ref=await source(a.refs[role],role,p.character_id);
        if(!ref)return fail("A selected picture couldn't be reached. Review your references.");
        refs[role]=ref;
      }
      if(requiredRoles(p.type).some(r=>!refs[r]))return fail("Add the exact product pictures first.");
      if(1+p.shots.length+Object.keys(refs).filter(productRole).length>9)return fail("Too many references for one video. Ask Dramatina for a shorter shot list.");
      const parts=makeParts(p.shots,refs,CS.picture_markup,CS.video_markup,()=>crypto.randomUUID());
      if(!parts)return fail("Studio prices are unavailable.",503);
      const manifest={...p,identity,face,refs,jobs:parts.jobs};
      const row=await read(db.from("director_runs").insert({user_id:uid,character_id:p.character_id,manifest,max_credits:parts.max}).select("*").single());
      return out({...view(row),picture_count:parts.jobs.length-1,picture_cap:parts.picture,video_cap:parts.video});
    }
    const r=await runOf(a.run_id);if(!r)return fail("This Director plan wasn't found.",404);
    if(a.action==="director_status")return out(view(r));
    if(a.action==="director_cancel")return out(await read(db.rpc("director_cancel",{p_user:uid,p_run:r.id})));
    if(a.action==="director_approve"){
      if(!enabled||!credOn)return fail("Director filming is not open yet.",503);
      if(!Number.isInteger(a.max)||a.max!==r.max_credits)return fail("The price changed. Review a new quote.");
      const result=await read(db.rpc("director_approve",{p_user:uid,p_run:r.id,p_max:a.max}));
      return out({...result,run_id:r.id});
    }
    if(a.action!=="director_next")return fail("Unknown Director request.");
    if(r.status!=="paid")return out(view(r));
    const p=r.manifest;
    const rows=await read(db.from("make_jobs").select("id,status,result_path").eq("user_id",uid).in("id",p.jobs.map((j:Part)=>j.id)));
    const found=(id:string)=>rows.find((j:any)=>j.id===id);
    const next:Part|undefined=p.jobs.find((j:Part)=>found(j.id)?.status!=="done");
    if(!next)return await finish(r);
    const existing=found(next.id);
    if(existing?.status==="failed")return await finish(r);
    if(existing)return out({ok:true,status:"working",run_id:r.id,job_id:next.id,mode:next.mode,index:next.index});
    const frame=(i:number):Ref|null=>p.refs["shot"+i]||(()=>{const j=p.jobs.find((x:Part)=>x.mode==="scene"&&x.index===i);const path=j&&found(j.id)?.result_path;return path?{role:"shot "+(i+1),path,bucket:"scene-pictures"}:null;})();
    const list:Ref[]=[];
    if(next.mode==="scene"){
      list.push(...(p.face?[p.face]:[]),p.identity,...Object.values(p.refs).filter((x:any)=>!x.role.startsWith("shot")) as Ref[]);
      if(next.index!>0){const prior=frame(next.index!-1);if(!prior)return await finish(r,true);list.push({...prior,role:"previous shot (continuity only)"});}
    }else{
      list.push(p.face||p.identity);
      for(let i=0;i<p.shots.length;i++){const f=frame(i);if(!f)return await finish(r,true);list.push({...f,role:"reference shot "+(i+1)});}
      list.push(...Object.values(p.refs).filter((x:any)=>productRole(x.role)) as Ref[]);
    }
    if(list.length>9)return await finish(r,true);
    const urls:string[]=[];
    for(const ref of list){const u=await signed(ref.bucket,ref.path);if(!u)return await finish(r,true);urls.push(u);}
    const labels=list.map((ref,i)=>"Picture "+(i+1)+": "+ref.role);
    const isVideo=next.mode==="ready",prompt=safeAdd(isVideo?moviePrompt(p,labels):stillPrompt(p,next.index!,labels),isVideo,isVideo?4900:19000);
    const input=isVideo?{prompt,reference_image_urls:urls,aspect_ratio:"9:16",resolution:"720p",duration:15,generate_audio:p.sound==="natural"}:{prompt,input_urls:urls,aspect_ratio:"9:16",resolution:"1K",quality:"high",output_format:"png"};
    const cover=isVideo?frame(0)?.path:null;
    const took=await read(db.rpc("director_claim",{p_user:uid,p_run:r.id,p_job:next.id,p_scene:prompt.slice(0,3900),p_title:isVideo?p.title:p.title+" · Shot "+(next.index!+1),p_source:cover}));
    if(took!==true)return out({ok:true,status:"retry",run_id:r.id});
    // Exactly one provider call after the atomic claim. Never retry uncertain starts.
    const result=await kie(host,"/jobs/createTask",{model:isVideo?"bytedance/seedance-2-mini":"gpt-image-2-6/sunburst-image-to-image",input});
    if(result.code===200&&result.data?.taskId)await read(db.from("make_jobs").update({task_id:String(result.data.taskId),updated_at:new Date().toISOString()}).eq("id",next.id));
    else if(result.sure&&result.code!==200){await read(db.from("make_jobs").update({status:"failed",error:"Director could not start this part.",updated_at:new Date().toISOString()}).eq("id",next.id).is("task_id",null));return await finish(r);}
    return out({ok:true,status:"working",run_id:r.id,job_id:next.id,mode:next.mode,index:next.index});
  }catch{return fail("Couldn't reach the Director's records. Resume the same run rather than starting again.",503);}
}
