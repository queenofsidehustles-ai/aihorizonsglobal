// Text-only contract with real Showrunner module and real edge/API handlers in a mocked DB.
import assert from "node:assert/strict";
import fs from "node:fs";
import {stripTypeScriptTypes} from "node:module";
import * as S from "../../supabase-functions/_shared/microstory.mjs";
import * as R from "../../supabase-functions/_shared/showrunner.mjs";
const uid="aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa",other="cccccccc-cccc-4ccc-aaaa-aaaaaaaaaaaa";
const id=n=>"bbbbbbbb-bbbb-4bbb-bbbb-"+String(n).padStart(12,"0");
const cast=["June","Ann","Malik"].map((name,i)=>({id:id(i+100),name,lock:"Adult, natural features",status:"kept",bio:"Saved biography",face_path:uid+"/face"+i,sheet_path:uid+"/sheet"+i,voice:{direction:"natural Ghanaian English"},user_id:uid}));
const DB={story_series:[],story_scenes:[],characters:cast,member_allowlist:[{email:"member@example.test"},{email:"other@example.test"}]};let seq=0,auth=uid,member=true,paid=0,provider=0;
const value=(r,k)=>k.split(/->>?/).reduce((v,x)=>v?.[x],r);
class Query{
 constructor(t){this.t=t;this.filters=[];this.op="select";}
 select(){return this;}eq(k,v){this.filters.push(r=>k.includes("->>")?String(value(r,k))===v:value(r,k)===v);return this;}
 in(k,v){this.filters.push(r=>v.includes(r[k]));return this;}insert(v){this.op="insert";this.v=v;return this;}update(v){this.op="update";this.v=v;return this;}
 async run(one){let rows=DB[this.t].filter(r=>this.filters.every(f=>f(r)));if(this.op==="insert"){const vs=[].concat(this.v);if(vs.some(v=>DB[this.t].some(r=>v.id&&v.id===r.id)))return{data:null,error:{code:"23505"}};rows=vs.map(v=>({...structuredClone(v),updated_at:"t"+ ++seq}));DB[this.t].push(...rows);}if(this.op==="update")rows.forEach(r=>Object.assign(r,structuredClone(this.v),{updated_at:"t"+ ++seq}));return {data:structuredClone(one?rows[0]||null:rows),error:null};}
 maybeSingle(){return this.run(true);}single(){return this.run(true);}then(a,b){return this.run(false).then(a,b);}
}
const db={from:t=>new Query(t),auth:{admin:{getUserById:async uid=>({data:{user:{email:uid===other?"other@example.test":"member@example.test"}}})},getUser:async()=>({data:{user:auth?{id:auth}:null}})},rpc:async n=>{if(n==="is_member")return{data:member};paid++;return{error:null};}};
const failPay=()=>{paid++;throw Error("No wallet writes in Showrunner tests");};
const imp={...S,...R};const deps=Object.keys(imp).filter(n=>!["COLS","UUID","TEST_URL"].includes(n));
let handler;
function boot(url=R.TEST_URL){
 const src=stripTypeScriptTypes(fs.readFileSync(new URL("../../supabase-functions/microdrama-story/index.ts",import.meta.url),"utf8")).replace(/^import .*;\s*$/gm,"");
 new Function("Deno","createClient","askKie","balance","hold","price","release","walletSettings","isKid","kidUnsafe",...deps,src)({env:{get:k=>({SUPABASE_URL:url,SUPABASE_SERVICE_ROLE_KEY:"mock",SUPABASE_ANON_KEY:"mock"})[k]},serve:f=>{handler=f}},()=>db,()=>{provider++;throw Error("No paid provider")},async()=>100,failPay,failPay,failPay,async()=>({enabled:true}),()=>false,()=>false,...deps.map(n=>imp[n]));
}
boot();
const call=async b=>(await handler(new Request("https://test.invalid",{method:"POST",headers:{authorization:"Bearer mock"},body:JSON.stringify(b)}))).json();
const pluginSrc=fs.readFileSync(new URL("../../supabase-functions/dreamcast/index.ts",import.meta.url),"utf8");
const block=pluginSrc.slice(pluginSrc.indexOf("async function showrunnerTool"),pluginSrc.indexOf("\n}",pluginSrc.indexOf("async function showrunnerTool"))+2);
const mkPlugin=test=>new Function("SHOWRUNNER_TEST","db","isKid","ownedPath","kidUnsafe","ATTACH_TESTERS",...Object.keys(R),stripTypeScriptTypes(block)+"\nreturn showrunnerTool;")(test,db,()=>false,(user,path)=>path?.startsWith(user+"/"),()=>false,[],...Object.values(R));
const tool=mkPlugin(true);
const settings={castIds:cast.map(c=>c.id),idea:"A diner owner must choose between her daughter and her business.",seconds:45,ending:"justice",feel:"drama",audio:"talk",culture:"Ghanaian family",place:"Diner"};
const begin={action:"showrunner_start",id:id(1),count:3,...settings};
const started=await call(begin);
assert.equal(started.project.choices.microdrama.state,"chat_pending");assert.equal(started.charged,0);assert.equal((await call(begin)).project.id,id(1));assert.equal(DB.story_series.length,1);
assert.match((await call({action:"shots",id:id(1),pay:"credits"})).error,/approve/);
assert.match((await call({action:"import_story",id:id(1)})).error,/Showrunner/);
const brief=await tool("showrunner_brief",{series_id:id(1)},uid);assert.equal(brief.environment,"test");assert.equal(brief.episode_count,3);assert.equal(brief.cast[0].id,cast[0].id);assert(!("face_path" in brief.cast[0]));assert.match(brief.showrunner,/five genuinely different/);assert.match(brief.showrunner,/Do not silently add new events or rewrite approved lines/);assert.match(brief.showrunner,/CHARACTER ROOM/);assert.match(brief.showrunner,/RETENTION ROOM/);
await assert.rejects(tool("showrunner_brief",{series_id:id(1)},other),/No matching/);const removed=DB.member_allowlist.shift();await assert.rejects(tool("showrunner_brief",{series_id:id(1)},uid),/members only/);DB.member_allowlist.unshift(removed);
await assert.rejects(mkPlugin(false)("showrunner_brief",{series_id:id(1)},uid),/only available/);
await assert.rejects(tool("showrunner_readback",{series_id:id(1)},uid),/No approved/);
const beat=(job,see,speaker="",line="",who=["June","Ann"])=>({job,who,see,speaker,line,how:speaker?"quiet, insistent":""});
const ep=(n,title,premise,next,beats)=>({n,title,premise,next,place:"June's diner",caption:"Would you make the same choice?",payoff:"A consequential decision is shown.",beats});
const payload={schema:1,title:"The Last Table",logline:"June fights for her diner and learns what her daughter risked.",prose:"June catches Ann turning the Open sign to Closed while a buyer waits at the last table. "+
"She reaches for the lease, and Ann puts her own paycheck on it. June must decide whether protecting her diner matters more than listening to her daughter. In the end, they hand the buyer back his check and reopen together.\n\n"+"Full approved prose. ".repeat(180),
canon:{characters:cast.map(c=>({id:c.id,name:c.name,role:c.name==="June"?"Diner owner":c.name==="Ann"?"June's daughter":"Buyer",wardrobe:"Everyday work clothes"})),facts:["June owns the diner.","Ann paid the overdue rent."],timeline:["Morning: Ann closes the diner.","Afternoon: June reads the lease and returns the check."],locations:["June's diner; same table and sign."],knowledge:["Ann knows she paid; June learns in part two."]},
episodes:[
ep(1,"The Closed Sign","Ann closes the diner before June can serve lunch.","Why did Ann sign the payment slip?",[beat("hook","Ann flips the sign to Closed.","June","Turn that back."),beat("pressure","Ann holds a receipt.","Ann","Not until you look."),beat("pressure","June reaches for it.","June","Who paid this?"),beat("pressure","Ann stands between June and the door."),beat("shift","Ann slides the receipt across.","Ann","Read the name."),beat("final","June sees Ann's signature.")]),
ep(2,"The Receipt","June learns why Ann paid the rent.","Will June return the buyer's check?",[beat("hook","June pins Ann's receipt to the lease.","June","Your whole paycheck?"),beat("pressure","Ann looks at her empty wallet.","Ann","I couldn't let it close."),beat("pressure","Malik places a check on the table.","Malik","My offer still stands.",["June","Malik"]),beat("pressure","June covers the check with her hand."),beat("shift","June reaches for the contract.","June","Give us a minute."),beat("final","Ann waits as June holds the check.")]),
ep(3,"Open Again","June makes her decision.","",[beat("hook","June slides the check toward Malik.","June","Take it back.",["June","Malik"]),beat("pressure","Malik folds his check.","Malik","You may regret that.",["June","Malik"]),beat("pressure","Ann reaches for the lease.","Ann","What if we fail?"),beat("pressure","June takes Ann's apron off the hook."),beat("shift","June ties Ann's apron.","June","Then we try together."),beat("final","Ann turns the sign to Open.")])
]};
// Structured creative bible records ride inside the existing v1 MCP schema.
const room = r => "@molew-room/3 " + JSON.stringify(r);
const stories = [
 ["June thinks the diner is operating normally.","June knows Ann signed the receipt.","Ann chooses to show June the receipt.","Ann must admit she interfered.","normality to surprise",5,"",0],
 ["June knows Ann signed the receipt.","June must decide whether to sell.","June pauses the sale to hear Ann.","June risks the buyer leaving.","surprise to empathy and pressure",5,"Ann spent her own paycheck to keep the diner open.",2],
 ["June must decide whether to sell.","June and Ann reopen as partners.","June turns down Malik's check.","June takes responsibility for keeping the diner running.","fear to cautious hope",5,"June returns the check to Malik.",1]
];
const legacyPayload=structuredClone(payload);
// The season answers the sale question, then creates a new family-business dilemma.
payload.episodes[2].next="Will June let Ann put her own name on the business license?";
payload.episodes[2].beats.at(-1).see="Ann turns the sign to Open, then sets a joint business license application beside June's apron.";
payload.episodes[2].beats.at(-1).speaker="Ann";
payload.episodes[2].beats.at(-1).line="Together means both our names, right?";

