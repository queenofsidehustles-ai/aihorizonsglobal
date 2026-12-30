// Optional voice workflow: one durable project per character, explicit approvals at each paid step.
(function(root){
"use strict";
const n=(tag,cls,t)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(t!=null)e.textContent=t;return e;};
const controllers=new Map();
// Key setup is separate from selecting a voice. Never open a replacement picker
// just because the member's key is missing on this device.
function keySetup(v,setKey,onSaved){
 const wrap=n("div","vc-key"),input=n("input"),b=n("button","btn ghost","Save voice key");
 input.type="password";input.autocomplete="off";input.placeholder=v.provider==="eleven"?"Your ElevenLabs API key":"Your Google voice API key";
 input.setAttribute("aria-label",input.placeholder);b.type="button";
 wrap.append(n("p","tiny","Connect your own voice provider on this device. Your saved character voice will not change."),input,b);
 b.onclick=()=>{const k=input.value.trim();if(k.length<20){root.alert("Copy the full provider key.");return;}setKey(v,k);input.value="";onSaved();};
 return wrap;
}
function mount(o){
 const key=o.owner+":"+o.character.id+(o.lockedRunId?":"+o.lockedRunId:"");
 let s=controllers.get(key);if(s){s.o=o;s.draw();return;}
 s={o,run:null,busy:false,enabled:false,loaded:false,note:"",bytes:null,pictures:null,picked:null,retryScript:null,showKey:false,poll:null,pollId:null,pollUntil:0};controllers.set(key,s);
 const active=()=>s.o.host.isConnected&&s.o.still();
 const voiceKey=v=>s.o.getVoiceKey(v);
 const pay=()=>s.o.getPayment();
 const simpleTalk=()=>s.o.simpleTalk===true;
 async function call(action,x={}){
   if(!s.o.still())throw Error("Character changed. Reopen this project.");
   const q=await s.o.client.functions.invoke("studio-voice",{body:{action,character_id:s.o.character.id,...(s.run?{run_id:s.run.id}:{}),...x,...(s.o.lockedRunId?{run_id:s.o.lockedRunId}:{})}});
   if(q.error||q.data?.error)throw Error(q.data?.error||"Couldn't reach My Voice. Check progress.");
   if(!s.o.still())throw Error("Character changed. Reopen this project.");
   return q.data;
 }
 function update(q){s.enabled=q?.enabled===true;s.loaded=true;if(Object.prototype.hasOwnProperty.call(q||{},"character_voice"))s.o.character.voice=q.character_voice;if(s.o.lockedRunId&&q?.run?.id!==s.o.lockedRunId){s.run=null;s.note="Could not find the linked recording. Check project progress.";s.draw();return;}s.run=q?.run||null;s.note=q?.note||"";s.draw();}
 async function act(fn){if(s.busy||!active())return;s.busy=true;s.note="";s.draw();try{await fn();}catch(e){s.note=String(e?.message||"Check progress before trying again.");}finally{s.busy=false;s.draw();}}
 const btn=(t,fn)=>{const b=n("button","btn ghost",t);b.type="button";b.disabled=s.busy;b.onclick=()=>act(fn);return b;};
 async function recordApproved(){
   const r=s.run;if(!r||r.state!=="draft"||!r.picture_url)return;
   const k=voiceKey(r.voice);if(!k)throw Error("Connect your voice key first. Your saved voice remains unchanged.");
   const q=await call("tts_claim",{accept:true});update(q);if(!q.claimed)return;
   s.bytes=await root.DCVoiceAudio.synthesize(q.run.voice,q.run.script,k);
   update(await call("audio",{wav:s.bytes}));s.bytes=null;
 }
 function pollWorking(){
   const r=s.run;
   if(!r||r.state!=="working"){if(s.poll)clearTimeout(s.poll);s.poll=null;s.pollId=null;return;}
   if(s.pollId!==r.id){s.pollId=r.id;s.pollUntil=Date.now()+300000;}
   if(s.poll||s.busy||Date.now()>s.pollUntil||!active())return;
   s.poll=setTimeout(()=>{s.poll=null;if(active()&&!s.busy&&s.run?.id===r.id&&s.run.state==="working")void act(async()=>update(await call("check",pay())));},12000);
   s.poll?.unref?.();
 }
 const refresh=async()=>{const id=s.run?.id;const q=await call("status");if(!q.run&&id&&s.run?.state==="working"){s.note="Check the album if the project has finished.";}update(q);};
 function draw(){
   if(!active())return;
   const h=s.o.host;h.replaceChildren();if(!s.enabled){if(s.o.lockedRunId)h.append(n("p","tiny",s.loaded?"My Voice is unavailable. Reopen this project to check progress.":"Loading the linked voice project…"));return;}
   h.append(n("h3",null,simpleTalk()?"Listen and approve your video":"🎙 My Voice · "+s.o.character.name),n("p","tiny",simpleTalk()?"Your picture is saved. Listen to the recording before approving the video.":"Use the saved character voice. Listen to the exact script before filming. Up to 30 seconds per video. "+(s.o.lockedRunId?"":" The separate standard podcast filming button below uses the video model’s own voice, not this recording.")));
   if(s.busy)h.append(n("p","tiny","Working…"));
   if(s.note){const z=n("p","tiny",s.note);z.setAttribute("role","status");h.append(z);}
   const r=s.run;pollWorking();
   const portrait=()=>s.picked?.id||s.o.getPortrait();
   if(!r){
     if(s.o.lockedRunId){h.append(btn("Check linked voice project",async()=>update(await call("view"))));return;}
     if(!Object.prototype.hasOwnProperty.call(s.o.character,"voice")){h.append(btn("Check saved voice",async()=>update(await call("status",{only_active:true}))));return;}
     if(!s.o.character.voice){h.append(btn("Choose a voice",async()=>s.o.chooseVoice()));return;}
     h.append(n("p","tiny","Saved voice: "+(s.o.character.voice.name||s.o.character.voice.voice)));
     h.append(btn(s.pictures?"Refresh my album pictures":"Choose a picture from my album",async()=>{const q=await call("pictures");s.pictures=q.pictures||[];s.draw();}));
     if(s.pictures){const select=n("select");select.setAttribute("aria-label","Choose a picture from your album");const first=n("option",null,"Use the podcast picture");first.value="";select.append(first);
       for(const p of s.pictures){const opt=n("option",null,p.title);opt.value=p.id;select.append(opt);}select.value=s.picked?.id||"";select.onchange=()=>{s.picked=s.pictures.find(x=>x.id===select.value)||null;s.draw();};h.append(select);}
     if(s.picked){const im=n("img","mk-img");im.src=s.picked.url;im.alt="Selected album picture";im.style.maxWidth="160px";h.append(im);}
     if(!portrait()){h.append(n("p","tiny","Make or select the talking picture first."));return;}
     h.append(btn("Use this picture and script",async()=>{
       const p=portrait(),script=s.o.getScript().trim();if(!p||script.length<3)throw Error("Choose a picture and script.");
       if(!root.confirm("Use this picture and the following script?\n\n"+script))return;
       update(await call("prepare",{portrait_id:p,script,accept:true}));
     }));return;
   }
   h.append(n("p","tiny","Saved voice: "+(r.voice.name||r.voice.voice)+(simpleTalk()?"":" · "+(r.voice.model||"ElevenLabs"))));
   if(r.picture_url){const im=n("img","mk-img");im.src=r.picture_url;im.alt="Approved talking picture";im.style.maxWidth="160px";h.append(im);}
   const script=n("p",null,r.script);script.style.whiteSpace="pre-wrap";h.append(script);
   if(r.script!==s.o.getScript().trim()||r.portrait_id!==portrait())h.append(n("p","tiny","This project keeps its approved script and picture. Cancel it before using different words or a new picture."));
   if(r.audio_url){const a=n("audio");a.controls=true;a.src=r.audio_url;a.preload="metadata";a.style.maxWidth="100%";h.append(a);}
   if(r.state==="draft"&&!r.picture_url)h.append(n("p","tiny","Picture was not saved. Cancel this draft and choose a picture again."));
   if(r.state==="draft"&&r.picture_url&&!voiceKey(r.voice)&&s.o.setVoiceKey){
     h.append(keySetup(r.voice,s.o.setVoiceKey,()=>s.draw()));
   }
   if(r.state==="draft"&&r.picture_url&&voiceKey(r.voice))h.append(n("p","tiny","Your Google or ElevenLabs account may charge for the recording. No Molew Studio filming credits are used yet."),btn("Make my voice recording",recordApproved));
   if(r.state==="tts_starting")h.append(n("p","tiny","The recording may already have been requested. Do not generate another automatically. If it failed or was too long, check progress after three minutes to stop this attempt and keep the picture."),btn(s.bytes?"Save existing recording":"Recover saved recording",async()=>{update(await call("audio",s.bytes?{wav:s.bytes}:{}));s.bytes=null;}));
   if(r.state==="audio_ready")h.append(btn(simpleTalk()?"I listened — review video cost":"I listened — approve and get film price",async()=>{update(await call("approve",{accept:true}));if(s.run?.state==="audio_approved")update(await call("quote",pay()));}));
   if(r.state==="audio_approved"||r.state==="quoted"){
     if(simpleTalk()&&r.state==="quoted"){const more=n("details");more.append(n("summary",null,"Need to refresh the price?"),btn("Get current video cost",async()=>update(await call("quote",pay()))));h.append(more);}
     else h.append(btn(simpleTalk()?"Review video cost":"Get filming price",async()=>update(await call("quote",pay()))));
   }
   if(r.state==="quoted"){
     const cash=r.payment==="credits",p=pay();
     h.append(n("p",null,cash?(simpleTalk()?"Estimated video cost: "+r.estimate+" credits. You need "+r.cap+" available to start. This is a temporary hold, not a second charge; unused credits return.":"Estimated "+r.estimate+" Molew Studio credits · maximum "+r.cap+" credits"):"Estimated "+r.estimate+" kie.ai credits on your own account (actual cost may differ)."));
     h.append(btn(cash?(simpleTalk()?"Approve video · up to ":"Film · reserve up to ")+r.cap+" credits":(simpleTalk()?"Approve video · about ":"Film · about ")+r.estimate+" kie.ai credits",async()=>{
       if(p.payment!==r.payment)throw Error("Payment changed. Get a new filming price.");
       update(await call("film",{quote_id:r.quote_id,accept:true,...p}));
     }));
   }
   if(["starting","uncertain","working"].includes(r.state)){
     h.append(n("p","tiny",r.state==="working"?"Filming or saving. We check progress while this page is open. If the job never completes, held Studio credits are returned automatically.":"The start has not been confirmed. Do not film again automatically."));
     h.append(btn("Check progress",async()=>update(await call("check",pay()))));
   }
   if(r.state==="done"){
     h.append(n("p",null,"Saved in My creations."));
     if(r.video_url){const v=n("video");v.src=r.video_url;v.controls=true;v.playsInline=true;v.style.maxWidth="100%";h.append(v);}
   }
   if(["done","failed","cancelled"].includes(r.state)){
     if(r.state==="failed")h.append(n("p","tiny","Filming did not finish. Molew Studio filming credits were returned if held. Your own provider may have charged."));
     if(s.o.lockedRunId){
       if(r.state!=="done"&&s.o.onRetry){
         h.append(n("p",null,"Your paid picture is saved. Try again without buying another picture."));
         if(r.audio_url&&r.duration_ms)h.append(btn("Use the saved recording again",async()=>{
           if(!root.confirm("Keep this picture and exact recording? No new recording or picture charge. You will review a fresh film quote."))return;
           await s.o.onRetry({previous_voice_id:r.id,script:r.script,reuse_audio:true,accept:true});
         }));
         const t=n("textarea");t.rows=3;t.maxLength=1200;t.value=s.retryScript??r.script;t.style.width="100%";t.setAttribute("aria-label","Shorten or edit the script before recording again");t.oninput=()=>{s.retryScript=t.value;};h.append(t,btn("Keep picture · record again",async()=>{
           const script=String(s.retryScript??r.script).trim();if(script.length<3)throw Error("Enter a short script.");
           if(!root.confirm("Keep the paid picture and prepare a fresh recording? Your voice provider may have charged for the earlier attempt. You will approve any new recording separately."))return;
           await s.o.onRetry({previous_voice_id:r.id,script,reuse_audio:false,accept:true});
         }));
       }
       h.append(btn(r.state==="done"?"Finish this activity":"Close activity · keep picture",async()=>{if(r.state==="done"||root.confirm("Close this activity? Your paid picture remains in your album."))await s.o.onTerminal?.();}));
     }else h.append(btn("Start a new project",async()=>{s.run=null;s.bytes=null;update(await call("status",{only_active:true}));}));
   }else{
     h.append(btn("Refresh project",async()=>{if(r.state==="working")update(await call("check",pay()));else if(r.state==="tts_starting"){try{update(await call("audio",s.bytes?{wav:s.bytes}:{}));s.bytes=null;}catch{update(await call("view"));}}else update(await call("view"));}));
     if(r.can_cancel)h.append(btn(s.o.lockedRunId?"Stop this attempt · keep picture":"Cancel this project",async()=>{if(!root.confirm(s.o.lockedRunId?"Stop this attempt? Your paid picture stays saved. Your external account may already have been charged; a new recording or film requires fresh approval.":"Cancel this project? Any external account may already have been charged. A new project requires fresh approval."))return;update(await call("cancel",{accept:true}));s.bytes=null;}));
   }
 }
 s.draw=draw;
 // Only an explicit, same-run recording button in the picture review can request this.
 // The intent is a one-use in-memory value; reloads/re-renders never start a paid request.
 const recordConsent=o.recordConsentRunId===o.lockedRunId&&!!o.lockedRunId;
 void call(o.lockedRunId?"view":"status").then(q=>{update(q);if(recordConsent&&active()&&s.run?.id===o.lockedRunId&&s.run.state==="draft"&&voiceKey(s.run.voice))void act(recordApproved);}).catch(()=>{s.loaded=true;s.draw();});
}
root.DCVoiceUI={mount,keySetup,supportsLinked:true,supportsRetry:true};
})(globalThis);
