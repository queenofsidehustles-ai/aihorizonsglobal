"use strict";
// One real face per person (Dec 26 2026): who must wait, and when a lookalike is refused. No network, no cost. The eyes (the AI part) are tried live, separately.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{stripTypeScriptTypes}=require("node:module");
const root=path.join(__dirname,"../../supabase-functions/"),read=f=>fs.readFileSync(root+f,"utf8");
(async()=>{
  const {compared,readFaces,noCloseUp,names,faceIn,contradicts,angleBoard,reviewCurrent,worstMatch}=await import("data:text/javascript;base64,"+Buffer.from(stripTypeScriptTypes(read("_shared/faces.ts"),{mode:"strip"})).toString("base64"));
  let n=0;
  const base={age:42,gray:"a little",gray_location:"temples only",hair_length:"close cropped",hair_texture:"tight coils",face:"lean",weight:"slim"};
  const V=(l,r,score=90)=>compared(JSON.stringify({left:l,right:r,same_person:score}),"Malik");
  const is=(what,v,want,re)=>{assert.equal(v.match,want,what+": "+JSON.stringify(v));if(re)assert.match(v.text,re,what);n++;};
  // Synthetic structured responses, not evaluations by the picture model.
  is("match",V(base,base),"yes");
  // What the live look really read on Dec 26, both rounds: gray/where/length/texture/build/age.
  const R=x=>{const [gray,gray_location,hair_length,hair_texture,weight,age]=x.split("/");return {gray,gray_location,hair_length,hair_texture,weight,age:+age,face:"lean"}}, L=(w,a,b,want,sc=90)=>is(w,V(R(a),R(b),sc),want);
  L("Malik s1","none/none/close cropped/tight coils/medium/37","a lot/sides/medium/tight curls/medium/40","no"); L("Malik s1 again","none/none/short/tight curls/medium/38","a little/sides/medium/tight curls/medium/43","no");
  L("Malik s2 old","none/none/close cropped/tight coils/medium/35","a little/sides/short/tight curls/medium/40","no"); L("Malik s3","a little/sides/short/tight curls/medium/40","a lot/sides/medium/tight curls/medium/40","no");
  L("Malik s4","none/none/close cropped/tight curls/medium/38","a little/sides/short/tight curls/medium/40","no"); L("Malik s5","none/none/close cropped/tight curls/slim/38","a little/sides/medium/tight curls/medium/50","no");
  L("Malik s2 new","a little/sides/close cropped/tight curls/medium/40","a little/sides/short/tight curls/medium/40","yes"); L("his own angle","a little/sides/short/tight curls/medium/40","a little/sides/short/tight curls/medium/40","yes");
  L("June","a lot/widespread/medium/straight/medium/52","a lot/widespread/medium/wavy/medium/53","yes",88); L("June, longer too","a lot/widespread/short/straight/medium/50","a lot/widespread/medium/wavy/medium/50","yes",88);
  L("Ann","none/none/long/straight/slim/25","none/none/long/loose curls/slim/25","yes"); L("Ann, gray not clear","none/none/long/straight/slim/25","unknown/unknown/long/straight/slim/30","ask",85);
  is("much longer hair",V(base,{...base,hair_length:"medium"}),"ask",/longer hair/); is("more gray",V(base,{...base,gray:"a lot"}),"ask",/more gray/); is("older",V(base,{...base,age:52}),"ask",/older/); is("older and grayer",V(base,{...base,age:52,gray:"a lot"}),"no",/doesn't look like the real one: more gray hair and looks older/);
  is("straight against coils",V(base,{...base,hair_texture:"straight"}),"ask",/texture/); is("unknown hair",V(base,{...base,hair_length:"unknown"}),"ask");
  is("missing fields",V(base,{age:42,weight:"slim"}),"ask");
  is("low confidence",V(base,base,68),"ask");
  is("no response",compared("sorry","Malik"),"unseen");
  is("incomplete response",compared('{"left":{}}',"Malik"),"unseen");
  assert.equal(worstMatch("no","yes"),"no");assert.equal(worstMatch("yes","unseen"),"unseen");
  const refPath="u/closeup/a", board=refPath+"-angles-123";assert.equal(angleBoard({face_path:refPath,pack:{facehold_board:board}}),board);assert.equal(angleBoard({face_path:refPath+"2",pack:{facehold_board:board}}),null);
  assert(reviewCurrent("pic","v1",{path:"pic",version:"v1",approved:true}));assert(!reviewCurrent("pic","v2",{path:"pic",version:"v1",approved:true}));assert(!reviewCurrent("pic2","v1",{path:"pic",version:"v1",approved:true}));assert(!reviewCurrent("pic","v1",null));
  assert.deepEqual(readFaces('{"faces":[{"name":"Malik","view":"side","facing":"right","box":[10,20,200,300]}]}',["Malik"]),[{name:"Malik",view:"side",facing:"right",box:[10,20,200,300]}]);
  assert.deepEqual(readFaces('{"faces":[{"name":"malik","view":"Front","box":[10,20,200,300]},{"name":"Zed","view":"front","box":[1,1,99,99]},{"name":"Malik","view":"front","box":[5,5,6,6]},{"name":"Malik","box":[1,2]}]}',["Malik"]),[{name:"Malik",view:"front",box:[10,20,200,300]}]); assert.equal(readFaces("no",["Malik"]),null);
  { const {needsLook,lookedAt,fixPrompt}=await import("data:text/javascript;base64,"+Buffer.from(stripTypeScriptTypes(read("_shared/faces.ts"),{mode:"strip"})).toString("base64")+"#2");
    const who=["Malik Grant","June"], ok=(name,match="yes",x={})=>({name,match,ok:true,text:"",...x}), W=(c,p="a")=>needsLook(c,p,who).map(q=>q.name+":"+q.why);
    assert.deepEqual(W(null),["Malik Grant:unchecked","June:unchecked"]); assert.deepEqual(W({path:"a",samples:[ok("Malik Grant"),ok("June")]}),[]); assert.deepEqual(W({path:"old",samples:[ok("Malik Grant"),ok("June")]}),["Malik Grant:unchecked","June:unchecked"],"a check of another picture never counts");
    assert.deepEqual(W({path:"a",samples:[ok("Malik Grant","no",{text:"no"}),ok("June","ask",{text:"look"})]}),["Malik Grant:no","June:unsure"]); assert.deepEqual(W({path:"a",samples:[ok("Malik Grant","unseen",{ok:false})],problems:[{text:"June isn't in this picture."}]}),["Malik Grant:unchecked","June:no"]);
    assert.deepEqual(W({path:"a",samples:[ok("Malik Grant"),ok("Malik Grant","no"),ok("June")]}),["Malik Grant:no"],"a good look never hides a bad one"); assert.deepEqual(needsLook({path:"",samples:[]},"",who).length,2);
    const need=needsLook(null,"a",who); assert.equal(lookedAt(need,{approved:true}).length,2,"yes to all is not a yes by name"); assert.deepEqual(lookedAt(need,{people:["malik grant"]}).map(q=>q.name),["June"]); assert.equal(lookedAt(need,{people:who}).length,0);
    for(const p of ["hair","face","both"]) for(const nm of ["Ann","June"]) { const x=fixPrompt(nm,p); assert(!/Malik/.test(x)&&x.includes(nm)); } assert(/Change only June's hair so/.test(fixPrompt("June","hair")));
    const st=read("studio-story/index.ts"), film=st.slice(st.indexOf('if (a.action === "film") {')), fix=st.slice(st.indexOf('if (a.action === "fix_start" ||'),st.indexOf('if (a.action === "film_ready")'));
    assert(film.indexOf("need_people: need")>0&&film.indexOf("need_people: need")<film.indexOf('launch(key, uid, "film"')); assert(!/picture_path: path, picture_check/.test(fix)&&/update\(\{ picture_check: \{ before \} \}\)/.test(fix),"the way back is written after the picture, or the database clears it"); assert(!/upsert: true/.test(fix)&&!/angleBoard/.test(fix)); assert(fix.indexOf("clearFace(ch.face_path)")<fix.indexOf("launch(")&&fix.indexOf("if (!current) return out(CHANGED);\n    const { data: ch }")>0);
    assert(/picture_path: path, picture_check: null/.test(read("dreamcast/index.ts"))&&/picture_path: path, picture_check: null/.test(read("studio-make/index.ts"))); n+=20; }
  const chars=[{name:"Malik Grant",face_path:null},{name:"June",face_path:"u/closeup/f"},{name:"Ruth",face_path:"u/tryon/r"}];
  assert.deepEqual(noCloseUp([{name:"malik grant "},{name:"June"},{name:"The mover"},{name:"Ruth"}],chars),["malik grant ","Ruth"]); assert.equal(names(["A","B","C"]),"A, B and C");
  // Dec 26, the test that failed: June's jacket was drawn on Ann, June was left out, and the check said Ann looked older AND wasn't there.
  const {dress}=await import("data:text/javascript;base64,"+Buffer.from(stripTypeScriptTypes(read("studio-story/places.ts"),{mode:"strip"})).toString("base64"));
  const p2="Malik wears a light blue button-down shirt, tan lightweight coat, olive chinos, and brown loafers; the manila envelope rests against his chest. Ann wears a brown-mauve matching zip athleisure outfit and gold hoop earrings, holding the first letter. June, in a navy quilted jacket, sensible shoes, reading glasses on a chain, stands beside Ann with the letter.";
  assert.equal(dress("June",[p2]),"a navy quilted jacket, sensible shoes, reading glasses on a chain"); assert.equal(dress("Ann",[p2]),"a brown-mauve matching zip athleisure outfit and gold hoop earrings"); assert.match(dress("Malik Grant",[p2]),/^a light blue .* brown loafers$/);
  assert.equal(dress("Ann",["Ann smiles at him.",p2]),dress("Ann",[p2]),"clothes this scene forgot come from the one before"); assert.equal(dress("Ann",["Ann stands in the kitchen."]),""); assert.equal(dress("Joe",[p2]),"");
  assert(contradicts("Ann is absent, so the letter is not held between Ann and Malik.",["Ann","Malik Grant"])); assert(!contradicts("June is not visible in the new picture.",["Ann","Malik Grant"])); assert(!contradicts("Ann wears black instead of brown-mauve.",["Ann"])); assert(!contradicts("The envelope is missing.",["Ann"]));
  assert.deepEqual(readFaces('{"faces":[{"name":"Ann","view":"turned","box":[600,300,700,400]},{"name":"June","view":"turned","box":[602,301,699,402]},{"name":"Malik","view":"side","box":[300,200,400,300]},{"name":"Malik","view":"side","box":[10,20,100,100]}]}',["Ann","June","Malik"],true).map(f=>f.name),["Ann","Malik"],"one head is one person");
  assert.equal(faceIn('{"face":"yes","people":1,"box":[250,150,750,800]}'),true); assert.equal(faceIn('{"face":"no","people":0,"box":[],"why":"shoes"}'),false); assert.equal(faceIn('{"face":"yes","people":1,"box":[450,100,550,200]}'),false,"a tiny face is not a close-up"); assert.equal(faceIn('{"face":"yes","people":2,"box":[250,150,750,800]}'),false); assert.equal(faceIn("sorry"),null);
  { const st=read("studio-story/index.ts"), mk=st.slice(st.indexOf('if (a.action === "face_make") {')); assert(mk.indexOf("await notFace(a.crop")>0&&mk.indexOf("await notFace(a.crop")<mk.indexOf("await launch("),"the cut-out is looked at before it is paid for"); assert(st.indexOf("need_hd: true")>0&&st.indexOf("need_hd: true")<st.indexOf('launch(key, uid, "picture"')); assert(/saved\?\.face_path && !face\) return out/.test(st),"never drawn without the real face"); }
  { const st=read("studio-story/index.ts"), c=st.slice(st.indexOf('if (a.action === "faces_compare") {'),st.indexOf("// ---- One real face per character. Nothing")); assert(/match !== "unseen" \? g : await once\(q\)/.test(c),"an unreadable answer is asked again"); assert(/!unseen.length/.test(c)&&/people.every\(q=>q.match==="yes"\)/.test(c),"and never counts as a pass"); }
  // Wired in: the studio and ChatGPT both wait, and her yes is the only way in.
  const st=read("studio-story/index.ts"),dc=read("dreamcast/index.ts");
  assert(st.indexOf("need_face: bare")<st.indexOf('launch(key, uid, "picture"')&&st.indexOf("need_face: bare")>0); assert.equal((dc.match(/faceFirst\(sr, chars, /g)||[]).length,2);
  const make=st.slice(st.indexOf('if (a.action === "face_make") {'),st.indexOf('const c = await settle(key, uid, "pack", spot, a, { character_id: cid }, { bucket')); assert(!/update\(\{ face_path/.test(make),"making one never sets the face"); assert(/link: \(\) => Promise\.resolve/.test(st));
  assert(/One unbroken shot/.test(st)&&/they never turn to show their face/.test(st));
  const film=st.slice(st.indexOf('if (a.action === "film")'),st.indexOf('if (a.action === "film_check")'));assert(film.indexOf("await going")<film.indexOf("reviewCurrent")&&film.indexOf("reviewCurrent")<film.indexOf("await launch"));assert(film.includes("!realFaces && a.link"));assert(st.includes("length < (isClip?2:1)"));assert(st.includes("expected.length > 0 && people.length > 0"));assert(st.includes("picture_check: null"));const page=fs.readFileSync(path.join(__dirname,"../../hq/index.html"),"utf8");assert(page.includes("for(let i=0;i<frames.length;i++)"));assert(page.includes("face_review:reviews[s.n]"));assert(page.includes("asset_version:asset.updated_at"));
  // Execute the actual angle selection with fake canvases (no model or network).
  const vm=require("node:vm"), a=page.indexOf("const fcSee="), b=page.indexOf("async function fcPair",a), calls=[];
  const ctx={clearFace:c=>!!c.face_path,shootUrl:async p=>p,srImg:async p=>({naturalWidth:300,naturalHeight:100,path:p}),fcCut:im=>im,document:{createElement:()=>({getContext:()=>({drawImage:(...args)=>calls.push(args)})})}};
  vm.createContext(ctx);vm.runInContext(page.slice(a,b)+";globalThis.ref=fcRef;globalThis.see=fcSee;",ctx);
  assert(ctx.see({view:"side"}));assert(!ctx.see({view:"back"}));
  const c={face_path:refPath,pack:{facehold_board:board}};assert((await ctx.ref(c,{view:"side",facing:"right"})).exact);assert.equal(calls.at(-1)[1],100);
  assert((await ctx.ref(c,{view:"side",facing:"left"})).exact);assert.equal(calls.at(-1)[1],200);
  assert((await ctx.ref(c,{view:"turned",facing:"right"})).exact);assert.equal(calls.at(-1)[1],0);
  assert((await ctx.ref(c,{view:"turned",facing:"left"})).exact);assert(!(await ctx.ref({face_path:refPath+"new",pack:c.pack},{view:"side",facing:"left"})).exact);
  { const m=/const path = \(job: string\) => `([^`]+)`/.exec(st); assert(m,"a new picture gets its own name"); const name=m[1].replace("${uid}","u".repeat(36)).replace("${job}","j".repeat(36)); assert(m[1].includes("${job}")&&name.length<=80,"a picture's name stays short enough for the video maker"); assert(st.includes("if (shot.length > 90)")); }
  console.log("story_faces: "+n+" face verdicts and the wiring passed");
})().catch(e=>{console.error(e);process.exitCode=1});
