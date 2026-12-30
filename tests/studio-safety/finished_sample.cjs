const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),{stripTypeScriptTypes}=require("node:module"),{randomUUID}=require("node:crypto");
const root=require("node:path").resolve(__dirname,"../.."),html=fs.readFileSync(root+"/hq/index.html","utf8");
const source=stripTypeScriptTypes(fs.readFileSync(root+"/supabase-functions/drop-sample/index.ts","utf8")).replace(/^import .*?;$/m,"");
const uid="a0a0a0a0-0000-4000-8000-000000000001",id="b0b0b0b0-0000-4000-8000-000000000002",version="2026-12-30T10:00:00+00:00",base={finished_id:id,expected_updated_at:version,kind:"video",look:"Ready-made · Signature Lip Combo",collection:"Ready-made videos"};
async function run(opt={},payload=base){
 let handler,events=[];
 const record={id,user_id:uid,filmed:true,video_path:uid+"/reels/combo-test.webm",updated_at:version,...opt.row};
 const db={auth:{getUser:async()=>({data:{user:opt.signed===false?null:{id:uid}}})},rpc:async()=>({data:opt.admin!==false}),from(table){let filters={};const q={select(){return q},eq(k,v){filters[k]=v;return q},async maybeSingle(){events.push(["read",table,filters]);if(table==="video_plans")return {data:Object.entries(filters).every(([k,v])=>record[k]===v)?record:null};if(table==="shoot_list")return {data:{picture_path:"owner/p.jpg",scene:"legacy scene"}};return {data:{path:"old-sample.mp4"}}},async upsert(row){events.push(["upsert",row]);return {error:!!opt.failRow}}};return q;},storage:{from(bucket){return {async download(path){events.push(["download",bucket,path]);return {data:new Blob(["mock"],{type:"video/webm"})}},async upload(path,file,options){events.push(["upload",bucket,path,options]);return {error:null}},async remove(paths){events.push(["remove",bucket,paths]);return {}},getPublicUrl(){return {data:{publicUrl:"mock://sample"}}}}}}};
 const ctx={URL,Date,Request,Response,Blob,crypto:{randomUUID},createClient:()=>db,Deno:{env:{get:key=>key==="SUPABASE_URL"?"https://"+(opt.unknown?"unknown":opt.prod?"npomhoaxigydsxgqziwd":"bmxlqgnutzwjaphqxrak")+".supabase.co":"mock"},serve:f=>handler=f}};
 vm.runInNewContext(source,ctx);
 const response=await handler(new Request("https://example.test",{method:"POST",headers:{authorization:"Bearer mock","content-type":"application/json"},body:JSON.stringify(payload)}));return {status:response.status,result:await response.json(),events};
}
(async()=>{
 let r=await run();assert.equal(r.result.ok,true);assert.equal(r.events.find(x=>x[0]==="download")[1],"my-videos");let u=r.events.find(x=>x[0]==="upload");assert.equal(u[3].contentType,"video/webm");assert.equal(u[3].upsert,false);assert.match(u[2],/\.webm$/);let row=r.events.find(x=>x[0]==="upsert")[1];assert.equal(row.scene,null);assert.equal(row.look,base.look);assert.ok(r.events.every(x=>x[0]!=="remove"||x[1]==="samples"));assert.deepEqual(JSON.parse(JSON.stringify(r.events[0][2])),{id,user_id:uid,filmed:true});
 for(const [opt,payload,status] of [
  [{signed:false},base,401],[{admin:false},base,403],[{unknown:true},base,403],[{prod:true,admin:false},base,403],[{prod:true,row:{user_id:"other"}},base,400],
  [{row:{user_id:"other"}},base,400],[{row:{filmed:false}},base,400],[{row:{updated_at:"changed"}},base,400],
  [{row:{video_path:"other/reels/private.mp4"}},base,400],[{row:{video_path:uid+"/reels/../private.mp4"}},base,400],
  [{row:{video_path:uid+"/reels/file.exe"}},base,400],[{}, {...base,kind:"image"},400],
  [{},{...base,look:"Ready-made · Signature Lip Combo · cover"},400],[{},{...base,collection:"other"},400],
  [{},{...base,shoot_id:id},400],[{},{...base,expected_updated_at:""},400]
 ]){r=await run(opt,payload);assert.equal(r.status,status);assert.ok(!r.events.some(x=>["download","upload","upsert","remove"].includes(x[0])))}
 r=await run({prod:true});assert.equal(r.result.ok,true);assert.equal(r.events.find(x=>x[0]==="upsert")[1].scene,null);
 r=await run({failRow:true});assert.equal(r.result.ok,undefined);assert.ok(r.events.find(x=>x[0]==="remove")[2][0]!== "old-sample.mp4");
 r=await run({}, {shoot_id:id,kind:"image",look:"Legacy",collection:"Ready-made videos"});assert.equal(r.result.ok,true);assert.equal(r.events.find(x=>x[0]==="upsert")[1].scene,"legacy scene");
 // Minimal DOM and account-mocked UI, including action visibility and explicit confirmation.
 class N{constructor(t,c,txt){this.tag=t;this.textContent=txt||"";this.children=[];this.style={};this.isConnected=true;this.value="";}append(...xs){this.children.push(...xs)}set innerHTML(v){this.children=[]}setAttribute(){}focus(){}remove(){this.isConnected=false}}
 const walk=n=>[n,...n.children.flatMap(x=>x instanceof N?walk(x):[])],find=(n,t)=>walk(n).find(x=>x.textContent===t),body=new N("body"),list=new N("div"),plan={id,title:"My creative idea",video_path:uid+"/reels/combo-test.webm",updated_at:version};
 let consent=false,published=[],read=[],ctx;
 const sb={from(t){const q={select(){return q},eq(k,v){read.push([t,k,v]);return q},not(){return q},order(){return q},limit(){return q},maybeSingle:async()=>({data:plan}),then(fn){fn({data:t==="video_plans"?[plan]:[],error:null})}};return q;}};
 ctx={IS_LIVE:false,ccLeanOn:()=>true,canSample:false,me:{id:uid},sb,el:(...a)=>new N(...a),$:k=>k==="finList"?list:new N("div"),mcShortcuts(){},clipSrc(){},captionButton:()=>new N("button","","Caption"),readyLoad:async()=>{},document:{body},window:{READY:{list:[{id:"lip",t:"Lip Combo"},{id:"sig",t:"Signature Lip Combo"}]},confirm:()=>consent},setSample:async(...a)=>{published.push(a);return{ok:true}},toast(){},mkErr(e){throw Error(e)}};
 vm.createContext(ctx);vm.runInContext(html.slice(html.indexOf("async function sampleTemplatePicker"),html.indexOf("function sampleBtn"))+"\n"+html.slice(html.indexOf("async function loadFinished"),html.indexOf("async function loadEpisodes")),ctx);
 await ctx.loadFinished();assert.ok(!find(list,"Add as template sample"));
 ctx.canSample=true;ctx.IS_LIVE=true;await ctx.loadFinished();assert.ok(find(list,"Add as template sample"));
 ctx.IS_LIVE=false;await ctx.loadFinished();await find(list,"Add as template sample").onclick();
 const modal=body.children.at(-1),choose=walk(modal).find(x=>x.tag==="select");assert.ok(walk(modal).some(x=>x.tag==="video"));assert.equal(choose.value,"");choose.value="sig";choose.onchange();const publish=find(modal,"Publish sample");await publish.onclick();assert.equal(published.length,0);
 consent=true;ctx.me={id:"different"};await publish.onclick();assert.equal(published.length,0);ctx.me={id:uid};await publish.onclick();assert.deepEqual(published,[[id,"video",base.look,base.collection,version]]);assert.ok(read.some(x=>x[0]==="video_plans"&&x[1]==="user_id"&&x[2]===uid));
 console.log("PASS finished sample: admin/owner check, approved production and test only, separate template, no accidental publishing, stale version, no private scene, correct media type, legacy unchanged (mocked)");
})().catch(e=>{console.error(e);process.exitCode=1});
