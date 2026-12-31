// Microdrama, story first (Dec 30 2026). Test site only; the regular Story Room stays separate.
// Five steps: your idea, pick an idea, read your story, make your clips, finish. Camera words stay under "Directing notes".
const MD = {draft:null,quote:null,busy:false,timer:null};
const mdEnabled=()=>!IS_LIVE;
const mdStory=x=>mdEnabled()&&!!x?.choices?.microdrama;
const mdMeta=x=>x?.choices?.microdrama;
const mdDraftKey=()=> "molew_story_draft_"+String(me?.id||"");
const mdNew=(idea="")=>({id:crypto.randomUUID(),idea,count:1,seconds:45,ending:"surprise",feel:"drama",audio:"talk",place:"",culture:"",accent:"",left:"",said:"",more:"",paste:"",castIds:[],prev:null,prevTitle:""});
function mdKeep(){try{localStorage.setItem(mdDraftKey(),JSON.stringify(MD.draft));}catch(e){}}
function mdRead(){try{return JSON.parse(localStorage.getItem(mdDraftKey())||"null");}catch(e){return null;}}
function mdDrop(){try{localStorage.removeItem(mdDraftKey())}catch(e){}MD.draft=null;}
const MD_ENDINGS=[["surprise","✨ Let Molew choose","A strong ending that fits your story."],["cliffhanger","⏸ Cliffhanger","What will happen to them? Part 2 comes next."],["choice","💬 Viewers decide","Should they be forgiven? People argue in the comments."],["justice","⚖️ Justice is served","The one who did wrong pays for it."],["twist","🔄 Last-second twist","The last moment changes everything."],["bittersweet","💔 Bittersweet","She wins something and loses something."]];
const MD_FEELS=[["drama","Family drama"],["romance","Romance"],["suspense","Suspense"],["funny","Funny"],["faith","Faith and hope"]];
const MD_AUDIO=[["talk","They talk","Your characters say their lines on camera."],["narrator","She tells the story","Your lead tells it as a voice-over, in her saved voice."],["silent","No talking","Short captions tell the story. Easy to add a trending sound."]];
const mdEndName=k=>(MD_ENDINGS.find(e=>e[0]===k)||{standalone:["","Complete story"],episode:["","Cliffhanger"]}[k]||["","Complete story"])[1];
// Exactly what the server needs, and nothing else.
const mdBody=d=>({castIds:d.castIds,idea:d.idea,seconds:d.seconds,ending:d.ending,feel:d.feel,audio:d.audio,place:d.place,culture:d.culture,accent:d.accent,prev:d.prev||null,
  feedback:[d.left?"Most people left "+d.left+".":"",d.said?"In the comments they said: "+d.said+".":"",d.more?"She wants more of: "+d.more+".":""].filter(Boolean).join(" ")});
