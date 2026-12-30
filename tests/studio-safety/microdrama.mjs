import assert from "node:assert/strict";
import fs from "node:fs";
import {stripTypeScriptTypes} from "node:module";
import {settings,brief,validatePlan,buildScenes,filmWords,PLAN_TOOL,WRITING_CAP} from "../../supabase-functions/_shared/microdrama.mjs";
const uid="aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa", id="bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb";
const cast=["Maya","Jonah"].map((name,i)=>({id:"cccccccc-cccc-4ccc-cccc-ccccccccccc"+(i+1),name,lock:"Adult, natural features",status:"kept",face_path:uid+"/face"+i,sheet_path:uid+"/sheet"+i,voice:{direction:"Warm Ghanaian English"},bio:""}));
const input={idea:"A sister confronts a brother over a missing key.",seconds:45,ending:"episode",castIds:cast.map(c=>c.id)},p=settings(input,cast);
const shot=(start,end,speaker,line,visual)=>({start,end,speaker,line,visual,camera:"Medium shot, slow push",performance:"Voice quiet, eyes narrow, shoulders stiff, points at key",reaction:"Other person waits, lips still",sound:"Room tone"});
const plan={title:"The Spare Key",premise:"Maya catches Jonah trying to hide their key.",story:"Maya discovers Jonah has hidden a spare key. He denies it until she sees the tag; the door suddenly unlocks.",ideas:[],location:"Kitchen, afternoon",continuity:"Maya left, Jonah right, both wear same clothes; brass key lies on counter.",caption:"Would you trust him again?",next:"Who is at the door?",editing:"Cut in order; hold the final reaction. Captions later; subtle suspense mood.",clips:[0,1,2].map((n)=>({seconds:15,cast:["Maya","Jonah"],opening:"Maya stands left and Jonah right by the counter. Brass key visible.",props:["brass key"],final:"Maya stares at Jonah.",shots:[shot(0,3,"Maya","Why take it?","Maya grabs the key"),shot(3,9,"Jonah","I was keeping it safe.","Jonah looks at the door"),shot(9,15,"","","Door latch rattles")]}))};
assert.equal(validatePlan(plan,p,cast).ok,true);
assert.equal(buildScenes(plan,p,cast).length,3);
assert.equal(buildScenes(plan,p,cast)[0].who,"No one");
assert.match(filmWords(plan.clips[0],cast,p),/^15 seconds/);
assert.match(filmWords(plan.clips[0],cast,p),/Ghanaian English/);
assert.match(brief(p,cast),/portrait 9:16/);
assert.ok(PLAN_TOOL.parameters.properties.clips);
for(const mutate of [
 x=>x.clips[0].seconds=16,x=>x.clips[0].cast.push("Stranger"),x=>x.clips[0].shots[0].end=2,
 x=>x.clips[0].shots[0].line="one two three four five six seven eight",x=>x.clips[0].opening="Maya alone",
 x=>x.clips[0].shots[1].speaker="Ghost",x=>x.clips[0].shots[2].line="A secret voice",x=>x.clips[0]=null,
 x=>x.clips[0].shots[0]=null,x=>x.caption="",x=>x.clips[1].final="",x=>x.clips[1].cast.push("Maya")]){
 const bad=structuredClone(plan);mutate(bad);assert.equal(validatePlan(bad,p,cast).ok,false);
}
assert.equal(validatePlan(plan,{...p,idea:""},cast).ok,false);
assert.throws(()=>settings({...input,seconds:61},cast));assert.throws(()=>settings(input,[cast[0]]));
// Exercise the actual Edge handler with a fake Supabase and a fake AI response; no network or paid provider.
const dbs={story_series:[],story_scenes:[],characters:cast.map(c=>({...c,user_id:uid}))};
let provider=0,holds=0,releases=0,settles=0,balanceNow=100,answer={ok:true,args:plan,credits:4},authorized=true,member=true,handler;
const clone=x=>structuredClone(x);
class Q{
 constructor(t){this.t=t;this.filters=[];this.op="select";this.val=null;}
 select(){return this}eq(k,v){this.filters.push(x=>x[k]===v);return this}
 in(k,v){this.filters.push(x=>v.includes(x[k]));return this}order(){return this}
 insert(v){this.op="insert";this.val=v;return this}update(v){this.op="update";this.val=v;return this}
 maybeSingle(){return this.exec(true)}single(){return this.exec(true)}
 then(resolve,reject){return this.exec(false).then(resolve,reject)}
 async exec(single){let rows=dbs[this.t].filter(x=>this.filters.every(f=>f(x)));
 if(this.op==="insert"){const vs=Array.isArray(this.val)?this.val:[this.val];if(vs.some(v=>dbs[this.t].some(r=>r.id===v.id&&v.id)))return{error:{code:"23505"},data:null};rows=vs.map(v=>({...clone(v),updated_at:"now"}));dbs[this.t].push(...rows);}
 if(this.op==="update")rows.forEach(r=>Object.assign(r,clone(this.val)));
 return {data:clone(single?rows[0]||null:rows),error:null};}}
