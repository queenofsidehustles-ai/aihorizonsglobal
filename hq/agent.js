// Dramatina the agent, on Home. The member says one sentence. Dramatina plans a whole Tap & Go reel (who, which video,
// which outfit, which product), shows the one price, and after one yes she makes the look, films the video with the
// character's face pictures on every step, checks the face, redoes it once for free if it drifted, and hands back the
// video with a caption. A mini series goes to Story Room with the idea filled in.
// Server side: studio-make actions agent_plan, agent_go, agent_check, agent_done, agent_fail (agent.ts). Host accounts only for now.
// Uses the Studio's own helpers from hq/index.html: el, sb, me, mkCall, mkRun, mkOk, mkErr, walOpen, walFmt, saveFile, goCreation, readyLoad, toast.
(function(){
const CSS=`.ag-box{margin:18px 0 6px}.ag-card{border-radius:20px;padding:20px;background:linear-gradient(145deg,#2a1036,#4a1a4a);border:1px solid rgba(218,171,193,.5);color:#fff;box-shadow:0 20px 40px -20px rgba(64,21,61,.6)}
.ag-card h2{margin:0 0 4px;font-size:22px}.ag-card p{margin:6px 0}.ag-in{display:flex;gap:8px;margin-top:12px;align-items:stretch}.ag-in textarea{flex:1;min-height:58px;border-radius:14px;padding:12px;font:inherit;font-size:16px;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.08);color:#fff;resize:vertical}
.ag-in textarea::placeholder{color:rgba(255,255,255,.6)}.ag-btn{border:0;border-radius:14px;padding:12px 16px;font:inherit;font-weight:700;cursor:pointer;background:linear-gradient(135deg,#e255b4,#a843d6);color:#fff}.ag-btn.ghost{background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.35)}.ag-btn:disabled{opacity:.55;cursor:default}
.ag-chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.ag-chip{border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.08);color:#fff;border-radius:999px;padding:7px 12px;font:inherit;font-size:14px;cursor:pointer}
.ag-star{font:inherit;font-size:15px;padding:6px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.12);color:inherit;max-width:100%}.ag-star option{color:#222}.ag-topic{width:100%;box-sizing:border-box;font:inherit;font-weight:400;font-size:16px;padding:8px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.12);color:#fff}
.ag-say{background:rgba(255,255,255,.1);border-radius:14px;padding:12px 14px;margin-top:12px;line-height:1.45}.ag-say b{color:#ffd1ee}.ag-plan{display:grid;grid-template-columns:auto 1fr;gap:6px 12px;margin-top:10px;font-size:15px}.ag-plan dt{opacity:.75}.ag-plan dd{margin:0;font-weight:600}
.ag-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.ag-steps{list-style:none;padding:0;margin:12px 0 0}.ag-steps li{padding:4px 0;opacity:.6}.ag-steps li.now{opacity:1;font-weight:700}.ag-steps li.ok{opacity:.9}.ag-steps li.ok::before{content:"✓ "}
.ag-vid{width:100%;max-width:320px;border-radius:14px;margin-top:12px;background:#000}.ag-cap{white-space:pre-wrap;background:rgba(0,0,0,.25);border-radius:12px;padding:10px 12px;margin-top:8px;font-size:15px}.ag-tiny{font-size:13px;opacity:.8}.ag-fit{display:flex;gap:12px;align-items:center;margin-top:10px}.ag-fit img{width:84px;height:110px;object-fit:cover;border-radius:12px;background:#fff}.ag-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px;max-height:360px;overflow:auto;margin-top:10px;padding:2px}.ag-cl{border:2px solid transparent;border-radius:12px;background:rgba(255,255,255,.08);color:#fff;padding:4px;cursor:pointer;font:inherit;font-size:12px;text-align:left}.ag-cl[aria-pressed="true"]{border-color:#ff9fd8}.ag-cl img{width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:9px;display:block;background:#fff}.ag-cl span{display:block;padding:4px 2px 0;line-height:1.2}.ag-prod{width:56px;height:56px;object-fit:cover;border-radius:10px;vertical-align:middle;margin-right:8px}`;
const IDEAS=["Find this week's top fashion product and make a fit check reel","Put my character in a cozy kitchen with my product","Make a get-ready-with-me reel for a night out","Start a 3-episode romance drama set in Accra with my characters"];
let box=null, hasChar=null, S={ step:"ask", text:"", run:null, plan:null, star:null, cast:[], product:null, price:150, say:"", stepAt:0, video:null, err:"", added:null, shop:false, asked:"", pick:[] };
// Product reels: the product is the star, so the shots are about it, not the template's story (Dec 19, 2026: a two-outfit template changed her lounge set halfway).
const SHOTS={ worn:["Full-length shot: she stands still facing the camera, hands relaxed and empty, while the camera slowly tilts from her shoes up to her smiling face so the whole outfit is seen.","Close-up: her hand rests on the fabric at her waist, showing its texture, color and details. She stays facing the camera.","She walks a few relaxed steps straight toward the camera, arms swinging naturally, the outfit moving as she walks.","The camera moves slowly to her side while she stands still, showing the outfit from a three-quarter angle. She keeps her face toward the camera.","Ending: she stands facing the camera with the whole outfit in view, smiles and gives a small nod."],
  held:["She holds the product up near her face, looks at it, then smiles at the camera.","Close-up: the product in her hands, label toward the camera, turning it slowly so every side is seen.","She uses the product the way it is meant to be used, clearly and naturally.","She enjoys the result, relaxed and happy, the product still in her hand or right beside her.","Ending: she holds the product next to her face, looks at the camera and smiles."] };
const STEPS=["Getting the outfit ready","Making the look","Filming the video","Checking the face","Wrapping up"];
const mk=(t,c,x)=>{ const e=document.createElement(t); if(c) e.className=c; if(x!=null) e.textContent=x; return e; };
const btn=(t,fn,ghost)=>{ const b=mk("button","ag-btn"+(ghost?" ghost":""),t); b.type="button"; b.onclick=fn; return b; };
const keep=()=>{ try{ localStorage.setItem("dc_agent_"+me.id, JSON.stringify({ run:S.run, at:Date.now() })); }catch(e){} };
const forget=()=>{ try{ localStorage.removeItem("dc_agent_"+me.id); }catch(e){} };
const busy=()=>S.step==="make";

// Where a video really happens, so "in a kitchen" finds a kitchen.
const ROOMS=["kitchen","bedroom","bathroom","living room","closet","podcast","garden","terrace","pool","gym","car","office","cafe","beach"];
const rooms=m=>{ const s=(m.settings||[]).map(x=>String(x).toLowerCase()); return ROOMS.filter(r=>s.length&&s.filter(x=>x.includes(r)).length>=s.length/2).join(","); };
async function catalog(){
  await readyLoad(); const R=window.READY, C=window.CLOSET||{ list:[] };
  // My World videos are filmed on their own page with a saved room, so Dramatina never offers one she can't film.
  const templates=R.list.filter(m=>!m.worldActivity).map(m=>({ id:m.id, t:m.t, c:m.c, d:String(m.d||"").slice(0,90), product:!!m.product, men:!!(m.men&&m.men.length), looks:(m.looks||m.wear||[]).length||1, ...(m.tr?{ film:true }:{}), ...(rooms(m)?{ room:rooms(m) }:{}) }));
  const closet=C.list.filter(q=>q.p).map(q=>({ id:q.id, t:q.t, g:q.g==="m"?"m":"w", tags:String(q.m||"").split("|")[1]||"" }));
  return { templates, closet };
}

function draw(){
  if(!box) return; box.innerHTML=""; const c=mk("div","ag-card"); box.append(c);
  // No character with a sheet yet: Start Here comes first, and Dramatina is only a teaser under it (Dec 19, 2026).
  if(hasChar===false){ c.append(mk("h2",null,"✨ Coming next: Dramatina makes your videos"), mk("p",null,"Once your character is ready, tell Dramatina one sentence and she makes the whole video for you.")); return; }
  const intro=mk("p","ag-tiny","One sentence. She picks the outfit, the video and the product, asks you once, then makes it with your character's face locked in.");
  c.append(mk("h2",null,"✨ Tell Dramatina what to make"), intro);
  if(S.step==="ask"||S.step==="think"){
    const w=mk("div","ag-in"), ta=mk("textarea"); ta.id="agText"; ta.maxLength=600; ta.placeholder="Example: Find this week's top fashion product and make Nova a fit check reel"; ta.value=S.text; ta.oninput=()=>{ S.text=ta.value; };
    ta.onkeydown=ev=>{ if(ev.key==="Enter"&&!ev.shiftKey){ ev.preventDefault(); send(); } };
    const go=btn(S.step==="think"?"Thinking…":"Send",()=>send()); go.disabled=S.step==="think"; w.append(ta);
    // The studio already puts its own 🎤 inside every text box, so there is no second mic button here.
    const fi=mk("input"); fi.type="file"; fi.accept="image/*"; fi.hidden=true; fi.onchange=()=>{ const f=fi.files&&fi.files[0]; if(f) addPhoto(f); fi.value=""; };
    const clip=btn(S.added==="busy"?"…":"📎",()=>fi.click(),true); clip.title="Add a product photo"; clip.setAttribute("aria-label","Add a product photo"); clip.disabled=S.added==="busy"; w.append(clip,fi);
    w.append(go); c.append(w);
    if(S.added&&S.added.id){ const t=mk("div","ag-say"); if(S.added.image){ const im=mk("img","ag-prod"); im.src=S.added.image; im.alt=""; t.append(im); } t.append("Product added ✓ Tell me what to make with it."); c.append(t); }
    const quiet=!S.text&&!S.say&&!S.err&&S.step==="ask"&&!S.open; if(quiet) intro.hidden=true; ta.rows=quiet?1:2; if(quiet) ta.style.minHeight="46px";
    ta.addEventListener("focus",()=>{ S.open=true; intro.hidden=false; const q=c.querySelector(".ag-chips"); if(q) q.hidden=false; });
    if(!S.text&&!S.asked){ const ch=mk("div","ag-chips"); ch.hidden=quiet; IDEAS.forEach(t=>{ const b=mk("button","ag-chip",t); b.type="button"; b.onclick=()=>{ S.text=t; draw(); const q=document.getElementById("agText"); if(q) q.focus(); }; ch.append(b); }); c.append(ch); }
    if(S.say) c.append(sayBox(S.say));
    // She asked who should star: tap a name, or choose from the whole cast. The request she already made is kept.
    if(S.step==="ask"&&S.asked&&S.say&&S.cast.length){
      if(S.pick.length) c.append(row(...S.pick.map(x=>btn("⭐ "+x.name,()=>send(x)))));
      const sel=mk("select","ag-star"); sel.setAttribute("aria-label","Choose who stars"); const no=mk("option",null,S.pick.length?"Someone else…":"Choose who stars…"); no.value=""; sel.append(no);
      [...S.cast].sort((a,b)=>a.name.localeCompare(b.name)).forEach(x=>{ const o=mk("option",null,x.name); o.value=x.id; sel.append(o); });
      sel.onchange=()=>{ const x=S.cast.find(q=>q.id===sel.value); if(x) send(x); }; c.append(row(sel));
    }
    if(S.step==="ask"&&S.asked&&S.say) c.append(mk("p","ag-tiny","Your request is saved: “"+S.asked+"”"), row(btn("Start over",reset,true)));
    if(S.err) c.append(mk("p","ag-tiny","⚠️ "+S.err));
    return;
  }
  if(S.step==="plan"){
    const p=S.plan, canTalk=!!(p.talk&&p.talk.id&&S.star&&p.kind!=="series"); if(canTalk&&S.how==null) S.how=p.talk.wanted?"talk":"none";
    c.append(sayBox(canTalk&&S.how==="talk"&&p.talk.say?p.talk.say:p.say));
    if(p.kind==="series"){
      const d=mk("dl","ag-plan"); d.append(mk("dt",null,"Series"), mk("dd",null,p.series_idea)); c.append(d, mk("p","ag-tiny","Story Room writes it with you. The writing is free; you see the price of each scene before it's made."));
      c.append(row(btn("📖 Open it in Story Room",series), btn("Change something",again,true))); return;
    }
    const m=(window.READY.list||[]).find(x=>x.id===p.template_id), q=p.closet_id&&window.readyMix.closetOf(p.closet_id), d=mk("dl","ag-plan");
    const add=(k,v)=>{ if(!v) return; d.append(mk("dt",null,k)); const dd=mk("dd"); if(v instanceof Node) dd.append(v); else dd.textContent=v; d.append(dd); };
    // Talking or no talking. Talking opens the My World page with the room and topic filled in; every price there has its own yes.
    if(canTalk){
      const w=mk("div","ag-row ag-how"); [["talk","🗣️ Talks to the camera"],["none","🎵 No talking"]].forEach(([k,t])=>{ const b=btn(t,()=>{ S.how=k; draw(); },S.how!==k); b.dataset.how=k; b.setAttribute("aria-pressed",String(S.how===k)); w.append(b); });
      c.append(mk("p","ag-tiny","How should "+S.star.name+" share this?"),w);
      if(S.how==="talk"){ talkCard(c,d,add); return; }
    }
    add("Type",p.mode==="product"?(p.wear?"Product reel · she wears it the whole time":"Product reel · it stays in her hands"):"Lifestyle reel");
    starRow(add);
    add("Video",m?m.e+" "+m.t+" · 15 seconds":p.template_id);
    if(S.product){ const s=mk("span"); if(S.product.image){ const im=mk("img","ag-prod"); im.src=S.product.image; im.alt=""; s.append(im); } s.append((S.product.hot?"Trending now: ":"")+S.product.title+(p.wear?" (worn)":"")); add("Product",s); }
    add("Caption",p.caption); c.append(d);
    // The outfit, with its picture, and the same Closet as the Tap & Go page. Picking another one changes the plan before anything is paid.
    const fit=mk("div","ag-fit"), thumb=id=>{ const o=window.readyMix.closetOf(id); return o&&o.p?String(o.p).replace(/^media\/closet\/(?!t\/)/,"media/closet/t/"):""; };
    if(q&&q.p){ const im=mk("img"); im.src=thumb(q.id); im.alt=q.t; im.onerror=()=>{ im.onerror=null; im.src=q.p; }; fit.append(im); }
    const ft=mk("div"); ft.append(mk("b",null,"Outfit: "), p.wear?"your product, the whole video":q?q.t+", from the Closet":"the video's own outfit"); fit.append(ft); c.append(fit);
    if(!p.wear){
      const sb2=btn(S.shop?"Close the Closet":"👗 Shop the Closet",()=>{ S.shop=!S.shop; draw(); },true); c.append(row(sb2));
      if(S.shop){
        const man=!!(S.star&&S.star.man), g=mk("div","ag-grid"), pick=id=>{ p.closet_id=id; S.shop=false; draw(); };
        const own=mk("button","ag-cl"); own.type="button"; own.setAttribute("aria-pressed",String(!p.closet_id)); own.append(mk("span",null,"🎬 The video's own outfit")); own.onclick=()=>pick(""); g.append(own);
        (window.CLOSET&&window.CLOSET.list||[]).filter(o=>o.p&&((o.g==="m")===man)).forEach(o=>{ const b=mk("button","ag-cl"); b.type="button"; b.setAttribute("aria-pressed",String(p.closet_id===o.id)); const im=mk("img"); im.loading="lazy"; im.src=thumb(o.id); im.alt=""; im.onerror=()=>{ im.onerror=null; im.src=o.p; }; b.append(im, mk("span",null,o.t)); b.onclick=()=>pick(o.id); g.append(b); });
        c.append(mk("p","ag-tiny","Tap the one you love. Looking is free."), g);
      }
    }
    c.append(row(btn("🎬 Yes, make it · "+walFmt(S.price)+" credits",go), btn("Change something",again,true)));
    c.append(mk("p","ag-tiny","One price covers the look, the 15-second video and one free redo if the face drifts. Nothing is spent until you tap yes."));
    return;
  }
  if(S.step==="make"){
    const ol=mk("ol","ag-steps"); STEPS.forEach((t,i)=>{ const li=mk("li",i<S.stepAt?"ok":i===S.stepAt?"now":"",t+(i===S.stepAt?"…":"")); ol.append(li); }); c.append(sayBox(S.say||"I'm on it. You can leave this page; I'll tell you when it's ready."), ol);
    c.append(mk("p","ag-tiny","The video takes about 3 to 6 minutes. It also saves to My creations.")); return;
  }
  if(S.step==="done"){
    const r=S.video; c.append(sayBox(S.say)); const v=mk("video","ag-vid"); v.controls=true; v.playsInline=true; v.preload="metadata"; v.src=r.url; c.append(v);
    if(S.plan&&S.plan.caption){ c.append(mk("p",null,"Your caption"), mk("div","ag-cap",S.plan.caption)); }
    const sv=btn("⬇ Save my video",()=>saveFile("ready:"+r.shoot_id, async()=>r.url, (S.plan&&S.plan.title)||"Dramatina video", true, sv));
    const cp=btn("📋 Copy caption",async()=>{ try{ await navigator.clipboard.writeText(S.plan.caption); toast("Caption copied"); }catch(e){ mkErr("Couldn't copy. Press and hold the caption to copy it."); } },true);
    c.append(row(sv,cp,btn("See it in My creations →",()=>goCreation(r.shoot_id),true),btn("✨ Make another",reset,true)));
    c.append(mk("p","ag-tiny","Before you post: turn on the AI label and add a sound in the app."+(S.product&&!S.plan.wear?" This is an ad with an AI character, so don't call it a customer review.":""))); return;
  }
}
// Starring: a dropdown of her whole cast, so she can change her mind before anything is paid (Dec 20 2026).
function starRow(add){
  if(S.cast&&S.cast.length>1){ const sel=mk("select","ag-star"); sel.setAttribute("aria-label","Who's starring"); [...S.cast].sort((a,b)=>a.name.localeCompare(b.name)).forEach(x=>{ const o=mk("option",null,x.name); o.value=x.id; if(S.star&&x.id===S.star.id) o.selected=true; sel.append(o); }); sel.onchange=()=>star(sel.value,sel); add("Starring",sel); }
  else add("Starring",S.star&&S.star.name);
}
function talkCard(c,d,add){
  const t=S.plan.talk; add("Type","Talking video · up to 30 seconds"); starRow(add); add("Where",t.place);
  const i=mk("textarea","ag-topic"); i.rows=2; i.maxLength=180; i.value=t.topic||""; i.placeholder="What should "+S.star.name+" talk about?"; i.setAttribute("aria-label","What to talk about"); i.oninput=()=>{ t.topic=i.value; }; add("Talking about",i); c.append(d);
  (t.need||[]).forEach(x=>c.append(mk("p","ag-tiny","👉 "+x)));
  c.append(row(btn("🗣️ Set up "+S.star.name+"'s talking video",talk),btn("Change something",again,true)));
  c.append(mk("p","ag-tiny","Next: check the words, hear the voice, then film. Opening it is free, and you see each price before you pay."));
}
// Nothing is made or charged here. The next page has its own yes for the picture, the recording and the film.
async function talk(){
  const t=S.plan.talk, x=S.star; if(!t||!x) return;
  try{ await readyLoad(); }catch(e){ mkErr("Couldn't open the talking videos. Refresh and try again."); return; }
  if(!(window.DCWorldActivities||[]).some(m=>m.id===t.id)){ // the video page checks her access and adds them itself
    mkErr("Talking videos aren't open on this account yet."); return; }
  window.DCTalk={ id:t.id, star:x.id, owner:me.id, slot:t.room, topic:String(t.topic||"").trim(), at:Date.now() };
  try{ localStorage.setItem("dc_ready_who_"+me.id,JSON.stringify(x.id)); }catch(e){} starPick.set(x); location.hash="#ready/"+t.id;
}
const row=(...b)=>{ const r=mk("div","ag-row"); r.append(...b); return r; };
function sayBox(t){ const d=mk("div","ag-say"); d.append(mk("b",null,"Dramatina: "), t); return d; }
// She picked someone else: the server saves it on the plan. A man needs a video made for men, and the Closet outfit goes if it was for the other side.
async function star(id,sel){
  const x=S.cast.find(c=>c.id===id); if(!x||!S.plan||(S.star&&S.star.id===id)) return;
  const p=S.plan, T=(window.READY&&window.READY.list)||[], m=T.find(t=>t.id===p.template_id), ok=t=>!!t&&(!x.man||!!(t.men&&t.men.length));
  let tid=p.template_id; if(!ok(m)){ const t=T.find(t=>ok(t)&&m&&t.c===m.c&&!!t.product===!!m.product)||T.find(t=>ok(t)&&!!t.product===!!(m&&m.product)); if(!t){ mkErr("I don't have a video that fits "+x.name+" yet. Pick someone else."); draw(); return; } tid=t.id; }
  const q=p.closet_id&&window.readyMix.closetOf(p.closet_id), cl=q&&((q.g==="m")!==!!x.man)?"":p.closet_id;
  sel.disabled=true; let r=null; try{ r=await mkCall({ action:"agent_star", run_id:S.run, character_id:id, template_id:tid, closet_id:cl||"" }); }catch(e){ r={ error:"Couldn't reach the studio. Tap again." }; }
  if(!r||r.error){ mkErr((r&&r.error)||"Couldn't change the star. Tap again."); draw(); return; }
  const typed=p.talk&&p.talk.topic; S.plan=r.plan; S.star=r.star; if(S.plan.talk&&typed) S.plan.talk.topic=typed; if(S.plan.talk) S.plan.talk.say=""; S.plan.say=x.name+" is starring now. Everything else stays the same."; keep(); draw(); toast("⭐ "+x.name+" is starring");
}
function reset(){ S={ step:"ask", text:"", run:null, plan:null, star:null, cast:[], product:null, price:S.price, say:"", stepAt:0, video:null, err:"", added:null, shop:false, asked:"", pick:[] }; forget(); draw(); }
function again(){ S.shop=false; S.step="ask"; S.say="Tell me what to change."; S.err=""; draw(); const q=document.getElementById("agText"); if(q) q.focus(); }

async function send(star){
  const chosen=star&&star.id?star:null, before=S.asked, t=chosen?chosen.name:(S.text||"").trim(); if((!before&&t.length<3)||!t||S.step==="think") return; /* a short answer like "Al" is fine */ const had={ say:S.say, pick:S.pick, cast:S.cast }; S.step="think"; S.err=""; S.say=""; draw();
  let r=null; try{ r=await mkCall({ action:"agent_plan", command:t.length<3?t+" please":t, ...(before?{ before }:{}), ...(chosen?{ star_id:chosen.id }:{}), catalog:await catalog(), ...(S.added&&S.added.id?{ new_product_id:S.added.id }:{}) }); }catch(e){ r={ error:"Couldn't reach the studio. Tap again." }; }
  if(!r||!r.ok){ S.step="ask"; Object.assign(S,had); S.err=(r&&r.error)||"Something went wrong. Tap again."; draw(); return; }
  S.how=null; S.plan=r.plan; S.run=r.run_id||null; S.star=r.star||null; S.cast=Array.isArray(r.cast)?r.cast:[]; S.product=r.product||null; S.price=r.price||S.price;
  if(r.plan.kind==="ask"){ S.step="ask"; S.say=r.plan.say; S.asked=before||t; S.pick=Array.isArray(r.pick)?r.pick:[]; S.text=""; if(r.no_chars){ draw(); const b=btn("🎭 Make a character",()=>{ location.hash="#builder"; }); box.querySelector(".ag-card").append(row(b)); return; } draw(); return; }
  if(before) S.text=before; S.asked=""; S.pick=[]; S.step="plan"; draw();
}
function series(){ const idea=S.plan.series_idea; try{ if(typeof sr!=="undefined"){ sr.cur=null; sr.idea=idea; if(typeof srDraftSave==="function") srDraftSave(); } }catch(e){} reset(); location.hash="#story"; setTimeout(()=>{ const ta=document.getElementById("srIdea"); if(ta&&!ta.value){ ta.value=idea; ta.dispatchEvent(new Event("input")); } },900); }

const step=(i,say)=>{ S.stepAt=i; if(say) S.say=say; if(box&&box.isConnected&&curPane==="home") draw(); };
async function go(){
  if(busy()) return; const p=S.plan, run=S.run;
  let g=null; try{ g=await mkCall({ action:"agent_go", run_id:run }); }catch(e){ g={ error:"Couldn't reach the studio. Tap again." }; }
  if(g&&g.nocredits){ walOpen("Dramatina's video is "+walFmt(S.price)+" credits."); return; }
  if(!g||!g.ok){ mkErr((g&&g.error)||"Something went wrong. Tap again."); return; }
  S.step="make"; S.say="I'm on it. You can leave this page; I'll tell you when it's ready."; keep(); step(0);
  try{
    await readyLoad(); const R=window.READY, X=window.readyMix, m=R.list.find(x=>x.id===p.template_id);
    if(!m) throw new Error("I couldn't find that video. Ask me again.");
    const { data:star }=await sb.from("characters").select("id,name,lock,sheet_path,face_path").eq("id",p.character_id).maybeSingle();
    if(!star||!star.sheet_path) throw new Error("That character needs a sheet first.");
    const x=X.tapMix(m,star), K=X.kinds(m,star), q=p.closet_id&&X.closetOf(p.closet_id);
    const h=await X.faces(star); // her face close-ups, sent with every step so the face stays hers
    step(1,"Dressing "+star.name+" now.");
    const looks=[];
    for(let i=0;i<K.length;i++){
      let outfit;
      if(p.wear&&g.product_id&&i===0) outfit={ outfit_product_id:g.product_id, outfit:(S.product&&S.product.title)||"the product" };
      else if(q&&i===0){ const pic=await X.closetClothes(q.id); outfit=pic?{ outfit_image:pic, outfit:q.w, ...X.placeOf(q) }:{ outfit:K[i][x.looks[i].n] }; }
      else outfit={ outfit:K[i][x.looks[i].n] };
      const r=await mkRun({ held:true, mode:"outfit", character_id:star.id, faces:h, quiet:true, run_id:run, by:"dramatina", color:"", ...outfit }, null);
      if(!r||!r.url) throw new Error("The look didn't come out. Your credits are safe.");
      looks.push(r.job_id);
    }
    const film=async()=>mkRun({ held:true, mode:"ready", character_id:star.id, quiet:true, looks, faces:h, place:X.scene(m,x), shots:p.mode==="product"?SHOTS[p.wear?"worn":"held"]:X.shots(m,x), sounds:m.s, title:p.title||m.t, moment:m.id, run_id:run, by:"dramatina", ...(m.product&&g.product_id&&!p.wear?{ product_id:g.product_id }:{}) },
      t=>{ const s=/(\d+)s/.exec(t||""); if(s){ S.say="Filming… "+Math.floor(s[1]/60)+":"+String(s[1]%60).padStart(2,"0"); if(box&&box.isConnected&&curPane==="home") draw(); } });
    step(2,"Filming "+m.t+" with "+star.name+".");
    let v=await film(); if(!v||!v.url) throw new Error("The video didn't come out. Your credits are safe.");
    step(3,"Checking that it's really "+star.name+".");
    let ck=await check(run,v); let note="";
    if(ck&&ck.sure&&ck.same===false&&ck.redo_left){ step(2,star.name+"'s face drifted a little ("+(ck.note||"it changed")+"). I'm filming it again for free."); const v2=await film(); if(v2&&v2.url){ v=v2; step(3); ck=await check(run,v); } }
    if(ck&&ck.sure&&ck.same===false) note=" Her face still looks a little different. Take a look before you post it.";
    step(4); const d=await mkCall({ action:"agent_done", run_id:run }).catch(()=>null);
    if(window.readyCover) window.readyCover(v);
    S.video=v; S.step="done"; S.say="And cut! Here's "+star.name+"'s video."+note+(d&&d.ok?"":" (Your credits will settle by themselves.)"); forget();
    if(box&&box.isConnected&&curPane==="home") draw(); else mkOk("Dramatina finished your video ✓","Watch it →",()=>{ location.hash="#home"; });
  }catch(e){
    const f=await mkCall({ action:"agent_fail", run_id:run }).catch(()=>null);
    S.step="ask"; S.say=""; S.err=String(e&&e.message||e)+(f&&f.released?" Every credit came back.":""); forget(); draw();
  }
}
// Three frames from the finished video go to the face check.
async function check(run,v){
  let why="";
  try{
    const el2=document.createElement("video"); el2.muted=true; el2.playsInline=true; el2.preload="auto";
    try{ const b=await (await fetch(v.url)).blob(); el2.src=URL.createObjectURL(b); }catch(e){ why="download: "+(e&&e.message||e)+"; "; el2.crossOrigin="anonymous"; el2.src=v.url; }
    await new Promise((ok,no)=>{ el2.onloadeddata=ok; el2.onerror=()=>no(new Error("video wouldn't open")); setTimeout(()=>no(new Error("video took too long to open")),25000); });
    const frames=[]; for(const f of [.2,.5,.8]){ await new Promise((ok,no)=>{ el2.onseeked=ok; el2.currentTime=Math.max(0,el2.duration*f); setTimeout(no,8000); }); const s=Math.min(1,640/Math.max(el2.videoWidth,el2.videoHeight)), cv=document.createElement("canvas"); cv.width=Math.round(el2.videoWidth*s); cv.height=Math.round(el2.videoHeight*s); cv.getContext("2d").drawImage(el2,0,0,cv.width,cv.height); frames.push(cv.toDataURL("image/jpeg",.82)); }
    return await mkCall({ action:"agent_check", run_id:run, frames, video_job:v.job_id });
  }catch(e){ why+=String(e&&e.message||e||"unknown"); try{ await mkCall({ action:"agent_check", run_id:run, failed:why, video_job:v.job_id }); }catch(e2){} return null; }
}
// The 📎 button: her product photo goes into My products, and Dramatina plans with it.
async function addPhoto(f){
  S.added="busy"; S.err=""; draw();
  try{
    const im=await new Promise((ok,no)=>{ const i=new Image(); i.onload=()=>ok(i); i.onerror=no; i.src=URL.createObjectURL(f); });
    const s=Math.min(1,1400/Math.max(im.naturalWidth,im.naturalHeight)), cv=document.createElement("canvas"); cv.width=Math.round(im.naturalWidth*s); cv.height=Math.round(im.naturalHeight*s);
    const g=cv.getContext("2d"); g.fillStyle="#fff"; g.fillRect(0,0,cv.width,cv.height); g.drawImage(im,0,0,cv.width,cv.height);
    const r=await mkCall({ action:"agent_add_product", image:cv.toDataURL("image/jpeg",.88), title:"" });
    if(!r||!r.ok) throw new Error((r&&r.error)||"Couldn't add that photo.");
    S.added={ id:r.product_id, image:r.image }; if(!S.text) S.text="Make a product video with this";
  }catch(e){ S.added=null; S.err=String(e&&e.message||e); }
  draw();
}
// A video from a page that was closed: finish the charge if the video is done, give it back if nothing came of it.
async function tidy(){
  let k=null; try{ k=JSON.parse(localStorage.getItem("dc_agent_"+me.id)); }catch(e){} if(!k||!k.run||busy()) return;
  const d=await mkCall({ action:"agent_done", run_id:k.run }).catch(()=>null);
  if(d&&(d.ok||d.already)){ forget(); if(d.ok) toast("Your last Dramatina video is in My creations"); return; }
  if(Date.now()-k.at>45*60000){ const f=await mkCall({ action:"agent_fail", run_id:k.run }).catch(()=>null); if(f&&(f.ok||f.already)) forget(); }
}

async function place(){
  try{ const { count }=await sb.from("characters").select("id",{ count:"exact", head:true }).eq("user_id",me.id).not("sheet_path","is",null); hasChar=(count||0)>0; }catch(e){ hasChar=true; }
  const dc=document.getElementById("homeDc"), next=document.getElementById("homeNext"), top=document.getElementById("homeDoors");
  if(hasChar===false && dc && next){ next.after(box); } else if(top && box.nextElementSibling!==top){ top.before(box); }
  draw();
}
window.agentMount=b=>{ box=b; place(); if(!document.getElementById("agCss")){ const st=document.createElement("style"); st.id="agCss"; st.textContent=CSS; document.head.append(st); } draw(); tidy(); };
})();
