import assert from "node:assert/strict";
import fs from "node:fs";
import {stripTypeScriptTypes} from "node:module";
import {brief,buildScenes,validatePlan,settings} from "../../supabase-functions/_shared/microdrama.mjs";
const src=fs.readFileSync(new URL("../../supabase-functions/_shared/castfilm.ts",import.meta.url),"utf8");
const m=await import("data:text/javascript;base64,"+Buffer.from(stripTypeScriptTypes(src)).toString("base64"));
const cast=[{name:"Maya",lock:"Beautiful 48-year-old woman, natural skin",voice:{direction:"Ghanaian English, warm"}},{name:"Jonah",lock:"Adult man with gray temples",voice:{direction:"Warm American English"}}], names=cast.map(c=>c.name);
const p=settings({idea:"A partner discovers a forged letter",seconds:45,ending:"episode",culture:"Ghanaian",place:"Accra cafe"},cast);
const opening="Maya stands left, Jonah right at the table holding a sealed letter.";
const shot=(start,end,speaker,line,visual)=>({start,end,speaker,line,visual,camera:"Eye-level medium close shot",performance:"Soft voice, realistic fingers, tense expression",reaction:"Other person waits, lips still",sound:"Cafe room tone"});
const plan={title:"The Letter",premise:"A forged letter threatens a business partnership.",story:"Maya confronts Jonah and questions his explanation. A signature reveals a deeper betrayal.",ideas:[],location:"Accra cafe, real local architecture, afternoon",continuity:"Maya in cream silk blazer, Jonah in navy shirt; sealed letter, wood table, window left",caption:"Would you trust him?",next:"Who signed the letter?",editing:"Hold the last reaction; timed captions later.",clips:[{seconds:15,cast:names,opening,props:["sealed letter"],final:"Maya holds the sealed letter",shots:[shot(0,4,"Maya","Who sent that letter?","Maya reaches for it"),shot(4,15,"Jonah","You need to listen to me.","Jonah tries to intercept her")]},{seconds:15,cast:names,opening:"Maya left opening the letter; Jonah stands right.",props:["letter"],final:"Signature visible to Maya",shots:[shot(0,5,"Jonah","It wasn't my decision.","Jonah drops his eyes"),shot(5,15,"Maya","That's not my signature.","Maya recognizes the forgery")]},{seconds:15,cast:names,opening:"Maya holds open letter, Jonah stands near the table.",props:["letter"],final:"Jonah looks toward the door as Maya freezes",shots:[shot(0,7,"Maya","Who else was involved?","Maya steps closer"),shot(7,15,"Jonah","Your sister.","Jonah nods toward the door")]}]};
assert(validatePlan(plan,p,cast).ok);
const scenes=buildScenes(plan,p,cast);
for(const s of scenes){assert(s.picture_prompt.includes("flattering light"));assert(s.picture_prompt.includes("authentic architecture and geography"));assert(s.film_prompt.includes(plan.location));assert(s.film_prompt.includes(plan.continuity));assert.match(s.film_prompt,/natural gravity, weight shifts, hand contact/);assert(s.film_prompt.length<=3000);}
assert.match(brief(p,cast),/within three seconds/);assert.match(brief(p,cast),/rising consequences/);assert.match(brief(p,cast),/cliffhanger must grow directly/);assert.match(brief(p,cast),/standalone story resolve/);
const J=JSON.stringify, person=n=>({name:n,there:"yes",spot:n==="Maya"?"left":"right",wears:"outfit"}), props=["sealed letter"], fixture={seen:names.map(is=>({is})),people:names.map(person),others:[],props:[{thing:props[0],there:"yes",looks:"cream envelope"}]};
assert(m.readPlan(J(fixture),names,props));
for(const bad of [x=>x.seen.pop(),x=>x.seen.push({is:"other"}),x=>x.seen[1].is="Maya",x=>x.people[0].spot="",x=>x.others.push({who:"extra"}),x=>x.props=[],x=>x.props[0].there="different",x=>x.props[0].there="unsure",x=>x.props[0].looks=""]){const f=structuredClone(fixture);bad(f);assert.equal(m.readPlan(J(f),names,props),null);}
const c={people:names.map(name=>({name,match:"yes",frames:[{at:0,hair:"as reference",clothes:"as reference"}]})),swaps:[],extra:[],quality_checked:true,quality:[]};
assert(m.readClip(J(c),names,15,true).good);
for(const bad of [x=>x.people[0].match="unsure",x=>x.people[0].frames=[],x=>x.people.pop(),x=>delete x.quality_checked,x=>x.quality.push({at:3,why:"Waxy skin and plastic scenery."}),x=>x.swaps.push({at:1,why:"Seat swap."})]){const f=structuredClone(c);bad(f);assert(!m.readClip(J(f),names,15,true).good);}
const frame=names.map((name,i)=>({name,spot:i?"right":"left",hair:"natural",clothes:"as reference"}));
assert.deepEqual(m.openingComparison(J({a:frame,b:frame}),names),[]);
assert(m.openingComparison("invalid",names).length);
assert(m.openingComparison(J({a:frame,b:frame.slice(1)}),names).length);
assert(m.openingComparison(J({a:frame,b:frame.map(q=>({...q,spot:q.spot==="left"?"right":"left"}))}),names).length);
const server=fs.readFileSync(new URL("../../supabase-functions/studio-story/index.ts",import.meta.url),"utf8");
assert.match(server,/readPlan\(look.said, who,micro\?micro.plan.clips\[n-1\].props:undefined\)/);
assert.match(server,/readClip\(look.said, who, clipSecs\(sc.film_prompt\),!!micro\)/);
assert.match(server,/if\s*\(!plan\) return out/);
console.log("PASS: portable story continuity, realism and story direction; strict opening cast/props and uncertain quality checks; no network or credits");
