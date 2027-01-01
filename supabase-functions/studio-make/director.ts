import { realismPrompt } from "../_shared/realism.mjs";
// Isolated test-only Director. All paid work uses the existing provider job/check path.
import { isCombo, comboParts, comboStill, comboClip, PICS, CLIPS } from "./lipcombo.ts";
type Ref={role:string,path:string,bucket:string};
type Shot={seconds:number,camera:string,action:string,ending:string};
type Part={id:string,mode:"scene"|"ready",cap:number,markup:number,index?:number,old?:string,fix?:string,step?:string,gate?:string,again?:string};
type Check={match?:boolean,sure?:boolean,note?:string,fix?:string,skipped?:boolean,accepted?:boolean,manual?:boolean,pending?:boolean,claimed?:boolean,token?:string};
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
// "Making picture 3 of 8", "Filming clip 2 of 4".
const part=(p:any,j:Part)=>{const same=p.jobs.filter((x:Part)=>x.mode===j.mode);return {recipe:"combo",n:same.findIndex((x:Part)=>x.id===j.id)+1,of:same.length};};
const continuity=(t:string)=>"Use the same exact character, face, skin, body, hair, clothing, accessories, location and light. Product shape, real size, packaging and label stay exact. Worn items must be worn, never held; bags are carried appropriately. No invented claims, people or props, no captions or added text. "+(t==="lip"?"Keep all makeup except the lips unchanged; lip makeup must evolve from bare lips through liner, color and gloss to finished look.":"Change only what the action requires.");
// Lip combos: shots 2 to 4 show the lips alone, each with only its own product. Telling the picture model about her pose,
// the other products or the whole story made it repeat the first shot (first live test, Dec 23).
const lipOnly=(p:any,i:number)=>p.type==="lip"&&p.shots.length===5&&i>0&&i<4;
const lipTool=["","liner","color","gloss",""];
const lipLook=["Bare lips, before liner, color or gloss.","Bare natural lips. No liner, color or gloss on them yet.",
  "A bold, opaque, deep band of liner frames both lips, a quarter of the lip deep, just over the lip edge, crisp outside, solid at both corners. Only the center is bare. Never a thin line.",
  "The wide, rich, deep liner band still frames the lips and fills both outer corners, melting into the lighter lip color, which sits only in the center. No shine yet.",
  "Finished: the wide, rich, deep liner band and filled outer corners melt into the lighter lip color in the center, under a glassy high shine."];
