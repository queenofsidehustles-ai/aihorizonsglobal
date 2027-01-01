// Phase 5 preview. No automatic provider calls and no native-voice fallback.
(function(root){
"use strict";
const speaking={
 "world-today-s-lesson":["podcast_room","Share one practical tip or lesson, with a clear next step."],
 "world-mic-check":["podcast_room","Open with a short introduction to your show or topic."],
 "world-content-before-coffee":["kitchen","Share one small thing that makes creating content easier."],
 "world-between-takes":["living_room","Share one behind-the-scenes tip about creating content."],
 "world-the-question-box":["podcast_room","Answer one audience question with a specific example."],
 "world-hello-new-year":["podcast_room","Share one goal and a practical step toward it."],
 "world-filming-day":["living_room","Explain one preparation habit before recording."],
 "world-fridge-confessions":["kitchen","Share a lighthearted personal reflection or useful reminder."],
 "world-poolside-office":["pool","Give one tip for organizing your creative work."],
 "world-sunday-sanctuary":["backyard","Share a calm reflection or encouraging idea."],
 "world-slow-start":["bedroom","Give a helpful morning routine tip."],
 "world-the-evening-wind-down":["bathroom","Share one gentle routine tip or reflection."],
 "world-effortlessly-expensive":["closet","Explain one styling principle."],
 // Started without talking; talking is a choice there. Same list as supabase-functions/studio-influencer/templates.mjs. "away": not one of her rooms.
 "world-pack-with-me":["closet","Share what you never travel without and why."],
 "world-midnight-snack":["kitchen","Share a funny late-night thought or confession."],
 "world-the-voice-note":["bathroom","React to some news or a message you just heard."],
 "world-before-we-record":["podcast_room","Say what today's episode is about and why it matters."],
 "world-one-more-song":["car","Share what song or thought is keeping you in the car."],
 "world-table-for-friends":["backyard","Share one easy tip for having friends over."],
 "world-kente-day":["away","Share what this cloth or tradition means to you."],
 "world-adire-blue":["away","Share what you love about this fabric or craft."],
 "world-kelewele-night":["away","Tell a food story or a favorite night-out memory."],
 "world-the-jollof-judge":["away","Give your playful verdict and explain it."],
 "world-first-five-minutes":["bedroom","Share how you start your day."],
 "world-no-plans-today":["living_room","Share why rest matters to you."],
 "world-quiet-indulgence":["bedroom","Share a small treat you give yourself."],
 "world-reservations-for-one":["backyard","Share what you enjoy about your own company."],
 "world-the-private-terrace":["backyard","Share something you're grateful for right now."],
 "world-poolside-escape":["pool","Share how you switch off and recharge."],
 "world-a-little-self-spoiling":["living_room","Share why it's okay to treat yourself."],
 "world-gate-escape":["away","Share where you're going or a travel tip."],
 "world-room-key-reveal":["away","Share your first impression of the room."],
 "world-one-last-morning":["away","Share what you're taking home from this trip."],
 "world-market-color-walk":["away","Share what you love to buy here."],
 "world-gathering-in-style":["backyard","Share one hosting idea people can copy."],
 "world-lagos-creative-evening":["away","Share a win or an idea from your day."],
 "world-celebration-prep":["living_room","Share how you get ready for a celebration."],
 "world-birthday-before-the-guests":["living_room","Share a birthday thought before everyone arrives."],
 "world-a-toast-to-us":["backyard","Say a few warm words as a toast."],
 "world-a-little-holiday-glow":["living_room","Share a holiday memory or tradition."],
 "world-present-for-tomorrow":["closet","Share who the gift is for and why."],
 "world-the-first-warm-weekend":["pool","Share your plan for the warm weather."]
};
const AWAY="00000000-0000-0000-0000-000000000000";
// These examples are local, editable starting points. Selecting one never calls a writer.
const topicIdeas={
 "world-today-s-lesson":["How to keep an AI character consistent","Three steps to plan a short video","One beginner mistake to avoid"],
 "world-mic-check":["Introduce your show and what viewers can learn","Explain why you create content","Introduce today's lesson"],
 "world-content-before-coffee":["Plan three posts in five minutes","How to batch your content","One easy morning content habit"],
 "world-between-takes":["How to reuse a favorite background","Check framing before you film","Keep your content organized"],
 "world-the-question-box":["How do I keep the same AI character?","What makes a good short video?","How do I choose a content topic?"],
 "world-hello-new-year":["Choose one achievable creative goal","Make a simple weekly content plan","Start a new creative habit"],
 "world-filming-day":["Prepare a short script before filming","Choose a consistent recording setup","Check your picture before making a video"],
 "world-fridge-confessions":["Why simple routines help creativity","Take a useful break between tasks","One small habit to stay organized"],
 "world-poolside-office":["Organize a week's ideas in one place","How to make a reusable content plan","Keep your workspace simple"],
 "world-sunday-sanctuary":["Reflect on what you learned this week","Make space for one creative goal","A gentle reminder to start small"],
 "world-slow-start":["A simple morning planning habit","Choose your top creative priority","Start the day without rushing"],
 "world-the-evening-wind-down":["Prepare tomorrow's top three tasks","Reflect on one creative win","An easy way to close your workday"],
 "world-effortlessly-expensive":["How to build a polished outfit","Choose a cohesive color palette","Style one accessory three ways"]
};
const labels={bedroom:"Bedroom",closet:"Closet",kitchen:"Kitchen",bathroom:"Bathroom",living_room:"Living room",podcast_room:"Podcast room",gym:"Home gym",car:"Parked car",backyard:"Backyard",pool:"Poolside",exterior:"House exterior",away:"The place in this video"};
// What she can be doing in each room. Same ids and names as supabase-functions/studio-influencer/actions.mjs.
const actions={
 kitchen:[["cocoa","Making hot cocoa"],["cooking","Cooking at the stove"],["fridge","Opening the fridge"],["glass","Grabbing a glass"],["magazine","Reading a magazine at the island"],["chopping","Preparing fruit"],["leaning","Leaning on the counter"]],
 podcast_room:[["host","Sitting in the host's chair"],["lean-in","Leaning in to the mic"],["notes","Holding note cards"],["headphones","Wearing headphones"],["mug","With a warm mug"]],
 living_room:[["sofa","Sitting back on the sofa"],["sofa-legs","Curled up on the sofa"],["coffee-table","Pouring tea at the coffee table"],["book","Reading a book"],["flowers","Arranging flowers"],["window","By the window"]],
 bedroom:[["bed-edge","Sitting on the edge of the bed"],["in-bed","Sitting up in bed with coffee"],["make-bed","Fluffing the pillows"],["journal","Writing in a journal"],["curtains","Opening the curtains"]],
 bathroom:[["face-cloth","Freshening up"],["cream","Putting on hand cream"],["tub-edge","Sitting on the edge of the tub"],["candle","Setting out a candle"],["hair","Fixing hair"]],
 closet:[["rack","Choosing from the rack"],["hold-up","Holding up an outfit"],["shoes","Picking shoes"],["bag","Reaching for a handbag"],["jewelry","Putting on a bracelet"]],
 gym:[["weights","Lifting light weights"],["bench","Resting on the bench"],["mat","Stretching on the mat"],["treadmill","Walking on the treadmill"],["water-break","Taking a water break"],["lace-up","Tying a shoelace"]],
 car:[["seat","Settled in the seat"],["coffee","With a coffee"],["sunglasses","Taking off sunglasses"],["bag-search","Looking in a bag"]],
 backyard:[["water-plants","Watering the plants"],["patio-chair","Relaxing in a patio chair"],["set-table","Setting the outdoor table"],["herbs","Tending the garden"],["stroll","Walking the path"]],
 pool:[["lounge","On a lounge chair"],["feet-in","Feet in the water"],["cold-drink","Holding a cold drink"],["sunhat","Adjusting a sun hat"],["pool-magazine","Reading by the pool"],["laptop","Working by the pool"]],
 exterior:[["front-door","At the front door"],["steps","Sitting on the front steps"],["arrival","Arriving home"],["railing","Leaning by the entrance"]]
};
const auditionLine=name=>"Hi, I’m "+name+". Today I’m sharing a simple tip for keeping your AI character consistent in every video.";
// Only allow approval of an audible-length audition. The member must still verify the actual spoken words and sound.
function checkAudition(bytes){
 const raw=Uint8Array.from(atob(bytes),c=>c.charCodeAt(0));
 if(raw.length<144044||raw.length>1440044)throw Error("Google returned an incomplete or unusually long voice sample. No automatic retry.");
 const d=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),n=(raw.length-44)/2;let signal=0,sum=0;
 for(let i=44;i+1<raw.length;i+=2){const v=d.getInt16(i,true);if(Math.abs(v)>128)signal++;sum+=v*v;}
 if(signal<n*.01||Math.sqrt(sum/n)<64)throw Error("Google returned a silent or very quiet voice sample. No automatic retry.");
 return n/24000;
}
function cropRect(w,h,zoom,x,y){
 const valid=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
 if(!valid(w,240,4096)||!valid(h,426,4096)||w*h>6000000||!valid(zoom,110,150)||!valid(x,0,100)||!valid(y,0,100))throw Error("This picture cannot be cropped safely.");
 const units=Math.floor(Math.min(w/9,h/16)),n=Math.floor(units*100/zoom),cw=n*9,ch=n*16;
 if(cw<450||ch<800)throw Error("This crop is too small to retain facial detail. Choose a wider framing or make a new picture.");
 return {x:Math.round((w-cw)*x/100),y:Math.round((h-ch)*y/100),w:cw,h:ch,outW:units*9,outH:units*16};
}
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const n=(tag,cls,t)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(t!=null)e.textContent=t;return e;};
async function status(client,character){const r=await client.functions.invoke("studio-influencer",{body:{action:"status",character_id:character.id,only_active:true}});if(r.error||r.data?.error)throw Error("Talking activity unavailable");return r.data?.enabled===true?r.data:null;}
function mount(o){
 const spec=speaking[o.activity.id];if(!spec)return;
 const simpleTalk=typeof IS_LIVE!=="undefined";
 if(Object.prototype.hasOwnProperty.call(o.initial||{},"character_voice"))o.character.voice=o.initial.character_voice;
 const given=o.prefill||{}; // Dramatina already heard the room and the topic
 let how="",mine=null,held=null,other=null; // other: a recording of hers that is still open;  the picture: standard, hd, or free in ChatGPT; mine: the one she brought back
 let project=o.initial?.project||null,offerChoice=!!o.initial?.project,slots=[],location="",move="",script="",topic=String(given.topic||"").slice(0,180),outfit="",scriptMessage="",writing=false,busy=false,note="",ready=false,thumbSeq=0,voiceHost=null,audition=null,recordConsentRunId=null,poll=null,pollId=null,pollUntil=0,cropMode=null;
 const active=()=>o.host.isConnected&&o.still();
 const button=(t,fn)=>{const b=n("button","btn ghost",t);b.type="button";b.disabled=busy;b.onclick=()=>act(fn);return b;};
 async function call(action,extra={}){
  if(!active())throw Error("Character changed. Reopen this activity.");
  const q=await o.client.functions.invoke("studio-influencer",{body:{action,character_id:o.character.id,...(project?{project_id:project.id}:{}),...extra}});
  if(q.error||q.data?.error)throw Error(q.data?.error||"Couldn't reach the activity. Check progress.");
  if(!active())throw Error("Character changed. Reopen this activity.");
  if(q.data?.enabled!==true)throw Error("This activity is unavailable.");
  return q.data;
 }
 function update(q){project=q.project||null;if(cropMode&&cropMode.id!==project?.id)cropMode=null;note=q.note||"";if(Object.prototype.hasOwnProperty.call(q||{},"character_voice"))o.character.voice=q.character_voice;}
 const pay=()=>o.getPayment();
 function pollWorking(){
  if(project?.state!=="working"){if(poll)clearTimeout(poll);poll=null;pollId=null;return;}
  if(pollId!==project.id){pollId=project.id;pollUntil=Date.now()+300000;}
  if(poll||busy||Date.now()>pollUntil||!active())return;
  const id=project.id;poll=setTimeout(()=>{poll=null;if(active()&&!busy&&project?.id===id&&project.state==="working")void act(async()=>update(await call("check",pay())));},12000);poll?.unref?.();
 }
 async function act(fn){if(busy||!active())return;busy=true;note="";draw();try{await fn();}catch(e){note=String(e?.message||"Check progress before trying again.");if(fn===startNew)voiceHost=null;}finally{busy=false;draw();}}
 async function rooms(){
  const r=await o.client.rpc("dc_world_read",{p_character:o.character.id});
  if(r.error)throw Error("Couldn't load saved locations.");
  if(spec[0]==="away"){slots=[{slot:"away",approved:{id:AWAY}}];location="away";ready=true;return;}
  slots=(r.data?.slots||[]).filter(s=>s.active===true&&s.approved?.id&&s.approved?.path&&own(labels,s.slot));
  if(!slots.some(s=>s.slot===location))location=[given.slot,spec[0]].find(x=>x&&slots.some(s=>s.slot===x))||"";
  ready=true;
 }
 const title=()=>project?.activity_label||o.activity.t;
 const textarea=(text,max,ph,on)=>{const x=n("textarea");x.value=text;x.maxLength=max;x.rows=4;x.placeholder=ph;x.disabled=busy;x.style.width="100%";x.oninput=()=>on(x.value);return x;};
 async function startNew(){
  const old=project;if(!old)return;
  const terminal=s=>["complete","failed","cancelled"].includes(s);
  const voiceTerminal=s=>["done","failed","cancelled"].includes(s);
  const safeVoice=s=>["draft","audio_ready","audio_approved","quoted"].includes(s);
  // Re-read the exact linked run before closing. Never stop a recording/film in flight,
  // never issue a quote or paid provider request, and never touch another character's job.
  if(!terminal(old.state)){
   if(old.state==="linked"&&old.voice_id){
    const voiceCall=async(action,extra={})=>{
     if(!active()||project?.id!==old.id||project?.voice_id!==old.voice_id)throw Error("The saved activity changed. Refresh and check progress.");
     const q=await o.client.functions.invoke("studio-voice",{body:{action,character_id:o.character.id,run_id:old.voice_id,...extra}});
     if(q.error||q.data?.error||q.data?.enabled!==true||q.data?.run?.id!==old.voice_id)throw Error("Couldn't check the saved recording. Resume it and check progress.");
     if(!active()||project?.id!==old.id)throw Error("The saved activity changed. Refresh and check progress.");
     return q.data.run;
    };
    let run=await voiceCall("view");
    if(!voiceTerminal(run.state)&&!(safeVoice(run.state)&&run.can_cancel===true))throw Error("A recording or film may still be running. Resume this video and check progress before starting another.");
    if(!root.confirm("Close the existing activity and start a new video? Its paid picture stays in your album. Any earlier recording is not deleted, but will not be carried into the new activity. If you want to use that recording, choose Resume instead. Starting the new form is free."))return;
    if(!voiceTerminal(run.state)){run=await voiceCall("cancel",{accept:true});if(!voiceTerminal(run.state))throw Error("Resume the existing video and check progress before starting another.");}
    update(await call("finish",{accept:true}));
   }else if(["quoted","portrait_ready"].includes(old.state)&&old.can_cancel===true){
    if(!root.confirm("Start your new video? This closes the unfinished one. Its picture stays in your album, and this is free."))return;
    update(await call("cancel",{accept:true}));
   }else throw Error("A picture may still be running. Resume this video and check progress before starting another.");
   if(!terminal(project?.state))throw Error("The activity is still open. Resume it and check progress.");
  }
  project=null;voiceHost=null;cropMode=null;recordConsentRunId=null;mine=null;held=null;other=null;location="";move="";script="";topic=String(given.topic||"").slice(0,180);outfit="";scriptMessage="";writing=false;ready=false;audition=null;
  update(await call("status",{only_active:true}));offerChoice=!!project;
  if(!project)await rooms();
 }
 // Not happy with the picture, or wants another engine: keep her words, room and outfit, and choose again. Free; a finished picture stays in the album.
 async function redo(){
  const p=project;if(!p||!["quoted","portrait_ready"].includes(p.state)||p.can_cancel!==true)throw Error("Check progress first.");
  if(p.state==="portrait_ready"&&!root.confirm("Make a different picture? This one stays in your album. Your words are kept, and choosing again is free."))return;
  update(await call("cancel",{accept:true}));if(!["cancelled","complete","failed"].includes(project?.state))throw Error("Check progress first.");
  project=null;offerChoice=false;cropMode=null;recordConsentRunId=null;script=p.script||"";outfit=p.outfit||"";move=p.chosen_action==="template"?"":p.chosen_action||"";how=p.quality||"";
  await rooms();if(slots.some(s=>s.slot===p.scope_slot))location=p.scope_slot;
 }
 // Her own ChatGPT makes it. The finished picture then talks right here with the saved voice.
 async function viaChat(){
  const row=slots.find(s=>s.slot===location);if(!row)throw Error("Choose a saved location first.");
  if(script.trim().length<3)throw Error("Review and write the script first.");
  if(!held){const q=await call("chatgpt_prompt",{activity:o.activity.id,slot:row.slot,outfit:outfit.trim(),move});
   held=await o.chatPicture({prompt:q.prompt,room:location==="away"?null:{path:row.approved.path,label:o.character.name+" "+labels[location]}});}
  if(!held||!active())return;const got=await o.savePicture(held,o.activity.t);held=null;if(active())mine=got;
 }
 function draw(){
  if(!active())return;const h=o.host;pollWorking();
  // A linked recording is rendered into its own stable host rather than remounting during unrelated updates.
  if(voiceHost&&project?.voice_snapshot_ready&&["linked","complete"].includes(project.state)&&voiceHost.dataset.voiceId===project.voice_id&&voiceHost.isConnected)return;
  h.replaceChildren();voiceHost=null;
  const asking=project&&offerChoice; // on this screen the new video is hers, and the older one is only a question
  h.append(n("h2",null,"🎙 "+(asking?o.activity.t:title())+" · Talking video"));
  if(!asking&&project&&project.activity!==o.activity.id)h.append(n("p","tiny","Resume "+o.character.name+"’s existing activity first. Its saved choices will not change."));
  if(busy&&!writing)h.append(n("p","tiny","Working…"));
  if(note){const z=n("p","tiny",note);z.setAttribute("role","status");h.append(z);}
  if(project&&offerChoice){
   const made=new Date(project.made_at||""),days=isNaN(made)?-1:Math.round((new Date(new Date().toDateString())-new Date(made.toDateString()))/864e5);
   const when=days===0?" from today":days===1?" from yesterday":days>1?" from "+made.toLocaleDateString(undefined,{month:"long",day:"numeric"}):"",place=project.scope_slot&&project.scope_slot!=="away"&&labels[project.scope_slot]?" in the "+labels[project.scope_slot].toLowerCase():"";
   const far=project.state==="quoted"?"Nothing was made yet.":project.state==="portrait_ready"?"The picture is made, but there is no voice recording yet.":["starting","working","uncertain"].includes(project.state)?"Its picture is still being made.":"The picture is made, and the voice or video was started.";
   h.append(n("p",null,o.character.name+" has an unfinished video"+when+": “"+title()+"”"+place+"."),n("p","tiny",far+" "+o.character.name+" can only have one talking video open at a time."));
   if(project.picture_url){const im=n("img");im.alt="The picture from the unfinished video";im.src=project.picture_url;im.style.cssText="display:block;max-width:120px;border-radius:10px;margin:8px 0";h.append(im);}
   const fresh=button("Start my new video",startNew);fresh.className="btn";
   h.append(fresh,button("Finish that one",async()=>{offerChoice=false;}),n("p","tiny","Starting new is free. A finished picture stays in your album."));return;
  }
  if(!project&&mine){
   if(busy)return;
   const im=n("img","mk-img");im.src=mine.url;im.alt="Your picture from ChatGPT";im.style.cssText="max-width:230px;display:block;border-radius:10px";
   h.append(im,n("p","tiny","✓ Saved in My creations. Check the face, then hear "+o.character.name+" say your words."));
   if(script.trim().split(/\s+/).length>60)h.append(n("p","tiny","Your script is over 60 words. Shorten it below so it fits one video."));
   const b=button("Use a different picture",async()=>{mine=null;});h.append(o.talkBox(mine.row,script.trim()),b);return;
  }
  if(!project){
   if(!simpleTalk)h.append(n("h3",null,"Location"));
   if(!ready){h.append(n("p","tiny","Loading "+o.character.name+"’s saved locations…"),button("Refresh locations",rooms));return;}
   const sel=n("select");sel.setAttribute("aria-label","Choose saved location");sel.disabled=busy;const empty=n("option",null,"Choose a saved location");empty.value="";sel.append(empty);
   for(const row of slots){const op=n("option",null,labels[row.slot]+(row.slot===spec[0]?" · suggested":""));op.value=row.slot;sel.append(op);}
   sel.value=location;sel.onchange=()=>{location=sel.value;move="";draw();};
   const selected=slots.find(s=>s.slot===location);
   const locBox=simpleTalk&&selected?n("details"):h;
   if(locBox!==h){locBox.append(n("summary",null,location==="away"?"Location: away from home":"Location: "+labels[location]+" (change if you like)"));h.append(locBox);}else if(simpleTalk)h.append(n("h3",null,"Choose a location"));
   locBox.append(sel);
   if(location==="away"){sel.remove();locBox.append(n("p","tiny","This video happens away from home, so its place is already set. No room is needed."));}
   else if(selected){const im=n("img");im.alt=o.character.name+"’s approved "+labels[location];im.style.cssText="max-width:180px;max-height:160px;object-fit:cover;border-radius:10px;display:block";locBox.append(im);const seq=++thumbSeq;o.client.storage.from("character-worlds").createSignedUrl(selected.approved.path,300).then(r=>{if(active()&&seq===thumbSeq&&im.isConnected&&r.data?.signedUrl)im.src=r.data.signedUrl;}).catch(()=>{});}
   else locBox.append(n("p","tiny","Choose an approved location. No room will be invented or substituted."));
   if(location!=="away")locBox.append(button("Open My World",async()=>{if(await o.openWorld()&&active())await rooms();}));
   const itsOwn=!own(topicIdeas,o.activity.id); // the video has its own action, so that one comes first
   if(selected&&actions[location]){
    locBox.append(n("h3",null,"What is "+o.character.name+" doing?"));
    const m=n("select");m.setAttribute("aria-label","Choose what the character is doing");m.disabled=busy;if(itsOwn){const z=n("option",null,"What this video is about");z.value="";m.append(z);}const any=n("option",null,"✨ Surprise me");any.value=itsOwn?"surprise":"";m.append(any);
    for(const [id,label] of actions[location]){const op=n("option",null,label);op.value=id;m.append(op);}
    m.value=move;m.onchange=()=>{move=m.value;};locBox.append(m,n("p","tiny","Built in for this room, so you don't have to describe it. Surprise me picks a different one each time."));
   }
   h.append(n("h3",null,"What will "+o.character.name+" say?"),n("p","tiny",spec[1]+" Aim for 35–55 words for a short video."));
   let scriptCount=null;
   const scriptField=()=>{const label=n("label",null,"Your script · review or edit");const box=textarea(script,1200,simpleTalk?"Type or paste your own script here.":"Your AI-written script will appear here. You can also type or paste your own.",v=>{script=v;if(scriptCount)scriptCount.textContent=(script.trim()?script.trim().split(/\s+/).length:0)+" words · aim for 35–55.";});box.setAttribute("aria-label","Your script");label.append(box);h.append(label);if(simpleTalk){scriptCount=n("p","tiny",(script.trim()?script.trim().split(/\s+/).length:0)+" words · aim for 35–55.");h.append(scriptCount);}};
   if(simpleTalk)scriptField();
   const help=simpleTalk?n("details"):h;if(simpleTalk){help.open=writing||!!scriptMessage;help.append(n("summary",null,"Help me write a script"));h.append(help);}
   const topicLabel=n("label",null,"Your topic or idea");
   const t=n("textarea");t.maxLength=180;t.rows=2;t.value=topic;t.placeholder="Type or dictate an idea, or choose one below";t.setAttribute("aria-label","Topic");t.disabled=busy;t.style.width="100%";t.oninput=()=>{topic=t.value;};topicLabel.append(t);help.append(topicLabel);
   help.append(n("p","tiny","Need an idea? Choose a topic, or enter your own."));
   const ideas=n("div");ideas.style.cssText="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px";
   for(const idea of topicIdeas[o.activity.id]||[]){const b=n("button","btn ghost",idea);b.type="button";b.disabled=busy;b.onclick=()=>{topic=idea;t.value=idea;t.focus?.();};ideas.append(b);}help.append(ideas);
   const write=n("button","btn","Write My Script");write.type="button";write.disabled=busy;write.onclick=()=>{
     if(busy||!active())return;
     if(topic.trim().length<3){scriptMessage="Enter or choose a topic first.";draw();return;}
     writing=true;scriptMessage="Writing your script…";return act(async()=>{
       try{
         const made=await o.writeScript(spec[1]+" Topic: "+topic.trim()),result=typeof made==="string"?made:made?.text;
         if(!result||result.trim().length<3||result.length>1200)throw Error("The writer did not return a short script.");
         if(!active())return;script=result.trim();scriptMessage="Your script is ready. Read it and edit anything you like."+(made?.bio===true?" It was written from "+o.character.name+"’s saved biography.":made?.bio===false?" "+o.character.name+" has no saved biography, so this is a general script.":"");
       }catch(e){scriptMessage=String(e?.message||"The script writer could not finish.")+" Your topic and any existing script are kept. Try again later or paste a script."; }
       finally{writing=false;}
     });
   };help.append(write);
   const scriptStatus=n("p","tiny",scriptMessage);scriptStatus.setAttribute("role","status");scriptStatus.setAttribute("aria-live","polite");help.append(scriptStatus);
   if(!simpleTalk)scriptField();
   if(simpleTalk){const cp=n("button","btn ghost","Copy ChatGPT script prompt");cp.type="button";cp.disabled=busy;cp.onclick=async()=>{if(busy||!active())return;try{await root.navigator.clipboard.writeText("Write a warm, natural spoken video script for "+o.character.name+". "+spec[1]+(topic.trim()?" Topic: "+topic.trim()+".":" Ask me for my topic first.")+" Ask for my character personality or signature hello/closing if needed. Aim for 35–45 words, never over 60 words or 400 characters. Start strong, give one practical takeaway, and close naturally. Return only the words to speak.");if(active())cp.textContent="Copied ✓";}catch{if(active())cp.textContent="Copy didn't work — type or paste your own script.";}};h.append(cp,n("p","tiny","No Molew Studio credits used to copy. Paste the finished script above."));}
   const opts=n("details");opts.append(n("summary",null,"Outfit (optional)"));const w=n("input");w.type="text";w.maxLength=160;w.value=outfit;w.placeholder="e.g. cream blazer and gold earrings";w.disabled=busy;w.oninput=()=>{outfit=w.value;};opts.append(w);h.append(opts);
   if(simpleTalk){const exp=n("div");exp.append(n("h3",null,"Use another AI tool"));
    const cp=(label,make)=>{const b=n("button","btn ghost",label);b.type="button";b.disabled=busy;b.onclick=async()=>{if(busy||!active())return;const value=make();if(!value){note="Write your script first.";draw();return;}try{await root.navigator.clipboard.writeText(label==="Copy video prompt"&&root.DC_CREATIVE?root.DC_CREATIVE.realismPrompt(value,true):value);b.textContent="Copied ✓";}catch{b.textContent="Could not copy — try again.";}};return b;};
    exp.append(cp("Copy script",()=>script.trim()),cp("Copy video prompt",()=>script.trim()?"Make a vertical 9:16 talking video using the finished picture of "+o.character.name+" as the exact reference. Preserve face, hair, outfit and setting. Natural small movements and accurate lip sync. Speak these exact words: "+script.trim()+" No added text or watermarks.":""),n("p","tiny","Attach your finished picture. Copying is free; your AI tool may charge."));
    if(o.chatPicture)exp.append(button("Copy picture prompt",async()=>{const row=slots.find(s=>s.slot===location);if(!row)throw Error("Choose a saved location first.");const q=await call("chatgpt_prompt",{activity:o.activity.id,slot:row.slot,outfit:outfit.trim(),move});await o.chatPicture({exportOnly:true,prompt:q.prompt,room:location==="away"?null:{path:row.approved.path,label:o.character.name+" "+labels[location]}});}));
    if(root.MolewPortable)root.MolewPortable.mount(exp,async()=>{
      if(!script.trim())throw Error("Write your script first.");const row=slots.find(s=>s.slot===location);if(!row)throw Error("Choose a location first.");
      const q=await call("chatgpt_prompt",{activity:o.activity.id,slot:row.slot,outfit:outfit.trim(),move});let refs=[];if(location!=="away"){const {data}=await o.client.storage.from("character-worlds").createSignedUrl(row.approved.path,3600);if(!data?.signedUrl)throw Error("Could not open your location.");refs.push({label:"Saved location",url:data.signedUrl});}
      return {title:o.activity.t||"Talking video",pictures:[{label:"Opening picture",picture:q.prompt}],clips:[{label:"Talking video",start:"Opening picture",video:root.DC_CREATIVE.realismPrompt("Vertical 9:16. Keep the exact face, outfit and setting. Speak exactly: "+script.trim()+". Natural movement, accurate lip sync. Voice direction: "+(o.character.voice?.direction||"Natural conversational voice")+".",true)}],refs:await portableRefs(o.character,null,refs)};
    },portableOptions(o.activity.t||"Talking video",o.character,()=>exp.isConnected&&active()&&!busy));
    h.append(exp);
   }
   h.append(n("h3",null,"Voice"));
   if(!Object.prototype.hasOwnProperty.call(o.character,"voice")){h.append(button("Check saved voice",async()=>update(await call("status",{only_active:true}))));return;}
   if(!o.character.voice){h.append(button("Choose "+o.character.name+"’s voice",async()=>o.chooseVoice(draw)),n("p","tiny","Save a voice once and use it for future talking videos."));return;}
   const v=o.character.voice;
   if(simpleTalk){h.append(n("p",null,"Saved voice: "+(v.name||v.voice)));const change=n("details");change.append(n("summary",null,"Change voice (optional)"),button("Choose a different voice",async()=>o.chooseVoice(()=>{audition=null;draw();})));h.append(change);}else h.append(n("p",null,v.name||v.voice),button("Change saved voice",async()=>o.chooseVoice(()=>{audition=null;draw();})));
   if((!v.provider||v.provider==="google")&&v.model!=="gemini-3.8-flash-tts"){
     const words=auditionLine(o.character.name);
     h.append(n("p","tiny","Google has a new voice engine. Keep the same voice and listen to a new sample before approving it."));
     h.append(n("p","tiny","Listen for these exact words: "+words));
     if(!o.getVoiceKey(v)&&o.setVoiceKey&&root.DCVoiceUI?.keySetup){h.append(root.DCVoiceUI.keySetup(v,o.setVoiceKey,draw));return;}
     // Test-only metadata check: no speech request, no model change, no API key logged.
     h.append(button("Check Google voice connection (no recording)",async()=>{
       const key=o.getVoiceKey(v);if(!key)throw Error("Connect your Google voice key first.");
       const res=await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts",{method:"GET",headers:{"x-goog-api-key":key},signal:AbortSignal.timeout(15000)});
       if(!res.ok)throw Error("Google model access check returned HTTP "+res.status+". No recording was requested.");
       const j=await res.json();
       if(j.name!=="models/gemini-3.8-flash-tts")throw Error("Google did not confirm the exact voice model. No recording was requested.");
       note="Google confirmed the voice model is available to this key. This does not confirm generation quota. No recording was requested.";
     }));
     if(audition&&JSON.stringify(audition.prior)===JSON.stringify(v)){
       const a=n("audio");a.controls=true;a.src="data:audio/wav;base64,"+audition.bytes;a.style.maxWidth="100%";h.append(a,button("I listened — keep this updated voice",async()=>{
         if(!root.confirm("Save the updated Google model for this same voice? Your existing voice identity and style stay saved."))return;
         const q=await call("update_voice",{old_voice:audition.prior,accept:true});o.character.voice=q.voice;audition=null;
       }));
     }else h.append(button("Hear the updated voice",async()=>{
       const k=o.getVoiceKey(v);if(!k)throw Error("Connect your Google voice key. Your saved voice remains unchanged.");
       if(!root.confirm("Make a short voice sample using the updated Google model? Your Google account may charge; no Molew Studio credits are used."))return;
       const next={...v,model:"gemini-3.8-flash-tts"};
       const bytes=await root.DCVoiceAudio.synthesize(next,words,k,async(url,options)=>{
         const res=await fetch(url,options);
         if(!res.ok)throw Error("Google voice request returned HTTP "+res.status+". Your provider may have charged; no automatic retry.");
         return res;
       });
       checkAudition(bytes);
       audition={prior:JSON.parse(JSON.stringify(v)),bytes};
     }));
     return;
   }
   if(o.chatPicture){
    h.append(n("h3",null,"The picture"));const g=n("div");g.style.cssText="display:flex;gap:8px;flex-wrap:wrap";
    const ways=[["","Standard",o.picturePrice?.("")||"","The lowest price. The face can change a little."],["hd","✨ HD",o.picturePrice?.("hd")||"","The same picture engine as ChatGPT. Closest match to the face, and sharper."],["chat","💬 ChatGPT","free here","Copy the prompt, make it in your own ChatGPT, and bring it back. No picture credits. ChatGPT limits apply."]];
    for(const [k,t,c] of ways){const b=n("button",how===k?"btn":"btn ghost",t+(c?" · "+c:""));b.type="button";b.disabled=busy;b.dataset.pic=k||"standard";b.setAttribute("aria-pressed",String(how===k));b.onclick=()=>{how=k;draw();};g.append(b);}
    h.append(g,n("p","tiny",ways.find(w=>w[0]===how)[3]));
    if(how==="chat"){h.append(button(held?"Try saving my picture again":"Make it in ChatGPT",viaChat));return;}
   }
   const price=async()=>{
    other=null;try{await quoteNow();}catch(e){
     if(!/Resume your existing project/.test(String(e?.message||"")))throw e;
     const q=await o.client.functions.invoke("studio-voice",{body:{action:"status",character_id:o.character.id,only_active:true}});
     if(q.error||q.data?.enabled!==true||!q.data.run)throw e;other=q.data.run;
    }
   };
   if(other){
    const free=other.can_cancel===true&&["draft","audio_ready","audio_approved","quoted"].includes(other.state),said=String(other.script||"").trim();
    h.append(n("p",null,o.character.name+" has another video open, and can only have one open at a time."),n("p","tiny",(said?"“"+(said.length>110?said.slice(0,110).trim()+"…":said)+"” ":"")+(free?other.audio_url?"The voice is recorded, but no video was made.":"Nothing was recorded yet.":"It is being made right now. You can start this one when it is done.")));
    if(free){
     const b=button("Set that one aside and keep going",async()=>{
      const q=await o.client.functions.invoke("studio-voice",{body:{action:"cancel",character_id:o.character.id,run_id:other.id,accept:true}});
      if(q.error||q.data?.error||q.data?.run?.state!=="cancelled")throw Error(q.data?.error||"Couldn't set it aside. Try again.");
      await price();
     });b.className="btn";h.append(b,n("p","tiny","Free. That picture and its recording stay saved, and your words here stay too."));return;
    }
   }
   const next=button(other?"Check again":simpleTalk?"Review picture cost":"Review picture price",price);if(simpleTalk){next.className="btn";h.append(n("p","tiny","Picture first. Recording and video cost are approved separately."));}h.append(next);
   async function quoteNow(){
     const row=slots.find(s=>s.slot===location);if(!row)throw Error("Choose a saved location first.");
     if(script.trim().length<3)throw Error("Review and write the script first.");
     // No quote before showing exact member-authored words and selected room/voice.
     update(await call("quote",{activity:o.activity.id,slot:row.slot,version:row.approved.id,script:script.trim(),outfit:outfit.trim(),move,voice:o.character.voice,...(how==="hd"?{quality:"hd"}:{}),...pay()}));
   }
   return;
  }
  const p=project;
  h.append(button("Start new video",startNew));
  h.append(n("p",null,o.character.name+" · "+(labels[p.scope_slot]||p.location_label)+" · "+(p.voice.name||p.voice.voice)),...(p.action_label?[n("p","tiny","Doing: "+p.action_label)]:[]),n("p","tiny","Your saved script:"));
  const words=n("p",null,p.script);words.style.whiteSpace="pre-wrap";h.append(words);
  if(p.picture_url){const im=n("img","mk-img");im.src=p.picture_url;im.alt="Generated talking portrait in your saved location";im.style.cssText="max-width:230px;display:block;border-radius:10px";h.append(im);
   if(p.state==="portrait_ready"&&root.MolewPortable)root.MolewPortable.mount(h,async()=>({title:o.activity.t||"Talking video",clips:[{label:"Talking video",video:root.DC_CREATIVE.realismPrompt("Vertical 9:16. Keep the exact person and setting. Speak exactly: "+p.script+". Voice direction: "+(p.voice?.direction||"Natural conversational voice")+". Natural movement and lip sync.",true)}],refs:[{label:"Approved picture",url:p.picture_url}]}),portableOptions(o.activity.t||"Talking video",o.character,()=>h.isConnected&&active()&&!busy&&project===p));
   if(p.state==="portrait_ready"){const full=n("details");full.append(n("summary",null,"Review full-size picture"));const detail=n("img");detail.alt="Full-size talking picture for checking face quality";detail.src=p.picture_url;detail.loading="lazy";detail.style.cssText="display:block;max-width:100%;height:auto;border-radius:10px";full.append(detail);h.append(full);}
  }
  if(p.state==="quoted"){
   const cash=p.payment==="credits";if(p.reframe_direction)h.append(n("p","tiny",(p.reframe_direction==="closer"?"Closer view":"Wider view")+" · Retake of the existing picture; the original is saved."));h.append(n("p",null,cash?(p.quality==="hd"?"HD talking picture":"Talking picture")+" · estimated "+p.estimate+" credits, maximum "+p.cap+" credits.":"Talking picture · estimated "+p.estimate+" kie.ai credits. Actual cost may vary."));
   h.append(n("p","tiny","Voice recording and filming are separate paid steps. You will review and approve each one."),button(cash?(simpleTalk?"Approve picture · up to ":"Make picture · reserve up to ")+p.cap+" credits":(simpleTalk?"Approve picture · about ":"Make picture · about ")+p.estimate+" kie.ai credits",async()=>{
     const mode=pay();if(mode.payment!==p.payment)throw Error("Payment changed. Cancel this quote and review a new price.");
     update(await call("start",{accept:true,quote_id:p.id,...mode}));
   }));
   if(o.chatPicture&&p.activity===o.activity.id&&!p.reframe_direction)h.append(button("Change: Standard, HD or ChatGPT",redo));
  }
  if(["starting","uncertain","working"].includes(p.state)){
   h.append(n("p","tiny",p.state==="working"?"Making or saving your talking picture. We check progress while this page is open.":"The picture request may already have started. Do not start it again."),button("Check picture progress",async()=>update(await call("check",pay()))));
  }
  if(p.state==="portrait_ready"){
   const canRecord=!!o.getVoiceKey(p.voice);
   if(o.chatPicture&&p.activity===o.activity.id&&!cropMode)h.append(button("Not right? Make another: Standard, HD or ChatGPT",redo));
   h.append(n("p",null,"Check the character, room and facial sharpness before recording. Do not approve a distant or blurry face."));
   if(canRecord)h.append(n("p","tiny",simpleTalk?"Recording only · your "+(p.voice.provider==="eleven"?"ElevenLabs":"Google")+" account may charge. Your picture is saved. You will approve the separate video cost after listening.":"The next button approves this exact picture, saved voice and script and requests the recording. Your Google or ElevenLabs account may charge; no Molew Studio filming credits are used yet."));
   if(!cropMode)h.append(button(canRecord?(simpleTalk?"Use picture · record voice":"Use picture · make voice recording"):"Use this picture and voice",async()=>{
     update(await call("link",{accept:true}));
     if(canRecord&&project?.voice_snapshot_ready&&project.voice_state==="draft")recordConsentRunId=project.voice_id;
   }));
   if(cropMode&&cropMode.id===p.id){
    const wrap=n("div","rd-step");wrap.append(n("h3",null,"Adjust the framing"),n("p","tiny","Preview the actual crop of this picture. It is free, keeps the same face and room, and leaves your original in the album."));
    const preview=n("div");preview.style.cssText="position:relative;overflow:hidden;aspect-ratio:9/16;width:230px;max-width:100%;border-radius:10px;background:#eee";
    const im=n("img");im.alt="Preview of the free closer framing";im.style.cssText="position:absolute;max-width:none;max-height:none;object-fit:fill";preview.append(im);wrap.append(preview);
    const quality=n("p","tiny");quality.setAttribute("role","status");wrap.append(quality);
    let valid=false;
    const save=button("Save this framing · free",async()=>{
      if(!valid)throw Error("Choose a valid framing first.");
      const chosen={zoom:cropMode.zoom,x:cropMode.x,y:cropMode.y,accept:true};
      update(await call("crop",chosen));cropMode=null;
    });save.disabled=true;
    const redraw=()=>{
      try{
       if(!im.naturalWidth||!im.naturalHeight)return;
       const r=cropRect(im.naturalWidth,im.naturalHeight,cropMode.zoom,cropMode.x,cropMode.y);
       im.style.width=(im.naturalWidth/r.w*100)+"%";im.style.height=(im.naturalHeight/r.h*100)+"%";im.style.left=(-r.x/r.w*100)+"%";im.style.top=(-r.y/r.h*100)+"%";
       valid=true;quality.textContent="This is a small crop, not extra resolution. Check that the eyes and mouth are sharp. If the character is far away, use a new picture instead of enlarging it.";save.disabled=busy;
      }catch(e){valid=false;quality.textContent=e.message;save.disabled=true;}
    };
    for(const [key,label,min,max] of [["zoom","Camera distance",110,150],["x","Move left / right",0,100],["y","Move up / down",0,100]]){
      const row=n("label","tiny",label+" ");row.style.cssText="display:flex;align-items:center;gap:8px;margin:6px 0";const input=n("input");input.type="range";input.min=min;input.max=max;input.step=key==="zoom"?5:1;input.value=cropMode[key];input.disabled=busy;input.setAttribute("aria-label",label);input.oninput=()=>{cropMode[key]=Number(input.value);redraw();};row.append(input);wrap.append(row);
    }
    im.onload=redraw;im.onerror=()=>{quality.textContent="Couldn't load the picture. Refresh the project to retry.";save.disabled=true;};im.src=p.picture_url;wrap.append(save,button("Keep original",async()=>{cropMode=null;}));h.append(wrap);if(im.complete)redraw();
   }else{
    h.append(n("p","tiny","Need a small framing adjustment? A closer crop is free, but cannot fix a distant or blurry face. For a different composition, review a new picture price."));
    if(p.picture_url)h.append(button("Bring camera closer · free",async()=>{cropMode={id:p.id,zoom:125,x:50,y:50};}));
    if(p.scope_slot!=="away")h.append(button("Show more of the room",async()=>update(await call("reframe_quote",{direction:"wider",accept:true}))));
   }
  }
  if(["linked","complete"].includes(p.state)&&p.voice_id){
   if(!p.voice_snapshot_ready){
    h.append(n("p","tiny","Your paid picture is safe. Recover the saved picture and recording without a new charge."),button("Recover saved files",async()=>update(await call("view"))));
    if(p.voice_state==="draft")h.append(button("Stop this attempt · keep picture",async()=>{
      if(!root.confirm("Stop this draft? Your paid picture remains saved. You can prepare a fresh recording without buying the picture again."))return;
      const q=await o.client.functions.invoke("studio-voice",{body:{action:"cancel",character_id:o.character.id,run_id:p.voice_id,accept:true}});
      if(q.error||q.data?.error||q.data?.run?.state!=="cancelled")throw Error("Check project progress before trying again.");
      update(await call("view"));
    }));return;
   }
   voiceHost=n("div","rd-step");voiceHost.dataset.voiceId=p.voice_id;h.append(voiceHost);
   if(!root.DCVoiceUI?.supportsRetry){h.append(n("p","tiny","Refresh to load the updated voice tools."));return;}
   const consent=recordConsentRunId===p.voice_id?recordConsentRunId:null;recordConsentRunId=null;
   root.DCVoiceUI.mount({host:voiceHost,simpleTalk,recordConsentRunId:consent,owner:o.owner,character:o.character,client:o.client,still:()=>active()&&project?.voice_id===p.voice_id,
    lockedRunId:p.voice_id,getPortrait:()=>p.id,getScript:()=>p.script,chooseVoice:()=>o.chooseVoice(()=>{}),getVoiceKey:o.getVoiceKey,setVoiceKey:o.setVoiceKey,getPayment:o.getPayment,
    onRetry:async data=>{const q=await call("retry_voice",data);voiceHost=null;update(q);draw();},
    onTerminal:async()=>{const q=await call("finish",{accept:true});voiceHost=null;update(q);if(project?.state==="complete"){project=null;update(await call("status",{only_active:true}));await rooms();}draw();}});
   return;
  }
  if(["failed","cancelled","complete"].includes(p.state)){
   if(p.state==="failed")h.append(n("p","tiny","The picture failed. Any Molew Studio hold was returned; your own provider may already have charged."));
   h.append(button("Start a new activity",async()=>{project=null;update(await call("status",{only_active:true}));await rooms();}));return;
  }
  h.append(button("Refresh project",async()=>update(await call("view"))));
  if(p.can_cancel)h.append(button("Cancel this project",async()=>{if(root.confirm("Cancel this project? Any finished picture remains in your album. Your external account may already have been charged."))update(await call("cancel",{accept:true}));}));
 }
 draw();if(!project)void act(rooms);
}
root.DCInfluencer={supports:id=>own(speaking,id),status,mount,checkAudition,cropRect};
})(globalThis);
