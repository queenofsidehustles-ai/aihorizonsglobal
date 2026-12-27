// Dream Cast: My World preview. Optional generation controller uses a separate gated server.
(function(root){
"use strict";
const BUCKET="character-worlds";
const SLOTS=[
 ["bedroom","Bedroom"],["closet","Closet"],["kitchen","Kitchen"],["bathroom","Bathroom"],
 ["living_room","Living room"],["podcast_room","Podcast room"],["car","Car"],["backyard","Backyard"],
 ["pool","Pool"],["exterior","House exterior (optional)"]
];
const DEFAULTS={lifestyle:"Comfortable",home_type:"Family home",aesthetic:"Warm contemporary",vehicle:"",details:"",revision:0};
const CHOICES={
 lifestyle:["Everyday","Comfortable","Luxury","Ultra-luxury"],
 home_type:["Apartment","Penthouse","Family home","Modern mansion","Beachfront villa","Country estate"],
 aesthetic:["Warm contemporary","Contemporary luxury — white, cream and gold","Modern minimalist","Old money elegance","Hollywood glamour","Organic modern","Classic traditional","Eclectic"]
};
function node(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n;}
function btn(txt,fn,ghost=false){const b=node("button","btn"+(ghost?" ghost":""),txt);b.type="button";b.addEventListener("click",fn);return b;}
function style(){
 if(document.getElementById("dc-world-style"))return;
 const s=node("style");s.id="dc-world-style";s.textContent=`
.dc-world{margin:16px 0;border:1px solid var(--line,#e6dcef);border-radius:14px;padding:12px;min-width:0}
.dc-world>summary{cursor:pointer;font-size:1rem;font-weight:700;list-style-position:inside}
.dc-world .dw-form{display:flex;flex-direction:column;gap:12px;margin-top:12px}
.dc-world fieldset{border:0;margin:0;padding:0;min-width:0}
.dc-world label.dw-field{display:grid;gap:5px;font-weight:600;font-size:.85rem;min-width:0}
.dc-world .dw-input{width:100%;min-width:0;border:1px solid var(--line,#ddd);border-radius:9px;padding:10px;color:inherit;background:var(--panel,#fff);font:inherit}
.dc-world .dw-options{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:8px}
.dc-world .dw-check{display:flex;align-items:center;gap:7px;font-size:.85rem}
.dc-world .dw-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:12px;margin:10px 0}
.dc-world .dw-card{border:1px solid var(--line,#ddd);border-radius:12px;padding:10px;display:grid;gap:8px;align-content:start;min-width:0}
.dc-world .dw-card h3{margin:0;font-size:1rem}
.dc-world .dw-card p,.dc-world .dw-card figure{margin:0}
.dc-world .dw-card img{display:block;width:100%;aspect-ratio:4/3;object-fit:contain;background:var(--deck,#f5f5f5);border-radius:8px}
.dc-world .dw-placeholder{min-height:92px;border-radius:8px;background:var(--deck,#f5f5f5);display:grid;place-items:center;text-align:center;padding:8px}
.dc-world .dw-actions{display:flex;gap:7px;flex-wrap:wrap;align-items:center}
.dc-world .dw-actions button{max-width:100%;white-space:normal;overflow-wrap:anywhere}
.dc-world .dw-note{font-size:.82rem;color:var(--muted,#666);margin:6px 0;overflow-wrap:anywhere}
.dc-world .dw-status{min-height:1.5em;margin:8px 0;font-size:.84rem;overflow-wrap:anywhere}
@media(max-width:450px){.dc-world{padding:10px}.dc-world .dw-grid{grid-template-columns:1fr}.dc-world .dw-actions>.btn{flex:1 1 120px}}
`;document.head.append(s);
}
function message(error){
 const t=String(error?.message||error||"");
 if(/World changed|Picture changed/.test(t))return "This world changed on another screen. Refresh your world and review it again.";
 if(/not finished/.test(t))return "This upload hasn't finished. Check the pending picture again or cancel its unfinished upload.";
 if(/already uploaded/.test(t))return "The picture is already uploaded. Tap Recover upload instead.";
 if(/history is full/.test(t))return "This location has reached its picture limit. Contact support before adding more.";
 if(/not available|active location/.test(t))return "This location or preview is no longer available. Refresh your world.";
 if(/Choose valid locations/.test(t))return "Choose at least one valid location.";
 if(/file|image|JPG|PNG|WebP|picture is too/i.test(t)&&!t.includes("constraint"))return "Choose a readable JPG, PNG or WebP (up to 10 MB after resizing).";
 return "Couldn't finish that step. Your approved pictures are safe. Refresh your world and try again.";
}
// Only accept image bytes decoded by the browser and save a new, bounded JPEG.
// This also removes embedded EXIF/metadata from the private reference.
async function normalize(file){
 if(!file||!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size<1||file.size>20*1024*1024)throw Error("Choose a JPG, PNG or WebP image");
 const url=URL.createObjectURL(file);
 try{
   const im=new Image();
   await new Promise((ok,no)=>{im.onload=ok;im.onerror=()=>no(Error("Unreadable image file"));im.src=url;});
   if(!im.naturalWidth||!im.naturalHeight||im.naturalWidth*im.naturalHeight>64000000)throw Error("Image file too large");
   const scale=Math.min(1,2048/Math.max(im.naturalWidth,im.naturalHeight));
   const cv=node("canvas");cv.width=Math.max(1,Math.round(im.naturalWidth*scale));cv.height=Math.max(1,Math.round(im.naturalHeight*scale));
   const ctx=cv.getContext("2d");if(!ctx)throw Error("Unreadable image file");
   ctx.fillStyle="#ffffff";ctx.fillRect(0,0,cv.width,cv.height);ctx.drawImage(im,0,0,cv.width,cv.height);
   const blob=await new Promise((ok,no)=>cv.toBlob(b=>b?ok(b):no(Error("Unreadable image file")),"image/jpeg",.92));
   if(blob.size>10485760)throw Error("Image file too large");
   return blob;
 }finally{URL.revokeObjectURL(url);}
}
function enabled(client){return client.rpc("dc_world_enabled").then(r=>!r.error&&r.data===true).catch(()=>false);}
async function mount({host,character,client,userId,activeUser,getPayment}){
 if(!host||!character?.id||!userId||typeof activeUser!=="function")return;
 // Fail closed on an absent migration, non-enrolled account, or auth change.
 if(!await enabled(client)||!host.isConnected||activeUser()!==userId)return;
 style();
 const id=character.id, pane=node("details","dc-world"), summary=node("summary",null,"🏡 My World"), body=node("div");
 pane.append(summary,body);host.append(pane);
 let data=null,busy=false,started=false,editing=false,notice="";
 const still=()=>pane.isConnected&&activeUser()===userId;
 const generation=root.DCWorldGeneration?.create({client,id,still,visible:()=>pane.open,getPayment,onWorldChanged:()=>load()});
 const call=async(name,args={})=>{
   if(!still())throw Error("World is not available");
   const r=await client.rpc("dc_world_"+name,{p_character:id,...args});
   if(r.error)throw Error(r.error.message||"World is not available");
   if(!still())throw Error("World is not available");return r.data;
 };
 const renderError=e=>{notice=message(e);if(still()){const s=body.querySelector(".dw-status");if(s)s.textContent=notice;else body.append(node("p","dw-status",notice));}};
 async function load(){
   if(busy||!still())return;busy=true;
   try{data=await call("read");editing=!data.world;notice="";busy=false;render();}
   catch(e){body.replaceChildren(node("p","dw-status",message(e)),btn("Refresh world",load,true));}
   finally{busy=false;}
 }
 pane.addEventListener("toggle",()=>{if(!pane.open)generation?.pause();if(pane.open&&!started){started=true;body.append(node("p","dw-note","Loading world…"));void load();}});
 function render(){
   if(!still()||!data)return;
   const w=data.world, slots=data.slots||[];body.replaceChildren();
   summary.textContent="🏡 My World"+(w?" · "+slots.filter(s=>s.active&&s.approved&&s.slot!=="exterior").length+" of "+slots.filter(s=>s.active&&s.slot!=="exterior").length+" ready":"");
   const status=node("p","dw-status",notice);status.setAttribute("role","status");status.setAttribute("aria-live","polite");
   const fs=node("fieldset");fs.disabled=busy;
   body.append(node("p","dw-note",w?"Your approved pictures are kept as this character’s location references. Tap & Go connection is not enabled in this preview.":"Choose a matching style for this character's world. Add and approve pictures from your library, or generate missing locations if enabled."),status,fs);
   // Called from an awaited write. Do not redraw fields on failure, to keep the member's inputs.
   async function run(fn,success){
     if(busy||!still())return;busy=true;fs.disabled=true;status.textContent="Saving…";
     try{const next=await fn();if(!still())return;if(next)data=next;notice=success;editing=false;busy=false;render();}
     catch(e){if(still())renderError(e);}
     finally{busy=false;if(fs.isConnected)fs.disabled=false;}
   }
   if(!w||editing){
     const draft={...DEFAULTS,...w};const form=node("form","dw-form"), fields={};
     function field(name,label,input){
       const l=node("label","dw-field",label);input.className="dw-input";l.append(input);form.append(l);fields[name]=input;
     }
     for(const [name,label] of [["lifestyle","Lifestyle"],["home_type","Home type"],["aesthetic","Interior style and palette"]]){
       const sel=node("select");const opts=[...CHOICES[name]];if(!opts.includes(draft[name]))opts.push(draft[name]);
       opts.forEach(x=>{const op=node("option",null,x);op.value=x;sel.append(op);});sel.value=draft[name];field(name,label,sel);
     }
     const car=node("input");car.value=draft.vehicle||"";car.placeholder="e.g. Black Cadillac Escalade";car.maxLength=120;field("vehicle","Signature vehicle (optional)",car);
     const more=node("details");more.append(node("summary",null,"Additional design details (optional)"));const dl=node("label","dw-field","Colors, materials or special features");
     const ta=node("textarea","dw-input");ta.value=draft.details||"";ta.maxLength=500;ta.rows=3;dl.append(ta);more.append(dl);form.append(more);fields.details=ta;
     const picks=node("div","dw-options"), checks={};
     for(const [key,label] of SLOTS){const l=node("label","dw-check"), i=node("input");i.type="checkbox";i.checked=w?slots.some(s=>s.slot===key&&s.active):key!=="exterior";checks[key]=i;l.append(i,label);picks.append(l);}
     form.append(node("strong",null,"My locations"),picks);
     const row=node("div","dw-actions"), save=node("button","btn",w?"Save world choices":"Build My World");save.type="submit";row.append(save);
     if(w)row.append(btn("Cancel",()=>{editing=false;notice="";render();},true));
     form.append(row);form.addEventListener("submit",e=>{e.preventDefault();const selected=Object.entries(checks).filter(([,v])=>v.checked).map(([k])=>k);
       if(!selected.length){status.textContent="Choose at least one location.";return;}
       const args={p_revision:draft.revision,p_slots:selected,...Object.fromEntries(Object.entries(fields).map(([k,v])=>["p_"+k,v.value.trim()]))};
       void run(()=>call("save",args),w?"World choices saved. Approved pictures were kept.":"World created. Add your location pictures.");
     });
     fs.append(form);
   }else{
     const head=node("div","dw-actions");head.append(node("strong",null,w.lifestyle+" · "+w.home_type+" · "+w.aesthetic),btn("Edit world choices",()=>{editing=true;notice="";render();},true));
     fs.append(head);
     if(generation){const genHost=node("div");fs.append(genHost);queueMicrotask(()=>generation.mount(genHost));}
     const grid=node("div","dw-grid");fs.append(grid);
     const by=new Map(slots.filter(s=>s.active).map(s=>[s.slot,s]));
     for(const [key,label] of SLOTS){const s=by.get(key);if(!s)continue;const card=node("article","dw-card");card.dataset.slot=key;
       card.append(node("h3",null,label));
       const sign=async(ref,img,onReady)=>{
         try{if(!still())return;const result=await client.storage.from(BUCKET).createSignedUrl(ref.path,300);
           if(result.error||!result.data?.signedUrl)throw Error("Image not available");
           if(!still()||!img.isConnected)return;img.onload=()=>{if(still()&&img.isConnected&&onReady)onReady();};img.onerror=()=>{if(img.isConnected)img.replaceWith(node("p","dw-note","Picture could not be shown. Refresh world."));};img.src=result.data.signedUrl;
         }catch{if(img.isConnected)img.replaceWith(node("p","dw-note","Picture could not be shown. Refresh world."));}
       };
       function picture(ref,label,onReady){const fig=node("figure"),im=node("img");im.alt=label;fig.append(im,node("figcaption","dw-note",label));card.append(fig);queueMicrotask(()=>void sign(ref,im,onReady));}
       if(s.approved)picture(s.approved,"Approved location");
       else card.append(node("div","dw-placeholder","No approved picture yet"));
       if(s.candidate){
         const approve=btn("Approve this picture",()=>void run(()=>call("approve",{p_slot:key,p_id:s.candidate.id}),s.approved?"New location approved. Earlier picture kept in history.":"Location approved."));approve.disabled=true;
         picture(s.candidate,"New picture to review",()=>{approve.disabled=false;});card.append(approve);
       }
       const pick=node("input");pick.type="file";pick.accept="image/jpeg,image/png,image/webp";pick.hidden=true;
       const up=btn(s.approved||s.candidate?"Add another picture":"Add picture",()=>{if(!busy)pick.click();},true);
       pick.onchange=()=>{const file=pick.files?.[0];pick.value="";if(!file)return;
         void run(async()=>{
           const blob=await normalize(file);if(!still())throw Error("World is not available");
           const version=crypto.randomUUID();
           const reserved=await call("begin_upload",{p_slot:key,p_id:version,p_mime:"image/jpeg"});
           if(!still())throw Error("World is not available");
           let result;
           try{result=await client.storage.from(BUCKET).upload(reserved.path,blob,{contentType:"image/jpeg",upsert:false});}
           catch(error){result={error};}
           // Even if the upload response failed, the bytes may already exist. Finish
           // once without retrying the upload. The same reservation survives refresh.
           try{return await call("finish_upload",{p_slot:key,p_id:version});}
           catch(e){try{data=await call("read");busy=false;notice="";render();}catch{};throw result.error?Error("Picture upload not finished"):e;}
         },"Picture saved for review. Approve it when you're happy.");
       };card.append(up,pick);
       for(const pending of s.pending||[]){
         const row=node("div","dw-actions");row.append(node("span","dw-note","Unfinished upload"),btn("Recover upload",()=>void run(()=>call("finish_upload",{p_slot:key,p_id:pending.id}),"Picture recovered. Review it before approving."),true),
           btn("Cancel unfinished upload",()=>{if(root.confirm("Cancel this unfinished upload? No approved picture will be removed."))void run(()=>call("cancel_pending",{p_slot:key,p_id:pending.id}),"Unfinished upload cancelled.");},true));card.append(row);
       }
       const prev=(s.history||[]).filter(v=>v.id!==s.approved?.id&&v.id!==s.candidate?.id);
       if(prev.length){const hist=node("details");hist.append(node("summary",null,"Earlier pictures · "+prev.length));for(const v of prev){const row=node("div","dw-actions"),d=new Date(v.created_at);row.append(node("span","dw-note",Number.isNaN(d.getTime())?"Earlier picture":d.toLocaleString()),btn("Review",()=>void run(()=>call("review_version",{p_slot:key,p_id:v.id,p_expected:s.candidate?.id||null}),"Earlier picture ready for review."),true));hist.append(row);}card.append(hist);}
       grid.append(card);
     }
     fs.append(node("p","dw-note","Uploads are resized only if larger than 2048 px, saved as private images, and do not use Dream Cast credits. Approving a new picture keeps the earlier picture in history."));
   }
   body.append(btn("Refresh world",()=>void load(),true));
 }
}
root.DCWorld={mount};
})(window);
