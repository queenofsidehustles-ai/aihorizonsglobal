// Story writer reset: run locally with Node 24. Reads only local files, fake DB, no network.
// Optional argument: path to the original live dreamcast/index.ts for exact regression comparison.
"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path"),{pathToFileURL}=require("node:url"),{stripTypeScriptTypes}=require("node:module");
const root=path.resolve(__dirname,"../.."), fn=path.join(root,"supabase-functions/dreamcast/index.ts");
const temp=fs.mkdtempSync(path.join(os.tmpdir(),"writer-reset-"));
const fail=()=>{throw Error("Paid calls or writes are forbidden in this test");};
globalThis.faux={rows:[],from(name){
 const filters=[]; const run=()=>name==="story_series"?this.rows.filter(r=>filters.every(([k,v])=>r[k]===v)):[];
 const q={select(){return q},eq(k,v){filters.push([k,v]);return q},order(){return q},limit(){return q},maybeSingle:async()=>({data:run()[0]||null,error:null}),then(resolve){return Promise.resolve({data:run(),error:null}).then(resolve)},insert:fail,update:fail,delete:fail};return q;
}};
globalThis.fetch=fail; globalThis.Deno={env:{get:()=>""},serve:()=>{}};
async function load(file,label){
 let src=fs.readFileSync(file,"utf8");
 src=src.replace(/^import .*;$/gm,line=>{
  if(line.includes('jsr:@supabase')) return 'const createClient=()=>globalThis.faux;';
  if(line.includes("_shared/kids.ts")||line.includes("_shared/docu.ts")) return line.replace(/\.\.\/_shared\/(kids|docu)\.ts/,(_,n)=>pathToFileURL(path.join(root,"supabase-functions/_shared",n+".ts")).href);
  if(line.includes("_shared/kie_ai.ts"))return 'const askKie=(k,a)=>{if(!globalThis.fauxKie)throw Error("Paid call");return globalThis.fauxKie(a);},cleanKey=()=>false,WHY={};';
  if(line.includes("_shared/wallet.ts"))return 'const creditBalance=()=>{throw Error("Wallet call");},creditHold=creditBalance,creditRelease=creditBalance,creditSettings=creditBalance,creditSettle=creditBalance;';
  if(line.includes("fast-png"))return 'const decodePng=()=>{throw Error("Image decoding");};';
  if(line.includes("jpeg-js"))return 'const jpeg={};';
  throw Error("Unmocked import: "+line);
 });
 const out=path.join(temp,label+".mjs");fs.writeFileSync(out,stripTypeScriptTypes(src,{mode:"strip"})+"\nexport {callTool"+(src.includes("async function writeTwice")?",writeTwice":"")+"};\n");
 const m=await import(pathToFileURL(out).href);m.callTool.writeTwice=m.writeTwice;return m.callTool;
}
const ID="11111111-1111-4111-8111-111111111111",uid="sample-member";
const chars=[{name:"Ruth",status:"kept",lock:"A woman in her mid 40s."},{name:"Daniel",status:"kept",lock:"A man in his early 40s."}];
function row(genre,kind="Drama: characters talk",len="Under 1 minute",film_tool="Film here"){
 return {id:ID,user_id:uid,status:"brief",title:"Sample story",logline:"Ruth must make a hard choice.",story:"Ruth discovers an old promise and Daniel must keep it.",idea:"Two people face a choice.",choices:{genre:[genre],kind,len,look:"Realistic",eps:"3",mains:"2",cast:"Use my Dream Cast characters"},cast_list:[{name:"Ruth",role:"Lead",about:"A woman with a promise."},{name:"Daniel",role:"Lead",about:"Her friend."}],episodes:[{n:1,title:"First",hook:"The letter arrives.",cliffhanger:"Ruth discovers the missing letter."},{n:2,title:"Second",hook:"Ruth confronts Daniel.",cliffhanger:"Daniel chooses to tell her."}],film_tool};
}
async function prompts(call,r,episode=2){
 globalThis.faux.rows=[{...r,status:"brief"}];
 const peek=await call("my_story_brief",{series_id:ID},chars,uid),series=await call("my_story_brief",{series_id:ID,write:true},chars,uid);
 globalThis.faux.rows=[{...r,status:"written"}];
 const board=await call("plan_episode",{series:ID,episode},chars,uid);
 return {peek,series,board};
}
(async()=>{
 const updated=await load(fn,"updated"),baseline=process.argv[2]?await load(path.resolve(process.argv[2]),"baseline"):null;
 let n=0; const ok=(condition,description)=>{assert(condition,description);n++;};
 for(const genre of ["Family soap","Romance","Faith"]){
  const r=row(genre),x=await prompts(updated,r);
  ok(x.series.includes("STORY CRAFT")&&x.series.includes("exactly 3 episodes"),genre+" receives story craft without changing season size");
  ok(x.board.includes("DIALOGUE AND STORY BEATS")&&x.board.includes("exactly 5 scenes"),genre+" receives scene craft without extra shots");
  ok(x.series.includes("Open on an event that cannot simply be ignored")&&x.series.includes("Work backward from the most powerful reveal"),genre+" plans immediate stakes and a credible reveal");
  ok(x.board.includes("Start at the collision")&&x.board.includes("For five scenes")&&x.board.includes("final beat the strongest earned turn"),genre+" gets a complete escalating episode within the existing five scenes");
  ok(x.board.includes("not a separate call")&&x.series.includes("fill the existing fields only"),genre+" requires no extra paid writer step or data fields");
  ok(x.series.includes("immediate conflict, emotional pressure and an earned shock factor")&&x.board.includes("conflict, urgency and a believable shock"),genre+" requires a high-impact opening on both writing paths");
  ok(x.series.includes("Every drama episode before the season finale must end on a cliffhanger")&&x.board.includes("Unless this is the season finale, end on a cliffhanger"),genre+" requires a cliffhanger before the finale");
  ok(x.board.includes("Cut at the moment of greatest tension before the new question is answered")&&x.series.includes("Do not resolve the new question in the same episode"),genre+" cuts at the reveal instead of explaining it away");
  ok(x.board.includes(r.story)&&x.board.includes(r.episodes[0].cliffhanger)&&x.board.includes(r.episodes[1].cliffhanger),genre+" preserves story and both episode ends");
  ok(x.board.includes("only one spoken line from one speaker")&&x.board.includes("14 words or fewer"),genre+" keeps the old one-line filming contract");
  ok(x.peek.includes("Write NOTHING until she says yes")&&!x.peek.includes("STORY CRAFT"),genre+" preview stays read-only");
  if(baseline){
   const b=await prompts(baseline,r);
   ok(b.peek===x.peek,genre+" preview exact match");
   for(const line of ["- place:","- who:","- line:","- action:","- picture_prompt:","- film_prompt:"]) ok(x.board.split("\n").find(s=>s.startsWith(line))===b.board.split("\n").find(s=>s.startsWith(line)),genre+" unchanged "+line);
  }
 }
 for(const genre of ["Family soap","Comedy"]) for(const episode of [1,2]){
  const x=await prompts(updated,row(genre),episode);
  ok(x.series.includes("WHOSE WORLD IT IS")&&x.board.includes("WHOSE WORLD IT IS")&&x.series.includes("WHO IS WHO")&&x.board.includes("WHO IS WHO"),genre+" keeps her world and says who is who");
  ok(x.board.includes("THIS IS THE SEASON FINALE.")===(episode===2),genre+" knows which episode is the finale");
  ok(x.board.includes("KEEP FOR LATER")===(episode===1)&&(episode===2||x.board.includes("- Episode 2: Ruth confronts Daniel.")),genre+" holds back later secrets");
 }
 {const x=await prompts(updated,row("Romance"));ok(x.series.includes("THE FINALE: HER ENDING WINS")&&x.board.includes("if that ending closes the story, let it close"),"her requested ending wins in both writing steps");}
 for(const [genre,feel,funny] of [["Comedy",["Emotional"],true],["Romance",["Funny","Lighthearted"],true],["Family soap",["Funny","Dramatic"],false],["Thriller",["Suspenseful"],false]]){
  const r=row(genre);r.choices.feel=feel;const x=await prompts(updated,r,1);
  ok(x.series.includes("COMEDY CRAFT")===funny&&x.board.includes("HOW THE SCENES GET THE LAUGH")===funny,genre+"/"+feel+" comedy rules "+funny);
  ok(x.series.includes("STORY CRAFT")===!funny&&x.board.includes("DIALOGUE AND STORY BEATS")===!funny,genre+"/"+feel+" drama rules "+!funny);
  ok(x.series.includes("THE LAUGH TEST")===funny&&x.board.includes("THE LAUGH TEST")===funny,genre+"/"+feel+" laugh test "+funny);
  if(funny)ok(!/drama episode|shock factor|believable shock|lands the cliffhanger/.test(x.series+x.board),genre+" has no leftover drama rule");
 }
 for(const [genre,kind] of [["Kids show","Drama: characters talk"],["Documentary","Drama: characters talk"],["Family soap","Narrated: one voice tells it"]]){
  const r=row(genre,kind),x=await prompts(updated,r);
  ok(!x.series.includes("STORY CRAFT")&&!x.board.includes("DIALOGUE AND STORY BEATS"),genre+" / "+kind+" excluded");
  if(baseline)assert.deepEqual(x,await prompts(baseline,r),genre+" prompts identical to live");
 }
 for(const [len,count] of [["Under 1 minute",5],["1 to 3 minutes",8],["3 to 10 minutes",12]]){
  for(const tool of ["Film here","Story Panels"]){
   const r=row("Family soap","Drama: characters talk",len,tool),x=await prompts(updated,r,1);
   ok(x.board.includes("exactly "+count+" scenes")&&x.board.includes(tool==="Story Panels"?"25 words or fewer":"14 words or fewer"),tool+" "+len+" count and dialogue limit");
   if(baseline){const b=await prompts(baseline,r,1);ok(x.board.split("\n").find(s=>s.startsWith("- picture_prompt:"))===b.board.split("\n").find(s=>s.startsWith("- picture_prompt:")),tool+" "+len+" production instructions unchanged");}
  }
 }
 { // The second read, with a pretend writer: no network, no money.
  const w=updated.writeTwice,tool={name:"save",description:"",parameters:{type:"object",properties:{title:{}},required:["title"]}},S=(title,n=3)=>({title,cast:[{name:"A"}],episodes:Array(n).fill({n:1})});
  const got=(args,credits=1)=>({ok:true,text:"",args,credits,usage:{input_tokens:1,output_tokens:1},model:"m"}),bad={ok:false,why:"down"};
  const run=async(kind,answers,brief="exactly 2 scenes")=>{const asks=[];globalThis.fauxKie=async a=>{asks.push(a);return answers[asks.length-1];};const r=await w("k",kind,brief,tool);delete globalThis.fauxKie;return{r,asks};};
  let x=await run("series",[got(S("one")),got(S("two"))]);ok(x.r.args.title==="two"&&x.r.credits===2&&x.asks[1].prompt.includes('"one"'),"second reader sees the draft, its version is kept, both costs counted");
  x=await run("series",[got(S("one")),bad]);ok(x.r.args.title==="one"&&x.asks.length===2,"second read fails: she keeps the first story");
  x=await run("series",[got(S("one")),got(S("two",2))]);ok(x.r.args.title==="one","second reader may not drop an episode");
  x=await run("series",[bad]);ok(!x.r.ok&&x.asks.length===1,"no story: no second charge");
  const L={who:"A",line:"Stop.",action:"x"};
  x=await run("board",[got({draft:[L,L],problems:"",final:[L,L]}),got({scenes:[1]})]);ok(x.asks[1].prompt.includes("THE LINES ARE APPROVED")&&x.r.credits===2&&x.r.args.scenes,"lines first, then full scenes");
  x=await run("board",[got({final:[L]}),got({scenes:[1]})]);ok(!x.asks[1].prompt.includes("THE LINES ARE APPROVED")&&x.r.ok,"wrong number of lines is not used");
  x=await run("board",[bad,got({scenes:[1]})]);ok(x.r.ok,"line step fails: scenes are still written");
 }
 console.log("story_writer_reset: "+n+" offline checks passed"+(baseline?" (against original live file).":"."));
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.rmSync(temp,{recursive:true,force:true}));
