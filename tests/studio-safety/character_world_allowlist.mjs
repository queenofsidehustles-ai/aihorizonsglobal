// Execute actual edge gates with a fake Supabase client. Never contact a provider.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import {stripTypeScriptTypes} from "node:module";
const test="bmxlqgnutzwjaphqxrak",live="npomhoaxigydsxgqziwd",unknown="unknown-project",origin="https://preview.example.test";
const settings={DC_WORLD_TAPGO_ENABLED:"true",DC_WORLD_VOICE_ENABLED:"true",DC_WORLD_INFLUENCER_ENABLED:"true",DC_WORLD_VOICE_BINDING_SECRET:"x".repeat(32),DC_WORLD_VOICE_OUTPUT_HOSTS:"output.example.test",DC_WORLD_VOICE_TEST_ORIGINS:origin};
let n=0;const ok=(v,m)=>{assert.ok(v,m);console.log("PASS",m);n++;};
const read=f=>fs.readFileSync(new URL("../../"+f,import.meta.url),"utf8");
for(const edge of ["studio-voice","studio-influencer"]){
 const code=stripTypeScriptTypes(read("supabase-functions/"+edge+"/index.ts").replace(/^import .*;\r?\n/gm,""));
 async function invoke(project,config,requestOrigin=origin,member=false){
  let handler,authCalls=0;
  const createClient=()=>({auth:{getUser:async()=>{authCalls++;return {data:{user:member?{id:"test"}:null}}}},rpc:async()=>({data:false,error:null})});
  const env={SUPABASE_URL:"https://"+project+".supabase.co",...config};
  vm.runInNewContext(code,{Deno:{env:{get:k=>env[k]},serve:f=>handler=f},createClient,URL,TextEncoder,Response,Request});
  const res=await handler(new Request("https://edge.example.test",{method:"POST",headers:{origin:requestOrigin},body:"{}"}));
  return {status:res.status,data:await res.json(),authCalls};
 }
 let x=await invoke(live,{});ok(x.data.enabled===false&&x.authCalls===0,edge+" live off by default");
 x=await invoke(live,settings);ok(x.status===401&&x.authCalls===1,edge+" configured live reaches sign-in");
 x=await invoke(test,settings);ok(x.status===401&&x.authCalls===1,edge+" configured test reaches sign-in");
 x=await invoke(unknown,settings);ok(x.data.enabled===false&&x.authCalls===0,edge+" unknown project stays off");
 x=await invoke(live,settings,"https://wrong.example.test");ok(x.data.enabled===false&&x.authCalls===0,edge+" origin gate unchanged");
 x=await invoke(live,{...settings,DC_WORLD_VOICE_BINDING_SECRET:"short"});ok(x.data.enabled===false&&x.authCalls===0,edge+" binding-secret gate unchanged");
 x=await invoke(live,settings,origin,true);ok(x.status===403&&x.data.enabled===false,edge+" non-preview member remains blocked");
}
// Execute the real Studio Make sign-in/membership check and My World status route.
const src=read("supabase-functions/studio-make/index.ts");
const block=src.slice(src.indexOf("  // The whole-video runner"),src.indexOf("  // Product Video account state"));
const make=stripTypeScriptTypes("async function run(req,a,db,URL_,Deno,createClient,out){"+block+"}");
const run=vm.runInNewContext(make+";run",{URL});
async function go(project,flag,uid,member,preview){
 const db={auth:{getUser:async()=>({data:{user:uid?{id:uid}:null}})}};
 const asMember={rpc:async name=>({data:name==="is_member"?member:preview,error:null})};
 return run(new Request("https://edge.example.test",{headers:{authorization:"Bearer fake"}}),{action:"world_ready_status"},db,"https://"+project+".supabase.co",{env:{get:()=>flag}},()=>asMember,(data,status=200)=>({data,status}));
}
ok((await go(live,undefined,"u",true,true)).data.world_ready===false,"Tap & Go live off by default");
ok((await go(live,"true",null,false,false)).status===401,"Tap & Go configured live still demands sign-in");
ok((await go(live,"true","u",false,true)).status===403,"Tap & Go membership remains required");
ok((await go(live,"true","u",true,false)).data.world_ready===false,"Tap & Go preview enrolment remains required");
ok((await go(live,"true","u",true,true)).data.world_ready===true,"Tap & Go configured live enrolled member enabled");
ok((await go(test,"true","u",true,true)).data.world_ready===true,"Tap & Go configured test enrolled member enabled");
ok((await go(unknown,"true","u",true,true)).data.world_ready===false,"Tap & Go unknown project stays off");
console.log(n+" project and access gate checks passed");
