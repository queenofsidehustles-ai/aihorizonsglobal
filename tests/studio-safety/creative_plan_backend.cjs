"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),{stripTypeScriptTypes}=require("node:module");
const src=fs.readFileSync(path.join(__dirname,"../../supabase-functions/creative-plan/index.ts"),"utf8").replace(/^import .*;$/m,"");
const sample=[1,2,3].map(i=>({title:"Idea "+i,description:"Description "+i,format:"Lifestyle picture",direction:"Direction "+i}));
async function run({auth=true,member=true,allowed=true,secret=true,body={seed:"Coffee",turn:0},answer=sample,header=true}={}){
  let handler,providerCalls=0,reservations=0;
  const db={auth:{getUser:async()=>({data:{user:auth?{id:"member"}:null}})},rpc:async(name)=>name==="is_member"?{data:member}:(reservations++,{data:allowed}),from:(name)=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:name==="member_goals"?{goal:"business"}:secret?{value:"fake"}:null})})})})};
  const ctx={createClient:()=>db,Deno:{env:{get:()=>undefined},serve:f=>handler=f},Response,Request,AbortSignal,TextDecoder,fetch:async(url,options)=>{providerCalls++;assert(url.includes("generativelanguage.googleapis.com"));assert.equal(options.headers["x-goog-api-key"],"fake");return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify(answer)}]}}]})}}};
  vm.runInNewContext(stripTypeScriptTypes(src,{mode:"strip"}),ctx);
  const res=await handler(new Request("http://test",{method:"POST",headers:header?{Authorization:"Bearer token"}:{},body:JSON.stringify(body)}));
  return {status:res.status,data:await res.json(),providerCalls,reservations};
}
(async()=>{
  for(const scenario of [{header:false},{auth:false},{member:false},{allowed:false},{secret:false},{body:{seed:"x".repeat(351),turn:0}}]){
    const r=await run(scenario);assert(r.status>=400);assert.equal(r.providerCalls,0);
  }
  const good=await run();assert.equal(good.status,200);assert.equal(good.providerCalls,1);assert.equal(good.reservations,1);assert.equal(good.data.ideas.length,3);
  const bad=await run({answer:[sample[0]]});assert.equal(bad.status,503);assert.equal(bad.providerCalls,1);
  console.log("8 creative-plan backend checks passed (mock provider, no paid requests)");
})().catch(e=>{console.error(e);process.exitCode=1});
