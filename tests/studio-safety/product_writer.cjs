// No network: execute the actual Edge Function with fake auth, budget and provider responses.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),{stripTypeScriptTypes}=require("node:module"),path=require("node:path");
const original=fs.readFileSync(path.join(__dirname,"../../supabase-functions/ugc-brief/index.ts"),"utf8");
const code=stripTypeScriptTypes(original.replace(/^import .*;$/m,""),{mode:"strip"});
const fixture={concept:"Demo",goal:"Show it",audience:"Buyers",look:"Natural",benefits:[],cta:"See it",hooks:["Curious?"],place:"Kitchen",hero:"Avatar holds product",hold:"Steady",voice:{tone:"warm",pace:"slow",emotion:"calm"},clips:[{purpose:"full",line:"The bottle has a simple shape. See it.",beats:[{t:"0-3",do:"smile"}]}]};
async function scenario({claude=true,gemini=true,allow=true,broken=false,modern=true,answer=fixture,talk="one",facts,wear,seen,down=false,answers}={}){
 const calls=[];let handler;
 const db={auth:{getUser:async()=>({data:{user:{id:"u"}}})},from:()=>({select(){return this},eq(){return this},maybeSingle:async()=>({data:gemini?{value:"fake-g"}:null})}),rpc:async(n)=>{calls.push(n);return {data:n==="is_member"?true:allow?{id:"held"}:{no:"day"}}}};
 const env={SUPABASE_URL:"url",SUPABASE_SERVICE_ROLE_KEY:"service",SUPABASE_ANON_KEY:"anon",...(claude?{DREAMCAST_STYLIST_KEY:"fake-c"}:{})};
 const ctx={createClient:()=>db,Deno:{env:{get:k=>env[k]},serve:f=>{handler=f}},Response,AbortSignal,console:{log(){}},fetch:async(url,o)=>{if(seen)seen.push(JSON.parse(o.body).messages?.[0]?.content?.toString()||o.body);const c=url.includes("anthropic");calls.push(c?"Claude":"Gemini");if(c){const b=JSON.parse(o.body);assert.equal(b.max_tokens,2000);assert.equal(b.output_config.format.schema.type,"object");}if(c&&down)return new Response("{}",{status:529});const n=calls.filter(q=>q==="Claude").length,A=answers?answers[n-1]:answer;return new Response(JSON.stringify(c?{content:[{type:"text",text:broken===true||(broken==="once"&&n===1)?"not json":JSON.stringify(A)}]}:{candidates:[{content:{parts:[{text:JSON.stringify(answer)}]}}]}),{status:200});}};
 vm.createContext(ctx);vm.runInContext(code,ctx);
 const req={method:"POST",headers:{get:()=>"Bearer token"},json:async()=>({workflow:modern?"product-v2":undefined,product:"Perfume",what:"other",talk,facts,wear,brief:"Show the label"})};
 const res=await handler(req);return {status:res.status,body:await res.json(),calls};
}
(async()=>{let r=await scenario();assert.equal(r.body.ok,true);assert.deepEqual(r.calls,["is_member","idea_hold","Claude"]);
r=await scenario({broken:true});assert.equal(r.status,503);assert.deepEqual(r.calls,["is_member","idea_hold","Claude","idea_hold","Claude"]); // never more than two tries
r=await scenario({broken:"once"});assert.equal(r.body.ok,true);assert.deepEqual(r.calls,["is_member","idea_hold","Claude","idea_hold","Claude"]);
r=await scenario({down:true});assert.equal(r.body.ok,true);assert.deepEqual(r.calls,["is_member","idea_hold","Claude","idea_hold","Gemini"]);
{const tooLong={...fixture,hooks:["Here is one more thing to look at"],clips:[{...fixture.clips[0],line:Array(40).fill("word").join(" ")+"."}]};const seen=[];r=await scenario({answers:[tooLong,{...fixture,hooks:["Here is one more thing to see"]}],seen});assert.equal(r.body.ok,true);assert.match(seen[1],/YOUR LAST ANSWER COULD NOT BE USED/);assert.doesNotMatch(seen[0],/YOUR LAST ANSWER/);assert.equal(r.body.plan.hooks[0],"Here is one more thing to see");}
r=await scenario({allow:false});assert.equal(r.status,429);assert.deepEqual(r.calls,["is_member","idea_hold"]);
r=await scenario({claude:false});assert.equal(r.body.ok,true);assert.deepEqual(r.calls,["is_member","idea_hold","Gemini"]);
r=await scenario({claude:false,gemini:false});assert.equal(r.status,500);assert.deepEqual(r.calls,["is_member"]);
r=await scenario({modern:false});assert.equal(r.body.ok,true);assert.deepEqual(r.calls,["is_member","Gemini"]);
const count=s=>s.trim().split(/\s+/).filter(Boolean).length;
const long={...fixture,cta:"Tap to learn more",hooks:["Look at this beautiful perfume bottle","Have you seen this?"],clips:[{...fixture.clips[0],line:"The bottle has a pale pink base. This sentence lists a great many additional little details that would make the creator speak too rapidly for a short and relaxed fifteen second video. Tap to learn more."}]};
r=await scenario({answer:long});assert.equal(r.body.ok,true);for(const hook of r.body.plan.hooks)assert.ok(count(hook+" "+r.body.plan.clips[0].line)<=28);assert.match(r.body.plan.clips[0].line,/The bottle has a pale pink base\. Tap to learn more\.$/);assert.equal((r.body.plan.clips[0].line.match(/Tap to learn more/g)||[]).length,1);
r=await scenario({answer:{...long,shows:[{title:"Bottle",picture:"Bottle close up",action:"Hands turn bottle"},{title:"Cap",picture:"Cap",action:"Hands lift cap"}]},talk:"show"});assert.equal(r.body.ok,true);assert.equal(r.body.plan.shows.length,2);assert.ok(count(r.body.plan.hooks[0]+" "+r.body.plan.clips[0].line)<=28);
r=await scenario({answer:{...fixture,cta:"Tap to learn more",hooks:["Want a closer look?"],clips:[{purpose:"hook",line:"The bottle has a pink base."},{purpose:"benefits",line:"The cap has a silver ring."},{purpose:"cta",line:"Tap to learn more."}]},talk:"pieces"});assert.equal(r.body.ok,true);assert.ok(count(r.body.plan.hooks[0]+" "+r.body.plan.clips[0].line)<=16);assert.ok(r.body.plan.clips.every(c=>count(c.line)<=16));assert.equal(r.body.plan.clips[2].line,"Tap to learn more.");
r=await scenario({answer:{...fixture,cta:"Tap (the link) now!",clips:[{...fixture.clips[0],line:"The bottle is pink. It stands tall and tap (the link) now!"}]}});assert.equal(r.body.ok,true);assert.equal((r.body.plan.clips[0].line.match(/tap \(the link\) now/gi)||[]).length,1);assert.ok(!original.includes("\\\\// Only"));
 // Asking to buy waits for the last clip (Ann's bag, Dec 24 2026).
 const three=async(a,b)=>{const x=await scenario({answer:{...fixture,cta:"Shop now and finish your look",hooks:["Still deciding what to wear?"],clips:[{purpose:"hook",line:a},{purpose:"benefits",line:b},{purpose:"cta",line:"Shop now."}]},talk:"pieces"});assert.equal(x.body.ok,true);return x.body.plan.clips.map(c=>c.line);};
 assert.deepEqual(await three("Each detail stands out. Tap the link below.","It has gold details. So, order yours today. The link is in my bio."),["Each detail stands out.","It has gold details.","Shop now and finish your look."]);
 assert.deepEqual(await three("The gold link chain catches light.","Find the link below. The tap water bottle fits inside."),["The gold link chain catches light.","The tap water bottle fits inside.","Shop now and finish your look."]);
 assert.equal((await three("Tap the link below.","It has gold details."))[0],"Tap the link below."); // never leaves her without a script
 // The truth rules: read from the real prompt each writer is sent.
 const say=(async(o)=>{const seen=[];await scenario({...o,seen});return seen.join("\n");});
 let q=await say({});assert.match(q,/NOTHING was saved about this product/);assert.match(q,/no line may say or suggest the creator owns/);assert.match(q,/holding the product at chest height/);
 q=await say({facts:{details:"vegan leather"},wear:true});assert.doesNotMatch(q,/NOTHING was saved/);assert.match(q,/Every benefit must come from the saved information/);assert.match(q,/wearing the product as the outfit/);assert.doesNotMatch(q,/holding the product at chest height/);
 q=await say({modern:false});assert.doesNotMatch(q,/TRUTH CHECK/);
 console.log("PASS 15 mocked writer scenarios, including spoken timing and close-ups");})().catch(e=>{console.error(e);process.exit(1)});
