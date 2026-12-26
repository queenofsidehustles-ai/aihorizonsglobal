"use strict";
// One real face per person (Dec 26 2026): who must wait, and when a lookalike is refused. No network, no cost. The eyes (the AI part) are tried live, separately.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{stripTypeScriptTypes}=require("node:module");
const root=path.join(__dirname,"../../supabase-functions/"),read=f=>fs.readFileSync(root+f,"utf8");
(async()=>{
  const {compared,readFaces,noCloseUp,names}=await import("data:text/javascript;base64,"+Buffer.from(stripTypeScriptTypes(read("_shared/faces.ts"),{mode:"strip"})).toString("base64"));
  let n=0; const side=(age,gray,weight)=>({age,gray,weight}), V=(l,r,score,why="Broader jaw on RIGHT.")=>compared("```json "+JSON.stringify({left:l,right:r,same_person:score,why})+"```","Malik"), is=(what,v,want,re)=>{ assert.equal(v.match,want,what+": "+JSON.stringify(v)); if(re) assert.match(v.text,re,what); if(want==="yes") assert.equal(v.text,""); n++; };
  // What the live tries really answered (Dec 26): true matches first, then the wrong Maliks, both rounds.
  is("same man, turned",V(side(35,"none","medium"),side(35,"none","medium"),88),"yes"); is("same man again",V(side(35,"none","medium"),side(35,"none","medium"),82),"yes"); is("Ann turned",V(side(25,"none","slim"),side(25,"none","slim"),94),"yes"); is("Ann in scene 7",V(side(25,"none","medium"),side(25,"none","medium"),68),"yes");
  for(const [k,q] of Object.entries({1:[72,65],2:[68,35],5:[25,78]})) for(const z of q) is("wrong Malik, scene "+k,V(side(38,"a little","slim"),side(43,"none","medium or heavy or muscular"),z),"no",/heavier or wider and the gray hair is gone/);
  is("scene 4",V(side(40,"a little","slim"),side(40,"none","slim"),35),"no",/gray hair is gone/); is("a low score alone only asks",V(side(40,"none","medium"),side(40,"none","medium"),30),"ask",/^Look closely at Malik: Broader jaw here\.$/); is("one sign alone only asks",V(side(40,"a little","slim"),side(40,"none","slim"),84),"ask");
  is("much younger",V(side(45,"none","slim"),side(33,"none","slim"),60),"no",/looks younger/); is("a little against a lot of gray is fine",V(side(40,"a little","slim"),side(40,"a lot","slim"),80),"yes"); is("half an answer says nothing",compared('{"left":{}}',"Malik"),"unseen"); is("no answer says nothing",compared("sorry","Malik"),"unseen");
  assert.deepEqual(readFaces('{"faces":[{"name":"malik","view":"Front","box":[10,20,200,300]},{"name":"Zed","view":"front","box":[1,1,99,99]},{"name":"Malik","view":"front","box":[5,5,6,6]},{"name":"Malik","box":[1,2]}]}',["Malik"]),[{name:"Malik",view:"front",box:[10,20,200,300]}]); assert.equal(readFaces("no",["Malik"]),null);
  const chars=[{name:"Malik Grant",face_path:null},{name:"June",face_path:"f"}];
  assert.deepEqual(noCloseUp([{name:"malik grant "},{name:"June"},{name:"The mover"}],chars),["malik grant "]); assert.equal(names(["A","B","C"]),"A, B and C");
  // Wired in: the studio and ChatGPT both wait, and her yes is the only way in.
  const st=read("studio-story/index.ts"),dc=read("dreamcast/index.ts");
  assert(st.indexOf("need_face: bare")<st.indexOf('launch(key, uid, "picture"')&&st.indexOf("need_face: bare")>0); assert.equal((dc.match(/faceFirst\(sr, chars, /g)||[]).length,2);
  const make=st.slice(st.indexOf('if (a.action === "face_make") {'),st.indexOf('const c = await settle(key, uid, "pack", spot, a, { character_id: cid }, { bucket')); assert(!/update\(\{ face_path/.test(make),"making one never sets the face"); assert(/link: \(\) => Promise\.resolve/.test(st));
  assert(/One unbroken shot/.test(st)&&/they never turn to show their face/.test(st));
  console.log("story_faces: "+n+" face verdicts and the wiring passed");
})().catch(e=>{console.error(e);process.exitCode=1});
