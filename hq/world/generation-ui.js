// Optional generation panel: existing My World remains usable without the new endpoint.
(function(root){
"use strict";
const LABEL={exterior:"House exterior",living_room:"Living room",backyard:"Backyard",pool:"Pool",bedroom:"Bedroom",closet:"Closet",kitchen:"Kitchen",bathroom:"Bathroom",podcast_room:"Podcast room",gym:"Home gym",car:"Car"};
const n=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
function create({client,id,still,visible,getPayment,onWorldChanged}){
 let host=null,build=null,enabled=false,loaded=false,busy=false,auto=false,timer=null,notice="",engine="budget",lastSaved=0,cancelPending=false;
 const active=()=>still()&&visible();
 const clear=()=>{if(timer){clearTimeout(timer);timer=null;}};
 const stop=()=>{auto=false;clear();};
 function pay(mode){
   const p=typeof getPayment==="function"?getPayment():{payment:"credits",key:""};
   const chosen=mode||p.payment;
   return {payment:chosen==="key"?"key":"credits",...(chosen==="key"?{key:p.key||""}:{})};
 }
 async function request(action,extra={}){
   if(!still())throw Error("World unavailable");
   const r=await client.functions.invoke("studio-world",{body:{action,character_id:id,...extra}});
   if(r.error)throw Error("Couldn't reach the world builder. Refresh and check progress.");
   if(r.data?.error)throw Error(r.data.error);
   if(!still())throw Error("World unavailable");
   return r.data;
 }
 async function update(q){
   if(!still())return;
   enabled=q?.enabled===true;build=q?.build||null;
   if(q?.note)notice=q.note;
   const count=build?.steps?.filter(s=>s.status==="saved").length||0;
   if(count>lastSaved){lastSaved=count;try{await onWorldChanged();}catch{}}
   else lastSaved=count;
   draw();
 }
 function inFlight(){return (build?.steps||[]).some(s=>["starting","working","uncertain"].includes(s.status));}
 function button(label,fn,ghost=false,disabled=false){const b=n("button","btn"+(ghost?" ghost":""),label);b.type="button";b.disabled=busy||disabled;b.onclick=fn;return b;}
 async function act(fn){
   if(busy||!active())return;busy=true;notice="";draw();
   try{await fn();}catch(e){stop();notice=String(e?.message||"Couldn't finish. Check progress.");}
   finally{
     busy=false;
     if(cancelPending){cancelPending=false;const bid=build?.id;stop();if(bid&&active())await act(async()=>{await update(await request("cancel",{batch_id:bid}));});}
     draw();
   }
 }
 function schedule(delay=250){
   clear();if(!auto||!active())return;
   timer=setTimeout(()=>{timer=null;if(active()&&auto)void pump();else stop();},delay);
 }
 async function pump(){
   if(busy||!auto||!active())return;
   // Never repeat the paid start request after a lost response. A subsequent
   // explicit Resume reads server state and the server claim protects replays.
   await act(async()=>{
     if(!build){stop();return;}
     if(build.steps.some(s=>s.status==="uncertain")){stop();notice="One start is uncertain. No more requests will be sent.";return;}
     const working=build.steps.some(s=>s.status==="working");
     const starting=build.steps.some(s=>s.status==="starting");
     if(working||starting){
       const q=await request(working?"check":"status",working?{batch_id:build.id,...pay(build.payment)}:{});
       await update(q);if(auto)schedule(5000);return;
     }
     if(build.state!=="active"){stop();return;}
     if(!build.steps.some(s=>s.status==="queued")){stop();await update(await request("status"));return;}
     const q=await request("advance",{batch_id:build.id,...pay(build.payment)});
     await update(q);
     if(q.waiting==="review_anchors"){stop();notice="Approve the style or outdoor anchor below, then continue.";return;}
     if(auto)schedule(5000);
   });
 }
 async function refresh(){await act(async()=>{await update(await request("status"));});}
 function draw(){
   if(!host||!host.isConnected||!still())return;
   host.replaceChildren();host.hidden=!enabled;if(!enabled)return;
   const wrap=n("div","dw-card");wrap.append(n("strong",null,"✨ Generate matching locations"));
   const status=n("p","dw-status",notice);status.setAttribute("role","status");
   const b=build;
   if(!b||(["cancelled","complete"].includes(b.state)&&!inFlight())){
     wrap.append(n("p","dw-note","Build the missing locations in your saved style. Approved rooms stay exactly as they are."));
     const q=n("select","dw-input");for(const [v,l] of [["budget","Standard quality"],["gpt","High quality"]]){const op=n("option",null,l);op.value=v;q.append(op);}q.value=engine;q.disabled=busy;q.onchange=()=>{engine=q.value;};
     const lab=n("label","dw-field","Image quality");lab.append(q);wrap.append(lab,button("Get price for missing rooms",()=>void act(async()=>{lastSaved=0;await update(await request("quote",{engine,...pay()}));})));
     if(b?.state==="complete")wrap.append(n("p","dw-note","Previous build finished. Review the pictures below."));
   }else if(b.state==="quoted"){
     wrap.append(n("p",null,b.count+" missing location"+(b.count===1?"":"s")+": "+b.steps.map(s=>LABEL[s.slot]||s.slot).join(", ")));
     const cost=b.payment==="credits"?"About "+b.estimated_total+" Molew Studio credits; maximum "+b.maximum_total+" credits. Only pictures actually started are held; charges settle when saved.":"About "+b.estimated_total+" kie.ai credits on your own key. kie.ai sets the actual cost; it may vary.";
     wrap.append(n("p","dw-note",cost),n("p","dw-note","We make one picture at a time. You may need to approve an anchor before the rest continue. No other rooms will be added to this quote."));
     const row=n("div","dw-actions");row.append(button("Confirm & build",()=>void act(async()=>{await update(await request("confirm",{batch_id:b.id,accept:true,...pay(b.payment)}));auto=true;schedule();})),button("Cancel",()=>void act(async()=>{stop();await update(await request("cancel",{batch_id:b.id}));}),true));wrap.append(row);
   }else{
     const saved=b.steps.filter(s=>s.status==="saved").length;
     wrap.append(n("p",null,saved+" of "+b.count+" location pictures saved"),n("p","dw-note",b.steps.map(s=>(LABEL[s.slot]||s.slot)+": "+({saved:"review picture",queued:"waiting",starting:"starting",working:"making or saving",uncertain:"uncertain",failed:"failed",cancelled:"not started",abandoned:"abandoned"}[s.status]||s.status)).join(" · ")));
     const uncertain=b.steps.find(s=>s.can_abandon===true),row=n("div","dw-actions");
     if(uncertain){
       wrap.append(n("p","dw-note",b.payment==="key"?"Your kie.ai account may already have been charged. Trying again may charge you again.":"The earlier request may have started. Molew Studio will not send another without your confirmation."));
       row.append(button("Abandon unfinished request",()=>{const yes=root.confirm(b.payment==="key"?"Your kie.ai account may already have been charged, and trying again may charge again. Let go of the previous request? You may lose its picture.":"Let go of the uncertain request and return any held Molew Studio credits? You may lose its picture. A new attempt needs new approval.");if(yes)void act(async()=>{stop();await update(await request("abandon",{batch_id:b.id,step_id:uncertain.id,accept:true}));});},true));
     }else if(inFlight()||b.state==="active"){
       row.append(button(auto?"Building…":inFlight()?"Check progress / resume":"Continue build",()=>{if(!auto){auto=true;schedule();draw();}},false,auto));
     }
     if(b.state==="active"){
       const halt=button(cancelPending?"Stopping after current picture…":"Stop after current picture",()=>{stop();if(busy){cancelPending=true;draw();}else void act(async()=>{await update(await request("cancel",{batch_id:b.id}));});},true);
       halt.disabled=cancelPending;row.append(halt);
     }
     wrap.append(row);
   }
   wrap.append(status,button("Refresh build status",()=>void refresh(),true));host.append(wrap);
 }
 return {mount(el){host=el;host.hidden=true;draw();if(!loaded){loaded=true;request("status").then(update).catch(()=>{});}},pause(){stop();},canClose(){return !busy&&!auto;}};
}
root.DCWorldGeneration={create};
})(window);
