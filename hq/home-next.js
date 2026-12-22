// What Home and Dramatina recommend next. One answer, shared by the Home card and Dramatina's panel.
// Plain rules on work the studio already saved. No AI call, no spending, nothing stored about the member.
// It reads what she has FINISHED IN THE STUDIO. That says nothing about how much she knows about AI, so no wording may assume it.
// A list that couldn't be loaded is null, never an empty list: "we couldn't look" is not "she has nothing".
(function(root){
const DAY=86400000, WINDOW=14*DAY, BUSY=20*60000, SAME=60*60000, SKEW=10*60000;
const t=x=>{ const n=typeof x==="number"?x:Date.parse(x||""); return Number.isFinite(n)?n:0; };
const newest=(a,b)=>b.at-a.at;
// A real moment that has happened. Ten minutes of slack, because her device's clock and the server's are never quite the same.
// A date further ahead than that is a mistake in the record, and proves nothing.
const past=(n,now)=>n>0 && n<=now+SKEW;

// ---- what she has finished
const isUpload=r=>/^(My uploads|Face close-up)$/i.test(r.category||"");        // reference pictures she brought in, not creations
const isMade=r=>!!r.video_path || (!!r.picture_path && !isUpload(r));           // an upload counts once she films it
const PRODUCT=/^(UGC Brief|Product Videos|ASMR Videos)$/i, PIECE=/^(Talk \+ show · |Talking ad · hero picture)/;
function shootKind(r){ const c=r.category||""; return c==="Ready-made videos"?"tap":PRODUCT.test(c)?"product":c==="Podcast reel"?"podcast":"scene"; }
function planKind(p){ const ref=p.ref||"", name=p.title||""; return /^podcast-/.test(ref)?"podcast":/^(talk|show)-/.test(ref)||/^(UGC:|Talking ad|Talk \+ show)/.test(name)?"product":"scene"; }
// Which starting picture a joined ad or podcast was filmed from. The save writes its id at the end of ref (reelSave in index.html).
const madeFrom=p=>((p.ref||"").match(/^(?:talk|show|podcast)-\d+-([0-9a-z][0-9a-z-]{5,})$/i)||[])[1]||"";
function finished(f){
  const out=[], when={}, parts=new Set((f.wholes||[]).flatMap(w=>w.parts||[]));
  (f.jobs||[]).forEach(j=>{ if(j.status==="done" && j.shoot_id && /^(move|ready|scene)$/.test(j.mode)) when[j.shoot_id]=Math.max(when[j.shoot_id]||0, t(j.updated_at)); });
  (f.shoots||[]).forEach(r=>{ if(!isMade(r)) return; const kind=shootKind(r), title=r.title||"";
    if(parts.has(r.id)) return;                                                  // one shot of a longer video, which is counted when it's joined
    if(/^Talk \+ show · /.test(title)) return;                                  // a close-up is one part of an ad
    if(!r.video_path && (kind==="podcast" || PIECE.test(title))) return;        // the picture an ad or a podcast starts from
    out.push({ kind, at:Math.max(t(r.created_at), when[r.id]||0), who:r.character_id||null, video:!!r.video_path, shoot:r.id }); });
  (f.plans||[]).forEach(p=>{ if(p.video_path) out.push({ kind:planKind(p), at:Math.max(t(p.created_at),t(p.updated_at)), who:p.character_id||null, video:true, joined:/^(talk|show|podcast)-/.test(p.ref||""), from:madeFrom(p) }); });
  (f.series||[]).forEach(x=>{ const v=(x.choices||{}).videos||{}; Object.keys(v).forEach(n=>{ if(v[n]&&v[n].path) out.push({ kind:"series", at:t(v[n].at)||t(x.updated_at), who:null, video:true }); }); });
  out.sort(newest);
  // A joined ad leaves two records: the clip on its starting picture, and the joined video. That pair is one creation.
  // The picture's id says which clip belongs to which video. Videos saved before the id was kept use up the one clip filmed
  // just before them. Two different videos are never merged, however close together they were made.
  const gone=new Set(), clips=out.filter(d=>d.shoot && d.video && /^(product|podcast)$/.test(d.kind)), joined=out.filter(d=>d.joined);
  joined.filter(j=>j.from).forEach(j=>clips.forEach(c=>{ if(c.shoot===j.from) gone.add(c); }));
  joined.filter(j=>!j.from).reverse().forEach(j=>{ const c=clips.find(x=>!gone.has(x) && x.kind===j.kind && x.who===j.who && x.at<=j.at+60000 && j.at-x.at<SAME); if(c) gone.add(c); });
  return out.filter(d=>!gone.has(d));
}

// ---- what is really being made right now: started or saved in the last 20 minutes, and not failed or done
function busy(f, now){
  const L=[], live=(...x)=>x.some(v=>{ const n=t(v); return past(n,now) && now-n<BUSY; }), name=id=>((f.chars||[]).find(c=>c.id===id)||{}).name;
  (f.jobs||[]).forEach(j=>{ if(j.status!=="working" || !live(j.created_at,j.made_at)) return; const n=name(j.character_id), of=n?" of "+n:"";
    const what=j.mode==="sheet"?(n?n+"'s avatar sheet":"Your avatar"):/^(try_on|change)$/.test(j.mode)?"Your picture"+of:j.mode==="ready"?"Your Tap & Go video":j.mode==="outfit"?"Your Tap & Go look":j.mode==="move"?"Your video"+of:"Your picture"+of;
    L.push({ at:t(j.created_at), what, act:/^(sheet|try_on|change)$/.test(j.mode)&&n?{ go:"cast", id:j.character_id }:/^(ready|outfit)$/.test(j.mode)?{ go:"ready", c:j.character_id, m:j.mode==="ready"&&/^[a-z0-9-]+$/.test(j.changes||"")?j.changes:(f.tap&&f.tap.c===j.character_id?f.tap.m:"") }:{ go:"hash", to:"#creations" } }); });
  (f.storyJobs||[]).forEach(j=>{ if(!/^(starting|working|made)$/.test(j.status) || !live(j.created_at,j.updated_at)) return; const x=(f.series||[]).find(s=>s.id===j.series_id);
    L.push({ at:t(j.created_at), what:(j.kind==="film"?"A video scene":"A scene picture")+(x&&x.title?" for "+x.title:""), act:{ go:"series", id:j.series_id } }); });
  (f.wholes||[]).forEach(w=>{ if(/^(pictures|clips)$/.test(w.status) && live(w.step_at,w.updated_at)) L.push({ at:t(w.step_at||w.updated_at), what:w.title||"Your whole video", act:{ go:"hash", to:"#creations" } }); });
  // Her Tap & Go look, by the time its picture was really started. "Making" with nothing recent behind it isn't being made.
  if(f.tap && f.tap.look==="making" && live(f.tap.started===undefined?f.tap.at:f.tap.started) && !L.some(x=>x.act.go==="ready")) L.push({ at:t(f.tap.at), what:f.tap.n+" · "+f.tap.t, act:{ go:"ready", c:f.tap.c, m:f.tap.m } });
  if(!L.length) return null; L.sort(newest); const b=L[0];
  return { id:"busy", k:"Being made now", title:b.what, text:"It's being made. You don't need to start it again."+(L.length>1?" "+(L.length-1)+" more on the way.":""), btn:"See how it's going →", act:b.act };
}

// ---- projects she started and hasn't finished
function unfinished(f, done, now){
  const L=[], chars=f.chars||[], since=at=>done.filter(d=>d.at>at).length;
  const tap=f.tap; if(tap && tap.at && !tap.done) L.push({ key:"tap:"+tap.c+":"+tap.m, at:t(tap.at), title:tap.n+" · "+tap.t, text:tap.look==="making"?"This look is taking longer than usual. Open it to check before you start it again.":tap.say||"You started this one.", btn:tap.look==="making"?"Check my look →":tap.btn||"Continue my video →", act:{ go:"ready", c:tap.c, m:tap.m }, where:"Tap & Go" });
  const p=f.plan; if(p && p.at && chars.some(c=>c.id===p.star)){
    // Finished means THIS project's own video is there, and it was finished after this version of the project was begun.
    // A podcast can be started again from a picture that already has a video: the older video doesn't finish the new one.
    // Another video with the same character says nothing about it.
    const begun=t(p.begun)||t(p.at), after=(...x)=>x.some(v=>t(v)>=begun), filmed=(f.jobs||[]).filter(j=>j.status==="done" && j.mode==="move" && j.shoot_id===p.hero).map(j=>j.updated_at);
    const own=(p.hero && ((f.plans||[]).some(v=>v.video_path && madeFrom(v)===p.hero && after(v.created_at)) || (p.single && (f.shoots||[]).some(r=>r.id===p.hero && r.video_path && after(r.created_at,...filmed))))) || (p.whole && (f.wholes||[]).some(w=>w.ref===p.whole && w.status==="joined" && after(w.updated_at)));
    if(!own) L.push({ key:"plan:"+p.mode+":"+(p.id||"")+":"+p.star, plan:true, at:t(p.at), title:p.mode==="ugc"?"Continue your "+(p.label||"product")+" video":"Continue your podcast"+(/ · ./.test(p.label||"")?" with "+p.label.split(" · ")[1]:""), text:"Your choices are saved on this device. Nothing is made or charged until you say so.", btn:p.mode==="ugc"?"Continue my video →":"Continue my podcast →", act:{ go:"plan" }, where:p.mode==="ugc"?"Product video":"Podcast reel" }); }
  chars.forEach(c=>{ if(c.sheet_path || !c.started) return; const at=Math.max(t(c.updated_at),t(c.startedAt));
    if(since(at)) return;                                                       // she has finished something since: this one was left behind
    L.push({ key:"char:"+c.id, at, title:c.name, text:"One more step and "+(c.man?"he":"she")+" is ready for pictures and videos.", btn:"Finish "+c.name+" →", act:{ go:"cast", id:c.id }, where:"My cast" }); });
  (f.series||[]).forEach(x=>{ const all=(x.episodes||[]).length, v=(x.choices||{}).videos||{}, got=Object.keys(v).filter(n=>v[n]&&v[n].path).length; if(x.status==="written" && all && got>=all) return;
    const at=(f.scenes||[]).filter(s=>s.series_id===x.id).reduce((a,s)=>Math.max(a,t(s.updated_at)),t(x.updated_at));
    L.push({ key:"series:"+x.id, at, title:x.title||"Your mini series", text:x.status==="written"&&all?got+" of "+all+" episode"+(all>1?"s":"")+" finished.":"You started planning this one.", btn:"Open my series →", act:{ go:"series", id:x.status==="written"?x.id:"" }, where:"Story Room" }); });
  // Recent and still relevant: touched in the last 14 days, and she hasn't moved on to finish three other things since.
  return L.filter(x=>past(x.at,now) && now-x.at<WINDOW && since(x.at)<3 && !((f.hidden||{})[x.key]>=x.at)).sort(newest);
}

const KIND={
  tap:["Pick your next Tap & Go video","You've made a few of these. The outfit, the place and what happens are already written.","Choose a scene →",{ go:"hash", to:"#ready" }],
  product:["Make your next product video","You've made a few of these. The plan is free, and you see the cost before anything is filmed.","Start a product video →",{ go:"product" }],
  podcast:["Record your next podcast reel","You've made a few of these. Start with a topic or your own words. The script is free.","Start a podcast reel →",{ go:"podcast" }],
  series:["Keep your series going","You've been making episodes. Plan the next one in Story Room.","Open Story Room →",{ go:"hash", to:"#story" }],
  scene:["Make your next picture","You've made a few of these. Pick a place and see it with your avatar in it.","Make a picture →",{ go:"scenes" }]
};
const say=(id,[title,text,btn,act],k)=>({ id, k:k||"A good next step", title, text, btn, act });

// Her newest finished thing is a picture: the second button opens that exact one with its video choices showing.
// Opening it makes nothing and costs nothing.
const movable=(r,d)=>d.video||!d.shoot?r:Object.assign(r,{ shoot:d.shoot, alt:{ btn:"Make this one move", act:{ go:"move", id:d.shoot, who:d.who } } });

// The first line that fits wins.
function pick(f, now){
  now=now||Date.now();
  if(!f || !f.chars || !f.shoots) return { id:"unknown", made:null, text:"I couldn't check your saved work just now. Nothing is lost. Pick anything on this page, or refresh to try again." };
  const done=finished(f), made=done.length, out=r=>Object.assign(r,{ made });
  const b=busy(f,now); if(b) return out(b);
  const u=unfinished(f,done,now)[0]; if(u) return out(Object.assign({ id:u.plan?"plan":"continue", k:"Continue where you left off", hide:true }, u));
  const star=f.chars.find(c=>c.sheet_path && c.status!=="draft" && !c.toon) || f.chars.find(c=>c.sheet_path && c.status!=="draft");
  if(!star) return out({ id:"character", k:"Your next step", title:"Start with your avatar", text:"Your avatar stars in what you make here. Create a new one, or bring in one you already have.", btn:"Create my avatar →", act:{ go:"hash", to:"#builder" }, alt:{ btn:"Bring in an avatar I have", act:{ go:"hash", to:"#builder/bring" } } });
  const withPhoto=(f.products||[]).filter(p=>p.image_path), lastAd=(done.find(d=>d.kind==="product")||{ at:0 }).at;
  const fresh=withPhoto.filter(p=>{ const at=t(p.created_at); return at>lastAd && past(at,now) && now-at<WINDOW && !((f.hidden||{})["prod:"+p.id]>=at); }).sort((a,b)=>t(b.created_at)-t(a.created_at))[0];
  if(fresh) return out({ id:"product", k:"A good next step", title:"Show off "+(fresh.title||"your new product"), text:"You added this product recently. The plan is free, and you see the cost before anything is made.", btn:"Make its video →", act:{ go:"product", id:fresh.id }, hide:true, key:"prod:"+fresh.id, at:t(fresh.created_at), where:"My Products" });
  const last3=done.slice(0,3); if(last3.length===3 && last3.every(d=>d.kind===last3[0].kind)) return out(movable(say("again",KIND[last3[0].kind]),done[0]));
  if(/^(business|brands)$/.test(f.goal||"")) return out(withPhoto.length
    ? say("goal",["Make a product video","It fits what you told us you're here for. The plan is free, and you see the cost before anything is filmed.","Start a product video →",{ go:"product" }])
    : say("goal",["Add something to promote","It fits what you told us you're here for. Add a photo of a product, and your avatar can show it off.","Add a product →",{ go:"hash", to:"#myproducts" }]));
  if(!made) return out(Object.assign(say("first",["Make a picture with "+star.name,"Pick a place and see "+(star.man?"him":"her")+" in it. A picture can stay a picture, or you can turn it into a video.","Make a picture →",{ go:"scenes", id:star.id }],"Your next step"),{ alt:{ btn:"Pick a Tap & Go video", act:{ go:"hash", to:"#ready" } } }));
  // Fewer than three alike and no product goal: stay close to what she did last. Not everyone wants videos.
  if(!done[0].video) return out(movable(say("more",["Make another picture",(made===1?"This one is saved in My creations.":"Your last picture is saved in My creations.")+" Pick a new place next, or make this one move.","Make a picture →",{ go:"scenes" }]),done[0]));
  return out(say("easy",["Pick a Tap & Go video","The outfit, the place and what happens are already written. Your avatar stars in it.","Choose a scene →",{ go:"hash", to:"#ready" }]));
}
const api={ pick, busy, finished, unfinished, isMade, isUpload };
if(typeof module!=="undefined" && module.exports) module.exports=api; else root.HOME_NEXT=api;
})(typeof window!=="undefined"?window:globalThis);
