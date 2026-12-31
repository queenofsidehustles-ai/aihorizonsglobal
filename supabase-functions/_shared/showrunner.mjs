// Original Molu Showrunner v1. Test-only text contract; no provider, wallet or media calls.
// The approved package is authoritative. Existing Microdrama director consumes one exact episode at a time.
import { tell, timeBeats, groupBeats, JOBS } from "./microstory.mjs";
export const TEST_URL = "https://bmxlqgnutzwjaphqxrak.supabase.co";
export const VERSION = 1;
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const COLS = "id,status,title,choices,idea,cast_list,story,episodes,film_tool,picture_engine,logline,updated_at";
export const SHOWRUNNER = `You are Molu Studio's new microdrama showrunner and story editor. Make the audience FEEL something. Write original drama, never imitate another series.
Before writing, privately establish the lead's urgent desire and feared loss, conflicting goals, a surprising but believable choice with a cost, and the emotion we want the viewer to feel.
If the member has chosen a story, go straight to the story. Otherwise offer five genuinely different directions in short vivid paragraphs and recommend one. Don't force revenge, secret parents, or cruelty into comedy, romance or hopeful stories.
Start inside a vivid event that reads with the sound off. Give the lead agency, make each episode change something, use action, objects, silence and reactions rather than explaining. Earn every reversal with planted evidence and plausible motives. The next episode pays off the prior cliffhanger early and earns a stronger question; the finale resolves the main promise. A complete short ends on a strong consequence, not a forced teaser. If one short and ending is “Let Molu choose” (surprise), resolve it; only leave it open if the member explicitly chose cliffhanger or viewer choice. Write exciting readable prose with a complete ending, not a scene list.
Use the member's chosen genre, culture, timing and cast without stereotypes. Keep saved character identity, relationships, who knows what when, wardrobe, locations and timeline consistent. Privately review emotional investment, escalation, earned payoff, continuity and dialogue; rewrite weak EVENTS, not only wording. Ask at most one important question. Do not expose scores or technical prompts.
Work conversationally: show the prose, accept plain-English changes, keep prior versions for undo, and never silently rewrite approved decisions. After the prose is approved, prepare the exact episode script in visible actions and speakable lines; allow reactions and roughly two spoken words per second or less. No camera/shot planning until approval. Present the complete prose AND dialogue/actions for final approval before saving. If the script doesn't fit the selected runtime, ask the member to approve a shorter script, never trim it silently. Save only on explicit approval and request to send to Molu TEST; use the exact draft ID, version and payload. Read back and report success only if the server confirms it. Never save to production, use the ordinary save_series tool, generate pictures, or start filming.`;
const stable = v => v === null || typeof v !== "object" ? JSON.stringify(v) : Array.isArray(v) ? "["+v.map(stable).join(",")+"]" : "{"+Object.keys(v).sort().map(k=>JSON.stringify(k)+":"+stable(v[k])).join(",")+"}";
export const same = (a,b) => stable(a) === stable(b);
const need = (ok,msg) => { if(!ok) throw Error(msg); };
const string = (v,max,label,empty=false) => { need(typeof v==="string" && v.length<=max && (empty || v.trim()), label+" is missing or too long. Nothing was saved."); return v; };
const list = (v,min,max,label) => { need(Array.isArray(v) && v.length>=min && v.length<=max, label+" has the wrong number of entries."); return v; };
const keys = (v,allowed,label) => need(v && typeof v==="object" && !Array.isArray(v) && Object.keys(v).every(k=>allowed.includes(k)),label+" has unknown fields.");
const wc = v => v.trim().split(/\s+/).filter(Boolean).length;
export const snapshot = cast => cast.map(c=>({id:c.id,name:c.name,lock:c.lock,bio:c.bio??null,voice:c.voice??null,face_path:c.face_path,sheet_path:c.sheet_path}));
export const publicCast = cast => cast.map(({id,name,lock,bio,voice})=>({id,name,lock,bio,voice}));
export const makeDraft = (p,cast,count) => ({v:2,state:"chat_pending",castIds:cast.map(c=>c.id),settings:p,approved:false,budget:{max:0,used:0},source:"showrunner",showrunner:{schema:VERSION,version:0,count,cast:snapshot(cast)}});
export function validatePackage(payload,meta){
  need(payload && JSON.stringify(payload).length<=180000,"The approved story is too large. Nothing was saved.");
  keys(payload,["schema","title","logline","prose","canon","episodes"],"Story");
  need(payload.schema===VERSION,"Unsupported story version.");
  string(payload.title,120,"Title");string(payload.logline,500,"Logline");string(payload.prose,40000,"Complete prose");
  const canon=payload.canon;
  keys(canon,["characters","facts","timeline","locations","knowledge"],"Canon");
  const cast=meta.showrunner.cast,names=cast.map(c=>c.name), ids=cast.map(c=>c.id);
  const chars=list(canon.characters,cast.length,cast.length,"Canon cast");
  for(const c of chars){keys(c,["id","name","role","wardrobe"],"Character");need(ids.includes(c.id)&&cast.find(x=>x.id===c.id).name===c.name,"Use the exact saved characters.");string(c.role,140,"Relationship");string(c.wardrobe,200,"Wardrobe");}
  need(new Set(chars.map(c=>c.id)).size===cast.length,"Each selected character must appear once.");
  for(const f of ["facts","timeline","locations","knowledge"]) list(canon[f],1,80,f).forEach(v=>string(v,1000,f));
  const episodes=list(payload.episodes,meta.showrunner.count,meta.showrunner.count,"Episodes");
  return episodes.map((ep,i)=>{
    keys(ep,["n","title","premise","place","caption","next","payoff","beats"],"Episode");
    need(ep.n===i+1,"Episodes must be numbered in order.");
    for(const [k,max] of [["title",80],["premise",280],["place",160],["caption",380],["payoff",1000],["next",240]])string(ep[k],max,k,k==="next"||k==="caption");
    if(i<episodes.length-1)need(ep.next.trim(),"Every serial episode needs an earned next question.");
    if(episodes.length>1 && i===episodes.length-1)need(!ep.next.trim(),"The last episode must finish the series.");
    if(episodes.length===1 && !["cliffhanger","choice"].includes(meta.settings.ending))need(!ep.next.trim(),"This is a complete short; end it without a teaser.");
    const p={...meta.settings,part:i+1,place:ep.place};
    const beats=list(ep.beats,5,34,"Episode "+ep.n+" moments").map((b,j)=>{
      keys(b,["job","who","see","speaker","line","how"],"Moment");
      need(JOBS.includes(b.job),"Unknown moment type.");
      need(j===0?b.job==="hook":j===ep.beats.length-1?b.job==="final":!["hook","final"].includes(b.job),"Opening and final moment must be marked explicitly.");
      list(b.who,1,3,"People in view");
      need(new Set(b.who).size===b.who.length&&b.who.every(n=>names.includes(n)),"A moment has an unknown or repeated character.");
      string(b.see,230,"Visible action",true);string(b.line,220,"Exact line",true);string(b.speaker,80,"Speaker",true);string(b.how,150,"Delivery",true);
      need(b.see.trim()||b.line.trim(),"A moment is empty.");
      if(j===0||j===ep.beats.length-1)need(b.see.trim(),"The opening and ending need a visible action.");
      need(b.line.trim()?names.includes(b.speaker):b.speaker==="","A line must have exactly one saved speaker.");
      if(b.line.trim()&&p.audio==="talk")need(b.who.includes(b.speaker),"The speaker must be present.");
      if(b.line.trim()&&p.audio==="narrator")need(b.speaker===names[0],"Only the saved lead narrates.");
      if(p.audio==="silent")need(wc(b.line)<=7,"Silent captions must have 7 words or fewer.");
      need(wc(b.line)<=16,"A spoken line is too long; revise it with the member.");
      return {...b,seconds:4};
    });
    need(beats.some(b=>b.job==="shift"),"Episode needs a consequential change.");
    need(p.audio==="silent"||beats.reduce((sum,b)=>sum+wc(b.line),0)<=p.seconds*2,"Dialogue exceeds two words per second. Revise before approval.");
    const timed=timeBeats(beats,p.seconds);need(timed,"The exact script doesn't fit the selected duration.");
    const final=beats.map((b,j)=>({...b,seconds:timed[j]}));
    need(final.every(b=>p.audio==="silent"||wc(b.line)<=b.seconds*2.3),"A line is too fast for its moment. Revise before approval.");
    need(groupBeats(final),"The exact moments cannot be filmed in the current clip format.");
    return {title:ep.title,premise:ep.premise,place:ep.place,caption:ep.caption,next:ep.next,told:tell(final,p),beats:final,plan:{people:chars.map(c=>({name:c.name,role:c.role,look:c.wardrobe})),facts:canon.facts,truth:canon.facts.join("\n"),knows:canon.knowledge,timeline:canon.timeline,locations:canon.locations,payoff:ep.payoff}};
  });
}
export const draftRow = (id,uid,p,cast,count) => ({id,user_id:uid,status:"brief",title:"Microdrama draft",choices:{genre:["Drama"],look:"Realistic",len:"Under 1 minute",eps:String(count),microdrama:makeDraft(p,cast,count)},idea:p.idea,film_tool:"Film here",picture_engine:"gpt",cast_list:cast.map(c=>({name:c.name,look:c.lock,about:"Saved character",role:"Cast",character_id:c.id}))});
export const loadStory = async (db,uid,id) => {
  need(UUID.test(String(id)),"Open the draft from Molu TEST first.");
  const r=await db.from("story_series").select(COLS).eq("id",id).eq("user_id",uid).maybeSingle();
  need(!r.error,"Couldn't read your story. Try again.");return r.data;
};
export const activeMeta = row => row?.choices?.microdrama?.source==="showrunner"?row.choices.microdrama:null;
export const receipt = row => {
  const m=activeMeta(row), s=m?.showrunner;need(s?.version===1&&s.package,"No approved Showrunner story yet.");
  return {ok:true,environment:"test",series_id:row.id,root_id:s.root_id,version:s.version,episode:s.current,episode_count:s.count,charged:0,title:s.package.title,package:s.package};
};
export async function saveApproved(db,uid,id,args,cast){
  const row=await loadStory(db,uid,id), m=activeMeta(row);need(m,"This draft is not a Showrunner draft in Molu TEST.");
  need(args.environment==="test"&&args.approved===true&&args.expected_version===0,"Explicit approval and the original TEST draft version are required.");
  if(m.showrunner.version===1){need(same(m.showrunner.package,args.payload),"This story is already approved. Start a new draft to revise it.");return receipt(row);}
  need(m.state==="chat_pending"&&m.showrunner.version===0,"This draft is no longer waiting for approval.");
  need(same(snapshot(cast),m.showrunner.cast),"Your saved cast or references changed. Start a new draft; nothing was overwritten.");
  const episodes=validatePackage(args.payload,m), first=episodes[0];
  const locked={...m,state:"story",settings:{...m.settings,place:first.place},story:first,storyLocked:true,showrunner:{...m.showrunner,version:1,root_id:id,current:1,package:args.payload,approved_at:new Date().toISOString()}};
  const patch={status:"written",title:args.payload.title,logline:args.payload.logline,story:args.payload.prose,episodes:[{n:1,title:first.title,hook:first.premise,cliffhanger:first.next}],choices:{...row.choices,microdrama:locked},updated_at:new Date().toISOString()};
  const u=await db.from("story_series").update(patch).eq("id",id).eq("user_id",uid).eq("updated_at",row.updated_at).eq("choices->microdrama->showrunner->>version","0").select(COLS).maybeSingle();
  if(u.error||!u.data){const again=await loadStory(db,uid,id);need(activeMeta(again)?.showrunner?.version===1&&same(activeMeta(again).showrunner.package,args.payload),"Draft changed before saving. Nothing was overwritten.");return receipt(again);}
  const verified=await loadStory(db,uid,id);
  need(verified?.status==="written"&&verified.story===args.payload.prose&&activeMeta(verified)?.showrunner?.version===1&&same(activeMeta(verified).showrunner.package,args.payload)&&same(activeMeta(verified).story,first),"Save could not be verified. Reopen this same draft and retry.");
  return receipt(verified);
}
// One existing filming project per approved episode. Derive a stable child ID so retries cannot duplicate it.
export async function nextApproved(db,uid,row,cast){
  const m=activeMeta(row), sr=m?.showrunner;need(m?.storyLocked&&sr?.version===1,"Approve the story first.");
  need(m.state==="ready"&&m.approved,"Plan the current episode first.");
  need(sr.current<sr.count,"This is the final episode.");
  need(same(snapshot(cast),sr.cast),"Saved cast or references changed. Restore them before continuing.");
  const n=sr.current+1, hash=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(sr.root_id+":"+n)));hash[6]=(hash[6]&15)|64;hash[8]=(hash[8]&63)|128;
  const hex=[...hash.slice(0,16)].map(x=>x.toString(16).padStart(2,"0")).join(""),id=[hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join("-");
  const prior=await loadStory(db,uid,id);if(prior){need(activeMeta(prior)?.showrunner?.root_id===sr.root_id&&activeMeta(prior).showrunner.current===n,"That episode ID is in use.");return prior;}
  const s=validatePackage(sr.package,m)[n-1], p={...m.settings,part:n,place:s.place};
  const child=draftRow(id,uid,p,cast,sr.count);
  Object.assign(child,{status:"written",title:sr.package.title+" — Part "+n,logline:s.premise,story:sr.package.prose,episodes:[{n:1,title:s.title,hook:s.premise,cliffhanger:s.next}]});
  child.choices.microdrama={...m,state:"story",approved:false,plan:null,story:s,settings:p,prev:row.id,memory:{part:n-1,title:m.story.title,what_happened:m.story.told,last_picture:m.story.beats.at(-1).see,open_question:m.story.next,place:m.story.place,clothes_and_room:m.plan?.continuity||""},budget:{max:0,used:0},showrunner:{...sr,current:n}};
  const u=await db.from("story_series").insert(child).select(COLS).single();
  if(u.error){const again=await loadStory(db,uid,id);need(activeMeta(again)?.showrunner?.root_id===sr.root_id&&activeMeta(again).showrunner.current===n,"Couldn't open the next approved episode.");return again;}return u.data;
}
const str={type:"string"}, arr=items=>({type:"array",items}), obj=properties=>({type:"object",properties,required:Object.keys(properties),additionalProperties:false}), strings=fields=>Object.fromEntries(fields.map(k=>[k,str]));
export const PACKAGE_SCHEMA=obj({schema:{type:"integer",enum:[1]},title:str,logline:str,prose:{...str,description:"Complete member-approved prose, including ending. No summary substitution."},canon:obj({characters:arr(obj(strings(["id","name","role","wardrobe"]))),...Object.fromEntries(["facts","timeline","locations","knowledge"].map(k=>[k,arr(str)]))}),episodes:arr(obj({n:{type:"integer"},...strings(["title","premise","place","caption","next","payoff"]),beats:arr(obj({job:{type:"string",enum:JOBS},who:arr(str),...strings(["see","speaker","line","how"])}))}))});
