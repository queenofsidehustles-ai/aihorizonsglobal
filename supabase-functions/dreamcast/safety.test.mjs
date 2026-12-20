// Run offline with Node 24: node safety.test.mjs
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const source = readFileSync(new URL('./index.ts', import.meta.url), 'utf8');
stripTypeScriptTypes(source);
function block(first, last) {
  const i = source.indexOf(first), j = source.indexOf(last, i + 1);
  assert.ok(i >= 0 && j > i, first);
  return source.slice(i,j);
}
const id = '11111111-1111-1111-1111-111111111111';
const actor = {id:'star',name:'Alex',lock:'Short hair.'};
const row = {id, title:'Journal', character_id:'star', kit:{
  look:'casual',set:'kitchen',shots:[3,3.5,3,3,1.5,1].map(n=>['Write',n,'Close','Write'])}};
let reads = 0, writes = 0, fail = false;
const db = {from(table){
  assert.equal(table,'shoot_list');
  const filters = {};
  return {select(){return this},eq(k,v){filters[k]=v;return this},
    async maybeSingle(){
      assert.equal(filters.user_id,'member');
      assert.equal(filters.id,id);
      reads++;
      return {data:row};
    }};
}};
const ctx = vm.createContext({db, URL, AbortSignal, Uint8Array,
  Deno:{env:{get:()=>undefined}}, isOwner:async()=>false,
  savePlan:async(uid,plan)=>{
    assert.equal(uid,'member');
    assert.match(plan.packet,/explicit approval/);
    writes++;
    return !fail;
  }});
const code = [
  block('const R = { readOnlyHint', '\n];') + '\n];',
  block('const STRICT =','const STRICT_NOTE'),
  block('const UUID =',';')+';',
  block('function ownedPath', 'async function callTool'),
  block('const CLOTHES =', 'async function savePlan'),
  'async function run(a,chars,uid){switch("reel_kit"){',
  block('case "reel_kit":','case "studio_request":'),
  '}}',
  'globalThis.api = {TOOLS,run,ownedPath,grabPicture,reelPlan};'
].join('\n');
vm.runInContext(stripTypeScriptTypes(code),ctx);
const {TOOLS,run,ownedPath,grabPicture,reelPlan} = ctx.api;
for(const [name,fields] of Object.entries({my_story_brief:['write','series_id'],my_shoot_list:['id','start'],reel_kit:['save'],my_characters:['offset','search']})){
  const props = TOOLS.find(t=>t.name===name).inputSchema.properties;
  for(const field of fields) assert.ok(props[field],name+' '+field);
}
for(const step of ['storyboard','picture','move']){
  const result = await run({id,step},[actor],'member');
  assert.match(result,/^PREVIEW ONLY/);
  assert.doesNotMatch(result,/DIRECTOR PACKET:|save_shoot_picture/);
}
assert.equal(writes,0);
assert.equal(reads,3);
const move = reelPlan(row,row.kit,actor,'move');
const lengths = [...move.split("CLIP PROMPTS:").at(-1).matchAll(/CLIP [A-Z] \(([\d.]+) seconds/g)].map(m=>Number(m[1]));
assert.deepEqual(lengths,[6.5,7.5,1]);
assert.equal(lengths.reduce((a,b)=>a+b),15);
assert.match(await run({id,step:'move',save:true},[actor],'member'),/Saved in Ready/);
fail=true;
assert.match(await run({id,step:'move',save:true},[actor],'member'),/save failed/);
assert.equal(writes,2);
assert.equal(ownedPath('member','member/photo'),'member/photo');
for(const path of ['other/photo','member/../photo','member/%2e%2e/photo']) assert.equal(ownedPath('member',path),null);
let calls = 0;
ctx.fetch = async (url,options)=>{
  calls++;
  assert.equal(options.redirect,'error');
  const data = new Uint8Array(1024);
  data.set([255,216,255]);
  return new Response(data);
};
assert.equal(await grabPicture({download_url:'https://example.org/photo'}),null);
assert.equal(calls,0);
const file = {download_url:'https://files.oaiusercontent.com/photo'};
assert.equal(await grabPicture(file,1000),null);
assert.equal((await grabPicture(file)).type,'image/jpeg');
assert.equal(calls,2);
// Exercise payment selection without loading a key or invoking a provider.
const guard = vm.runInNewContext(stripTypeScriptTypes(
  'async (a,credOn,db)=>{const kind="board",uid="member",left=0,json=x=>x;'+
  block('const PAY = a.key', 'if (PAY) a.key = HOST;')+
  'return PAY;}'
));
const denied = {rpc:async()=>({data:false})};
assert.ok((await guard({},true,denied)).error);
assert.ok((await guard({pay:'credits'},false,denied)).error);
assert.equal(await guard({pay:'credits'},true,denied),true);
assert.equal((await guard({preview:true},true,{})).preview,true);
assert.equal(await guard({},true,{rpc:async()=>({data:true})}),false);
assert.doesNotMatch(block('case "product_video":','case "video_prompt":'),/\.update\(/);
console.log('Passed offline schema, reel, approval, storage and attachment checks.');