payload.canon.facts.push(room({kind:"series",promise:"Will June keep her diner without driving Ann away?",emotional_core:"Admire June but understand Ann's sacrifice",relationship_engine:"June wants control; Ann wants responsibility",resolution:"They refuse the sale and reopen as partners",future_engine:"Shared ownership creates new decisions"}),
 ...cast.map(c=>room({kind:"character",id:c.id,want:c.name==="June"?"Keep her diner":"Have a say in the diner's future",fear:"Losing their investment",contradiction:"Independence while relying on other people",boundary:"Can refuse the proposed sale"})),
 ...stories.map((r,i)=>room({kind:"episode",n:i+1,state_before:r[0],state_after:r[1],choice:r[2],cost:r[3],emotion:r[4],turn_beat:r[5],prior_question:i?payload.episodes[i-1].next:"",answer:r[6],answer_beat:r[7],question:payload.episodes[i].next})),
 ...[
 ["Why is Ann closing the diner at lunchtime?","June finds Ann's signature on the receipt.","Ann paid the rent.","Ann signed for someone else."],
 ["How much did Ann sacrifice?","June must choose what to do with the check.","June returns the buyer's check.","June accepts the buyer's terms."],
 ["Will Malik accept June's rejection?","Ann requests a formal share of the business.","June agrees to shared ownership.","June refuses shared ownership."]
 ].map((r,i)=>room({kind:"retention",n:i+1,opening_action:payload.episodes[i].beats[0].see,anticipation:r[0],closing_action:payload.episodes[i].beats.at(-1).see,consequence:r[1],outcome_a:r[2],outcome_b:r[3]})));
