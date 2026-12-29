"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const base=path.join(__dirname,"../.."), source=fs.readFileSync(base+"/hq/ready/ready.js","utf8"), server=fs.readFileSync(base+"/supabase-functions/studio-make/index.ts","utf8"), schema=fs.readFileSync(base+"/supabase-functions/_database/character_world_template_locations.sql","utf8");
const strip=s=>require("node:module").stripTypeScriptTypes(s,{mode:"transform"});
(async()=>{
 const module=await import("../../hq/ready/template-locations.mjs");
 const room={slot:"kitchen",version:"11111111-1111-1111-1111-111111111111",label:"Kitchen"},owner="owner",character="lux";
 const actual={...room,path:owner+"/"+character+"/kitchen/"+room.version+".webp"};
 assert(module.roomCompatible("quiet-unboxing","kitchen"));
 assert(module.roomCompatible("quiet-unboxing","living_room"));
 assert(module.roomCompatible("quiet-unboxing","pool"));
 assert(module.roomCompatible("signature-scent","pool"));assert(module.roomCompatible("signature-scent","bedroom"));assert(module.roomCompatible("signature-scent","bathroom"));
 assert(!module.roomCompatible("skin-prep","pool"));assert(!module.roomCompatible("signature-scent","gym"));
 const pool={...actual,slot:"pool",path:owner+"/"+character+"/pool/"+room.version+".webp"};
 assert.equal(module.roomOptions([pool],owner,character,"signature-scent")[0].slot,"pool");
 assert(!module.roomCompatible("car-review","kitchen"));
 assert(!module.compatibleSlots("airport-look").length);
 assert(!module.compatibleSlots("world-pool").length);
 assert.deepEqual(module.roomOptions([actual,{...actual,path:"other/lux/kitchen/"+room.version+".webp"}],owner,character,"quiet-unboxing"),[actual]);
 assert.equal(module.pictureNeeded({url:"old",room:null},room),true);
 assert.equal(module.pictureNeeded({url:"saved",room},room),false);
 assert.equal(module.pictureNeeded({url:"saved",room},null),true);
 assert.equal(module.pictureNeeded({url:"saved",room:{...room,version:"old"}},room),true);
 // Test the actual server request gate without contacting the database/provider.
 const pre=server.slice(server.indexOf("    let templateSelection:"),server.indexOf("    let worldSelection:"));
 const v={a:{ready_location:{slot:room.slot,version:room.version,template:"quiet-unboxing",accept:true,credits:12,reserve:18}},once:"id",mode:"outfit",featured:null,templateLocationEnabled:async()=>true,isWorldMoment:s=>String(s).startsWith("world-"),roomCompatible:module.roomCompatible,selectWorldPicture:q=>{if(!q.version||!q.slot)throw Error("invalid");return {kind:"saved",...q}},clip:s=>String(s||""),payCredits:true,CS:{},creditPrice:()=>12,holdFor:()=>18,picKie:()=>6,out:(v,status)=>({v,status})};
 vm.createContext(v);vm.runInContext(strip("async function gate(){"+pre+"return templateSelection;}"),v);
 assert.equal((await v.gate()).version,room.version);v.a.ready_location.accept=false;assert.equal((await v.gate()).status,403);v.a.ready_location.accept=true;
 v.a.ready_location.template="car-review";assert.equal((await v.gate()).status,400);v.a.ready_location.template="quiet-unboxing";
 v.templateLocationEnabled=async()=>false;assert.equal((await v.gate()).status,403);v.templateLocationEnabled=async()=>true;
 v.a.ready_location.credits=11;assert.equal((await v.gate()).status,409);v.a.ready_location.credits=12;
 v.mode="ready";v.a.moment="other";assert.equal((await v.gate()).status,400);v.a.moment="quiet-unboxing";assert.equal((await v.gate()).slot,"kitchen");
 // Source assembles the real room as a separate reference after the product;
 // the outfit reference must never be relabeled as the room.
 const assemble=server.slice(server.indexOf("      if(templateWorld){\n        // The outfit"),server.indexOf("      if (shoot2) model = GPT_MODEL"));
 const p={templateWorld:{slot:"kitchen",url:"ROOM"},featured:{title:"Green handbag"},own:true,prompt:"Picture 3 is outfit. Picture 4 is exact product.",images:["FACE","SHEET","OUTFIT","PRODUCT"],roomLabel:module.roomLabel,templateId:"quiet-unboxing",templateAction:"",attachWorldPicture:(images,prompt,room,withOutfit)=>{assert.equal(withOutfit,false);return {images:[...images,room.url],prompt:"Picture "+(images.length+1)+" is room. "+prompt};}};
 vm.createContext(p);vm.runInContext(strip(assemble),p);
 assert.deepEqual(Array.from(p.images),["FACE","SHEET","OUTFIT","PRODUCT","ROOM"]);assert(p.prompt.includes("Picture 5 is room"));
 p.featured=null;p.images=["FACE","SHEET","OUTFIT"];p.prompt="LAST attached picture; LAST picture";vm.runInContext(strip(assemble),p);assert(p.prompt.includes("attached picture 3"));assert(p.prompt.includes("picture 3"));assert.equal(p.images[3],"ROOM");
 // Same version is checked against every owned, completed outfit before a film.
 const match=server.slice(server.indexOf("      if(READY_PRODUCT_ENABLED&&(lk||[]).some"),server.indexOf("      const paths = ids.map"));
 const m={READY_PRODUCT_ENABLED:true,lk:[{world_scene_kind:"saved",world_location_slot:room.slot,world_location_version:room.version,world_location_path:actual.path}],templateWorld:{snapshot:{world_location_path:actual.path}},templateSelection:room,lookRoom:module.lookRoom,sameRoom:module.sameRoom,out:(v,status)=>({v,status})};
 vm.createContext(m);vm.runInContext(strip("function check(){"+match+"return true;}"),m);
 assert.equal(m.check(),true);m.lk[0].world_location_version="old";assert.equal(m.check().status,409);m.lk[0].world_location_version=room.version;m.templateWorld=null;assert.equal(m.check().status,409);
 assert(schema.includes("mode in ('ready','scene','outfit')"));assert(schema.includes("j.result_path=new.source_path"));assert(schema.includes("j.world_location_version=new.world_location_version"));assert(schema.includes("current_user not in ('service_role','postgres','supabase_admin')"));assert(schema.includes("public.dc_world_ready_claims"));
 // The real price UI keeps imported pictures separate from room-specific jobs,
 // and filming uses the very same slot/version, not the template's original location.
 assert(source.includes('select.append(opt("Use the template’s place",""))'));assert(source.includes("roomHost.hidden=false;"));assert(source.includes("No saved places in My World fit this template yet."));assert(source.includes('group.label="My World — "+star.name'));assert(source.includes("if(!roomReady()||x.looks.some(pictureNeeded))"));assert(source.includes("ready_location:{slot:room.slot,version:room.version,template:m.id,accept:true}"));assert(source.includes("if(n&&(!roomWanted()||productQuote?.world_import)"));assert(source.includes('const alternative=review.querySelector(".tg-methods")'));
 console.log("PASS template saved locations: compatible rooms, owned approved path, existing picture kept, stale versions blocked, explicit matching room for picture/film, separate face/outfit/product/room references, explicit project capability, immutable snapshot and legacy claims");
})().catch(e=>{console.error(e);process.exit(1)});
