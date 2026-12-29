"use strict";
// The Lip Combo template on the live site: closed until its switch is on, and only ever the lip combo recipe. No network.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),{stripTypeScriptTypes}=require("node:module");
const src=fs.readFileSync(path.resolve(__dirname,"../../supabase-functions/studio-make/index.ts"),"utf8");
const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert(i>0&&j>i,a);return src.slice(i,j);};
const gate=cut('if (typeof a.action === "string" && a.action.startsWith("director_"))','return await director(a,'),en=/enabled: (!testDb \? lips : [^\n]*?=== true), out/.exec(src)[1],fn=cut("async function lipComboOn","Deno.serve(");
const c={URL};vm.createContext(c);vm.runInContext(stripTypeScriptTypes(fn+"async function gate(a,o){const URL_=o.url,cronKey=o.cron,db=o.db,Deno={env:{get:()=>o.env}},out=(d,s=200)=>({...d,http:s});"+gate+"return {go:true,enabled:"+en+"};}}",{mode:"strip"})+";this.gate=gate;",c);
const live="https://npomhoaxigydsxgqziwd.supabase.co",test="https://bmxlqgnutzwjaphqxrak.supabase.co";
const db=(v,error)=>({from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:v===undefined?null:{lip_combo_on:v},error})})})})});
(async()=>{
  const g=(a,o)=>c.gate(a,o),q={action:"director_quote",recipe:"combo",type:"lip"};
  for(const d of [db(false),db(undefined),db(true,{message:"no such column"}),db("true")]){
    const x=await g({action:"director_capability"},{url:live,db:d});assert.equal(x.open,false);assert.equal(x.http,200);
    assert.equal((await g(q,{url:live,db:d})).http,403);
    assert.equal((await g({action:"director_next"},{url:live,db:d,env:"true"})).enabled,false,"the test switch never opens the live site");
  }
  assert.equal((await g(q,{url:live,db:db(true)})).enabled,true);
  for(const bad of [{...q,recipe:undefined},{...q,type:"cooking"},{...q,recipe:"other"}])assert.equal((await g(bad,{url:live,db:db(true)})).http,403,"only the lip combo recipe");
  assert.equal((await g(q,{url:live,db:db(true),cron:true})).http,403);
  assert.equal((await g({...q,recipe:undefined},{url:test,db:db(true)})).enabled,false);assert.equal((await g(q,{url:test,db:db(false),env:"true"})).enabled,true);
  console.log("PASS live switch: closed by default, lip combo only, test site unchanged");
})().catch(e=>{console.error("FAIL",e);process.exitCode=1;});
