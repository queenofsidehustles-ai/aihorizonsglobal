// No network: execute the actual Edge Function with fake auth, budget and provider responses.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),{stripTypeScriptTypes}=require("node:module"),path=require("node:path");
const original=fs.readFileSync(path.join(__dirname,"../../supabase-functions/ugc-brief/index.ts"),"utf8");
const code=stripTypeScriptTypes(original.replace(/^import .*;$/m,""),{mode:"strip"});
const fixture={concept:"Demo",goal:"Show it",audience:"Buyers",look:"Natural",benefits:[],cta:"See it",hooks:["Curious?"],place:"Kitchen",hero:"Avatar holds product",hold:"Steady",voice:{tone:"warm",pace:"slow",emotion:"calm"},clips:[{purpose:"full",line:"See it",beats:[{t:"0-3",do:"smile"}]}]};
async function scenario({claude=true,gemini=true,allow=true,broken=false,modern=true}={}){
 const calls=[];let handler;
 const db={auth:{getUser:async()=>({data:{user:{id:"u"}}})},from:()=>({select(){return this},eq(){return this},maybeSingle:async()=>({data:gemini?{value:"fake-g"}:null})}),rpc:async(n)=>{calls.push(n);return {data:n==="is_member"?true:allow?{id:"held"}:{no:"day"}}}};
 const env={SUPABASE_URL:"url",SUPABASE_SERVICE_ROLE_KEY:"service",SUPABASE_ANON_KEY:"anon",...(claude?{DREAMCAST_STYLIST_KEY:"fake-c"}:{})};
 const ctx={createClient:()=>db,Deno:{env:{get:k=>env[k]},serve:f=>{handler=f}},Response,AbortSignal,console:{log(){}},fetch:async(url,o)=>{const c=url.includes("anthropic");calls.push(c?"Claude":"Gemini");if(c){const b=JSON.parse(o.body);assert.equal(b.max_tokens,2000);assert.equal(b.output_config.format.schema.type,"object");}return new Response(JSON.stringify(c?{content:[{type:"text",text:broken?"not json":JSON.stringify(fixture)}]}:{candidates:[{content:{parts:[{text:JSON.stringify(fixture)}]}}]}),{status:200});}};
 vm.createContext(ctx);vm.runInContext(code,ctx);
 const req={method:"POST",headers:{get:()=>"Bearer token"},json:async()=>({workflow:modern?"product-v2":undefined,product:"Perfume",what:"other",talk:"one",brief:"Show the label"})};
 const res=await handler(req);return {status:res.status,body:await res.json(),calls};
}
(async()=>{let r=await scenario();assert.equal(r.body.ok,true);assert.deepEqual(r.calls,["is_member","idea_hold","Claude"]);
r=await scenario({broken:true});assert.equal(r.body.ok,true);assert.deepEqual(r.calls,["is_member","idea_hold","Claude","Gemini"]);
r=await scenario({allow:false});assert.equal(r.status,429);assert.deepEqual(r.calls,["is_member","idea_hold"]);
r=await scenario({claude:false});assert.equal(r.body.ok,true);assert.deepEqual(r.calls,["is_member","idea_hold","Gemini"]);
r=await scenario({claude:false,gemini:false});assert.equal(r.status,500);assert.deepEqual(r.calls,["is_member"]);
r=await scenario({modern:false});assert.equal(r.body.ok,true);assert.deepEqual(r.calls,["is_member","Gemini"]);
console.log("PASS 6 mocked writer scenarios");})().catch(e=>{console.error(e);process.exit(1)});
