// Offline test for the two routes into a Studio product shoot.
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';

const src = readFileSync(new URL('index.ts', import.meta.url), 'utf8');
const start = src.indexOf('if (!a.from_studio)', src.indexOf('case "product_video":'));
const end = src.indexOf('const name = ((a.product', start);
assert.ok(start > 0 && end > start);
const route = runInNewContext(stripTypeScriptTypes(
  'async (a,db,chars)=>{const uid="member",callTool=(_,args)=>args;' + src.slice(start,end) + '}'
));
const selection = {id:'pick',payload:{character_id:'chosen',style:'Presenter',product:'Sample'}};
for (const followUp of [false,true]) {
  const db = {from(table) {
    assert.equal(table,'studio_requests');
    return {
      select(){return this}, eq(k,v){if(k==='user_id')assert.equal(v,'member'); return this},
      gte(){return this}, order(){return this}, update(){return this},
      maybeSingle(){return {data:{id:'pick'}}},
      limit(){return {data:[selection]}}
    };
  }};
  const args = {product:'Sample',style:'Guess',character:'Wrong', scene:followUp?'Kitchen':''};
  const result = await route(args,db,[{id:'chosen',name:'Selected'}]);
  assert.equal(result.character,'Selected');
  assert.equal(result.style,'Presenter');
  assert.equal(result.from_studio,true);
}
