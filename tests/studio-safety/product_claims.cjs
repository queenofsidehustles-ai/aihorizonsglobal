/* No network, keys, or charges: execute actual rule and provider loop with stubs. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{stripTypeScriptTypes}=require('node:module'),path=require('node:path');
const root=path.join(__dirname,'../..'), writer=fs.readFileSync(root+'/supabase-functions/ugc-brief/index.ts','utf8'),html=fs.readFileSync(root+'/hq/index.html','utf8'),make=fs.readFileSync(root+'/supabase-functions/studio-make/index.ts','utf8');
const guard=s=>s.slice(s.indexOf('function productClaimProblem('),s.indexOf('\n}',s.indexOf('function productClaimProblem('))+2).replace('value: unknown','value');
assert.equal(guard(writer),guard(html));assert.equal(guard(writer),guard(make));
const calls=[];const keys={};
const ctx=vm.createContext({CLAUDE_KEY:'test',MODELS:['gemini'],AbortSignal,fetch:async(url)=>{calls.push(url);return {ok:!keys.failClaude||url.includes('googleapis'),json:async()=>({content:[{type:'text',text:'{}'}],candidates:[{content:{parts:[{text:'{}'}]}}]})};}});
const src=writer.slice(writer.indexOf('function claudeSchema'),writer.indexOf('async function geminiKey'));
vm.runInContext(guard(writer)+'\n'+stripTypeScriptTypes(src),ctx);
let n=0;for(const line of ["I've been using this for a week","I’ve tried this","I love this bag","My go-to perfume","We have personally used this","I really recommend this","It cleared my skin","My favorite shoes","It cures eczema","Guaranteed results"]) {assert.ok(ctx.productClaimProblem(line),line);n++;}
for(const line of ["Take a closer look","Let me show you the boots","Here are three details","See the gold buckle","Shop the product","What do you think?","Try it with your favorite outfit"]) {assert.equal(ctx.productClaimProblem(line),'',line);n++;}
async function collect(reserve,stop=false,modern=true){let count=0;for await(const v of ctx.planCandidates('gemini','test',{type:'OBJECT'},modern,reserve)){count++;if(stop)break;}return count;}
(async()=>{let reserves=0;assert.equal(await collect(async()=>{reserves++;return true;},true),1);assert.equal(reserves,1);assert.equal(calls.length,1);n++;
calls.length=reserves=0;assert.equal(await collect(async()=>++reserves===1),1);assert.equal(reserves,2);assert.equal(calls.length,1);n++;
calls.length=reserves=0;assert.equal(await collect(async()=>{reserves++;return true;}),2);assert.equal(reserves,2);assert.equal(calls.length,2);n++;
calls.length=reserves=0;keys.failClaude=true;assert.equal(await collect(async()=>++reserves===1),0);assert.equal(calls.length,1);assert.equal(reserves,2);n++;
calls.length=reserves=0;assert.equal(await collect(async()=>{reserves++;return true;}),1);assert.equal(calls.length,2);assert.equal(reserves,2);n++;
calls.length=reserves=0;assert.equal(await collect(async()=>false),0);assert.equal(calls.length,0);n++;
calls.length=reserves=0;assert.equal(await collect(async()=>{reserves++;return false;},false,false),1);assert.equal(reserves,0);n++;
assert.ok(make.indexOf('if(a.product_job===true')<make.indexOf('const left = await hold(db, uid, String(job.id)'));n++;
console.log(n+' passed, 0 failed');})().catch(e=>{console.error(e);process.exit(1)});
