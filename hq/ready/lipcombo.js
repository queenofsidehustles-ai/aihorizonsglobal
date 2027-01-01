// 💋 Lip Combo: the Tap & Go template that follows the recipe behind Ann's lip combo (Dec 23 2026).
// Eight pictures she approves, then four short clips joined into one silent video of about 16 seconds.
// This file is only the page she sets it up on. Pictures, approvals, filming, joining and credits run in index.html (ccBg...) and
// studio-make/director.ts. While the template is closed, Tap & Go keeps showing the older 15-second Lip Combo.
(()=>{
const DIR="media/ready/lips/", ROLES=[["liner","Lip liner"],["color","Lip color"],["gloss","Gloss"]];
const SETS=[["caramel","Brown + caramel"],["rose","Rose + pink"],["berry","Berry + red"],["nude","Mocha + nude"]];
const PLACES=[["window","By a sunny window","a warm living room beside a tall window, late-day sun, cream curtains"],["vanity","At her vanity","a pretty bedroom vanity with a round mirror and soft lamps"],["terrace","On a terrace","a leafy terrace at golden hour with warm stone walls"],["cafe","At a cafe","a cozy cafe corner with warm wood and big windows"]];
const WEARS=["a simple fitted black top and gold hoop earrings","a silky cream blouse and small gold earrings","an off-shoulder chocolate top and a fine gold necklace","a satin champagne top and pearl earrings"];
const key=()=>"dc_lipcombo_"+me.id, uploaded={}; // pictures already saved in this visit, so a second price check doesn't send them again
const pick=a=>a[Math.floor(Math.random()*a.length)];
function load(){ let x={}; try{ x=JSON.parse(localStorage.getItem(key())||"{}")||{}; }catch(e){}
  return { set:SETS.some(s=>s[0]===x.set)?x.set:"caramel", place:PLACES.some(p=>p[0]===x.place)?x.place:"window", wear:WEARS.includes(x.wear)?x.wear:WEARS[0], saved:x.saved&&typeof x.saved==="object"?x.saved:{}, files:{} }; }
// Her own device photos stay in this visit only. The rest of her choices come back next time.
function keep(S){ try{ localStorage.setItem(key(),JSON.stringify({ set:S.set, place:S.place, wear:S.wear, saved:S.saved })); }catch(e){} }
let isOpen=null, askedAt=0;
// Is the template open for her? Asked once in a while; any doubt means no, and the older template shows.
async function ready(){
  if(!wal.known){ walLoad(); for(let i=0;i<40&&(wal.loading||!wal.asked);i++) await mkSleep(150); } // her credits may still be loading
  if(!walPays()) return false;
  if(isOpen!==null && Date.now()-askedAt<300000) return isOpen;
  try{ const j=await Promise.race([ccRunRequest(me.id,{ action:"director_capability" }),new Promise((_,no)=>setTimeout(()=>no(Error("slow")),6000))]); isOpen=!!j.ok&&j.open===true; askedAt=Date.now(); }catch(e){ return false; }
  return isOpen;
}
// Which of the three a product is, from its name. Unsure means she picks.
const roleOf=t=>/\bliner|pencil\b/i.test(t)?"liner":/gloss|oil|plump/i.test(t)?"gloss":/lipstick|lip ?(color|colour|tint|stain|balm)|matte/i.test(t)?"color":"";
async function draw(o){ // o: {panel, who, products, want, isMan, sample, addFirst}
  const { panel:p, who }=o, S=load(), live=()=>p.isConnected;
  if(o.want){ const q=o.products.find(x=>x.id===o.want), r=q&&roleOf(q.title||""); if(r){ S.saved[r]=q.id; keep(S); } else if(q) toast("Pick where "+q.title+" goes: liner, lip color or gloss."); }
  for(const r of Object.keys(S.saved)) if(!o.products.some(x=>x.id===S.saved[r])) delete S.saved[r];
  const btn=(t,fn,ghost)=>{ const b=el("button","btn"+(ghost?" ghost":""),t); b.type="button"; b.onclick=fn; return b; };
  if(!who){ return; }
  if(o.isMan){ p.append(el("p","rd-msg","This template is made for women's lips right now. Pick one of your women characters above.")); return; }
  const host=el("div","lcb"); p.append(host);
  let busy=false, says="";
  function shot(role){ const f=S.files[role]; if(f) return { url:f.preview, name:f.name, own:true }; const q=S.saved[role]&&o.products.find(x=>x.id===S.saved[role]); return q?{ path:q.image_path, name:q.title||"My product", own:true }:{ url:DIR+S.set+"-"+role+".jpg", name:SETS.find(s=>s[0]===S.set)[1] }; }
  function render(){
    if(!live()) return; host.replaceChildren();
    const a=el("div","rd-step"); a.append(el("h2",null,"3 · Pick the lip combo"),el("p","tiny","Tap a color combo, or use your own products below."));
    const g=el("div","lcb-sets"); g.setAttribute("role","group"); g.setAttribute("aria-label","Color combo");
    SETS.forEach(([id,t])=>{ const b=el("button","lcb-set"); b.type="button"; b.dataset.set=id; const own=ROLES.some(([r])=>S.files[r]||S.saved[r]); b.setAttribute("aria-pressed",String(S.set===id&&!own));
      const row=el("span","lcb-dots"); ROLES.forEach(([r])=>{ const i=el("img"); i.src=DIR+id+"-"+r+".jpg"; i.alt=""; row.append(i); }); b.append(row,el("b",null,t));
      b.onclick=()=>{ if(busy) return; S.set=id; S.files={}; S.saved={}; says=""; keep(S); render(); }; g.append(b); });
    a.append(g);
    const own=el("details","lcb-own"); own.open=ROLES.some(([r])=>S.files[r]||S.saved[r])||own0; own.ontoggle=()=>{ own0=own.open; };
    own.append(el("summary",null,"Use my own products"),el("p","tiny","Add a clear photo of each one, with the color showing. Anything you leave alone uses the combo you picked."));
    const three=el("div","lcb-three");
    ROLES.forEach(([r,label])=>{ const c=el("div","lcb-one"), s=shot(r), im=el("img"); im.alt=label+": "+s.name; if(s.url) im.src=s.url; else shootUrl(s.path).then(u=>{ if(u) im.src=u; }).catch(()=>{});
      c.append(el("b",null,label),im,el("span","tiny",s.name));
      const file=el("input"); file.type="file"; file.accept="image/*"; file.id="lcbF"+r; file.hidden=true;
      file.onchange=()=>{ const f=file.files&&file.files[0]; if(!f) return; if((f.type&&!f.type.startsWith("image/"))||f.type==="image/svg+xml"||f.size>25*1024*1024){ toast("Choose a picture under 25 MB."); return; }
        gptShrink(f).then(d=>{ if(!live()) return; delete S.saved[r]; S.files[r]={ name:f.name, preview:d }; says=""; keep(S); render(); },()=>toast("This browser can't open that picture. Take a screenshot of it and add the screenshot.")); };
      const add=btn("Add photo",()=>{ if(!busy) file.click(); },true); add.setAttribute("aria-label","Add a photo of my "+label.toLowerCase()); c.append(file,add);
      if(o.products.length){ const sel=el("select"); sel.setAttribute("aria-label","My saved "+label.toLowerCase()); const z=el("option",null,"My Products…"); z.value=""; sel.append(z); o.products.forEach(q=>{ const x=el("option",null,q.title||"My product"); x.value=q.id; sel.append(x); }); sel.value=S.files[r]?"":S.saved[r]||"";
        sel.onchange=()=>{ if(busy) return; delete S.files[r]; if(sel.value) S.saved[r]=sel.value; else delete S.saved[r]; says=""; keep(S); render(); }; c.append(sel); }
      if(s.own) c.append(btn("Remove",()=>{ if(busy) return; delete S.files[r]; delete S.saved[r]; keep(S); render(); },true));
      three.append(c); });
    own.append(three); a.append(own); host.append(a);
    const w=el("div","rd-step"); w.append(el("h2",null,"4 · Where is she at the end?"),el("p","tiny","The close-ups are only her lips. This is the last shot, when she shows off the look."));
    const chips=el("div","lcb-chips"); chips.setAttribute("role","group"); chips.setAttribute("aria-label","Place"); PLACES.forEach(([id,t])=>{ const b=btn(t,()=>{ if(busy) return; S.place=id; S.wear=pick(WEARS); keep(S); render(); },true); b.setAttribute("aria-pressed",String(S.place===id)); chips.append(b); }); w.append(chips); host.append(w);
    const c=el("div","rd-step"), cost=CREATE_CONTENT.comboEstimate(wal.prices), steps=el("ol"); CREATE_CONTENT.comboSteps.forEach(x=>steps.append(el("li",null,x)));
    const how=el("details"); how.append(el("summary",null,"What happens in the video"),steps); c.append(how);
    c.append(el("p","tiny","You see the lips first and say yes, then you check all 8 pictures. Nothing is filmed until you say so. It's silent, so you add your own sound."));
    if(cost) c.append(el("p","lcb-cost","Up to "+walFmt(cost.max)+" credits. It usually costs a little less, and what isn't used comes back."));
    const st=el("p","tiny",says); st.id="lcbSay"; st.setAttribute("role","status");
    const mine=ccBg&&ccBg.uid===me.id&&!["done","failed","canceled","stopped","error"].includes(ccBg.state);
    const go=mine?btn("Open the lip combo I started →",()=>ccBgOpen()):btn(busy?"Getting your total…":"💋 Make my lip combo",()=>quote()); go.id="lcbGo"; go.disabled=busy; if(o.nativeOpen!==false||mine)c.append(go,st);else c.append(el("p","tiny","Studio filming is unavailable. You can still export the prompts.")); if(!mine&&o.nativeOpen!==false) c.append(el("p","tiny","You see the total and approve it first.")); host.append(c);
    if(!mine)MolewPortable.mount(c,async()=>{
      const uid=me.id,refs={};for(const [r] of ROLES)refs[r]=await refFor(r);
      const place=PLACES.find(x=>x[0]===S.place),title=o.templateTitle||"Lip Combo",vision="A lip combo beauty video. She is in "+place[2]+", wearing "+S.wear+".",plan=CREATE_CONTENT.directorPlan({type:"lip",vision});
      const q=await ccRunRequest(uid,{action:"director_export",character_id:who.id,type:"lip",recipe:"combo",sound:"silent",vision,title,shots:plan.shots,refs});if(!q.ok)throw Error(q.error||"Could not prepare the prompts.");return q;
    },portableOptions(o.templateTitle||"Lip Combo",who,()=>live()&&c.isConnected&&!busy,true));
    if(!mine&&o.nativeOpen!==false)c.append(el("p","tiny","Want Molew pictures only? Start the existing picture review, then choose Stop here and pay only for the pictures. The initial maximum is reserved and unused filming credits are returned."));
  }
  let own0=false;
  async function refFor(r){
    if(S.saved[r]&&!S.files[r]) return { kind:"product", id:S.saved[r] };
    const src=S.files[r]?S.files[r].preview:DIR+S.set+"-"+r+".jpg", k=me.id+"|"+src; if(uploaded[k]) return { kind:"upload", path:uploaded[k] };
    const res=await fetch(src); if(!res.ok) throw Error("Couldn't open the "+r+" picture. Refresh and try again.");
    const s=await ccRunRequest(me.id,{ action:"import_pic", target:"director", image:await gptShrink(await res.blob()) }); if(!s.ok||!s.path) throw Error(s.error||"Couldn't save one of your pictures. Tap again.");
    uploaded[k]=s.path; return { kind:"upload", path:s.path };
  }
  async function quote(){
    if(busy) return; busy=true; says="Adding up your total…"; render(); const uid=me.id;
    try{
      // One paid video at a time, like the server. One that is already going opens instead of a second one.
      const had=await ccBgFind(uid,true); if(!live()) return; if(had&&had===ccBg){ busy=false; says=""; render(); ccBgOpen(); return; }
      const refs={}; for(const [r] of ROLES) refs[r]=await refFor(r);
      const place=PLACES.find(x=>x[0]===S.place), title=o.templateTitle||"Lip Combo", vision="A lip combo beauty video. She is in "+place[2]+", wearing "+S.wear+".", plan=CREATE_CONTENT.directorPlan({ type:"lip", vision });
      const q=await ccRunRequest(uid,{ action:"director_quote", character_id:who.id, type:"lip", recipe:"combo", sound:"silent", vision, title, shots:plan.shots, refs });
      if(!live()||me?.id!==uid) return;
      if(!q.ok||!q.run_id||!Number.isSafeInteger(q.max)||q.max<1) throw Error(q.error||"Your total isn't available right now. Tap again.");
      says=""; ask({ uid, runId:q.run_id, combo:true, title, character:who.id, characterName:who.name||"Your character", quote:q });
    }catch(e){ says=e.message||"Couldn't get your total. Tap again."; }
    finally{ busy=false; if(live()&&me?.id===uid) render(); }
  }
  // Her one approval, with the total in plain sight.
  function ask(r){
    const q=r.quote, ov=el("div","vc-ov"), box=el("div","vc-box cc-bgpop"); box.setAttribute("role","dialog"); box.setAttribute("aria-modal","true"); box.setAttribute("aria-label","Your lip combo total"); let sending=false;
    const close=()=>{ if(!sending) ov.remove(); }; ov.onclick=e=>{ if(e.target===ov) close(); };
    const short=wal.balance<q.max, msg=el("p","tiny",""); msg.setAttribute("role","status");
    box.append(el("h2",null,"Up to "+walFmt(q.max)+" credits"),el("p",null,r.title+" · "+r.characterName),el("p",null,q.picture_count+" pictures, then "+q.clip_count+" short clips joined into one video of about 16 seconds."),el("p","cc-copy","This is the most you can pay, and unused credits come back. If you stop at the pictures, or leave for 3 days before filming, you only pay for the ones already made and you keep them. If something goes wrong on our side, every credit comes back."));
    const born=Date.now();
    const go=short?btn("Get more credits",()=>{ close(); walOpen(); }):btn("Yes, use up to "+walFmt(q.max)+" credits",async()=>{
      if(sending||Date.now()-born<600) return; if(me?.id!==r.uid){ close(); return; } sending=true; go.disabled=no.disabled=true; msg.textContent="Confirming…";
      ccRunRemember(r.uid,r.runId); let j; try{ j=await ccRunRequest(r.uid,{ action:"director_approve", run_id:r.runId, max:q.max }); }catch(e){ j=null; }
      sending=false;
      // No clear answer: ask what was saved. It never approves a second time.
      if(!j){ let s=null; try{ s=await ccRunRequest(r.uid,{ action:"director_status", run_id:r.runId }); }catch(e){} if(!s||!s.ok){ go.disabled=no.disabled=false; msg.textContent="We couldn't reach the studio. Tap again. You're never charged twice."; return; } if(s.status!=="paid"){ go.disabled=no.disabled=false; msg.textContent="That didn't go through. Nothing was charged. Tap again."; return; } j={ ok:true }; }
      if(!j.ok){ ccRunRemember(r.uid,null); go.disabled=true; no.disabled=false; msg.textContent=j.error||"Couldn't confirm it. Nothing was charged."; return; }
      if(typeof j.balance==="number"){ wal.balance=j.balance; walShow(); } ov.remove(); r.state="working"; r.message="Making your lip look…"; ccBg=r; ccBgLoop(r); ccBgOpen(); render(); });
    const no=btn("Back without spending",close,true); if(short) msg.textContent="You have "+walFmt(wal.balance)+" credits.";
    box.append(go,no,msg); ov.append(box); document.body.append(ov); go.focus();
  }
  render();
}
const css=document.createElement("style"); css.textContent=".lcb-sets{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:10px 0}.lcb-set{padding:10px;border:2px solid #ecd9e4;border-radius:14px;background:#fff;color:#3a1230;font:inherit;cursor:pointer;text-align:center}.lcb-set[aria-pressed=true]{border-color:#8f1a5f;box-shadow:0 0 0 2px #f3c6de}.lcb-dots{display:flex;gap:4px;margin-bottom:6px}.lcb-dots img{width:0;flex:1;aspect-ratio:1;object-fit:cover;border-radius:8px;min-width:0}.lcb-three{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.lcb-one{display:flex;flex-direction:column;gap:6px;min-width:0}.lcb-one img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px;background:#f7f3ef}.lcb-one span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lcb-one select{width:100%;min-width:0}.lcb-one .btn{padding:10px 6px;font-size:14px;margin:0}.lcb-own summary{cursor:pointer;padding:12px 0;font-weight:700}.lcb-chips{display:flex;flex-wrap:wrap;gap:8px}.lcb-chips .btn{margin:0}.lcb-chips [aria-pressed=true]{background:#8f1a5f;color:#fff}.lcb-cost{font-weight:700}@media(min-width:760px){.lcb-sets{grid-template-columns:repeat(4,minmax(0,1fr))}}"; document.head.append(css);
window.LIPCOMBO={ ready, draw, roleOf };
})();
