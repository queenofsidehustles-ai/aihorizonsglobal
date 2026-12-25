// The ChatGPT trip: her places (The Scene Architect), all pictures at once, the cast page, who stars. The real function with a pretend database and storage.
// Nothing is drawn here and ChatGPT isn't used, so this checks our side only.
const fs=require("fs"),os=require("os"),path=require("path"),assert=require("assert"),{execSync}=require("child_process");
const root=path.join(__dirname,"../.."),dir=fs.mkdtempSync(path.join(os.tmpdir(),"dc-")),fn=path.join(root,"supabase-functions/dreamcast");
fs.writeFileSync(dir+"/sb.js",`export const createClient=()=>({storage:{from:b=>({upload:async p=>{globalThis.UP.push(p);return{error:null}},remove:async()=>({}),createSignedUrl:async()=>({data:null})})},auth:{admin:{getUserById:async()=>({data:null})}},rpc:async()=>({data:null}),
from:t=>{const f=[];let up=null,ins=null,lim=0;const rows=()=>(globalThis.DB[t]=globalThis.DB[t]||[]);const run=()=>{if(ins){rows().push(...[].concat(ins).map(x=>({night_path:null,reverse_path:null,...x})));return[].concat(ins)}let h=rows().filter(x=>f.every(([k,v,n])=>n?x[k]==null:x[k]===v));if(up)h.forEach(x=>Object.assign(x,up));h=h.slice().sort((a,b)=>(a.n||0)-(b.n||0));return lim?h.slice(0,lim):h};
const q=new Proxy({},{get:(_,k)=>k==="eq"?(a,b)=>{f.push([a,b]);return q}:k==="is"?(a)=>{f.push([a,null,1]);return q}:k==="update"?o=>{up=o;return q}:k==="insert"?o=>{ins=o;return q}:k==="limit"?n=>{lim=n;return q}:k==="then"?r=>r({data:run(),error:null}):k==="maybeSingle"||k==="single"?async()=>({data:run()[0]||null,error:null}):()=>q});return q}})`);
fs.writeFileSync(dir+"/x.js","export const decode=()=>({});export default {}");
const tmp=fn+"/_trip.ts"; fs.writeFileSync(tmp,fs.readFileSync(fn+"/index.ts","utf8").replace(/^async function callTool/m,"(globalThis as any).CT=(...a:any)=>(callTool as any)(...a);(globalThis as any).TL=()=>TOOLS;\n$&"));
try{ execSync(`npx --yes esbuild ${tmp} --bundle --format=esm --platform=node --outfile=${dir}/o.mjs --alias:jsr:@supabase/supabase-js@2=${dir}/sb.js --alias:npm:fast-png@6.2.0=${dir}/x.js --alias:npm:jpeg-js@0.4.4=${dir}/x.js --log-level=error`,{stdio:"inherit"}); } finally { fs.unlinkSync(tmp); }
let n=0; const t=(name,ok,info)=>{ assert(ok,name+(info?"\n"+String(info).slice(0,1500):"")); n++; };
(async()=>{
  global.Deno={env:{get:()=>"x"},serve:()=>{}}; global.UP=[]; await import(dir+"/o.mjs");
  const id="11111111-1111-4111-8111-111111111111",png=new Uint8Array(2000); png.set([137,80,78,71,13,10,26,10]);
  global.fetch=async u=>String(u).includes("bad")?new Response("",{status:404}):new Response(png,{status:200});
  const pic=(x="ok")=>({download_url:"https://files.oaiusercontent.com/"+x,file_id:x}), CT=(a,b,c=chars)=>global.CT(a,b,c,"u");
  const look="A tall woman with warm brown skin, short curls and a scar.",chars=["Rose","Joy","Ann"].map((name,i)=>({id:"c"+i,name,lock:look,status:"kept"}));
  const fresh=()=>{ global.UP=[]; global.DB={story_series:[{id,user_id:"u",status:"written",title:"The Shop",logline:"L",story:"S",choices:{genre:["Drama"],look:"Realistic",place:"Leeds"},cast_list:[{name:"Rose",look:"x"}],episodes:[{n:1,title:"One"}]}],story_sets:[],
    story_scenes:[["The Kitchen","Rose"],["The Shop","Rose"],["the kitchen (night)","Rose"],["The Shop","Rose"],["The Shop","Rose"]].map(([place,who],i)=>({id:"s"+i,series_id:id,user_id:"u",episode:1,n:i+1,place,who,line:"",action:"acts",picture_prompt:"PIC"+(i+1),picture_path:null}))}; };
  fresh();
  let r=await CT("episode_pictures",{series:"The Shop",episode:1}); t("rooms come before scenes",r.includes("make_locations"),r);
  r=await CT("make_locations",{series:"The Shop",episode:1});
  t("each place once, however it was typed",(r.match(/^PLACE \d:/gm)||[]).length===2,r);
  t("the Scene Architect's card: layout, landmarks, materials, light, props, camera",["layout:","landmarks: 3 to 5","materials:","lighting:","props:","camera:"].every(x=>r.includes(x)));
  t("empty rooms, separate pictures",r.includes("No people at all")&&r.includes("never one collage"));
  const card={layout:"Door left, window back.",landmarks:["blue stove"],materials:"Oak.",lighting:"Morning, from the left.",props:["cup"],camera:"the window wall"};
  r=await CT("save_locations",{series_id:id,places:[{place:"The Kitchen",...card},{place:"The Shop",...card}],pictures:[pic()]}); t("counts must match, or nothing is saved",r.startsWith("NOTHING IS SAVED")&&!DB.story_sets.length);
  r=await CT("save_locations",{series_id:id,places:[{place:"The Kitchen",...card},{place:"Mars",...card},{place:"The Shop",...card}],pictures:[pic(),pic(),pic("bad")]});
  t("says what was saved and what was not",r.includes("Saved ✓ In her Story Room: The Kitchen.")&&/NOT saved:.*Mars.*The Shop/.test(r)&&DB.story_sets.length===1,r);
  t("the card is kept in words",DB.story_sets[0].card_text.includes("blue stove")&&DB.story_sets[0].card_text.includes("camera usually faces")&&DB.story_sets[0].picture_path);
  { const keep=JSON.stringify(DB); DB.story_scenes[1].place="Office, night"; const q=await CT("save_locations",{series_id:id,places:[{place:"Office, night",view:"night",...card},{place:"The Shop",view:"reverse",...card}],pictures:[pic(),pic()]}); const o=DB.story_sets.find(z=>z.place==="Office, night");
    t("a place that only happens at night saves as the place itself",o&&o.picture_path&&!o.night_path&&q.includes("Saved ✓ In her Story Room: Office, night."),q); t("the other side still needs the room first",q.includes("The Shop (make the place itself first)"),q); global.DB=JSON.parse(keep); }
  const was=DB.story_sets[0].picture_path; r=await CT("save_locations",{series_id:id,places:[{place:"the kitchen",...card}],pictures:[pic()]}); t("a place she has is not written over",DB.story_sets[0].picture_path===was&&r.includes("NOTHING IS SAVED"),r);
  await CT("save_locations",{series_id:id,places:[{place:"The Kitchen",view:"night"}],pictures:[pic()]}); t("night version sits beside it",DB.story_sets[0].night_path&&DB.story_sets[0].picture_path===was&&DB.story_sets[0].card_text.includes("blue stove"));
  r=await CT("make_locations",{series:"The Shop",place:"kitchen",view:"reverse"}); t("other side of the room keeps the card",r.includes("opposite side")&&r.includes("blue stove"),r);
  r=await CT("make_locations",{series:"The Shop",place:"kitchen",view:"fix",change:"remove the chair"}); t("one small fix, nothing else",r.includes("changing only this: remove the chair")&&r.includes("Everything else stays exactly the same"));
  await CT("save_locations",{series_id:id,places:[{place:"The Kitchen"}],pictures:[pic()],replace:true}); t("a changed room drops its old views and keeps its card",DB.story_sets[0].picture_path!==was&&DB.story_sets[0].night_path===null&&DB.story_sets[0].card_text.includes("blue stove"));
  r=await CT("save_locations",{series_id:id,places:[{place:"The Kitchen",...card}],pictures:[pic()]},chars.map(c=>c)); 
  global.DB.story_series[0].user_id="someone"; r=await CT("save_locations",{series_id:id,places:[{place:"The Shop",...card}],pictures:[pic()]}); t("nobody else's series",r.includes("isn't in her Story Room")); DB.story_series[0].user_id="u";
  r=await CT("episode_pictures",{series:"The Shop",episode:1}); t("every scene in one ask, as separate pictures",[1,2,3,4,5].every(i=>r.includes("PIC"+i))&&r.includes("SEPARATE")&&r.includes("Never a collage"),r);
  t("the cast page and the room are in it",r.includes("CAST PAGE")&&r.includes("blue stove"));
  r=await CT("save_episode_pictures",{series_id:id,episode:1,scenes:[1,2,3],pictures:[pic(),pic("bad"),pic()]}); t("each picture on its own scene, and the missing one named",DB.story_scenes[0].picture_path&&!DB.story_scenes[1].picture_path&&DB.story_scenes[2].picture_path&&r.includes("scenes 1, 3")&&r.includes("Did NOT come through: scene 2"),r);
  const up=UP.length; r=await CT("save_episode_pictures",{series_id:id,episode:1,scenes:[1,2],pictures:[pic(),pic()]}); t("a scene that has one is asked about first",UP.length===up+1&&r.includes("Already had a picture, so not changed: scene 1"),r);
  r=await CT("save_episode_pictures",{series_id:id,episode:1,scenes:[4,4],pictures:[pic(),pic()]}); t("one scene twice is refused",r.startsWith("NOTHING IS SAVED"));
  r=await CT("episode_pictures",{series:"The Shop",episode:1}); t("only what is left is asked for",!r.includes("PIC1")&&r.includes("PIC4"));
  DB.story_series[0].status="brief"; DB.story_series[0].choices={genre:["Drama"],cast:"Use my Dream Cast characters",stars:["Rose","Joy"],eps:"3"}; r=await CT("my_story_brief",{write:true,series_id:id}); t("the people she picked star, and nobody else from her cast",r.includes("She picked who stars")&&r.includes("Rose (")&&r.includes("Joy (")&&!r.includes("Ann ("),r);
  delete DB.story_series[0].choices.stars; r=await CT("my_story_brief",{write:true,series_id:id}); t("nobody picked works as before",r.includes("Use her saved Dream Cast characters")&&r.includes("Ann ("));
  { fresh(); DB.story_sets=[{id:"z",series_id:id,user_id:"u",place:"The Kitchen",place_key:"the kitchen",card_text:"blue stove",picture_path:"p"}];
    const cast=[{id:"a",name:"Ann",status:"kept",lock:"Woman in her mid 20s, hazel almond eyes, long dark brown sleek high ponytail, gold hoop earrings, brown-mauve matching zip athleisure outfit."},{id:"b",name:"Efua",status:"kept",lock:"A woman in her 40s. She has dark brown box braids, worn down."}];
    DB.story_series[0].cast_list=[{name:"Ann",look:"x"},{name:"Efua",look:"x"},{name:"Malik",look:"A man in his early 40s with short black hair, a lean build, and an understated style of button-down shirts, chinos, and polished loafers."}];
    DB.story_scenes[1].picture_prompt="Ann in a green dress, sleek ponytail."; DB.story_scenes[2].picture_prompt="Ann faces Efua."; DB.story_scenes[3].picture_prompt="Malik smiles.";
    for(const q of [await CT("episode_pictures",{series:"The Shop",episode:1},cast),await CT("scene_picture",{series:"The Shop",episode:1,scene:2},cast)]){ t("a short scene still carries her whole face",/- Ann: Woman in her mid 20s, hazel almond eyes/.test(q),q); t("whose hair it is not",q.includes("Ann never has braids")); t("clothes stay out of the face lines",!/- Ann:.*athleisure/.test(q)); t("it names the scenes to look at, and never says all match",q.includes("Never tell her every face matches")); }
    const q=await CT("episode_pictures",{series:"The Shop",episode:1},cast); t("each scene has only its own people",/scene 2 [^\n]*\n- Ann:[^\n]*\n\nSCENE 3/.test(q)&&/scene 3 [^\n]*\n- Ann:[^\n]*\n- Efua:/.test(q),q); t("Efua keeps her braids",!q.includes("Efua never has braids")&&q.includes("Efua never has a ponytail")); t("no shirts or shoes in Malik's face line",/- Malik: [^\n]*short black hair/.test(q)&&!/- Malik: [^\n]*(shirts|loafers|chinos)/.test(q),q); }
  t("ChatGPT can hand over several pictures",["save_locations","save_episode_pictures"].every(k=>global.TL().find(x=>x.name===k)._meta["openai/fileParams"][0]==="pictures"));
  console.log("chatgpt_trip: "+n+" passed");
})().catch(e=>{ console.error(e); process.exit(1); });
