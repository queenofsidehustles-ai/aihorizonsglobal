// Tap & Go videos (the #ready page; "ready-made" in the code and database). Pick who's starring, tap a moment, see the look, film it. Moments live in data.js.
// Uses the Studio's own helpers from hq/index.html: el, sb, me, castPick, mkCall, mkRun, mkWait, saveFile, zoomOpen, toast, mkErr, captionButton.
(function(){
const R=window.READY, CAT="Ready-made videos", OUT_CR=4, OWN_CR=12, FILM_CR=123, $r=()=>document.getElementById("rdBox");
// Monica's finished ones, shipped with the Studio. Anything a host adds to the showcase comes first.
const SHOW=[["new-years-eve","New Year's Eve"],["rainy-day-in","Rainy Day In"],["birthday-dinner","Birthday Dinner"],["coffee-run-2","Coffee Run"],["smoothie-time","Smoothie Time"],["accra-day-out","Accra Day Out"],["three-outfits","Three Outfits, One Mirror"],["coffee-run","Coffee Run"]].map(([f,t])=>({ t, v:"media/ready/"+f+".mp4", i:"media/ready/"+f+".jpg" }));
let stills={}, links={}, shown=SHOW, chars=[], who=null, find="", seq=0, credits=null, prods=null, prod=null, openId=null;
let wantProd=""; let tapped=""; let cur=""; let activeFoot=null;
window.addEventListener("dc-wallet-ready",()=>{if(curPane==="ready"&&activeFoot) activeFoot();}); const busy={}, ready={}; // ready: a video that finished while she was on another page
const  cents=c=>{ const n=c/2; return n<100 ? Math.round(n)+"¢" : "$"+(n/100).toFixed(2); };
// Paying with Dream Cast credits: Tap & Go has its own price (its own markup), pictures follow the picture markup.
const crOn=()=>typeof walPays==="function" && walPays() && wal.prices && wal.prices.ready;
const picCr=k=>Math.ceil(k*0.5*(Number(wal.prices.picture_markup)||2));
const filmCost=()=>crOn() ? walFmt(wal.prices.ready)+" credits" : cents(FILM_CR);
const needIn=k=>crOn() ? picCr(k) : k, filmIn=()=>crOn() ? wal.prices.ready : FILM_CR, costTxt=k=>crOn() ? walFmt(k)+" credits" : cents(k);
const ls={ get(k,d){ try{ return JSON.parse(localStorage.getItem(k))||d; }catch(e){ return d; } }, set(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); return true; }catch(e){return false;} } };
const pick=n=>Math.floor(Math.random()*n), other=(n,now)=>n<2?0:(now+1+pick(n-1))%n;
const man=(c=who)=>!!c && isMan(c.lock||"");
const kinds=(m,c=who)=>man(c)?m.men.map(k=>R.men[k]):m.looks||m.wear.map(k=>R.women[k]);
const fits=m=>!(man() && m.w);
// ---- the mix: which outfit, place, time, light, camera, mood and ending this video gets. Every tap on a template rolls new ones, and never the same set twice in a row.
const mixKey=(m,c)=>"dc_ready_"+(me&&me.id||"")+"_"+c.id+"_"+m.id, lastKey=m=>"dc_mix_"+(me&&me.id||"")+"_"+m.id;
const SLOT={ time:"time_of_day", light:"lighting", cam:"camera_angle", mood:"mood" }, opts=(m,k)=>Array.isArray(m[k])?m[k]:(R.sets[k]||{})[m[k]]||[""];
const sceneOf=x=>[x.place,x.time,x.light,x.cam,x.mood,x.end].join("-"), sigOf=x=>sceneOf(x)+"|"+x.looks.map(l=>l.cl||(l.st&&(l.st.id||l.st.t))||l.job||l.n).join();
const TR=window.TRAILER;
// A template that works with or without a product: with one picked, its product version (settings, shots, ends) is used.
const pv=(m,x)=>m.opt&&x&&x.pid&&m.with?{ ...m, ...m.with }:m;
const roll=(m,x)=>{ if(m.tr) x.v=TR.rollStory(m); const was=ls.get(lastKey(m),""); for(let i=0;i<20;i++){ x.place=pick(m.settings.length); x.end=pick(m.ends.length); Object.keys(SLOT).forEach(k=>{ x[k]=pick(opts(m,k).length); }); if(sceneOf(x)!==String(was).split("|")[0]) break; } return x; };
const seenMix=(m,x)=>ls.set(lastKey(m),sigOf(x));
// The base prompt with this video's choices filled in. This is what the video engine reads as the place.
const scene=(m,x)=>(m.base||R.base).replace(/\{(\w+)\}/g,(q,n)=>{ if(n==="setting") return pv(m,x).settings[x.place]; const k=Object.keys(SLOT).find(z=>SLOT[z]===n); return k?opts(m,k)[x[k]]:""; });
const whereOf=(m,x)=>pv(m,x).settings[x.place].replace(/\. The camera is the mirror.*$/,"").replace(/\. Every shot is.*$/,"");
function mixOf(m,c){ let x=ls.get(mixKey(m,c),null); const K=kinds(m,c), ok=(v,n)=>Number.isInteger(v)&&v>=0&&v<n;
  if(!x || x.man!==man(c) || !Array.isArray(x.looks) || x.looks.length!==K.length || x.looks.some((l,i)=>!l||!(l.n>=0 && l.n<K[i].length))) x=roll(m,{ man:man(c), looks:K.map(k=>({ n:pick(k.length) })) });
  if((m.tr&&!TR.okStory(m,x.v)) || !ok(x.place,m.settings.length) || !ok(x.end,m.ends.length) || Object.keys(SLOT).some(k=>!ok(x[k],opts(m,k).length))) roll(m,x);
  x.looks.forEach(l=>{ if(l.cl && !closetOf(l.cl)){ l.cl=""; if(!l.job) l.own=0; else if(!l.st) l.st={ t:"A look you already made", w:"" }; } }); // an outfit taken out of the Closet: a fresh one takes its place, and a picture already paid for stays
  return x; }
// Reopening a finished template starts a fresh take. Unfinished selections stay until the member mixes again.
function tapMix(m,c){ const x=roll(m,mixOf(m,c)), K=kinds(m,c); if(x.filmed){ x.filmed=0; x.looks.forEach(fresh); } x.looks.forEach((l,i)=>{ if(!l.job&&!l.cl&&!l.st&&!l.own) l.n=other(K[i].length,l.n); }); seenMix(m,x); ls.set(mixKey(m,c),keep(x)); return x; }
const closetOf=id=>id&&(window.CLOSET||{list:[]}).list.find(q=>q.id===id)||null, closetPic=id=>stills["closet · "+id]||(closetOf(id)||{}).p||"", closetThumb=id=>closetPic(id).replace(/^media\/closet\/(?!t\/)/,"media/closet/t/"), placeOf=q=>q&&q.pl?{ place:q.pl }:{};
// A look the stylist designed has words but no photo: the better engine, in a place that suits it.
const SPOT={ evening:"an upscale rooftop lounge at night with warm lights", smart:"a stylish restaurant terrace in soft daylight", casual:"a beautiful city street in golden light", beach:"a luxury beach resort at sunset", church:"a bright elegant church foyer", winter:"a snowy city street with warm shop lights", sport:"a bright modern gym", lounge:"a beautiful sunlit living room", festive:"a glamorous holiday party", print:"an elegant Accra hotel courtyard at dusk" };
const designed=l=>!!(l&&l.w&&l.k), best=l=>designed(l)?{ quality:"gpt", place:SPOT[(l.o||[])[0]]||SPOT.smart }:{}, costOf=l=>l.own||designed(l.st)?OWN_CR:OUT_CR;
const lookText=(m,x,i,c)=>x.looks[i].st?x.looks[i].st.t:closetOf(x.looks[i].cl)?closetOf(x.looks[i].cl).t+", from the Closet":x.looks[i].own?(x.looks[i].parts===2?"Your own outfit (2 pieces, worn together)":"Your own outfit"):kinds(m,c)[i][x.looks[i].n];
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const plain=s=>cap(s.replace(/^Outfit [ABC](, long sleeves)?: /,""));
const shots=(m,x)=>m.tr?TR.shots(m,x):[...pv(m,x).shots, pv(m,x).ends[x.end]];

// ---- page
async function open(arg){
  const my=++seq, box=$r(); if(!box||!me) return; const account=me.id; openId=arg||null;
  if(!chars.length) box.innerHTML='<p class="tiny">Getting your cast…</p>';
  const [{data},sm,lk]=await Promise.all([sb.from("characters").select("id,name,lock,status,sheet_path,face_path,updated_at,voice").eq("user_id",me.id).order("created_at"), sb.from("drop_samples").select("look,kind,path").eq("collection",CAT).order("updated_at",{ascending:false}).then(r=>r.data||[],()=>[]),
    Object.keys(links).length?null:sb.from("drop_samples").select("look,kind,path").eq("collection","Tap & Go examples").then(r=>r.data||[],()=>[])]);
  if(my!==seq||curPane!=="ready"||openId!==(arg||null)) return; (lk||[]).forEach(q=>{ const id=q.look.split(":")[1]; (links[id]=links[id]||{})[q.kind]=q.path; });
  chars=noToons(data).filter(c=>!/^test\b/i.test(c.name||""));
  { const g={}, url=p=>sb.storage.from("samples").getPublicUrl(p).data.publicUrl; sm.forEach(s=>{ const pic=/ · cover$/.test(s.look), k=s.look.replace(/ · cover$/,""); (g[k]=g[k]||{ t:k.replace(/^Ready-made · /,"") })[pic?"i":"v"]=url(s.path); }); const V=Object.values(g), low=t=>t.toLowerCase(), mine=V.filter(x=>x.v), not=x=>!mine.some(z=>low(z.t)===low(x.t)); shown=[...SHOW.slice(0,3).filter(not), ...mine, ...SHOW.slice(3).filter(not)]; // the newest three open the row
    stills={}; V.forEach(x=>{ if(x.i) stills[low(x.t)]=x.i; }); } // a still only, until someone films it: adding the real video to the showcase takes its place by itself
  let want=""; try{ want=localStorage.getItem("dc_ready_want")||""; localStorage.removeItem("dc_ready_want"); wantProd=localStorage.getItem("dc_ready_prod")||""; localStorage.removeItem("dc_ready_prod"); if(wantProd) prods=null; }catch(e){} // another page picked who's starring
  const selected=selectedProduct();if(selected){wantProd=selected.id;prods=null;prod=null;find="";}
  const last=ls.get("dc_ready_who_"+me.id,""); const star=starPick.get(); who=chars.find(c=>c.id===want&&c.sheet_path)||chars.find(c=>c.id===star&&c.sheet_path)||chars.find(c=>who&&c.id===who.id)||chars.find(c=>c.id===last&&c.sheet_path)||chars.find(c=>c.sheet_path)||null;
  const still=()=>my===seq&&curPane==="ready"&&me?.id===account&&openId===(arg||null);
  if(!still())return;
  // Optional world status never holds up existing cards or an existing template.
  const worldCheck=window.DCWorldTapGo&&window.DCWorldActivities?window.DCWorldTapGo.sync(R,sb,still):null;
  const m=openId && templateCatalog().find(z=>z.id===openId), ask=openId==="style", hero=document.querySelector('[data-pane="ready"] .hero');
  if(selected&&openId&&(!m||!ccProductFitsTemplate(m,selected))){hero.hidden=false;all();return;}
  if(selected&&m){
    const products=await getProds();if(!still())return;
    if(!products.some(q=>q.id===selected.id&&q.image_path===selected.image_path)){hero.hidden=false;box.replaceChildren(el("p",null,"Your product photo changed or was removed. Go back to Create Content and choose it again."));return;}
  }
  hero.hidden=!!m||ask; if(m) one(m); else if(ask) stage(); else all();
  const top=hero.hidden?box:hero.parentElement; if(top.getBoundingClientRect().top<0 || m || ask) top.scrollIntoView({ block:"start" });
  if(worldCheck)void worldCheck.then(enabled=>{if(!enabled||!still()||m||ask)return;const found=openId&&templateCatalog().find(z=>z.id===openId);if(found){hero.hidden=true;one(found);}else catalogRefresh?.();}).catch(()=>{});
}
function starring(after){ const w=el("div","rd-who"); w.append(el("b",null,"Who's starring?")); const h=el("div"); w.append(h);
  if(!chars.length){ const a=el("a","btn","＋ Make my first character"); a.href="#builder"; a.onclick=()=>backTo.set(location.hash,backName()); const b=el("a","btn ghost","📥 I already have an influencer"); b.href="#builder/bring"; b.onclick=a.onclick; b.style.marginLeft="8px"; h.append(a,b); return w; }
  const need=el("div","rd-need"); need.hidden=true; w.append(need);
  castPick(h,{ list:chars, cur:who, label:"Who's starring", onpick:c=>{ if(!c.sheet_path){ needSheet(need,c,after); return; } who=c; starPick.set(c); ls.set("dc_ready_who_"+me.id,c.id); after(); } });
  return w; }
async function lipCombo(m,box,nativeOpen=true){
  const back=el("a","ca-back","← Back to templates"); back.href="#ready"; const p=el("div","panel rd-one"); p.dataset.readyStage="character"; box.append(back,p);
  const head=el("div","rd-head"), s=sampleOf(m), ht=el("div"); if(s) head.append(playTile(s,"rd-tile",exList(m)));
  ht.append(el("h1",null,m.e+" "+m.t),el("p","muted","About 16 seconds · close-ups · you add the sound"),el("p",null,m.combo)); if(m.premiumLip)ht.append(el("p",null,"Higher-cost version: eight pictures and four short clips. See the exact maximum credits before you approve.")); head.append(ht); p.append(head);
  const cast=starring(()=>one(m)); cast.firstChild.textContent="2 · Who’s starring?"; p.append(cast);
  if(easyTemplates()&&who){
    const star=who,sayKey="dc_say_"+me.id+"_"+star.id+"_"+m.id,how=(ls.get(sayKey,{})||{}).how||"none",owner=me.id;
    const still=()=>p.isConnected&&me?.id===owner&&who?.id===star.id;
    speechChoices({host:p,m,star,sayKey,how,change:k=>{ls.set(sayKey,{...(ls.get(sayKey,{})||{}),how:k});one(m);},still});
    if(how==="talk"){p.append(el("p","tiny","Signature Lip Combo is a close-up beauty reel. For direct speech choose a saved camera-facing picture of your character. This makes a separate talking video, not the eight-picture Signature reel."));await savedSpeechAsset(p,{m,star,sayKey,how,still});return;}
    if(how==="voice"){p.append(el("p","tiny","Make the Signature reel below or use a finished one you already have. Add your voice without filming it again."));await savedSpeechAsset(p,{m,star,sayKey,how,still});}
  }
  const at=seq; let mine=[]; try{ mine=await getProds(); }catch(e){} if(at!==seq||!p.isConnected) return;
  const want=wantProd||selectedProduct()?.id||""; wantProd=""; LIPCOMBO.draw({ panel:p, who, products:mine, want, templateTitle:m.premiumLip?m.t:"Lip Combo", nativeOpen, isMan:!!who&&isMan(who.lock||"") });
}
const selectedProduct=()=>typeof ccReadyProduct==="function"?ccReadyProduct():null;
// Test-only native product pictures are enabled only after the server confirms support.
// ChatGPT and existing pictures remain available as optional paths.
const productPicturePreview=()=>typeof ccLeanOn==="function"&&ccLeanOn();
const easyTemplates=()=>typeof IS_LIVE!=="undefined"&&productPicturePreview();
// Two visible choices without adding the premium recipe to the generic/native template catalog.
function templateCatalog(){
  if(!easyTemplates())return R.list;
  return R.list.flatMap(m=>m.id==="lip-combo"?[
    {...m,combo:undefined,d:"Classic liner and gloss reveal. The simpler, lower-cost option."},
    {...m,id:"signature-lip-combo",t:"Signature Lip Combo",premiumLip:true,d:"Detailed liner, lip color and gloss application. Eight pictures and four clips, with a higher price you approve first.",ex:[]}
  ]:[m]);
}

const templateSpeech=m=>easyTemplates()&&m?"optional":m?.worldActivity&&!m.product?(m.talking?"required":"optional"):"none";
const templateBadge=m=>m.premiumLip?"Upgraded · higher cost · about 16 sec · optional script":easyTemplates()&&m.id==="lip-combo"?"Regular · lower cost · 15 sec · optional script":templateSpeech(m)==="required"?"Talking video · your script":templateSpeech(m)==="optional"?(m.product?"Product required · optional script":"Can speak · optional script"):m.product?"Product required · no custom script":m.tr?"21 sec trailer · no custom script":"15 sec video · no custom script";
const templateMatches=(m,query,mode="all")=>{
  if(mode==="speak"&&templateSpeech(m)==="none"||mode==="noscript"&&templateSpeech(m)==="required")return false;
  const words=String(query||"").toLowerCase().trim().split(/\s+/).filter(Boolean);
  const info=[m.t,R.cats.find(z=>z[0]===m.c)?.[1],m.best,m.d,...(m.shots||[]),...(m.settings||[]),m.tr?"movie trailer film":"",templateSpeech(m)!=="none"?"AI influencer talking video script saved voice teach education":""].join(" ").toLowerCase();
  return words.every(w=>info.includes(w));
};
// A common opt-in script/audio choice for every preview template. No provider
// call is made by choosing a mode, typing, or copying. Native talking uses the
// existing owned-picture, saved-voice and price-approval flow, never a new model.
const speechModes=[["none","No talking"],["voice","Add a voiceover"],["talk","Talk to the camera"]];
function templateScriptPrompt(m,star,how,max=40,product=null,facts=""){
  const context=String(m.d||m.t||"").slice(0,300);
  const item=product?.title? " Product name: "+String(product.title).slice(0,100)+".":"";
  const verified=String(facts||product?.details||"").trim().slice(0,450);
  return "Write only the spoken words for "+star.name+" in a vertical video called "+m.t+". Scene: "+context+". "+(how==="voice"?"Narrate the visuals without describing invented events.":"Speak directly to the audience in a steady shot.")+" Warm, natural, engaging, up to "+max+" words and 400 characters. Honor the character's saved personality and style. "+item+(verified?" Member-provided facts: "+verified+".":"")+" Do not invent product claims, benefits, ingredients, prices, results, personal use or customer testimonials. If facts are missing, use an honest introduction or ask the member to add facts. No stage directions.";
}
function speechChoices({host,m,star,sayKey,how,change,nativeWorld=false,still,product=()=>null}){
  const owner=me.id,active=()=>me?.id===owner&&still(), K=()=>ls.get(sayKey,{})||{}, put=more=>ls.set(sayKey,{...K(),...more});
  const S=el("div","rd-step rd-say"),row=el("div","rd-btns");S.append(el("h2",null,"Should "+star.name+" speak?"),row);host.append(S);
  for(const [id,label] of speechModes){const b=el("button",id===how?"btn":"btn ghost",label);b.type="button";b.dataset.say=id;b.dataset.lock="1";b.style.minHeight="44px";b.setAttribute("aria-pressed",String(id===how));b.onclick=()=>{if(active()&&id!==how)change(id);};row.append(b);}
  if(how==="none")return;
  S.append(el("p","tiny",how==="voice"?"Keep every shot. Add your character’s voice after the video is ready.":"Make one camera-facing talking shot using your character’s voice."));
  if(nativeWorld)return; // existing My World talking editor already has a script field
  const box=el("textarea");box.rows=3;box.maxLength=400;box.value=K().script||"";box.placeholder="Write or paste the words here";box.setAttribute("aria-label","Your script");box.style.width="100%";box.oninput=()=>put({script:box.value});S.append(el("p",null,"Your script"),box);
  let factBox=null;if(m.product||m.opt||m.premiumLip||m.tr){factBox=el("textarea");factBox.rows=2;factBox.maxLength=450;factBox.value=K().facts||"";factBox.placeholder="Product name and facts you want to mention (optional)";factBox.setAttribute("aria-label","Confirmed product facts");factBox.style.width="100%";factBox.oninput=()=>put({facts:factBox.value});S.append(factBox,el("p","tiny","Only include facts you know are true. Do not present an AI character as a real customer."));}
  const prompt=()=>templateScriptPrompt(m,star,how,how==="voice"?35:40,product(),factBox?.value);
  const controls=el("div","rd-btns"),note=el("p","tiny");note.setAttribute("role","status");S.append(controls,note);
  const make=(t,fn)=>{const b=el("button","btn ghost",t);b.type="button";b.dataset.label=t;b.onclick=()=>{if(active())fn(b);};controls.append(b);return b;};
  make("Help me write",async b=>{const old=box.value,request=prompt();b.disabled=true;note.textContent="Writing your script…";try{const q=await scriptFor(star)(request);if(!active()||!S.isConnected)return;if(box.value!==old||prompt()!==request){note.textContent="Your words changed. Ask again if you want a new suggestion.";return;}if(!q.text)throw Error("No words returned.");if((m.product||m.opt||m.premiumLip)&&productClaimProblem(q.text)){note.textContent="The suggestion included an unsupported testimonial or claim. Write neutral product facts or try again.";return;}box.value=q.text;put({script:box.value});note.textContent="Read and edit the words before recording.";}catch(e){if(active())note.textContent="Couldn't write it just now. Type your own words or copy the ChatGPT prompt.";}finally{b.disabled=false;}});
  make("Copy script",b=>{if(box.value.trim())copyText(box.value.trim(),b);else note.textContent="Write or paste your script first.";});
  make("Copy ChatGPT script prompt",b=>copyText(prompt(),b));
  make("Copy talking/voiceover prompt",b=>{if(!box.value.trim()){note.textContent="Write your script first.";return;}copyText(DC_CREATIVE.realismPrompt("Vertical 9:16 "+m.t+". Use the attached character picture or finished video as the exact visual reference. Preserve identity, clothing, location and product. "+(how==="voice"?"Retain the original shots. Narrate over them without lip sync.":"One steady camera-facing shot, subtle natural movement and accurate lip sync.")+" Speak these exact words: "+box.value.trim()+". No added text or watermarks.",true),b);});
  S.append(el("p","tiny","Copying and editing do not use credits. Recording and filming have their own cost."));
}
function mountTemplateTalking(host,{m,star,row,sayKey,still}){
  if(!still()||!host.isConnected)return;
  if(isToon(star.lock||"")||isKidToon(star.lock||"")){host.append(el("p","tiny","The saved-voice talking tool currently supports realistic adult characters. You can still copy your script and talking prompt."));return;}
  const script=String((ls.get(sayKey,{})||{}).script||"").trim(),isAd=!!(m.product||m.opt||m.premiumLip),validateWords=isAd?productClaimProblem:null;
  if(!script){host.append(el("p","tiny","Write or paste the script above first, then choose your picture again."));return;}
  if(validateWords?.(script)){host.append(el("p","tiny",validateWords(script)));return;}
  host.replaceChildren(el("h2",null,"Make a talking video"),el("p","tiny","Listen to your character’s voice, then approve the video price. Your original picture stays saved."));
  const d=inlineMoveBox(row,{character:star,words:script,still,validateWords,motion:"Face the camera, natural expression, gentle head movement, keep the same outfit, location and product."},star,()=>el("p","tiny","Use the saved-voice talking tool above or copy the prompt for another tool."));
  host.append(d);d.startTalking?.();d.open=true;
}
// Specialized recipes can use an explicitly selected, owned finished reel or
// portrait. Never treat a public sample or a different character as the source.
async function savedSpeechAsset(host,{m,star,sayKey,how,still}){
  const owner=me.id,panel=el("div","rd-step"),select=el("select"),status=el("p","tiny"),action=el("button","btn ghost",how==="voice"?"Use this saved video":"Use this saved picture");
  select.setAttribute("aria-label",how==="voice"?"Choose your finished video":"Choose your saved picture");action.type="button";action.disabled=true;panel.append(status,select,action);host.append(panel);
  const blank=el("option",null,how==="voice"?"Choose a finished Signature reel":"Choose a camera-facing picture");blank.value="";select.append(blank);
  try{
    let q=sb.from("shoot_list").select("id,title,character_id,category,picture_path,video_path").eq("user_id",owner).eq("character_id",star.id).not(how==="voice"?"video_path":"picture_path","is",null);
    if(how==="voice")q=q.ilike("title","Signature Lip Combo%");
    const {data,error}=await q.order("created_at",{ascending:false}).limit(30);
    if(!still()||!panel.isConnected)return;if(error)throw Error("Couldn't load your saved creations.");
    for(const r of data||[]){const opt=el("option",null,r.title||"Saved creation");opt.value=r.id;select.append(opt);}
    status.textContent=data?.length?"Choose the creation you want to use. Nothing is created yet.":how==="voice"?"No saved Signature reel yet. Make one below, then return here.":"Make a camera-facing picture in Create Content, then return here.";
    select.onchange=()=>action.disabled=!select.value;
    action.onclick=async()=>{const r=(data||[]).find(r=>r.id===select.value);if(!r||!still())return;action.disabled=true;
      try{
        if(how==="voice"){const {data:link,error}=await sb.storage.from("my-videos").createSignedUrl(r.video_path,3600);if(error||!link?.signedUrl)throw Error("Couldn't open this video.");
          if(!still()||!panel.isConnected)return;const v=el("video");v.controls=true;v.playsInline=true;v.src=link.signedUrl;v.preload="metadata";panel.replaceChildren(v);const V=el("div");panel.append(V);
          await voiceover(V,{m,star,r:{url:link.signedUrl,shoot_id:r.id},sayKey,seconds:16,still:()=>still()&&V.isConnected});
        }else{const url=await shootUrl(r.picture_path);if(!url)throw Error("Couldn't open this picture.");if(!still()||!panel.isConnected)return;
          const im=el("img");im.src=url;im.alt="Your selected picture";im.width=130;const accept=el("button","btn","Use this picture to speak");accept.type="button";const preview=el("div");preview.append(im,accept);panel.append(preview);accept.onclick=()=>{if(still())mountTemplateTalking(panel,{m,star,row:r,sayKey,still});};
        }
      }catch(e){if(still())status.textContent=e.message||"Couldn't open your creation.";}finally{if(still())action.disabled=!select.value;}
    };
  }catch(e){if(still())status.textContent=e.message||"Couldn't load your saved creations.";}
}
const productPictureKey=p=>p&&p.id&&p.image_path?JSON.stringify([p.id,p.image_path]):"";
const productPictureDirection=p=>"Show the exact product in the supplied product reference: "+String(p?.title||"selected product").slice(0,200)+". Match the original color, shape, size, material, logo, hardware and design. Replace any competing item of the same kind in the outfit or scene with this product. Never keep a second conflicting item. Keep the selected clothes and character identity unchanged. Make the product easy to see and recognize in the finished picture.";

