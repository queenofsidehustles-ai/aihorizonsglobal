// Pure catalog and mocked resolution. No network, provider, or credits.
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
import {WORLD_ACTIVITIES} from "../../supabase-functions/studio-make/world-activities.mjs";
import {selectWorldActivity,resolveWorldActivity,activityPlace,appendWorldReference} from "../../supabase-functions/studio-make/world-ready.mjs";
const file=name=>fs.readFileSync(new URL("../../"+name,import.meta.url),"utf8");
const window={};vm.runInNewContext(file("hq/world/tapgo-catalog.js"),{window});vm.runInNewContext(file("hq/world/tapgo.js"),{window});
const activities=window.DCWorldActivities,ctrl=window.DCWorldTapGo;let n=0;
const ok=(c,m)=>{assert.ok(c,m);n++;console.log("PASS",m)};
const version="10000000-0000-4000-8000-000000000001",mix={time:0,light:0,cam:0,mood:0};
ok(activities.length===50&&new Set(activities.map(m=>m.id)).size===50,"50 distinct original staged cards");
ok(activities.filter(m=>m.worldActivity.slot).length===41,"41 room activities, 9 one-time destinations");
for(const m of activities){
 const a=WORLD_ACTIVITIES[m.id];assert.equal(m.worldActivity.slot,a.slot);assert.deepEqual(JSON.parse(JSON.stringify(m.shots)),a.shots);
 assert.deepEqual(JSON.parse(JSON.stringify(m.worldActivity.positions)),a.positions);
 assert.equal(m.settings.length,a.settings.length);
 const req={kind:a.slot?"saved":"one_time",...(a.slot?{slot:a.slot,version}:{}),variant:0,end:0,mix};
 const selected=selectWorldActivity(m.id,req);assert.equal(selected.shots.length,5);assert.ok(activityPlace(selected).length<=400);
 if(a.slot){assert.ok(selected.place.includes("same saved"));assert.throws(()=>selectWorldActivity(m.id,{...req,slot:"exterior"}));}
}
ok(true,"every client card matches server-owned location, shots and variants");
const c=ctrl.state({slot:"kitchen"},{slots:[{slot:"kitchen",active:true,approved:{id:version,path:"owned/kitchen"},candidate:{id:"wrong",path:"candidate"}}]});
ok(c.kind==="saved"&&c.approved.id===version,"matching approved room chosen automatically");
ok(ctrl.state({slot:"kitchen"},{slots:[{slot:"kitchen",active:true,candidate:{id:version,path:"candidate"}}]}).kind===null,"missing approved room never silently falls back");
ok(ctrl.state({slot:"kitchen"},{slots:[{slot:"kitchen",active:false,approved:{id:version,path:"owned"}}]}).kind===null,"inactive location not suggested");
ok(ctrl.state({slot:null},null).kind==="one_time","external activity labelled one-time");
const legacy={id:"coffee-run"},r={list:[legacy],cats:[["ever","Existing"]]};
await ctrl.sync(r,{functions:{invoke:async()=>({data:{world_ready:false}})}});ok(r.list.length===1&&r.list[0]===legacy,"disabled preview leaves original gallery");
await ctrl.sync(r,{functions:{invoke:async()=>({data:{world_ready:true}})}});ok(r.list.length===51&&r.list[0]===legacy,"enabled gallery adds cards without replacing existing");
await ctrl.sync(r,{functions:{invoke:async()=>({error:"offline"})}});ok(r.list.length===1&&r.cats.length===1,"capability failure hides preview safely");
const req={kind:"saved",slot:"kitchen",version,variant:0,end:0,mix};
const m="world-countertop-close-up";
assert.throws(()=>selectWorldActivity("coffee-run",req));assert.throws(()=>selectWorldActivity(m,{...req,kind:"saved",version:"fake"}));assert.throws(()=>selectWorldActivity(m,{...req,variant:999}));assert.throws(()=>selectWorldActivity(m,{...req,mix:{...mix,cam:99}}));ok(true,"invalid template, reference, variant and camera rejected");
const sel=selectWorldActivity(m,req);
let calls=0;
await assert.rejects(()=>resolveWorldActivity(sel,async()=>null,async()=>{calls++;return "bad";}));ok(calls===0,"missing reference never gets signed");
await assert.rejects(()=>resolveWorldActivity(sel,async()=>({slot:"kitchen",version:"wrong",path:"x"}),async()=>{calls++;return "bad";}));ok(calls===0,"stale/wrong reference not signed");
await assert.rejects(()=>resolveWorldActivity(sel,async()=>({slot:"kitchen",version,path:"approved"}),async()=>null));ok(true,"signing failure fails closed");
const resolved=await resolveWorldActivity(sel,async()=>({slot:"kitchen",version,path:"approved"}),async p=>{assert.equal(p,"approved");return "room";});
ok(resolved.snapshot.world_location_version===version&&resolved.snapshot.world_location_path==="approved","exact approved version and path snapshotted");
ok(JSON.stringify(appendWorldReference(["face1","face2"],["outfit"],"product",resolved))===JSON.stringify(["face1","face2","outfit","product","room"]),"face, outfit, product and room roles preserved in order");
ok(JSON.stringify(appendWorldReference(["face"],["outfit"],null,null))===JSON.stringify(["face","outfit"]),"legacy request unchanged");
const one=await resolveWorldActivity(selectWorldActivity(m,{kind:"one_time",variant:0,end:0,mix}),()=>{throw Error("no lookup");},()=>{throw Error("no signing");});
ok(one.url===null&&one.snapshot.world_scene_kind==="one_time","one-time is explicit, no location reference falsely claimed");
// Optional patched baseline prompt test; Node strips the existing TypeScript.
const baseline=process.env.WORLD_READY_TS;
if(baseline){const {stripTypeScriptTypes}=await import("node:module");const code=stripTypeScriptTypes(fs.readFileSync(baseline,"utf8"),{mode:"strip"});const {readyPrompt}=await import("data:text/javascript;base64,"+Buffer.from(code).toString("base64"));const common={faces:2,looks:1,product:true,place:activityPlace(resolved),shots:resolved.shots,sounds:"room"};
const prompt=readyPrompt({...common,world:true});ok(prompt.includes("Picture 5 is the approved EMPTY LOCATION")&&prompt.includes("Picture 4 is the real product"),"prompt assigns precise independent image roles");ok(prompt.includes("Do not cut to another room")&&prompt.includes("Nobody speaks"),"same-room silent film lock");ok(!readyPrompt(common).includes("EMPTY LOCATION"),"legacy prompt unchanged");}
console.log(n+" catalog/resolver checks passed");
