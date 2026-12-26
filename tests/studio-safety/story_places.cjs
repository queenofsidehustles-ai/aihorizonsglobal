"use strict";
// Same place, same clothes: the matching behind Story Room pictures. No network, no cost.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{stripTypeScriptTypes}=require("node:module");
const file=path.join(__dirname,"../../supabase-functions/studio-story/places.ts");
(async()=>{
  const m=await import("data:text/javascript;base64,"+Buffer.from(stripTypeScriptTypes(fs.readFileSync(file,"utf8"),{mode:"strip"})).toString("base64"));
  const {placeMatch:P,pickRefs,unlabel}=m; let n=0; const is=(a,b,w)=>{ assert.equal(P(a,b),w,a+" / "+b); assert.equal(P(b,a),w,b+" / "+a); n++; };
  is("Front porch step, moving-day morning","Front porch step","same"); is("Front porch step","Front walk, below the steps","near");
  is("Marjorie’s dining room, late evening","Marjorie's dining room","same"); is("Rainy bus stop, night","Rainy bus stop","same"); is("Rooftop bar at night","Rooftop bar","same");
  is("Hallway outside apartment 3B","Hallway outside apartment 3B, facing Walt's door","same"); is("Efua's living room, late night","Efua's living room, next morning","same");
  is("Marjorie's dining room","Marjorie's living room",""); is("Marjorie's office","Marjorie's dining room",""); is("Ann's apartment kitchen, late night","Marjorie's dining room, late evening","");
  is("Open-plan office, night","Marjorie's office, next night",""); is("Ann's front porch","Marjorie's front porch",""); is("Hospital hallway","Hospital room",""); is("Kitchen","Bedroom",""); is("","Kitchen","");
  is("Ann's kitchen","Ann's bedroom",""); is("Church steps","Beach walk","");
  assert.equal(unlabel("a box marked MALIK, and Malik waits").includes("MALIK"),false); assert(unlabel("a box marked MALIK, and Malik waits").includes("Malik waits"));
  assert(!/Ann/.test(m.offCamera("Sale papers rest on the table. Ann remains offscreen beside the aisle. Natural skin."))&&!/Ann/.test(m.offCamera("cloth left on counter. Ann offscreen. Natural skin."))&&!/Malik|June/.test(m.offCamera("Face visible. Malik remains offscreen opposite June. Natural."))&&/^Ann stands looking off camera/.test(m.offCamera("Ann stands looking off camera, eyes wet.")));
  assert(!/EFUA/.test(m.offCamera("Ann stands looking off camera toward EFUA left of the table, eyes wet."))&&!/Malik/.test(m.offCamera("EFUA holds the page, looking toward Malik off camera right."))&&/Malik faces EFUA/.test(m.offCamera("Malik faces EFUA, anxious.")));
  assert(/waist/.test(m.closeness("SHOT: medium. x"))&&/waist/.test(m.closeness("SHOT: over the shoulder. x"))&&/shoulders/.test(m.closeness("SHOT: close-up. x"))&&m.closeness("SHOT: wide. x")===""&&m.closeness("no shot")==="");
  // The real Dec 25 episode: one porch, three names.
  const S=(k,place,who,extra={})=>({episode:1,n:k,place,who,picture_path:"p"+k,action:"",picture_prompt:"",...extra}), whoIn=s=>s.who;
  const ep=[S(1,"Front porch step, moving-day morning",["Ann","Malik"]),S(2,"Front porch step",["Ann","Malik"]),S(3,"Front walk, below the steps",["Malik","June"]),S(4,"Front porch step",["Ann","June"]),S(5,"Front porch step",["Ann","Malik"])];
  const at=k=>pickRefs(ep.slice(0,k-1),1,k,ep[k-1],whoIn);
  assert.equal(at(1).path,""); assert.equal(at(2).path,"p1"); assert.equal(at(2).near,false); assert.equal(at(2).shared,2);
  assert.equal(at(3).path,"p1"); assert.equal(at(3).near,true); assert.equal(at(4).path,"p1"); assert.equal(at(4).wear,"p3"); assert.deepEqual(at(4).wearWho,["June"]);
  // Somewhere new: the place is new, her clothes are not.
  const moved=pickRefs(ep,1,6,S(6,"Bus stop",["Ann"]),whoIn); assert.equal(moved.path,""); assert.equal(moved.wear,"p5");
  // The next day, a flashback or a new episode: new clothes.
  assert.equal(pickRefs(ep,1,6,S(6,"Bus stop, next day",["Ann"]),whoIn).wear,""); assert.equal(pickRefs(ep,1,6,S(6,"Bus stop",["Ann"],{action:"Five years ago, she waits"}),whoIn).wear,"");
  const next=pickRefs(ep,2,1,{...S(1,"Front porch step",["Ann"]),episode:2},whoIn); assert.equal(next.path,"p1"); assert.equal(next.newDay,true); assert.equal(next.wear,"");
  // The same spot always wins over one nearby.
  assert.equal(pickRefs([S(1,"Front walk",["Ann","Malik"]),S(2,"Front porch step",["June"])],1,3,S(3,"Front porch step",["Ann"]),whoIn).path,"p2");
  const f=m.faceLine("Malik Grant","A man in his early 40s with medium-dark skin, short black hair with a touch of gray at the temples, a lean build, and an understated professional style of button-down shirts, chinos, a lightweight coat, and polished loafers.");
  assert(/early 40s with medium-dark skin, short black hair/.test(f)&&/clean-shaven/.test(f)&&!/loafers|shirts|coat/.test(f),f);
  const w=m.faceLine("June","A woman in her late 50s with light brown skin and short dark hair streaked with grey. She is sturdy, in a navy quilted jacket."); assert(/late 50s/.test(w)&&!/clean-shaven|jacket/.test(w),w); assert(!/clean-shaven/.test(m.faceLine("Kofi","A man in his 30s, full beard"))); assert.equal(m.faceLine("X",""),"");
  console.log("story_places: "+n+" place pairs and the Dec 25 episode passed");
})().catch(e=>{console.error(e);process.exitCode=1});