const backName=()=>{ const m=openId&&templateCatalog().find(z=>z.id===openId); return m?m.t:"Tap & Go"; };
// One thing is missing before this character can star: a button that does it, not directions to find it.
function needSheet(box,c,after){ box.hidden=false; box.innerHTML=""; const him=isMan(c.lock||"")?"him":"her", quick=!!c.face_path, b=el("button","btn","Finish "+c.name+"'s setup"+(quick?" · about "+SHEET_CENTS+"¢":"")+" →"); b.type="button";
  box.append(el("b",null,c.name+" needs a character sheet before "+(him==="him"?"he":"she")+" can star in a video."), b, el("p","tiny",quick?"We make it from "+him+" picture. It takes 2 to 3 minutes, and you stay right here.".replace("from him","from his"):"Keep the picture you love, and we'll bring you right back to your video."));
  b.onclick=async()=>{ if(!quick){ backTo.set(location.hash,backName()); castEdit(c); return; } b.disabled=true; const ok=await sheetFromFace(c,t=>{ b.textContent=t||"Making the sheet…"; }); if(!ok){ if(box.isConnected) needSheet(box,c,after); return; }
    const now=cbChars.find(x=>x.id===c.id); if(now) Object.assign(c,now); if(!box.isConnected) return; who=c; starPick.set(c); ls.set("dc_ready_who_"+me.id,c.id); after(); toast(c.name+" is ready ✓"); }; box.scrollIntoView({behavior:"smooth",block:"center"}); }
// Finished examples, listed in data.js as "v:", "i:", "r:" or "m:". Every file stays where it was made; cards use a small preview so the page opens fast on a phone.
const exOf=(m,ref)=>{ const [k,n]=ref.split(":"), T="media/ready/t/"; if(k==="v") return { t:m.t, i:T+"v-"+n+".jpg" }; /* the old scene videos stay in her account; members see the picture only */ if(k==="i") return { t:m.t, i:"drops/img/"+n+".jpg" }; if(k==="r") return { t:m.t, v:"media/ready/"+n+".mp4", i:"media/ready/"+n+".jpg" };
  const L=links[n]; return L?{ t:m.t, i:T+n+".jpg", big:L.image||"" }:null; }; // picture only: her early videos aren't shown as examples
const exAll=m=>(m.ex||[]).map(q=>exOf(m,q)).filter(Boolean);
const starred=m=>shown.find(s=>s.v&&s.t.toLowerCase()===m.t.toLowerCase()&&/^https?:/.test(s.v)); // one the host put in the showcase herself
const sampleOf=m=>{const exact=shown.filter(s=>s.t.toLowerCase()===m.t.toLowerCase()),examples=exAll(m);
  return starred(m)||examples.find(s=>s.v)||exact.find(s=>s.v)||examples[0]||exact[0]||null;};
// A movie trailer without a picture yet shows its own small movie poster.
const poster=(m,top)=>{ top.classList.add("no","rd-poster"); top.style.setProperty("--tint",m.tint||"#5a1f45"); top.append(el("span","rd-pe",m.e), el("b","rd-pt",m.t)); };
const cardPic=m=>{ const s=sampleOf(m); return s&&s.i||stills[m.t.toLowerCase()]||""; };
const exList=m=>{ const L=exAll(m),a=sampleOf(m); return a?[a,...L.filter(x=>x.v!==a.v||x.i!==a.i)]:L; };
const watch=(s,set)=>!s.v?zoomOpen(s.big||s.i,{ alt:s.t }):set?zoomOpen(s.v,{ video:true, alt:s.t, vids:set.filter(z=>z.v).map(z=>({ src:z.v, alt:z.t })) }):zoomOpen(s.v,{ video:true, alt:s.t, vids:shown.map(z=>({ src:z.v, alt:z.t })) }); // arrows go from one showcase video to the next
const playTile=(s,cls,set)=>{ const b=el("button",cls); b.type="button"; b.setAttribute("aria-label",(s.v?"Play ":"See ")+s.t); if(s.i){ const im=el("img"); im.src=s.i; im.alt=""; im.loading="lazy"; b.append(im); } if(s.v) b.append(el("span","rd-play","▶")); b.onclick=()=>watch(s,set); return b; };
// Every video she has finished here, newest first. Only she sees these. They're still in My creations too.
let ownAt=0; async function ownVideos(host,examples){ const my=++ownAt; let rows=null; try{ const { data, error }=await sb.from("shoot_list").select("id,title,character_id,picture_path,video_path").eq("user_id",me.id).eq("category",CAT).not("video_path","is",null).order("created_at",{ascending:false}).limit(24); if(!error) rows=data; }catch(e){}
  if(my!==ownAt || !host.isConnected || !rows || !rows.length) return;
  host.hidden=false;
  host.append(el("summary",null,"Recently created"));
  host.ontoggle=async()=>{
    if(!host.open) return;
    examples.open=false;
    if(host.querySelector(".rd-row")||host.ariaBusy==="true") return;
    host.ariaBusy="true"; host.querySelector("p")?.remove();
    const status=el("p","tiny","Loading your videos…"); host.append(status);
  const nm=id=>(chars.find(c=>c.id===id)||{}).name||"", L=(await Promise.all(rows.map(async r=>{ const [v,i]=await Promise.all([sb.storage.from("my-videos").createSignedUrl(r.video_path,3600).then(q=>q.data&&q.data.signedUrl||"",()=>""), r.picture_path?shootUrl(r.picture_path).catch(()=>""):""]); return { id:r.id, t:r.title, n:nm(r.character_id), v, i:i||"", p:r.video_path }; }))).filter(z=>z.v);
  host.ariaBusy="false";
  if(my!==ownAt || !host.isConnected) return;
  if(!L.length){status.textContent="Couldn’t load your videos. Close and reopen to retry.";return;}
  status.textContent="Your latest videos, newest first. Only you see these.";
  const row=el("div","rd-row"), vids=L.map(z=>({ src:z.v, alt:z.n?z.n+": "+z.t:z.t })); L.forEach((z,k)=>{ const f=el("figure"), b=playTile({ t:vids[k].alt, v:z.v, i:z.i },"rd-tile"), cap2=el("figcaption",null,z.t); b.onclick=()=>zoomOpen(z.v,{ video:true, alt:vids[k].alt, vids }); if(z.n) cap2.append(el("small",null,z.n)); const a=el("button","rd-own","⬇ Save video"); a.type="button"; a.onclick=()=>saveFile("own:"+z.id, async()=>z.v, z.t, true, a); f.append(b,cap2,a,captionButton({ title:z.t, formats:["Video clip"], shootId:z.id, videoPath:z.p, context:z.n?"Character: "+z.n:"" },"rd-own")); row.append(f); }); host.append(row); }; }
let expandedCount=6, searchCount=6, catalogRefresh=null;
function sampleInventory(){
  const panel=el("details","rd-step"),owner=me?.id,entries=templateCatalog().map(m=>({m,kind:sampleOf(m)?.v?"video":cardPic(m)?"picture":"missing"}));
  const count=k=>entries.filter(x=>x.kind===k).length;
  panel.append(el("summary",null,"Manage template samples (admin only)"),el("p",null,count("video")+" video samples · "+count("picture")+" picture only · "+count("missing")+" need a sample"));
  const filter=el("select"),q=el("input"),list=el("div");
  for(const [value,label] of [["all","All templates"],["missing","No sample"],["picture","Picture only"],["video","Video sample"]]){const o=el("option",null,label);o.value=value;filter.append(o);}filter.value="all";filter.setAttribute("aria-label","Sample status");
  q.type="search";q.placeholder="Find a template";q.setAttribute("aria-label","Find template sample");
  const render=()=>{if(me?.id!==owner||!canSample)return;list.replaceChildren();const term=q.value.trim().toLowerCase();const matches=entries.filter(x=>(filter.value==="all"||x.kind===filter.value)&&(!term||x.m.t.toLowerCase().includes(term))).sort((a,b)=>a.m.t.localeCompare(b.m.t));
    list.append(el("p","tiny",matches.length+" templates"));
    for(const {m,kind} of matches){const row=el("div","row"),a=el("a",null,m.t);a.href="#ready/"+m.id;row.append(a,el("span","tiny",kind==="video"?"Video sample":kind==="picture"?"Picture only":"No sample"));list.append(row);}
  };filter.onchange=q.oninput=render;panel.ontoggle=()=>{if(panel.open)render();};
  const a=el("a","btn ghost","Open My creations to add a sample");a.href="#creations";panel.append(el("p","tiny","Use a finished, approved reel from My creations. Nothing is generated or published from this list."),a,filter,q,list);return panel;
}
function all(){
  const box=$r(); box.innerHTML="";const selected=selectedProduct(),simple=easyTemplates();
  const shelves=el("div","tg-shelves");
  const sc=el("details","rd-show"), mineBox=el("details","rd-show");
  sc.append(el("summary",null,"Get inspired"));
  mineBox.hidden=true;
  shelves.append(sc,mineBox); 
  sc.ontoggle=()=>{
    if(!sc.open) return;
    mineBox.open=false;
    if(sc.querySelector(".rd-row")) return;
    const row=el("div","rd-row");
    shown.forEach(s=>{
      const f=el("figure");
      f.append(playTile(s,"rd-tile"),el("figcaption",null,s.t));
      const scene=templateCatalog().find(m=>m.t.toLowerCase()===s.t.toLowerCase());
      if(scene){
        const use=el("a","tg-use","Try this scene →");
        use.href="#ready/"+scene.id; use.onclick=()=>{ tapped=scene.id; };
        f.append(use);
      }
      row.append(f);
    });
    sc.append(row);
  };
  ownVideos(mineBox,sc);
  const p=el("div","panel tg-start");
  const draft=ls.get("dc_ready_draft_"+me.id,null);
  if(draft&&!selected){const c=chars.find(c=>c.id===draft.c&&c.sheet_path), m=templateCatalog().find(m=>m.id===draft.m);
    if(c&&m&&!mixOf(m,c).filmed){const resume=el("button","btn ghost","Resume "+c.name+" · "+m.t); resume.type="button"; resume.onclick=()=>{who=c;starPick.set(c);ls.set("dc_ready_who_"+me.id,c.id);try{sessionStorage.setItem("dc_ready_resume_"+me.id,m.id);}catch(e){} location.hash="#ready/"+m.id;};p.append(resume);}
  }
  p.append(el("h2",null,selected?"Templates for "+selected.title:simple?"Tap & Go templates":"What would you like to create?"),el("p","tiny",selected?"Pick a template that can show your product.":simple?"Choose a ready-made idea. Nothing is created or charged when you select a template.":"Search by activity, place or category, or open a collection below."));
  const groups=()=>[
    ...(templateCatalog().some(m=>m.worldActivity&&m.talking)?[["influencer",simple?"🎙️ Talking templates · speak or teach":"🎙️ AI Influencer · Talking Videos"]]:[]),
    ["easy","⭐ Popular & Easy to Start"],
    ["ugc shop","🛍️ Product Reviews & TikTok Shop"],
    ["style","👗 Fashion & Outfits"],
    ["beauty","💄 Beauty & Self-Care"],
    ["life food move","🏠 Lifestyle, Food & Fitness"],
    ["biz","💼 Business & Promotions"],
    ["talk",simple?"🎙️ Podcast scenes & voice tools":"🎙️ Podcasts & Talking Videos"],
    ["trailer story","🎬 Movies & Entertainment"],
    ["travel lux","✈️ Travel & Luxury"],
    ["hol","🎉 Holidays & Special Occasions"],
    ["family faith","🧸 Family & Faith"],
    ...(templateCatalog().some(m=>m.worldActivity)?[["world","🏡 My World activities"],["ghana nigeria","🌍 Ghanaian & Nigerian heritage"]]:[]),
    ["all","📂 Browse All Templates"]
  ];
  const starters=["coffee-run","golden-hour-walk","gym-day"];
  const memory="dc_template_group_"+me.id;
  let active=ls.get(memory,"easy");
  const q=el("input","rd-find"), list=el("div","tg-groups");
  q.type="search"; q.placeholder=selected?"Search product templates":"Try coffee, gym, travel…"; q.value=find;
  q.setAttribute("aria-label",q.placeholder);p.append(q);
  let speechFilter=simple&&!selected?ls.get("dc_template_speech_"+me.id,"all"):"all";
  if(simple&&!selected){const filters=el("div","chips");filters.setAttribute("role","group");filters.setAttribute("aria-label","Template type");const controls=[];
    for(const [mode,label] of [["all","All templates"],["speak","Can speak"],["noscript","No script needed"]]){const b=el("button","chip",label);b.type="button";b.setAttribute("aria-pressed",String(speechFilter===mode));b.onclick=()=>{speechFilter=mode;ls.set("dc_template_speech_"+me.id,mode);searchCount=6;controls.forEach(([k,v])=>v.setAttribute("aria-pressed",String(k===mode)));render();};controls.push([mode,b]);filters.append(b);}p.append(filters);
  }
  p.append(list);
  box.append(p);if(!selected){if(simple&&typeof canSample!=="undefined"&&canSample)box.append(sampleInventory());box.append(shelves);}
  function cards(host,items,count,more){
    const g=el("div","rd-grid");
    items.slice(0,count).forEach(m=>{
      const tile=el("div","tg-tile"), a=el("a","rd-card");
      a.href="#ready/"+m.id; a.onclick=()=>{ tapped=m.id; };
      const s=sampleOf(m), pic=cardPic(m), top=el("div","rd-top");
      if(pic){ const im=el("img"); im.onerror=()=>{ top.classList.add("no"); top.replaceChildren(el("span",null,m.e)); }; im.src=pic; im.alt=""; im.loading="lazy"; top.append(im); }
      else if(m.tr) poster(m,top);
      else { top.classList.add("no"); top.append(el("span",null,m.e)); }
      const d=el("div","rd-txt");
      d.append(el("b",null,m.t));
      if(simple){
        const tag=el("span",null,templateBadge(m));tag.style.cssText="display:block;white-space:normal;overflow:visible;-webkit-line-clamp:unset;"+(templateSpeech(m)!=="none"?"color:var(--neon,#8f1a5f);font-weight:700":"");d.append(tag);
      }else if(m.worldActivity&&m.talking){
        const tag=el("span",null,"🎙 Talking video · script + saved voice");
        tag.style.cssText="display:block;white-space:normal;overflow:visible;-webkit-line-clamp:unset;color:var(--neon,#8f1a5f);font-weight:700";
        d.append(tag);
      }else d.append(el("span",null,m.product?"Product required":m.tr?"21 sec trailer":"15 sec video"));
      d.append(el("strong",null,"Use template →"));
      a.append(top,d); tile.append(a);
      if(s&&s.v){
        const w=el("button","btn ghost","▶ Watch sample"); w.type="button";
        w.setAttribute("aria-label","Watch sample for "+m.t);
        w.onclick=()=>watch(s,exList(m)); tile.append(w);
      }
      g.append(tile);
    });
    host.append(g);
    if(items.length>count){
      const b=el("button","btn ghost","Show more templates ↓"); b.type="button";
      b.onclick=()=>{ more(); list.querySelectorAll(".rd-card")[count]?.focus(); }; host.append(b);
    }
  }
  let allProductTemplates=false;
  function render(){
    list.replaceChildren();
    const words=find.toLowerCase().trim().split(/\s+/);
    if(selected){
      const results=ccProductTemplates(templateCatalog(),selected,{all:allProductTemplates,query:find});
      if(!results.length)list.append(el("p","tiny","No matching templates. Try another search, or go back to Find an Idea or Make My Own."));
      cards(list,results,searchCount,()=>{searchCount+=6;render();});
      if(!words[0]&&ccProductTemplates(templateCatalog(),selected,{all:true}).length>ccProductTemplates(templateCatalog(),selected).length){
        const more=el("button","btn ghost",allProductTemplates?"Show my best matches":"See all product templates");
        more.type="button";more.onclick=()=>{allProductTemplates=!allProductTemplates;searchCount=6;render();};list.append(more);
      }
      return;
    }
    if(simple&&(words[0]||speechFilter!=="all")){
      const results=templateCatalog().filter(m=>templateMatches(m,find,speechFilter));
      list.append(el("p","tiny",results.length?results.length+" matching templates":"No matching templates. Try another search or choose All templates."));
      cards(list,results,searchCount,()=>{searchCount+=6;render();});return;
    }
    if(words[0]){
      const results=templateCatalog().filter(m=>{
        const info=[m.t,R.cats.find(z=>z[0]===m.c)?.[1],m.best,m.d,...m.shots,...m.settings,m.tr?"movie trailer film":"",m.worldActivity&&m.talking?"AI influencer talking video script saved voice teach education":""].join(" ").toLowerCase();
        return words.every(w=>info.includes(w));
      });
      list.append(el("p","tiny",results.length?results.length+" matching templates":"No matches. Try coffee, gym or travel."));
      cards(list,results,searchCount,()=>{searchCount+=6; render();});
      return;
    }
    groups().forEach(([key,title])=>{
      const items=key==="easy"?starters.map(id=>templateCatalog().find(m=>m.id===id)).filter(Boolean):templateCatalog().filter(m=>key==="all"||(key==="world"?!!m.worldActivity:key==="influencer"?(simple?templateSpeech(m)!=="none":!!(m.worldActivity&&m.talking)):key.split(" ").includes(m.c)));
      const b=el("button","tg-group"), open=active===key;
      b.type="button"; b.dataset.group=key;
      b.setAttribute("aria-expanded",String(open));
      b.append(el("span",null,title),el("small",null,items.length+(open?"  ▴":"  ▾")));
      list.append(b);
      b.onclick=()=>{
        active=open?"":key; expandedCount=6; ls.set(memory,active); render();
        const next=list.querySelector('[data-group="'+key+'"]'); next.focus({preventScroll:true});
        next.scrollIntoView({block:open?"nearest":"start"});
      };
      if(!open) return;
      if(key==="influencer")list.append(el("p","tiny",simple?"Choose a template marked Talking video or Can speak. Add your own words and use your saved voice.":"Choose a talking template, your character, a saved location and the exact words she will say."));
  if(key==="talk"){ const d=el("button","st-door"), t=el("span"); d.type="button"; d.style.cssText="border:0;width:100%;font:inherit;text-align:left;cursor:pointer"; t.append(el("b",null,"🎙️ Podcast Reel"), el("small",null,"Your character really talks: your topic, or your own words.")); d.append(t, el("span","btn","Make one →")); d.onclick=()=>podOpen(who&&who.id); list.append(d); }
      cards(list,items,key==="influencer"&&!simple?items.length:expandedCount,()=>{expandedCount+=6; render();});
    });
  }
  catalogRefresh=render;
  q.oninput=()=>{ find=q.value; searchCount=6; render(); }; render();
}

