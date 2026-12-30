// 🎙️ Voiceover for a video that is already filmed (Dec 28 2026): record the words in her saved voice, listen, then put them over the video.
// The film's own sound stays, quieter. Joining happens in this browser and is free; the recording uses the member's own voice key.
(function(root){
"use strict";
const n=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;};
const words=t=>String(t||"").trim().split(/\s+/).filter(Boolean).length;
// o: {host,star,film,seconds,getScript,setScript,writeScript,chooseVoice,getKey,setKey,join,keep,still}
function mount(o){
 let busy=false,note="",wav=null,secs=0,audioUrl="",done=null;
 const live=()=>o.host.isConnected&&o.still();
 const MAX=Math.floor(((o.seconds||15)-.7)*2.6);
 async function act(fn){if(busy||!live())return;busy=true;note="";draw();try{await fn();}catch(e){console.log("voiceover",e);note=String(e?.message||"That didn't work. Your video is safe.");}finally{busy=false;if(live())draw();}}
 const btn=(t,fn,main)=>{const b=n("button",main?"btn":"btn ghost",t);b.type="button";b.disabled=busy;b.onclick=fn;return b;};
 const drop=()=>{if(audioUrl)URL.revokeObjectURL(audioUrl);wav=null;secs=0;audioUrl="";};
 const say=t=>{note=t;const s=o.host.querySelector("[role=status]");if(s)s.textContent=t;};
 function draw(){
  const h=o.host;h.replaceChildren();h.append(n("h2",null,"🎙️ Add "+o.star.name+"’s voice"));
  const st=n("p","tiny",note);st.setAttribute("role","status");
  if(done){const v=n("video");v.controls=true;v.playsInline=true;v.src=done.url;h.append(n("p","tiny","Listen with the sound on."),v,st);const r=n("div","rd-btns");r.append(btn("⬇ Save my video with her voice",e=>done.save(e.currentTarget),true),btn("Change the words",()=>{done=null;note="";draw();}));h.append(r);return;}
  h.append(n("p","tiny","You hear "+o.star.name+" while the video plays. The lips don't move to the words, and every shot stays the same."));
  const box=n("textarea");box.rows=4;box.maxLength=600;box.value=o.getScript();box.disabled=busy;box.style.width="100%";box.setAttribute("aria-label","What "+o.star.name+" says over the video");box.placeholder="What should "+o.star.name+" say over this video?";
  const count=n("p","tiny"),tell=()=>{const c=words(box.value);count.textContent=c+" words. Aim for "+Math.round(MAX*.65)+" to "+MAX+" so it fits.";};tell();
  box.oninput=()=>{o.setScript(box.value);tell();if(wav){drop();const a=h.querySelector("[data-heard]");if(a)a.remove();}};h.append(box,count);
  const r=n("div","rd-btns");h.append(r);r.append(btn("✍️ Write it for me",()=>act(async()=>{say("Writing…");const m=await o.writeScript(MAX);if(!live())return;const claim=o.validateWords?.(m);if(claim)throw Error(claim);drop();o.setScript(m);note="Read it and change anything you like.";})));
  if(o.copyPrompt){
   const copy=(label,make)=>{const b=btn(label,async()=>{if(!live())return;const value=make();if(!value){say("Write the words first.");return;}try{await root.navigator.clipboard.writeText(value);if(live())say("Copied ✓");}catch{if(live())say("Couldn't copy. Select and copy your script.");}});r.append(b);};
   copy("Copy script",()=>o.getScript().trim());copy("Copy video prompt",()=>o.getScript().trim()?o.copyPrompt(o.getScript().trim()):"");
  }
  const v=o.star.voice;
  if(!v){r.append(btn("Choose "+o.star.name+"’s voice",()=>o.chooseVoice(()=>{if(live())draw();}),true));h.append(st);return;}
  if(!o.getKey(v)){h.append(o.keySetup(v,()=>{if(live())draw();}),st);return;}
  r.append(btn(wav?"Record it again":"🎙️ Record "+o.star.name+"’s voice",()=>act(async()=>{
   const t=o.getScript().trim(),c=words(t);if(c<3)throw Error("Write what "+o.star.name+" says first.");if(c>MAX+6)throw Error("That's "+c+" words, too long for this video. Cut it to about "+MAX+".");
   const claim=o.validateWords?.(t);if(claim)throw Error(claim);
   drop();say("Recording…");const b=await root.DCVoiceAudio.synthesize(v,t,o.getKey(v));if(!live())return;
   const raw=Uint8Array.from(atob(b),x=>x.charCodeAt(0));secs=(raw.length-44)/48000;wav=new Blob([raw],{type:"audio/wav"});audioUrl=URL.createObjectURL(wav);
   note=secs>(o.seconds||15)-.3?"The recording is "+Math.round(secs)+" seconds and the video is "+Math.round(o.seconds||15)+". Shorten the words and record it again.":"Listen to it first. If you like it, add it to the video.";
  }),!wav));
  if(wav){const a=n("div");a.dataset.heard="1";const p=n("audio");p.controls=true;p.src=audioUrl;p.style.width="100%";a.append(p);
   if(secs<=(o.seconds||15)-.3)a.append(btn("✨ Put it on my video · free",()=>act(async()=>{const out=await o.join(wav,say);if(!live())return;const kept=await o.keep(out,o.getScript().trim()).catch(e=>{console.log("keep voiceover",e);return null;});done={url:out.url,save:kept?.save||out.save};note=kept?"It's in My creations too ✓ Your video without the voice is still there.":"We couldn't keep a copy, so save it now with the button.";}),true));h.append(a);}
  h.append(n("p","tiny","Recording uses your own "+(v.provider==="eleven"?"ElevenLabs":"Google")+" voice account, which may charge. No Molew Studio credits."),st);
 }
 draw();
}
root.DCVoiceover={mount,words};
})(globalThis);

