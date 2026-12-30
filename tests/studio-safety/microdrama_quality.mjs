import assert from "node:assert/strict";
import fs from "node:fs";
import {stripTypeScriptTypes} from "node:module";
const src=fs.readFileSync(new URL("../../supabase-functions/_shared/castfilm.ts",import.meta.url),"utf8");
const m=await import("data:text/javascript;base64,"+Buffer.from(stripTypeScriptTypes(src)).toString("base64"));
const cast=[{name:"Maya",lock:"Beautiful 48-year-old woman, natural skin",voice:{direction:"Ghanaian English, warm"}},{name:"Jonah",lock:"Adult man with gray temples",voice:{direction:"Warm American English"}}], names=cast.map(c=>c.name);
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
console.log("PASS: strict opening cast/props and uncertain quality checks; no network or credits");