// What the records say about these looks. null = couldn't look, which never counts as "gone".
const recs=async ids=>{ try{ const { data, error }=await sb.from("make_jobs").select(productPicturePreview()?"id,status,result_path,character_id,world_scene_kind,world_location_slot,world_location_version":"id,status,result_path,character_id").eq("user_id",me.id).in("id",ids); if(error||!data) return null;
      if(data.length<ids.length){ const { data:s }=await sb.auth.getSession(); if(!s||!s.session) return null; } return data; }catch(e){ return null; } };

// ---- one video
async function one(m){
  const box=$r(); box.innerHTML="";const simple=easyTemplates();
  // On the test site, the two routes are explicit. Never silently substitute one for the other.
  if(m.premiumLip){
    const at=seq,owner=me?.id;box.append(el("p","tiny","Checking Signature Lip Combo…"));
    let yes=false;try{yes=!!window.LIPCOMBO&&await window.LIPCOMBO.ready();}catch{}
    if(at!==seq||curPane!=="ready"||me?.id!==owner)return;
    box.innerHTML="";return lipCombo(m,box,yes);

  }
  // Preserve legacy behavior outside the test-only simplified catalog.
  if(!simple&&m.combo&&window.LIPCOMBO){ const at=seq; box.append(el("p","tiny","Opening your template…")); const yes=await LIPCOMBO.ready(); if(at!==seq||curPane!=="ready") return; box.innerHTML=""; if(yes) return lipCombo(m,box); }
  const back=el("a","ca-back","← Back to templates"); back.href="#ready"; box.append(back);
  const p=el("div","panel rd-one"); p.dataset.readyStage="character"; box.append(p); const s=sampleOf(m);
  const head=el("div","rd-head"), E=exList(m); const still=stills[m.t.toLowerCase()]; if(s) head.append(playTile(s,"rd-tile",E)); else if(still){ const w=el("div","rd-tile"), im=el("img"); im.src=still; im.alt=""; w.append(im); head.append(w); } else if(m.tr){ const w=el("div","rd-tile"); poster(m,w); head.append(w); } const ht=el("div"); ht.append(el("h1",null,m.e+" "+m.t), el("p","muted",simple?templateBadge(m):m.tr?"A 21-second movie trailer · words, movie sound and title added for you":"15 seconds · 5 moments · natural sound")); if(m.d) ht.append(el("p",null,m.d)); if(s) ht.append(el("p","tiny",productPicturePreview()?"Example only. Your chosen character stars in your video.":s.v?"Tap the picture to watch one that's finished.":"Tap the picture to see it big.")); else if(still&&productPicturePreview())ht.append(el("p","tiny","Example only. Your chosen character stars in your video.")); head.append(ht); p.append(head);
  if(E.length>1){ const D=el("details","rd-more"), w=el("div","rd-row"); D.append(el("summary",null,"👀 See "+E.length+" examples")); D.ontoggle=()=>{ if(D.open&&!w.childNodes.length) E.forEach(z=>{ const f=el("figure"); f.append(playTile(z,"rd-tile",E)); w.append(f); }); }; D.append(w); p.append(D); }
  const refresh=()=>one(m);
  const cast=starring(refresh);
  cast.firstChild.textContent=simple?"Choose your character":"2 · Who’s starring?";
  if(chars.length){
    const rail=el("div","tg-cast");
    const choices=who?[who,...chars.filter(c=>c.id!==who.id)]:chars;
    choices.slice(0,5).forEach(c=>{
      const b=el("button"); b.type="button"; b.title=c.name; b.dataset.lock="1";
      b.setAttribute("aria-pressed",String(c.id===who?.id));
      b.append(castFace(c,44),el("span",null,c.name));
      b.onclick=()=>selectStar(c); rail.append(b);
    });
    const add=el("a",null,"＋ New"); add.href="#builder";
    add.onclick=()=>backTo.set(location.hash,backName()); rail.append(add);
    cast.firstChild.after(rail);
    const picker=cast.querySelector(".cp");
    if(chars.length<=5) picker.hidden=true;
    else picker.querySelector(".cp-btn b").textContent="View all characters ("+chars.length+")";
    function selectStar(c){
      if(!c.sheet_path) return needSheet(cast.querySelector(".rd-need"),c,refresh);
      who=c; starPick.set(c); ls.set("dc_ready_who_"+me.id,c.id); refresh();
    }
  }
  let castBlock=cast;
  if(simple&&who){castBlock=el("details","rd-step");castBlock.append(el("summary",null,"Character: "+who.name+" · Change"),cast);}
  p.append(castBlock);
  if(!who) { p.append(el("p","tiny","Make a character and a sheet first, then come back here.")); return; }
  if(!fits(m)){ p.append(el("p",null,"This one is made for women. Pick another character, or another video.")); return; }
  // 🗣️ Three ways to share a My World video (Dec 28 2026): no talking, her voice over the video, or talking to the camera.
  const canSay=simple||!!m.worldActivity&&!m.talking&&!isToon(who.lock||""), sayKey="dc_say_"+me.id+"_"+who.id+"_"+m.id;
  let sayHow=canSay?(ls.get(sayKey,{})||{}).how||(simple&&m.talking?"talk":"none"):"none";

  if(simple&&!speechModes.some(([id])=>id===sayHow))sayHow="none";
  // Dramatina sent her here to make this one talk: the same character and video, within the last 15 minutes.
  const sent=window.DCTalk&&window.DCTalk.id===m.id&&window.DCTalk.star===who.id&&window.DCTalk.owner===me?.id&&Date.now()-window.DCTalk.at<9e5?window.DCTalk:null;
  if(sent&&canSay&&!sent.used&&!m.product){ sent.used=true; ls.set(sayKey,{...(ls.get(sayKey,{})||{}),how:"talk"}); sayHow="talk"; }
  const usesWorldTalking=!!m.worldActivity&&!m.product&&!isToon(who.lock||"")&&(!simple?m.talking||sayHow==="talk":sayHow==="talk");
  if(simple) speechChoices({host:p,m,star:who,sayKey,how:sayHow,change:k=>{ls.set(sayKey,{...(ls.get(sayKey,{})||{}),how:k});one(m);},nativeWorld:usesWorldTalking,still:()=>p.isConnected,product:()=>m.product?selectedProduct()||prod:null});
  if(canSay&&!simple){
    const S=el("div","rd-step rd-say"), row=el("div","rd-btns"), hint=el("p","tiny"); S.append(el("h2",null,simple?"Should "+who.name+" speak?":"How should "+who.name+" share this?"),row,hint);
    const ways=[["none","🎵 No talking","Just the moment. Add your own music and words in the app."],["voice","🎙️ Voiceover","You hear "+who.name+"’s voice while the video plays. Film it first, then add the words."],...(m.product?[]:[["talk","🗣️ Talks to the camera",who.name+" says your words to the camera in one steady shot, up to 30 seconds."]])];
    if(!ways.some(w=>w[0]===sayHow)) sayHow="none";
    ways.forEach(([k,t,d])=>{ const b=el("button",k===sayHow?"btn":"btn ghost",t); b.type="button"; b.dataset.say=k; b.dataset.lock="1"; b.setAttribute("aria-pressed",String(k===sayHow)); if(k===sayHow) hint.textContent=d; b.onclick=()=>{ if(k===sayHow) return; ls.set(sayKey,{...(ls.get(sayKey,{})||{}),how:k}); one(m); }; row.append(b); });
    if(m.product){ const lean=typeof ccLeanOn==="function"&&ccLeanOn(),b=el("button","btn ghost",lean?"Make a talking ad":"🗣️ Talk about it in Product Video →"); b.type="button"; if(lean)b.onclick=()=>{if(who){scWho=who;starPick.set(who);}productStudio(selectedProduct()||prod||null);};else b.dataset.productStudio=""; row.append(b); hint.textContent+=lean?" A talking ad uses the ad tool's voice. To use your saved voice, make a picture in Create Content and then tap Make it move.":" To have "+who.name+" talk while showing your real product, use Product Video."; }
    p.append(S);
  }
  // Speaking activities use the existing My Voice state machine and an approved room.
  // All 50 native activities and the legacy catalog remain unchanged outside the enabled pilot.
  if(m.worldActivity&&!m.product&&who.sheet_path&&!isToon(who.lock||"")&&(!simple||usesWorldTalking)){
    const star=who,owner=me?.id;
    try{
      if(!window.DCInfluencer)await (window.DCInfluencerLoad||=(readyAdd("world/influencer-ui.js").catch(e=>{window.DCInfluencerLoad=null;throw e;})));
      if(!p.isConnected||me?.id!==owner||who?.id!==star.id)return;
      if(simple&&(m.talking||sayHow==="talk")&&!window.DCInfluencer?.supports(m.id)){p.append(el("p","tiny","Speaking is not available for this template. No picture or voice has been requested."));return;}
      if(window.DCInfluencer?.supports(m.id)&&(m.talking||sayHow==="talk")){
        const preview=await window.DCInfluencer.status(sb,star);
        if(!p.isConnected||me?.id!==owner||who?.id!==star.id)return;
        if(preview){
          await (window.DCInfluencerVoiceLoad||=(Promise.all([window.DCVoiceAudio?.supportsGoogle38?Promise.resolve():readyAdd("world/voice-audio.js"),window.DCVoiceUI?.supportsRetry?Promise.resolve():readyAdd("world/voice-ui.js")]).catch(e=>{window.DCInfluencerVoiceLoad=null;throw e;})));
          if(!p.isConnected||me?.id!==owner||who?.id!==star.id)return;
          if(!window.DCVoiceUI?.supportsRetry||!window.DCVoiceAudio?.supportsGoogle38)throw Error("Refresh to load the updated voice tools.");
          head.replaceChildren(ht);ht.replaceChildren(el("h1",null,m.e+" "+m.t),el("p","muted","Talking video · up to 30 seconds · your saved voice"));
          const host=el("div","rd-step");p.append(host);p.dataset.readyStage="influencer";
          window.DCInfluencer.mount({host,owner,character:star,activity:m,client:sb,initial:preview,still:()=>p.isConnected&&me?.id===owner&&who?.id===star.id,
            openWorld:()=>{if(simple)return worldDialog(star);backTo.set(location.hash,m.t);castGo(star.id);},chooseVoice:cb=>vcOpen(star,cb),
            getVoiceKey:v=>v.provider==="eleven"?elKeyGet():vcKeyGet(),setVoiceKey:(v,k)=>v.provider==="eleven"?elKeySet(k):vcKeySet(k),getPayment:()=>walPays()?{payment:"credits"}:{payment:"key",key:kieKeyGet()},
            writeScript:scriptFor(star),
            picturePrice:q=>walPays()?(wal.prices?.picture_markup?"about "+walFmt(Math.max(1,Math.ceil((q?16:4)*0.5*wal.prices.picture_markup-1e-9)))+" credits":""):"about "+(q?8:2)+"¢", // the same sum as the quote in the database
            chatPicture:async({prompt,room,exportOnly=false})=>{let roomUrl="";if(room){const {data}=await sb.storage.from("character-worlds").createSignedUrl(room.path,3600);roomUrl=data?.signedUrl;if(!roomUrl)throw Error("Couldn't reach the saved location. Try again.");}
              if(typeof DC_CREATIVE!=="undefined")prompt=DC_CREATIVE.realismPrompt(prompt);
              if(exportOnly)return externalPromptDialog({prompt,sheet:star.sheet_path,who:star.name,refs:roomUrl?[{url:roomUrl,label:room.label}]:[],still:()=>p.isConnected&&me?.id===owner&&who?.id===star.id});return gptPic({title:"Make it in ChatGPT",who:star.name,sheet:star.sheet_path,prompt,send:{character_id:star.id},creative:true,extraRefs:roomUrl?[{url:roomUrl,label:room.label}]:[]});},
            savePicture:async(got,title)=>{let id=got.shoot_id;if(!id){const r=await gptImport({target:"look",character_id:star.id,image:got.image,import_id:got.import_id,outfit:title});if(!r?.ok||!r.creation_id)throw Error((r?.error||"Couldn't save your picture.")+" Your picture is kept here; try saving it again.");id=r.creation_id;}
              const {data:row,error}=await sb.from("shoot_list").select("id,title,category,character_id,picture_path,video_path,created_at").eq("id",id).eq("user_id",owner).eq("character_id",star.id).maybeSingle();if(error||!row?.picture_path)throw Error("Couldn't open your picture. Try again.");
              const url=await shootUrl(row.picture_path);if(!url)throw Error("Couldn't open your picture. Try again.");return {row,url};},
            talkBox:(row,words)=>{const d=mkMoveBox(row,{character:star,words});d.open=true;return d;},
            ...(sent?{prefill:{slot:sent.slot,topic:sent.topic}}:{})});
          return;
        }
        if(m.talking||sayHow==="talk"){p.append(el("p","tiny","This talking video is not available for this character right now. No picture or voice has been requested."));return;}
      }
    }catch(e){
      if(!p.isConnected||me?.id!==owner||who?.id!==star.id)return;
      if(!m.talking&&sayHow!=="talk"){console.log("talking tools",e);}else{
      // A failed load must not silently switch a talking project to native video-model speech.
      p.append(el("p","tiny","The talking activity could not load. Refresh to try again."));return;}
    }
  }
  // Everything below belongs to this character and this video, even if she picks someone else while it works.
  p.dataset.readyStage="loading"; const star=who, key=star.id+":"+m.id, slot=mixKey(m,star), previous=mixOf(m,star), x=tapped===m.id&&!busy[key]&&!ready[key]&&previous.filmed?tapMix(m,star):previous, mine="dc_last_"+me.id, save=()=>{ if(!ls.set(slot,keep(x))) toast("Your progress could not be saved on this device. Keep this tab open."); try{sessionStorage.removeItem(draftKey); if(x.looks.some(l=>l.file))sessionStorage.setItem(draftKey,JSON.stringify(x.looks.map(l=>l.file?{file:l.file,parts:l.parts}:null)));}catch(e){toast("Keep this tab open. This outfit is too large to restore after refresh.");} if(x.looks.some(l=>l.job)) ls.set(mine,{ c:star.id, n:star.name, m:m.id, t:m.t, at:Date.now() }); }; if(tapped===m.id) tapped=""; ls.set(slot,keep(x)); if(!x.filmed)ls.set("dc_ready_draft_"+me.id,{c:star.id,m:m.id});
  const draftKey="dc_upload_"+slot;
  try{
    const files=JSON.parse(sessionStorage.getItem(draftKey)||"[]");
    x.looks.forEach((l,i)=>{const f=files[i]; if(f&&!l.cl&&!l.st&&f.file?.startsWith("data:image/")) Object.assign(l,f,{own:1});});
  }catch(e){}
  const world=m.worldActivity&&window.DCWorldTapGo?await window.DCWorldTapGo.forActivity({activity:m.worldActivity,character:star,client:sb}):null;
  if(!p.isConnected)return;
  const worldHost=world?el("div","rd-step"):null;let worldClaimsReady=!world;
  // Keep specialized My World activities and trailers unchanged. The same approved
  // location library supplies only ordinary compatible templates on the approved Studios.
  const locModule=productPicturePreview()&&!world&&!m.worldActivity&&!m.tr?await import("./template-locations.mjs?v=20261229closet1").catch(()=>null):null;
  if(!p.isConnected)return;
  const roomHost=(locModule?.compatibleSlots(m.id).length||x.templateRoom)&&productPicturePreview()&&!world&&!m.tr?el("div","rd-step"):null;
  let roomChoices=[], roomLoaded=false, roomReadOK=false;
  const roomWanted=()=>!!(roomHost&&x.templateRoom);
  const roomKey=r=>r?.slot&&r?.version?r.slot+":"+r.version:"";
  const selectedRoom=()=>roomWanted()?roomChoices.find(r=>roomKey(r)===roomKey(x.templateRoom))||null:null;
  const roomScope=()=>roomWanted()?roomKey(x.templateRoom):"";
  const roomReady=()=>!roomWanted()||!!selectedRoom()&&productQuote?.world_location===true;
  const roomMismatch=()=>!!roomHost&&x.looks.some(l=>l.url&&roomKey(l.room)!==roomScope());
  const pictureNeeded=l=>!l.url||!!roomHost&&roomKey(l.room)!==roomScope();
  const roomLabel=()=>selectedRoom()?star.name+"’s "+selectedRoom().label:roomWanted()?"Choose a saved place again":"Use the template’s place";
  const worldWhere=()=>world?world.where(whereOf(m,x),x):roomWanted()?roomLabel():whereOf(m,x);
  if(worldHost)p.append(worldHost);
  let locationSummary=null;const A=el(m.tr||simple?"div":"details","rd-step"); const drawStory=()=>{ A.innerHTML=""; if(m.tr){ drawTrailer(); return; }if(locationSummary)locationSummary.textContent=cap(worldWhere())+". Use this suggested location or change scene details below."; if(!simple){const sm=el("summary"); sm.append(el("h2",null,"4 · What happens and where")); A.append(sm);} const ol=el("ol"); shots(m,x).forEach(t=>ol.append(el("li",null,plain(t)))); A.append(ol, el("p","tiny","📍 "+cap(worldWhere())+"."), el("p","tiny rd-mix","🎬 "+cap(opts(m,"time")[x.time])+" · "+opts(m,"light")[x.light]+" · filmed "+opts(m,"cam")[x.cam]+" · "+opts(m,"mood")[x.mood]+"."));
  };
  // 🎬 Movie trailers: the whole story to read, with the words that will be on screen. Shuffling is free; the star and the product stay.
  const prodName=()=>((prods||[]).find(q=>q.id===x.pid)||{}).title||"";
  const drawTrailer=()=>{ const W=TR.words(m,x,prodName()), hd=el("div","tr-head"); hd.append(el("small",null,"Your movie"), el("b",null,W.title)); A.append(el("h2",null,"Your story"), hd); const ol=el("ol","tr-story"); shots(m,x).forEach((t,i)=>{ const li=el("li"); li.append(el("span",null,plain(t)), el("em",null,(i===3&&W.star?"CO-STARRING ":"")+W.w[i])); ol.append(li); });
    const b=el("button","btn tr-sh","🎲 Shuffle the story"); b.type="button"; b.dataset.lock="1"; b.disabled=!!busy[key]; b.onclick=()=>{ roll(m,x); seenMix(m,x); save(); drawStory(); foot(); A.querySelector(".tr-head").classList.add("on"); };
    A.append(ol, el("p","tiny rd-mix","📍 "+cap(whereOf(m,x))+". 🎬 "+cap(opts(m,"time")[x.time])+" · "+opts(m,"light")[x.light]+" · "+opts(m,"mood")[x.mood]+"."), b, el("p","tiny","Free. Shuffle as many times as you like. "+star.name+(x.pid?" and your product stay":" stays")+" the same. The words in gold show on screen.")); }; if(!m.tr) drawStory();
  if(m.tip) p.append(el("p","rd-best",(m.product?"🛍️ ":"💡 ")+m.tip));
  if(m.go && m.go[1]==="podcast") { const g=el("button","btn ghost",m.go[0]); g.type="button"; g.onclick=()=>podOpen(star.id); p.append(g); }
  const productBlocks=[];
  if(m.product){ const bestNote=el("p","rd-best","🛍️ Best for "+m.best+". Your real product stars in it.");p.append(bestNote);productBlocks.push(bestNote);
    const P=el("div","rd-step"); p.append(P);productBlocks.push(P); if(wantProd){ await getProds(); prod=prods.find(q=>q.id===wantProd)||(selectedProduct()?null:prod); wantProd=""; } await drawProd(P,()=>productPicturePreview()?drawLooks():foot()); if(!p.isConnected) return; }
  // Works with or without a product: with one, the shots show it being used and end on the finished look.
  if(m.opt){ if(wantProd||selectedProduct()){ x.pid=selectedProduct()?.id||wantProd; wantProd=""; save(); } const P=el("div","rd-step"); p.append(P);productBlocks.push(P); await drawTrProd(P,x,()=>{ save(); drawStory(); if(productPicturePreview())drawLooks();else foot(); },"No product, just the look",m.best); if(!p.isConnected) return; drawStory(); }
  if(m.tr){ const P=el("div","rd-step"); p.append(P); await drawTrProd(P,x,()=>{ save(); drawStory(); foot(); }); if(!p.isConnected) return; drawStory(); } 
  const L=el("div","rd-step"); const scenePanel=el("div","rd-step");if(simple&&!m.tr)p.append(scenePanel,L,...productBlocks);else{p.append(L);if(m.tr)scenePanel.append(el("h2",null,"4 · Customize your scene"));p.append(scenePanel);} if(m.tr) scenePanel.append(A); else {
    const shuffle=el("button","btn ghost tg-random","🎲 Mix it up");
    shuffle.type="button"; shuffle.dataset.lock="1";
    shuffle.onclick=()=>{ if(busy[key]) return; roll(m,x); seenMix(m,x); save(); drawStory(); A.open=true; foot(); };
    A.open=true; if(roomHost){roomHost.style.cssText="margin:0 0 12px;padding:0;border:0";scenePanel.append(roomHost);}
    const mixNote=el("p","tiny",world||roomHost?"Mix the scene for free. A saved place stays the same.":"Mix the setting, lighting and camera for free. Your character and outfit stay the same.");
    if(simple){if(!roomHost&&!world){locationSummary=el("p","tiny",cap(worldWhere())+". Use this suggested location or change scene details below.");scenePanel.append(el("h2",null,"Location"),locationSummary);}const extra=el("details","rd-more");extra.append(el("summary",null,"See what happens or change scene details"),A,shuffle,mixNote);scenePanel.append(extra);}
    else scenePanel.append(A,shuffle,mixNote);
  } L.append(el("h2",null,simple?"Outfit":"3 · Style "+star.name)); L.append(el("p","tiny","A look is already picked for this scene. Choosing or changing outfits is free. You only pay if you approve making a new picture here.")); const LG=el("div","rd-looks"); L.append(LG);
  // Complete My Look for this video. A new styling needs a new picture; the one already paid for stays in My Looks.
  const FB=el("div"), fk="ready:"+star.id+":"+m.id, kind=x.looks.length>1?"face":"worn"; if(simple&&!m.tr){const styleExtra=el("details","rd-more");styleExtra.append(el("summary",null,"Extra styling options"),FB);L.append(styleExtra);}else L.append(FB);
  const drawFin=()=>{ if(busy[key]) return; FIN.panel(FB,{ c:star, key:fk, kind, collapseOnSave:true, outfit:()=>x.looks.map((l,i)=>{ const q=closetOf(l.cl); return q?q.w:l.own?"":l.st?l.st.w||"":kinds(m,star)[i][l.n]; }).filter(Boolean).join(" / ").slice(0,420), color:()=>x.looks[0].color||"", moment:()=>m.t+", "+whereOf(m,x).slice(0,110),
    onChange:()=>{ if(busy[key]) return; let n=0; x.looks.forEach(l=>{ if((l.url||l.job||l.importPending)&&!l.hold&&(l.own?l.cl||l.file:l.st?l.st.w:true)){ l.url=""; l.job=null; l.importPending=null; l.imported=false; n++; } }); if(n){ made=null; save(); drawLooks(); toast("New styling. Your last picture is safe in My Looks."); } } }); };
  const review=el("div","rd-step tg-check"); p.append(review);
  if(simple){const ext=el("div","rd-step"),cp=el("button","btn ghost","Use my own video generator");ext.append(el("p","tiny","Use the picture prompt above, or copy the video prompt. No Molew Studio credits for copying."),cp);cp.type="button";cp.onclick=()=>{if(!here()||busy[key])return;if(world&&!world.ready()||roomWanted()&&!selectedRoom()){toast("Choose a location first.");return;}if(m.product&&!featuredProduct()){toast("Choose your product first.");return;}
    const star=who,owner=me.id,story=shots(m,x),script=String((ls.get(sayKey,{})||{}).script||"").trim(),movie=m.tr?TR.words(m,x,prodName()):null;
    const exactProduct=m.tr&&x.pid?(prods||[]).find(q=>q.id===x.pid):featuredProduct();
    if(m.tr&&x.pid&&!exactProduct){toast("Choose your product again.");return;}
    const state=()=>JSON.stringify([me?.id,who?.id,worldWhere(),x.pid,productPictureKey(exactProduct),x.looks.map(l=>[l.url,l.job,l.n,l.cl,l.st,l.own,l.color]),shots(m,x),ls.get(sayKey,{}),m.tr?TR.words(m,x,prodName()):null]);
    const scope=state(),still=()=>here()&&me?.id===owner&&who?.id===star.id&&state()===scope;
    const common="Create a vertical 9:16 video for "+m.t+". Preserve the exact character, selected outfit, location, and any featured product. No added people, logos, watermarks or generated text. ";
    const style=["time","light","cam","mood"].map(k=>opts(m,k)[x[k]]).join(", ");
    const speech=simple&&sayHow!=="none"?(sayHow==="voice"?"Narration over the visuals, no lip sync. Use this exact script once: ":"One camera-facing shot, accurate lip sync. Speak exactly: ")+(script||"Add the member-approved script."):(m.s?"Sound direction: "+m.s:"Add no unrequested speech.");
    const prompt=DC_CREATIVE.realismPrompt(common+"Use the attached finished "+(x.looks.length>1?"pictures in order":"picture")+" as exact visual reference. Location and styling: "+worldWhere()+". "+style+".\nActions in order:\n"+story.map((t,i)=>(i+1)+". "+plain(t)).join("\n")+"\nKeep movement natural and believable. "+speech,true);
    // A talking mode is a single talking shot, not a five-shot trailer. Narration is a separate edit.
    const split=m.tr&&sayHow!=="talk";
    const lookWords=i=>{const l=x.looks[i]||x.looks[0],q=closetOf(l?.cl);return q?.w||l?.st?.w||(l?.own?"match the selected outfit reference":lookText(m,x,i,star));};
    const clips=split?story.map((raw,i)=>{const outfit=/^Outfit ([ABC])(?:, long sleeves)?: /i.exec(raw),k=outfit?outfit[1].toUpperCase().charCodeAt(0)-65:0,look=lookWords(k),frame="Look "+(k+1),last=i===story.length-1&&m.last?.[x.place];
      return {label:"Scene "+(i+1),seconds:3,start:frame,video:DC_CREATIVE.realismPrompt(common+"One continuous cinematic shot. "+(last?"Location: "+m.last[x.place]:"Location: "+worldWhere())+". "+style+". Outfit: "+look+". Action: "+plain(raw)+" Keep the character and recurring objects identical across scenes. "+(exactProduct&&i===3?"Use the exact product reference: "+exactProduct.title+". ":"")+(m.s?"Natural scene sound only, when appropriate: "+m.s+". ":"")+"No spoken words or captions inside this clip.",true)};}):[{label:"Video",video:prompt}];
    const notes=split?["Make the opening pictures using the selected looks above (copy picture prompt). Film each scene in order, using the named look as its reference. If your generator only offers longer clips, trim each to about 3 seconds. Add these exact captions in your editor after filming; do not ask the video model to render text.",...movie.w.map((w,i)=>"Scene "+(i+1)+" caption: "+(i===3&&movie.star?"CO-STARRING ":"")+w),"Movie title: "+movie.title+". Add title and end card to finish the roughly 21-second trailer.",sayHow==="voice"?"Add this narration once over the edited trailer: "+(script||"Use your approved script."):"","Return the finished edited trailer to preserve its captions, title and narration."].filter(Boolean).join("\n"):"";
    const extra=x.looks.flatMap((l,i)=>l.url?[{url:l.url,label:split?"Look "+(i+1):"finished picture "+(i+1)}]:[]);
    void portableRefs(star,exactProduct,extra).then(refs=>{if(still())MolewPortable.open({title:m.t,clips,refs,notes,finishedOnly:!!split},portableOptions(m.t,star,still));}).catch(e=>toast(e.message));};p.append(ext);}
 const doneBox=el("div"); p.append(doneBox); const F=el("div","rd-foot"); p.append(F); let made=null; const more=new Set(); // made: the finished video; more: which outfits have their extra choices open
  cur=key; const kept="dc_trailer_"+me.id+"_"+key;
  const here=()=>p.isConnected;
  const featuredProduct=()=>productPicturePreview()?(m.product?prod:m.opt&&!m.tr?(prods||[]).find(q=>q.id===x.pid):null):null;
  const productScope=()=>productPictureKey(featuredProduct());
  let productQuote=null, productChecking=false;
  const nativeNeeded=()=>!!featuredProduct()||roomWanted()||roomMismatch();
  const nativeProduct=()=>nativeNeeded()&&!world&&roomReady()&&productQuote?.open===true&&productQuote.version===1;
  const verifiedRoom=async()=>{
    if(!roomWanted())return true;
    const chosen=selectedRoom(),owner=me.id;
    if(!chosen||!roomReady())return false;
    try{const r=await sb.rpc("dc_world_read",{p_character:star.id});
      return !r.error&&here()&&me?.id===owner&&roomScope()===roomKey(chosen)&&locModule.roomOptions(DC_CREATIVE.approved(r.data),owner,star.id,m.id).some(v=>roomKey(v)===roomKey(chosen)&&v.path===chosen.path);
    }catch{return false;}
  };
  const recordRoom=row=>locModule?.lookRoom(row)||null;
  function drawRoomPicker(){
    if(!roomHost||!here())return;
    roomHost.replaceChildren();roomHost.hidden=false;
    const select=el("select");select.setAttribute("aria-label","Where?");select.style.cssText="display:block;width:100%;max-width:100%;min-height:44px;margin:4px 0 8px";select.dataset.lock="1";select.disabled=!!busy[key];
    const opt=(label,value)=>{const o=el("option",null,label);o.value=value;return o;};
    select.append(opt("Use the template’s place",""));
    if(roomChoices.length){const group=el("optgroup");group.label="My World — "+star.name;for(const r of roomChoices)group.append(opt(r.label,roomKey(r)));select.append(group);}
    if(roomWanted()&&!selectedRoom())select.append(opt(roomLoaded?"Saved place unavailable — choose again":"Checking your saved place…",roomScope()));
    select.value=roomScope();select.onchange=()=>{if(busy[key])return;const chosen=roomChoices.find(r=>roomKey(r)===select.value);x.templateRoom=chosen?{slot:chosen.slot,version:chosen.version}:null;made=null;doneBox.innerHTML="";save();drawRoomPicker();drawStory();drawLooks();};
    roomHost.append(el("h2",null,simple?"Location":"Where?"),select);
    const chosen=selectedRoom();
    if(chosen){const img=el("img");img.alt=star.name+"’s "+chosen.label;img.loading="lazy";img.style.cssText="display:block;width:140px;max-width:100%;height:auto;border-radius:8px;margin:4px 0 8px";img.onclick=()=>img.src&&zoomOpen(img.src,{alt:img.alt});roomHost.append(img,el("p","tiny","Your picture and video will use this saved place."));sb.storage.from("character-worlds").createSignedUrl(chosen.path,300).then(r=>{if(here()&&roomScope()===roomKey(chosen)&&r.data?.signedUrl)img.src=r.data.signedUrl;}).catch(()=>{});}
    else if(roomWanted()&&roomLoaded)roomHost.append(el("p","tiny","Choose a saved place again, or use the template’s place. Nothing is spent."));
    else if(!roomChoices.length)roomHost.append(el("p","tiny",!roomLoaded?"Looking for places in My World…":roomReadOK?"No saved places in My World fit this template yet.":"Couldn't load My World places. You can use the template’s place or refresh to try again."));
  }
  const productPriceFor=n=>walPays()?((Number(productQuote?.credits)>0?walFmt(productQuote.credits*n)+" credits":"price unavailable")):cents(OWN_CR*n);
  const productPriceReady=()=>!walPays()||Number(productQuote?.credits)>0&&Number(productQuote?.reserve)>0;
  async function checkProductMaker(){
    if(productChecking||productQuote||(!featuredProduct()&&!roomHost)||world)return;
    productChecking=true;
    try{
      const {data}=await sb.auth.getSession(); const session=data?.session;
      if(!session||session.user.id!==me.id)throw Error("Sign in");
      const r=await fetch(MK_URL,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token,apikey:SB_KEY},body:JSON.stringify({action:"ready_product_picture_status"})});
      const q=await r.json();
      productQuote=r.ok&&q.ok&&q.version===1?q:{open:false};
      if(roomHost&&locModule&&productQuote.world_location===true&&here()&&me?.id===session.user.id){
        const rooms=await sb.rpc("dc_world_read",{p_character:star.id});
        if(!rooms.error&&here()&&me?.id===session.user.id){roomReadOK=true;roomChoices=locModule.roomOptions(DC_CREATIVE.approved(rooms.data),session.user.id,star.id,m.id);}
      }
    }catch{if(!productQuote)productQuote={open:false};}
    finally{productChecking=false;roomLoaded=true;if(here()){drawRoomPicker();drawStory();drawLooks();}}
  }
  const drop=l=>{ l.job=null; l.room=null; l.importPending=null; l.imported=false; if(!l.cl&&!l.file) l.own=0; if(l.st&&!l.st.w) l.st=null; };
  // A look she paid for is only let go when the records clearly say it failed or never started. Otherwise it's held, and one tap gets it back.
  const settle=async(l,rows,first)=>{ l.wait=0; l.hold=0; if(!l.job||l.url) return; const j=rows&&rows.find(q=>q.id===l.job);
    if(!rows) l.hold=1; else if(!j){ if(l.imported) l.hold=1; else if(first) l.wait=1; else drop(l); } else if(j.character_id!==star.id || j.status==="failed") drop(l);
    else if(j.status==="done"&&j.result_path){ l.room=recordRoom(j); l.url=await shootUrl(j.result_path).catch(()=>"")||""; if(!l.url) l.hold=1; } else if(first) l.wait=1; else l.hold=1; };
  // The looks made earlier come back on a refresh.
  const back2=async()=>{ const L2=x.looks.filter(l=>(l.job||l.importPending)&&!l.url); if(L2.length){ const rows=await recs(L2.map(l=>l.job||l.importPending)); await Promise.all(L2.map(async l=>{
    if(!l.job&&l.importPending){ const j=rows?.find(q=>q.id===l.importPending&&q.character_id===star.id&&q.status==="done"&&q.result_path);
      if(j){l.job=j.id;l.imported=true;l.importPending=null;}
      else return; // no verified receipt yet, do not guess or generate
    }
    await settle(l,rows,true);
  })); }
    if(here()&&!busy[key]) save(); };
  // Looks still going from before: follow them, never start them again.
  const chase=async()=>{ const late=x.looks.filter(l=>l.wait); if(!late.length) return; work("Making the look…"); late.forEach(l=>{ l.wait=0; l.say="Still making it…"; }); drawLooks();
    await Promise.all(late.map(async l=>{ const r=await follow(l.job); if(r&&r.missing) await mkSleep(8000); if(r&&r.url){l.url=r.url;const rows=await recs([l.job]);if(rows)l.room=recordRoom(rows.find(j=>j.id===l.job));} else await settle(l,await recs([l.job])); l.say=""; save(); drawLooks(); })); work(""); drawLooks(); };
  const regain=async()=>{ if(busy[key]) return; work("Getting your look…"); drawLooks(); await back2(); save(); work(""); drawLooks(); await chase(); };
  const handoffs=[];
  let retryImport=null;
  const drawLooks=()=>{ if(!here()) return; LG.innerHTML=""; x.looks.forEach((l,i)=>{ const c=el("div","rd-look"), pic=el("div","rd-pic"); c.append(pic);
      if(l.url){ const im=el("img"); im.src=l.url; im.alt=star.name+" in this outfit"; im.onclick=()=>zoomOpen(l.url,{alt:im.alt}); pic.append(im); } else pic.append(el("span",null,l.say||(l.hold?"Your look is kept 💛":"👗")));
      const t=el("div","rd-lt"); if(l.url&&pictureNeeded(l))t.append(el("p","tiny","This picture was made in a different place. It is saved. Make a new picture for the place you chose.")); if(featuredProduct()&&l.url)t.append(el("p","tiny","Check that "+star.name+" is showing your exact "+featuredProduct().title+" before you film.")); if(x.looks.length>1) t.append(el("b",null,"Look "+(i+1))); t.append(el("p",null,cap(lookText(m,x,i,star))+(l.color&&!l.own?" · in "+l.color:l.color?" · in "+l.color:"")+".")); c.append(t);
      const r=el("div","rd-btns"), bt=(n,fn)=>{ const b=el("button","btn ghost",n); b.type="button"; b.disabled=!!busy[key]; b.onclick=fn; r.append(b); return b; };
      if(l.st&&l.st.w&&!l.url) t.append(el("p","tiny",cap(l.st.w)+"."));
      bt(simple?"Choose from the Closet":"Shop the Closet",()=>shop(l));
      // 🆓 Free in ChatGPT: she makes the look there, brings it back, and pays only to film it.
      handoffs[i]=async(startSaved=false,replaceProduct=false,exportOnly=false)=>{ if(!here()||busy[key]||(productPicturePreview()&&(l.hold||l.importPending))||(!exportOnly&&!replaceProduct&&l.url)) return;
        const existing=replaceProduct||exportOnly?l.url||"":"", oldJob=l.job, featured=featuredProduct(), productKey=productPictureKey(featured), owner=me.id;
        let room=roomWanted()?selectedRoom():null;const locationScope=roomScope(),worldScope=exportOnly&&world?JSON.stringify(world.request(x)):null;
        if(exportOnly&&world){const w=world.request(x);if(!w)return toast("Choose your location first.");if(w.kind==="saved"){const rr=await sb.rpc("dc_world_read",{p_character:star.id});const approved=rr.data?.slots?.find(v=>v.active===true&&v.slot===w.slot)?.approved;if(rr.error||approved?.id!==w.version||!approved.path?.startsWith(owner+"/"+star.id+"/"+w.slot+"/"+w.version+"."))return toast("Your saved place changed. Choose it again.");room={slot:w.slot,version:w.version,path:approved.path,label:worldWhere()};}}
        if(!here()||me?.id!==owner)return;
        if(roomWanted()&&(!room||!exportOnly&&!productQuote?.world_import)){toast("Your saved place is not ready for ChatGPT. Check the location again.");return;}
        if(replaceProduct&&(!existing||!featured&&!pictureNeeded(l)))return;
        const sameProduct=()=>me?.id===owner&&productScope()===productKey&&roomScope()===locationScope&&(!worldScope||JSON.stringify(world.request(x))===worldScope);
        let roomUrl=null;
        if(room){
          if(!await verifiedRoom()||!sameProduct()||!here())return toast("Your saved place changed. Choose it again.");
          if(!startSaved){try{const {data}=await sb.storage.from("character-worlds").createSignedUrl(room.path,3600);roomUrl=data?.signedUrl;}catch{}
            if(!roomUrl)return toast("Couldn't open your saved place. Try again.");}
        }
        let productUrl=null;if(featured&&!startSaved){
          try{const {data,error}=await sb.from("my_products").select("id,image_path").eq("id",featured.id).eq("user_id",owner).maybeSingle();if(error||data?.image_path!==featured.image_path)throw Error();productUrl=await shootUrl(featured.image_path);}catch{}
          if(!productUrl){toast("Couldn't open your selected product photo. Choose it again before you make a picture.");return;}
          if(!here()||!sameProduct()||busy[key])return;
        }
        const cq=closetOf(l.cl), chosen={cl:l.cl, file:l.file, own:l.own, st:l.st, n:l.n, parts:l.parts, color:l.color};
        const selectedPlace=()=>room||(exportOnly&&world)?worldWhere():whereOf(m,x);
        const place=[selectedPlace(),...["time","light","cam","mood"].map(k=>opts(m,k)[x[k]])].join(", ");
        const description=cq?.w||l.st?.w||(l.own?"the exact clothing shown in the attached outfit reference":lookText(m,x,i,star));
        const oimg=(replaceProduct&&existing&&!pictureNeeded(l)?existing:"")||(cq?await closetClothes(cq.id).catch(()=>null):(chosen.own&&chosen.file)||null);
        if(!startSaved&&(cq||chosen.own)&&!oimg) return toast("Please choose your outfit picture again.");
        const details=await FIN.send(star,fk,kind).catch(()=>({}));
        if(!here()||busy[key]||!sameProduct()||(l.url||"")!==existing||l.job!==oldJob||Object.keys(chosen).some(k=>l[k]!==chosen[k])||place!==[selectedPlace(),...["time","light","cam","mood"].map(k=>opts(m,k)[x[k]])].join(", ")) return toast("Your choices changed. Open ChatGPT creation again.");
        const finish=Object.entries(details.finish||{}).map(([k,v])=>k+": "+v).join(", ");
        const words=description.replace(/[.\s]+$/,"")+". "+
          (oimg?"Copy the outfit reference exactly: every garment, cut, fabric, print, fit, length and garment details. Preserve reference footwear and accessories only where no custom styling overrides them. Ignore the reference model’s face, hair and body. Do not substitute or add clothing."+(chosen.parts===2?" Wear both pieces together.":""):"Keep every clothing item in the outfit description.")+
          (chosen.color?" Only change the clothing color to "+chosen.color+"; retain the original cut, print and details.":" Keep the original clothing colors.")+(finish?" Apply these selected styling changes with priority over the reference and outfit description: "+finish+". For each customized category, replace the original item rather than adding a second one; explicit none means omit it. Keep all uncustomized clothing and accessories exactly as shown.":" Preserve the outfit’s original accessories and shoes.")+" The scene must not change the outfit.";

        const productWords=featured?productPictureDirection(featured):"";
        const refs=featured||room?[...(oimg?[{url:oimg,label:"outfit reference"}]:[]),...(productUrl?[{url:productUrl,label:"exact product photo"}]:[]),...(roomUrl?[{url:roomUrl,label:"saved location reference"}]:[])]:[];
        const order=["character sheet",...(oimg?["outfit reference"]:[]),...(featured?["exact product photo"]:[]),...(room?["saved location reference"]:[])];
        const roomWords=room?"Image "+(2+(oimg?1:0)+(featured?1:0))+" is the exact location reference: "+room.label+". Require the image before generating. Keep the room's actual layout, architecture, furniture and materials. Put the character naturally in this exact place, with realistic contact and matching light. The location overrides any other setting. Adapt the template to the place, not the place to the template. ":"";
        const after=startSaved?"Choose a finished picture that shows the character, selected outfit"+(featured?", exact product":"")+(room?", and saved "+room.label:"")+".":"Attach these pictures in order: "+order.join(", ")+".";
        
        const packet={startSaved,title:featured?"Make "+star.name+"’s picture with "+featured.title:"Create "+star.name+"’s look in ChatGPT",who:star.name,after,download:featured||room?null:oimg,extraRefs:refs,sheet:star.sheet_path,
          send:{character_id:star.id,words,place,outfitImage:oimg},
          prompt:(simple&&sayHow==="talk"?"Make one realistic vertical 9:16 camera-facing medium portrait with the face clearly visible, including the selected product if present. ":"Make one realistic vertical 9:16 full-body photo, head to shoes. ")+"Use image 1 as "+star.name+"’s identity reference only. Preserve face, hair, body proportions and skin tone. "+(oimg?"Image 2 is the outfit reference only. If either reference is missing, ask me to attach it before generating. Do not use the clothes from image 1. ":"If image 1 is missing, ask me to attach it before generating. ")+"Dress "+star.name+" in "+words+" Scene: "+place+". "+(featured?((oimg?"Image 3":"Image 2")+" is the exact product reference only. Require this image before generating. "+productWords+" This product instruction overrides any conflicting accessories or styling choices. "):"")+roomWords+" Begin the scene with "+(shots(m,x)[0]||m.t)+". No added text or watermarks." };
        if(typeof DC_CREATIVE!=="undefined")packet.prompt=DC_CREATIVE.realismPrompt(packet.prompt);
        if(exportOnly){await externalPromptDialog({prompt:packet.prompt,sheet:star.sheet_path,who:star.name,refs:[...(oimg?[{url:oimg,label:"outfit reference"}]:[]),...(productUrl?[{url:productUrl,label:"exact product photo"}]:[]),...(roomUrl?[{url:roomUrl,label:"saved location reference"}]:[])],still:()=>here()&&sameProduct()});return;}
        const got=await gptPic(packet);
        if(!got || !here()) return;
        if(room&&!window.confirm("Does your finished picture show the correct "+room.label+(featured?" and "+featured.title:"")+"? This saves your picture for review. No credits are charged."))return;
        let replacing=!!existing;const stillCurrent=()=>here()&&sameProduct()&&(replacing?((l.url||"")===existing&&l.job===oldJob):!l.url)&&!Object.keys(chosen).some(k=>l[k]!==chosen[k])&&place===[selectedPlace(),...["time","light","cam","mood"].map(k=>opts(m,k)[x[k]])].join(", ");
        const bring=async()=>{if(busy[key]||!stillCurrent()){retryImport=null;foot();return toast("Your choices changed. Open creation again.");}
          const current=await FIN.send(star,fk,kind).catch(()=>({})); if(!stillCurrent()||room&&!await verifiedRoom()||!stillCurrent()||JSON.stringify(current.finish)!==JSON.stringify(details.finish)) {retryImport=null;foot();return toast("Your styling changed. Open creation again.");}
          if(replacing){ // Detach the old display only once a replacement was explicitly chosen; My Looks keeps it.
            l.url="";l.job=null;l.room=null;l.imported=false;l.wait=0;replacing=false;
          }
          l.importPending=got.import_id; save(); // keep the exact import ID before sending, including when a response is lost
          work("Bringing in your picture…"); drawLooks();
          try{const r=await gptImport({target:"look",character_id:star.id,outfit:featured?(words+" "+productWords).slice(0,2000):words,...got,...(room?{ready_import_location:{slot:room.slot,version:room.version,template:m.id,accept:true}}:{})});
            if(!r?.ok||!r.job_id||!r.url||room&&roomKey(r.room)!==locationScope)throw Error(r?.error||"Could not verify your picture and saved place.");
            l.job=r.job_id;l.url=r.url;l.room=room?{slot:room.slot,version:room.version}:null;l.imported=true;l.importPending=null;made=null;retryImport=null;save();toast("Picture received ✓ Review it before filming.");
          }catch(e){retryImport={run:bring,current:stillCurrent};mkErr(e.message||"Couldn't bring in that picture. Retry it.");}
          finally{work("");drawLooks();}
        }; await bring(); };
      if(simple)bt("Copy picture prompt",async e=>{const b=e?.currentTarget;if(b)b.disabled=true;try{await handoffs[i](false,false,true);}catch{toast("Couldn't open the prompt. Try again.");}finally{if(b)b.disabled=false;}});
      if(featuredProduct()&&l.url&&!l.hold&&!l.importPending&&!pictureNeeded(l)&&(!roomWanted()||nativeProduct())){
        bt("Fix my product in this picture"+(nativeProduct()&&productPriceReady()?" · about "+productPriceFor(1):""),async e=>{const b=e?.currentTarget;if(b)b.disabled=true;try{if(nativeProduct())await nativeProductLooks(i);else await handoffs[i](false,true);}catch{toast("Couldn't open the picture correction. Try again.");}finally{if(b)b.disabled=false;}});
      }
      bt("Style me again",async e=>{ const b=e&&e.currentTarget; if(b) b.disabled=true; const q=await STY.surprise(star,m,i,man(star),shelfOf(m,star)).catch(()=>null); if(!here()||busy[key]) return; fresh(l); if(q&&q.ph){ l.own=1; l.cl=q.ph; } else if(q) l.st=q; else l.n=other(kinds(m,star)[i].length,l.n); save(); C.hidden=true; drawLooks(); });
      const X=el("details","rd-more"), xs=el("summary",null,"🎨 More choices"), xr=el("div","rd-btns"); X.open=more.has(i); X.ontoggle=()=>{ X.open?more.add(i):more.delete(i); }; X.append(xs,xr);
      if(featuredProduct()&&l.url&&nativeProduct()&&!roomWanted()&&!pictureNeeded(l)&&!l.hold&&!l.importPending){const fixChat=bt("Fix product in ChatGPT",()=>handoffs[i](false,true).catch(()=>toast("Couldn't open ChatGPT. Try again.")));xr.append(fixChat);}
      const cb=bt("🎨 Pick a color",()=>{ const o=c.querySelector(".rd-cols"); if(o){ o.remove(); return; } const w=el("div","rd-cols"); R.colors.forEach(([n,v])=>{ const b=el("button","chip",n); b.type="button"; b.setAttribute("aria-pressed",String(l.color===v)); b.onclick=()=>{ const own=l.own, f=l.file, cl=l.cl, parts=l.parts, st=l.st&&l.st.w?l.st:null; fresh(l); if(own&&(f||cl)){ l.own=1; l.file=f; l.cl=cl; l.parts=parts; } l.st=st; l.color=v; save(); drawLooks(); }; w.append(b); }); X.append(w); }); cb.title="Keep this outfit, change its color"; xr.append(cb); if(l.own && !l.file && !l.cl) cb.hidden=true;
      const fi=el("input"); fi.type="file"; fi.accept="image/*"; fi.hidden=true; fi.disabled=!!busy[key]; r.append(fi); const upload=bt(simple?"Upload an outfit picture":"Use my own outfit",()=>fi.click());
      // Dec 20: one picture, or two (a top and a bottom from separate listings). Two become one picture side by side, so the outfit
      // still goes in as ONE outfit picture (more pictures at once make the face drift).
      fi.multiple=true;
      fi.onchange=async()=>{ const fs=[...(fi.files||[])].slice(0,2); if(!fs.length||busy[key]) return; if((fi.files||[]).length>2) toast("Using the first 2 pictures (a top and a bottom).");
        try{ const ds=await Promise.all(fs.map(shrink)); if(!here()||busy[key]) return; fresh(l); l.own=1; l.file=ds.length>1?await pairUp(ds[0],ds[1]):ds[0]; l.parts=ds.length; save(); drawLooks(); }catch(e){ mkErr("Couldn't read that picture. Try another one."); } };
      if(l.own && l.file && l.parts!==2 && !l.url && !l.hold && !busy[key]){ const ad=el("label","btn ghost","➕ Add a 2nd piece (like the pants)"), f2=el("input"); f2.type="file"; f2.accept="image/*"; f2.hidden=true; ad.append(f2); xr.append(ad);
        f2.onchange=async()=>{ const f=f2.files&&f2.files[0]; if(!f) return; try{ const d=await shrink(f); l.file=await pairUp(l.file,d); l.parts=2; save(); drawLooks(); }catch(e){ mkErr("Couldn't read that picture. Try another one."); } }; }
      if(l.own && l.file && !l.url && !l.hold){ pic.innerHTML=""; const im=el("img"); im.src=l.file; im.alt="Your outfit picture"; im.style.opacity=".75"; pic.append(im); pic.append(el("em",null,"Your picture")); }
      if(l.cl && !l.url && !l.say && !l.hold){ pic.innerHTML=""; const im=el("img"); im.src=closetPic(l.cl); im.alt=""; pic.append(im); pic.style.position="relative";
        // 👀 Free preview (Dec 21): her face on the Closet outfit (those photos stop below the nose), before anything is paid.
        if(false && star.face_path){ const fc=el("div"); fc.style.cssText="position:absolute;left:50%;top:-2%;transform:translateX(-50%);width:36%;aspect-ratio:1;border-radius:50%;border:3px solid #fff;box-shadow:0 4px 14px rgba(0,0,0,.35);background:#ddd center 30%/cover no-repeat"; pic.append(fc);
          faceUrl(star).then(u=>{ if(u) fc.style.backgroundImage='url("'+u+'")'; else fc.remove(); }); pic.append(el("em",null,"👀 Free preview")); }
        else { im.style.opacity=".8"; pic.append(el("em",null,productPicturePreview()?"Outfit reference only":"Picked")); } }
      if(l.st && l.st.k && !l.url && !l.say && !l.hold){ pic.innerHTML=STY.pic(l.st); pic.classList.add("st-sk"); pic.append(el("em",null,"Sketch")); }
      r.firstElementChild.after(upload);
      c.append(r,X); LG.append(c); }); foot(); };
  // The Closet: looks picked for her, the picture outfits, every style, and the looks she already has. Tap one and she wears that one.
  const C=el("div","rd-closet"); C.hidden=true; L.append(C);
  const shop=l=>{ if(busy[key]) return; const n=x.looks.indexOf(l), tg=STY.tagsFor(m,n), done=()=>{ save(); C.hidden=true; C.innerHTML=""; drawLooks(); L.scrollIntoView({behavior:"smooth",block:"start"}); };
    C.hidden=false; C.innerHTML=""; const h=el("div","rd-chead"), H=el("div"); h.append(el("h3",null,"✨ The Closet"+(x.looks.length>1?" · Look "+(n+1):""))); const cx=el("button","btn ghost","✕ Close"); cx.type="button"; cx.onclick=()=>{ C.hidden=true; C.innerHTML=""; LG.scrollIntoView({behavior:"smooth",block:"nearest"}); }; h.append(cx); C.append(h, el("p","tiny","Tap the one you love. "+star.name+" wears it next. Looking is always free."), H);
    STY.panel(H,{ c:star, man:man(star), tags:tg.length?tg:[m.men&&m.men[n]==="polo"?"casual":"lounge"], moment:m.t+", "+whereOf(m,x).slice(0,70), calm:m.c==="faith"||m.c==="biz", now:l.st&&l.st.t, photos:closetFor(m,star).length?b=>photos(b,m,star,l.cl,q=>{ fresh(l); l.own=1; l.cl=q.id; done(); }):null,
      shelf:shelfOf(m,star), onPhoto:id=>{ fresh(l); l.own=1; l.cl=id; done(); }, onPick:q=>{ fresh(l); l.st=q; done(); }, onJob:async j=>{ fresh(l); l.st={ t:"A look you already made", w:"" }; l.job=j.id; l.url=j.url;
        if(roomHost){l.hold=1;done();const rows=await recs([j.id]);if(here()&&l.job===j.id){l.room=recordRoom(rows?.find(q=>q.id===j.id));l.hold=0;save();drawLooks();}}else done(); } });
    C.scrollIntoView({behavior:"smooth",block:"start"}); };
  const todo=()=>x.looks.filter(pictureNeeded);
  const foot=()=>{ if(!here()) return; if((featuredProduct()||roomHost)&&!productQuote&&!productChecking&&!world)void checkProductMaker(); F.innerHTML=""; const n=todo().length, need=todo().reduce((a,l)=>a+costOf(l),0), total=needIn(need); const b=el("button","btn rd-go"); b.type="button";
    const st=busy[key], checkingPay=typeof wal!=="undefined"&&wal.loading&&!kieKeyGet(), selectedProduct=m.product?prod?.title:(m.opt||m.tr)?prodName():"";
    p.dataset.readyStage=st?"busy":m.product&&!prod?"product":x.looks.some(l=>l.hold)?"recover":made&&!n?"finished":n?(x.looks.some(l=>l.importPending)?"pending":"picture"):checkingPay?"payment-check":kieKeyGet()?"film":"video-key";
    review.replaceChildren();if(!simple||m.tr)review.append(el("h2",null,"5 · Review your choices"));
    const line=(label,value,target)=>{
      const row=el("div","tg-line"), edit=el("button","chip","Edit");
      edit.type="button"; edit.disabled=!!st; edit.setAttribute("aria-label","Edit "+label);
      edit.onclick=()=>target.scrollIntoView({block:"center"});
      row.append(el("span",null,label+" · "+value),edit); review.append(row);
    };
    if(!simple||m.tr){review.append(el("div","tg-review",star.name+" · "+m.t+" · "+(m.tr?"21":"15")+" seconds"));
    line("Character",star.name,cast);
    if(selectedProduct) line("Product",selectedProduct,p.querySelector(".rd-prod")||cast);
    x.looks.forEach((l,i)=>line("Look "+(i+1),lookText(m,x,i,star)+(l.color?" · "+l.color:""),LG.children[i]||L));
    if(world)line("Location",world.label(),worldHost);else if(roomHost&&!roomHost.hidden)line("Location",roomLabel(),roomHost);
    line("Scene",[worldWhere(),...["time","light","cam","mood"].map(k=>opts(m,k)[x[k]])].join(" · "),scenePanel);
    if(!st&&!made){
      const change=el("details","tg-change"), leave=el("a","btn ghost","Go to templates");
      leave.href="#ready";
      change.append(el("summary",null,"Changed your mind? Choose another template"),
        el("p","tiny","This opens the template gallery in this tab. Your scene and outfit stay with this template and character. They won’t carry over to a different template. Keep this tab open to retain uploaded clothes."),leave);
      review.append(change);
    }}
    if(world&&!st&&x.worldFilmJob){
      b.textContent="Check my previous film";b.onclick=()=>void recoverWorldFilm();F.append(b,el("p","tiny","A film request may already have started. Check that request before making another."));return;
    }
    if(world&&!st&&!worldClaimsReady){b.textContent="Check previous film status";b.onclick=()=>void refreshWorldClaim().then(foot);F.append(b,el("p","tiny","Check the Studio records before paying for another film."));return;}
    if(world&&!st&&!made&&!world.ready()){
      b.textContent="Choose your location first";b.onclick=()=>worldHost.scrollIntoView({block:"center"});F.append(b);return;
    }
    if(!st&&!roomReady()){
      b.textContent=productChecking?"Checking your saved place…":"Choose your location again";b.disabled=productChecking;b.onclick=()=>roomHost.scrollIntoView({block:"center"});F.append(b);return;
    }
    let methods;
    if(!st&&(!m.product||prod)&&!x.looks.some(l=>l.hold)&&(!made||n)){
      review.append(el("h2",null,simple?(n?"Make your picture first":"Your picture is ready"):(n?"6 · Make your picture":"6 · Check your picture")));
      if(n&&(!roomWanted()||productQuote?.world_import)&&typeof gptPic==="function"){
        const i=x.looks.findIndex(pictureNeeded);
        methods=el("div","tg-methods");
        const chat=el("button",featuredProduct()&&!nativeProduct()?"btn tg-chat":"btn ghost tg-chat",featuredProduct()?"Create in ChatGPT":x.looks.length>1?"Create look "+(i+1)+" in ChatGPT":"Create in ChatGPT");
        const beta=el("p","tiny tg-beta","Automatic handoff · Coming soon");
        const openChat=async showBeta=>{
          if(chat.disabled||existing.disabled)return;
          chat.disabled=existing.disabled=true;
          try{await handoffs[i](showBeta,!!x.looks[i].url);}catch(e){toast("Could not open ChatGPT instructions. Try again.");}
          finally{chat.disabled=existing.disabled=!!x.looks[i].importPending;}
        };
        chat.type="button";
        chat.onclick=()=>openChat(false);
        const existing=el("button","btn ghost","Use a picture from My Creations"); existing.type="button"; existing.onclick=()=>openChat(true);chat.disabled=existing.disabled=!!x.looks[i].importPending;
        methods.append(chat,el("p","tiny",roomWanted()?"Use your character, outfit"+(featuredProduct()?", product":"")+" and saved place in ChatGPT. No Studio picture credits; ChatGPT limits apply.":featuredProduct()?"Your exact product and outfit can be pictured together in ChatGPT. No Studio picture credits; ChatGPT limits apply.":"Free with available ChatGPT image generations. ChatGPT limits apply."),existing);if(!nativeProduct()&&!simple)methods.append(beta);
        if(x.looks[i].importPending){ const check=el("button","btn ghost","Check my saved picture · free"); check.type="button"; check.onclick=regain; methods.prepend(el("p","tiny","A previous picture transfer may have completed. Check it before creating again."),check); }
        if(retryImport?.current()){const retry=el("button","btn ghost","Retry this same picture");retry.type="button";retry.disabled=!!busy[key];retry.onclick=retryImport.run;methods.append(retry);}
        if(nativeProduct()){
          review.append(methods);methods=null;
        }else review.append(methods);
      }else if(!n){
        const pics=el("div","rd-row");
        x.looks.forEach((l,i)=>{const im=el("img"); im.src=l.url; im.alt="Look "+(i+1); im.width=110; im.onclick=()=>zoomOpen(l.url,{alt:im.alt}); pics.append(im);});
        const reset=el("button","btn ghost","Change my look"); reset.type="button"; reset.onclick=()=>L.scrollIntoView({block:"start"});
        review.append(pics,reset,el("p","tiny",simple&&sayHow==="talk"?"Choose a picture below to make it speak. Your video cost is separate.":checkingPay?"Your finished picture is saved. Checking your video payment options…":kieKeyGet()?"If you approve, choose Film it below. You’ll confirm the cost first.":"Your finished picture is saved. Connect your video key below when you’re ready to film. You won’t need to make the picture again."));
      }
    }
    if(!st && m.product && !prod){ b.textContent=simple?"Choose your product above":"📦 Add my product"; b.onclick=()=>{ backTo.set(location.hash,m.t); location.hash="#myproducts"; }; if(prods&&prods.length){ b.textContent="Pick your product above"; b.disabled=true; } F.append(b); return; }
    if(st){ b.disabled=true; b.textContent=st; F.append(b, el("p","tiny",/film/i.test(st)?"This takes about 3 to 6 minutes. You can leave this page. It will be waiting in Recently created and My creations.":/Bringing in/.test(st)?"Saving your finished picture for review. Nothing is being filmed.":"About a minute.")); return; }
    if(x.looks.some(l=>l.hold)){ b.textContent="↻ Get my look back"; b.onclick=regain; F.append(b, el("p","tiny","We couldn't load your look just now. It's kept, and getting it back doesn't cost anything.")); return; }
    if(simple&&sayHow==="talk"&&!usesWorldTalking&&!n){
      b.textContent="Make a talking video from my picture";b.onclick=()=>void openTemplateTalking();F.append(b,el("p","tiny","Choose a picture with your character facing the camera. You will listen to the saved voice and approve the separate video cost."));return;
    }
    if(made && m.tr && !n){ const v=made.tr, q=el("div","rd-row2"), g=el("button","btn ghost","🎬 Film another trailer · about "+filmCost()); g.type="button"; g.onclick=()=>film(); b.dataset.save="1"; if(v){ b.textContent="⬇ Save my trailer"; b.onclick=()=>saveFile(v.key, async()=>v.url, v.title, true, b); q.append(g); } else { b.disabled=!made.stopped; b.textContent=made.stopped?"⬇ Save it without the words":"🎬 Adding the words and sound…"; const rw=made; b.onclick=()=>saveFile("ready:"+rw.shoot_id, async()=>rw.url, m.t, true, b); } F.append(b); if(v) F.append(q); return; }
    if(made && !n){ const q=el("div","rd-row2"), g=el("button","btn ghost","🎬 Film a new version · about "+filmCost()), r=made; g.type="button"; g.onclick=()=>{ roll(m,x); save(); drawStory(); film(); }; b.textContent="⬇ Save my video"; b.dataset.save="1"; b.onclick=()=>saveFile("ready:"+r.shoot_id, async()=>r.url, m.t, true, b); q.append(g); F.append(b,q); return; }
    if(n&&nativeNeeded()){
      if(x.looks.some(l=>l.importPending)){b.textContent="Check my saved picture";b.onclick=regain;F.append(b);return;}
      if(!nativeProduct()){
        const msg=el("p","tiny",productChecking?"Checking picture making…":roomWanted()||roomMismatch()?"Picture making is unavailable. Check again or choose a different place.":"You can use ChatGPT or choose a saved picture above.");
        F.append(msg);
        if(!productChecking&&!world){const retry=el("button","btn ghost","Check picture making again");retry.onclick=()=>{productQuote=null;void checkProductMaker();foot();};F.append(retry);}
        return;
      }
      if(checkingPay||!productPriceReady()){b.textContent="Checking picture price…";b.disabled=true;F.append(b);return;}
      if(!kieKeyGet()){b.textContent="Connect my picture key";b.onclick=()=>keysOpen(()=>{keysState();balAt=0;bal().then(foot);foot();},"kie","picture");F.append(b);return;}
      b.textContent=(simple?"Review picture cost":n>1?"Make my pictures":"Make my picture")+" · about "+productPriceFor(n);
      b.onclick=()=>nativeProductLooks();const alternative=review.querySelector(".tg-methods");review.insertBefore(b,alternative);review.insertBefore(el("p","tiny","Your character and outfit"+(featuredProduct()?", "+featuredProduct().title:"")+(selectedRoom()?", and saved "+selectedRoom().label:"")+" go into the same picture. Check it before making a video."),alternative);
      return;
    }
    if(checkingPay){
      b.textContent=n?"Checking Studio credit options…":"Checking video access…"; b.disabled=true;
      (methods||F).prepend(b,el("p","tiny","Checking whether you can use Molew Studio credits or need your own key. Nothing is being created."));
      return;
    }
    if(!kieKeyGet()){
      b.textContent=n?"Create here · Connect my picture key":"🔑 Connect my video key";
      b.onclick=()=>keysOpen(()=>{ keysState(); balAt=0; bal().then(foot); foot(); },"kie",n?"picture":"video");
      (methods||F).prepend(b,el("p","tiny",n?"A kie.ai key is needed to create here. You can create your picture in ChatGPT or choose a saved picture without it.":"The same kie.ai key works for pictures and videos. Your picture is already saved. Connect the key on this device to film; you’ll confirm the cost before filming."));
      return;
    }
    if(n){ b.textContent=(simple?"Review picture cost":n>1?"Make these looks":"Make this look")+" · about "+costTxt(total); b.onclick=()=>looks(); } else { b.textContent=(simple?"Review video cost · ":featuredProduct()||roomWanted()?"Make my video · about ":"🎬 Film it · about ")+filmCost(); b.onclick=()=>film(); }

    if(methods) methods.prepend(b,el("p","tiny",simple?"Make the picture first. You can stop after the picture; video costs extra.":"Choosing outfits is free. A new picture costs credits only after you approve the price. Your earlier pictures stay in My Looks.")); else F.append(b);
    const low=credits!=null && credits<(n?total:filmIn()), msg=el("p","tiny"); msg.textContent=n?"":"Love the look? Film it."; if(credits!=null) msg.textContent+=" You have "+Math.floor(credits).toLocaleString()+" credits."; F.append(msg);
    if(low){ const w=el("p","rd-low"); w.append("You need about "+Math.ceil((n?total:filmIn())-credits)+(n?" more credits to create here. ":" more credits to film. ")); const r=el("span","rd-row2"), a=el("a","btn","Add credits →"), ck=el("button","btn ghost","I added them"); a.style.setProperty("color","#fff","important"); a.style.setProperty("background","#8f1a5f","important"); a.style.textDecoration="none"; a.style.textAlign="center"; a.href="https://kie.ai"; a.target="_blank"; a.rel="noopener noreferrer"; if(crOn()){ a.removeAttribute("target"); a.href="#"; a.onclick=ev=>{ ev.preventDefault(); walOpen(); }; } ck.type="button"; ck.onclick=()=>{ balAt=0; ck.textContent="Checking…"; bal().then(foot); }; r.append(a,ck); w.append(r); F.append(w); if(!n) b.disabled=true; }
  };
  const lock=()=>p.querySelectorAll("button[data-lock],.cp-btn").forEach(b=>b.disabled=!!busy[key]);
  // She may leave and come back while it works. Then this page was drawn again, so the new one is told.
  const work=t=>{ if(t) busy[key]=t; else delete busy[key]; if(here()){ lock(); foot(); } else if(cur===key && curPane==="ready" && openId===m.id){ const g=$r().querySelector(".rd-go"); if(t){ if(g) g.textContent=t; } else one(m); } };
  async function openTemplateTalking(){
    if(!here()||busy[key]||todo().length||!roomReady()||!me?.id)return;
    const owner=me.id, chosen=x.looks.filter(l=>l.url&&l.job&&!l.hold&&!l.importPending);
    if(!chosen.length)return toast("Make or choose your saved picture first.");
    const snapshot=JSON.stringify(chosen.map(l=>l.job)), scope=productScope(), loc=roomScope();
    const valid=()=>here()&&me?.id===owner&&who?.id===star.id&&!busy[key]&&scope===productScope()&&loc===roomScope()&&snapshot===JSON.stringify(x.looks.filter(l=>l.url&&l.job&&!l.hold&&!l.importPending).map(l=>l.job));
    if(!valid())return;
    const speech=el("div","rd-step");doneBox.replaceChildren(speech);
    speech.append(el("h2",null,"Choose a picture to speak"),el("p","tiny","A talking video is one steady, camera-facing shot, not the original five-shot reel. If needed, a free copy of the picture is saved for speaking. Your original stays saved."));
    try{
      const jobs=await recs(chosen.map(l=>l.job));if(!valid()||!speech.isConnected)return;
      if(!jobs)throw Error("Your pictures could not be checked. Try again.");
      for(const l of chosen){
        const j=jobs.find(q=>q.id===l.job&&q.status==="done"&&q.character_id===star.id&&q.result_path);
        if(!j)continue;
        if(!j.result_path.startsWith(owner+"/"))continue;
        const {data:rows,error}=await sb.from("shoot_list").select("id,title,category,character_id,picture_path,video_path").eq("user_id",owner).eq("character_id",star.id).eq("picture_path",j.result_path).limit(1);
        if(!valid()||!speech.isConnected)return;if(error)continue;
        const b=el("button","btn ghost","Use this picture"),im=el("img");im.src=l.url;im.alt="Your saved picture";im.width=110;b.type="button";
        const tile=el("div","rd-row");tile.append(im,b);speech.append(tile);
        b.onclick=async()=>{
          if(!valid()||!speech.isConnected||b.disabled)return;
          if(!String((ls.get(sayKey,{})||{}).script||"").trim())return toast("Write or paste your script above first.");
          // Native outfits often live only in My Looks. Save a verified duplicate
          // for the voice tool; never spend credits or share the original storage
          // path with a new album record. Persist the retry ID before uploading.
          const buttons=[...speech.querySelectorAll("button")];buttons.forEach(q=>q.disabled=true);
          try{
            let row=rows?.[0];
            if(!row){
              b.textContent="Saving a copy · free…";
              const memo="dc_ready_voice_source_"+owner+"_"+star.id+"_"+j.id;
              const id=ls.get(memo,null)||crypto.randomUUID();if(!ls.set(memo,id))throw Error("Couldn't save the retry ID on this device.");
              const url=await shootUrl(j.result_path);if(!url||!valid())throw Error("Couldn't open the saved picture.");
              const response=await fetch(url);if(!response.ok)throw Error("Couldn't open the saved picture.");
              const image=await gptShrink(await response.blob());if(!valid()||!speech.isConnected)return;
              const got=await gptImport({target:"look",character_id:star.id,import_id:id,image,outfit:m.t+" · approved picture for talking video"});
              if(!got?.ok||!got.storage_verified||!got.creation_id)throw Error(got?.error||"Couldn't save the picture copy. Retry this same picture.");
              if(!valid()||!speech.isConnected)return;
              const checked=await sb.from("shoot_list").select("id,title,category,character_id,picture_path,video_path").eq("id",got.creation_id).eq("user_id",owner).eq("character_id",star.id).maybeSingle();
              if(checked.error||!checked.data?.picture_path?.startsWith(owner+"/"))throw Error("Couldn't verify the saved picture copy.");
              row=checked.data;
              if(!valid()||!speech.isConnected)return;
              // The existing verified import labels it as a ChatGPT picture by
              // default. Correct that label for this saved native Studio picture.
              await sb.from("shoot_list").update({title:(m.t+" · talking picture").slice(0,80),category:"Template pictures",scene:m.t+" · saved picture for talking video"}).eq("id",row.id).eq("user_id",owner).eq("character_id",star.id);
            }
            if(valid()&&speech.isConnected)mountTemplateTalking(speech,{m,star,row,sayKey,still:valid});
          }catch(e){if(valid()&&speech.isConnected)toast(e.message||"Couldn't save your picture. Try again.");}
          finally{buttons.forEach(q=>q.disabled=false);b.textContent="Use this picture";}
        };
      }
      if(speech.children.length===2)speech.append(el("p","tiny","A saved picture was not found. Check My Creations before creating anything again."));
    }catch(e){if(valid()&&speech.isConnected)speech.append(el("p","tiny",String(e.message||"Couldn't open your picture.")));}
    speech.scrollIntoView({block:"nearest"});
  }
  async function nativeProductLooks(replaceIndex=null){
    const product=featuredProduct(), room=selectedRoom(), locationScope=roomScope(), q=productQuote, owner=me.id;
    if(!nativeProduct()||!productPriceReady()||product&&!productPictureKey(product)||busy[key]||!here())return;
    if(x.looks.some(l=>l.hold||l.importPending||l.wait))return toast("Check your saved picture first.");
    if(!kieKeyGet()){mkNoKey();return;}
    const targets=replaceIndex===null?todo():[x.looks[replaceIndex]].filter(l=>l?.url);
    if(!targets.length)return;
    const choices=()=>JSON.stringify([me?.id,who?.id,productScope(),roomScope(),scene(m,x),x.looks.map(l=>[l.job,l.url,l.cl,l.own,l.file,l.st,l.n,l.color,l.parts])]);
    const snapshot=choices(), matches=()=>here()&&me?.id===owner&&choices()===snapshot;
    work("Checking your picture choices…");
    try{
      const verify=async()=>{if(!await verifiedRoom())return false;if(!product)return true;const r=await sb.from("my_products").select("id,image_path").eq("id",product.id).eq("user_id",owner).maybeSingle();return !r.error&&r.data?.image_path===product.image_path;};
      if(!await verify()||!matches())return toast("Your product or saved place changed. Choose it again.");
      const inputs=await Promise.all(targets.map(async l=>{
        const outfit=closetOf(l.cl);
        let pic=outfit?await closetClothes(outfit.id):l.file;
        if(l.url){const response=await fetch(l.url);if(!response.ok)throw Error("Couldn't open your old picture. Check it first.");pic=await shrink(await response.blob());}
        if((l.own||l.url)&&!pic)throw Error("Choose your outfit picture again.");
        const words=outfit?outfit.w:l.url?"the exact clothes in the existing picture":l.own?l.parts===2?"the two clothing items in the outfit reference, worn together":"the exact clothes in the outfit reference":l.st?.w||kinds(m,star)[x.looks.indexOf(l)][l.n];
        return {l,body:{outfit:words,...(pic?{outfit_image:pic}:{}),color:l.color||""}};
      }));
      const fin=await FIN.send(star,fk,kind);
      if(!matches())return toast("Your choices changed. Review them again.");
      const wallet=walPays(), reserve=wallet?q.reserve*targets.length:0;
      if(!await payHold({ask:true,...(simple?{title:"Review picture cost",pictureReview:true,yes:"Yes, make "+(targets.length>1?"my pictures":"my picture")+" · about "+productPriceFor(targets.length)}:{}),bulk:targets.length>1,who:star.name,what:(targets.length>1?"Make "+targets.length+" pictures":"Make a picture")+(product?" with "+product.title:"")+(room?" in "+room.label:""),price:"about "+productPriceFor(targets.length),cents:OWN_CR*targets.length/2,...(wallet?{reserve}:{}),note:"Use your chosen outfit"+(product?" and exact product photo":"")+(room?" in your saved place":"")+". Your old pictures stay saved."})||!matches()||wallet!==walPays())return;
      // Recheck after the explicit yes. The server also checks ownership and the exact saved path before any hold.
      if(!await verify()||!matches())return toast("Your choices changed. Nothing was started.");
      made=null;doneBox.innerHTML="";C.hidden=true;work("Making your picture…");drawLooks();
      // Do not run the paid face-cropping helper: the server already has the selected character's saved face and sheet.
      const place=scene(m,x);
      for(const {l,body} of inputs){
        if(!here()||me?.id!==owner||productScope()!==productPictureKey(product)||roomScope()!==locationScope)break;
        const old={url:l.url,job:l.job,imported:l.imported,room:l.room}, had=!!l.url;
        let started=false;
        try{
          const r=await mkRun({held:true,confirm:true,mode:"outfit",quality:"gpt",character_id:star.id,quiet:true,...body,...fin,place,...(product?{ready_product:{id:product.id,path:product.image_path,template:m.id,accept:true,...(wallet?{credits:q.credits,reserve:q.reserve}:{})}}:{}),...(room?{ready_location:{slot:room.slot,version:room.version,template:m.id,accept:true,action:shots(m,x)[0],...(wallet?{credits:q.credits,reserve:q.reserve}:{})}}:{}),onjob:id=>{
            l.job=id;l.url="";l.room=room?{slot:room.slot,version:room.version}:null;l.imported=false;l.importPending=null;
            if(!ls.set(slot,keep(x))){Object.assign(l,old);throw Error("Couldn't keep your request. Nothing was started.");}started=true;save();
          }}, t=>{l.say=t;});
          if(r?.url){l.url=r.url;l.job=r.job_id;}
          else if(started&&l.job){const rows=await recs([l.job]);await settle(l,rows,true);if(l.wait){l.wait=0;l.hold=1;}if(!l.job&&had)Object.assign(l,old);}
        }catch(e){if(started&&l.job)l.hold=1;else if(had)Object.assign(l,old);mkErr(e?.message||"Couldn't make the picture. Check your saved pictures.");}
        l.say="";save();drawLooks();if(l.hold||!l.url)break;
      }
    }catch(e){mkErr(e?.message||"Couldn't check the picture. Try again.");}
    finally{work("");drawLooks();bal();}
  }
  async function looks(){
    if(nativeNeeded())return nativeProductLooks();
    if(world&&(!world.ready()||x.worldFilmJob))return toast("Choose your location or check your previous film first.");
    if(busy[key]) return; if(!kieKeyGet()){ mkNoKey(); return; } const L=todo(), sum=L.reduce((a,l)=>a+costOf(l),0);
    const owner=me.id,scope=JSON.stringify([x.looks,x.templateRoom,x.pid]),wallet=walPays();
    if(!await payHold({ bulk:L.length>1, who:star.name, what:(simple?(L.length>1?"Make "+L.length+" pictures":"Make one picture"):(L.length>1?"Make "+L.length+" outfits":"Make the outfit"))+" for "+m.t, cents:sum/2,...(simple?{ask:true,title:"Review picture cost",pictureReview:true,price:"about "+costTxt(needIn(sum)),yes:"Yes, make "+(L.length>1?"my pictures":"my picture")+" · about "+costTxt(needIn(sum)),note:"This makes the picture only. Video costs extra and needs separate approval."}:{}) }) || busy[key]) return;
    if(simple&&(!here()||me?.id!==owner||who?.id!==star.id||scope!==JSON.stringify([x.looks,x.templateRoom,x.pid])||wallet!==walPays()))return toast("Your choices changed. Review the picture cost again."); made=null; doneBox.innerHTML=""; work("Making the look…"); drawLooks(); const h=await faces(star), fin=await FIN.send(star,fk,kind);
    C.hidden=true; await Promise.all(x.looks.map(async l=>{ if(l.url||l.hold) return; const q=closetOf(l.cl), pic=q?await closetClothes(q.id):l.file; if(q&&!pic){ mkErr("Couldn't get that outfit. Check your internet and tap again."); return; }
      const r=await mkRun({ held:true, mode:"outfit", character_id:star.id, faces:h, quiet:true, ...(l.own?{ outfit_image:pic, ...(q?{ outfit:q.w, ...placeOf(q) }:l.parts===2?{ outfit:"the two clothing items shown side by side in the outfit picture (a top and a bottom), worn together as one outfit" }:{}) }:{ outfit:l.st?l.st.w:kinds(m,star)[x.looks.indexOf(l)][l.n], ...best(l.st) }), color:l.color||"", ...fin, onjob:id=>{ l.job=id; save(); } }, t=>{ l.say=t; });
      if(r&&r.url){ l.url=r.url; l.job=r.job_id; if(credits!=null) credits-=costOf(l); } else if(l.job) await settle(l,await recs([l.job])); l.say=""; save(); drawLooks(); }));
    work(""); drawLooks(); bal();
  }
  async function refreshWorldClaim(){
    if(!world)return null;
    try{
      const {data,error}=await sb.rpc("dc_world_ready_pending",{p_character:star.id,p_moment:m.id});
      if(error)throw Error("status");
      worldClaimsReady=true;
      if(data?.job_id&&data.job_id!==x.worldRetryJob){x.worldFilmJob=data.job_id;save();}
      return data;
    }catch{worldClaimsReady=false;return undefined;}
  }
  async function recoverWorldFilm(){
    if(!world||!x.worldFilmJob||busy[key])return;
    work("Checking your previous film…");
    try{
      const pending=await refreshWorldClaim();
      if(pending===undefined){toast("Couldn't check your film. Try checking again.");return;}
      const id=x.worldFilmJob;
      if(!id)return;
      const {data:j,error}=await sb.from("make_jobs").select("id,status,character_id,changes").eq("id",id).eq("user_id",me.id).maybeSingle();
      if(error){toast("Couldn't check your film. Try checking again, not filming.");return;}
      if(j&&(j.character_id!==star.id||j.changes!==m.id)){toast("That film belongs to another activity. Check My creations.");return;}
      if(j&&["working","done"].includes(j.status)){
        const r=await follow(id);
        if(r?.url){x.worldFilmJob=null;x.worldRetryJob=null;x.filmed=1;save();await finished(r);}
        else toast("Check your previous film again before starting a new one.");
        return;
      }
      // Missing / failed is not proof that the provider never charged.
      if(j&&j.status!=="failed"){toast("That film is not confirmed. Check again.");return;}
      if(pending?.job_id===id&&!pending.can_retry){toast("That request is still being verified. Check it again in a few minutes.");return;}
      if(!here())return;
      const yes=window.confirm("The earlier film is not available. Your kie.ai account may already have been charged. If you try again, you may be charged again. Clear this request so you can review a new price?");
      if(yes){x.worldFilmJob=null;x.worldRetryJob=id;save();}
    }catch{toast("Couldn't check the previous film. No new video was started.");}
    finally{work("");drawLooks();}
  }
  async function film(){
    if(busy[key]) return;
    if(world&&!worldClaimsReady){await refreshWorldClaim();if(!worldClaimsReady){toast("Couldn't check your previous film.");return;}}
    if(world&&x.worldFilmJob){await recoverWorldFilm();return;}
    const ws=world?.request(x), room=selectedRoom(), locationScope=roomScope();
    if(!roomReady()||x.looks.some(pictureNeeded))return toast("Make and review your picture in the place you chose first.");
    if(world&&!ws){toast("Choose a location before filming.");return;}
    if(!kieKeyGet()){ mkNoKey(); return; }
    const own=prod,featured=featuredProduct(),productReview=productPictureKey(featured),owner=me.id,reviewedLooks=JSON.stringify(x.looks.map(l=>l.job)),scope=world?JSON.stringify([ws,x.looks.map(l=>l.job),own?.id||null]):"";
    if((featured||room)&&x.looks.some(l=>!l.url||!l.job||l.importPending||l.hold))return toast("Review a finished picture showing your exact product first.");
    const stillReviewed=()=>here()&&me?.id===owner&&roomScope()===locationScope&&productScope()===productReview&&JSON.stringify(x.looks.map(l=>l.job))===reviewedLooks;
    const verifyProduct=async()=>{if(!featured)return true;try{const {data,error}=await sb.from("my_products").select("id,image_path").eq("user_id",owner).eq("id",featured.id).maybeSingle();return !error&&data?.image_path===featured.image_path&&stillReviewed();}catch{return false;}};
    if((featured||room)&&(!await verifyProduct()||!await verifiedRoom()))return toast("Your product or saved place changed. Choose it again before filming.");
    const filmScope=JSON.stringify([scene(m,x),shots(m,x),x.looks.map(l=>l.job),x.pid]),wallet=walPays();
    if(!await payHold({ who:star.name, ...(simple?{ask:true,title:"Review video cost",videoReview:true,note:"This is a separate video charge. Your picture stays saved if you cancel."}:{}), what:"Film the video: "+m.t+" ("+(simple&&m.tr?21:15)+" seconds)"+(world?" · "+world.label():room?" · "+room.label:""), cents:FILM_CR/2, ...(room?{ask:true,note:"Your video uses the same saved place and reviewed picture. No automatic retry.",ack:"I can see the correct "+room.label+" in the picture."}:{}), ...(world?{ask:true,note:"This creates one video using your reviewed look and selected location. No automatic retry."}:{}), ...(featured?{ask:true,note:"Check the picture before you pay. If the product is wrong, cancel and use Fix my product in this picture.",ack:room?"I can see the correct "+featured.title+" and "+room.label+" in the picture.":"I can see the correct "+featured.title+" in the picture."}:{}), ...(crOn()?{ price:filmCost() }:{}) }) || busy[key]) return;
    if(simple&&(!here()||me?.id!==owner||who?.id!==star.id||filmScope!==JSON.stringify([scene(m,x),shots(m,x),x.looks.map(l=>l.job),x.pid])||wallet!==walPays()))return toast("Your choices changed. Review the video cost again.");
    if((featured||room)&&(!await verifyProduct()||!await verifiedRoom()||!stillReviewed())){toast("Your product, picture or saved place changed. Review it before filming.");return;}
    if(world&&(!here()||scope!==JSON.stringify([world.request(x),x.looks.map(l=>l.job),prod?.id||null]))){toast("Choices changed. Review them before filming.");return;}
    work("Getting ready to film…"); drawLooks();
    const c=await balNow(); if(c!=null && c<filmIn()){ work(""); drawLooks(); return; }
    const h=featured||room?"":await faces(star), st=shots(m,x), movie=m.tr?TR.words(m,x,prodName()):null; if(movie){ doneBox.innerHTML=""; made=null; ls.set(kept,{ spec:movie, st, at:Date.now() }); }
    if((featured||room)&&(!stillReviewed()||busy[key]&&me?.id!==owner)){work("");drawLooks();return toast("Your product or picture changed. No video was started.");}
    work("🎬 Filming…"); seenMix(m,x);
    let r=null;
    try{
      r=await mkRun({ held:true, mode:"ready", character_id:star.id, quiet:true, ...(featured||room?{confirm:true}:{}), ...(room?{ready_location:{slot:room.slot,version:room.version,template:m.id,accept:true}}:{}), looks:x.looks.map(l=>l.job), faces:h, place:world?worldWhere():scene(m,x), shots:st, sounds:m.s, title:m.t, moment:m.id, ...(world?{world_scene:ws,world_accept:true,...(x.worldRetryJob?{world_retry_job:x.worldRetryJob,world_retry_accept:true}:{}),confirm:true,onjob:id=>{x.worldFilmJob=id;if(!ls.set(slot,keep(x))){x.worldFilmJob=null;throw Error("Couldn't record the film request. No video was started.");}save();}}:{}), ...(m.product&&own?{ product_id:own.id }:(m.tr||m.opt)&&x.pid?{ product_id:x.pid }:{}) }, t=>{ if(t) work("🎬 Filming… "+(/(\d+)s/.exec(t)||["",""])[1].replace(/(\d+)/,(q,n)=>Math.floor(n/60)+":"+String(n%60).padStart(2,"0"))); });
      if(r&&r.url){if(world){x.worldFilmJob=null;x.worldRetryJob=null;}x.filmed=1;save();finished(r);}
    }catch(e){mkErr(e?.message||"Couldn't confirm your film. Check the previous request.");}
    finally{work("");drawLooks();bal();}
  }
  async function finished(r){ cover(r); if(m.tr){ const k=ls.get(kept,{})||{}; ls.set(kept,{ ...k, spec:k.spec||TR.words(m,x,prodName()), shoot:r.shoot_id }); } if(here() && curPane==="ready"){ show(r); return; } ready[key]=r; if(curPane==="ready" && cur===key && openId===m.id) one(m); else { if(curPane==="ready" && !openId) all(); mkOk(m.tr?m.t+" is filmed ✓ Now add the words":m.t+" is ready ✓",m.tr?"Finish my trailer →":"Watch it →",()=>{ if(m.tr) location.hash="#ready/"+m.id; else goCreation(r.shoot_id); }); } }
  // The filmed 15 seconds become the finished trailer here, in her browser, free. The first one is kept in My creations; changing the words replaces it.
  async function trailerShow(r){ made=r; const K=()=>ls.get(kept,{})||{}, spec=K().spec||TR.words(m,x,prodName()); doneBox.innerHTML=""; const d=el("div","rd-done tr-done"), h2=el("h2",null,"🎬 Finishing your trailer"), msg=el("p","tr-say",""), bar=el("div","tr-bar"), fillB=el("i"), v=el("video"), acts=el("div","rd-btns"); msg.setAttribute("role","status"); bar.append(fillB); v.controls=true; v.playsInline=true; v.hidden=true; v.preload="metadata"; d.append(h2,msg,bar,v,acts); doneBox.append(d); foot(); d.scrollIntoView({behavior:"smooth",block:"center"});
    let blob=null, going=false; const live=()=>d.isConnected, tell=(t,n)=>{ if(msg.textContent!==t) msg.textContent=t; fillB.style.width=Math.round(n*100)+"%"; };
    const edit=el("details","rd-more tr-edit"); d.append(edit, el("p","tiny","Before you post: turn on the AI label in the app."+(spec.star?" Tag it as an ad or affiliate post, and don't call it a customer review.":"")));
    const drawEdit=()=>{ edit.innerHTML=""; edit.append(el("summary",null,"✏️ Change the words")); const f=[], add=(n,val,set)=>{ const w=el("label","tr-in"), i=el("input"); i.maxLength=44; i.value=val; w.append(el("span",null,n), i); f.push(()=>set(i.value.replace(/\s+/g," ").trim().toUpperCase())); edit.append(w); };
      add("Movie title",spec.title,q=>{ spec.title=q||spec.title; }); spec.w.forEach((t,i)=>add(i===3&&spec.star?"Scene 4 · Co-starring":"Scene "+(i+1),t,q=>{ spec.w[i]=q; }));
      const c=el("label","tr-ck"), ci=el("input"); ci.type="checkbox"; ci.checked=!!spec.card; c.append(ci," Show the Molew Studio end card"); edit.append(c); const b=el("button","btn","✨ Put my words in · free"); b.type="button"; b.onclick=()=>{ if(going) return; f.forEach(q=>q()); spec.card=ci.checked; ls.set(kept,{ ...K(), spec }); go(); }; edit.append(b, el("p","tiny","Leave a line empty to show no words there.")); };
    async function go(){ if(going||!live()) return; going=true; r.stopped=0; r.tr=null; v.hidden=true; v.pause(); bar.hidden=false; acts.innerHTML=""; edit.hidden=true; h2.textContent="🎬 Finishing your trailer"; foot(); const note="It takes about half a minute. Stay on this page.";
      try{ tell("Getting your video… "+note,.01); if(!blob){ const q=await fetch(r.url); if(!q.ok) throw new Error("fetch"); blob=await q.blob(); }
        let out=null; for(let i=0;!out;i++){ try{ out=await TR.make({ blob, spec, tell:(t,n)=>tell(t+" "+note,n), gate:()=>new Promise(ok=>{ tell("Your video is filmed ✓ One tap adds the words and sound.",.2); const b=el("button","btn","▶ Finish my trailer"); b.type="button"; b.onclick=()=>{ acts.innerHTML=""; ok(); }; acts.append(b); }) }); }
          catch(e){ if(e&&e.kind==="hidden"&&i<6){ tell("Paused while you were away. Starting again…",.2); while(document.hidden) await mkSleep(400); if(!live()) return; continue; } if(e&&e.kind==="stuck"&&i<1) continue; throw e; } }
        if(!live()){ ready[key]=r; return; } const url=URL.createObjectURL(out.blob), title=(spec.title.toLowerCase().replace(/(^|\s)\S/g,q=>q.toUpperCase())+" Trailer").slice(0,80), sk="trailer:"+r.shoot_id+":"+Date.now(); saveGot[sk]=new File([out.blob], title.replace(/[^\w -]+/g,"").trim()+"."+out.ext, { type:out.blob.type });
        r.tr={ key:sk, url, title }; v.src=url; v.hidden=false; bar.hidden=true; h2.textContent="Your trailer is ready ✓"; msg.textContent="Watch it with the sound on."; if(!out.easy) d.insertBefore(el("p","tiny","This browser saved it in a newer video format. If an app won't take the file, open this page in Chrome or Safari on a computer or iPhone and put the words in again, free."),edit); ls.set(kept,{ ...K(), spec, done:1 }); going=false; edit.hidden=false; drawEdit(); foot(); keepTrailer(out,title);
      }catch(e){ console.log("trailer",e); going=false; if(!live()) return; r.stopped=1; bar.hidden=true; h2.textContent="Your video is filmed ✓"; msg.textContent=(e&&e.kind==="old"||e&&e.kind==="tap")?e.message:"The words didn't go in this time. Your video is safe, and trying again is free."; v.src=r.url; v.hidden=false; const b=el("button","btn","↻ Try adding the words again · free"); b.type="button"; b.onclick=go; acts.append(b); edit.hidden=false; drawEdit(); foot(); } }
    async function keepTrailer(out,title){ const say=t=>{ if(live()&&!going) msg.textContent=t; }; say("Watch it with the sound on. Keeping a copy in My creations…");
      try{ const k=K(), path=me.id+"/trailers/"+r.shoot_id+"-"+Date.now()+"."+out.ext, up=await sb.storage.from("my-videos").upload(path,out.blob,{ contentType:out.blob.type }); if(up.error) throw up.error; let id=k.shoot===r.shoot_id&&k.row||"";
        if(id){ const q=await sb.from("shoot_list").update({ video_path:path, title }).eq("id",id).eq("user_id",me.id).select("id"); if(q.error) throw q.error; if(!q.data||!q.data.length) id=""; else if(k.path) sb.storage.from("my-videos").remove([k.path]).then(()=>{},()=>{}); }
        if(!id){ const q=await sb.from("shoot_list").insert({ title, scene:"Movie trailer: "+m.t+". "+(k.st||[]).join(" ").slice(0,3500), category:CAT, character_id:star.id, video_path:path, done:true }).select("id").single(); if(q.error) throw q.error; id=q.data.id; await sb.from("shoot_list").update({ title:m.t+" · without words" }).eq("id",r.shoot_id).eq("user_id",me.id); }
        ls.set(kept,{ ...K(), row:id, path }); if(simple&&sayHow==="voice"&&live()){const target=el("div","rd-step"),joined=r.tr.url;d.append(target);void voiceover(target,{m,star,r:{url:joined,shoot_id:id},sayKey,seconds:21,still:()=>live()&&r.tr?.url===joined&&target.isConnected});} if(out.still) await mkCall({ action:"ready_cover", shoot_id:id, image:out.still }).catch(()=>{}); say("Watch it with the sound on. It's in My creations too ✓"); if(live()&&!going&&!acts.childNodes.length){ const go2=el("button","btn ghost","See it in My creations →"); go2.type="button"; go2.onclick=()=>goCreation(id); acts.append(go2); }
      }catch(e){ console.log("keep trailer",e); say("Watch it with the sound on. We couldn't keep a copy, so save it now with the button below."); } }
    drawEdit(); go(); }
  function show(r){ if(m.tr){ try{ const g=ls.get(mine,null); if(g&&g.m===m.id&&g.c===star.id) localStorage.removeItem(mine); }catch(e){} trailerShow(r); return; } made=r; try{ const g=ls.get(mine,null); if(g&&g.m===m.id&&g.c===star.id) localStorage.removeItem(mine); }catch(e){} doneBox.innerHTML=""; const d=el("div","rd-done"); d.append(el("h2",null,"Your video is ready ✓")); const v=el("video"); v.controls=true; v.playsInline=true; v.src=r.url; v.preload="metadata"; d.append(v);
    const q=el("div","rd-btns"); const go=el("button","btn ghost","See it in My creations →"); go.type="button"; go.onclick=()=>goCreation(r.shoot_id);
    const ag=el("button","btn ghost","🎲 Make a different one"); ag.type="button"; ag.onclick=()=>{ x.looks.forEach((l,i)=>{ fresh(l); l.n=other(kinds(m,star)[i].length,l.n); }); roll(m,x); seenMix(m,x); made=null; save(); doneBox.innerHTML=""; drawStory(); drawLooks(); p.scrollIntoView({behavior:"smooth"}); }; const otherScene=el("a","btn ghost","Pick another scene"); otherScene.href="#ready";
    q.append(go,ag,otherScene);
    if(r.shoot_id) q.append(captionButton({title:m.t,formats:["Video clip"],shootId:r.shoot_id,context:"Character: "+star.name},"rd-own")); d.append(q, el("p","tiny","Before you post: turn on the AI label, and add a sound from the app."+(m.product||(m.opt&&x.pid)?" This is an ad with an AI character, so don't call it a customer review.":""))); doneBox.append(d); if(canSay&&sayHow==="voice"&&r.shoot_id){ const V=el("div","rd-step rd-voice"); doneBox.append(V); void voiceover(V,{m,star,r,sayKey,still:()=>here()&&made===r}); } foot(); d.scrollIntoView({behavior:"smooth",block:"center"}); }
  if(roomHost)drawRoomPicker();
  if(worldHost)world.mount(worldHost,{onChange:()=>{drawStory();foot();},openWorld:()=>{if(simple)return worldDialog(star);backTo.set(location.hash,m.t);castGo(star.id);},isBusy:()=>!!busy[key]});
  // Find a prior world film on another device before a new paid start. A
  // remembered local ID is never silently cleared on a missing response.
  if(world)await refreshWorldClaim();
  if(!here())return;
  if(x.looks.some(l=>l.job||l.importPending)) LG.append(el("p","tiny","Getting your look…")); await back2(); if(!here()) return;
  activeFoot=()=>{if(here()){foot();balAt=0;bal().then(foot);}};
  drawLooks(); drawFin(); lock(); bal().then(foot);
  try{const resumeKey="dc_ready_resume_"+me.id;if(sessionStorage.getItem(resumeKey)===m.id){sessionStorage.removeItem(resumeKey);if(x.looks.every(l=>l.url)) review.scrollIntoView({block:"start"});}}catch(e){} if(ready[key]){ const q=ready[key]; delete ready[key]; show(q); }
  // Filmed, but she left before the words went in: pick it up again.
  else if(m.tr && !busy[key]){ const k=ls.get(kept,null); if(k&&k.shoot&&!k.done){ const { data:w }=await sb.from("shoot_list").select("id,video_path").eq("id",k.shoot).maybeSingle(); const u=w&&w.video_path?await sb.storage.from("my-videos").createSignedUrl(w.video_path,3600).then(q=>q.data&&q.data.signedUrl||"",()=>""):""; if(u&&here()&&!busy[key]&&!made) show({ url:u, shoot_id:k.shoot }); } }
  // Voiceover works on a video she filmed before, too, without paying to film again.
  if(canSay&&sayHow==="voice"&&!made&&!busy[key]){ const { data:w }=await sb.from("make_jobs").select("id").eq("user_id",me.id).eq("status","done").eq("mode","ready").eq("character_id",star.id).eq("changes",m.id).order("created_at",{ ascending:false }).limit(1); const S=p.querySelector(".rd-say");
    if(w&&w[0]&&S&&here()&&!made){ const b=el("button","btn","🎙️ Use the video I already filmed"); b.type="button"; b.dataset.filmed="1"; b.onclick=async()=>{ if(busy[key]||made) return; b.disabled=true; const r=await follow(w[0].id).catch(()=>null); if(!here()) return; b.disabled=false; if(r&&r.url&&r.shoot_id) show(r); else toast("Couldn't open that video. Try again, or find it in My creations."); }; S.append(b); } }
  // Looks or a film still going from before a refresh: follow them, never start them again.
  if(!busy[key]) await chase();
  if(!world&&!busy[key] && here()){ const { data:w }=await sb.from("make_jobs").select("id,created_at").eq("status","working").eq("mode","ready").eq("character_id",star.id).eq("changes",m.id).gt("created_at",new Date(Date.now()-3600000).toISOString()).limit(1);
    if(w&&w[0]&&here()&&!busy[key]){ work("🎬 Still filming…"); drawLooks(); const r=await follow(w[0].id); work(""); drawLooks(); if(r&&r.url) finished(r); else if(r&&r.error) mkErr(r.error); } }
}
const scriptFor=star=>async topic=>{let r;try{r=await ugcCall({podcast:true,character_id:star.id,topic,style:"tip",takes:1,star:star.name,man:!!isMan(star.lock||""),accent:star.voice?.accent||"",words:true});}catch(e){throw Error(e?.name==="TimeoutError"?"The script writer took too long.":"Couldn't reach the script writer.");}if(!r?.ok||!r.plan?.takes?.length)throw Error(r?.error||"The script writer couldn't finish.");const hook=r.plan.hooks?.[0]||"";return {bio:r.bio,text:[hook,...r.plan.takes.map(t=>String(t.line||"").trim())].filter(Boolean).join(" ")};};
// Her voice over a finished My World video. The words are kept on this device; the new video is a second one, so the first stays as it was.
async function voiceover(host,{m,star,r,sayKey,still,seconds=15}){
  const owner=me?.id, active=still;still=()=>me?.id===owner&&active();
  try{ await Promise.all([window.DCVoiceover?0:readyAdd("ready/voiceover.js"),window.DCVoiceAudio?.supportsGoogle38?0:readyAdd("world/voice-audio.js"),window.DCVoiceUI?.supportsRetry?0:readyAdd("world/voice-ui.js")]); }catch(e){ if(still()) host.append(el("p","tiny","The voice tools didn't load. Refresh to try again. Your video is safe.")); return; }
  if(!("voice" in star)){ const { data }=await sb.from("characters").select("voice").eq("id",star.id).maybeSingle(); star.voice=data?.voice||null; }
  if(!still()) return; const K=()=>ls.get(sayKey,{})||{};
  window.DCVoiceover.mount({ host, star, seconds, still, ...(easyTemplates()?{validateWords:m.product||m.opt||m.premiumLip?productClaimProblem:null,copyPrompt:script=>DC_CREATIVE.realismPrompt("Use the attached finished "+m.t+" video. Preserve all shots and identity. Add a natural voiceover using these exact words: "+script+". No lip sync or extra speech.",true)}:{}), getScript:()=>K().script||"", setScript:t=>ls.set(sayKey,{...K(),script:t}),
    writeScript:async max=>{ const q=await scriptFor(star)(easyTemplates()?templateScriptPrompt(m,star,"voice",max,null,(K().facts||"")):(m.d||m.t)+" A voiceover for a 15-second video called "+m.t+". Personal and warm, "+Math.round(max*.7)+" to "+max+" words in total."); return String(q.text||"").trim(); },
    chooseVoice:cb=>vcOpen(star,cb), getKey:v=>v.provider==="eleven"?elKeyGet():vcKeyGet(), keySetup:(v,cb)=>window.DCVoiceUI.keySetup(v,(x,k)=>x.provider==="eleven"?elKeySet(k):vcKeySet(k),cb),
    join:async(wav,say)=>{ const o=await vdJoin([r.url],say,{ voice:wav, videos:vdTapPlayers(1) }), blob=await (await fetch(o.url)).blob(), sk="voiceover:"+r.shoot_id+":"+Date.now(), title=m.t+" with voiceover"; saveGot[sk]=new File([blob],title.replace(/[^\w -]+/g,"").trim()+"."+o.ext,{ type:blob.type }); return { ...o, blob, save:b=>saveFile(sk,async()=>o.url,title,true,b) }; },
    keep:async(o,script)=>{ if(!still())throw Error("Account or video changed.");const path=owner+"/voiceover/"+r.shoot_id+"-"+Date.now()+"."+o.ext, up=await sb.storage.from("my-videos").upload(path,o.blob,{ contentType:o.blob.type }); if(up.error) throw up.error;
      if(!still())throw Error("Account or video changed.");const q=await sb.from("shoot_list").insert({ title:(m.t+" · with voiceover").slice(0,80), scene:("Voiceover: "+script).slice(0,3500), category:CAT, character_id:star.id, video_path:path, done:true }).select("id").single(); if(q.error) throw q.error; return { id:q.data.id, save:o.save }; } });
}
// ---- Ask the Stylist: say it, see six looks, pick one, see it on her, put it in a video. Only "See it on her" uses credits, and the price is on the button.
let stageAgain=null;
async function stage(){
  const box=$r(); box.innerHTML=""; stageAgain=null; const back=el("a","ca-back","← All Tap & Go videos"); back.href="#ready"; const p=el("div","panel rd-one st-page"); p.append(el("h1",null,"👗 The Closet"), starring(stage)); box.append(back,p);
  if(!who){ p.append(el("p","tiny",chars.length?"Pick who's starring to begin.":"Make a character first, then come back here.")); return; }
  const star=who, mn=man(star), key="stage:"+star.id, kept="dc_stage_"+me.id+"_"+star.id, S=Object.assign({ l:null, cl:"", job:null, url:"", hold:0 }, ls.get(kept,{})||{}), save=()=>ls.set(kept,{ l:S.l, cl:S.cl, job:S.job }); if(S.cl && !closetOf(S.cl)){ S.cl=""; if(S.job) S.l={ t:"A look you already made", w:"", o:[] }; }
  const T=el("div","st-stage"), H=el("div"); p.append(T,H); const here=()=>p.isConnected; S.url=""; S.hold=0;
  const settle=async()=>{ if(!S.job||S.url) return; const rows=await recs([S.job]), j=rows&&rows[0]; S.hold=0; if(!rows) S.hold=1; else if(!j||j.status==="failed"||j.character_id!==star.id){ S.job=null; if(S.l&&!S.l.w) S.l=null; } else if(j.status==="done"&&j.result_path){ S.url=await shootUrl(j.result_path).catch(()=>"")||""; if(!S.url) S.hold=1; } else if(!busy[key]){ busy[key]="Still making it…"; draw(); const r=await follow(S.job); delete busy[key]; if(r&&r.url) S.url=r.url; else if(r&&r.status==="failed") S.job=null; else S.hold=1; } save(); };
  const tell=()=>{ if(here()) draw(); else if(stageAgain&&stageAgain.k===key) stage(); };
  const videos=()=>{ const cq=closetOf(S.cl), t=cq&&cq.m?cq.m.split("|")[1].split(","):S.l&&S.l.o||[], fit=R.list.filter(m=>fits(m)&&kinds(m,star).length===1&&!m.product), good=fit.filter(m=>STY.tagsFor(m,0).some(x=>t.includes(x))), L=[...good,...fit.filter(m=>!good.includes(m)&&["style","life","lux","travel"].includes(m.c))].slice(0,8);
    const w=el("div","st-vids"); w.append(el("h3","st-h","Now pick the video")); const g=el("div","rd-grid"); L.forEach(m=>{ const b=el("button","rd-card"), top=el("div","rd-top"), s=cardPic(m); b.type="button"; if(s){ const im=el("img"); im.src=s; im.alt=""; top.append(im); } else { top.classList.add("no"); top.append(el("span",null,m.e)); } const d=el("div","rd-txt"); d.append(el("b",null,m.t)); b.append(top,d);
      b.onclick=()=>{ const x=mixOf(m,star); x.looks[0]={ n:x.looks[0].n, st:S.l, cl:S.cl, own:S.cl?1:0, job:S.job }; ls.set(mixKey(m,star),keep(x)); if(S.job) ls.set("dc_last_"+me.id,{ c:star.id, n:star.name, m:m.id, t:m.t, at:Date.now() }); location.hash="#ready/"+m.id; tapped=m.id; }; g.append(b); }); w.append(g); return w; };
  async function make(){ if(busy[key]||!(S.l||S.cl)||S.job) return; if(!kieKeyGet()){ keysOpen(()=>{ keysState(); tell(); },"kie"); return; } const pq=closetOf(S.cl); if(!await payHold({ who:star.name, what:"Make a picture in this look: "+(pq?pq.t:S.l.t), cents:costOf({ own:!!pq, st:S.l })/2 }) || busy[key]) return; busy[key]="Making the look…"; draw(); const h=await faces(star), q=closetOf(S.cl), pic=q?await closetClothes(q.id):"";
    if(q&&!pic){ delete busy[key]; mkErr("Couldn't get that outfit. Check your internet and tap again."); tell(); return; }
    const r=await mkRun({ held:true, mode:"outfit", character_id:star.id, faces:h, quiet:true, ...(q?{ outfit_image:pic, outfit:q.w, ...placeOf(q) }:{ outfit:S.l.w, ...best(S.l) }), color:"", ...await FIN.send(star,"stage:"+star.id,"worn"), onjob:id=>{ S.job=id; save(); } }, t=>{ if(t){ busy[key]=t; const e=T.querySelector(".st-busy"); if(e) e.textContent=t; } });
    delete busy[key]; if(r&&r.url){ S.url=r.url; S.job=r.job_id; save(); } else if(S.job) await settle(); tell(); }
  function draw(){ if(!here()) return; T.innerHTML=""; const q=closetOf(S.cl); if(!S.l&&!q){ T.hidden=true; return; } T.hidden=false; const st=busy[key], pic=el("div","st-big"+(S.url?" shot":"")), d=el("div","st-info");
    if(S.url){ const im=el("img"); im.src=S.url; im.alt=star.name+" in this look"; im.onclick=()=>zoomOpen(S.url,{ alt:im.alt }); pic.append(im); } else if(q){ const im=el("img"); im.src=closetPic(q.id); im.alt=""; pic.append(im); pic.style.position="relative";
      // 👀 Free preview: her face on the outfit (the Closet photos stop below the nose). A quick idea of the look, no credits. The real picture blends them.
      if(false && !st && !S.hold && star.face_path){ const fc=el("div"); fc.style.cssText="position:absolute;left:50%;top:-2%;transform:translateX(-50%);width:34%;aspect-ratio:1;border-radius:50%;border:3px solid #fff;box-shadow:0 4px 14px rgba(0,0,0,.35);background:#ddd center 30%/cover no-repeat"; pic.append(fc);
        const tag=el("em",null,"👀 Free preview"); tag.style.cssText="position:absolute;left:8px;bottom:8px;background:rgba(0,0,0,.6);color:#fff;font:700 12px/1.4 sans-serif;padding:3px 8px;border-radius:999px;font-style:normal"; pic.append(tag);
        faceUrl(star).then(u=>{ if(u) fc.style.backgroundImage='url("'+u+'")'; else fc.remove(); }); } } else if(S.l.k){ pic.classList.add("st-sk"); pic.innerHTML=STY.pic(S.l); } else pic.append(el("span",null,"👗")); if(st) pic.classList.add("st-making");
    d.append(el("span","door-k",S.url?star.name+" is wearing":"You picked"), el("h2",null,q?q.t:S.l.t)); if(S.l&&S.l.w) d.append(el("p",null,cap(S.l.w)+"."));
    const b=el("button","btn rd-go"), fb=el("div"), again=!!(q||S.l&&S.l.w); b.type="button"; if(!st&&!S.hold&&!S.url) d.append(fb); if(st){ b.disabled=true; b.textContent=st; b.classList.add("st-busy"); d.append(b, el("p","tiny",(q||designed(S.l)?"1 to 3 minutes":"About a minute")+". You can keep looking while you wait.")); }
    else if(S.hold){ b.textContent="↻ Get my look back"; b.onclick=async()=>{ b.disabled=true; await settle(); tell(); }; d.append(b, el("p","tiny","We couldn't load your look just now. It's kept, and getting it back doesn't cost anything.")); }
    else if(S.url){ d.append(el("p","tiny","Saved in My Looks. Pick a video below and "+(mn?"he":"she")+" wears this.")); if(again){ const z=el("button","btn ghost","💄 Change the styling"); z.type="button"; z.onclick=()=>{ S.url=""; S.job=null; save(); draw(); }; d.append(z, el("p","tiny","A new picture is about "+costTxt(needIn(costOf({ own:!!q, st:S.l })))+". This one stays in My Looks.")); } }
    else { b.textContent="Make this look · about "+costTxt(needIn(costOf({ own:!!q, st:S.l }))); b.onclick=make; d.append(b, el("p","tiny","Choosing outfits is free. A picture costs credits only after you approve the price."));
      if(typeof gptPic==="function"){ const fg=el("button","btn ghost","Create in ChatGPT"); fg.type="button"; fg.style.marginTop="6px";
        fg.onclick=async()=>{ if(busy[key]) return; const words=q?q.w:(S.l&&(S.l.w||S.l.t))||"this outfit";
          const oimg=q?await closetClothes(q.id).catch(()=>null):null; if(q&&!oimg) return toast("Could not load the outfit. Please try again.");
          const got=await gptPic({ title:"Create "+star.name+"’s look in ChatGPT", who:star.name, after:"", download:oimg, sheet:star.sheet_path, send:{character_id:star.id,words,place:"",outfitImage:oimg},
            prompt:"Using the attached character sheet of "+star.name+" as the exact face and body, make a realistic vertical 9:16 full-body photo of "+star.name+" wearing "+words+(q?" (copy the outfit in the attached outfit picture exactly; use only the clothes, never the face or body of whoever wears them)":"")+". Keep "+(mn?"his":"her")+" face exactly the same as the sheet. A nice real setting, natural light, real skin texture. No text, logos or watermarks." });
          if(!got || !here()) return; busy[key]="Bringing in your picture…"; draw();
          const r=got.job_id ? { ok:true, job_id:got.job_id, url:got.url } : await gptImport({ target:"look", character_id:star.id, outfit:words, ...got }); delete busy[key];
          if(r&&r.ok){ S.job=r.job_id; S.url=r.url; save(); toast("Your ChatGPT look is in ✓"); } else mkErr((r&&r.error)||"Couldn't bring in that picture. Tap again."); draw(); };
        d.append(fg);
        // 📸 Fashion content pack: one prompt, five pictures in a row (main, fit check, front/side/back, close-ups, lifestyle) + a video prompt.
        const fp=el("button","btn ghost","📸 Fashion content pack (5 pictures, free in ChatGPT)"); fp.type="button"; fp.style.marginTop="6px";
        fp.onclick=()=>gptPic({ title:"Fashion content pack for "+star.name, who:star.name, after:(q?"Also attach the outfit picture. ":"Also attach your clothing photos (1 or 2). ")+"Then type next after each picture. Say \"Save it to Molew Studio\" on the ones you love; they land in My creations, ready for Make it move.",
          prompt:"The first picture is "+star.name+"'s character sheet. The other pictures are clothing items. Make a fashion content set for TikTok Shop, ONE picture at a time, in this order. After each picture, wait for me to say \"next.\"\n\nRules for every picture: put ALL the clothing items on "+star.name+" as one outfit and copy each piece exactly (color, print, fabric, fit, length, buttons, hardware). Use only the clothes, never the face or body of whoever wears them. Keep "+star.name+"'s face, skin tone, hair and body exactly the same in every picture. Vertical 9:16, real photo look, natural light, no text or logos. After picture 1, use picture 1 as the reference so the outfit never changes.\n\n1. Main shot: full body, standing in a bright, clean modern room.\n2. Fit check: a mirror selfie in a stylish bedroom, phone at chest height, face fully visible, hand on hip.\n3. Front, side and back: three full-body views side by side on a plain light gray background.\n4. Close-ups: a 2x2 grid of the fabric, the waist and fit, the buttons or zipper, and the shoes or hem.\n5. Lifestyle: walking on a sunny city sidewalk, mid-stride, confident smile.\n\nStart with picture 1 now." }).then(got=>{ if(!got) return; if(got.image) gptImport({ target:"look", character_id:star.id, outfit:"Fashion content pack", ...got }).then(r=>toast(r&&r.ok?"Added to "+star.name+"'s looks ✓":"Couldn't add that picture. Tap again.")); else toast("Open it in My creations and tap Make it move."); });
        d.append(fp); } }
    T.append(pic,d); if(fb.isConnected) FIN.panel(fb,{ c:star, key:"stage:"+star.id, kind:"worn", outfit:()=>q?q.w:S.l.w||"", moment:()=>(S.l&&S.l.o||[]).join(", ") }); if(S.url) T.append(videos()); }
  const choose=()=>{ S.url=""; S.hold=0; S.job=null; save(); draw(); T.scrollIntoView({behavior:"smooth",block:"start"}); }, wait=()=>{ if(!busy[key]) return false; toast("One moment. "+star.name+"'s look is still being made."); return true; };
  stageAgain={ k:key }; draw();
  STY.panel(H,{ c:star, man:mn, stage:1, photos:!closetFor(null,star).length?null:b=>photos(b,null,star,S.cl,q=>{ if(wait()) return; S.l=null; S.cl=q.id; choose(); }), shelf:shelfOf(null,star), onPhoto:id=>{ if(wait()) return; S.l=null; S.cl=id; choose(); }, onPick:l=>{ if(wait()) return; S.cl=""; S.l=l; choose(); }, onJob:j=>{ if(wait()) return; S.cl=""; S.l={ t:"A look you already made", w:"", o:[] }; choose(); S.job=j.id; S.url=j.url; save(); draw(); } });
  if(S.job&&!busy[key]){ await settle(); tell(); }
}
// Someone else on this page may already be watching the job (the Studio picks up unfinished ones by itself). Then just wait for the answer.
async function follow(id){ if(!mkWatching.has(id)) return mkWait(id,null,true);
  for(let i=0;i<150;i++){ await mkSleep(5000); let c; try{ c=await mkCall({ action:"check", job_id:id }); }catch(e){ if(e&&e.message==="nokey") return null; continue; } if(c.status==="done") return { ...c, job_id:id }; if(c.status==="failed") return c; } return null; }
