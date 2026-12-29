"use strict";
// The real import branch with a mocked server/storage. No provider, wallet, or network calls.
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),{stripTypeScriptTypes}=require("node:module");
const source=fs.readFileSync(path.join(__dirname,"../../supabase-functions/studio-make/index.ts"),"utf8");
const code=source.slice(source.indexOf('    if (target === "look") {'),source.indexOf('    const sid = String(a.series_id',source.indexOf('    if (target === "look") {')));
(async()=>{
 const {roomCompatible}=await import("../../hq/ready/template-locations.mjs");
 // Reproduce the room resolver contract without depending on a second checkout.
 const id="11111111-1111-4111-8111-111111111111",cid="22222222-2222-4222-8222-222222222222",version="33333333-3333-4333-8333-333333333333",roomPath="member/"+cid+"/pool/"+version+".webp";
 const tables={characters:[{id:cid,user_id:"member",lock:"adult"}],make_jobs:[],shoot_list:[]},storage=new Map(),log=[];
 const context={target:"look",a:{character_id:cid,import_id:id,ready_import_location:{slot:"pool",version,template:"signature-scent",accept:true}},uid:"member",buf:new Uint8Array([1,2,3]),type:"image/jpeg",UUID:/^[0-9a-f-]{36}$/i,crypto:{randomUUID:()=>id},READY_PRODUCT_ENABLED:true,roomCompatible,isWorldMoment:s=>String(s).startsWith("world-"),templateLocationEnabled:async()=>true,kidChar:async()=>false,KIDS_WHY:{photo:"No"},clip:s=>String(s||"").slice(0,300),out:(body,status=200)=>({body,status}),
 selectWorldPicture:((q)=>({kind:"saved",slot:q.slot,version:q.version})),
 resolveWorldActivity:(async(q,lookup,sign)=>{const ref=await lookup(q.slot,q.version);if(!ref)throw Error("No room");await sign(ref.path);return {...q,snapshot:{world_scene_kind:"saved",world_location_slot:ref.slot,world_location_version:ref.version,world_location_path:ref.path}};}),
 signed:async(bucket,p)=>"https://test.invalid/"+p,db:{rpc:async(n,args)=>({data:args.p_user==="member"&&args.p_character===cid&&args.p_slot==="pool"&&args.p_version===version?{slot:"pool",version,path:roomPath}:null}),storage:{from:()=>({upload:async(p,b)=>{log.push("upload");storage.set(p,b);return{}},download:async p=>({data:storage.has(p)?{size:storage.get(p).byteLength}:null})})},from:name=>{let filters={};const q={select:()=>q,eq:(k,v)=>{filters[k]=v;return q;},maybeSingle:async()=>({data:tables[name].find(r=>Object.keys(filters).every(k=>r[k]===filters[k]))||null}),upsert:async r=>{if(!tables[name].some(x=>x.id===r.id))tables[name].push(r);return{};}};return q;}}};
 vm.createContext(context);vm.runInContext(stripTypeScriptTypes("async function run(){"+code+"}",{mode:"transform"}),context);
 const invalid=await context.run();assert.equal(invalid.status,200);assert.equal(invalid.body.storage_verified,true);assert.equal(invalid.body.room.version,version);assert.equal(tables.make_jobs[0].world_location_path,roomPath);assert.equal(tables.make_jobs[0].mode,"outfit");
 const retry=await context.run();assert.equal(retry.status,200);assert.equal(log.length,1);assert.equal(tables.make_jobs.length,1);
 context.a.ready_import_location={...context.a.ready_import_location,template:"car-review"};assert.equal((await context.run()).status,400);assert.equal(log.length,1);
 context.a.ready_import_location={slot:"pool",version:"44444444-4444-4444-8444-444444444444",template:"signature-scent",accept:true};assert.equal((await context.run()).status,409);
 context.a.ready_import_location={slot:"pool",version,template:"signature-scent",accept:false};assert.equal((await context.run()).status,400);
 context.a.ready_import_location={slot:"pool",version,template:"signature-scent",accept:true};context.templateLocationEnabled=async()=>false;assert.equal((await context.run()).status,400);
 context.templateLocationEnabled=async()=>true;delete context.a.ready_import_location;assert.equal((await context.run()).status,503);assert.equal(log.length,1);
 console.log("PASS reviewed external room picture: exact owned snapshot, immutable retry, incompatible room, stale room, missing approval, disabled feature and no untagged replay");
})().catch(e=>{console.error(e);process.exit(1)});
