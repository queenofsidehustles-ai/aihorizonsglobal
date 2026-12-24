"use strict";
// The picture check's rules, on what the real test pictures of Dec 23 2026 showed. No provider calls. The eyes (the AI part) are tested live, separately.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),{stripTypeScriptTypes}=require("node:module");
const src=fs.readFileSync(path.join(__dirname,"../../supabase-functions/studio-make/agent.ts"),"utf8"),part=src.slice(src.indexOf("// ---- Director: is this shot's starting picture good enough to film?"));
let replies={},sent=[];const c={claude:async(k,sys,content,schema)=>{const p=schema.properties||{},w=p.person?"her":p.lower_edge?"lips":p.same_kind?"item":"again";sent.push({w,sys,content});let d=replies[w];if(Array.isArray(d))d=d.shift();return d?{ok:true,data:d,usage:{input_tokens:10,output_tokens:1}}:{ok:false,why:"down"};},clip:(t,n)=>typeof t==="string"?t.trim().slice(0,n):"",SECOND_LOOK:{},setTimeout:f=>f()};
vm.createContext(c);vm.runInContext(stripTypeScriptTypes(part,{mode:"strip"}).replace(/\bexport /g,"")+"\nthis.api={shotVerdict,misspelled,shotCheck};",c);const {shotVerdict,misspelled,shotCheck}=c.api;
const her=o=>({person:"same",body:"fine",body_note:"",view:"mouth_only",hands:"holding",finished:false,...o}),lips=o=>({look:"",lower_edge:"band",upper_edge:"band",middle:"color",shine:"dry",...o}),item=o=>({there:true,items:1,made_tip:"silver metal",real_tip:"silver metal",same_kind:"yes",kind_note:"",same_tip:"yes",made_word:"TLB",real_words:"TLB THE LIP BAR",...o});
const lip=(index,l={},g={},h={})=>shotVerdict({type:"lip",lips:index>0&&index<4,index},{her:her(index===4?{view:"face",hands:"empty",...h}:h),lips:lips(l),item:index>0&&index<4?item(g):null});
let n=0;const ok=(name,v,want,re)=>{assert.equal(v.match,want,name+": "+v.note);if(re)assert.match(v.note,re,name);n++;};
const bare={lower_edge:"same",upper_edge:"same",middle:"bare"};
ok("bare lips",lip(1,bare),true);ok("bare lips with a naturally dark upper lip, twice refused by mistake",lip(1,{...bare,upper_edge:"band"}),true);ok("opening picture: never refused for a natural lip",lip(0,{...bare,middle:"color"},{},{view:"wider"}),true);
ok("lined lips at the bare step",lip(1),false,/already have liner/);
ok("pencil in hand at the lipstick step",lip(2,{},{same_kind:"no"}),false,/wrong product/);ok("dark bullet instead of light caramel",lip(2,{},{same_tip:"no"}),false,/end of the product/);ok("thin liner",lip(2,{lower_edge:"line"}),false,/too thin/);ok("no liner",lip(2,{lower_edge:"same"}),false,/missing/);ok("good lipstick step, center still bare",lip(2,{middle:"bare"}),true);
ok("clear gloss tip where the real one is metal, once passed by mistake",lip(3,{},{same_tip:"no"}),false,/end of the product/);ok("scrambled brand name",lip(3,{},{made_word:"TBL"}),false,/spelled wrong/);ok("good gloss step",lip(3),true);ok("no color at the gloss step",lip(3,{middle:"bare"}),false,/lip color is missing/);
ok("a close-up that shows her whole face",lip(3,{},{},{view:"face"}),false,/too far away/);ok("two products",lip(3,{},{items:2}),false,/more than one/);ok("no product",lip(3,{},{there:false}),false,/gloss is missing/);
ok("good finished look",lip(4,{shine:"wet"}),true);ok("no gloss at the end",lip(4),false,/gloss is missing/);ok("another woman",lip(4,{shine:"wet"},{},{person:"different"}),false,/same person/);ok("still holding a tube at the end",lip(4,{shine:"wet"},{},{hands:"holding"}),false,/empty hands/);
ok("six fingers",lip(3,{},{},{body:"wrong",body_note:"six fingers"}),false,/six fingers/);
const other=(h={},g={})=>shotVerdict({type:"church"},{her:her({view:"wider",...h}),item:item(g)});ok("ordinary shot",other(),true);ok("ordinary shot already finished",other({finished:true}),false,/finished result/);ok("a bag of another shape",other({},{same_kind:"no",kind_note:"round, not square"}),false,/round, not square/);ok("a product turned out of sight",other({},{there:false,same_kind:"no"}),true);
// Nothing that matters gets a confident pass unless it was really seen. She is asked, and nothing is remade.
let a=0;const ask=(name,v,re)=>{assert.equal(v.match,true,name);assert.equal(v.sure,false,name+" must be her call");assert.match(v.note,re,name);assert.equal(v.fix,"");a++;},sure=(name,v)=>{assert(v.match&&v.sure,name+": "+v.note);a++;};
sure("bare lips, everything seen",lip(1,bare));sure("good lipstick step",lip(2,{middle:"bare"}));ask("gloss close-up: a wrong tip was passed twice",lip(3),/Check the gloss/);sure("ordinary shot",other());
ask("face not clear",other({person:"cannot_tell"}),/your character/);ask("hands not clear",lip(3,{},{},{body:"cannot_tell"}),/hands/);ask("product out of sight",other({},{there:false}),/your product/);ask("kind not clear",lip(3,{},{same_kind:"cannot_tell"}),/your product/);
ask("end of the product not shown in its photo",lip(3,{},{same_tip:"cannot_tell"}),/end of the gloss/);ask("name turned away",lip(2,{},{made_word:""}),/name on the product/);sure("a product with no name on it",lip(2,{},{made_word:"",real_words:""}));
ask("maybe a little liner at the bare step",lip(1,{...bare,lower_edge:"line"}),/still bare/);ask("liner only on the lower lip",lip(3,{upper_edge:"same"}),/upper lip/);ask("opening picture",lip(0,bare,{},{view:"wider"}),/products in this picture/);ask("finished look: colors are hers to judge",lip(4,{shine:"wet"}),/colors/);
ask("a product nobody compared",shotVerdict({type:"church",goods:1},{her:her({view:"wider"}),item:null}),/wasn't compared/);
// The real answers from the live try on 26 existing pictures. A bad picture must never pass by itself for something the check could not confirm.
const real=JSON.parse(fs.readFileSync(path.join(__dirname,"shot_check_seen.json"),"utf8")),tally={};
for(const x of real){const v=shotVerdict({type:"lip",lips:x.i>0&&x.i<4,index:x.i,goods:2},x.seen),now=v.match&&v.sure?"passed":"stopped for her";(tally[x.eye]??={})[now]=(tally[x.eye][now]||0)+1;if(process.env.SHOW)console.log(x.i,x.job,x.eye,"|",now,"|",v.note);}
assert.equal(real.length,26);assert.equal(tally.bad.passed||0,0,"no bad test picture passes by itself");console.log("26 real pictures, re-scored:",JSON.stringify(tally));
assert(!misspelled("TLB","TLB BEAUTY")&&!misspelled("","TLB")&&!misspelled("tlb.","TLB")&&!misspelled("STRAIGHT","TLB STRAIGHT FACTS")&&misspelled("SOFT KISSIS","SOFT KISSES"));
(async()=>{const o={who:"w",pic:"p",goods:[{name:"gloss",url:"g"},{name:"lip color",url:"c"}],type:"lip",lips:true,index:3,start:"Apply gloss",camera:""},run=async(r,x={})=>{replies=r;sent=[];return shotCheck("k",{...o,...x});},good={her:her(),lips:lips(),item:item()},urls=s=>s.content.filter(z=>z.type==="image").map(z=>z.source.url).join();
  let v=await run(good,{index:2});assert(v.match&&v.sure);assert.equal(sent.map(s=>s.w+":"+urls(s)).join(" "),"her:w,p lips:p item:p,g");assert.equal(v.usage.input_tokens,30); // a good picture costs three small looks, each with only the pictures it needs
  const typo={...good,item:item({made_word:"TBL"})};v=await run({...typo,again:{real:true}});assert(!v.match&&v.sure);assert.equal(sent.length,4);assert.equal(urls(sent[3]),"p,g");assert.equal(v.usage.input_tokens,40);
  v=await run({...typo,again:{real:false}});assert(!v.match&&!v.sure&&v.note,"when the two looks disagree she decides, and nothing is remade");
  v=await run(typo);assert(!v.sure);
  for(const k of ["her","lips","item"]){v=await run({...good,[k]:null});assert.equal(v.ok,false,"half a check is no check: "+k);}
  v=await run({...good,lips:[null,lips()]});assert(v.ok&&v.match,"one busy moment is tried again");assert.equal(sent.length,4);
  await run({her:her({view:"wider"})},{type:"church",lips:false,index:undefined,goods:[]});assert.equal(sent.length,1);
  await run({...good},{lips:false,index:4});assert.equal(sent.map(s=>s.w).slice(0,2).join(),"her,lips");
  console.log(n+" picture rules, "+a+" sure-or-ask rules and 10 check paths passed (no provider calls)");})().catch(e=>{console.error(e);process.exitCode=1;});