// The outfits with a picture ready, hers or his. Workouts only get the gym ones: nobody does squats in a gown.
const isGym=q=>((q.m||"").split("|")[1]||"").split(",").includes("sport");
const isLounge=q=>((q.m||"").split("|")[1]||"").split(",").includes("lounge")&&!/pajama|satin/i.test(q.t+" "+q.w);
// Workouts: the gym outfits, plus tracksuits and lounge sets while there are only a few gym ones for this character.
const closetFor=(m,c)=>{ if(!window.CLOSET) return []; const mine=CLOSET.list.filter(q=>(q.g==="m")===!!man(c)&&closetPic(q.id)); if(!(m&&m.c==="move")) return mine;
  const gym=mine.filter(isGym); return gym.length>=6 ? gym : [...gym, ...mine.filter(q=>!isGym(q)&&isLounge(q))]; };
// The outfits with real pictures, by style.
// The same outfits, in the shape the stylist looks through.
const shelfOf=(m,c)=>closetFor(m,c).filter(q=>q.m).map(q=>{ const [s,o,cc,v]=q.m.split("|"); return { id:"ph:"+q.id, ph:q.id, src:closetThumb(q.id), g:q.g||"w", t:q.t, w:q.w, s, o:o.split(","), c:cc.split(","), v:+v, a:"a", k:"photo" }; });
const inStyle=(q,k)=>k==="all"||(k==="hot"?!!q.n:q.s===k);
let photoStyle=""; function photos(box,m,c,now,pick){ const all=closetFor(m,c); if(!all.length) return false; if(!photoStyle) photoStyle=m&&m.c==="faith"?"sun":"all"; if(!all.some(q=>inStyle(q,photoStyle))) photoStyle="all";
  const draw=()=>{ box.innerHTML=""; const ch=el("div","chips"); [["all","👗 All "+all.length],...CLOSET.styles.filter(([k])=>all.some(q=>inStyle(q,k)))].forEach(([k,t])=>{ const b=el("button","chip",t); b.type="button"; b.setAttribute("aria-pressed",String(k===photoStyle)); b.onclick=()=>{ photoStyle=k; draw(); }; ch.append(b); }); box.append(ch);
    const g=el("div","rd-cgrid"); all.filter(q=>inStyle(q,photoStyle)).forEach(q=>{ const b=el("button","rd-cl"); b.type="button"; b.setAttribute("aria-pressed",String(now===q.id)); const im=el("img"); im.src=closetThumb(q.id); im.alt=""; im.loading="lazy"; b.append(im, el("b",null,q.t)); b.onclick=()=>pick(q); g.append(b); }); box.append(g); }; draw(); return true; }