export const startState=(p:any,i:number)=>p.type==="lip"&&p.shots.length===5?lipLook[i]:i===0?(p.type==="lip"?lipLook[0]:"Opening situation before the action."):"Previous shot end: "+p.shots[i-1].ending;
// Which product photos a still may see. The others are left out so they can't wander into a close-up.
export const stillRefs=(p:any,i:number)=>(Object.values(p.refs) as Ref[]).filter(x=>!x.role.startsWith("shot")&&(!(p.type==="lip"&&p.shots.length===5&&i>0)||(i<4?x.role===lipTool[i]:!productRole(x.role))));
// Makeup already on her lips keeps its real shade, so later lip shots also see those products, for color only.
export const SHADE="for its shade only, this item must not appear";
export const shadeRefs=(p:any,i:number)=>(p.type==="lip"&&p.shots.length===5?[[],[],["liner"],["color"],["liner","color"]][i]:[]).filter(k=>p.refs[k]).map(k=>({...p.refs[k],role:"the real "+(k==="color"?"lip color":"lip liner")+", "+SHADE})) as Ref[];
const shadeRule=(p:any,i:number)=>p.type==="lip"&&p.shots.length===5&&i>1?["The liner is the star of the look: full strength, built up in layers, as deep and dark as the swatch in its photo, wide enough to see from across a room, with strong dark-to-light contrast.","Exact shades: the liner on her lips is the "+(i===3?"same brown as in the previous shot, never plum, purple or red":"liner photo's color")+(i>2?", and the lip color on her lips is the lipstick photo's color. Same hue, never pinker, more purple or darker":"")+"."]:[];
// A remake edits the last try, so everything that was right stays. When the framing or the person was wrong there is nothing to keep, and it starts fresh.
export const editable=(fix:string)=>!!fix&&!/fram|crop|close-?up|zoom|\beyes?\b|shoulder|different (person|woman|man)|\bface\b/i.test(fix);
export function editPrompt(p:any,i:number,labels:string[],fix:string){
  const tool=lipOnly(p,i)?{liner:"lip liner",color:"lipstick",gloss:"gloss"}[lipTool[i]]:"";
  return ["Edit Picture 1. Change ONLY this: "+fix,"Keep everything the correction does not mention exactly as it is in Picture 1: framing, lips, the makeup already on them, skin, hands, pose, clothes, place and light.",
    ...(tool?["The one product in her hand is the "+tool+". Copy its shape, material, label and the color of its tip or colored end exactly from its photo."]:[]),labels.join(". "),"Realistic photo, vertical 9:16. No captions or added text."].join("\n");
}
export function stillPrompt(p:any,i:number,labels:string[],fix=""){
  const shot=p.shots[i],start=startState(p,i),wrong=fix?["The last try was wrong. Correct this: "+fix]:[];
  if(lipOnly(p,i)){
    const tool={liner:"lip liner, its tip in its exact shade just touching the edge of the lip",color:"lipstick, its colored end in the exact light shade of its photo (clearly lighter than the liner) just touching the center of the lip",gloss:"gloss, its applicator tip (same material and color as in its photo, metal if it is metal there, and the brand name spelled exactly) just touching the center of the lip"}[lipTool[i]]!;
    const held={liner:"LIP LINER PENCIL",color:"LIPSTICK BULLET in its tube",gloss:"GLOSS TUBE"}[lipTool[i]]!,not={liner:"No lipstick, no gloss",color:"The liner step is finished and the pencil is gone: no pencil, no gloss",gloss:"The liner and lipstick are gone: no pencil, no lipstick, no wand"}[lipTool[i]]!;
    return ["EXTREME CLOSE-UP of the mouth. A realistic vertical 9:16 starting still for a beauty film.","THE ONE OBJECT IN HER HAND IS THE "+held+". "+not+".",
      "Crop: beauty macro, camera straight on and still, from the tip of the nose to the chin. The mouth is so close that its two corners nearly touch the left and right edges of the frame. No eyes, no hair, no shoulders, no clothes, no table.",
      "Lips: full, plump and softly parted with a small glimpse of clean white teeth, smooth and moisturized. Light: hard, warm, late-day sun from one side, with crisp bright highlights on the lips and skin and clear soft-edged shadows. Rich color, strong contrast, razor-sharp detail, real skin.",
      "Lips now: "+start,"In the frame with the lips: her fingertips with long glossy almond nails, coming in low from the RIGHT edge so both lips stay in full view, hold only the "+tool+". No other product anywhere.",
      ...shadeRule(p,i),"Same woman, skin, lip shape and warm light as the reference pictures. Use the previous shot only for her identity, nails and light: never copy its framing, pose, hands or products. Real skin texture. The product's shape, size and label match its photo. No captions or added text.",
      labels.join(". "),...wrong].join("\n");
  }
  return ["A realistic vertical 9:16 starting still for a short film.","Framing: "+shot.camera,...(i>0?["This is a new camera setup. Use the previous shot only for the same person, clothes, place and light, never for its framing or pose.","Story, for mood only: "+p.vision]:[p.vision]),continuity(p.type),labels.join(". "),"Start state: "+start,
    ...(p.type==="lip"&&p.shots.length===5&&i===4?["Her hands are empty and out of the frame. No products in view.","Background: the place from the story, warm, recognizable and softly blurred, never a plain studio wall.",...shadeRule(p,i)]:[]),...(p.type==="lip"&&i===0?["The liner tip and the lipstick show the exact shades in their product photos."]:[]),
    "The next action is "+shot.action.replace(/[.\s]+$/,"")+". It has not happened yet. Show only its starting state, not its finished result.",...wrong].join("\n");
}
export function moviePrompt(p:any,labels:string[]){
  let t=0;const shots=p.shots.map((s:Shot,i:number)=>{const start=t;t+=s.seconds;return start+"–"+t+" seconds: reference shot "+(i+1)+". "+s.camera+". "+s.action+". End: "+s.ending;});
  return ["Original 15-second vertical 9:16 film. Clean deliberate cuts, smooth natural motions. One action per shot. "+p.vision,continuity(p.type),labels.join(". "),...(p.type==="lip"?["Exactly "+p.shots.length+" cuts, in this order, each shown once: products and face, liner, lip color, gloss, finished face. A product appears only in its own cut after the opening; once the lip color starts, the liner pencil never comes back. The liner cut ends with the full band finished all the way around both lips. The reference shots are the exact look of each cut: keep their framing, lip shape and shades. Every stroke leaves color only where the product touches. The liner is built up into a wide, rich, deep band, solid at the outer corners and feathered inward, never a thin line, and it stays that wide and dark to the end. The lip color goes on the center only and keeps the lipstick's exact shade to the last frame."]:[]),...shots,p.sound==="natural"?"Natural synchronized room and product sounds, no music or speech.":"Silent, no speech or music."].join("\n");
}
export async function director(a:any,ctx:any){
  const {db,uid,CS,credOn,enabled,out,signed:signRaw,kie,host,safeAdd,kidChar,look}=ctx;
  const signed=async(bucket:string,path:string)=>["scene-pictures","character-sheets","my-videos"].includes(bucket)&&typeof path==="string"&&path.startsWith(uid+"/")&&!path.split("/").some(x=>x===".."||x===".")?await signRaw(bucket,path):null;
  const fail=(message:string,status=400)=>out({error:message},status);
  const read=async(q:any)=>{const r=await q;if(r.error)throw Error("records");return r.data;};
  const runOf=async(id:unknown)=>UUID.test(String(id||""))?await read(db.from("director_runs").select("*").eq("id",id).eq("user_id",uid).maybeSingle()):null;
  const view=(r:any)=>({ok:true,run_id:r.id,status:r.status,max:r.max_credits,charged:r.charged,expires_at:r.expires_at,job_count:r.manifest.jobs.length,video_id:r.manifest.jobs.at(-1).id,recipe:r.manifest.recipe,join_state:r.join_state});
  const finish=async(r:any,abort=false)=>{const f=await read(db.rpc("director_finish",{p_user:uid,p_run:r.id,p_abort:abort}));return out({ok:true,run_id:r.id,video_id:r.manifest.jobs.at(-1).id,recipe:r.manifest.recipe,...f});};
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
    // Prices are free to look up. Approving and filming need the switch (DIRECTOR_RUN_TEST).
    if(a.action==="director_capability")return credOn&&CS?out({ok:true,open:enabled===true}):fail("Credits are not open on this test site yet.",503);
    if(a.action==="director_active"){
      const r=await read(db.from("director_runs").select("*").eq("user_id",uid).eq("status","paid").limit(1).maybeSingle());
      if(r)return out({...view(r),open:enabled===true});
      const w=await read(db.from("director_runs").select("*").eq("user_id",uid).eq("join_state","wait").limit(1).maybeSingle());
      return out(w?{...view(w),status:"join"}:{ok:true,status:"none"});
    }
    if(a.action==="director_quote"||a.action==="director_export"){
      if(a.action==="director_quote"&&(!credOn||!CS))return fail("Credits are not open on this test site yet.",503);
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
      // Lip combos made with the recipe: eight pictures, her approval, then four clips. Always silent.
      const combo=a.recipe==="combo"&&p.type==="lip";
      if(combo)for(const k of Object.keys(refs))if(k.startsWith("shot"))delete refs[k];
      if(a.action==="director_export"){
        const manifest={...p,identity,face,refs};
        const files:Record<string,any>={};
        for(const ref of [identity,...(face?[face]:[]),...Object.values(refs)]){const url=await signed(ref.bucket,ref.path);if(!url)return fail("A reference could not be opened.");files[ref.path]={label:ref.role,url};}
        const label=(path:string)=>files[path]?.label||PICS.find(x=>x.key===path)?.label||path;
        if(combo){
          const pictures=PICS.map(x=>{const q=comboStill(manifest,{step:x.key},key=>key,null,editable)!;return {label:x.label,picture:safeAdd(q.prompt,false,19000),references:q.list.map(r=>label(r.path)+" ("+r.role+")")};});
          const clips=CLIPS.map(x=>({label:x.label,seconds:x.seconds,start:label(x.from),end:label(x.to),video:safeAdd(x.prompt,true,4900)}));
          return out({ok:true,title:p.title,pictures,clips,refs:Object.values(files),notes:"Make the eight pictures in the listed production order. Use each named opening and ending frame. Film silently. The finished look is the opening and closing highlight."});
        }
        const pictures=p.shots.map((shot,i)=>{const labels=[identity,...stillRefs(manifest,i),...shadeRefs(manifest,i)].map((r,j)=>"Picture "+(j+1)+": "+r.role);return {label:"Shot "+(i+1),picture:safeAdd(stillPrompt(manifest,i,labels),false,19000),references:[identity,...stillRefs(manifest,i),...shadeRefs(manifest,i)].map(r=>label(r.path))};});
        return out({ok:true,title:p.title,pictures,clips:p.shots.map((shot,i)=>({label:"Shot "+(i+1),seconds:shot.seconds,start:"Shot "+(i+1),video:safeAdd("Vertical 9:16. "+p.vision+". "+continuity(p.type)+" "+shot.camera+". "+shot.action+". End: "+shot.ending+". "+(p.sound==="natural"?"Natural synchronized sounds, no speech or music.":"Silent."),true,4900)})),refs:Object.values(files)});
      }
      const parts:any=combo?comboParts(CS.picture_markup,CS.video_markup,()=>crypto.randomUUID()):makeParts(p.shots,refs,CS.picture_markup,CS.video_markup,()=>crypto.randomUUID());
      if(!parts)return fail("Studio prices are unavailable.",503);
      const manifest={...p,...(combo?{recipe:"combo",sound:"silent"}:{}),identity,face,refs,jobs:parts.jobs};
      const row=await read(db.rpc("director_save_quote",{p_user:uid,p_character:p.character_id,p_manifest:manifest,p_max:parts.max}));
      if(!row)return fail("That's a lot of price checks for one day. Try again tomorrow.",429);
      return out({...view(row),picture_count:parts.jobs.filter((j:Part)=>j.mode==="scene").length,...(combo?{recipe:"combo",clip_count:CLIPS.length}:{picture_cap:parts.picture,video_cap:parts.video}),open:enabled===true});
    }
    const r=await runOf(a.run_id);if(!r)return fail("This Director plan wasn't found.",404);
    if(a.action==="director_export_run"){
      if(!isCombo(r.manifest))return fail("This export is for the Signature Lip Combo.");
      const rows=await read(db.from("make_jobs").select("id,result_path").eq("user_id",uid).eq("director_run_id",r.id).eq("status","done"));
      const refs=[];for(const x of PICS){const j=r.manifest.jobs.find((j:Part)=>j.mode==="scene"&&j.step===x.key),path=rows.find((row:any)=>row.id===j?.id)?.result_path,url=path?await signed("scene-pictures",path):null;if(!url)return fail("Finish the eight pictures first.");refs.push({label:x.label,url});}
      const label=(key:string)=>PICS.find(x=>x.key===key)!.label;
      return out({ok:true,title:r.manifest.title,refs,clips:CLIPS.map(x=>({label:x.label,seconds:x.seconds,start:label(x.from),end:label(x.to),video:safeAdd(x.prompt,true,4900)})),notes:"These are the eight saved frames. Generate four silent clips from their paired start/end frames. Return the clips to Molew for the Signature edit."});
    }
    if(a.action==="director_status")return out({...view(r),...(r.status==="done"&&r.join_state==="wait"?{status:"join"}:{})});
    if(a.action==="director_cancel")return out(await read(db.rpc("director_cancel",{p_user:uid,p_run:r.id})));
    if(a.action==="director_approve"){
      if(!enabled||!credOn)return fail("Director filming is not open yet.",503);
      if(!Number.isInteger(a.max)||a.max!==r.max_credits)return fail("The price changed. Review a new quote.");
      const result=await read(db.rpc("director_approve",{p_user:uid,p_run:r.id,p_max:a.max}));
      return out({...result,run_id:r.id});
    }
    if(a.action==="director_decide"){
      if(!UUID.test(String(a.job_id||""))||typeof a.use!=="boolean")return fail("Choose what to do with this picture.");
      const d=await read(db.rpc("director_decide",{p_user:uid,p_run:r.id,p_job:a.job_id,p_use:a.use}));
      return out({...d,run_id:r.id});
    }
    // Her answers in the lip combo recipe: this look, these pictures, or one free fix.
    if(a.action==="director_answer"){
      if(!isCombo(r.manifest)||typeof a.use!=="boolean"||!["look","pictures"].includes(a.gate))return fail("Choose whether to go on or stop.");
      const d=await read(db.rpc("director_answer",{p_user:uid,p_run:r.id,p_gate:a.gate,p_use:a.use}));
      return d.error?fail(d.error):out({...d,run_id:r.id});
    }
    if(a.action==="director_fix"){
      const fix=clip(a.fix,260);
      if(!isCombo(r.manifest)||!UUID.test(String(a.job_id||""))||fix.length<4)return fail("Say what to fix in a few words.");
      if(!enabled||!credOn)return fail("Filming is on hold right now, so nothing new can be made.",503);
      const ok=await read(db.rpc("director_fix",{p_user:uid,p_run:r.id,p_job:a.job_id,p_new:crypto.randomUUID(),p_fix:fix}));
      return ok===true?out({ok:true,run_id:r.id}):fail("This picture can't be fixed again. Each video has two free fixes, one for each picture.");
    }
    if(a.action==="director_clips"){
      if(!isCombo(r.manifest)||r.status!=="done")return fail("The clips aren't ready yet.");
      const js=r.manifest.jobs.filter((j:Part)=>j.mode==="ready"),done=await read(db.from("make_jobs").select("id,status,result_path").eq("user_id",uid).eq("director_run_id",r.id).eq("status","done").in("id",js.map((j:Part)=>j.id))),clips:Record<string,string>={};
      for(const j of js){const at=done.find((x:any)=>x.id===j.id)?.result_path,u=at?await signed("my-videos",at):null;if(!u)return fail("One of your clips couldn't be opened. Try again.",503);clips[j.step]=u;}
      return out({ok:true,run_id:r.id,title:r.manifest.title,character_id:r.character_id,clips});
    }
    if(a.action==="director_joined"){
      if(!isCombo(r.manifest)||r.status!=="done")return fail("This video isn't ready yet.");
      const ref="combo-"+r.id,base=uid+"/reels/"+ref+".";
      const saved=await read(db.from("video_plans").select("video_path").eq("user_id",uid).eq("ref",ref).eq("filmed",true).maybeSingle());
      if(!saved||![base+"mp4",base+"webm"].includes(saved.video_path)||!await signed("my-videos",saved.video_path))return fail("Your joined video has not been saved yet. Try joining again.",409);
      await read(db.from("director_runs").update({join_state:"done",updated_at:new Date().toISOString()}).eq("id",r.id).eq("user_id",uid));
      return out({ok:true,run_id:r.id});
    }
    if(a.action!=="director_next")return fail("Unknown Director request.");
    if(r.status!=="paid")return out(view(r));
    const p=r.manifest;
    const rows=await read(db.from("make_jobs").select("id,status,result_path").eq("user_id",uid).eq("director_run_id",r.id).in("id",p.jobs.map((j:Part)=>j.id)));
    const found=(id:string)=>rows.find((j:any)=>j.id===id);
    const next:Part|undefined=p.jobs.find((j:Part)=>found(j.id)?.status!=="done");
    if(!next)return await finish(r);
    const existing=found(next.id),combo=isCombo(p);
    if(existing?.status==="failed"){
      if(combo&&!next.again&&(!enabled||!credOn))return out({ok:true,status:"off",run_id:r.id});
      if(combo&&!next.again&&await read(db.rpc("director_retry",{p_user:uid,p_run:r.id,p_job:next.id,p_new:crypto.randomUUID()}))===true)return out({ok:true,status:"retry",run_id:r.id});
      return await finish(r,combo);
    }
    if(existing)return out({ok:true,status:"working",run_id:r.id,job_id:next.id,mode:next.mode,index:next.index,...(combo?part(p,next):{})});
    // She sees her lip look first, then every picture, before anything is filmed.
    if(combo&&next.gate&&!r.approvals?.[next.gate]){
      const pictures=[];
      for(const j of p.jobs as Part[]){
        const at=j.mode==="scene"&&found(j.id)?.result_path;if(!at)continue;
        const x=PICS.find(q=>q.key===j.step)!,url=await signed("scene-pictures",at);
        pictures.push({job_id:j.id,label:x.label,order:x.order,url,fixed:!!j.old});
      }
      pictures.sort((x,y)=>x.order-y.order);
      return out({ok:true,status:"approve",gate:next.gate,run_id:r.id,pictures,fixes_left:Math.max(0,2-p.jobs.filter((j:Part)=>j.old).length),open:enabled===true&&credOn});
    }
    // The off switch stops every new paid part. What is already made is kept, and unfinished credits come back (director_sweep).
    if(!enabled||!credOn)return out({ok:true,status:"off",run_id:r.id});
    // Every new picture is checked once before anything is built on it. A clear mistake gets one free remake (two per video);
    // after that she decides. The check runs on the studio's Claude key and never blocks the video if it can't answer.
    for(const j of p.jobs as Part[]){
      if(combo||j.mode!=="scene"||found(j.id)?.status!=="done")continue; // in the recipe she checks the pictures herself
      let c:Check|null=r.checks?.[j.id]||null;
      if(!c||c.pending){
        c=await read(db.rpc("director_check_claim",{p_user:uid,p_run:r.id,p_job:j.id}));
        if(!c)return out({ok:true,status:"retry",run_id:r.id});
        if(c.pending&&!c.claimed)return out({ok:true,status:"retry",run_id:r.id});
      }
      if(c.claimed&&c.token){
        const path=found(j.id)?.result_path,pic=path?await signed("scene-pictures",path):null,id=p.face||p.identity,who=await signed(id.bucket,id.path);
        let got:any=null;
        if(look&&pic&&who){
          const goods:{name:string,url:string}[]=[];let lost=false; // a product photo that can't be opened means the product can't be confirmed
          for(const x of stillRefs(p,j.index!))if(productRole(x.role)){const u=await signed(x.bucket,x.path);if(u)goods.push({name:x.role,url:u});else lost=true;}
          for(const x of shadeRefs(p,j.index!).slice(-1)){const u=await signed(x.bucket,x.path);if(u)goods.push({name:x.role.replace("the real ",""),url:u});else lost=true;}
          if(!lost)got=await look({who,pic,goods,type:p.type,index:p.type==="lip"&&p.shots.length===5?j.index:undefined,start:p.shots[j.index!].action,camera:p.shots[j.index!].camera,lips:lipOnly(p,j.index!),tool:["","lip liner pencil","lipstick","gloss tube",""][lipOnly(p,j.index!)?j.index!:0]}).catch(()=>null);
        }
        const result:Check=got?.ok&&got.sure===true?{match:got.match,sure:got.sure,note:got.note,fix:got.fix}:{match:false,sure:true,manual:true,note:got?.ok&&got.note?"Dramatina isn't sure about this one. "+got.note:"The automatic check could not confirm this picture. Please check it yourself."};
        c=await read(db.rpc("director_check_complete",{p_user:uid,p_run:r.id,p_job:j.id,p_token:c.token,p_result:result}));
        if(!c)return out({ok:true,status:"retry",run_id:r.id});
      }
      if(c.pending)return out({ok:true,status:"retry",run_id:r.id});
      if(c.match===false&&c.sure===true&&c.accepted!==true){
        const again=!c.manual&&await read(db.rpc("director_remake",{p_user:uid,p_run:r.id,p_job:j.id,p_new:crypto.randomUUID(),p_fix:c.fix||c.note||""}));
        if(again===true)return out({ok:true,status:"retry",remade:true,index:j.index,note:c.note||"",run_id:r.id});
        // Another open page may have just started the remake. Then there is nothing for her to decide.
        const now=await runOf(r.id);if(!now||now.status!=="paid"||!now.manifest.jobs.some((x:Part)=>x.id===j.id)||now.checks?.[j.id]?.accepted===true)return out({ok:true,status:"retry",run_id:r.id});
        const url=await signed("scene-pictures",found(j.id).result_path);
        return out({ok:true,status:"review",run_id:r.id,job_id:j.id,index:j.index,note:c.note||"",url});
      }
    }
    const frame=(i:number):Ref|null=>p.refs["shot"+i]||(()=>{const j=p.jobs.find((x:Part)=>x.mode==="scene"&&x.index===i);const path=j&&found(j.id)?.result_path;return path?{role:"shot "+(i+1),path,bucket:"scene-pictures"}:null;})();
    const made=(key:string):string|null=>{const j=p.jobs.find((x:Part)=>x.step===key&&x.mode==="scene");return (j&&found(j.id)?.status==="done"&&found(j.id)?.result_path)||null;};
    let list:Ref[]=[],recipe="",step:any=p.clip;
    if(combo&&next.mode==="scene"){
      const last=next.old?await read(db.from("make_jobs").select("result_path").eq("id",next.old).eq("user_id",uid).eq("director_run_id",r.id).maybeSingle()):null;
      const s=comboStill(p,next,made,last?.result_path||null,editable);if(!s)return await finish(r,true);
      list=s.list;recipe=s.prompt;
    }else if(combo){
      const c=comboClip(next,made);if(!c)return await finish(r,true);
      step={...c,start:{role:"start",bucket:"scene-pictures",path:c.start},end:{role:"end",bucket:"scene-pictures",path:c.end}};list=[step.start,step.end];
    }else if(next.mode==="scene"){
      list.push(...(p.face?[p.face]:[]),...(lipOnly(p,next.index!)&&p.face?[]:[p.identity]),...stillRefs(p,next.index!).map(x=>lipOnly(p,next.index!)&&x.role===lipTool[next.index!]?{...x,role:"the real "+({liner:"lip liner",color:"lipstick",gloss:"gloss"} as Record<string,string>)[x.role]+", the only product she holds"}:x),...shadeRefs(p,next.index!));
      if(next.index!>0){const prior=frame(next.index!-1);if(!prior)return await finish(r,true);list.push({...prior,role:"previous shot (continuity only)"});}
    }else if(step){list.push(step.start,step.end); // one step on its own: from its start picture to its finished picture
    }else{
      list.push(p.face||p.identity);
      for(let i=0;i<p.shots.length;i++){const f=frame(i);if(!f)return await finish(r,true);list.push({...f,role:"reference shot "+(i+1)});}
      list.push(...Object.values(p.refs).filter((x:any)=>productRole(x.role)) as Ref[]);
    }
    let edit=false;
    if(!combo&&next.mode==="scene"&&next.old&&editable(next.fix||"")){
      const last=await read(db.from("make_jobs").select("result_path").eq("id",next.old).eq("user_id",uid).eq("director_run_id",r.id).maybeSingle());
      if(last?.result_path){edit=true;const i=next.index!,own=list.filter(x=>x.role.includes("the only product she holds")||(!lipOnly(p,i)&&(productRole(x.role)||x.role==="face")));list.splice(0,list.length,{role:"the last try, the picture to edit",path:last.result_path,bucket:"scene-pictures"},...own);}
    }
    if(list.length>9)return await finish(r,true);
    const urls:string[]=[];
    for(const ref of list){const u=await signed(ref.bucket,ref.path);if(!u)return await finish(r,true);urls.push(u);}
    const labels=list.map((ref,i)=>"Picture "+(i+1)+": "+ref.role);
    const isVideo=next.mode==="ready",prompt=safeAdd(isVideo?(step?clip(step.prompt,1500):moviePrompt(p,labels)):recipe?recipe:edit?editPrompt(p,next.index!,labels,clip(next.fix,260)):stillPrompt(p,next.index!,labels,clip(next.fix,260)),isVideo,isVideo?4900:19000);
    const visualPrompt=edit?prompt:realismPrompt(prompt,isVideo,isVideo?4900:19000);
      const input=isVideo&&step?{prompt:visualPrompt,first_frame_url:urls[0],last_frame_url:urls[1],aspect_ratio:"9:16",resolution:"720p",duration:Math.max(4,Math.min(8,Math.round(Number(step.seconds))||5)),generate_audio:false}:isVideo?{prompt:visualPrompt,reference_image_urls:urls,aspect_ratio:"9:16",resolution:"720p",duration:15,generate_audio:p.sound==="natural"}:{prompt:visualPrompt,input_urls:urls,aspect_ratio:"9:16",resolution:"1K",quality:"high",output_format:"png"};
    const cover=isVideo?(step?(combo?step.end:step.start).path:frame(0)?.path):null;
    const name=combo?p.title+" · "+(isVideo?CLIPS.find(x=>x.key===next.step)!.label+" clip":PICS.find(x=>x.key===next.step)!.label):isVideo?p.title:p.title+" · Shot "+(next.index!+1);
    const took=await read(db.rpc("director_claim",{p_user:uid,p_run:r.id,p_job:next.id,p_scene:prompt.slice(0,3900),p_title:name,p_source:cover}));
    if(took!==true)return out({ok:true,status:"retry",run_id:r.id});
    // Exactly one provider call after the atomic claim. Never retry uncertain starts.
    const result=await kie(host,"/jobs/createTask",{model:isVideo?"bytedance/seedance-2-mini":"gpt-image-2-6/sunburst-image-to-image",input});
    if(result.code===200&&result.data?.taskId)await read(db.from("make_jobs").update({task_id:String(result.data.taskId),updated_at:new Date().toISOString()}).eq("id",next.id));
    else if(result.sure&&result.code!==200){await read(db.from("make_jobs").update({status:"failed",error:"Director could not start this part.",updated_at:new Date().toISOString()}).eq("id",next.id).is("task_id",null));return await finish(r);}
    return out({ok:true,status:"working",run_id:r.id,job_id:next.id,mode:next.mode,index:next.index,...(combo?part(p,next):{})});
  }catch{return fail("Couldn't reach the Director's records. Resume the same run rather than starting again.",503);}
}
