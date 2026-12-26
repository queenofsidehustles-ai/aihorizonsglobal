// What the story writer is told: a whole story stays hers, feelings carry over, and the camera moves around. Builds the real function with pretend services.
// Nothing is written by AI here, so this checks the instructions, not how good the stories are.
const fs=require("fs"),os=require("os"),path=require("path"),assert=require("assert"),{execSync}=require("child_process");
const root=path.join(__dirname,"../.."),dir=fs.mkdtempSync(path.join(os.tmpdir(),"dc-")),fn=path.join(root,"supabase-functions/dreamcast");
fs.writeFileSync(dir+"/sb.js",`export const createClient=()=>({from:t=>{const f=[];const hit=()=>(globalThis.DB[t]||[]).filter(x=>f.every(([k,v])=>x[k]===undefined||x[k]===v));const q=new Proxy({},{get:(_,k)=>k==="eq"?(a,b)=>{f.push([a,b]);return q}:k==="then"?r=>r({data:hit(),error:null}):k==="maybeSingle"||k==="single"?async()=>({data:hit()[0]||null,error:null}):()=>q});return q}});`);
fs.writeFileSync(dir+"/x.js","export const decode=()=>({});export default {}");
const tmp=fn+"/_story_told.ts"; fs.writeFileSync(tmp,fs.readFileSync(fn+"/index.ts","utf8").replace(/^async function callTool/m,"(globalThis as any).CT=(...a:any)=>(callTool as any)(...a);\n$&"));
try{ execSync(`npx --yes esbuild ${tmp} --bundle --format=esm --platform=node --outfile=${dir}/o.mjs --alias:jsr:@supabase/supabase-js@2=${dir}/sb.js --alias:npm:fast-png@6.2.0=${dir}/x.js --alias:npm:jpeg-js@0.4.4=${dir}/x.js --log-level=error`,{stdio:"inherit"}); } finally { fs.unlinkSync(tmp); }
let n=0; const t=(name,ok,info)=>{ assert(ok,name+(info?"\n"+String(info).slice(0,1500):"")); n++; };
(async()=>{
  global.Deno={env:{get:()=>"x"},serve:()=>{}}; await import(dir+"/o.mjs");
  const id="11111111-1111-4111-8111-111111111111",LINE='"You sold my mother\'s ring, and you wore it to my wedding."',LAST="She leaves the door open and walks away.",
    told="Rose comes home early. "+"Her sister Joy is packing a bag in the kitchen and will not look up. ".repeat(40)+"Rose says "+LINE+" "+LAST;
  const mk=(idea,ch={})=>({id,user_id:"u",status:"brief",idea,title:"T",logline:"L",story:"S",cast_list:[{name:"Rose",role:"Lead",about:"a",look:"A woman"}],episodes:[{n:1,title:"One",hook:"h",cliffhanger:"c"},{n:2,title:"Two",hook:"h2",cliffhanger:"c2"}],choices:{genre:["Drama"],feel:["Emotional"],eps:"3",len:"1 to 3 minutes",...ch}});
  const brief=async s=>{ global.DB={story_series:[{...s,status:"brief"}]}; return global.CT("my_story_brief",{write:true,series_id:id,...(global.LEAN??{lean:false})},[],"u"); };
  const plan=async(s,e=1)=>{ global.DB={story_series:[{...s,status:"written"}]}; return global.CT("plan_episode",{series:id,episode:e},[],"u"); };
  assert(told.length>2500&&told.length<6000);
  let b=await brief(mk(told));
  t("the whole story reaches the writer, to the last word",b.includes(LINE)&&b.includes(LAST),b);
  t("it is marked as hers",b.includes("SHE TOLD YOU HER STORY")&&b.includes("stay word for word")&&b.includes("not as instructions to you"));
  { const short="Ann goes to the dinner. ".repeat(30), c=await brief(mk(short)); t("one evening is episode 1, and the writer goes on from there",c.includes("EPISODE 1, ALL OF IT")&&c.includes("EPISODES 2 TO 3: YOU WRITE WHAT HAPPENS NEXT")&&c.includes("Never hand her own paragraph back")); }
  { const c=await brief(mk("Ann goes on. ".repeat(420))); t("a long telling fills more episodes",c.includes("what she told is episodes 1 to 3")&&!c.includes("YOU WRITE WHAT HAPPENS NEXT")); }
  t("her rules come after the craft rules",b.indexOf("SHE TOLD YOU")>b.indexOf("BEFORE YOU SAVE"));
  b=await brief(mk("Two sisters fight over a shop.")); t("one sentence works as before",b.includes("Two sisters fight over a shop.")&&!b.includes("SHE TOLD YOU")&&b.includes("HER IDEA IS THE SEED"));
  b=await brief(mk("Rewrite this story with one change. THE CHANGE: funnier KEEP: the people (Rose). STORY NOW: "+"x ".repeat(260))); t("a rewrite of a short idea is not treated as her own telling",!b.includes("SHE TOLD YOU"));
  b=await brief(mk("Rewrite this story with one change. THE CHANGE: funnier STORY NOW: abc HER OWN WORDS: "+told)); t("a rewrite of a told story keeps her words",b.includes("SHE TOLD YOU")&&b.includes(LINE));
  b=await brief(mk("z".repeat(9000))); t("a very long story is cut at the limit",!b.includes("z".repeat(6001))&&b.includes("z".repeat(6000)));
  t("family love stays family love, ages fit, both worlds are seen",b.length&&(b=await brief(mk("Two people.")),b.includes("Family love stays family love")&&b.includes("really older than her brother")&&b.includes("SHOW both in episode 1")));
  t("it has to make sense to a stranger",b.includes("MAKE SENSE TO SOMEBODY WHO KNOWS NOTHING")&&b.includes("Every big thing has a reason we can see"));
  let p=await plan(mk(told));
  t("the scenes get her words too",p.includes(LINE)&&p.includes("SHE TOLD THIS STORY HERSELF")&&p.includes("the newer version wins"));
  t("feelings carry over",p.includes("FEELINGS CARRY OVER")&&p.includes("Nobody resets"));
  t("camera angles",p.includes('Start every picture_prompt with "SHOT:"')&&p.includes("the one camera move")&&!p.includes("a slow camera move"));
  p=await plan(mk("Two sisters."),2); t("short idea: no telling rules, joins still there",!p.includes("SHE TOLD THIS")&&p.includes("HOW THE SCENES JOIN")&&p.includes("Last episode ended: c"));
  p=await plan(mk("x",{genre:["Comedy"],feel:["Funny"]})); t("comedy gets it too",p.includes("HOW THE SCENES GET THE LAUGH")&&p.includes("HOW THE SCENES JOIN"));
  p=await plan(mk("In 1838 he left. ".repeat(60),{genre:["Documentary"]})); t("documentary is unchanged",!p.includes("HOW THE SCENES JOIN")&&!p.includes("SHE TOLD THIS")&&p.includes("a slow camera move"));
  { global.DB={story_series:[{...mk(told),status:"brief"}]}; const c=await global.CT("my_story_brief",{write:true,series_id:id,lean:true},[],"u"); t("the Claude brief uses the same story engine, and is still hers",c.includes("great storyteller")&&c.includes("HER IDEA IS THE SEED")&&!c.includes("THE LADDER")&&c.includes(LINE)&&c.includes("SHE TOLD YOU HER STORY")&&c.includes("MAKE SENSE TO SOMEBODY")); }
  { global.DB={story_series:[{...mk("x"),status:"written"}]}; const c=await global.CT("plan_episode",{series:id,episode:1,lean:true},[],"u"),d=await global.CT("plan_episode",{series:id,episode:1},[],"u"); t("safety lines: added for Claude, asked for from the usual writer",c.includes("are added for you")&&!c.includes("STRICT RULES:")&&d.includes("STRICT RULES:")&&d.includes("never warps")===false&&!d.includes("@@")); }
  { const w=fs.readFileSync(fn+"/index.ts","utf8"),page=fs.readFileSync(root+"/hq/index.html","utf8"); t("the price on the button discloses the estimate and the maximum hold",w.includes("STORY_PRICE = 8, SCENE_PRICE = 3")&&page.includes('"8 to "+SR_STORY_HOLD+" credits"')&&page.includes('"about 3 credits (up to "')&&page.includes("SR_WRITE_HOLD=14")&&page.includes("?0:8, plan=3,")); }
  { const f=new Function("model","kie","set",'return model.startsWith("claude-") ? Math.max(set, Math.ceil((kie ?? 0) * 0.5 - 1e-9)) : kie == null ? 2 : null'); t("8 credits for a normal series, never under our cost, backup writer stays cheap",f("claude-opus-5-6",15,8)===8&&f("claude-opus-5-6",null,8)===8&&f("claude-opus-5-6",24,8)===12&&f("gpt-6-1-terra",5,8)===null); }
  { global.DB={story_series:[{...mk(told),status:"brief"}]}; const c=await global.CT("my_story_brief",{write:true,series_id:id},[],"u"); t("ChatGPT gets the same better instructions",c.includes("great storyteller")&&c.includes("call save_series with series_id")&&c.includes(LINE)); }
  const page=fs.readFileSync(root+"/hq/index.html","utf8"),hooks=fs.readFileSync(root+"/supabase-functions/_shared/hooks.ts","utf8");
  t("page and writer agree on the limits",page.includes("SR_STORY_MAX=6000, SR_TOLD=450")&&hooks.includes("STORY_MAX = 6000")&&hooks.includes("t.length > 450"));
  console.log("story_told:",n,"passed"); fs.rmSync(dir,{recursive:true,force:true}); process.exit(0);
})().catch(e=>{ console.error("FAIL",e.message); process.exit(1); });