// Only the clothes go to the engine: the head of whoever models them is cut off, so her face can't slip in.
async function closetClothes(id){ try{ const i=new Image(), u=URL.createObjectURL(await (await fetch(closetPic(id))).blob()); i.src=u; await i.decode(); const cut=(closetOf(id).cut||.155)*i.naturalHeight, c=draw(i,0,cut,i.naturalWidth,i.naturalHeight-cut,1400); URL.revokeObjectURL(u); return c.toDataURL("image/jpeg",.9); }catch(e){ return ""; } }
// Two clothing pictures side by side on white, as one outfit picture.
async function pairUp(a,b){ const ld=src=>new Promise((ok,no)=>{ const i=new Image(); i.onload=()=>ok(i); i.onerror=no; i.src=src; }); const [x,y]=await Promise.all([ld(a),ld(b)]);
  const H=1200, W=1600, c=document.createElement("canvas"); c.width=W; c.height=H; const g=c.getContext("2d"); g.fillStyle="#fff"; g.fillRect(0,0,W,H);
  [x,y].forEach((im,k)=>{ const sc=Math.min((W/2-40)/im.naturalWidth,(H-40)/im.naturalHeight), w=im.naturalWidth*sc, h=im.naturalHeight*sc; g.drawImage(im, k*W/2+(W/2-w)/2, (H-h)/2, w, h); });
  return c.toDataURL("image/jpeg",0.9); }
