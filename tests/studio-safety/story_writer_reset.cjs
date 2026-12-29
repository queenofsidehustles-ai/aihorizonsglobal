// Story writer reset: run locally with Node 24. Reads only local files, fake DB, no network.
// Optional argument: path to the original live dreamcast/index.ts for exact regression comparison.
"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path"),{pathToFileURL}=require("node:url"),{stripTypeScriptTypes}=require("node:module");
const root=path.resolve(__dirname,"../.."), fn=path.join(root,"supabase-functions/dreamcast/index.ts");
const temp=fs.mkdtempSync(path.join(os.tmpdir(),"writer-reset-"));
const fail=()=>{throw Error("Paid calls or writes are forbidden in this test");};
globalThis.faux={rows:[],from(name){
 const filters=[]; let countOnly=false; const run=()=>(name==="story_series"?this.rows:name==="story_scenes"?this.scenes||[]:[]).filter(r=>filters.every(([k,v])=>Array.isArray(v)?v.includes(r[k]):r[k]===v));
 const q={select(_cols,opts){countOnly=!!opts?.head;return q},eq(k,v){filters.push([k,v]);return q},in(k,v){filters.push([k,v]);return q},order(){return q},limit(){return q},maybeSingle:async()=>({data:run()[0]||null,error:null}),then(resolve){return Promise.resolve({data:run(),error:null,...(countOnly?{count:run().length}:{})}).then(resolve)},insert:fail,update:fail,delete:fail};return q;
}};
globalThis.fetch=fail; globalThis.Deno={env:{get:()=>""},serve:()=>{}};
async function load(file,label){
 let src=fs.readFileSync(file,"utf8");
 src=src.replace(/^import .*;$/gm,line=>{
  if(line.includes('jsr:@supabase')) return 'const createClient=()=>globalThis.faux;';
  if(line.includes("_shared/kids.ts")||line.includes("_shared/docu.ts")) return line.replace(/\.\.\/_shared\/(kids|docu)\.ts/,(_,n)=>pathToFileURL(path.join(root,"supabase-functions/_shared",n+".ts")).href);
  if(line.includes("_shared/kie_ai.ts"))return 'const askKie=(k,a)=>{if(!globalThis.fauxKie)throw Error("Paid call");return globalThis.fauxKie(a);},cleanKey=k=>typeof k==="string"&&k.length>=16,WHY={};';
  if(line.includes("_shared/wallet.ts"))return 'const creditBalance=()=>{throw Error("Wallet call");},creditHold=creditBalance,creditRelease=creditBalance,creditSettings=()=>globalThis.fauxSettings??creditBalance(),creditSettle=creditBalance,creditPrice=()=>2;';
  if(line.includes("fast-png"))return 'const decodePng=()=>{throw Error("Image decoding");};';
  if(line.includes("jpeg-js"))return 'const jpeg={};';
  throw Error("Unmocked import: "+line);
 });
 const out=path.join(temp,label+".mjs");fs.writeFileSync(out,stripTypeScriptTypes(src,{mode:"strip"})+"\nexport {callTool"+(src.includes("async function writeTwice")?",writeTwice,passFor,passOk,passParts,lockLine,runStoryWriter,studioWrite":"")+"};\n");
 const m=await import(pathToFileURL(out).href);Object.assign(m.callTool,{writeTwice:m.writeTwice,passFor:m.passFor,passOk:m.passOk,passParts:m.passParts,lockLine:m.lockLine,runStoryWriter:m.runStoryWriter,studioWrite:m.studioWrite});return m.callTool;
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
  const w=updated.writeTwice,tool={name:"save",description:"",parameters:{type:"object",properties:{title:{}},required:["title"]}};
  const S=(title,n=3,fix=e=>e)=>({title,cast:[{name:"A"}],episodes:Array.from({length:n},(_,i)=>fix({n:i+1,title:"E"+(i+1),hook:"h",cliffhanger:"c"},i))});
  const got=(args,credits=1)=>({ok:true,text:"",args,credits,usage:{input_tokens:1,output_tokens:1},model:"m"}),bad={ok:false,why:"down"};
  const run=async(kind,answers,brief)=>{const asks=[];globalThis.fauxKie=async a=>{asks.push(a);const g=answers[asks.length-1];
    if(g?.ok&&Array.isArray(g.args?.scenes)){const start=Number(/Write ONLY scenes (\d+) to/.exec(a.prompt)?.[1])||1;
      return {...g,args:{...g.args,scenes:g.args.scenes.map((sc,i)=>({...sc,n:sc.n??start+i}))}};}return g;};const r=await w("k",kind,brief,tool);delete globalThis.fauxKie;return{r,asks};};
  const B3="Season 1: exactly 3 episodes",ser=(a)=>run("series",a,B3);
  let x=await ser([got(S("one")),got(S("two"))]);ok(x.r.args.title==="two"&&x.r.credits===2&&x.r.reviewed===true&&x.asks[1].prompt.includes('"one"'),"second reader sees the draft, its version is kept, both costs counted");
  x=await ser([got(S("one")),bad]);ok(x.r.args.title==="one"&&x.r.reviewed===false&&x.asks.length===2,"second read fails: she keeps the first story, marked as a first draft");
  x=await ser([got(S("one")),got(S("two",2))]);ok(x.r.args.title==="one"&&x.r.reviewed===false,"second reader may not drop an episode");
  x=await ser([got(S("one",5)),got(S("two"))]);ok(x.r.args.title==="two"&&x.asks[1].prompt.includes("the draft has 5, which is wrong"),"wrong count in the draft is repaired by the second read");
  x=await ser([got(S("one",5)),got(S("two",5))]);ok(!x.r.ok,"wrong count twice is never saved");
  x=await ser([got(S("one")),got(S("two",3,(e,i)=>({...e,n:1})))]);ok(x.r.args.episodes.map(e=>e.n).join()==="1,2,3","duplicate numbers are put in order");
  x=await ser([got(S("one")),got(S("two",3,(e,i)=>({...e,n:3-i})))]);ok(x.r.args.episodes[0].title==="E3"&&x.r.args.episodes[0].n===1,"episodes sent out of order are sorted by their number");
  x=await ser([got(S("one")),got(S("two",3,e=>({...e,title:"Same"})))]);ok(x.r.args.title==="one","the same episode twice is refused");
  {const half=S("two");delete half.cast;delete half.title;x=await ser([got(S("one")),got(half)]);ok(x.r.reviewed===true&&x.r.args.title==="one"&&x.r.args.cast.length===1&&x.r.args.episodes.length===3,"a second read without the cast keeps the draft's cast");}
  x=await ser([bad]);ok(!x.r.ok&&x.asks.length===1,"no story: no second charge");
  const L=(line,who="A")=>({who,line,action:"x",place:"kitchen"}),SC=(line,film,who="A")=>({who,line,action:"x",place:"kitchen",picture_prompt:"p",film_prompt:film||`A says, "${line}" STRICT RULES: - one`}),B=n=>`exactly ${n} scenes`;
  const plan=(...l)=>got({draft:l,problems:"",final:l,rooms:"blue kitchen"});
  x=await run("board",[plan(L("Stop."),L("No.")),got({scenes:[SC("Stop."),SC("No.")]})],B(2));ok(x.asks[1].prompt.includes("THE LINES ARE APPROVED")&&x.asks[1].prompt.includes("blue kitchen")&&x.r.credits===2&&x.r.reviewed===true,"lines first, then full scenes");
  x=await run("board",[plan(L("Stop."),L("No.","B")),got({scenes:[SC("Please stop now."),SC("Never!")]})],B(2));
  ok(x.r.args.scenes[0].line==="Stop."&&x.r.args.scenes[0].film_prompt.includes('Only A speaks, saying exactly: "Stop."')&&!x.r.args.scenes[0].film_prompt.includes('Please stop now.')&&x.r.args.scenes[0].film_prompt.includes('STRICT RULES: - one'),"a changed line is put back, on the card and in the film directions");
  ok(x.r.args.scenes[1].who==="B"&&x.r.args.scenes[1].line==="No."&&x.r.args.scenes[1].film_prompt.includes('Only B speaks, saying exactly: "No."')&&!x.r.args.scenes[1].film_prompt.includes("Never!"),"a changed speaker is put back");
  x=await run("board",[plan(L("Stop.")),got({scenes:[SC("Stop.","She turns away. STRICT RULES: - one")]})],B(1));ok(x.r.args.scenes[0].film_prompt.includes('Only A speaks, saying exactly: "Stop."')&&x.r.args.scenes[0].film_prompt.includes('STRICT RULES: - one'),"a line missing from the film directions is added before the rules");
  x=await run("board",[plan(L("This one too,")),got({scenes:[SC("This one too,")]})],B(1));ok(x.r.args.scenes[0].line==="This one too."&&x.r.args.scenes[0].film_prompt.includes('"This one too."'),"a line never ends on a comma, on the card or in the film directions");
  x=await run("board",[plan(L("","No one")),got({scenes:[SC("Hello?","He waits. STRICT RULES: - one","No one")]})],B(1));ok(x.r.args.scenes[0].line===""&&x.r.args.scenes[0].film_prompt.includes("No one speaks.")&&!x.r.args.scenes[0].film_prompt.includes("Hello?"),"a silent scene stays silent");
  x=await run("board",[plan(L("Stop.")),got({scenes:[SC("Stop."),SC("No.")]})],B(2));ok(!x.asks[1].prompt.includes("THE LINES ARE APPROVED")&&x.r.ok&&x.r.reviewed===false,"wrong number of lines is not used, and it says first draft");
  x=await run("board",[plan(L("Stop."),L("No.")),got({scenes:[SC("Stop.")]})],B(2));ok(!x.r.ok,"wrong number of scenes is never saved");
  x=await run("board",[bad,got({scenes:[SC("a"),SC("b")]})],B(2));ok(x.r.ok&&x.r.reviewed===false,"line step fails: scenes are still written");
  {const good=updated.lockLine(SC("Stop.",'B says, "Stop." STRICT RULES: - one',"B"),L("Stop.","A"));
   ok(good.film_prompt.includes('Only A speaks')&&!good.film_prompt.includes('B says'),"right line with wrong speaker is rebuilt");
   const extra=updated.lockLine(SC("Stop.",'A says, "Stop." B replies, "No!" STRICT RULES: - one'),L("Stop."));
   ok(extra.film_prompt.includes('Only A speaks')&&!extra.film_prompt.includes('No!'),"extra dialogue is removed");
   const silent=updated.lockLine(SC("No!",'B says, "No!" STRICT RULES: - one'),L("","No one"));
   ok(!silent.film_prompt.includes('"No!"')&&silent.film_prompt.includes("No one speaks"),"silent scene cannot retain rejected speech");
   const ls=[L("One."),L("Two.")];let calls=0;
   globalThis.fauxKie=async()=>++calls===1?plan(...ls):got({scenes:[{...SC("Two."),n:2},{...SC("One."),n:1}]});
   const ordered=await w("k","board","exactly 99 scenes",tool,2);
   ok(ordered.ok&&ordered.args.scenes.map(q=>q.n).join()==="1,2"&&ordered.args.scenes.map(q=>q.line).join()==="One.,Two.","authoritative count and numbered scene order win over text");
   calls=0;globalThis.fauxKie=async()=>++calls===1?plan(...ls):got({scenes:[{...SC("One."),n:1},{...SC("Two."),n:1}]});
   ok(!(await w("k","board",B(2),tool,2)).ok,"duplicate scene numbers are rejected");delete globalThis.fauxKie;
  }
  for(const n of [8,12]){const ls=Array.from({length:n},(_,i)=>L("Line "+i+".")),h=Math.ceil(n/2),sc=ls.map(l=>SC(l.line));
   x=await run("board",[plan(...ls),got({scenes:sc.slice(0,h)}),got({scenes:sc.slice(h)})],B(n));
   ok(x.asks.length===3&&x.r.args.scenes.length===n&&x.r.args.scenes.every((q,i)=>q.line==="Line "+i+".")&&x.r.credits===3,n+" scenes: both halves join in order, all costs counted");
   x=await run("board",[plan(...ls),got({scenes:sc.slice(0,h)}),bad],B(n));ok(!x.r.ok,n+" scenes: half an episode is never saved");}
 }
 { // The pass that keeps "Storyboard all" going: exact, short-lived, and useless for anything else.
  const env=globalThis.Deno.env.get;globalThis.Deno.env.get=k=>k==="SUPABASE_SERVICE_ROLE_KEY"?"x".repeat(40):"";
  const U="22222222-2222-4222-8222-222222222222",{passFor,passOk,passParts}=updated,exp=Date.now()+300000;
  const mk=async(o={},e=exp)=>{const b={action:"storyboard",series_id:ID,episode:4,rest:[5,6],background:true,key:"dream-cast-credits"};return{...b,pass:{uid:U,exp:e,sig:await passFor(passParts(U,b,e))},...o};};
  ok(await passOk(await mk())===U,"a good pass works");
  for(const [why,o] of [["another episode",{episode:7}],["more episodes",{rest:[5,6,7]}],["another series",{series_id:U}],["another way to pay",{key:"other-key-1234567890"}],["another action",{action:"write_series"}],["no pass",{pass:undefined}]]) ok(await passOk(await mk(o))==="",why+" is refused");
  const b=await mk();b.pass.uid=ID;ok(await passOk(b)==="","another member is refused");
  ok(await passOk(await mk({},Date.now()-1))===""&&await passOk(await mk({},Date.now()+3600000))==="","an old or long-dated pass is refused");
  const personal={action:"storyboard",series_id:ID,episode:4,rest:[5,6],background:true,key:"personal-test-key-1234"};
  const personalPass={...personal,pass:{uid:U,exp,sig:await passFor(passParts(U,personal,exp))}};
  ok(await passOk(personalPass)===U,"a valid personal-key pass works");
  ok(await passOk({...personalPass,pay:"credits"})==="","unsigned payment alias cannot switch a personal-key pass to member credits");
  ok(await passOk({...personalPass,key:"different-test-key-1234"})==="","personal key cannot be swapped");
  ok(await passOk({...personalPass,preview:true})==="","continuation cannot change into a preview");
  ok(await passOk({...personalPass,retry_token:ID})==="","a signed continuation cannot confirm a retry");
  globalThis.Deno.env.get=()=>"";ok(await passOk(await mk())==="","no server key, no pass");globalThis.Deno.env.get=env;
 }
 { // Long seasons: every later secret is held back. The next episode knows how the last one really went.
  const r=row("Family soap");r.choices.eps="8";r.episodes=Array.from({length:8},(_,i)=>({n:i+1,title:"T"+i,hook:"Hook"+(i+1)+".",cliffhanger:"Secret"+(i+1)+"."}));
  const x=await prompts(updated,r,1);ok([2,3,4,5,6,7,8].every(n=>x.board.includes("Secret"+n+".")),"all later secrets are named as not yet");
  ok((await prompts(updated,r,8)).board.includes("KEEP FOR LATER")===false,"the finale holds nothing back");
  globalThis.faux.scenes=[{series_id:ID,user_id:uid,episode:1,n:1,who:"Ruth",line:"You burned it?",action:"Ruth holds the ash."}];
  ok((await prompts(updated,r,2)).board.includes('1. Ruth: "You burned it?"'),"episode 2 sees what was really said in episode 1");globalThis.faux.scenes=[];
 }
 for(const [genre,feel,funny,mix] of [[["Romance","Comedy"],["Funny","Romantic"],true,"Comedy with Romance"],[["Family soap","Comedy"],["Emotional","Funny"],false,"Family soap with Comedy"],[["Thriller","Comedy"],["Suspenseful"],false,"Thriller with Comedy"],[["Comedy","Something else"],["Emotional"],true,""],[["Drama","Thriller"],["Dark"],false,""]]){
  const r=row("x");r.choices.genre=genre;r.choices.feel=feel;const x=await prompts(updated,r,1);
  for(const k of ["series","board"]) ok(x[k].includes("THE LAUGH TEST")===funny&&(mix?x[k].includes("THE MIX SHE PICKED: "+mix):!x[k].includes("THE MIX")),genre+" "+feel+" mix kept in "+k);
 }
 { // End-to-end writer orchestration with a fake provider and transaction RPCs.
  const fake=globalThis.faux, originalFrom=fake.from, originalRpc=fake.rpc;
  const initial=row("Family soap");fake.rows=[initial];let job=null, requests=0, holds=0, firstSave=true;
  let unblock;const gate=new Promise(resolve=>{unblock=resolve;});
  const account={uid,s:{}}, writer=updated.runStoryWriter;
  const result={ok:true,text:"",args:{title:"Kept story",logline:"A secret",story:"Plot",cast:[{name:"Ruth",gender:"woman",role:"Lead",about:"a woman"}],episodes:Array.from({length:3},(_,i)=>({n:i+1,title:"Part "+(i+1),hook:"h",cliffhanger:"c"}))},credits:1,usage:null,model:"fake"};
  fake.from=function(name){const q=originalFrom.call(this,name);q.update=()=>({eq:()=>({eq:async()=>({})})});q.insert=async()=>({});return q;};
  fake.rpc=async(name,a)=>{
    if(name==="story_writer_claim"){
      if(job?.busy)return {data:{status:"busy"}};
      if(initial.status==="written")return {data:{status:"saved"}};
      holds++;job={...job,busy:true,token:a.p_token};return {data:job.result?{status:"ready",result:job.result}:{status:"write"}};
    }
    if(name==="story_writer_stage"){assert.equal(job.token,a.p_token);job.result=a.p_result;return {data:true};}
    if(name==="story_writer_finish"){assert.equal(job.token,a.p_token);if(firstSave){firstSave=false;return {data:false};}initial.status="written";job=null;return {data:true};}
    if(name==="story_writer_abort"){assert.equal(job.token,a.p_token);job.busy=false;return {data:null};}
    throw Error("Unexpected RPC "+name);
  };
  try{
    globalThis.fauxKie=async()=>{requests++;if(requests===1)await gate;return result;};
    const first=writer(uid,ID,0,"test",chars,account,"",null);
    // Wait for the first request to have actually reached the fake provider.
    while(!requests)await new Promise(r=>setTimeout(r,0));
    const duplicate=await writer(uid,ID,0,"test",chars,account,"",null);
    ok(!duplicate.ok&&duplicate.error.includes("already working")&&requests===1&&holds===1,"concurrent write does not reach paid provider");
    unblock();const stopped=await first;
    ok(!stopped.ok&&stopped.error.includes("draft is kept")&&requests===2&&job.result&&!job.busy,"failed save keeps the generated result");
    const recovered=await writer(uid,ID,0,"test",chars,account,"",null);
    ok(recovered.ok&&requests===2&&initial.status==="written","save-only retry never re-invokes the writing provider");
    ok((await writer(uid,ID,0,"test",chars,account,"",null)).ok&&requests===2&&holds===2,"already saved series does not pay again");
  }finally{unblock();delete globalThis.fauxKie;fake.from=originalFrom;fake.rpc=originalRpc;}
 }
 { // Exercise the actual HTTP handler with mock provider and database transactions.
  const fake=globalThis.faux, origFrom=fake.from, origRpc=fake.rpc, origEnv=globalThis.Deno.env.get;
  const owner="22222222-2222-4222-8222-222222222222", stranger="33333333-3333-4333-8333-333333333333";
  let series,run,providerCalls,jobs,holds,settlements,failProvider,release,gate,bg;
  const stages=[];
  const init=episode=>{
    series={...row("Family soap"),status:episode?"written":"brief",user_id:owner};
    fake.rows=[series];fake.scenes=[];run=null;providerCalls=jobs=holds=settlements=0;failProvider="down";gate=null;bg=[];stages.length=0;
  };
  globalThis.fauxSettings={enabled:true};
  globalThis.Deno.env.get=k=>k==="HOST_KIE_KEY"?"mock-studio-key-123456":k==="SUPABASE_SERVICE_ROLE_KEY"?"x".repeat(40):"";
  globalThis.EdgeRuntime={waitUntil(p){bg.push(p);}};
  fake.auth={getUser:async token=>({data:{user:{id:token==="other"?stranger:owner}}})};
  fake.from=function(name){
    if(name==="story_writer_runs"){
      const f={};const q={select:()=>q,eq:(k,v)=>(f[k]=v,q),in:(k,v)=>(f[k]=v,q),
      then(resolve){return Promise.resolve({data:run&&run.state==="uncertain"&&f.state==="uncertain"&&f.series_id===ID&&f.user_id===owner&&f.episode.includes(run.episode)?[{episode:run.episode,token:run.token}]:[],error:null}).then(resolve);}};return q;
    }
    const q=origFrom.call(this,name);q.insert=async()=>({});q.update=()=>({eq:()=>({eq:async()=>({})})});return q;
  };
  fake.rpc=async(name,a)=>{
    if(name==="is_member"||name==="credits_own_key_ok")return{data:true};
    if(name==="story_writer_reap")return{data:0};
    if(name==="story_writer_claim"||name==="story_writer_confirm_retry"){
      if(a.p_user!==owner||a.p_series!==ID)return{data:{status:"missing"}};
      if(name==="story_writer_confirm_retry"){
        if(run?.state!=="uncertain"||run.token!==a.p_retry_token||run.episode!==a.p_episode)return{data:{status:"retry_invalid"}};
      }else {
        if(run?.state==="uncertain")return{data:{status:"uncertain",retry_token:run.token}};
        if(run?.state==="writing"||run?.state==="ready")return{data:{status:"busy"}};
        if(a.p_episode===0&&series.status==="written"||a.p_episode&&fake.scenes.some(r=>r.episode===a.p_episode))return{data:{status:"saved"}};
      }
      jobs++;if(a.p_pay)holds++;run={state:"writing",token:a.p_token,episode:a.p_episode,pay:a.p_pay};return{data:{status:"write"}};
    }
    if(name==="story_writer_stage"){assert.equal(run.token,a.p_token);run.state="ready";stages.push(a.p_result);return{data:true};}
    if(name==="story_writer_finish"){assert.equal(run.token,a.p_token);if(run.pay)settlements++;
      if(run.episode===0)series.status="written";else fake.scenes=a.p_data.map(r=>({...r,user_id:owner,series_id:ID,episode:run.episode}));
      run=null;return{data:true};}
    if(name==="story_writer_abort"){assert.equal(run.token,a.p_token);if(a.p_uncertain)run.state="uncertain";else run=null;return{data:null};}
    throw Error("Unexpected RPC "+name);
  };
  const scenes=Array.from({length:5},(_,i)=>({n:i+1,place:"Kitchen",who:"Ruth",line:"Stop.",action:"Ruth waits.",picture_prompt:"still picture",film_prompt:"Film Ruth."}));
  const success=args=>({ok:true,text:"",args,credits:1,usage:null,model:"mock"});
  globalThis.fauxKie=async a=>{
    providerCalls++;if(gate)await gate;
    if(failProvider)return{ok:false,why:failProvider}; // same normalized outcome as HTTP 500 from kie.ai
    if(run.episode===0)return success({title:"Kept story",logline:"A secret",story:"Plot",cast:[{name:"Ruth",gender:"woman",role:"Lead",about:"a woman"}],episodes:Array.from({length:3},(_,i)=>({n:i+1,title:"Part "+(i+1),hook:"h",cliffhanger:"c"}))});
    return success(a.tool.name==="approve_lines"?{draft:scenes,lines:scenes}:{scenes});
  };
  const call=async(episode,more={},auth="owner")=>{const body={action:episode?"storyboard":"write_series",series_id:ID,...(episode?{episode,background:true}:{}),key:"personal-test-key-123456",...more};
    return (await updated.studioWrite(new Request("https://test.invalid/studio-write",{method:"POST",headers:{Authorization:"Bearer "+auth},body:JSON.stringify(body)}))).json();};
  const drain=async()=>{const waiting=bg.splice(0);await Promise.all(waiting);};
  try{
    for(const episode of [1,0]){
      for(const pay of [false,true]){
        init(episode); if(pay) failProvider="slow";
        const first=await call(episode);if(episode){ok(first.started,"initial background claim started");await drain();}else ok(first.retry_token,"series failure offers confirmation");
        ok(run?.state==="uncertain"&&jobs===1,"provider 500 leaves exactly one uncertain job");
        const previous=run.token,spent=providerCalls;
        const blocked=await call(episode);
        ok(!blocked.started&&!blocked.ok&&blocked.retry_token===previous&&providerCalls===spent&&jobs===1,"unconfirmed retry blocked immediately with no provider work");
        const switched=await call(episode,{key:"dream-cast-credits"});
        ok(!switched.started&&switched.retry_token===previous&&providerCalls===spent&&holds===0,"unconfirmed credit retry blocked");
        const foreign=await call(episode,{retry_token:previous},"other");
        ok(!foreign.started&&!foreign.retry_token&&providerCalls===spent,"another member cannot confirm");
        if(episode){
          const status=await call(episode,{action:"status",episodes:[episode]});
          ok(status.uncertain?.[0]?.retry_token===previous,"background status reports lock to owner");
          const hidden=await call(episode,{action:"status",episodes:[episode]},"other");
          ok(hidden.uncertain?.length===0,"background status does not expose another member's lock");
        }
        failProvider=false;gate=new Promise(r=>{release=r;});
        const body={retry_token:previous,...(pay?{key:"dream-cast-credits"}:{}),...(episode?{rest:[2,3]}:{})};
        const one=call(episode,body);
        while(providerCalls===spent)await new Promise(r=>setTimeout(r,0));
        const two=await call(episode,body);
        ok(!two.ok&&!two.started&&jobs===2&&holds===(pay?1:0),"double tap claims only one new job");
        const writing=await call(episode,{...body,retry_token:run.token});
        ok(!writing.ok&&!writing.started&&jobs===2,"confirmation against writing run refused");
        release();gate=null;
        const response=await one;await drain();
        ok((episode?response.started:response.ok)&&jobs===2&&settlements===(pay?1:0)&&stages.length===1,"confirmed retry saves once with original selected payment");
        if(episode)ok(response.queued===0&&fake.scenes.length===5,"confirmation never queues later episodes");
        ok(!(await call(episode,body)).started,"consumed confirmation cannot start another job");
      }
    }
  }finally{if(release)release();delete globalThis.EdgeRuntime;delete globalThis.fauxKie;delete globalThis.fauxSettings;delete fake.auth;fake.rpc=origRpc;fake.from=origFrom;globalThis.Deno.env.get=origEnv;}
 }
 console.log("story_writer_reset: "+n+" offline checks passed"+(baseline?" (against original live file).":"."));
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.rmSync(temp,{recursive:true,force:true}));

