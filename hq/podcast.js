// 🎙️ PODCAST REEL (Dec 21 2026): her character sits at a podcast microphone and really talks.
// Two ways in: type a topic and the script gets written, or bring your own words, which are said exactly as typed.
// One podcast picture, then takes of up to 15 seconds that all start from it, joined here in her browser.
// Uses the Studio's own helpers from index.html: el, mkRun, vdJoin, filmMany, clipCents, reelSave, reelShow, ugcCall, copyText, toast, mkErr.
(function(){
const SETS=[["lamp","🛋️ Cozy lamps","a cozy podcast studio with a wood table, warm lamps, a bookshelf and a leather chair"],["green","🌿 Dark green","a dark green podcast studio with acoustic panels, one brass lamp and a wood table"],["brick","🧱 Brick loft","a loft podcast studio with a brick wall, tall plants, big windows and a wood table"],["pink","🌸 Soft pink","a soft pink podcast studio with a white table, a cream chair and fresh flowers"],["night","🌃 City night","a podcast studio high up at night with city lights blurred behind the window and a black table"],["faith","🕊️ Quiet morning","a calm cream podcast corner in morning light with a wood table, one candle and a closed book"]];
const KINDS=[["tip","💡 A tip"],["story","📖 A story"],["hot","🔥 My opinion"],["pep","💪 Encouragement"],["faith","🙏 Faith"],["qa","❓ Answer a question"]];
const LONG=[[1,"About 15 seconds"],[2,"About 30 seconds"],[3,"About 45 seconds"]];
const RATE=2.4, MOST=36, MAXW=108; // words a second, words in one take, words in one reel
const pod=window.pod={ way:"topic", topic:"", own:"", kind:"tip", takes:2, set:"lamp", setText:"", wear:"", accent:"", feel:"", words:true, plan:null, hook:0, hero:null, busy:false, done:false, begun:0 };
// begun: when this version was started. The picture can be used again, so an older video of it must not count as this one's.
const podNew=()=>{ pod.done=false; pod.begun=Date.now(); };
const wc=t=>String(t||"").trim().split(/\s+/).filter(Boolean).length;
const secs=t=>Math.max(4,Math.min(15,Math.ceil(wc(t)/RATE)+1));
// Her own words, cut into takes at the ends of sentences. Not one word is changed, added or dropped.
function cut(text){
  const W=String(text||"").trim().split(/\s+/).filter(Boolean); if(!W.length) return [];
  let bits=[], one=[]; W.forEach(w=>{ one.push(w); if(/[.!?…]["”’')\]]*$/.test(w)){ bits.push(one.join(" ")); one=[]; } }); if(one.length) bits.push(one.join(" ")); // whole words only, so 4.5 and $3.99 stay whole
  bits=bits.flatMap(b=>{ if(wc(b)<=MOST) return [b]; const w=b.split(" "), out=[]; while(w.length>MOST){ let n=MOST; for(let i=MOST;i>MOST/2;i--) if(/[,;:]$/.test(w[i-1])){ n=i; break; } out.push(w.splice(0,n).join(" ")); } if(w.length) out.push(w.join(" ")); return out; });
  const fits=(a,b)=>wc(a)+wc(b)<=MOST && (a+" "+b).length<=390;
  const out=[]; bits.forEach(b=>{ const l=out.length-1; if(l>=0 && fits(out[l],b)) out[l]+=" "+b; else out.push(b); });
  // A tiny last take sounds cut off: move words over from the one before it.
  if(out.length>1 && wc(out[out.length-1])<6){ const a=out[out.length-2].split(" "), b=out[out.length-1].split(" "), n=Math.max(0,Math.floor((a.length-b.length)/2)); out[out.length-2]=a.slice(0,a.length-n).join(" "); out[out.length-1]=[...a.slice(a.length-n),...b].join(" "); }
  return out; }
window.podCut=cut; window.podSecs=secs;
const setNow=()=>pod.setText.trim()||(SETS.find(s=>s[0]===pod.set)||SETS[0])[2];
const box$=(t,cls)=>{ const x=el("textarea"); x.style.cssText="width:100%;box-sizing:border-box;border-radius:10px;padding:8px;font:inherit"; if(t) x.setAttribute("aria-label",t); if(cls) x.className=cls; return x; };
const pills=(host,list,now,set)=>{ const c=el("div","chips sb-chips"); list.forEach(([k,t])=>{ const b=el("button","chip",t); b.type="button"; b.setAttribute("aria-pressed",String(now()===k)); b.onclick=()=>{ set(k); [...c.children].forEach(q=>q.setAttribute("aria-pressed",String(q===b))); }; c.append(b); }); host.append(c); return c; };
const initialPodcast={...pod};
function podDraw(box){
  if(pod.owner!==me?.id) Object.assign(pod,initialPodcast,{owner:me?.id,star:"",filming:false});
  { const w=$("qpWrap"); if(w) w.hidden=true; }
  box.append(el("h2",null,"🎙️ Podcast reel"), el("p","tiny","Your character hosts the show and really talks. Give a topic and we write the script, or bring your own words."));
  const star=scWho, ready=star&&star.sheet_path, man=!!(star&&isMan(star.lock||"")), she=man?"he":"she", her=man?"his":"her", step=t=>box.append(el("h3","sb-step",t));
  // A new star means a new picture: the old one shows somebody else.
  if(pod.star!==(star?star.id:"")){ pod.star=star?star.id:""; pod.hero=null; }
  const who=el("p","tiny"); who.style.fontWeight="700"; who.textContent=ready?"Your host: "+star.name+" (change who at the top of this page)":star?star.name+" needs a character sheet first. Finish it in My cast, or pick someone else at the top.":"Pick your host at the top of this page."; box.append(who);
  if(star && isToon(star.lock)){ box.append(el("p",null,"Podcast reels are for grown-up characters. Pick one at the top.")); return; }
  step("1. What will "+(man?"he":"she")+" say?");
  const wy=el("div","sb-wear"); [["topic","✍️ Write it for me","Type a topic. We write the script, free."],["own","🗣️ My own words","Type or paste it. It's said exactly the way you wrote it."]].forEach(([k,t,sub])=>{ const b=el("button","sb-wopt"); b.type="button"; b.setAttribute("aria-pressed",String(pod.way===k)); b.append(el("b",null,t),el("small",null,sub)); b.onclick=()=>{ if(pod.way===k) return; pod.way=k; pod.plan=null; sbDraw(); }; wy.append(b); }); box.append(wy);
  if(pod.way==="topic"){
    const t=box$("The topic"); t.rows=3; t.maxLength=1200; t.value=pod.topic; t.style.marginTop="10px"; t.placeholder="Like: why most people quit right before it works"; t.oninput=()=>{ pod.topic=t.value; podNew(); }; box.append(t);
    pills(box,KINDS,()=>pod.kind,k=>{ pod.kind=k; }); pills(box,LONG,()=>pod.takes,k=>{ pod.takes=k; });
  } else {
    const t=box$("Your own words"), n=el("p","tiny"); t.rows=6; t.maxLength=1200; t.value=pod.own; t.style.marginTop="10px"; t.placeholder="Type it the way you'd say it out loud."; const count=()=>{ const c=wc(t.value), L=cut(t.value); n.textContent=!c?"Up to "+MAXW+" words, about 45 seconds.":c>MAXW?c+" words. That's "+(c-MAXW)+" too many for one reel. Trim it, or make two reels.":c+" words · about "+L.reduce((a,x)=>a+secs(x),0)+" seconds · "+L.length+" take"+(L.length>1?"s":""); };
    t.oninput=()=>{ pod.own=t.value; podNew(); count(); }; count(); box.append(t,n); }
  step("2. The set");
  const sc=pills(box,SETS,()=>pod.setText.trim()?"":pod.set,k=>{ pod.set=k; pod.setText=""; own.value=""; });
  const own=el("input"); own.type="text"; own.maxLength=240; own.value=pod.setText; own.placeholder="Or describe your own set"; own.setAttribute("aria-label","Your own set"); own.style.cssText="width:100%;margin-top:6px"; own.oninput=()=>{ pod.setText=own.value; [...sc.children].forEach((b,i)=>b.setAttribute("aria-pressed",String(!own.value.trim()&&SETS[i][0]===pod.set))); }; box.append(own);
  const mo=el("details","ugc-fold"); mo.open=!!pod.more; mo.ontoggle=()=>{ pod.more=mo.open; }; mo.append(el("summary",null,"⚙️ Outfit and voice (optional)"));
  [["The outfit","wear","Like: cream blazer and gold hoops. Or leave it and we pick."],["The accent","accent","Like: American, British, Ghanaian, Nigerian. Or leave it."],["The feeling","feel","Like: calm and wise, or funny and fast. Or leave it."]].forEach(([t,k,ph])=>{ const i=el("input"); i.type="text"; i.maxLength=k==="wear"?200:60; i.value=pod[k]; i.placeholder=ph; i.setAttribute("aria-label",t); i.style.width="100%"; i.oninput=()=>{ pod[k]=i.value; }; mo.append(el("b",null,t),i); }); box.append(mo);
  const go=el("button","btn",pod.way==="topic"?"✨ Write my script · free":"Use my words →"), say=el("span","tiny"), row=el("div","sb-row"); go.id="podPrepare"; go.type="button"; go.style.marginTop="12px"; say.style.marginLeft="8px"; say.setAttribute("aria-live","polite");
  const show=()=>{ rememberPodcast(); if(sbS.mode!=="podcast") return; sbDraw(); setTimeout(()=>{ const p=$("podPlan"); if(p) p.scrollIntoView({behavior:"smooth",block:"start"}); },50); };
  go.onclick=async()=>{ if(pod.busy) return;
    if(pod.way==="own"){ const c=wc(pod.own); if(c<3){ toast("Type a little more first."); return; } if(c>MAXW){ toast("That's too long for one reel. Trim it to "+MAXW+" words."); return; }
      pod.plan={ mine:true, title:"My podcast reel", hooks:[], takes:cut(pod.own).map(line=>({ line, beats:[] })), voice:{ accent:pod.accent, tone:pod.feel||"warm and natural", pace:"relaxed, conversational", emotion:"" }, caption:"", hashtags:[] }; pod.hook=0; podNew(); show(); return; }
    if(pod.topic.trim().length<3){ toast("Type your topic first."); return; }
    pod.busy=true; go.disabled=true; say.textContent="Writing your script… (about 20 seconds)"; const way=pod.way, id=pod.star, owner=pod.owner, topic=pod.topic; let r=null;
    try{ r=await ugcCall({ podcast:true, topic:pod.topic, style:pod.kind, takes:pod.takes, star:star?star.name:"", man, accent:pod.accent, words:true }); }catch(e){ console.log(e); }
    pod.busy=false; go.disabled=false; say.textContent=""; if(pod.way!==way || pod.star!==id || owner!==me?.id || topic!==pod.topic) return;
    if(!r||!r.ok){ mkErr((r&&r.error)||"Couldn't write it. Tap again."); return; } pod.plan=r.plan; podNew(); if(pod.feel) pod.plan.voice.tone=pod.feel; pod.hook=0; show(); };
  row.append(go,say); box.append(row); if(pod.plan) planDraw(box,{ star, ready, man, she, her });
}
function planDraw(box,{ star, ready, man, she, her }){
  const P=pod.plan, w=el("div","sb-card"), sub=t=>{ const b=el("b",null,t); b.style.cssText="display:block;margin-top:16px"; w.append(b); }; w.id="podPlan"; w.style.marginTop="14px"; w.append(el("h3",null,"🎙️ "+P.title));
  // The script. Everything can be changed before filming.
  if(P.hooks.length){ sub("Pick the first line"); P.hooks.forEach((h,i)=>{ const l=el("label","cb-check"), r=el("input"); r.type="radio"; r.name="podHook"; r.checked=i===pod.hook; r.onchange=()=>{ pod.hook=i; filmDraw(); }; l.append(r," “"+h+"”"); w.append(l); }); }
  const said=()=>P.takes.map((t,i)=>(i===0&&P.hooks[pod.hook]?P.hooks[pod.hook].replace(/([^.!?…])$/,"$1.")+" ":"")+t.line.trim());
  sub(P.takes.length>1?"The script, in "+P.takes.length+" takes":"The script"); if(P.mine) w.append(el("p","tiny","These are your exact words. We only split them where you'd take a breath."));
  P.takes.forEach((t,i)=>{ const x=box$("Take "+(i+1)); x.rows=3; x.maxLength=390; x.value=t.line; x.style.marginTop="6px"; x.oninput=()=>{ t.line=x.value; t.beats=[]; filmDraw(); }; w.append(x); }); // beats belong to the old words
  // The one podcast picture.
  sub("The podcast picture"); w.append(el("p","tiny","Every take starts from this picture, so the face, outfit and set stay the same."));
  const hb=el("button","btn"), hout=el("div"); hb.type="button"; hout.id="podHero";
  const scene=()=>"SCENE: "+setNow().replace(/[.\s]+$/,"")+". One plain black podcast microphone on an arm stands on the table, a little below and to the side of the mouth. No other people.\nACTION: the character is the podcast host, seated at the table, turned to the camera, relaxed shoulders, hands resting near the microphone, about to speak, a warm lively expression.\nOUTFIT: "+(pod.wear.trim()||"a stylish, polished smart-casual outfit that suits a podcast host")+".\nFraming for a talking video: from the waist up, centered, room above the head, the face large and clear, nothing in front of the mouth, no headphones.";
  const lab=()=>{ hb.textContent=(pod.hero?"↻ Make a new picture":"✨ Make the podcast picture")+" · about 2¢"; };
  const pic=extra=>mkRun({ mode:"scene", character_id:star.id, title:"Podcast reel · "+P.title, scene:scene(), category:"Podcast reel", quiet:true, ...extra.body }, extra.say);
  const heroDraw=()=>{ lab(); hout.innerHTML=""; if(!pod.hero) return; const im=el("img","mk-img"); im.src=pod.hero.url; im.alt="Your podcast picture"; im.style.cssText="max-width:min(100%,260px);border-radius:14px;display:block;margin-top:8px"; hout.append(im);
    const r=el("div","sb-row"), i=el("input"), b=el("button","btn ghost","🔧 Fix only that · about 2¢"); r.style.marginTop="8px"; i.type="text"; i.maxLength=200; i.placeholder="One thing off? Like: move the microphone lower"; i.setAttribute("aria-label","One thing to fix"); i.style.cssText="flex:1;min-width:200px"; b.type="button";
    b.onclick=async()=>{ const f=i.value.trim(); if(!f){ toast("Say the one thing to change."); i.focus(); return; } b.disabled=true; let jid=null; const id=star.id, g=await pic({ body:{ fix:f, source_job:pod.hero.job, onjob:j=>{ jid=j; } }, say:x=>{ b.textContent=x||"🔧 Fix only that · about 2¢"; } }); b.disabled=false; b.textContent="🔧 Fix only that · about 2¢"; if(!g||!g.url||pod.star!==id) return; pod.hero={ url:g.url, shoot_id:g.shoot_id, job:jid||g.job_id }; pod.done=false; rememberPodcast(); heroDraw(); filmDraw(); toast("Fixed ✓ Only that changed"); };
    r.append(i,b); hout.append(r); };
  hb.onclick=async()=>{ if(!ready){ toast("Pick your host (with a character sheet) at the top."); return; } hb.disabled=true; let jid=null; const id=star.id, g=await pic({ body:{ onjob:j=>{ jid=j; } }, say:x=>{ if(x) hb.textContent=x; else lab(); } }); hb.disabled=false; lab(); if(!g||!g.url||pod.star!==id) return; pod.hero={ url:g.url, shoot_id:g.shoot_id, job:jid||g.job_id }; pod.done=false; rememberPodcast(); heroDraw(); filmDraw(); };
  const estimate=el("p","pv-price"); w.append(estimate,hb,hout);
  // Film it.
  sub("Film it"); const voiceBox=el("div"), fbox=el("div"), done=el("div"); w.append(voiceBox,fbox,done);
  const voiceMount=()=>{ if(!star||!ready) return; const owner=me?.id, id=star.id;
    const load=window.DCVoiceUI&&window.DCVoiceAudio?Promise.resolve():Promise.all([readyAdd("world/voice-audio.js"),readyAdd("world/voice-ui.js")]);
    load.then(()=>{ if(me?.id!==owner||scWho?.id!==id||!voiceBox.isConnected) return;
      window.DCVoiceUI?.mount({host:voiceBox,owner,character:star,client:sb,still:()=>me?.id===owner&&scWho?.id===id,
        getPortrait:()=>pod.hero?.shoot_id||null,getScript:()=>said().join(" "),
        chooseVoice:()=>vcOpen(star,()=>sbDraw()),getVoiceKey:v=>v.provider==="eleven"?elKeyGet():vcKeyGet(),setVoiceKey:(v,k)=>v.provider==="eleven"?elKeySet(k):vcKeySet(k),
        getPayment:()=>walPays()?{payment:"credits"}:{payment:"key",key:kieKeyGet()}});
    }).catch(()=>{}); };
  // Native speech remains a separate existing route, never a fallback for My Voice.
  const money=c=>c>=100?"$"+(c/100).toFixed(2):c+"¢";
  const bodies=()=>said().map((line,i)=>({ mode:"move", shoot_id:pod.hero.shoot_id, character_id:star.id, title:"Podcast reel · "+P.title+(P.takes.length>1?" · take "+(i+1):""), engine:"seedance_sound", seconds:secs(line), motion:"The person talks into the microphone.", talk:{ line, set:"podcast", voice:P.voice, beats:P.takes[i].beats||[] } }));
  MolewPortable.mount(w,async()=>({title:P.title,pictures:[{label:"Podcast picture",picture:scene()}],clips:said().map((line,i)=>({label:"Take "+(i+1),seconds:secs(line),start:"Podcast picture",video:DC_CREATIVE.realismPrompt("Vertical 9:16, same person and podcast set. Speak exactly: "+line+". Voice: "+JSON.stringify(P.voice||{})+". Performance: "+JSON.stringify(P.takes[i].beats||[])+". Keep the microphone clear of the mouth.",true)})),refs:await portableRefs(star,null,[{label:"Podcast picture",url:pod.hero?.url}])}),portableOptions(P.title,star,()=>w.isConnected&&scWho?.id===star.id&&!pod.filming));
  const filmDraw=()=>{
    voiceMount();
    // The page can redraw while takes are being made or joined. She still sees how it's going, and the button comes back when it ends.
    if(pod.filming){ fbox.innerHTML=""; const z=el("p","tiny",pod.said||"Working on your podcast reel…"); z.id="podSay"; z.setAttribute("role","status"); fbox.append(z); return; }
    const filming=said().reduce((total,line)=>total+clipCents({seconds:secs(line)}),0);
    estimate.textContent="Script free · About "+money(filming+2)+" for one picture and filming. Retakes extra. You approve each paid step.";
     fbox.innerHTML=""; if(!pod.hero){ fbox.append(el("p","tiny","Make the podcast picture first. When you like it, filming starts from it.")); return; }
    const L=said(), bad=L.findIndex(x=>wc(x)<3), long=L.findIndex(x=>wc(x)>MOST+6||x.length>390); if(bad>=0||long>=0){ fbox.append(el("p","tiny",bad>=0?"Take "+(bad+1)+" needs at least 3 words.":"Take "+(long+1)+" is too long for 15 seconds. Trim it a little.")); return; }
    const B=bodies(), cost=B.reduce((a,b)=>a+clipCents(b),0), kept=takesKept(B), b=el("button","btn",kept?"🎬 Finish my podcast reel · already filmed":"🎬 Film my podcast reel · about "+money(cost)), fs=el("p","tiny",pod.echo||""); pod.echo=""; fs.id="podSay"; b.type="button"; b.id="podFilm"; fs.setAttribute("aria-live","polite");
    const tell=t=>{ pod.said=t; ($("podSay")||fs).textContent=t; };
    b.onclick=async()=>{ if(!ready||pod.filming) return; pod.filming=true; pod.said=""; b.disabled=true; w.querySelectorAll("textarea,input,button").forEach(x=>{ if(!done.contains(x)) x.disabled=true; }); const free=()=>{ pod.filming=false; w.querySelectorAll("textarea,input,button").forEach(x=>{ x.disabled=false; }); if(!w.isConnected&&curPane==="scenes"&&sbS.mode==="podcast"){ pod.echo=pod.said; sbDraw(); } };
      try{ const got=await filmMany(B,"Film "+B.length+" podcast take"+(B.length>1?"s and join them":"")+" (about "+B.reduce((a,x)=>a+x.seconds,0)+" seconds)",clipCents,star.name,tell);
        if(!got) return; if(got.some(u=>!u)){ tell("One take didn't finish. The ones that worked are kept, so tap Film again and only the missing one is filmed."); return; }
        done.innerHTML=""; const name="Podcast reel · "+star.name;
        if(got.length===1){ reelShow(done,{ url:got[0] },name); tell("✓ Saved in My creations, on the podcast picture's card."); toast("Your podcast reel is ready 🎙️"); takesForget(B); if(await clipSaved(pod.hero&&pod.hero.shoot_id)) projectDone("podcast",pod); return; }
        let rr; try{ rr=await vdJoin(got,tell,{ punch:true }); }catch(e){ console.log(e); takesFresh(B); b.textContent="🎬 Try joining again · free"; tell("Your takes are saved, but joining them didn't work this time. Nothing needs to be filmed or paid for again. Close your other apps, then tap Try joining again on this same device."); return; }
        reelShow(done,rr,name); tell("Saving it to My creations…"); try{ await reelSave(rr,name+" · "+P.title,"podcast",star.id,B[0].shoot_id); tell("✓ Saved in My creations, under Finished videos."); takesForget(B); projectDone("podcast",pod); toast("Your podcast reel is ready 🎙️"); }catch(e){ console.log(e); tell("Your reel is ready, but it didn't save to My creations. Tap Save video to keep it."); }
      } finally { free(); } };
    fbox.append(b,fs,el("p","tiny",(B.length>1?"Each take is filmed on its own, so the voice can change a little between them. One take sounds the most even. ":"")+"Turn on the AI label when you post.")); };
  heroDraw(); filmDraw();
  if(P.caption||P.hashtags?.length){ sub("Caption"); const c=box$("Caption"); c.rows=4; c.oninput=()=>P.editedCaption=c.value; c.value=P.editedCaption??((P.caption||"")+"\n\n"+(P.hashtags||[]).join(" ")).trim(); const b=el("button","btn ghost","Copy the caption"); b.type="button"; b.dataset.label="Copy the caption"; b.onclick=e=>copyText(c.value,e.currentTarget); w.append(c,b); }
  box.append(w); voiceMount();
}
window.podDraw=podDraw;
})();
