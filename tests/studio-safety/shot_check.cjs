"use strict";
// The picture check's rules, on what the real test pictures of Dec 23 2026 showed. No provider calls. The eyes (the AI part) are tested live, separately.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),{stripTypeScriptTypes}=require("node:module");
const src=fs.readFileSync(path.join(__dirname,"../../supabase-functions/studio-make/agent.ts"),"utf8"),part=src.slice(src.indexOf("// ---- Director: is this shot's starting picture good enough to film?"));
let replies=[],sent=[];const c={claude:async(...a)=>{sent.push(a);const d=replies.shift();return d?{ok:true,data:d,usage:{}}:{ok:false,why:"down"};},clip:(t,n)=>typeof t==="string"?t.trim().slice(0,n):"",SECOND_LOOK:{}};
vm.createContext(c);vm.runInContext(stripTypeScriptTypes(part,{mode:"strip"}).replace(/\bexport /g,"")+"\nthis.api={shotVerdict,misspelled,shotCheck,SEEN};",c);const {shotVerdict,misspelled,shotCheck,SEEN}=c.api;
const see=o=>({person:"same",body:"fine",body_note:"",view:"mouth_only",items:1,held:"gloss",held_note:"",held_match:"yes",tip:"same",letters:"TLB",real_letters:"TLB",liner:"wide",color:"on",gloss:"none",shade:"right",finished:false,...o});
const lip=(index,o={})=>shotVerdict({type:"lip",lips:index>0&&index<4,index,goods:2},see(o));
let n=0;const ok=(name,v,want,re)=>{assert.equal(v.match,want,name+": "+v.note);if(re)assert.match(v.note,re,name);n++;};
const L={held:"liner",liner:"none",color:"none",shade:"cannot_tell"},C={held:"color",color:"none"};
ok("bare lips with a naturally dark edge, twice refused by mistake",lip(1,L),true);ok("the same, with the edge read as a faint line",lip(1,{...L,liner:"thin"}),true);
ok("made-up lips at the bare step",lip(1,{...L,liner:"wide",color:"on"}),false,/already have makeup/);
ok("pencil in hand at the lipstick step",lip(2,{held:"liner"}),false,/wrong product/);ok("dark bullet instead of light caramel",lip(2,{...C,tip:"different"}),false,/end of the product/);ok("thin liner",lip(2,{...C,liner:"thin"}),false,/too thin/);ok("good lipstick step",lip(2,C),true);
ok("clear gloss tip where the real one is metal, once passed by mistake",lip(3,{tip:"different"}),false,/end of the product/);ok("scrambled brand name, once passed by mistake",lip(3,{letters:"TBL"}),false,/spelled wrong/);ok("good gloss step",lip(3),true);ok("lips plum instead of brown",lip(3,{shade:"wrong"}),false,/different color/);
ok("a close-up that shows her whole face again",lip(3,{view:"face"}),false,/too far away/);ok("two products",lip(3,{items:2}),false,/more than one/);
ok("good finished look",lip(4,{view:"face",held:"none",items:0,gloss:"wet"}),true);ok("no gloss at the end",lip(4,{view:"face",held:"none",items:0}),false,/gloss is missing/);ok("another woman",lip(4,{view:"face",held:"none",items:0,gloss:"wet",person:"different"}),false,/same person/);
ok("six fingers",lip(3,{body:"wrong",body_note:"six fingers"}),false,/six fingers/);
const other=o=>shotVerdict({type:"church",goods:1},see({view:"wider",held:"other",...o}));ok("ordinary shot",other({}),true);ok("ordinary shot already finished",other({finished:true}),false,/finished result/);assert.equal(other({person:"cannot_tell"}).sure,false);
assert(!misspelled("TLB","TLB BEAUTY")&&!misspelled("","TLB")&&!misspelled("tlb.","TLB")&&misspelled("SOFT KISSIS","SOFT KISSES"));assert.equal(SEEN.required.length,Object.keys(SEEN.properties).length);
(async()=>{const o={who:"w",pic:"p",goods:[{name:"gloss",url:"g"}],type:"lip",lips:true,index:3,start:"Apply gloss",camera:""},run=async(...r)=>{replies=r;sent=[];return shotCheck("k",o);};
  let v=await run(see());assert(v.match&&v.sure);assert.equal(sent.length,1); // a good picture costs one look
  v=await run(see({letters:"TBL"}),{real:true});assert(!v.match&&v.sure);assert.equal(sent.length,2);
  v=await run(see({letters:"TBL"}),{real:false});assert(!v.match&&!v.sure&&v.note,"when the two looks disagree she decides, and nothing is remade");
  v=await run(see({letters:"TBL"}));assert(!v.sure);v=await run();assert.equal(v.ok,false);
  console.log(n+" picture rules and 5 check paths passed (no provider calls)");})().catch(e=>{console.error(e);process.exitCode=1;});