function mdStart(idea){if(MD.busy)return;MD.draft=typeof idea==="string"?mdNew(idea):(mdRead()||mdNew());mdKeep();sr.cur=null;srGo("md-form");}
function mdAgain(x,idea){const m=mdMeta(x),s=m.settings||{};MD.draft={...mdNew(idea??s.idea??""),seconds:s.seconds||45,ending:MD_ENDINGS.some(e=>e[0]===s.ending)?s.ending:s.ending==="episode"?"cliffhanger":"surprise",feel:s.feel||"drama",audio:s.audio||"talk",place:s.place||"",culture:s.culture||"",accent:s.accent||"",castIds:[...m.castIds],prev:m.prev||null,prevTitle:m.memory?.title||""};mdKeep();sr.cur=null;srGo("md-form");}
function mdNext(x){const m=mdMeta(x),s=m.settings||{};MD.draft={...mdNew(""),seconds:s.seconds||45,ending:"cliffhanger",feel:s.feel||"drama",audio:s.audio||"talk",place:s.place||"",culture:s.culture||"",accent:s.accent||"",castIds:[...m.castIds],prev:x.id,prevTitle:x.title};mdKeep();sr.cur=null;srGo("md-form");}
async function mdCall(body){
  const {data}=await sb.auth.getSession(),tok=data?.session?.access_token;
  if(!tok)return {error:"Please sign in again."};
  try{const res=await fetch(SB_URL+"/functions/v1/microdrama-story",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+tok,apikey:SB_KEY},body:JSON.stringify(body)});return await res.json();}
  catch(e){return {error:"The connection dropped. We're checking your story.",lost:true};}
}
const MD_STEPS=["Your idea","Pick an idea","Read your story","Make your clips","Finish"];
function mdHeader(title,help,stage){
  const band=el("div","sr-band");band.append(el("div","k","Microdrama"),el("h1",null,title),el("div","sub",help));
  const steps=el("div","sr-steps");MD_STEPS.forEach((t,i)=>{const item=el("span",i===stage?"on":"",(i+1)+". "+t);if(i===stage)item.setAttribute("aria-current","step");steps.append(item)});band.append(steps);return band;
}
function mdNav(box){const row=el("div","sr-row");row.style.margin="12px 0";row.append(srBtn("← All my stories","line sm",()=>{sr.cur=null;srGo("list")}));box.append(row);}
function mdCard(box,title,help){const c=el("div","sr-card md-card");c.style.marginTop="12px";c.append(el("div","sr-q",title));if(help)c.append(el("p","sr-hint",help));box.append(c);return c;}
function mdText(c,label,placeholder,key,max=180,rows=0){
  const l=el("label","sr-q",label),t=el(rows?"textarea":"input");t.style.cssText="display:block;width:100%;margin:8px 0 12px;font-size:16px";t.placeholder=placeholder;t.value=MD.draft[key]||"";t.maxLength=max;if(rows)t.rows=rows;
  l.append(t);t.oninput=()=>{MD.draft[key]=t.value;mdKeep()};c.append(l);return t;
}
function mdChoice(c,key,choices){const r=el("div","sr-opts");let why="";for(const [v,t,h] of choices){const on=MD.draft[key]===v,b=srBtn(t,on?"sm":"line sm",()=>{MD.draft[key]=on&&key==="left"?"":v;mdKeep();srDraw()});b.setAttribute("aria-pressed",String(on));if(on&&h)why=h;r.append(b);}c.append(r);if(why)c.append(el("p","sr-hint",why));}
const MD_STARTERS=["A woman finds her sister wearing her wedding dress the night before the wedding.","A mother-in-law sets the table and leaves out one plate.","A husband changes the locks while his wife is at work.","An old friend returns a ring she was never supposed to have.","The quiet one in the family finally says what she saw."];
const mdVoiceless=ids=>(sr.chars||[]).filter(c=>ids.includes(c.id)&&!(c.voice&&c.voice.voice));
function mdForm(box){
  if(!MD.draft)MD.draft=mdRead()||mdNew();const d=MD.draft;
  box.append(mdHeader(d.prev?"The next part":"Make a microdrama",d.prev?"“"+d.prevTitle+"” goes on from here. We remember everything that happened.":"A short story people watch to the end, starring your own characters.",0));mdNav(box);
  const ready=(sr.chars||[]).filter(c=>c.status==="kept"&&!isKidToon(c.lock));
  d.castIds=d.castIds.filter(id=>ready.some(c=>c.id===id));mdKeep();
  const idea=mdCard(box,d.prev?"What happens next?":"What's your story about?",d.prev?"Tell us, or leave it blank and we'll carry the story on.":"One line is enough. Or tell the whole thing: who's there, what they say, how it ends. No idea? Leave it blank.");
  const ta=mdText(idea,"",d.prev?"She opens the door and…":"My husband sold our house and my daughter knew…","idea",4000,5);ta.setAttribute("aria-label","My story idea");srMic(idea,ta,()=>{MD.draft.idea=ta.value;mdKeep();});
  if(!d.prev){const more=el("details");more.style.marginTop="8px";more.append(el("summary",null,"Give me an idea to start with"));MD_STARTERS.forEach(v=>{const b=srBtn(v,"line sm",()=>{MD.draft.idea=v;mdKeep();srDraw()});b.style.cssText="display:block;margin-top:8px;text-align:left";more.append(b)});idea.append(more);}
  const cast=mdCard(box,"Who's in it?","Pick 2 to 4 of your characters. The first one you pick is the lead ⭐.");
  const names=el("div","sr-opts");for(const c of ready){const i=d.castIds.indexOf(c.id),on=i>=0,b=srBtn((i===0?"⭐ ":on?"✓ ":"")+c.name,on?"sm":"line sm",()=>{if(on)d.castIds=d.castIds.filter(id=>id!==c.id);else if(d.castIds.length<4)d.castIds.push(c.id);else toast("4 is the most for one story.");mdKeep();srDraw()});b.setAttribute("aria-pressed",String(on));names.append(b);}cast.append(names);
  cast.append(el("p","sr-hint",d.castIds.length<2?d.castIds.length+" picked. Pick "+(d.castIds.length?"1 more":"at least 2")+".":d.castIds.length+" picked ✓"));
  if(ready.length<2){const a=el("a","sr-btn line sm","Go to My cast");a.href="#cast";cast.append(el("p","sr-hint","Save at least two adult characters first. Your idea stays here."),a);}
  const quiet=d.audio==="silent"?[]:mdVoiceless(d.audio==="narrator"?d.castIds.slice(0,1):d.castIds);
  if(quiet.length){const w=el("div");w.append(el("p","sr-hint","🎙 "+quiet.map(c=>c.name).join(" and ")+(quiet.length>1?" don't":" doesn't")+" have a saved voice yet. Pick one so the voice stays closer from clip to clip."));quiet.forEach(c=>w.append(srBtn("Pick "+c.name+"'s voice","line sm",()=>vcOpen(c,async()=>{await srLoad();srDraw();}))));cast.append(w);}
  const feel=mdCard(box,"What kind of story?");mdChoice(feel,"feel",MD_FEELS);
  const end=mdCard(box,"How should it end?");mdChoice(end,"ending",MD_ENDINGS);
  const len=mdCard(box,"How long?");mdChoice(len,"seconds",[[35,"35 seconds"],[45,"45 seconds","45 seconds is a good place to start."],[60,"60 seconds"],[90,"90 seconds","More twists. Filming costs about twice as much as 45 seconds."]]);
  const opt=el("details","sr-card");opt.style.marginTop="12px";opt.append(el("summary","sr-q","More choices (optional)"));
  opt.append(el("div","sr-q","Sound"));mdChoice(opt,"audio",MD_AUDIO);
  mdText(opt,"Where does it happen?","A kitchen, a salon, a church hall","place");mdText(opt,"Whose world is it?","A Ghanaian family, a Southern family, an office in London","culture");mdText(opt,"Accent, if they have no saved voice","American, British, Ghanaian","accent",100);
  opt.append(el("div","sr-q","What happened with your last video?"),el("p","sr-hint","Skip this if you haven't posted yet."));mdChoice(opt,"left",[["in the first few seconds","People left right away"],["in the middle","They left in the middle"],["near the end","Most watched to the end"]]);
  mdText(opt,"What did they say in the comments?","They wanted her to leave him","said",200);mdText(opt,"What do you want more of?","More twists, more of the mother-in-law","more",200);if(d.audio!=="talk"||d.place||d.culture||d.accent||d.left||d.said||d.more)opt.open=true;box.append(opt);
  const can=d.castIds.length>=2;
  if(!d.prev){
    const count=mdCard(box,"One short or a series?"); mdChoice(count,"count",[[1,"One short"],[3,"3 episodes"],[5,"5 episodes"],[8,"8 episodes"]]);
    const chat=mdCard(box,"Create in Chat","Develop your story with the new Showrunner. Approve it in Chat and send it back here. No Molu writing credits.");
    const st=mdSay(),b=srBtn("Create in Chat",null,()=>mdCreateChat(b,st));b.disabled=!can;chat.append(b,st);
  }
  const legacy=el("details","sr-card");legacy.append(el("summary","sr-q",d.prev?"Write the next part in ChatGPT":"Other writing options (test comparison)"));mdBring(legacy,can);box.append(legacy);
  const go=mdCard(box,"Previous Studio writer (test comparison)","This is the earlier writer, kept for comparison. Writing uses credits only after you approve the cost.");
  const msg=el("p","sr-hint");msg.setAttribute("role","status");msg.setAttribute("aria-live","polite");msg.style.cssText="font-size:16px;font-weight:600;min-height:1.5em";
  const b=srBtn("Show me five ideas",null,()=>mdWriteFirst(b,msg));b.disabled=!can;go.append(b,msg);if(!can)go.append(el("p","sr-hint","Pick at least two characters above first."));
}
const mdChatLink=id=>"https://chatgpt.com/?q="+encodeURIComponent("Use the Dream Cast / Molu TEST connection. Call showrunner_brief for my Molu TEST draft "+id+". Develop my story with the new Showrunner. Do not call ordinary save_series or any production tool. Show me the full story and exact episode scripts before asking for my approval to send them back to Molu TEST. Do not use generation credits.");
async function mdCreateChat(b,st){
  if(MD.busy)return; MD.busy=true;b.disabled=true;const d=structuredClone(MD.draft);
  // Opening in the click handler avoids most pop-up blockers; never pass the member key in the URL.
  const tab=window.open("about:blank","_blank");if(tab)tab.opener=null;
  try{
    const r=await mdCall({action:"showrunner_start",id:d.id,count:d.count||1,...mdBody(d)});
    if(!r.project){if(tab)tab.close();st.textContent=r.error||"Couldn't save your idea. Try again.";return;}
    if(tab)tab.location.href=mdChatLink(d.id);
    mdDrop();await srLoad();await mdOpen(r.project);
  }catch(e){if(tab)tab.close();st.textContent="Your idea is safe. Try again.";}
  finally{MD.busy=false;if(b.isConnected)b.disabled=false;}
}
function mdChatPending(box,x){
  box.append(mdHeader("Your Showrunner story","Your idea is saved. Finish your story in Chat, approve it and send it back to Molu TEST.",1));mdNav(box);
  const c=mdCard(box,"Create in Chat","Use the Molu TEST connection, not your live Studio.");
  const a=el("a","sr-btn","Open my Chat");a.href=mdChatLink(x.id);a.target="_blank";a.rel="noopener noreferrer";
  const st=mdSay(),b=srBtn("Check for my approved story","line sm",async()=>{if(MD.busy)return;MD.busy=true;b.disabled=true;try{const r=await mdCall({action:"status",id:x.id});if(r.project&&mdMeta(r.project)?.storyLocked){await srLoad();await mdOpen(r.project);}else st.textContent=r.error||"Not sent yet. Approve and send your story in Chat, then check again.";}finally{MD.busy=false;b.disabled=false;}});
  c.append(a,b,st);
}
function mdLockedRead(box,x,m){
  const pack=m.showrunner.package,s=m.story,st=mdSay();box.append(mdHeader(pack.title,"Approved in Chat · Part "+m.showrunner.current+" of "+m.showrunner.count,2));mdNav(box);
  const c=mdCard(box,"Your complete approved story");c.append(Object.assign(el("p",null,pack.prose),{style:"white-space:pre-wrap"}));
  const ep=mdCard(box,"Part "+m.showrunner.current+" · "+s.title);ep.append(Object.assign(el("p",null,s.told),{style:"white-space:pre-wrap"}));
  const love=mdCard(box,"Ready to plan your clips?","Your script and cast are locked. Planning does not start filming.");
  const yes=srBtn("Plan my clips",null,()=>mdStep(x,{action:"shots"},yes,"Planning your clips…",st));love.append(yes,st);
  const free=el("details");free.append(el("summary",null,"Plan the clips free in ChatGPT instead"));mdChat(free,"chat_shots","molew-shots.json",()=>({id:x.id}),"import_shots",true);love.append(free);
  love.append(el("p","sr-hint","To change an approved story, start a new draft. This version stays safe."));
}
async function mdApprovedNext(x,b,st){
  if(MD.busy)return;MD.busy=true;b.disabled=true;
  try{const r=await mdCall({action:"showrunner_next",id:x.id});if(r.project){await srLoad();await mdOpen(r.project);}else st.textContent=r.error||"Couldn't open the next approved episode.";}finally{MD.busy=false;if(b.isConnected)b.disabled=false;}
}
async function mdWriteFirst(b,msg){
  if(MD.busy)return;MD.busy=true;b.disabled=true;const say=t=>{msg.textContent=t;},d=structuredClone(MD.draft);
  try{
    const old=await mdCall({action:"status",id:d.id});if(old.error){say(old.error);return;}if(old.project){mdDrop();await mdOpen(old.project);return;}
    if(!walPays()){say("Choose Studio credits in My keys to write here, or use ChatGPT above.");return;}
    const q=await mdCall({action:"quote",...mdBody(d)});if(!q.ok||!q.available){say(q.error||"Writing isn't open on this test site yet.");return;}wal.balance=q.balance;
    if(q.balance<q.maximum){say("You need "+q.maximum+" credits to start. Nothing was spent.");return;}
    const yes=await payHold({ask:true,title:"Before we write",who:"Your microdrama",what:"Five ideas, your story and its clip plan",price:"up to "+q.maximum+" credits",yes:"Yes, write it",note:"You only pay for what the writing really uses. Pictures and clips are separate, and we ask you first."});if(!yes)return;
    if(sr.view!=="md-form"||MD.draft?.id!==d.id||JSON.stringify(MD.draft)!==JSON.stringify(d)||!walPays()){toast("Your choices changed. Tap again to check the cost. Nothing started.");return;}
    say("Thinking of five ideas… about a minute.");b.textContent="Thinking…";
    let r=await mdCall({action:"directions",id:d.id,...mdBody(d),approved:true,maximum:q.maximum,pay:"credits"});if(r.lost)r=await mdWait(d.id);
    if(r.project){mdDrop();await srLoad();await mdOpen(r.project);if(r.error)toast(r.error);}else say(r.error||"That didn't finish. Tap again. Nothing was lost.");
  }catch(e){say("Something went wrong. Tap again. Your idea is saved.");}finally{MD.busy=false;if(b.isConnected){b.disabled=false;b.textContent="Show me five ideas";}}
}
// The page lost touch while the writer was working: ask how it went. Never starts anything.
async function mdWait(id){for(let i=0;i<45;i++){await mkSleep(5000);const s=await mdCall({action:"status",id});if(s.ok&&!s.project)return {error:"Nothing started. Tap again."};if(s.project&&mdMeta(s.project).state!=="writing")return s;}return {error:"It's taking longer than usual. Open your story again in a few minutes."};}
// One writing step on a saved story. If the amount she approved is used up, she is asked again before anything runs.
async function mdStep(x,body,b,wait,msg){
  if(MD.busy)return;if(!walPays()){msg.textContent="Choose Studio credits in My keys to write here, or use ChatGPT.";return;}MD.busy=true;const label=b.textContent;b.disabled=true;b.textContent=wait;msg.textContent="This takes a minute or two. You can leave and come back.";
  try{let send={id:x.id,pay:"credits",...body},r=await mdCall(send);
    if(r.need_more){if(r.balance<r.more){msg.textContent="You need "+r.more+" credits for this. Nothing was spent.";return;}const yes=await payHold({ask:true,title:"A little more writing",who:x.title,what:"This change to your story",price:"up to "+r.more+" credits",yes:"Yes, go ahead",note:"You've used the amount you approved for this story. You only pay for what the writing really uses."});if(!yes){msg.textContent="";return;}send={...send,approved:true,more:r.more};r=await mdCall(send);}
    if(r.lost||r.busy)r=await mdWait(x.id);
    // Ran out of time before the second pair of eyes finished: it gets its own turn, inside the amount she already approved.
    const w=mdMeta(r.project);if(["story","change"].includes(body.action)&&w?.state==="story"&&w.reviewed===false&&!w.checked){b.textContent="Checking it makes sense…";let k=await mdCall({action:"check",id:x.id,pay:"credits"});if(k.lost||k.busy)k=await mdWait(x.id);if(k.project)r=k;}
    if(r.project){await srLoad();if(sr.cur?.id===x.id)await mdOpen(r.project);}if(r.error){msg.textContent=r.error;toast(r.error);}else if(r.note)toast(r.note);
  }catch(e){msg.textContent="Something went wrong. Your story is safe. Try again.";}finally{MD.busy=false;if(b.isConnected){b.disabled=false;b.textContent=label;}}
}
// ChatGPT writes with her, in a normal talk. The finished story comes back as plain words. We match the names, then sort it into moments.
function mdBring(box,can){
  const st=mdSay(),row=el("div","sr-row"),line=()=>{if(!can)box.append(el("p","sr-hint","Pick at least two characters above first."));};
  const copy=srBtn("1. Copy the starter","line sm",async()=>{if(MD.busy)return;MD.busy=true;try{const r=await mdCall({action:"chat_story",id:MD.draft.id,...mdBody(MD.draft)});if(!r.ok){st.textContent=r.error||"Couldn't get it ready. Tap again.";return;}
    try{await navigator.clipboard.writeText(r.prompt);st.textContent="Copied ✓ Now open ChatGPT, paste it, and talk until you love the story.";}catch(e){const f=el("textarea");f.value=r.prompt;f.readOnly=true;f.rows=4;f.style.cssText="width:100%;font-size:16px";row.after(f);f.focus();f.select();st.textContent="Copy the words in the box, then paste them in ChatGPT.";}}finally{MD.busy=false;}});
  const open=el("a","sr-btn line sm","2. Open ChatGPT");open.href="https://chatgpt.com/";open.target="_blank";open.rel="noopener noreferrer";row.append(copy,open);row.style.marginBottom="16px";box.append(row);
  const ta=mdText(box,"3. Paste your finished story here","Nova opens the door.\nNova: Who told you that?","paste",20000,7),who=el("div"),people={};
  const b=srBtn("4. Bring my story in",null,async()=>{if(MD.busy)return;if(!ta.value.trim()){st.textContent="Paste your story in the box first.";ta.focus();return;}MD.busy=true;b.disabled=true;st.textContent="Reading your story…";
    try{const r=await mdCall({action:"import_story",id:MD.draft.id,...mdBody(MD.draft),text:ta.value,people});
      if(r.missing){who.replaceChildren(el("p","sr-q","Who plays them?"),el("p","sr-hint","Your story has names we don't know. Pick one of your characters for each."));
        const mine=MD.draft.castIds.map(id=>(sr.chars||[]).find(c=>c.id===id)?.name).filter(Boolean);
        for(const n of r.missing){const l=el("label","sr-q",n+" is played by"),s=el("select");s.style.cssText="display:block;width:100%;margin:8px 0 12px;font-size:16px;padding:10px";s.append(new Option("Choose…",""));mine.forEach(v=>s.append(new Option(v,v)));s.onchange=()=>{if(s.value)people[n]=s.value;else delete people[n];};l.append(s);who.append(l);}
        st.textContent="Choose who plays each one, then tap Bring my story in again.";return;}
      if(!r.project){st.textContent=r.error||"We couldn't read that story. Your words are still here.";return;}
      mdDrop();await srLoad();await mdOpen(r.project);toast("Your story is in ✓ No Molew credits used.");
    }catch(e){st.textContent="Something went wrong. Your story is still in the box. Tap again.";}finally{MD.busy=false;if(b.isConnected)b.disabled=!can;}});
  copy.disabled=b.disabled=!can;box.append(who,b,st);line();
}
// Free way for the clip plan: copy the request, let ChatGPT make a small file, bring the file back.
function mdChat(box,ask,name,body,bring,can){
  box.append(el("p","sr-hint","No Molew credits. 1. Copy the request. 2. Paste it in ChatGPT. 3. Download the file it makes ("+name+"). 4. Bring the file back here."));const st=el("p","sr-hint");st.setAttribute("role","status");
  const file=el("input");file.type="file";file.accept=".json,application/json";file.hidden=true;
  const copy=srBtn("1. Copy the request","line sm",async()=>{if(MD.busy)return;MD.busy=true;try{const r=await mdCall({action:ask,...body()});if(!r.ok){st.textContent=r.error||"Couldn't prepare the request.";return;}try{await navigator.clipboard.writeText(r.prompt);st.textContent="Copied ✓ Now open ChatGPT and paste it.";}catch(e){const f=el("textarea");f.value=r.prompt;f.readOnly=true;f.rows=4;f.style.width="100%";box.append(f);f.focus();f.select();st.textContent="Copy the words in the box, then paste them in ChatGPT.";}}finally{MD.busy=false;}});
  const open=el("a","sr-btn line sm","2. Open ChatGPT");open.href="https://chatgpt.com/";open.target="_blank";open.rel="noopener noreferrer";
  const add=srBtn("3. Bring back my file","line sm",()=>file.click());copy.disabled=add.disabled=!can;
  file.onchange=async()=>{const f=file.files?.[0];if(!f||MD.busy)return;if(f.size>150000){st.textContent="Choose the small file ChatGPT made ("+name+").";return;}MD.busy=true;try{let j;try{j=JSON.parse(await f.text());}catch(e){st.textContent="That isn't the file ChatGPT made. Look for "+name+".";return;}
    st.textContent="Checking it…";const r=await mdCall({action:bring,...body(),file:j});if(!r.project){st.textContent=r.error||"Couldn't read that file.";return;}if(bring==="import_story")mdDrop();await srLoad();await mdOpen(r.project);toast("Saved ✓ No Molew credits used.");}finally{MD.busy=false;file.value="";}};
  const row=el("div","sr-row");row.append(copy,open,add,file);box.append(row,st);
}
async function mdOpen(x){clearTimeout(MD.timer);sr.cur=x;sr.ep=1;sr.scenes=[];MD.quote=null;if(mdMeta(x)?.approved)await srLoadScenes();srGo("md-project");}
const mdWhere=x=>{const m=mdMeta(x);return (m.settings?.part>1?"Part "+m.settings.part+" · ":"")+(m.settings?.seconds||45)+" seconds · "+({writing:"Being written…",directions:"Pick an idea",story:"Ready to read",chat_pending:"Waiting for Chat",ready:m.approved?"Ready to film":"Ready to read",failed:"Not finished"}[m.state]||"Saved");};
function mdSay(){const p=el("p","sr-hint");p.setAttribute("role","status");p.setAttribute("aria-live","polite");p.style.cssText="font-size:16px;font-weight:600;min-height:1.5em";return p;}
function mdProject(box){
  const x=sr.cur,m=mdMeta(x);if(!x||!m){srGo("list");return}clearTimeout(MD.timer);
  if(m.state==="writing"){box.append(mdHeader(x.title==="Microdrama draft"?"Your microdrama":x.title,"Being written now.",{directions:1,story:2,change:2,check:2,shots:3}[m.step]??1));mdNav(box);mdCard(box,"✍️ Writing…","This takes a minute or two. This page updates by itself. You can leave and come back.");
    MD.timer=setTimeout(async()=>{if(sr.cur?.id!==x.id||sr.view!=="md-project")return;const r=await mdCall({action:"status",id:x.id});if(sr.cur?.id===x.id&&sr.view==="md-project"){if(r.project)await mdOpen(r.project);else srDraw();}},6000);return;}
  if(m.state==="chat_pending")return mdChatPending(box,x);if(m.state==="story"&&m.storyLocked)return mdLockedRead(box,x,m);
  if(m.state==="directions")return mdDirections(box,x,m);if(m.state==="story")return mdReadIt(box,x,m);if(m.state==="ready"&&m.plan)return mdClips(box,x,m);
  box.append(mdHeader("Your microdrama","Your idea is saved.",0));mdNav(box);const c=mdCard(box,"That one didn't finish",m.message||"The writer didn't finish. Your credits went back."),msg=mdSay();
  if(m.v===2){const b=srBtn("Try again",null,()=>mdStep(x,{action:"directions"},b,"Thinking…",msg));c.append(b);}c.append(srBtn("Change my choices","line sm",()=>mdAgain(x)),msg);
}
function mdDirections(box,x,m){
  box.append(mdHeader("Pick an idea","Five ways to tell it. Which one makes you mad?",1));mdNav(box);if(m.message)mdCard(box,"Heads up",m.message);const msg=mdSay();
  m.directions.forEach((d,i)=>{const c=mdCard(box,(d.best?"⭐ ":"")+d.title,d.best?"Our pick":"");(d.cruelty?[["The first line",d.hook],["What's really going on",d.truth],["Who is wronged",d.wronged],["Who does it",d.by],["What we see",d.cruelty],["What changes",d.shift],["How it ends",d.last]]:[["We open on",d.opens],["What happens",d.pitch],["The surprise",d.turn]]).forEach(([k,v])=>{if(!v)return;const q=el("p");q.append(el("b",null,k+": "),v);c.append(q);});const b=srBtn("Write this one",i?"line sm":null,()=>{msg.scrollIntoView?.({block:"center"});mdStep(x,{action:"story",pick:i},b,"Writing your story…",msg)});c.append(b);});
  const c=mdCard(box,"None of these?"),b=srBtn("Show me five more","line sm",()=>mdStep(x,{action:"directions"},b,"Thinking…",msg));c.append(b,srBtn("Change my idea","line sm",()=>mdAgain(x)));box.append(msg);
}
const MD_CHANGES=[["shock","🔥 More shocking"],["soft","💛 Softer"]];
function mdReadIt(box,x,m){
  const s=m.story,p=m.settings,msg=mdSay();box.append(mdHeader(s.title,p.seconds+" seconds · "+mdEndName(p.ending)+(p.part>1?" · Part "+p.part:""),2));mdNav(box);if(m.message)mdCard(box,"Heads up",m.message);
  if(m.wrong?.length){const h=mdCard(box,"👀 One thing to look at first","We checked your story and this part may not add up. Change the line yourself for free, or tap Fix it.");m.wrong.forEach(t=>h.append(el("p",null,t)));const fm=mdSay(),fb=srBtn("Fix it for me",null,()=>mdStep(x,{action:"change",kind:"words",said:("Fix only this and keep everything else: "+m.wrong.join(" ")).slice(0,500)},fb,"Fixing…",fm));h.append(fb,fm);}
  const c=mdCard(box,"Your story");for(const x of String(s.told).split(/\n+/))if(x.trim())c.append(el("p",/“[^”]*”$/.test(x)?"sr-pink":null,x));
  const l=el("details");l.append(el("summary",null,"✏️ Change a line yourself (free)"));c.append(l);let at=0;
  s.beats.forEach((b,i)=>{const r=el("div");r.style.cssText="padding:10px 0;border-top:1px solid var(--ln)";r.append(el("div","sr-hint",Math.floor(at/60)+":"+String(at%60).padStart(2,"0")));at+=b.seconds;if(b.see)r.append(el("p",null,b.see));
    const q=el("p","sr-pink",b.line?(p.audio==="talk"?b.speaker+": ":"")+"“"+b.line+"”":"(nobody talks)");r.append(q);
    const e=srBtn("✏️ "+(b.line?"Change this line":"Add a line"),"line sm",()=>{const t=el("input");t.value=b.line;t.maxLength=220;t.style.cssText="display:block;width:100%;margin:8px 0;font-size:16px";t.setAttribute("aria-label","New line");const ok=srBtn("Save","sm",async()=>{if(MD.busy)return;MD.busy=true;ok.disabled=true;try{const g=await mdCall({action:"line",id:x.id,n:i,line:t.value});if(g.project){await srLoad();const y=window.scrollY;await mdOpen(g.project);window.scrollTo(0,y);}else{toast(g.error||"Couldn't save that.");ok.disabled=false;}}finally{MD.busy=false;}});e.replaceWith(t,ok);t.focus();});r.append(e);l.append(r);});
  const love=mdCard(box,"Do you love it?","If you'd keep watching, go ahead. Nothing is filmed yet."),yes=srBtn("❤️ Love it. Plan my clips",null,()=>mdStep(x,{action:"shots"},yes,"Planning your clips…",msg));love.append(yes,msg);
  const free=el("details");free.append(el("summary",null,"Plan the clips free in ChatGPT instead"));mdChat(free,"chat_shots","molew-shots.json",()=>({id:x.id}),"import_shots",true);love.append(free);
  const ch=mdCard(box,"Want to change it?","We rewrite the whole story around your change. You can always go back.");const r=el("div","sr-opts");
  MD_CHANGES.forEach(([k,t])=>{const b=srBtn(t,"line sm",()=>mdStep(x,{action:"change",kind:k},b,"Rewriting…",msg2));r.append(b);});const msg2=mdSay();ch.append(r);
  const en=el("details");en.append(el("summary",null,"Change the ending"));const er=el("div","sr-opts");MD_ENDINGS.filter(e=>e[0]!==p.ending).forEach(([k,t])=>{const b=srBtn(t,"line sm",()=>mdStep(x,{action:"change",kind:"ending",ending:k},b,"Rewriting…",msg2));er.append(b);});en.append(er);ch.append(en);
  const own=el("details");own.append(el("summary",null,"Tell us what to change"));const ta=el("textarea");ta.rows=2;ta.maxLength=500;ta.placeholder="Make the daughter braver. Keep the ending.";ta.style.cssText="display:block;width:100%;margin:8px 0;font-size:16px";ta.setAttribute("aria-label","What to change");const ob=srBtn("Rewrite it","line sm",()=>{if(!ta.value.trim()){toast("Tell us what to change first.");return;}mdStep(x,{action:"change",kind:"words",said:ta.value},ob,"Rewriting…",msg2);});own.append(ta,ob);ch.append(own);
  const back=el("div","sr-row");back.style.marginTop="10px";if(m.last)back.append(srBtn("↩ Go back to the version before","line sm",async()=>{if(MD.busy)return;MD.busy=true;try{const g=await mdCall({action:"undo",id:x.id});if(g.project){await srLoad();await mdOpen(g.project);}else toast(g.error||"Couldn't go back.");}finally{MD.busy=false;}}));if(m.directions)back.append(srBtn("Start over from my idea","line sm",()=>mdAgain(x)));ch.append(back,msg2);
  const notes=el("details","sr-card");notes.style.marginTop="12px";notes.append(el("summary","sr-q","Directing notes"));const pl=s.plan||{};(pl.people||[]).forEach(q=>notes.append(el("p","sr-hint",q.name+": "+[q.role||q.to_lead,q.look].filter(Boolean).join(". "))));if(m.notes?.length)notes.append(el("p","sr-hint","Our story check would still look at: "+m.notes.join(" ")));box.append(notes);
}
async function mdProductionQuote(x,slot){
  if(!walPays()){slot.textContent="Choose Studio credits in My keys before creating media. You can still copy your prompts.";return null;}
  try{const r=await ssCall({action:"micro_quote",series_id:x.id});if(!r.ok){slot.textContent=r.error||"The production quote isn't available yet.";return null;}MD.quote={id:x.id,...r};
    const estimate=r.clips.reduce((a,c)=>a+c.picture+c.film,0);
    slot.textContent="About "+walFmt(estimate)+" credits for all "+r.clips.length+" pictures and "+r.clips.length+" clips. While something is being made we set aside extra, up to "+walFmt(Math.max(...r.clips.map(c=>c.film_max)))+" credits at a time, and what isn't used comes back.";return r;
  }catch(e){slot.textContent="Couldn't get a production quote. Nothing started.";return null;}
}
function mdShowShots(card,c){const d=el("details");d.append(el("summary","sr-q","Directing notes"));for(const s of c.shots){const q=el("div","sr-card");q.append(el("div","sr-hint",s.start+"–"+s.end+" seconds · "+s.camera),el("p",null,s.visual));if(s.speaker)q.append(el("p","sr-pink",s.speaker+': “'+s.line+'”'));q.append(el("p","sr-hint",s.performance+" · "+s.reaction+" · Sound: "+s.sound));d.append(q);}card.append(d);}
function mdClips(box,x,m){
  const p=m.plan,complete=!!epVid(x,1),allClips=m.approved&&!sr.scenesErr&&sr.scenes.length>0&&sr.scenes.length===p.clips.length&&sr.scenes.every(s=>s.clip_path),audio=m.settings?.audio||"talk";
  box.append(mdHeader(x.title||"Microdrama",m.settings?.seconds+" seconds · "+mdEndName(m.settings?.ending)+(m.settings?.part>1?" · Part "+m.settings.part:""),complete||allClips?4:3));mdNav(box);
  if(complete){const slot=el("div");box.append(slot);const lost=()=>{if(slot.isConnected)slot.append(el("p","sr-hint","Your finished video is saved. Refresh the page to play it."));};void epCard(x,1,"").then(c=>{if(c&&slot.isConnected)slot.append(c);else lost();}).catch(lost);}
  const st=el("details","sr-card");st.append(el("summary","sr-q","Read my story again"),Object.assign(el("p",null,p.story),{style:"white-space:pre-line"}));box.append(st);
  const q=mdCard(box,"What it costs to film","Pictures and clips are separate. You approve every one.");const total=el("p","sr-hint","Checking the price…");q.append(total);void mdProductionQuote(x,total);
  if(!m.approved)q.append(srBtn("Make my clip cards",null,async()=>{if(MD.busy)return;MD.busy=true;try{const r=await mdCall({action:"approve",id:x.id});if(r.project){await srLoad();await mdOpen(r.project);}else toast(r.error||"Couldn't save the cards.");}finally{MD.busy=false;}}));
  else if(sr.scenesErr)q.append(srBtn("Try loading my clips again","sm",async()=>{await srLoadScenes();srDraw()}));
  else{const pics=sr.scenes.filter(s=>s.picture_path).length,done=sr.scenes.filter(s=>s.clip_path).length,n=p.clips.length;q.append(el("p","sr-hint",pics+" of "+n+" pictures ready · "+done+" of "+n+" clips ready"));if(!allClips)q.append(el("p","sr-hint","Start with the first picture. Check the faces, then film it. Nothing starts by itself."));}
  p.clips.forEach((c,i)=>{
    const card=mdCard(box,"Clip "+(i+1)+" · "+c.seconds+" seconds",c.cast.join(", "));card.append(el("p",null,c.opening),el("p","sr-hint","Last frame: "+c.final));mdShowShots(card,c);
    if(!m.approved||sr.scenesErr)return;const s=sr.scenes.find(s=>s.n===i+1);if(!s)return;
    const pu=s.picture_path&&sr.urls[s.picture_path]?.url,cu=s.clip_path&&sr.urls[s.clip_path]?.url;
    if(pu){const im=el("img");im.src=pu;im.alt="Opening picture for clip "+(i+1);im.style.cssText="width:180px;max-width:100%;border-radius:12px";card.append(im);}
    if(cu){const v=el("video");v.src=cu;v.controls=true;v.playsInline=true;v.style.cssText="width:220px;max-width:100%;border-radius:12px";card.append(v);const n=ccNote(s);if(n)card.append(n);const seen=s.picture_check?.clip;{const k=srBtn(!seen||seen.path!==s.clip_path||seen.error?"🔍 Check this clip":"🔍 Check it again","line sm",async()=>{if(MD.busy)return;MD.busy=true;k.disabled=true;k.textContent="Checking the clip…";try{await mdCheckClip(x,s);}finally{MD.busy=false;srDraw();}});card.append(k);}card.append(el("p","sr-hint",audio==="talk"?"Listen to the voices before you keep this clip. We can't check sound for you.":"Watch it once before you keep it."));}
    const status=el("p","sr-hint"),r=el("div","sr-row"),jobPic=srJob("picture",s.n),jobFilm=srJob("film",s.n);
    const photo=srBtn(pu?"Review new picture cost":"Review picture cost",pu?"line sm":null,()=>mdMake(x,s,"picture",status));photo.disabled=!!jobPic||!!jobFilm||!!cu;
    const film=srBtn(cu?"Review new video cost":"Review video cost",cu?"line sm":null,()=>mdMake(x,s,"film",status));film.disabled=!pu||!!jobPic||!!jobFilm;
    const cp=srCopyBtn("Copy picture prompt",()=>s.picture_prompt,"line sm"),cv=srCopyBtn("Copy video prompt",()=>s.film_prompt,"line sm");
    r.append(photo);if(pu)r.append(film);
    const external=el("details","sr-card");external.append(el("summary","sr-q","Copy prompts or use another AI tool"),el("p","sr-hint","Copy these prompts, attach your saved character sheets and, for video, the opening picture. Bring your finished work back here."));const imports=el("div","sr-row");imports.append(cp,cv);external.append(imports);
    if(!jobPic&&!jobFilm&&!pu&&!cu){const l=el("label","sr-btn line sm","Add my own picture"),f=el("input");f.type="file";f.accept="image/*";f.hidden=true;l.append(f);f.onchange=async()=>{const file=f.files?.[0];if(!file||MD.busy)return;MD.busy=true;try{const image=await gptShrink(file),result=await gptImport({target:"scene",series_id:x.id,episode:1,scene:s.n,image});if(result?.ok){await srLoadScenes();srDraw();}else status.textContent=result?.error||"Couldn't import the picture.";}catch(e){status.textContent="Couldn't import your picture.";}finally{MD.busy=false;}};imports.append(l);}
    if(!jobPic&&!jobFilm&&!cu&&pu){const l=el("label","sr-btn line sm","Add my own video"),fi=el("input");fi.type="file";fi.accept="video/*";fi.hidden=true;l.append(fi);fi.onchange=async()=>{const file=fi.files?.[0];if(!file||MD.busy)return;if(!file.type.startsWith("video/")||file.size>200*1024*1024){status.textContent="Choose a video under 200 MB.";return;}MD.busy=true;try{const {data:{session}}=await sb.auth.getSession();const ext=(file.name.split(".").pop()||"mp4").replace(/[^a-z0-9]/gi,"")||"mp4",path=session.user.id+"/microdrama/"+x.id+"-"+s.n+"-"+crypto.randomUUID()+"."+ext;const u=await sb.storage.from("my-videos").upload(path,file,{contentType:file.type});if(u.error)throw u.error;const v=await sb.from("story_scenes").update({clip_path:path,filmed:true,updated_at:new Date().toISOString()}).eq("id",s.id).eq("series_id",x.id).eq("user_id",session.user.id).is("clip_path",null).select("id").maybeSingle();if(v.error||!v.data)throw Error("Clip not saved");await srLoadScenes();srDraw();}catch(e){status.textContent="Couldn't save this video. Keep the original and try again.";}finally{MD.busy=false;}};imports.append(l);}
    if(pu){const a=el("a","sr-btn line sm","Download picture");a.href=pu;a.download="clip-"+s.n+".jpg";r.append(a);}
    if(jobPic||jobFilm)card.append(el("p","sr-hint","An earlier request is in progress or its status is uncertain. Don't start another. Reopen the project to check."),srBtn("Check status","line sm",async()=>{const job=jobPic||jobFilm;try{const r=await ssCall({action:jobPic?"check":"film_check",series_id:x.id,episode:1,scene:s.n,job_id:job.id});toast(r.status==="done"?"Saved ✓":r.error||"Still checking; nothing new started.");}catch(e){toast("Couldn't check just now. Don't start another request.");}await srLoadScenes();srDraw()}));
    card.append(r,status,external);
  });
  if(allClips&&sr.scenes.every(s=>sr.urls[s.clip_path]?.url)){
    const c=mdCard(box,"Put my video together",audio==="narrator"?"We join your clips, add your lead's voice and the captions. This part needs your free Google voice key.":"We join your clips in order and add the captions.");const status=mdSay();const b=srBtn(complete?"Replace finished video":"Join my video",complete?"line sm":null,async()=>{if(MD.busy)return;if(audio==="narrator"&&!vcAnyKey()){status.textContent="Add your free Google voice key in My keys first. Your clips are saved.";return;}MD.busy=true;b.disabled=true;try{const e=srEp(),rr=await srRender(x,e,{status:t=>status.textContent=t,progress:()=>{}},{clips:true,voices:false});const blob=await fetch(rr.url).then(r=>r.blob());const ok=await epSave(x,1,blob,rr.ext);if(ok){const card=await epCard(x,1,"");if(card)c.append(card);status.textContent="Saved ✓ Watch it once with the sound on before you post.";}else{const a=el("a","sr-btn","Download my video");a.href=rr.url;a.download=epName(x,1,rr.ext);c.append(a);status.textContent="Couldn't save it to the Studio. Download it now."}}catch(e){status.textContent=e?.user||"Couldn't join it just now. Your clips are safe."}finally{MD.busy=false;b.disabled=false}});c.append(b,status);
  }
  const pub=mdCard(box,"Your caption",p.caption);pub.append(srCopyBtn("Copy caption",p.caption,"sm"));if(audio==="silent")pub.append(el("p","sr-hint","Add a sound in TikTok or Instagram when you post."));
  if(m.storyLocked&&m.showrunner.current<m.showrunner.count){const n=mdCard(box,"Next approved episode"),st=mdSay(),b=srBtn("Open part "+(m.showrunner.current+1),null,()=>mdApprovedNext(x,b,st));n.append(b,st);}
  if(!m.storyLocked&&m.v===2&&m.story){const n=mdCard(box,"Make the next part",m.story.next||"Keep the story going with the same people and the same place.");n.append(srBtn("Make part "+((m.settings.part||1)+1),complete?null:"line sm",()=>mdNext(x)));}
  const notes=el("details","sr-card");notes.style.marginTop="12px";notes.append(el("summary","sr-q","Directing notes"),el("p",null,"Place: "+p.location),el("p",null,"Stays the same: "+p.continuity),el("p",null,"Editing: "+p.editing));if(m.approved)notes.append(srCopyBtn("Copy full production plan",()=>[p.title,p.story,"Place: "+p.location,"Stays the same: "+p.continuity,...sr.scenes.flatMap(s=>["Clip "+s.n,"Starting picture: "+s.picture_prompt,"Video directions: "+s.film_prompt]),"Editing: "+p.editing,"Caption: "+p.caption].join("\n\n"),"line sm"));box.append(notes);
}
// A browser won't play a video on a page nobody is looking at, so the clip check waits until she is back, and tries twice (Dec 30: it gave up quietly and missed a double).
const mdBack=()=>document.hidden?new Promise(ok=>{const f=()=>{if(document.hidden)return;document.removeEventListener("visibilitychange",f);ok();};document.addEventListener("visibilitychange",f);}):Promise.resolve();
async function mdCheckClip(x,s){await mdBack();let r=await ccCheck(x,1,s,32);if(r.error){await mdBack();r=await ccCheck(x,1,s,32);}return r;}
async function mdMake(x,s,kind,status){
  if(MD.busy)return;
  if(!walPays()){status.textContent="Choose Studio credits first. Nothing started.";return;}
  MD.busy=true;try{
    const q=await mdProductionQuote(x,status);if(!q)return;const c=q.clips[s.n-1],pic=kind==="picture",max=pic?c.picture_max:c.film_max,est=pic?c.picture:c.film;wal.balance=q.balance;if(q.balance<max){status.textContent="You need "+max+" credits available before starting. Nothing spent.";return;}
    const again=pic?!!s.picture_path:!!s.clip_path;
    const yes=await payHold({ask:true,title:pic?"Review picture cost":"Review video cost",pictureReview:pic,videoReview:!pic,who:x.title,what:(again?"Remake ":"Make ")+(pic?"opening picture for clip ":"video clip ")+s.n,price:"about "+est+" credits",reserve:max,yes:"Yes, "+(pic?"make my picture":"make my clip"),note:"Only this item starts. The Studio also checks the image or clip; it never remakes one automatically."});if(!yes)return;
    if(sr.cur?.id!==x.id||sr.view!=="md-project"||!walPays()){toast("Your choices changed. Review the cost again. Nothing started.");return;}
    status.textContent="Starting…";const base={series_id:x.id,episode:1,scene:s.n,job_id:mkId()};
    const r=await ssCall({action:pic?"start":"film",...base,micro_review:max,engine:pic?"gpt":"sound",...(pic?{}:{cast_refs:true,seconds:c.seconds,link:false}),...(again?{again:true}:{})});
    if(!r.ok){status.textContent=r.error||"Couldn't start. Check your saved clip.";await srLoadJobs();if(srJob("picture",s.n)||srJob("film",s.n)){toast(status.textContent);srDraw();}return;}
    const result=r.now&&r.now.status!=="working"?r.now:await srFollow(pic?"picture":"film",{...base,task_id:r.task_id,job_id:r.job_id},t=>status.textContent=t||"Working…");
    if(result.status!=="done"){status.textContent=result.error||"The request is not confirmed finished. Do not start it again.";await srLoadJobs();if(srJob("picture",s.n)||srJob("film",s.n)){toast(status.textContent);srDraw();}return;}
    await srLoadScenes();const fresh=sr.scenes.find(t=>t.n===s.n);
    if(fresh){if(pic){status.textContent="Picture saved. Checking faces and room…";await pcCheck(x,1,fresh);}else{status.textContent="Clip saved. Keep this page open while we check it…";await mdCheckClip(x,fresh);}}
    srDraw();
  }catch(e){status.textContent="Connection lost. Check the saved job before starting anything again.";await srLoadJobs();}finally{MD.busy=false;}
}