const faceCache={}; async function faceUrl(c){ if(!c||!c.face_path) return ""; const k=c.id+"|"+c.face_path; if(faceCache[k]) return faceCache[k]; try{ const { data }=await sb.storage.from("scene-pictures").createSignedUrl(c.face_path,3600); return faceCache[k]=(data&&data.signedUrl)||""; }catch(e){ return ""; } }
const fresh=l=>{ l.room=null;l.st=null; l.cl=""; l.url=""; l.job=null; l.importPending=null; l.imported=false; l.hold=0; l.wait=0; l.own=0; l.file=null; l.parts=0; l.color=""; l.say=""; };
const keep=x=>({ ...x, looks:x.looks.map(l=>({ n:l.n, color:l.color||"", own:l.cl||((l.job||l.importPending)&&l.own)?1:0, cl:l.cl||"", st:l.st||null, job:l.job||null, room:l.room||null, importPending:l.importPending||null, imported:!!l.imported })) }); // links expire and uploads are big, so neither is kept on the device
const getProds=async()=>{ if(!prods){ const { data }=await sb.from("my_products").select("id,title,image_path").order("created_at",{ascending:false}); prods=(data||[]).filter(q=>q.image_path); } return prods; };
// A trailer works with or without a product, so nothing is picked until she picks it.
async function drawTrProd(P,x,after,none="No product, just the story",best=""){ P.innerHTML=""; P.append(el("h2",null,"Add a product? You choose")); if(best) P.append(el("p","tiny","Great with "+best+". Pick one and the video shows it being used, up close.")); const selected=selectedProduct(),L=(await getProds()).filter(q=>!selected||q.id===selected.id); if(x.pid && !L.some(q=>q.id===x.pid)) x.pid=""; const g=el("div","rd-prods"), one=(id,name,pic)=>{ const b=el("button","rd-prod"); b.type="button"; b.dataset.lock="1"; b.setAttribute("aria-pressed",String((x.pid||"")===id)); b.append(pic, el("span",null,name.slice(0,40))); b.onclick=()=>{ x.pid=id; drawTrProd(P,x,after,none,best); after(); }; g.append(b); };
  if(!selected)one("",none,el("div","tr-none","🎬")); L.forEach(q=>{ const im=el("img"); im.alt=""; shootUrl(q.image_path).then(u=>{ if(u) im.src=u; }); one(q.id,q.title||"My product",im); });
  const a=el("a","tiny","＋ Add a product"); a.href="#myproducts"; a.onclick=()=>{ prods=null; backTo.set(location.hash,backName()); }; P.append(g);if(!selected)P.append(a); }
