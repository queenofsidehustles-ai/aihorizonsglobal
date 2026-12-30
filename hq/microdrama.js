// Test-only Microdrama interface; the regular Story Room remains separate.
const MD = {draft:null,quote:null,busy:false};
const mdEnabled=()=>!IS_LIVE;
const mdStory=x=>mdEnabled()&&!!x?.choices?.microdrama;
const mdMeta=x=>x?.choices?.microdrama;
const mdDraftKey=()=> "molew_micro_draft_"+String(me?.id||"");
const mdNew=(idea="")=>({id:crypto.randomUUID(),idea,seconds:45,ending:"",place:"",culture:"",accent:"",feedback:"",castIds:[]});
function mdKeep(){try{localStorage.setItem(mdDraftKey(),JSON.stringify(MD.draft));}catch(e){}}
function mdRead(){try{return JSON.parse(localStorage.getItem(mdDraftKey())||"null");}catch(e){return null;}}
function mdResumeChoices(x){const m=mdMeta(x);MD.draft={...mdNew(m.settings?.idea||""),...m.settings,id:crypto.randomUUID(),castIds:[...m.castIds]};mdKeep();sr.cur=null;srGo("md-form");}
function mdStart(idea){if(MD.busy)return;MD.draft=typeof idea==="string"?mdNew(idea):(mdRead()||mdNew());mdKeep();sr.cur=null;srGo("md-form");}
async function mdCall(body){
  const {data}=await sb.auth.getSession(),tok=data?.session?.access_token;
  if(!tok)return {error:"Please sign in again."};
  try{const res=await fetch(SB_URL+"/functions/v1/microdrama-writer",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+tok,apikey:SB_KEY},body:JSON.stringify(body)});return await res.json();}
  catch(e){return {error:"Connection lost. Open this draft again before trying anything new."};}
}
function mdHeader(title,help,stage){
  const band=el("div","sr-band");band.append(el("div","k","Microdrama"),el("h1",null,title),el("div","sub",help));
  const steps=el("div","sr-steps");["Choose story","Review story","Make clips","Finish video"].forEach((t,i)=>{const item=el("span",i===stage?"on":"",t);if(i===stage)item.setAttribute("aria-current","step");steps.append(item)});band.append(steps);return band;
}
function mdNav(box){const row=el("div","sr-row");row.style.margin="12px 0";row.append(srBtn("← All my stories","line sm",()=>{sr.cur=null;srGo("list")}));box.append(row);}
function mdCard(box,title,help){const c=el("div","sr-card");c.append(el("div","sr-q",title));if(help)c.append(el("p","sr-hint",help));box.append(c);return c;}
function mdText(c,label,placeholder,key,long=false){
  const l=el("label","sr-q",label), t=el(long?"textarea":"input");t.style.cssText="display:block;width:100%;margin:8px 0 12px;font-size:16px";t.placeholder=placeholder;t.value=MD.draft[key]||"";t.maxLength=long?600:180;if(long)t.rows=3;
  l.append(t);t.oninput=()=>{MD.draft[key]=t.value;mdKeep()};c.append(l);return t;
}
function mdChoice(c,key,choices){const r=el("div","sr-row");for(const [v,t] of choices){const b=srBtn(t,MD.draft[key]===v?"sm":"line sm",()=>{MD.draft[key]=v;mdKeep();srDraw()});b.setAttribute("aria-pressed",String(MD.draft[key]===v));r.append(b);}c.append(r);}
const MD_STARTERS=["A daughter discovers why her mother was left out of the family celebration.","A trusted business partner is confronted with a surprising betrayal.","An old friend arrives to return something that changes a marriage.","A family gathering turns tense when an unexpected decision is announced.","Someone who has been underestimated finally reveals the truth."];
function mdForm(box){
  if(!MD.draft)MD.draft=mdRead()||mdNew();
  box.append(mdHeader("Create a microdrama","A short, cinematic story with your own characters.",0));mdNav(box);
  const ready=(sr.chars||[]).filter(c=>c.status==="kept"&&!isKidToon(c.lock));
  MD.draft.castIds=MD.draft.castIds.filter(id=>ready.some(c=>c.id===id));mdKeep();
  const idea=mdCard(box,"What story would you like to tell?","Type an idea, choose a starting point, or leave it blank and let Molew surprise you.");
  mdText(idea,"My idea (optional)","A family secret that changes everything…","idea",true);
  const more=el("details");more.append(el("summary",null,"Give me story ideas"));
  MD_STARTERS.forEach(v=>{const b=srBtn(v,"line sm",()=>{MD.draft.idea=v;mdKeep();srDraw()});b.style.cssText="display:block;margin-top:8px;text-align:left";more.append(b)});idea.append(more);
  const fmt=mdCard(box,"What type of story?","One complete story resolves the conflict in this video. A cliffhanger episode ends with a question or surprise that makes people want the next episode.");mdChoice(fmt,"ending",[["standalone","One complete story"],["episode","Cliffhanger episode"]]);if(!MD.draft.ending)fmt.append(el("p","sr-hint","Choose one to continue."));
  const len=mdCard(box,"How long?","45 seconds works well for your first story.");mdChoice(len,"seconds",[[35,"35 seconds"],[45,"45 seconds"],[60,"60 seconds"]]);
  const cast=mdCard(box,"Choose your cast","Choose 2 to 4 of your saved adult characters.");
  const choices=el("div","sr-opts");
  cast.append(el("p","sr-hint",MD.draft.castIds.length+" selected · "+(MD.draft.castIds.length<2?"Choose at least 2 to continue.":MD.draft.castIds.length===4?"4 is the maximum.":"You can continue.")));
  for(const c of ready){const on=MD.draft.castIds.includes(c.id),b=srBtn((on?"✓ ":"")+c.name,on?"sm":"line sm",()=>{if(on)MD.draft.castIds=MD.draft.castIds.filter(id=>id!==c.id);else if(MD.draft.castIds.length<4)MD.draft.castIds.push(c.id);mdKeep();srDraw()});b.setAttribute("aria-pressed",String(on));choices.append(b);}
  cast.append(choices);if(ready.length<2){const a=el("a","sr-btn line sm","Go to My cast");a.href="#cast";cast.append(el("p","sr-hint","Save at least two adult characters first. Your idea stays here."),a);}
  const opt=el("details","sr-card");opt.append(el("summary","sr-q","Location and voices (optional)"));mdText(opt,"Where?","A familiar kitchen, cafe or office","place");mdText(opt,"Culture / audience","Ghanaian family, American workplace…","culture");mdText(opt,"Voice accent (only if not saved)","Ghanaian, American, British…","accent");mdText(opt,"What worked in your previous videos?","Optional: views, watch time, comments, shares or lessons learned","feedback",true);box.append(opt);
  const preview=el("details","sr-card");preview.append(el("summary","sr-q","See a free example of the story plan"),el("p","sr-hint","Illustrative example only — no story or media is created or saved."),el("p",null,"The Spare Key · 45 seconds · Maya and Jonah"));
    [ ["Clip 1 · 15 seconds","Maya catches Jonah hiding a key. Close shot of the key in his hand, then her reaction.","Maya: Why are you hiding that?"],
    ["Clip 2 · 15 seconds","Jonah claims it was safe, but Maya recognizes a missing keyring. Tight shot on her eyes.","Jonah: I was going to explain."],
    ["Clip 3 · 15 seconds","The front door unlocks. Neither moves. Cut before the visitor is revealed.","Maya: Who else has a key?"] ].forEach(v=>{const q=el("div","sr-card");q.append(el("div","sr-q",v[0]),el("p",null,v[1]),el("p","sr-pink",v[2]));preview.append(q)});box.insertBefore(preview,idea);
  const go=mdCard(box,"Ready to write?","First review the writing cost. No pictures or videos are made yet.");if(MD.draft.castIds.length<2)go.append(el("p","sr-hint","Choose at least two characters above to continue."));const msg=el("p","sr-hint");msg.setAttribute("role","status");msg.setAttribute("aria-live","polite");msg.style.cssText="font-size:16px;font-weight:600;min-height:1.5em";
  const inform=t=>{msg.textContent=t;toast(t);};
  const canWrite=MD.draft.castIds.length>=2&&!!MD.draft.ending;
  if(!MD.draft.ending)go.append(el("p","sr-hint","Choose your story type above."));
  const b=srBtn("Review writing cost",null,async()=>{
    if(MD.busy)return;MD.busy=true;b.disabled=true;
    const d=structuredClone(MD.draft);try{
      const old=await mdCall({action:"status",id:d.id});if(old.error){inform(old.error);return;}if(old.project){await mdOpen(old.project);return;}
      if(!walPays()){msg.textContent="Select Studio credits in My keys before writing.";return;}
      const q=await mdCall({action:"quote",...d});if(!q.ok||!q.available){inform(q.error||"Writing credits aren't available on this test site yet.");return;}
      wal.balance=q.balance;
      if(q.balance<q.maximum){msg.textContent="You need "+q.maximum+" credits available to write. Nothing started.";return;}
      const yes=await payHold({ask:true,title:"Review writing cost",who:"Your microdrama",what:"Write the story and timed directing plan only",price:"up to "+q.maximum+" credits",reserve:q.maximum,yes:"Yes, write my story",note:"No pictures or clips are included. Unused writing credits are returned when the plan is saved."});if(!yes)return;
      if(sr.view!=="md-form"||MD.draft?.id!==d.id||JSON.stringify(MD.draft)!==JSON.stringify(d)||!walPays()){toast("Your choices changed. Review the cost again. Nothing started.");return;}
      msg.textContent="Writing your story… This can take up to two minutes. Please keep this page open.";b.textContent="Writing your story…";toast("Writing your story…");
      const r=await mdCall({action:"write",...d,approved:true,maximum:q.maximum,pay:"credits"});
      if(r.project){if(r.project.status==="written"){try{localStorage.removeItem(mdDraftKey())}catch(e){}MD.draft=null;}await srLoad();await mdOpen(r.project);if(r.note)toast(r.note);}else{inform(r.error||"The writer didn't finish. Check your saved draft before trying again.");}
    }catch(e){inform("Could not confirm the result. Check your saved draft before trying again.");}finally{MD.busy=false;if(b.isConnected){b.disabled=false;b.textContent="Review writing cost";}}
  });b.disabled=!canWrite;go.append(b,msg);
  const chat=mdCard(box,"Write in ChatGPT instead","No Molew writing credits. Copy the story request, open ChatGPT, then download the story file it gives you. Bring that file back here.");
  const chatStatus=el("p","sr-hint");chatStatus.setAttribute("role","status");const file=el("input");file.type="file";file.accept=".json,application/json";file.hidden=true;
  const copy=srBtn("Copy story request", "line", async()=>{if(MD.busy)return;MD.busy=true;try{const r=await mdCall({action:"chat_prompt",...structuredClone(MD.draft)});if(!r.ok){chatStatus.textContent=r.error||"Couldn't prepare your request.";toast(chatStatus.textContent);return;}try{await navigator.clipboard.writeText(r.prompt);chatStatus.textContent="Copied. Open ChatGPT and paste the request.";}catch(e){const fallback=el("textarea");fallback.value=r.prompt;fallback.readOnly=true;fallback.rows=4;fallback.style.width="100%";chat.append(fallback);fallback.focus();fallback.select();chatStatus.textContent="Copy the selected request, open ChatGPT, and paste it there.";}}finally{MD.busy=false;}});
  copy.disabled=!canWrite;const open=el("a","sr-btn line","Open ChatGPT");open.href="https://chatgpt.com/";open.target="_blank";open.rel="noopener noreferrer";
  const add=srBtn("Bring back my story file","line",()=>file.click());add.disabled=!canWrite;
  file.onchange=async()=>{const f=file.files?.[0];if(!f||MD.busy)return;if(f.size>150000){chatStatus.textContent="Choose the small story file (.json) from ChatGPT.";return;}MD.busy=true;try{const plan=JSON.parse(await f.text());let d=structuredClone(MD.draft);
    const status=await mdCall({action:"status",id:d.id});if(status.error){chatStatus.textContent=status.error;toast(chatStatus.textContent);return;}
    if(status.project){const state=mdMeta(status.project)?.state;if(state==="failed"){d={...d,id:crypto.randomUUID()};MD.draft=d;mdKeep();}else{await mdOpen(status.project);return;}}
    const r=await mdCall({action:"import",...d,plan});if(!r.project){chatStatus.textContent=r.error||"Couldn't read the story file.";toast(chatStatus.textContent);return;}try{localStorage.removeItem(mdDraftKey())}catch(e){}MD.draft=null;await srLoad();await mdOpen(r.project);toast("Story saved. No Molew writing credits used.");}catch(e){chatStatus.textContent="Choose the story file ChatGPT created, not a screenshot or document.";toast(chatStatus.textContent);}finally{MD.busy=false;file.value="";}};
  chat.append(copy,open,add,file,chatStatus);
}
async function mdOpen(x){sr.cur=x;sr.ep=1;sr.scenes=[];MD.quote=null;if(mdMeta(x)?.approved)await srLoadScenes();srGo("md-project");}
function mdProperties(p, box){const c=mdCard(box,"Your story",p.premise);c.append(el("p",null,p.story));const d=el("details");d.append(el("summary",null,"Directing notes"),el("p",null,"Location: "+p.location),el("p",null,p.continuity),el("p",null,p.editing));c.append(d);}
function mdClipboard(text,b){copyText(text,b);}
function mdClipText(c){return c.shots.map(s=>s.start+"–"+s.end+"s · "+s.visual+(s.speaker?" — "+s.speaker+': "'+s.line+'"':" — Silent") ).join("\n");}
function mdShowShots(card,c){const d=el("details");d.append(el("summary","sr-q","View dialogue and shots"));for(const s of c.shots){const q=el("div","sr-card");q.append(el("div","sr-hint",s.start+"–"+s.end+" seconds · "+s.camera),el("p",null,s.visual));if(s.speaker)q.append(el("p","sr-pink",s.speaker+': “'+s.line+'”'));q.append(el("p","sr-hint",s.performance+" · "+s.reaction+" · Sound: "+s.sound));d.append(q);}card.append(d);}
async function mdProductionQuote(x,slot){
  if(!walPays()){slot.textContent="Choose Studio credits in My keys before creating media. You can still copy your prompts.";return null;}
  try{const r=await ssCall({action:"micro_quote",series_id:x.id});if(!r.ok){slot.textContent=r.error||"The production quote isn't available yet.";return null;}MD.quote={id:x.id,...r};
    const estimate=r.clips.reduce((a,c)=>a+c.picture+c.film,0), max=r.clips.reduce((a,c)=>a+c.picture_max+c.film_max,0);
    slot.textContent="Estimated full production: "+walFmt(estimate)+" credits for all pictures and clips. Maximum held across all new jobs: "+walFmt(max)+" credits; unused credits come back. You approve each missing item separately. Already made or imported items do not need to be purchased again.";return r;
  }catch(e){slot.textContent="Couldn't get a production quote. Nothing started.";return null;}
}
function mdProject(box){
  const x=sr.cur,m=mdMeta(x);if(!x||!m){srGo("list");return}const complete=!!epVid(x,1), allClips=m.approved&&!sr.scenesErr&&sr.scenes.length>0&&sr.scenes.length===m.plan?.clips.length&&sr.scenes.every(s=>s.clip_path);
  box.append(mdHeader(x.title||"Microdrama",m.settings?.seconds+" seconds · "+(m.settings?.ending==="standalone"?"Complete story":"Episode"),complete||allClips?3:m.approved?2:1));mdNav(box);
  if(complete){const slot=el("div");box.append(slot);void epCard(x,1,"").then(c=>{if(c&&slot.isConnected)slot.append(c);else if(slot.isConnected)slot.append(el("p","sr-hint","Your finished video is saved. Refresh to get a new playback link."));}).catch(()=>{if(slot.isConnected)slot.append(el("p","sr-hint","Your finished video is saved. Refresh to get a new playback link."));});}
  if(m.state!=="ready"||!m.plan){const c=mdCard(box,"Your draft is kept",m.message||"The writer may still be working. We won't send a second request automatically.");c.append(srBtn("Check my draft","sm",async()=>{const r=await mdCall({action:"status",id:x.id});if(r.project)await mdOpen(r.project);else toast(r.error||"No change yet.");}),srBtn(m.state==="failed"?"Use the same choices":"Start a different story","line sm",()=>m.state==="failed"?mdResumeChoices(x):mdStart(m.settings?.idea||"")));return;}
  const p=m.plan;mdProperties(p,box);
  if(p.ideas?.length){const d=el("details","sr-card");d.append(el("summary","sr-q","Other ideas from Molew"));p.ideas.forEach(i=>d.append(srBtn(i.title+" — "+i.premise,"line sm",()=>mdStart(i.premise))));box.append(d);}
  const q=mdCard(box,"Review production cost","Nothing starts when you approve the story. Pictures and clips are separate.");const total=el("p","sr-hint","Checking the current estimate…");q.append(total);void mdProductionQuote(x,total);
  if(!m.approved){q.append(srBtn("Approve story & prepare clip cards",null,async()=>{if(MD.busy)return;MD.busy=true;try{const r=await mdCall({action:"approve",id:x.id});if(r.project){await srLoad();await mdOpen(r.project);}else toast(r.error||"Couldn't save the cards.");}finally{MD.busy=false;}}),srBtn("Write a different version","line sm",()=>{const why=window.prompt("What would you like to change in the next version?");if(why===null)return;MD.draft={...mdNew((m.settings.idea||p.premise)+"\nChange: "+why),seconds:m.settings.seconds,ending:m.settings.ending,place:m.settings.place,culture:m.settings.culture,accent:m.settings.accent,castIds:[...m.castIds]};mdKeep();sr.cur=null;srGo("md-form");}));}
  else if(sr.scenesErr){q.append(srBtn("Try loading my clips again","sm",async()=>{await srLoadScenes();srDraw()}));}
  if(m.approved){const pics=sr.scenes.filter(s=>s.picture_path).length,clips=sr.scenes.filter(s=>s.clip_path).length,count=p.clips.length;
    q.append(el("p","sr-hint",pics+" of "+count+" pictures ready · "+clips+" of "+count+" video clips ready"));
    if(!allClips)q.append(el("p","sr-hint","Start with one picture to check the faces and location. No clip starts automatically."));
  }
  p.clips.forEach((c,i)=>{
    const card=mdCard(box,"Clip "+(i+1)+" · "+c.seconds+" seconds",c.cast.join(", "));card.append(el("p",null,c.opening),el("p","sr-hint","Last frame: "+c.final));mdShowShots(card,c);
    if(!m.approved||sr.scenesErr)return;const s=sr.scenes.find(s=>s.n===i+1);if(!s)return;
    const pu=s.picture_path&&sr.urls[s.picture_path]?.url,cu=s.clip_path&&sr.urls[s.clip_path]?.url;
    if(pu){const im=el("img");im.src=pu;im.alt="Opening picture for clip "+(i+1);im.style.cssText="width:180px;max-width:100%;border-radius:12px";card.append(im);}
    if(cu){const v=el("video");v.src=cu;v.controls=true;v.playsInline=true;v.style.cssText="width:220px;max-width:100%;border-radius:12px";card.append(v);const n=ccNote(s);if(n)card.append(n);card.append(el("p","sr-hint","Listen to the voices before keeping this clip. The visual check cannot confirm the sound."));}
    const status=el("p","sr-hint"),r=el("div","sr-row"),jobPic=srJob("picture",s.n),jobFilm=srJob("film",s.n);
    const photo=srBtn(pu?"Review new picture cost":"Review picture cost",pu?"line sm":null,()=>mdMake(x,s,"picture",status));photo.disabled=!!jobPic||!!jobFilm||!!cu;
    const film=srBtn(cu?"Review new video cost":"Review video cost",cu?"line sm":null,()=>mdMake(x,s,"film",status));film.disabled=!pu||!!jobPic||!!jobFilm;
    const cp=srCopyBtn("Copy picture prompt",()=>s.picture_prompt,"line sm"),cv=srCopyBtn("Copy video prompt",()=>s.film_prompt,"line sm");
    r.append(photo);if(pu)r.append(film);
    const external=el("details","sr-card");external.append(el("summary","sr-q","Copy prompts or use another AI tool"),el("p","sr-hint","Copy these prompts, attach your saved character sheets and, for video, the opening picture. Bring your finished work back here."));const imports=el("div","sr-row");imports.append(cp,cv);external.append(imports);
    if(!jobPic&&!jobFilm&&!pu&&!cu){const l=el("label","sr-btn line sm","Add my own picture"),f=el("input");f.type="file";f.accept="image/*";f.hidden=true;l.append(f);f.onchange=async()=>{const file=f.files?.[0];if(!file||MD.busy)return;MD.busy=true;try{const image=await gptShrink(file),result=await gptImport({target:"scene",series_id:x.id,episode:1,scene:s.n,image});if(result?.ok){await srLoadScenes();srDraw();}else status.textContent=result?.error||"Couldn't import the picture.";}catch(e){status.textContent="Couldn't import your picture.";}finally{MD.busy=false;}};imports.append(l);}
    if(!jobPic&&!jobFilm&&!cu&&pu){const l=el("label","sr-btn line sm","Add my own video"),fi=el("input");fi.type="file";fi.accept="video/*";fi.hidden=true;l.append(fi);fi.onchange=async()=>{const file=fi.files?.[0];if(!file||MD.busy)return;if(!file.type.startsWith("video/")||file.size>200*1024*1024){status.textContent="Choose a video under 200 MB.";return;}MD.busy=true;try{const {data:{session}}=await sb.auth.getSession();const ext=(file.name.split(".").pop()||"mp4").replace(/[^a-z0-9]/gi,"")||"mp4",path=session.user.id+"/microdrama/"+x.id+"-"+s.n+"-"+crypto.randomUUID()+"."+ext;const u=await sb.storage.from("my-videos").upload(path,file,{contentType:file.type});if(u.error)throw u.error;const v=await sb.from("story_scenes").update({clip_path:path,filmed:true,updated_at:new Date().toISOString()}).eq("id",s.id).eq("series_id",x.id).eq("user_id",session.user.id).is("clip_path",null).select("id").maybeSingle();if(v.error||!v.data)throw Error("Clip not saved");await srLoadScenes();srDraw();}catch(e){status.textContent="Couldn't save this video. Keep the original and try again.";}finally{MD.busy=false;}};imports.append(l);}
    if(pu){const a=el("a","sr-btn line sm","Download picture");a.href=pu;a.download="clip-"+s.n+".jpg";r.append(a);}
    if(jobPic||jobFilm)card.append(el("p","sr-hint","An earlier request is in progress or its status is uncertain. Don't start another. Reopen the project to check."),srBtn("Check status","line sm",async()=>{const job=jobPic||jobFilm;try{const r=await ssCall({action:jobPic?"check":"film_check",series_id:x.id,episode:1,scene:s.n,job_id:job.id});toast(r.status==="done"?"Saved ✓":r.error||"Still checking; nothing new started.");}catch(e){toast("Couldn't check just now. Don't start another request.");}await srLoadScenes();srDraw()}));
    card.append(r,status,external);
  });
  if(allClips&&sr.scenes.every(s=>sr.urls[s.clip_path]?.url)){
    const c=mdCard(box,"Put my episode together","Join the saved clips in order. Listen before posting.");const status=el("p","sr-hint");const b=srBtn(complete?"Replace finished video":"Join my episode",complete?"line sm":null,async()=>{if(MD.busy)return;MD.busy=true;b.disabled=true;try{const e=srEp(),rr=await srRender(x,e,{status:t=>status.textContent=t,progress:()=>{}},{clips:true,voices:false});const blob=await fetch(rr.url).then(r=>r.blob());const ok=await epSave(x,1,blob,rr.ext);if(ok){const card=await epCard(x,1,"");if(card)c.append(card);status.textContent="Saved. Watch it before you post.";}else{const a=el("a","sr-btn","Download my episode");a.href=rr.url;a.download=epName(x,1,rr.ext);c.append(a);status.textContent="Couldn't save to the Studio; download it now."}}catch(e){status.textContent="Couldn't join just now. Your clips are kept."}finally{MD.busy=false;b.disabled=false}});c.append(b,status);
  }
  const publish=mdCard(box,"Caption and posting",p.caption);if(m.approved)publish.append(srCopyBtn("Copy full production plan",()=>[p.title,p.story,"Location: "+p.location,"Continuity: "+p.continuity,...sr.scenes.flatMap(s=>["Clip "+s.n,"Starting picture: "+s.picture_prompt,"Video directions: "+s.film_prompt]),"Editing: "+p.editing,"Caption: "+p.caption,"Ending: "+p.next].join("\n\n"),"line sm"));publish.append(srCopyBtn("Copy caption",p.caption,"sm"),el("p","sr-hint",p.next),el("p","sr-hint","Compare watch time, skipped views, rewatches, shares, saves, comments and follows with your previous posts. Make your next story based on what people actually watched."));
}
async function mdMake(x,s,kind,status){
  if(MD.busy)return;
  if(!walPays()){status.textContent="Choose Studio credits first. Nothing started.";return;}
  MD.busy=true;try{
    const q=await mdProductionQuote(x,status);if(!q)return;const c=q.clips[s.n-1],pic=kind==="picture",max=pic?c.picture_max:c.film_max,est=pic?c.picture:c.film;wal.balance=q.balance;if(q.balance<max){status.textContent="You need "+max+" credits available before starting. Nothing spent.";return;}
    const again=pic?!!s.picture_path:!!s.clip_path;
    const yes=await payHold({ask:true,title:pic?"Review picture cost":"Review video cost",pictureReview:pic,videoReview:!pic,who:x.title,what:(again?"Remake ":"Make ")+(pic?"opening picture for clip ":"video clip ")+s.n,price:"about "+est+" credits",reserve:max,yes:"Yes, "+(pic?"make my picture":"make my clip"),note:"Only this item starts. The Studio also checks the image or clip; it never remakes one automatically."});if(!yes)return;
    if(sr.cur?.id!==x.id||sr.view!=="md-project"||!walPays()){toast("Your choices changed. Review the cost again. Nothing started.");return;}
    status.textContent="Starting…";const base={series_id:x.id,episode:1,scene:s.n,job_id:mkId()};
    const r=await ssCall({action:pic?"start":"film",...base,micro_review:max,engine:pic?"gpt":"sound",...(pic?{}:{cast_refs:true,seconds:c.seconds,link:false}),...(again?{again:true}:{})});
    if(!r.ok){status.textContent=r.error||"Couldn't start. Check your saved clip.";await srLoadJobs();if(srJob("picture",s.n)||srJob("film",s.n)){toast(status.textContent);srDraw();}return;}
    const result=r.now&&r.now.status!=="working"?r.now:await srFollow(pic?"picture":"film",{...base,task_id:r.task_id,job_id:r.job_id},t=>status.textContent=t||"Working…");
    if(result.status!=="done"){status.textContent=result.error||"The request is not confirmed finished. Do not start it again.";await srLoadJobs();if(srJob("picture",s.n)||srJob("film",s.n)){toast(status.textContent);srDraw();}return;}
    await srLoadScenes();const fresh=sr.scenes.find(t=>t.n===s.n);
    if(fresh){if(pic){status.textContent="Picture saved. Checking faces and room…";await pcCheck(x,1,fresh);}else{status.textContent="Clip saved. Checking continuity…";await ccCheck(x,1,fresh);}}
    srDraw();
  }catch(e){status.textContent="Connection lost. Check the saved job before starting anything again.";await srLoadJobs();}finally{MD.busy=false;}
}
