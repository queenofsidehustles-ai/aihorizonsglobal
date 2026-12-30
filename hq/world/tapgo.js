// Optional test-only My World extension to the existing Tap & Go gallery.
(function(root){
"use strict";
const labels={bedroom:"bedroom",closet:"closet",kitchen:"kitchen",bathroom:"bathroom",living_room:"living room",podcast_room:"podcast room",gym:"home gym",car:"car",backyard:"backyard",pool:"pool",exterior:"house exterior"};
const originalCats=[["ghana","🇬🇭 Ghanaian Heritage"],["nigeria","🇳🇬 Nigerian Heritage"]];
let syncSeq=0;const addedCats=new Set();
function installCatalog(r,enabled){
 // Remove only the entries this staged module owns, not existing Studio cards.
 r.list=r.list.filter(m=>!m.worldActivity);
 if(enabled){const existing=new Set(r.list.map(m=>m.id));for(const m of root.DCWorldActivities||[])if(!existing.has(m.id))r.list.push(m);}
 r.cats=r.cats.filter(([id])=>!addedCats.has(id));addedCats.clear();
 if(enabled)for(const cat of originalCats)if(!r.cats.some(([id])=>id===cat[0])){r.cats.push(cat);addedCats.add(cat[0]);}
}
async function sync(r,client,still=()=>true){
 const seq=++syncSeq;let enabled=false;
 // Always draw existing templates immediately, with no stale member-only cards.
 installCatalog(r,false);
 try{const result=await client.functions.invoke("studio-make",{body:{action:"world_ready_status"}});enabled=!result.error&&result.data?.world_ready===true;}catch{}
 if(seq!==syncSeq||!still())return false;
 installCatalog(r,enabled);
 return enabled;
}
function state(activity,world){
 const slot=activity.slot, approved=slot&&world?.slots?.find(row=>row.slot===slot&&row.active===true)?.approved;
 return {slot,approved:approved?.id&&approved?.path?approved:null,kind:slot?(approved?.id&&approved?.path?"saved":null):"one_time"};
}
async function forActivity({activity,character,client}){
 let data=null,failed=false;
 if(activity.slot){try{const r=await client.rpc("dc_world_read",{p_character:character.id});if(r.error)failed=true;else data=r.data;}catch{failed=true;}}
 const s=state(activity,data);
 const label=()=>s.kind==="saved"?"Using "+character.name+"’s "+labels[s.slot]:s.kind==="one_time"?"One-time scene (not saved to My World)":failed?"Couldn't load "+character.name+"’s locations":"Approve "+character.name+"’s "+labels[s.slot]+" first";
 const request=x=>s.kind==="saved"?{kind:"saved",slot:s.slot,version:s.approved.id,variant:x.place,end:x.end,mix:{time:x.time,light:x.light,cam:x.cam,mood:x.mood}}:s.kind==="one_time"?{kind:"one_time",variant:x.place,end:x.end,mix:{time:x.time,light:x.light,cam:x.cam,mood:x.mood}}:null;
 const where=(fallback,x)=>s.kind==="saved"?label()+" · "+activity.positions[x.place]:s.kind==="one_time"?fallback:label();
 function mount(host,{onChange,openWorld,isBusy}){
  const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
  const draw=()=>{
   host.replaceChildren();host.append(el("h2",null,"Location"),el("p",null,label()));
   const row=el("div","rd-btns");
   const button=(title,fn)=>{const b=el("button","btn ghost",title);b.type="button";b.dataset.lock="1";b.disabled=isBusy();b.onclick=()=>{if(!isBusy())fn();};row.append(b);};
   if(s.slot){
    if(s.kind==="saved"){
     const thumb=el("img");thumb.alt=character.name+"’s approved "+labels[s.slot];thumb.loading="lazy";thumb.style.cssText="width:84px;height:100px;object-fit:cover;border-radius:8px";host.append(thumb);
     const current=s.approved.id;
     client.storage.from("character-worlds").createSignedUrl(s.approved.path,300).then(r=>{if(host.isConnected&&s.kind==="saved"&&s.approved.id===current&&r.data?.signedUrl)thumb.src=r.data.signedUrl;else thumb.remove();}).catch(()=>thumb.remove());
     button("Use a one-time scene instead",()=>{s.kind="one_time";draw();onChange();});
    }else{
     if(s.approved)button("Use "+character.name+"’s saved "+labels[s.slot],()=>{s.kind="saved";draw();onChange();});
     else button("Open My World",async()=>{if(!await openWorld()||!host.isConnected)return;try{const r=await client.rpc("dc_world_read",{p_character:character.id});if(r.error||!host.isConnected)return;const next=state(activity,r.data);s.approved=next.approved;if(!s.kind)s.kind=next.kind;draw();onChange();}catch{}});
     if(!s.kind)button("Use a one-time scene",()=>{s.kind="one_time";draw();onChange();});
    }
   }
   host.append(row);
   if(s.kind==="saved")host.append(el("p","tiny","Your reviewed outfit stays the same. The approved room is used in the finished film."));
   else if(!s.kind)host.append(el("p","tiny","We won't invent a new room unless you choose a one-time scene."));
  };
  draw();
 }
 return {request,where,label,mount,ready:()=>!!s.kind};
}
root.DCWorldTapGo={sync,forActivity,state};
})(window);