async function drawProd(P,after){
  P.innerHTML=""; P.append(el("h2",null,"Your product")); if(!prods){ const { data }=await sb.from("my_products").select("id,title,image_path").order("created_at",{ascending:false}); prods=(data||[]).filter(q=>q.image_path); }
  const selected=selectedProduct(),available=prods.filter(q=>!selected||q.id===selected.id);
  if(prod && !available.some(q=>q.id===prod.id)) prod=null; if(!prod && available.length===1) prod=available[0];
  if(!available.length){ const a=el("a","btn","📦 Add my product first"); a.href="#myproducts"; a.onclick=()=>backTo.set(location.hash,backName()); P.append(el("p",null,"This video shows off something you sell. Add a clear photo of it, and we'll bring you right back."), a); prods=null; return; }
  const g=el("div","rd-prods"); available.forEach(q=>{ const b=el("button","rd-prod"); b.type="button"; b.dataset.lock="1"; b.setAttribute("aria-pressed",String(!!prod&&prod.id===q.id)); const im=el("img"); im.alt=""; shootUrl(q.image_path).then(u=>{ if(u) im.src=u; }); b.append(im, el("span",null,(q.title||"My product").slice(0,40))); b.onclick=()=>{ prod=q; drawProd(P,after); after(); }; g.append(b); }); P.append(g); }