const db={auth:{getUser:async()=>({data:{user:authorized?{id:uid}:null}})},from:t=>new Q(t),rpc:async n=>{if(n==="is_member")return{data:member};if(n==="credits_settle"){settles++;return{data:null,error:null}}throw Error(n)}};
const src=stripTypeScriptTypes(fs.readFileSync(new URL("../../supabase-functions/microdrama-writer/index.ts",import.meta.url),"utf8"),{mode:"strip"}).replace(/^import .*;\s*$/gm,"");
const fakeDeno={env:{get:k=>({SUPABASE_URL:"https://bmxlqgnutzwjaphqxrak.supabase.co",HOST_KIE_KEY:"fake-key-do-not-use-123456789",SUPABASE_SERVICE_ROLE_KEY:"mock",SUPABASE_ANON_KEY:"mock"})[k]},serve:f=>{handler=f}};
new Function("Deno","createClient","askKie","balance","hold","price","release","walletSettings","isKid","kidUnsafe","WRITING_CAP","settings","brief","PLAN_TOOL","validatePlan","buildScenes",src)(fakeDeno,()=>db,async()=>{provider++;return answer},async()=>balanceNow,async()=>{holds++;return 80},()=>4,async()=>{releases++},async()=>({enabled:true,picture_markup:2}),()=>false,()=>false,WRITING_CAP,settings,brief,PLAN_TOOL,validatePlan,buildScenes);
const req=async body=>{const r=await handler(new Request("https://test.invalid",{method:"POST",headers:{authorization:"Bearer mock","content-type":"application/json"},body:JSON.stringify(body)}));return await r.json()};
assert.equal((await req({action:"quote"})).maximum,20);assert.equal(provider,0);
assert.equal((await req({action:"quote",...input})).maximum,20);
const face=dbs.characters[0].face_path;dbs.characters[0].face_path=null;
assert.match((await req({action:"quote",...input})).error,/Maya needs a saved face close-up/);assert.equal(holds,0);dbs.characters[0].face_path=face;
assert.match((await req({action:"quote",...input,ending:""})).error,/Choose one complete story/);
const prompt=await req({action:"chat_prompt",...input});assert.match(prompt.prompt,/molew-story.json/);assert.match(prompt.prompt,/Maya/);assert.equal(provider,0);assert.equal(holds,0);
const freeId="eeeeeeee-eeee-4eee-eeee-eeeeeeeeeeee";
const badImport=await req({action:"import",id:freeId,...input,plan:{title:"Invalid"}});assert(badImport.error);assert.equal(dbs.story_series.length,0);
const imported=await req({action:"import",id:freeId,...input,plan});assert.equal(imported.charged,0);assert.equal(imported.project.choices.microdrama.state,"ready");assert.equal((await req({action:"import",id:freeId,...input,plan})).project.id,freeId);assert.equal(provider,0);assert.equal(holds,0);assert.equal(dbs.story_scenes.length,0);
authorized=false;assert.match((await req({action:"quote"})).error,/sign in/);authorized=true;
member=false;assert.match((await req({action:"quote"})).error,/Members/);member=true;
assert.match((await req({action:"write",id,...input})).error,/approve/);assert.equal(holds,0);
const write={action:"write",id,...input,pay:"credits",approved:true,maximum:20};balanceNow=1;assert.match((await req(write)).error,/Not enough/);assert.equal(provider,0);balanceNow=100;
const [a,b]=await Promise.all([req(write),req(write)]);assert.equal(provider,1);assert.equal(holds,1);assert.equal(settles,1);assert.equal(dbs.story_scenes.length,0);
assert.equal((await req({action:"status",id})).project.choices.microdrama.state,"ready");
assert.equal((await req({action:"approve",id})).project.choices.microdrama.approved,true);assert.equal(dbs.story_scenes.length,3);
assert.equal((await req({action:"approve",id})).project.choices.microdrama.approved,true);assert.equal(dbs.story_scenes.length,3);assert.equal(provider,1);
const invalidId="dddddddd-dddd-4ddd-dddd-dddddddddddd";answer={ok:true,args:{title:"Invalid"},credits:1};assert.match((await req({...write,id:invalidId})).error,/couldn't be completed/);assert.equal(releases,1);assert.equal(provider,2);
await req({...write,id:invalidId});assert.equal(provider,2);assert.match((await req({action:"import",id:invalidId,...input,plan})).error,/fresh draft/);assert.equal(provider,2);assert.equal(holds,2);
const html=fs.readFileSync(new URL("../../hq/index.html",import.meta.url),"utf8"),ui=fs.readFileSync(new URL("../../hq/microdrama.js",import.meta.url),"utf8"),media=fs.readFileSync(new URL("../../supabase-functions/studio-story/index.ts",import.meta.url),"utf8");
assert.match(html,/mdStory\(sr.cur\)&&body.series_id===sr.cur.id/);assert.match(ui,/ask:true.*Review|ask:true,who/);assert.match(ui,/Add my own picture/);assert.match(ui,/Copy video prompt/);assert.match(media,/a.micro_review!==max/);assert.match(media,/notes.length.*No clip was made/);assert.match(media,/going\(uid, "film", spot, !micro &&/);
console.log("PASS: Microdrama plan validation, mocked writer approvals, insufficient credits, duplicate requests, draft recovery, scene approval and isolation checks (no paid calls)");
