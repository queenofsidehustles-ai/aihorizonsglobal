// Test-preview inline picture-to-video controller. Reuses studio-voice,
// the member's existing browser TTS keys, and Studio's silent clip/payment path.
(function(root){
"use strict";
const states=new Map();
const n=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const wordsOK=s=>s.trim().length>=3&&s.trim().length<=400&&s.trim().split(/\s+/).length<=60;
const canSetAside=r=>r?.can_cancel===true&&["draft","audio_ready","audio_approved","quoted"].includes(r.state); // same rule as the database: nothing paid is in progress
const terminal=s=>["done","failed","cancelled"].includes(s);
function mount(o){
 const id=o.owner+":"+o.character.id+":"+o.picture.id;
 let s=states.get(id);
 if(s){s.o=o;if(o.startTalk&&!s.run)s.talk=true;s.draw();if(!s.busy&&!s.loaded)void s.refresh();return s.controller;}
 s={o,talk:!!o.startTalk||!!String(o.words||"").trim(),words:String(o.words||"").slice(0,1200),motion:String(o.motion||(o.simpleMotion?"Natural small movement, relaxed expression, steady shot.":"")).slice(0,400),voice:null,loaded:false,enabled:false,busy:false,run:null,blocked:null,note:"",bytes:null,listened:null,autoplay:false,poll:null,pollUntil:0,pollId:null,doneNotified:null};
 states.set(id,s);
 const active=()=>s.o.host.isConnected&&s.o.still();
 const valid=()=>{if(!s.o.still())throw Error("Picture or account changed. Open the picture again.");};
 const payment=()=>s.o.getPayment();
 const talking=()=>s.o.simpleTalk===true;
 const provider=v=>v?.provider==="eleven"?"ElevenLabs":"Google";
 const key=()=>s.voice?s.o.getVoiceKey(s.voice):"";
 function setBusy(b){s.busy=b;s.o.onBusy?.(b);}
 async function call(action,x={}){
   valid();const q=await s.o.client.functions.invoke("studio-voice",{body:{action,character_id:s.o.character.id,portrait_id:s.o.picture.id,...(s.run?{run_id:s.run.id}:{}),...x}});
   valid();if(q.error||q.data?.error)throw Error(q.data?.error||"Could not reach My Voice. Check progress before trying again.");
   return q.data;
 }
 function update(q){
   if(q?.enabled!==true){s.enabled=false;s.loaded=true;return;}
   s.enabled=true;s.loaded=true;
   if(Object.prototype.hasOwnProperty.call(q,"character_voice"))s.voice=q.character_voice;
   s.blocked=q.blocked?{picture:q.other_picture,inline:q.other_inline}:null;
   if(q.run&&(!q.run.inline_mode||q.run.portrait_id!==s.o.picture.id))throw Error("That recording belongs to another picture.");
   if(s.run?.id!==q.run?.id)s.listened=null;
   s.run=q.run||null;
   if(s.run){s.talk=true;s.words=s.run.script;s.motion=s.run.motion||"";s.voice=s.run.voice;}
   if(q.note)s.note=q.note;
 }
 // Another video of hers is open: fetch what it is, so the page can say so.
 async function other(){if(!s.blocked)return;try{const q=await call("status",{only_active:true});if(s.blocked)s.blocked.run=q.run||null;}catch{/* the plain message is enough */}}
 // One tap closes it and stays here with her words. Nothing is deleted: the picture and any recording stay. Never while something is being made.
 async function aside(){
   const r=s.blocked?.run;if(!r||!canSetAside(r))return;
   await call("cancel",{run_id:r.id,accept:true});
   update(await call("inline_status",{only_active:true}));await other(); // only_active: an old recording of this picture must not replace the words she just wrote
   if(!s.blocked)s.note="Done. That one is saved, and you can use this picture now.";
 }
 async function refresh(only=false){if(s.busy){s.refreshRequested=true;return;}setBusy(true);s.note="";draw();try{update(await call("inline_status",{only_active:only}));await other();}catch(e){s.loaded=true;s.enabled=false;s.note=s.run||s.words.trim()?String(e?.message||"Could not check My Voice."):"";/* shown only once she adds words */}finally{setBusy(false);draw();}}
 s.refresh=refresh;
 async function act(fn){if(s.busy||!active())return;setBusy(true);s.note="";draw();try{await fn();}catch(e){s.note=String(e?.message||"Check progress before trying again.");}finally{setBusy(false);draw();if(s.refreshRequested){s.refreshRequested=false;void refresh();}}}
 const button=(label,fn,secondary=false)=>{const b=n("button","btn"+(secondary?" ghost":""),label);b.type="button";b.disabled=s.busy;b.onclick=()=>act(fn);return b;};
 function caption(h,t){const p=n("p","tiny",t);p.style.margin="4px 0";h.append(p);return p;}
 async function quote(){
   if(!s.run||!["audio_ready","audio_approved","quoted"].includes(s.run.state)||!s.run.audio_url)return;
   const p=payment();if(p.payment==="key"&&!p.key){s.note="Connect your video key to see the price. Your recording is safe.";return;}
   update(await call("inline_quote",p));
 }
 async function heard(){
   if(!s.enabled||!wordsOK(s.words)||!s.voice||!key()||s.blocked)return;
   const script=s.words.trim(),motion=s.motion.trim(),k=key();
   const claimProblem=s.o.validateWords?.(script);if(claimProblem)throw Error(claimProblem);
   // No provider calls until this explicit Hear tap.
   if(!s.run||s.run.state==="draft"){update(await call("inline_prepare",{script,motion,accept:true}));}
   if(!s.run||s.run.state!=="draft"||!s.run.picture_url||s.run.audio_retry_from)return;
   const claim=await call("tts_claim",{accept:true});update(claim);if(!claim.claimed)return;
   valid();s.bytes=await root.DCVoiceAudio.synthesize(claim.run.voice,claim.run.script,k);
   try{update(await call("audio",{wav:s.bytes}));s.bytes=null;}catch(e){if(/1–30 seconds|Unsupported voice audio format|Audio is silent/.test(String(e?.message||"")))s.bytes=null;throw e;}
   if(s.run?.state==="audio_ready"){s.autoplay=true;try{await quote();}catch(e){s.note=String(e?.message||"Your recording is saved. Get the video price.");}}
 }
 async function recover(){update(await call("audio",s.bytes?{wav:s.bytes}:{}));s.bytes=null;if(s.run?.state==="audio_ready"){s.autoplay=true;await quote();}}
 async function retry(oldId){
   if(!root.confirm("Use this saved recording again? No new voice charge. You will see a new video price before filming."))return;
   update(await call("inline_retry",{previous_voice_id:oldId,accept:true}));if(s.run?.state==="audio_ready"){s.autoplay=true;await quote();}
 }
 async function reset(){
   if(s.run&&!terminal(s.run.state)){
     if(!s.run.can_cancel||!root.confirm("Change this project? Your picture and any saved recording stay. Your voice provider may already have charged."))return;
     update(await call("cancel",{accept:true}));
   }
   s.run=null;s.bytes=null;s.listened=null;s.autoplay=false;update(await call("inline_status",{only_active:true}));
 }
 async function film(){
   const r=s.run,p=payment();
   if(r&&s.o.validateWords?.(r.script))throw Error(s.o.validateWords(r.script));
   if(!r||s.listened!==r.id||!r.quote_id||!r.quote_until||Date.parse(r.quote_until)<=Date.now()||r.payment!==p.payment){s.note="Listen and get the current price first.";return;}
   // The button shows the exact reserve/estimate and is the only film consent.
   update(await call("inline_film",{quote_id:r.quote_id,accept:true,...p}));
   await notifyDone();
 }
 async function check(){update(await call("check",payment()));await notifyDone();}
 async function notifyDone(){
   const r=s.run;if(r?.state!=="done"||s.doneNotified===r.id)return;
   s.doneNotified=r.id;try{await s.o.onDone?.(r);}catch{/* album result is already durable */}
 }
 function poll(){
   if(s.run?.state!=="working"){if(s.poll)clearTimeout(s.poll);s.poll=null;s.pollId=null;return;}
   if(s.pollId!==s.run.id){s.pollId=s.run.id;s.pollUntil=Date.now()+300000;}
   if(s.poll||s.busy||!active()||Date.now()>s.pollUntil)return;
   s.poll=setTimeout(()=>{s.poll=null;if(active()&&!s.busy&&s.run?.state==="working")void act(check);},12000);
   s.poll?.unref?.();
 }
 function field(h,label,value,max,onChange,placeholder,locked){
   const l=n("label",null,label);l.style.cssText="display:block;font-weight:700;margin:8px 0 4px";
   const t=n("textarea");t.setAttribute("aria-label",label);t.rows=2;t.maxLength=max;t.value=value;t.placeholder=placeholder;t.disabled=locked||s.busy;t.style.cssText="width:100%;box-sizing:border-box;resize:vertical";l.append(t);h.append(l);t.oninput=()=>onChange(t.value);
   return t;
 }
 function draw(){
   if(!active())return;
   const h=s.o.host;h.replaceChildren();const r=s.run,locked=!!r&&!terminal(r.state);
   h.style.cssText="display:grid;gap:6px;min-width:0";
   if(s.note){const info=caption(h,s.note);info.setAttribute("role","status");}
   if(s.busy){const busy=caption(h,"Working…");busy.dataset.silentStatus="1";}
   if(r){
     if(talking())h.append(n("h3",null,["audio_ready","audio_approved","quoted"].includes(r.state)?"Listen and approve your video":r.state==="done"?"Your talking video is ready!":"Your talking video"));
     h.append(n("p","tiny","Saved voice: "+(r.voice?.name||r.voice?.voice||"Saved voice")));
     const label=n("p",null,r.script);label.style.whiteSpace="pre-wrap";h.append(label);
     if(r.motion)caption(h,"Movement: "+r.motion);
     if(talking())appendTalkingExport(h,String(r.script||"").trim(),String(r.motion||"").trim());
     if(r.state==="draft"){
       if(r.audio_retry_from){h.append(button("Recover saved recording",()=>retry(r.audio_retry_from)));return;}
       if(s.o.getVoiceKey(r.voice)){
         caption(h,talking()?"Recording only · your "+provider(r.voice)+" account may charge. No Molew Studio video credits yet.":"Your Google or ElevenLabs account may charge for the recording.");
         h.append(button(talking()?"Record voice · hear it first":s.o.hearLabel||"Hear her",heard));
       }else h.append(root.DCVoiceUI.keySetup(r.voice,s.o.setVoiceKey,draw));
     }
     if(r.state==="tts_starting"){
       caption(h,"Your recording may already have been requested. Check it before trying again. If it was too long, shorten the words after stopping this attempt.");
       h.append(button(s.bytes?"Save existing recording":"Check recording",recover,true));
     }
     if(["audio_ready","audio_approved","quoted"].includes(r.state)){
       if(r.audio_url){
         const player=n("audio");player.controls=true;player.preload="metadata";player.src=r.audio_url;player.style.width="100%";h.append(player);
         const ready=!!r.quote_id&&!!r.quote_until&&Date.parse(r.quote_until)>Date.now()&&payment().payment===r.payment;
         let filmButton=null;
         player.onended=()=>{s.listened=r.id;if(filmButton)filmButton.disabled=s.busy;};
         if(ready){
           caption(h,r.payment==="credits"?(talking()?"Estimated video cost: "+r.estimate+" credits. You need "+r.cap+" available to start; that is a temporary hold, not a second charge. Unused credits come back.":"Estimated "+r.estimate+" credits. Up to "+r.cap+" held; unused credits come back."):"About "+r.estimate+" kie.ai credits on your own account; actual cost may differ.");
           filmButton=button((talking()?"Approve video":"Make my video")+(r.payment==="credits"?" · up to "+r.cap+" credits":" · about "+r.estimate+" kie.ai credits"),film);
           filmButton.disabled=s.busy||s.listened!==r.id;h.append(filmButton);
           if(s.listened!==r.id){const hint=caption(h,talking()?"Play the recording to the end. Then you can approve the video.":"Listen to the recording first.");player.addEventListener("ended",()=>{hint.textContent="Ready to make your video.";});}
         }else{
           if(payment().payment==="key"&&!payment().key)h.append(button("Connect video key",async()=>s.o.needVideoKey?.(),true));
           h.append(button("Get video price",quote,true));
         }
         if(talking()&&s.o.onPause){const pause=n("button","btn ghost","Not now — keep my recording");pause.type="button";pause.disabled=s.busy;pause.onclick=()=>{if(!s.busy&&active())s.o.onPause();};h.append(pause);}
         if(s.autoplay&&!s.busy){s.autoplay=false;try{Promise.resolve(player.play()).catch(()=>{});}catch{/* use player controls */}}
       }else h.append(button("Check saved recording",async()=>update(await call("view")),true));
     }
     if(["starting","uncertain","working"].includes(r.state)){
       caption(h,r.state==="working"?"Your video is being made. Your picture and voice are saved.":"The start is not confirmed. Check progress; do not pay again.");
       h.append(button("Check progress",check,true));
     }
     if(r.state==="done"){caption(h,"Video saved in My creations.");
       if(r.video_url&&(!s.o.onDone||r.album_id!==s.o.picture.id)){const v=n("video");v.src=r.video_url;v.controls=true;v.playsInline=true;v.style.width="100%";h.append(v);}
       if(r.album_id)h.append(button("See in My creations",async()=>s.o.openPicture?.(r.album_id),true));
       h.append(button("Make another video",reset,true));
     }
     if(["failed","cancelled"].includes(r.state)){
       caption(h,r.state==="failed"?"Video did not finish. Your picture is safe. Any held Molew Studio filming credits were returned; your own provider may have charged.":"Picture and any saved recording are kept.");
       if(r.audio_url&&r.duration_ms){const a=n("audio");a.src=r.audio_url;a.controls=true;a.style.width="100%";h.append(a,button("Use saved recording again",()=>retry(r.id)));}
       h.append(button("Edit words or movement",reset,true));
     }
     if(!terminal(r.state)){
       if(r.can_cancel)h.append(button("Change words or movement",reset,true));
       else if(["tts_starting","uncertain"].includes(r.state))h.append(button("Check if I can stop",async()=>{update(await call("view"));},true));
     }
     poll();return;
   }
   // Inputs are never replaced while typing, only the action area changes.
   let actions=n("div"),warning=n("p","tiny"),count=null;warning.style.margin="4px 0";
   const change=()=>{if(count)count.textContent=(s.words.trim()?s.words.trim().split(/\s+/).length:0)+"/60 words · up to 400 characters. Aim for 35–45 words.";warning.textContent=s.motion&&s.o.motionRisk?.(s.motion)?"Big moves can change the face. Try a small move.":"";drawActions();};
   const simple=s.o.simpleMotion===true||talking(),talkSimple=talking()&&s.talk;
   if(simple){
     h.append(n("h3",null,s.talk?"Make a talking video":"Make a video without speaking"));
     caption(h,s.talk?(talkSimple?"1. Add your words. 2. Listen to the voice. 3. Approve the video.":"Add the words you want them to say."):"5 seconds · no voice or sound. Your picture stays saved.");
     if(talkSimple)caption(h,s.voice?"Saved voice: "+(s.voice.name||s.voice.voice):s.loaded?"No saved voice loaded yet.":"Checking your saved voice…");
   }
   if(!simple||s.talk)field(h,simple?"What should they say?":"What do they say? (optional)",s.words,talkSimple?400:1200,v=>{s.words=v;change();},simple?"Type the words here or paste your script.":"Leave blank for movement only.",false);
   if(talkSimple){
     count=caption(h,"");count.setAttribute("aria-live","polite");
     const cp=n("button","btn ghost","Copy ChatGPT script prompt");cp.type="button";cp.disabled=s.busy;cp.onclick=async()=>{if(s.busy||!active())return;try{await root.navigator.clipboard.writeText("Write a warm, natural talking-video script for "+(s.o.character.name||"my character")+". Ask me for my topic and character personality or signature greeting if needed. 35–45 words, at most 60 words and 400 characters. Start with an engaging hook, give one practical takeaway, and finish naturally. Return only the spoken words so I can paste them into Molew Studio.");if(active())cp.textContent="Copied ✓";}catch{if(active())cp.textContent="Copy didn't work — type or paste your own script.";}};h.append(cp);caption(h,"No Molew Studio credits used to copy. Paste the finished script above.");
   }
   const moveHost=talkSimple?n("details"):h;
   if(talkSimple){moveHost.append(n("summary",null,"Movement (optional)"));h.append(moveHost);}
   const m=field(moveHost,simple?"How should they move?":"What do they do? (optional)",s.motion,400,v=>{s.motion=v;change();},"A smile, a nod, a gentle wave…",false);
   const chips=n("div","chips");
   for(const idea of ["Smile","Nod gently","Small wave"]){const b=n("button","chip",idea);b.type="button";b.disabled=s.busy;b.onclick=()=>{s.motion=idea;m.value=idea;change();};chips.append(b);}
   moveHost.append(chips,warning);h.append(actions);
   function appendTalkingExport(host,words,motion){if(words&&s.o.copyTalking){const row=n("div","row");const scriptCopy=n("button","btn ghost","Copy script");scriptCopy.type="button";scriptCopy.disabled=s.busy;scriptCopy.onclick=async()=>{if(s.busy||!active())return;try{await root.navigator.clipboard.writeText(words);scriptCopy.textContent="Copied ✓";}catch{scriptCopy.textContent="Select and copy your script above";}};const promptCopy=n("button","btn ghost","Copy video prompt");promptCopy.type="button";promptCopy.dataset.label=promptCopy.textContent;promptCopy.disabled=s.busy;promptCopy.onclick=()=>{if(!s.busy&&active())s.o.copyTalking(words,motion,promptCopy);};row.append(scriptCopy,promptCopy);host.append(row);caption(host,"Attach your finished picture in your video tool. No Molew Studio credits for copying.");}}
   function drawActions(){
     actions.replaceChildren();actions.style.cssText="display:grid;gap:6px";
     const hasWords=!!s.words.trim(),movementOnly=simple?!s.talk:!hasWords;
     if(talkSimple&&hasWords)appendTalkingExport(actions,s.words.trim(),s.motion.trim());
     if(simple&&!movementOnly&&!hasWords){caption(actions,"Type the words you want them to say, or switch to movement only.");return;}
     if(movementOnly){
       if(simple&&s.o.copyMotion){const cp=n("button","btn ghost","Copy movement prompt");cp.type="button";cp.dataset.label=cp.textContent;cp.disabled=s.busy;cp.onclick=()=>{if(!s.busy&&active())s.o.copyMotion(s.motion.trim()||"Natural small movement, relaxed expression, steady shot.",cp);};actions.append(cp);caption(actions,"Use the prompt in another video tool. No Molew Studio credits for copying.");}
       if(s.o.picture.video_path){caption(actions,simple?"This picture already has a saved video. Use a different picture for another movement-only video.":"This picture already has a video. Add words to make another video without replacing it.");return;}
       const b=button(s.o.silentLabel(),async()=>{if(await s.o.silent(s.motion.trim()||"Natural small movement, relaxed expression, steady shot."))s.note="Video saved in My creations.";});
       actions.append(b);

       return;
     }
     if(!wordsOK(s.words)){caption(actions,"Keep it to 3 or more characters and up to 60 words (400 characters).");return;}
     const claim=s.o.validateWords?.(s.words);if(claim){caption(actions,claim);return;}
     if(s.blocked){const r=s.blocked.run,who=s.o.character.name||"This character";
       caption(actions,who+" has another video open, and can only have one open at a time.");
       if(r){const box=n("div");box.style.cssText="display:flex;gap:10px;align-items:flex-start";
         if(r.picture_url){const im=n("img");im.src=r.picture_url;im.alt="The picture from the other video";im.style.cssText="width:56px;height:84px;object-fit:cover;border-radius:8px;flex:none";box.append(im);}
         const said=String(r.script||"").trim();
         caption(box,(said?"“"+(said.length>110?said.slice(0,110).trim()+"…":said)+"” ":"")+(canSetAside(r)?r.audio_url?"The voice is recorded, but no video was made.":"Nothing was recorded yet.":"It is being made right now. You can use this picture when it is done."));actions.append(box);}
       if(canSetAside(r)){actions.append(button("Set that one aside and use this picture",aside));caption(actions,"Free. That picture and its recording stay saved, and your words here stay too.");}
       else actions.append(button("Check again",async()=>{update(await call("inline_status",{only_active:true}));await other();},true));
       if(s.blocked.inline&&s.blocked.picture)actions.append(button(canSetAside(r)?"Go finish that one instead":"Open that picture",async()=>s.o.openPicture?.(s.blocked.picture),true));
       else actions.append(button("Open My Voice project",async()=>s.o.openPodcast?.(),true));return;}
     if(!s.loaded){caption(actions,"Checking your saved voice…");return;}
     if(!s.enabled){caption(actions,"Saved voice is not available for this picture right now. Nothing was started or charged.");if(s.o.openOther)actions.append(button("Make a talking video another way",async()=>s.o.openOther()));actions.append(button("Check again",async()=>update(await call("inline_status")),true));return;}
     if(!s.voice){caption(actions,"Voice samples may use your Google or ElevenLabs account.");actions.append(button("Choose a voice",async()=>s.o.chooseVoice(()=>{void refresh();}),true));return;}
     if(!talkSimple)caption(actions,"Saved voice: "+(s.voice.name||s.voice.voice));
     if(!key()){if(talkSimple)caption(actions,"Your saved voice is ready. Connect your "+provider(s.voice)+" voice account on this device to record. No recording has started.");actions.append(root.DCVoiceUI.keySetup(s.voice,s.o.setVoiceKey,draw));return;}
     caption(actions,talkSimple?"Recording only · your "+provider(s.voice)+" account may charge. No Molew Studio video credits yet. You'll approve the video cost after listening.":"Your "+provider(s.voice)+" account may charge for the recording. You approve the video price later.");
     actions.append(button(talkSimple?"Record voice · hear it first":s.o.hearLabel||"Hear her",heard));
   }
   change();
   if(simple){const toggle=n("button","btn ghost",s.talk?"Movement only (no speaking)":"I want them to speak");toggle.type="button";toggle.disabled=s.busy;toggle.onclick=()=>{if(s.busy||!active())return;s.talk=!s.talk;draw();};h.append(toggle);}
 }
 s.draw=draw;s.controller={showTalking:()=>{if(!active()||s.run)return;s.talk=true;draw();}};draw();void refresh();return s.controller;
}
root.DCInlineVoice={mount,wordsOK};
})(globalThis);
