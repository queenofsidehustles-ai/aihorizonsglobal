"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),{stripTypeScriptTypes}=require("node:module");
const src=fs.readFileSync(path.join(__dirname,"../../supabase-functions/creative-plan/index.ts"),"utf8").replace(/^import .*;$/m,"");
const sample=[1,2,3].map(i=>({title:"Idea "+i,description:"Description "+i,format:"Lifestyle picture",direction:"Direction "+i}));
async function run({auth=true,member=true,allowed=true,secret=true,claude=null,body={seed:"Coffee",turn:0},answer=sample,header=true}={}){
  let handler,providerCalls=0,reservations=0;const used=[],sent=[];
  const db={auth:{getUser:async()=>({data:{user:auth?{id:"member"}:null}})},rpc:async(name)=>name==="is_member"?{data:member}:(reservations++,{data:allowed}),from:(name)=>({insert:async(r)=>{used.push(r);return {};},select:()=>({eq:()=>({maybeSingle:async()=>({data:name==="member_goals"?{goal:"business"}:secret?{value:"fake"}:null})})})})};
  const ctx={createClient:()=>db,Deno:{env:{get:k=>claude&&k==="DREAMCAST_STYLIST_KEY"?"claude-test-key":undefined},serve:f=>handler=f},Response,Request,AbortSignal,TextDecoder,fetch:async(url,options)=>{providerCalls++;if(claude&&url.includes("api.anthropic.com")){assert.equal(options.headers["x-api-key"],"claude-test-key");sent.push(JSON.parse(options.body));return {ok:claude!=="down",status:500,json:async()=>({usage:{input_tokens:900,output_tokens:600},content:[{type:"text",text:JSON.stringify(claude)}]})};}assert(url.includes("generativelanguage.googleapis.com"));assert.equal(options.headers["x-goog-api-key"],"fake");return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify(answer)}]}}]})}}};
  ctx.console={log(){}};vm.runInNewContext(stripTypeScriptTypes(src,{mode:"strip"}),ctx);
  const res=await handler(new Request("http://test",{method:"POST",headers:header?{Authorization:"Bearer token"}:{},body:JSON.stringify(body)}));
  return {status:res.status,data:await res.json(),providerCalls,reservations,used,sent};
}
(async()=>{
  for(const scenario of [{header:false},{auth:false},{member:false},{allowed:false},{secret:false},{body:{seed:"x".repeat(351),turn:0}}]){
    const r=await run(scenario);assert(r.status>=400);assert.equal(r.providerCalls,0);
  }
  const good=await run();assert.equal(good.status,200);assert.equal(good.providerCalls,1);assert.equal(good.reservations,1);assert.equal(good.data.ideas.length,3);
  const bad=await run({answer:[sample[0]]});assert.equal(bad.status,503);assert.equal(bad.providerCalls,1);
  const body={mode:"director",type:"lip",seed:"My idea",sound:"silent"};
  const state=(progress,left="free",right="free",objects="Bottle on counter")=>({left,right,objects,progress});
  const makeShots=times=>times.map((seconds,i)=>({seconds,camera:"Close-up",action:"Smile gently",start_state:state("Pose "+i),end_state:state("Pose "+(i+1))}));
  const shots=makeShots([2,3,3,3,4]);
  const director=await run({body,answer:shots});assert.equal(director.status,200);assert.equal(director.reservations,1);assert.equal(director.data.shots.length,5);
  const four=makeShots([3,4,4,4]);
  assert.equal((await run({body,answer:four})).status,503);
  assert.equal((await run({body:{...body,type:"cooking"},answer:four})).status,200);
  assert.equal((await run({body,claude:"down",answer:four})).status,503);
  const malformed=await run({body,answer:shots.slice(2)});assert.equal(malformed.status,503);
  const wrongType=await run({body:{...body,type:"unknown"},answer:shots});assert.equal(wrongType.status,400);assert.equal(wrongType.providerCalls,0);
  const blocked=await run({body,allowed:false,answer:shots});assert.equal(blocked.status,429);assert.equal(blocked.providerCalls,0);
  // The studio's Claude key: continuity is checked, malformed plans never reach the member.
  const five=makeShots([2,3,3,3,4]);
  const smart=await run({body,claude:{shots:five},secret:false});assert.equal(smart.status,200);assert.equal(smart.providerCalls,1);assert.equal(smart.data.shots.reduce((a,x)=>a+x.seconds,0),15);assert(smart.data.shots.every(x=>x.action.length<=280&&x.action.startsWith("Start:")&&x.ending.startsWith("Left:")));assert.equal(smart.used[0].kind,"agent_plan");assert(smart.sent[0].system.includes("exactly 5 shots"));assert(smart.sent[0].system.includes("Do not sneak another movement into the ending"));assert(smart.sent[0].system.includes("every completed step done only once"));assert(smart.sent[0].system.includes("no hydrated, rejuvenated or improved skin"));assert(smart.sent[0].system.includes("Finished steps stay finished")||smart.sent[0].system.includes("Keep finished steps finished"));assert(smart.sent[0].messages[0].content.includes("My idea"));
  assert.equal((await run({body,claude:{shots:five.slice(1)},secret:false})).status,503);assert.equal((await run({body,claude:"down",secret:false})).status,503);
  const spare=await run({body,claude:"down",answer:shots});assert.equal(spare.status,200);assert.equal(spare.providerCalls,2);
  // Regression cases from the shampoo, serum and pasta plans. Reject state jumps, hidden sequencing, duplicate hands, unexplained hand swaps and bad durations.
  const jump=structuredClone(five);jump[1].start_state.objects="Different bottle";
  const duplicate=structuredClone(five);duplicate[0].start_state.left=duplicate[0].start_state.right="bottle";
  const twoItems=structuredClone(five);twoItems[0].start_state.left="cap and bottle";
  const hidden=structuredClone(five);hidden[1].action="Pour serum, then set the bottle down";
  const swap=structuredClone(five);swap[0].start_state.right="bottle";swap[0].end_state.right="cap";swap[1].start_state.right="cap";
  const wrongTime=structuredClone(five);wrongTime[0].seconds=1;
  const longAction=structuredClone(five);longAction[0].action="word ".repeat(40);
  const oldShape=five.map(x=>({seconds:x.seconds,camera:x.camera,action:x.action,ending:"Done"}));
  for(const invalid of [jump,duplicate,twoItems,hidden,swap,wrongTime,longAction,oldShape]){
    assert.equal((await run({body,claude:{shots:invalid},secret:false})).status,503);
    assert.equal((await run({body,answer:invalid})).status,503);
  }
  const both=structuredClone(five);both[0].start_state.left=both[0].start_state.right="both: pot";
  assert.equal((await run({body,claude:{shots:both},secret:false})).status,200);
  const nobody=await run({body,claude:{shots:five},allowed:false});assert.equal(nobody.status,429);assert.equal(nobody.providerCalls,0);
  const thought=await run({claude:{ideas:sample},secret:false});assert.equal(thought.status,200);assert.equal(thought.data.ideas.length,3);
  console.log("Creative-plan backend checks passed (mock provider, no paid requests)");
})().catch(e=>{console.error(e);process.exitCode=1});