// ---- her credits, so nobody taps Film it without enough
async function balNow(){ if(!kieKeyGet()) return null; try{ const r=await mkCall({ action:"credit" }); if(r&&r.ok) credits=r.credits; else if(r&&r.error&&!r.lost) mkErr(r.error); return r&&r.ok?credits:null; }catch(e){ return null; } }
let balAt=0; async function bal(){ if(Date.now()-balAt<4000) return; balAt=Date.now(); await balNow(); }
// ---- the face: two close-ups cut from her sheet, found once per sheet and kept in her own folder
async function faces(c){
  try{
    const { data:b }=await sb.storage.from("character-sheets").download(c.sheet_path); if(!b) return "";
    const dig=await crypto.subtle.digest("SHA-256",await b.arrayBuffer()), h=[...new Uint8Array(dig)].slice(0,6).map(n=>n.toString(16).padStart(2,"0")).join(""), base=me.id+"/ready2-"+c.id+"-"+h+"-";
    const { data:had }=await sb.storage.from("character-sheets").list(me.id,{ search:"ready2-"+c.id+"-"+h }); if(had&&had.length) return h;
    const im=await new Promise((ok,no)=>{ const i=new Image(); i.onload=()=>ok(i); i.onerror=no; i.src=URL.createObjectURL(b); });
    const r=await mkCall({ action:"ready_faces", character_id:c.id, image:draw(im,0,0,im.naturalWidth,im.naturalHeight,1280).toDataURL("image/jpeg",.85) }); if(!r||!r.ok) return "";
    let n=0; for(const q of [r.front,r.side]){ if(!q) continue; const W=im.naturalWidth/1000,H=im.naturalHeight/1000, cv=draw(im,q[1]*W,q[0]*H,(q[3]-q[1])*W,(q[2]-q[0])*H,768,512); const bl=await new Promise(k=>cv.toBlob(k,"image/jpeg",.92)); const up=await sb.storage.from("character-sheets").upload(base+(++n),bl,{ contentType:"image/jpeg", upsert:true }); if(up.error) return ""; }
    if(n && r.full){ const q=r.full, W=im.naturalWidth/1000, H=im.naturalHeight/1000, cv=draw(im,q[1]*W,q[0]*H,(q[3]-q[1])*W,(q[2]-q[0])*H,1400,1200), bl=await new Promise(k=>cv.toBlob(k,"image/jpeg",.92)); await sb.storage.from("character-sheets").upload(base+"full",bl,{ contentType:"image/jpeg", upsert:true }); } // her whole body, so an outfit never changes her shape
    return n?h:"";
  }catch(e){ return ""; } } // no close-ups? The server uses her saved face picture instead.
function draw(im,x,y,w,h,max,min){ const l=Math.max(w,h); let s=Math.min(1,max/l); if(min&&l*s<min) s=min/l; const c=document.createElement("canvas"); c.width=Math.round(w*s); c.height=Math.round(h*s); const g=c.getContext("2d"); g.fillStyle="#fff"; g.fillRect(0,0,c.width,c.height); g.drawImage(im,x,y,w,h,0,0,c.width,c.height); return c; }
async function shrink(f){ const im=await new Promise((ok,no)=>{ const i=new Image(); i.onload=()=>ok(i); i.onerror=no; i.src=URL.createObjectURL(f); }); return draw(im,0,0,im.naturalWidth,im.naturalHeight,1400).toDataURL("image/jpeg",.88); }
// A real frame of the video becomes its picture in My creations.
async function cover(r){ try{ const b=await (await fetch(r.url)).blob(), v=document.createElement("video"); v.muted=true; v.playsInline=true; v.preload="auto"; v.src=URL.createObjectURL(b); await new Promise((ok,no)=>{ v.onloadeddata=ok; v.onerror=no; setTimeout(no,20000); }); await new Promise((ok,no)=>{ v.onseeked=ok; v.currentTime=Math.max(0,v.duration-.6); setTimeout(no,10000); }); const c=document.createElement("canvas"); c.width=v.videoWidth; c.height=v.videoHeight; c.getContext("2d").drawImage(v,0,0); await mkCall({ action:"ready_cover", shoot_id:r.shoot_id, image:c.toDataURL("image/jpeg",.9) }); }catch(e){} }
// Reuse the same Closet and its published cover pictures outside Tap & Go.
let closetPhotosLoaded=false;
async function loadClosetPhotos(){
  if(closetPhotosLoaded)return;
  try{
    const {data,error}=await sb.from("drop_samples").select("look,kind,path").eq("collection",CAT).order("updated_at",{ascending:false});
    if(error)return;
    for(const x of data||[]){const name=String(x.look||"").replace(/^Ready-made · /,"");if(/^Closet · /i.test(name)&&/ · cover$/.test(name)){const key=name.replace(/ · cover$/,"").toLowerCase();if(!stills[key])stills[key]=sb.storage.from("samples").getPublicUrl(x.path).data.publicUrl;}}
    closetPhotosLoaded=true;
  }catch{} // catalog photos remain usable even if the optional covers fail
}
window.readyOpen=open; window.readyCover=cover; window.readyMix={ templateCatalog, roll, mixOf, tapMix, scene, shots, opts, sampleOf, exList, kinds, cardPic, faces, closetClothes, closetOf, closetPic, photos, loadClosetPhotos, placeOf, man, whereOf }; // the tests read these
})();
