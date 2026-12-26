"use strict";
// One real face per person (Dec 26 2026): who must wait, and when a lookalike is refused. No network, no cost. The eyes (the AI part) are tried live, separately.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{stripTypeScriptTypes}=require("node:module");
const root=path.join(__dirname,"../../supabase-functions/"),read=f=>fs.readFileSync(root+f,"utf8");
(async()=>{
  const {faceVerdict:V,noCloseUp,names}=await import("data:text/javascript;base64,"+Buffer.from(stripTypeScriptTypes(read("_shared/faces.ts"),{mode:"strip"})).toString("base64"));
  const real={age:43,gray:"a little"},base={name:"Malik",seen:"clear",now:{age:42,gray:"a little"},real,face_shape:"same",jaw_and_cheeks:"same",build:"same",eyes_nose_lips:"same",skin_tone:"same",hair_texture:"same",beard:"same",why:""};
  let n=0; const is=(what,over,want)=>{ const v=V({...base,...over},"Malik Grant"); assert.equal(v.match,want,what+": "+v.text); if(want==="no") assert(v.text.length>8,what); n++; };
  is("same man",{},"yes"); is("one small difference",{face_shape:"slightly"},"yes"); is("two small differences together",{face_shape:"slightly",jaw_and_cheeks:"slightly"},"no");
  is("wider face",{face_shape:"different"},"no"); is("gray hair gone",{now:{age:42,gray:"none"}},"no"); is("gray hair added",{real:{age:43,gray:"none"}},"no"); is("a little more gray",{now:{age:42,gray:"a lot"}},"yes");
  is("ten years younger",{now:{age:32,gray:"a little"}},"no"); is("a few years off",{now:{age:38,gray:"a little"}},"yes"); is("thicker neck",{build:"different"},"no");
  is("back of the head",{seen:"hidden",face_shape:"different"},"unseen"); is("not there",{seen:"missing"},"missing"); is("too far to be sure",{seen:"far",now:{age:42,gray:"none"},face_shape:"slightly",build:"slightly"},"yes"); is("far, but clearly wrong",{seen:"far",build:"different"},"no");
  is("a form with holes never refuses by itself",{now:null,real:undefined,face_shape:undefined,jaw_and_cheeks:undefined},"yes");
  assert.equal(V({...base,why:"Malik's face is wider and his gray hair is gone.",face_shape:"different"},"Malik").text,"Malik's face is wider and his gray hair is gone.");
  const chars=[{name:"Malik Grant",face_path:null},{name:"June",face_path:"f"}];
  assert.deepEqual(noCloseUp([{name:"malik grant "},{name:"June"},{name:"The mover"}],chars),["malik grant "]); assert.equal(names(["A","B","C"]),"A, B and C");
  // Wired in: the studio and ChatGPT both wait, and her yes is the only way in.
  const st=read("studio-story/index.ts"),dc=read("dreamcast/index.ts");
  assert(st.indexOf("need_face: bare")<st.indexOf('launch(key, uid, "picture"')&&st.indexOf("need_face: bare")>0); assert.equal((dc.match(/faceFirst\(sr, chars, /g)||[]).length,2);
  const make=st.slice(st.indexOf('if (a.action === "face_make") {'),st.indexOf('const c = await settle(key, uid, "pack", spot, a, { character_id: cid }, { bucket')); assert(!/update\(\{ face_path/.test(make),"making one never sets the face"); assert(/link: \(\) => Promise\.resolve/.test(st));
  assert(/One unbroken shot/.test(st)&&/they never turn to show their face/.test(st));
  console.log("story_faces: "+n+" face verdicts and the wiring passed");
})().catch(e=>{console.error(e);process.exitCode=1});
