// Shared external-production panel. No generation, wallet, or provider credentials.
(function(root){
  "use strict";
  const text=x=>String(x??"").trim();
  function packetText(p){
    const part=(s,i)=>[i+1+". "+s.label,s.seconds?"Duration: "+s.seconds+" seconds":"",s.start?"Opening frame: "+s.start:"",s.end?"Ending frame: "+s.end:"",s.references?.length?"Attach in order: "+s.references.join("; "):"",s.picture?"PICTURE PROMPT:\n"+s.picture:"",s.video?"VIDEO PROMPT:\n"+s.video:""].filter(Boolean).join("\n");
    return [p.title,"Vertical 9:16. Use the approved identity and exact product references.",p.notes,p.pictures?.length?"PICTURES (make in this order)\n"+p.pictures.map(part).join("\n\n"):"",p.clips?.length?"VIDEO SHOTS (in order)\n"+p.clips.map(part).join("\n\n"):""].filter(Boolean).join("\n\n");
  }
  function validVideo(f){return !!f&&f.size>0&&f.size<=200*1024*1024&&/^(video\/(mp4|quicktime|webm))$/.test(f.type);}
  function open(p,o={}){
    const live=o.still||(()=>true), prior=document.activeElement, ov=el("div","vc-ov gpt-modal"), box=el("div","vc-box"), urls=[], controls=[];
    let busy=false,closed=false,result=null;
    const active=()=>!closed&&live();
    function button(label,fn,ghost=true){const b=el("button","btn"+(ghost?" ghost":""),label);b.type="button";b.onclick=fn;return b;}
    const close=()=>{if(busy)return;closed=true;urls.forEach(u=>URL.revokeObjectURL(u));if(result?.url)URL.revokeObjectURL(result.url);ov.remove();if(prior?.isConnected)prior.focus();};
    box.setAttribute("role","dialog");box.setAttribute("aria-modal","true");box.setAttribute("aria-label","Use your own video generator");ov.append(box);
    const status=el("p","tiny");status.setAttribute("role","status");
    box.append(el("h2",null,p.title),el("p",null,"Use any AI video tool. Copying prompts and downloading references uses no Molew generation credits. Your chosen tool may charge separately."),button("Close",close),status);
    const copy=(v,b)=>{if(active())copyText(v,b);};
    const all=button("Copy all prompts",()=>copy(packetText(p),all),false);
    const dl=button("Download video creation instructions",()=>{if(!active())return;const u=URL.createObjectURL(new Blob([packetText(p)],{type:"text/plain"}));urls.push(u);const a=document.createElement("a");a.href=u;a.download="molew-video-creation-instructions.txt";a.click();});
    box.append(all,dl);
    if(p.notes)box.append(el("p","tiny",p.notes));
    const files=el("div","row");for(const r of p.refs||[]){if(!r.url)continue;const a=el("a","btn ghost","Save "+r.label);a.href=r.url;a.download=r.label+".jpg";a.target="_blank";a.rel="noopener noreferrer";a.onclick=e=>{if(!active())e.preventDefault();};files.append(a);}box.append(files);
    const sections=(title,list,prop)=>{if(!list?.length)return;box.append(el("h3",null,title));list.forEach((s,i)=>{const c=el("div","rd-step");c.append(el("b",null,(i+1)+". "+s.label+(s.seconds?" · "+s.seconds+" sec":"")));if(s.start||s.end)c.append(el("p","tiny",[s.start?"Start: "+s.start:"",s.end?"End: "+s.end:""].filter(Boolean).join(" · ")));if(s.references?.length)c.append(el("p","tiny","Attach in order: "+s.references.join("; ")));const val=text(s[prop]);if(val){const t=el("textarea");t.readOnly=true;t.rows=4;t.value=val;t.style.width="100%";t.setAttribute("aria-label",s.label+" prompt");const b=button("Copy "+prop+" prompt",()=>copy(val,b));c.append(t,b);}box.append(c);});};
    sections("Picture prompts",p.pictures,"picture");sections("Video prompts",p.clips,"video");
    if(o.save){
      box.append(el("h3",null,"Bring back your video"),el("p","tiny","Import a finished MP4, MOV or WebM. If individual clip fields appear below, you can join those in order. Only the finished video is saved to My creations. Keep your originals until you have checked the result."));
      const rows=p.finishedOnly?[]:p.clips||[], inputs=[], file=(label)=>{const l=el("label",null,label+" "), f=el("input");f.type="file";f.accept="video/mp4,video/quicktime,video/webm";l.append(f);box.append(l);controls.push(f);return f;};
      const finished=file("Finished video");for(const s of rows)inputs.push(file(s.label));
      const preview=el("div");box.append(preview);
      const action=button("Preview my imported video",async()=>{
        if(!active()||busy)return;const f=finished.files?.[0], fs=inputs.map(i=>i.files?.[0]);
        if(f&&fs.some(Boolean)){status.textContent="Choose either a finished video or individual clips, not both.";return;}
        if(f?!validVideo(f):!fs.length||fs.some(x=>!validVideo(x))){status.textContent="Choose valid videos under 200 MB for every required clip.";return;}
        busy=true;[action,...controls].forEach(b=>b.disabled=true);preview.replaceChildren();
        try{if(result?.url)URL.revokeObjectURL(result.url);result=null;
          if(f||fs.length===1){const b=f||fs[0];result={url:URL.createObjectURL(b),ext:b.type==="video/quicktime"?"mov":b.type==="video/webm"?"webm":"mp4"};}
          else{const local=fs.map(b=>URL.createObjectURL(b));urls.push(...local);result=await o.join(local,t=>status.textContent=t);}
          if(!active()||!result?.url)throw Error("The video could not be assembled. Your files are safe.");
          const v=el("video");v.src=result.url;v.playsInline=true;v.controls=true;v.style.cssText="width:100%;max-height:420px";const save=button("Save to My creations",async()=>{if(busy||!active())return;busy=true;save.disabled=true;action.disabled=true;controls.forEach(b=>b.disabled=true);try{await o.save(result);status.textContent="Saved to My creations.";save.textContent="Saved ✓";}catch(e){status.textContent=e.message||"Could not save. Try again.";save.disabled=false;}finally{busy=false;action.disabled=false;controls.forEach(b=>b.disabled=false);}},false);preview.append(v,save);status.textContent="Watch the whole video before saving. Check sound, faces and products.";
        }catch(e){status.textContent=e.message||"Could not join the clips. Try again.";}finally{busy=false;[action,...controls].forEach(b=>b.disabled=false);}
      },false);box.append(action);
    }
    document.body.append(ov);all.focus();return ov;
  }
  function mount(host,build,opts={}){
    const b=el("button","btn ghost","Use my own video generator");b.type="button";const msg=el("p","tiny");msg.setAttribute("role","status");
    b.onclick=async()=>{if(b.disabled||opts.still&&!opts.still())return;b.disabled=true;msg.textContent="Preparing your prompts and references…";try{const p=await build();if(opts.still&&!opts.still())return;if(!p?.clips?.length)throw Error("Prepare the plan first.");msg.textContent="";open(p,opts);}catch(e){msg.textContent=e.message||"Could not open your prompts. Try again.";}finally{b.disabled=false;}};
    host.append(b,msg);return b;
  }
  root.MolewPortable={packetText,validVideo,open,mount};
})(typeof window!=="undefined"?window:globalThis);
