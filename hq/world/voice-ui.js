// Optional pilot: one durable project per character, explicit approvals at each paid step.
(function(root){
"use strict";
const n=(tag,cls,t)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(t!=null)e.textContent=t;return e;};
const controllers=new Map();
function mount(o){
 const key=o.owner+":"+o.character.id+(o.lockedRunId?":"+o.lockedRunId:"");
 let s=controllers.get(key);if(s){s.o=o;s.draw();return;}
 s={o,run:null,busy:false,enabled:false,loaded:false,note:"",bytes:null,pictures:null,picked:null};controllers.set(key,s);
 const active=()=>s.o.host.isConnected&&s.o.still();
 const voiceKey=v=>s.o.getVoiceKey(v);
 const pay=()=>s.o.getPayment();
 async function call(action,x={}){
   if(!s.o.still())throw Error("Character changed. Reopen this project.");
   const q=await s.o.client.functions.invoke("studio-voice",{body:{action,character_id:s.o.character.id,...(s.run?{run_id:s.run.id}:{}),...x,...(s.o.lockedRunId?{run_id:s.o.lockedRunId}:{})}});
   if(q.error||q.data?.error)throw Error(q.data?.error||"Couldn't reach My Voice. Check progress.");
   if(!s.o.still())throw Error("Character changed. Reopen this project.");
   return q.data;
 }
 function update(q){s.enabled=q?.enabled===true;s.loaded=true;if(s.o.lockedRunId&&q?.run?.id!==s.o.lockedRunId){s.run=null;s.note="Could not find the linked recording. Check project progress.";s.draw();return;}s.run=q?.run||null;s.note=q?.note||"";s.draw();}
 async function act(fn){if(s.busy||!active())return;s.busy=true;s.note="";s.draw();try{await fn();}catch(e){s.note=String(e?.message||"Check progress before trying again.");}finally{s.busy=false;s.draw();}}
 const btn=(t,fn)=>{const b=n("button","btn ghost",t);b.type="button";b.disabled=s.busy;b.onclick=()=>act(fn);return b;};
 const refresh=async()=>{const id=s.run?.id;const q=await call("status");if(!q.run&&id&&s.run?.state==="working"){s.note="Check the album if the project has finished.";}update(q);};
 function draw(){
   if(!active())return;
   const h=s.o.host;h.replaceChildren();if(!s.enabled){if(s.o.lockedRunId)h.append(n("p","tiny",s.loaded?"My Voice is unavailable. Reopen this project to check progress.":"Loading the linked voice project…"));return;}
   h.append(n("h3",null,"🎙 My Voice · "+s.o.character.name),n("p","tiny","Use the saved character voice. Listen to the exact script before filming. Up to 30 seconds in this pilot. "+(s.o.lockedRunId?"":" The separate standard podcast filming button below uses the video model’s own voice, not this recording.")));
   if(s.busy)h.append(n("p","tiny","Working…"));
   if(s.note){const z=n("p","tiny",s.note);z.setAttribute("role","status");h.append(z);}
   const r=s.run;
   const portrait=()=>s.picked?.id||s.o.getPortrait();
   if(!r){
     if(s.o.lockedRunId){h.append(btn("Check linked voice project",async()=>update(await call("view"))));return;}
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
   h.append(n("p","tiny","Saved voice: "+(r.voice.name||r.voice.voice)+" · "+(r.voice.model||"ElevenLabs")));
   if(r.picture_url){const im=n("img","mk-img");im.src=r.picture_url;im.alt="Approved talking picture";im.style.maxWidth="160px";h.append(im);}
   const script=n("p",null,r.script);script.style.whiteSpace="pre-wrap";h.append(script);
   if(r.script!==s.o.getScript().trim()||r.portrait_id!==portrait())h.append(n("p","tiny","This project keeps its approved script and picture. Cancel it before using different words or a new picture."));
   if(r.audio_url){const a=n("audio");a.controls=true;a.src=r.audio_url;a.preload="metadata";a.style.maxWidth="100%";h.append(a);}
   if(r.state==="draft"&&!r.picture_url)h.append(n("p","tiny","Picture was not saved. Cancel this draft and choose a picture again."));
   if(r.state==="draft"&&r.picture_url)h.append(btn("Make my voice recording",async()=>{
     const k=voiceKey(r.voice);if(!k){s.o.chooseVoice();throw Error("Add your own voice provider key first.");}
     if(!root.confirm("Make this recording with your saved voice? Your Google or ElevenLabs account may charge. No Dream Cast filming credits are used yet."))return;
     const q=await call("tts_claim",{accept:true});update(q);if(!q.claimed)return;
     s.bytes=await root.DCVoiceAudio.synthesize(q.run.voice,q.run.script,k);
     update(await call("audio",{wav:s.bytes}));s.bytes=null;
   }));
   if(r.state==="tts_starting")h.append(n("p","tiny","The recording may already have been requested. Do not generate another automatically."),btn(s.bytes?"Save existing recording":"Recover saved recording",async()=>{update(await call("audio",s.bytes?{wav:s.bytes}:{}));s.bytes=null;}));
   if(r.state==="audio_ready")h.append(btn("I listened — approve this voice and script",async()=>{if(root.confirm("Confirm that the recording says the right words in the right voice."))update(await call("approve",{accept:true}));}));
   if(r.state==="audio_approved"||r.state==="quoted"){
     h.append(btn("Get filming price",async()=>update(await call("quote",pay()))));
   }
   if(r.state==="quoted"){
     const cash=r.payment==="credits",p=pay();
     h.append(n("p",null,cash?"Estimated "+r.estimate+" Dream Cast credits · maximum "+r.cap+" credits":"Estimated "+r.estimate+" kie.ai credits on your own account (actual cost may differ)."));
     h.append(btn("Film with this approved recording",async()=>{
       if(p.payment!==r.payment)throw Error("Payment changed. Get a new filming price.");
       if(!root.confirm(cash?"Film this video? Reserve up to "+r.cap+" credits. Unused credits come back.":"Film on your kie.ai account? Estimated "+r.estimate+" kie.ai credits; actual amount may differ."))return;
       update(await call("film",{quote_id:r.quote_id,accept:true,...p}));
     }));
   }
   if(["starting","uncertain","working"].includes(r.state)){
     h.append(n("p","tiny",r.state==="working"?"Filming or saving. Check progress without paying again.":"The start has not been confirmed. Do not film again automatically."));
     h.append(btn("Check progress",async()=>update(await call("check",pay()))));
   }
   if(r.state==="done"){
     h.append(n("p",null,"Saved in My creations."));
     if(r.video_url){const v=n("video");v.src=r.video_url;v.controls=true;v.playsInline=true;v.style.maxWidth="100%";h.append(v);}
   }
   if(["done","failed","cancelled"].includes(r.state)){
     if(r.state==="failed")h.append(n("p","tiny","Filming did not finish. Dream Cast filming credits were returned if held. Your own provider may have charged."));
     if(s.o.lockedRunId)h.append(btn("Finish this activity",async()=>s.o.onTerminal?.()));else h.append(btn("Start a new project",async()=>{s.run=null;s.bytes=null;update(await call("status",{only_active:true}));}));
   }else{
     h.append(btn("Refresh project",async()=>{if(r.state==="working")update(await call("check",pay()));else if(r.state==="tts_starting"){try{update(await call("audio",s.bytes?{wav:s.bytes}:{}));s.bytes=null;}catch{update(await call("view"));}}else update(await call("view"));}));
     if(r.can_cancel)h.append(btn("Cancel this project",async()=>{if(!root.confirm("Cancel this project? Any external account may already have been charged. A new project requires fresh approval."))return;update(await call("cancel",{accept:true}));s.bytes=null;}));
   }
 }
 s.draw=draw;
 void call(o.lockedRunId?"view":"status").then(update).catch(()=>{s.loaded=true;s.draw();});
}
root.DCVoiceUI={mount,supportsLinked:true};
})(globalThis);