const editRoom=(p,kind,n,edit)=>{const i=p.canon.facts.findIndex(s=>s.startsWith("@molew-room/3 ")&&JSON.parse(s.slice("@molew-room/3 ".length)).kind===kind&&(n===null||JSON.parse(s.slice("@molew-room/3 ".length)).n===n));const r=JSON.parse(p.canon.facts[i].slice("@molew-room/3 ".length));edit(r);p.canon.facts[i]=room(r);};
const request={series_id:id(1),environment:"test",expected_version:0,approved:true,payload};
await assert.rejects(tool("showrunner_save",{...request,approved:false},uid),/Explicit approval/);
await assert.rejects(tool("showrunner_save",{...request,environment:"production"},uid),/Explicit approval/);
for(const corrupt of [p=>p.prose="",p=>p.episodes.pop(),p=>p.episodes[1].beats[0].speaker="Ghost",p=>p.canon.characters[0].id=id(999),p=>p.episodes[2].next="To be continued",p=>p.episodes[0].beats[0].line="word ".repeat(25),p=>p.episodes[0].beats[0].see="x".repeat(231)]){
 const p=structuredClone(payload);corrupt(p);await assert.rejects(tool("showrunner_save",{...request,payload:p},uid));
}
// Bad creative packets must not save even if all dialogue is valid.
for(const corrupt of [p=>p.canon.facts=legacyPayload.canon.facts,p=>{p.episodes[2].next="";editRoom(p,"episode",3,e=>e.question="")},p=>editRoom(p,"retention",1,e=>e.opening_action="Unapproved opening"),p=>editRoom(p,"retention",2,e=>e.closing_action="Unapproved ending"),p=>editRoom(p,"retention",1,e=>e.anticipation="What's next?"),p=>editRoom(p,"retention",2,e=>e.outcome_b=e.outcome_a),p=>{p.episodes[1].beats[0].see=p.episodes[0].beats.at(-1).see;editRoom(p,"retention",2,e=>e.opening_action=p.episodes[1].beats[0].see)},p=>editRoom(p,"episode",2,e=>e.state_before="Unrelated new plot"),p=>editRoom(p,"episode",2,e=>e.prior_question="Different question"),p=>editRoom(p,"episode",2,e=>e.answer_beat=5),p=>editRoom(p,"episode",1,e=>e.turn_beat=1),p=>editRoom(p,"episode",1,e=>e.state_after=e.state_before),p=>editRoom(p,"character",null,e=>e.id=id(999)),p=>{p.episodes[1].next=p.episodes[0].next;editRoom(p,"episode",2,e=>e.question=p.episodes[0].next);editRoom(p,"episode",3,e=>e.prior_question=p.episodes[0].next)},p=>{p.episodes[0].next="What happens next?";editRoom(p,"episode",1,e=>e.question=p.episodes[0].next);editRoom(p,"episode",2,e=>e.prior_question=p.episodes[0].next)}]){
 const p=structuredClone(payload);corrupt(p);await assert.rejects(tool("showrunner_save",{...request,payload:p},uid),/Series Room|last episode must finish/);
}
assert.equal(DB.story_series[0].status,"brief");assert.equal(DB.story_scenes.length,0);
const old=cast[0].sheet_path;cast[0].sheet_path=uid+"/new-sheet";await assert.rejects(tool("showrunner_save",request,uid),/references changed/);cast[0].sheet_path=old;
const [saved,retry]=await Promise.all([tool("showrunner_save",request,uid),tool("showrunner_save",request,uid)]);
assert.equal(saved.series_id,id(1));assert.deepEqual(saved,retry);assert.deepEqual(saved.package,payload);assert.equal(saved.creative_version,3);assert.equal(saved.room_bible.characters.length,cast.length);assert.equal(saved.room_bible.episodes.length,3);assert.equal(saved.room_bible.retention.length,3);assert.deepEqual(DB.story_series[0].choices.microdrama.story.plan.facts,legacyPayload.canon.facts);assert.equal(DB.story_series.length,1);assert.equal(DB.story_series[0].story,payload.prose);assert.equal(DB.story_scenes.length,0);
const read=await tool("showrunner_readback",{series_id:id(1)},uid);assert.deepEqual(read,saved);
const changed=structuredClone(payload);changed.episodes[0].beats[0].line="Turn around.";await assert.rejects(tool("showrunner_save",{...request,payload:changed},uid),/already approved/);
const status=await call({action:"status",id:id(1)});assert.equal(status.project.choices.microdrama.storyLocked,true);assert.equal(status.project.choices.microdrama.approved,false);
for(const action of ["line","undo","change","check","directions","story","import_story"])assert.match((await call({action,id:id(1)})).error,/Showrunner/);
assert.match((await call({action:"showrunner_next",id:id(1)})).error,/Plan the current/);
const st=status.project.choices.microdrama.story;
const planRequest=await call({action:"chat_shots",id:id(1)});assert.match(planRequest.prompt,/LOCKED/);
const clip=S.clipPlan(st),shotfile={location:st.place,continuity:"Same diner and outfits.",editing:"Cut in order.",clips:clip.map((c,i)=>({clip:i+1,opening:c.cast.join(" and ")+" at the table.",props:["receipt"],final:"Hold.",shots:c.beats.map(b=>({moment:st.beats.indexOf(b)+1,camera:"Close",visual:b.see||"Hold on reaction",performance:"Natural",reaction:"Listens",sound:"Room tone"}))}))};
assert.match((await call({action:"import_shots",id:id(1),file:{clips:[{}]}})).error,/every approved moment/);
const shots=await call({action:"import_shots",id:id(1),file:shotfile});assert.equal(shots.project.choices.microdrama.approved,true);assert.deepEqual(shots.project.choices.microdrama.story,st);
assert.deepEqual(shots.project.choices.microdrama.plan.clips.flatMap(c=>c.shots).map(b=>b.line),st.beats.map(b=>b.line));
const n=DB.story_scenes.length;const next=await call({action:"showrunner_next",id:id(1)}),next2=await call({action:"showrunner_next",id:id(1)});assert.equal(next.project.id,next2.project.id);assert.equal(next.project.choices.microdrama.showrunner.current,2);assert.deepEqual(next.project.choices.microdrama.showrunner.room_bible,saved.room_bible);assert.equal(next.project.choices.microdrama.story.beats[0].line,payload.episodes[1].beats[0].line);assert.equal(DB.story_scenes.length,n);assert.equal(DB.story_series.length,2);
// Existing v1 approved package is still readable/replayable without a creative bible.
const prev=structuredClone(DB.story_series[0]);prev.id=id(900);prev.choices.microdrama.showrunner.root_id=prev.id;prev.choices.microdrama.showrunner.package=legacyPayload;delete prev.choices.microdrama.showrunner.room_bible;delete prev.choices.microdrama.showrunner.creative_version;DB.story_series.push(prev);
const older=await tool("showrunner_readback",{series_id:prev.id},uid);assert.deepEqual(older.package,legacyPayload);assert.equal(older.creative_version,undefined);assert.deepEqual(await tool("showrunner_save",{...request,series_id:prev.id,payload:legacyPayload},uid),older);
// Old v2 serials with a closed last episode remain valid and their bible tags never enter director facts.
const v2=structuredClone(legacyPayload);v2.canon.facts.push("@molew-room/2 "+JSON.stringify({kind:"series"}));
assert.deepEqual(R.validatePackage(v2,DB.story_series[0].choices.microdrama)[0].plan.facts,legacyPayload.canon.facts);
const v2row=structuredClone(prev);v2row.id=id(901);v2row.choices.microdrama.showrunner={...v2row.choices.microdrama.showrunner,root_id:v2row.id,package:v2,room_bible:{version:2},creative_version:2};DB.story_series.push(v2row);
assert.deepEqual((await tool("showrunner_readback",{series_id:v2row.id},uid)).package,v2);
assert.deepEqual((await tool("showrunner_save",{...request,series_id:v2row.id,payload:v2},uid)).package,v2);
const finalRow=structuredClone(DB.story_series[0]);finalRow.choices.microdrama.showrunner.current=3;finalRow.choices.microdrama.state="ready";finalRow.choices.microdrama.approved=true;
await assert.rejects(R.nextApproved(db,uid,finalRow,cast),/final episode/);
auth=other;assert.equal((await call({action:"status",id:id(1)})).project,null);auth=null;assert.match((await call(begin)).error,/sign in/);auth=uid;member=false;assert.match((await call(begin)).error,/Members only/);member=true;
boot("https://production.invalid");assert.match((await call(begin)).error,/test Studio/);
assert.equal(paid+provider,0);assert.match(pluginSrc,/SHOWRUNNER_TEST && SHOWRUNNER_TOOLS.some/);
console.log("PASS: Series Room v3 rejects incomplete, repeated or disconnected arcs; preserves legacy reads/retries and removes internal bible records from director facts. Authenticated draft → Showrunner brief → explicit approval → complete versioned save/readback → locked script → existing shot cards → exact next episode. Owner isolation, duplicate/concurrent save, bad payload, wrong environment, cast drift, locked old routes, no provider or credit calls.");
