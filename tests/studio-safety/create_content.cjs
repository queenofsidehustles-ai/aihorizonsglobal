"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const root=path.resolve(__dirname,"../.."), cc=require(path.join(root,"hq/create-content.js"));
const html=fs.readFileSync(path.join(root,"hq/index.html"),"utf8");
let passed=0;function test(name,fn){return Promise.resolve().then(fn).then(()=>{passed++;console.log("PASS",name);});}
const tests=[];
tests.push(["three distinct directions and consistent order",()=>{const x=cc.ideas();assert.deepEqual(x.map(i=>i.tag),["Your lane","A fresh perspective","Something unexpected"]);assert.equal(new Set(x.map(i=>i.vision)).size,3)}]);
tests.push(["saved focus changes lane",()=>{assert.notEqual(cc.ideas({goal:"business"})[0].title,cc.ideas({goal:"brands"})[0].title);assert.notEqual(cc.ideas({goal:"page"})[0].title,cc.ideas({goal:"business"})[0].title)}]);
tests.push(["unknown goal falls back safely",()=>assert.deepEqual(cc.ideas({goal:"__proto__"}),cc.ideas())]);
tests.push(["seed retained in every direction",()=>{const seed="Ann sipping coffee in Accra, red dress";assert(cc.ideas({goal:"page",seed}).every(x=>x.vision.startsWith(seed)&&x.vision.includes("keep all requested details")))}]);
tests.push(["new round changes actual vision",()=>{let a=cc.ideas({seed:"Coffee",turn:0}),b=cc.ideas({seed:"Coffee",turn:1});assert(b.every((x,i)=>x.vision!==a[i].vision))}]);
tests.push(["empty plans rejected and bounded",()=>{assert.equal(cc.plan({vision:"  "}),null);assert.equal(cc.plan({title:"t".repeat(100),vision:"x".repeat(700)}).vision.length,600);assert.equal(cc.plan({title:"t".repeat(100),vision:"x"}).title.length,80)}]);
tests.push(["fallback concepts no network or payment",()=>{const src=fs.readFileSync(path.join(root,"hq/create-content.js"),"utf8");assert(!/\b(fetch|mkRun|walSpend|createSignedUrl)\s*\(/.test(src))}]);
tests.push(["new name in Home, rail and Create menu, old route retained",()=>{assert(html.includes('<b>Create Content</b>'));assert(html.includes('Create Content<small>Develop an original idea'));assert(html.includes('data-view="scenes"'));assert(html.includes('["scenes","✨","Create Content"'));assert(html.includes('src="create-content.js?v=12"'))}]);
class E{constructor(tag,cls,text){this.tag=tag;this.cls=cls;this.text=text||"";this.children=[];this.value="";this.attrs={};}append(...x){this.children.push(...x)}setAttribute(k,v){this.attrs[k]=v}focus(){this.focused=true}scrollIntoView(){}}
function harness(api,generate,storage=new Map()){
  let tree=new E("root"),body=new E("body"), paid=0;
  const context={IS_LIVE:false,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},AbortSignal,SB_URL:"https://test.invalid",SB_KEY:"anon",fetch:api||(()=>Promise.reject(Error("offline"))),CREATE_CONTENT:cc,me:{id:"a"},curPane:"scenes",picsOwn:false,scWho:{lock:"",id:"char",sheet_path:"sheet"},sbS:{edit:{}},isToon:s=>s==="toon",firstOn:()=>false,document:{body:{classList:{remove(){}}}},el:(...a)=>new E(...a),$:()=>body,sb:{auth:{getSession:async()=>({data:{session:{access_token:"test-token",user:{id:"a"}}}})},from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{goal:"business"}})})})})},ENG:{budget:{cents:2},gpt:{cents:5}},wal:{prices:null},walPays:()=>false,walFmt:String,sbEng:()=>context.sbS.eng||"budget",sbReady:()=>!!context.scWho?.sheet_path,sbText:()=>context.sbS.edit.SCENE,toast:()=>{},sbShowResult:(out,L)=>out.append(context.ccFilmBox({id:L.shoot_id},L,{onclip:async()=>{}})),mkRun:async(body)=>{paid++;if(!generate)throw Error("must not generate");return generate(body)}};
  const source=html.slice(html.indexOf("let ccFlow=null;"),html.indexOf("function sbDraw(){",html.indexOf("let ccFlow=null;")));
  vm.createContext(context);vm.runInContext(source,context);
  context.sbDraw=()=>{tree=new E("root");return context.ccDraw(tree)||context.ccProduction(tree);};
  const flat=n=>[n,...n.children.filter(x=>x instanceof E).flatMap(flat)],find=(text)=>flat(tree).find(n=>n.text===text||n.children.some(x=>x instanceof E&&x.text===text));
  const tap=text=>{const n=flat(tree).find(n=>n.onclick&&(n.text===text||n.children.some(x=>x instanceof E&&x.text===text)));assert(n,"missing "+text);assert(!n.disabled,"disabled "+text);return n.onclick();},input=(id,value)=>{const n=flat(tree).find(x=>x.id===id);assert(n);n.value=value;n.oninput();};
  context.sbDraw();return {context,tap,input,find,node:id=>flat(tree).find(x=>x.id===id),change:(id,value)=>{const n=flat(tree).find(x=>x.id===id);assert(n,"missing "+id);n.value=value;n.onchange();},paid:()=>paid};
}
tests.push(["direct idea review and explicit handoff do not create anything",()=>{const x=harness();x.tap("I have an idea");x.input("ccSeed","Ann in Accra");x.tap("Review my idea");assert.equal(x.context.sbS.edit.SCENE,undefined);x.input("ccVision","Ann in Accra with a blue dress");x.tap("Continue to my picture");assert.equal(x.context.sbS.edit.SCENE,"Ann in Accra with a blue dress");assert.equal(x.paid(),0)}]);
tests.push(["inspiration reads saved focus and offers three distinct ideas",async()=>{const x=harness();x.tap("Inspire me");await new Promise(r=>setImmediate(r));assert(x.find("A day behind the brand"));assert(x.find("A cinematic detail"));assert(x.find("A little movie moment"));x.tap("Show me different ideas");await new Promise(r=>setImmediate(r));assert(x.find("The little details"));assert.equal(x.paid(),0)}]);
tests.push(["develop idea preserves seed when handoff selected",async()=>{const x=harness();x.tap("Help me develop an idea");x.input("ccSeed","Coffee in Ghana");x.tap("Show me three concepts");await new Promise(r=>setImmediate(r));x.tap("A day behind the brand");x.tap("Continue to my picture");assert(x.context.sbS.edit.SCENE.startsWith("Coffee in Ghana"));assert.equal(x.paid(),0)}]);
tests.push(["guided, cartoon, outfit and existing drafts bypass starter",()=>{const x=harness();x.context.firstOn=()=>true;assert.equal(x.context.sbDraw(),false);x.context.firstOn=()=>false;x.context.scWho.lock="toon";assert.equal(x.context.sbDraw(),false);x.context.scWho.lock="";x.context.picsOwn="outfit";assert.equal(x.context.sbDraw(),false);x.context.picsOwn=false;x.context.sbS.edit.SCENE="old";assert.equal(x.context.sbDraw(),false);x.context.sbS.edit={};x.context.sbS.prod={id:"old"};assert.equal(x.context.sbDraw(),false)}]);
tests.push(["live site: no way into the test-only Director, even from an open draft",()=>{const x=harness();x.context.IS_LIVE=true;x.tap("I have an idea");x.input("ccSeed","A lip combo by my window");x.tap("Review my idea");x.tap("Plan a short video");assert(!x.find("Plan multiple shots"));assert(x.find("Review starting picture cost"));x.context.ccState().directorOpen=true;x.context.sbDraw();assert(!x.find("Let Dramatina direct it")&&!x.find("Resume a Director video"));assert(x.find("Review starting picture cost"));x.context.IS_LIVE=false;x.context.sbDraw();assert(x.find("Plan multiple shots"));assert.equal(x.paid(),0)}]);
tests.push(["customize enters the existing builder",()=>{const x=harness();x.tap("Customize my scene");assert.equal(x.context.sbDraw(),false)}]);
tests.push(["account change clears unsubmitted starter input",()=>{const x=harness();x.tap("I have an idea");x.input("ccSeed","private idea");x.context.me={id:"b"};x.context.sbDraw();assert(x.find("I have an idea"));x.tap("I have an idea");assert.equal(x.context.ccState().seed,"") }]);
const sample=[1,2,3].map(i=>({title:"Idea "+i,description:"Description "+i,format:"Lifestyle picture",direction:"Direction "+i}));
tests.push(["valid AI concepts preserve seed and three fixed directions",()=>{const x=cc.remote(sample,"Keep my red dress");assert.equal(x.length,3);assert(x.every(y=>y.vision.startsWith("Keep my red dress")));assert.equal(x[0].tag,"Your lane")}]);
tests.push(["malformed and duplicate AI output falls back",()=>{assert.equal(cc.remote([sample[0]]),null);assert.equal(cc.remote([sample[0],sample[0],sample[0]]),null);assert.equal(cc.remote(sample.map(x=>({...x,direction:"x".repeat(191)}))),null)}]);
tests.push(["AI request is authenticated, explicit, and does not spend picture credits",async()=>{let requests=0;const x=harness(async(url,config)=>{requests++;assert(url.endsWith("/creative-plan"));assert.equal(config.headers.Authorization,"Bearer test-token");assert.equal(JSON.parse(config.body).seed,"Coffee");return {ok:true,json:async()=>({ideas:sample})}});x.tap("Help me develop an idea");x.input("ccSeed","Coffee");assert.equal(requests,0);x.tap("Show me three concepts");await new Promise(r=>setImmediate(r));assert.equal(requests,1);assert(x.find("Idea 1"));x.tap("Idea 1");x.tap("Continue to my picture");assert(x.context.sbS.edit.SCENE.startsWith("Coffee"));assert.equal(x.paid(),0)}]);
tests.push(["stale AI response cannot overwrite a new request",async()=>{let finish;const x=harness(()=>new Promise(r=>{finish=r}));x.tap("Inspire me");await new Promise(r=>setImmediate(r));x.tap("← Back");x.tap("I have an idea");x.input("ccSeed","New idea");finish({ok:true,json:async()=>({ideas:sample})});await new Promise(r=>setImmediate(r));assert.equal(x.context.ccState().stage,"idea");assert.equal(x.context.ccState().seed,"New idea") }]);
tests.push(["guided video starts with picture, both approvals explicit and no automatic clip",async()=>{
 const calls=[];const x=harness(null,async body=>{calls.push(body);return {url:"https://example.invalid/result",shoot_id:"saved-picture",credits:4}});
 x.tap("I have an idea");x.input("ccSeed","  Coffee on a rooftop in Accra  ");x.tap("Review my idea");x.tap("Plan a short video");
 assert(x.find("Review starting picture cost"));assert.equal(calls.length,0);
 await x.tap("Review starting picture cost");assert.equal(calls.length,1);assert.equal(calls[0].confirm,true);assert.equal(calls[0].mode,"scene");assert(calls[0].scene.includes("Coffee on a rooftop in Accra"));
 assert(x.find("Turn this picture into a short video"));assert.equal(calls.length,1);
 x.input("ccMotion","Sip coffee slowly");await x.tap("Silent · 5 sec · about 21¢");
 assert.equal(calls.length,2);assert.equal(calls[1].mode,"move");assert.equal(calls[1].shoot_id,"saved-picture");assert.equal(calls[1].motion,"Sip coffee slowly");assert.equal(calls[1].confirm,true);
}]);
tests.push(["picture cancel leaves plan and never offers a clip",async()=>{
 const x=harness(null,async()=>null);x.tap("I have an idea");x.input("ccSeed","Quiet café");x.tap("Review my idea");x.tap("Continue to my picture");await x.tap("Review picture cost");
 assert(x.find("Review picture cost"));assert(!x.find("Turn this picture into a short video"));assert.equal(x.context.sbS.last,null);
}]);
tests.push(["picture approval disabled without a ready character",()=>{
 const x=harness();x.context.scWho.sheet_path="";x.tap("I have an idea");x.input("ccSeed","Quiet café");x.tap("Review my idea");x.tap("Continue to my picture");assert.throws(()=>x.tap("Review picture cost"),/disabled Review picture cost/);assert.equal(x.paid(),0);
}]);
tests.push(["change idea returns to review without rebuilding or spending",()=>{
 const x=harness();x.tap("I have an idea");x.input("ccSeed","Quiet café");x.tap("Review my idea");x.tap("Plan a short video");x.tap("Change my idea");assert.equal(x.context.ccState().stage,"review");assert.equal(x.context.ccState().choice.vision,"Quiet café");assert.equal(x.paid(),0);
}]);
tests.push(["explicit confirmation is not a timed auto-start and never reaches server when canceled",async()=>{
 let requests=0,hold;const context={kieKeyGet:()=>"key",payFor:async()=>({who:"Ann",cents:2}),payHold:async p=>{hold=p;return false},mkCall:()=>{requests++;},mkId:()=>"id"};
 vm.createContext(context);vm.runInContext(html.slice(html.indexOf("async function mkRun("),html.indexOf("async function mkFind(")),context);
 assert.equal(await context.mkRun({mode:"scene",confirm:true}),null);assert.equal(hold.bulk,true);assert.equal(requests,0);
}]);
tests.push(["caption defaults follow member focus without requiring a prompt",()=>{assert.equal(cc.captionGoal("business"),"Promote or sell");assert.equal(cc.captionGoal("brands"),"Promote or sell");assert.equal(cc.captionGoal("page"),"Start a conversation");assert.equal(cc.captionGoal(""),"Entertain")}]);
tests.push(["caption drafts isolated by account and media, and no unsaved keys",()=>{const m={shootId:"row",videoPath:"user/clip.mp4"};assert.notEqual(cc.captionKey("one",m,"Picture"),cc.captionKey("one",m,"Video clip"));assert.notEqual(cc.captionKey("one",m,"Picture"),cc.captionKey("two",m,"Picture"));assert.equal(cc.captionKey("",m,"Picture"),"");assert.equal(cc.captionKey("one",{},"Picture"),"");assert.equal(cc.captionKey("one",m,"Picture"),cc.captionKey("one",{shootId:"row"},"Picture"))}]);
tests.push(["ready-to-post buttons use saved media and do not launch the writer automatically",()=>{
 const calls=[],meta={id:"saved",title:"Coffee",picture_path:"p",video_path:"v"};const L={uid:"one",shoot_id:"saved",title:"Coffee",vision:"Coffee in Accra",focus:"business",motion:"Sip"};
 const ctx={CREATE_CONTENT:cc,me:{id:"one"},el:(...a)=>new E(...a),captionOpen:(...a)=>calls.push(a),saveFile:()=>{},shootUrl:()=>{}};
 vm.createContext(ctx);vm.runInContext(html.slice(html.indexOf("function ccPostActions("),html.indexOf("async function sbShowResult(")),ctx);
 const p=ctx.ccPostActions(meta,L,"picture"),v=ctx.ccPostActions(meta,L,"video");assert.equal(calls.length,0);
 p.children.find(x=>x.text==="Write my picture caption").onclick();v.children.find(x=>x.text==="Write my video caption").onclick();
 assert.equal(calls[0][0].videoPath,"");assert.equal(calls[0][0].formats[0],"Picture");assert.equal(calls[0][0].shootId,"saved");assert.equal(calls[0][1].goal,"Promote or sell");assert.equal(calls[1][0].videoPath,"v");assert.equal(calls[1][0].formats[0],"Video clip");
 ctx.me={id:"another"};p.children[1].onclick();assert.equal(calls.length,2);
}]);
tests.push(["caption modal separates picture and video drafts and hides video posting for picture",async()=>{
 class D extends E{constructor(...a){super(...a);this.style={};this.dataset={};this.textContent=this.text;this.open=false}replaceChildren(...x){this.children=x}showModal(){this.open=true}close(){this.open=false}remove(){}}
 const store=new Map(),body=new D("body"),requests=[];
 const meta={title:"Coffee",shootId:"s",videoPath:"u/v.mp4",formats:["Video clip","Picture"]};
 const context={CREATE_CONTENT:cc,me:{id:"u"},window:{},SB_URL:"https://test.invalid",SB_KEY:"anon",AbortSignal,el:(...a)=>new D(...a),$:()=>null,document:{body},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},sb:{auth:{getSession:async()=>({data:{session:{access_token:"t",user:{id:"u"}}}})}},fetch:async(url,opts)=>{requests.push(opts.method||"GET");return{ok:true,json:async()=>({ready:false})}},postBox:host=>host.append(new D("post","", "video post tools")),copyText:()=>{}};
 vm.createContext(context);vm.runInContext(html.slice(html.indexOf("const CAP_GOALS="),html.indexOf("/* 📲 Post it:")),context);
 store.set("dc_cap_"+meta.videoPath,JSON.stringify({hook:"Old video hook",caption:"Old video caption"}));
 context.captionOpen(meta);await new Promise(r=>setImmediate(r));const d=body.children[0],flat=n=>[n,...n.children.filter(x=>x instanceof D).flatMap(flat)],all=()=>flat(d);const fmt=all().find(x=>x.tag==="select");const hook=()=>all().filter(x=>x.tag==="textarea")[1];const cap=()=>all().filter(x=>x.tag==="textarea")[2];
 assert.equal(hook().value,"Old video hook");assert(all().some(x=>x.text==="video post tools"));fmt.value="Picture";fmt.onchange();assert.equal(hook().value,"");assert(!all().some(x=>x.text==="video post tools"));hook().value="Picture hook";cap().value="Picture caption";cap().oninput();
 fmt.value="Video clip";fmt.onchange();assert.equal(hook().value,"Old video hook");assert(all().some(x=>x.text==="video post tools"));fmt.value="Picture";fmt.onchange();assert.equal(hook().value,"Picture hook");assert.equal(cap().value,"Picture caption");assert.deepEqual(requests,["GET"]);
}]);
tests.push(["alternative AI concepts cannot repeat the previous title",()=>{assert.equal(cc.remote(sample,"",["idea 1"]),null);assert(cc.remote(sample,"",["Different title"]))}]);
tests.push(["video redraw while filming recovers controls and preserves filmed movement",async()=>{
 let finish;const x=harness(null,async body=>body.mode==="scene"?{url:"picture",shoot_id:"saved"}:new Promise(r=>{finish=r}));
 x.tap("I have an idea");x.input("ccSeed","Café");x.tap("Review my idea");x.tap("Plan a short video");await x.tap("Review starting picture cost");
 x.input("ccMotion","Sip coffee");const pending=x.tap("Silent · 5 sec · about 21¢");x.context.sbDraw();assert.throws(()=>x.tap("Silent · 5 sec · about 21¢"),/disabled/);
 finish({url:"clip",shoot_id:"saved"});await pending;assert.equal(x.context.sbS.last.filming,false);assert.equal(x.context.sbS.last.filmedMotion,"Sip coffee");x.input("ccMotion","Wave");assert.equal(x.context.sbS.last.filmedMotion,"Sip coffee");assert.equal(x.paid(),2);
}]);
tests.push(["approved creation is removed on account switch",async()=>{const x=harness(null,async()=>({url:"private",shoot_id:"saved"}));x.tap("I have an idea");x.input("ccSeed","Private concept");x.tap("Review my idea");x.tap("Continue to my picture");await x.tap("Review picture cost");x.context.me={id:"other"};x.context.sbDraw();assert(x.find("I have an idea"));assert.equal(x.context.sbS.last,null);assert.equal(x.context.sbS.edit.SCENE,undefined)}]);
tests.push(["explicit approval never auto-retries a failed paid job",async()=>{
 let starts=0,holds=0;const context={kieKeyGet:()=>"key",payFor:async()=>({who:"Ann",cents:2}),payHold:async()=>{holds++;return true},mkCall:async()=>{starts++;return {ok:true,job_id:"x"}},mkWait:async()=>({failed:true,error:"provider busy"}),mkBusy:()=>true,mkId:()=>"id",mkErr:()=>{},MK_DOWN:"down",mkSleep:async()=>{}};
 vm.createContext(context);vm.runInContext(html.slice(html.indexOf("async function mkRun("),html.indexOf("async function mkFind(")),context);
 assert.equal(await context.mkRun({mode:"move",confirm:true}),null);assert.equal(starts,1);assert.equal(holds,1);
}]);
tests.push(["My Creations tip is accurate even when saved albums exist",()=>{assert(html.includes("Want to make something new? Tap Create Content. Your saved pictures and clips appear here."));assert(!html.includes("Nothing here yet. Tap Create Content and make your first picture. It lands here."))}]);
tests.push(["Create Content approval discloses estimate and temporary wallet reserve",async()=>{
 const context={payName:()=>"Nova",walPays:()=>true,wal:{prices:{budget:3,gpt:8,veo:23,per_second:{5:16}}},walFmt:String,kieKeyGet:()=>"key",ENG:{budget:{cents:2},gpt:{cents:5}}};
 vm.createContext(context);vm.runInContext(html.slice(html.indexOf("async function payFor("),html.indexOf("// ---------- Story Room",html.indexOf("async function payFor("))),context);
 for(const [body,price,reserve,max] of [[{mode:"scene"},"about 3 credits",7,7],[{mode:"scene",quality:"gpt"},"up to 8 credits",undefined,8],[{mode:"move",engine:"veo",seconds:8},"about 23 credits",46,46]]){
  const q=await context.payFor({...body,confirm:true});assert.equal(q.price,price);assert.equal(q.reserve,reserve);assert.equal(q.maxCredits,max);assert.equal(q.approvedPay,"credits");assert(q.ask);
 }
 assert.equal((await context.payFor({mode:"scene"})).reserve,7);
 assert.equal((await context.payFor({mode:"outfit",outfit_image:"photo"})).maxCredits,8);
 context.walCharFor=async()=>({n:0,text:"Included (0 credits)"});assert.equal((await context.payFor({mode:"sheet",character_id:"char"})).maxCredits,0);
 const directed=html.slice(html.indexOf("function mkDirect("),html.indexOf("function mkFillBlanks("));assert(directed.includes("seconds:st.secs, confirm:true"),"Make it move Director must show the credit reserve and require explicit approval");
 const speech=await context.payFor({mode:"move",engine:"seedance_sound",seconds:5,confirm:true});assert.equal(speech.price,"about 16 credits");assert.equal(speech.reserve,32);
 context.wal.prices=null;assert((await context.payFor({mode:"scene"})).priceUnavailable);context.walPays=()=>false;assert.equal((await context.payFor({mode:"scene"})).approvedPay,"own");
 assert(html.includes('row("Temporarily reserved"'));assert(html.includes('if(shortReserve){go.disabled=true'));assert(html.includes("Unused credits come back"));
}]);
tests.push(["free plan is restored after refresh, scoped to the member, and retained until approval",()=>{
 const storage=new Map(),a=harness(null,null,storage);a.tap("I have an idea");a.input("ccSeed","Coffee in Accra");a.tap("Review my idea");a.input("ccVision","Coffee in Accra, blue dress");
 const b=harness(null,null,storage);assert.equal(b.context.ccState().choice.vision,"Coffee in Accra, blue dress");assert.equal(b.paid(),0);
 b.context.me={id:"other"};b.context.sbDraw();assert(b.find("I have an idea"));
 b.context.me={id:"a"};b.context.sbDraw();assert(b.find("Continue to my picture"));b.tap("Continue to my picture");assert.equal(storage.size,1);assert.equal(b.paid(),0);
 assert.equal(cc.freeDraft({stage:"applied",seed:"Do not restore",job:"paid"}),null);
 const safe=cc.freeDraft({stage:"idea",seed:"My idea",job:"paid",url:"private"});assert(!("job" in safe));assert(!("url" in safe));
}]);
tests.push(["only an actually approved job clears the free plan; cancellation keeps it",async()=>{
 const storage=new Map(),x=harness(null,async()=>null,storage);x.tap("I have an idea");x.input("ccSeed","Coffee");x.tap("Review my idea");x.tap("Continue to my picture");await x.tap("Review picture cost");assert.equal(storage.size,1);
 const y=harness(null,async body=>{body.onjob("approved-job");return null;},storage);y.tap("Continue to my picture");await y.tap("Review picture cost");assert.equal(storage.size,0);
}]);
tests.push(["wallet members can choose silent clips with credit prices before any video is made",async()=>{
 const x=harness(null,async body=>({url:"picture",shoot_id:"saved"}));x.context.walPays=()=>true;x.context.wal.prices={budget:3,gpt:8,veo:23,per_second:{5:31}};
 x.tap("I have an idea");x.input("ccSeed","Coffee");x.tap("Review my idea");x.tap("Plan a short video");await x.tap("Review starting picture cost");
 assert(x.find("Silent · 5 sec · about 31 credits"));assert(x.find("With sound · 8 sec · about 23 credits"));assert.equal(x.paid(),1);
}]);
tests.push(["all six Director starter plans have 15 seconds, continuity and reference checklists",()=>{
 for(const {id} of cc.directorTypes){const p=cc.directorPlan({type:id,vision:"My idea",sound:"natural"});assert.equal(p.shots.reduce((a,x)=>a+x.seconds,0),15);assert.equal(p.sound,"natural");assert(p.references.includes("Saved character sheet"));assert(p.shots.every(x=>x.camera&&x.action&&x.ending));assert(p.continuity.includes("exact product size"));}
 const lip=cc.directorPlan({type:"lip",vision:"Red lips"});assert(lip.references.includes("Bare-lip close-up"));assert(lip.continuity.includes("Only the lip makeup changes"));assert(lip.shots[1].action.includes("liner"));assert(lip.shots[3].action.includes("gloss"));
}]);
tests.push(["Director validates AI duration and bounded fields",()=>{
 const settings={type:"lip",vision:"My red lip combo"},p=cc.directorPlan(settings);
 assert(cc.directorRemote(p.shots,settings)); const four=[3,4,4,4].map(seconds=>({...p.shots[0],seconds}));assert.equal(cc.directorRemote(four,settings),null);assert(cc.directorRemote(four,{...settings,type:"cooking"}));assert.equal(cc.directorRemote([{...p.shots[0],seconds:7},...p.shots.slice(1)],settings),null);
 assert.equal(cc.directorRemote(p.shots.map(x=>({...x,action:"x".repeat(281)})),settings),null);assert.equal(cc.directorPlan({type:"__proto__",vision:"idea"}),null);
}]);
tests.push(["free Director shows fallback, hides paid controls and restores edited shots",async()=>{
 const storage=new Map(),x=harness(null,null,storage);x.tap("I have an idea");x.input("ccSeed","My coffee break");x.tap("Review my idea");x.tap("Plan a short video");x.tap("Plan multiple shots");assert(!x.find("Review starting picture cost"));
 await x.tap("Plan my shots");assert(x.find("Studio starter plan"));assert(x.find("Pictures to prepare"));x.input("ccShot0","Show my red cup");assert.equal(x.paid(),0);
 const y=harness(null,null,storage);y.tap("Plan a short video");y.tap("Plan multiple shots");assert.equal(y.context.ccState().director.shots[0].action,"Show my red cup");assert(!y.find("Review starting picture cost"));y.tap("Back to single clip");assert(y.find("Review starting picture cost"));assert.equal(y.paid(),0);
}]);
tests.push(["Director requests AI only on explicit click, no paid generation",async()=>{
 let requests=0;const x=harness(async(url,config)=>{requests++;assert(url.endsWith("/creative-plan"));const body=JSON.parse(config.body);assert.equal(body.mode,"director");assert.equal(body.seed,"My idea");return {ok:true,json:async()=>({shots:cc.directorPlan({vision:body.seed}).shots})};});
 x.tap("I have an idea");x.input("ccSeed","My idea");x.tap("Review my idea");x.tap("Plan a short video");x.tap("Plan multiple shots");assert.equal(requests,0);await x.tap("Plan my shots");assert.equal(requests,1);assert(x.find("Your shot plan"));assert.equal(x.paid(),0);
}]);
tests.push(["leaving the Director discards a late response",async()=>{
 let finish;const x=harness(()=>new Promise(r=>{finish=r}));x.tap("I have an idea");x.input("ccSeed","New idea");x.tap("Review my idea");x.tap("Plan a short video");x.tap("Plan multiple shots");const promise=x.tap("Plan my shots");await new Promise(r=>setImmediate(r));x.tap("Back to single clip");finish({ok:true,json:async()=>({shots:cc.directorPlan({vision:"New idea"}).shots})});await promise;assert(!x.context.ccState().director);assert(x.find("Review starting picture cost"));assert.equal(x.paid(),0);
}]);
const pictureId="11111111-1111-4111-8111-111111111111",productId="22222222-2222-4222-8222-222222222222",setId="33333333-3333-4333-8333-333333333333",castId="44444444-4444-4444-8444-444444444444";
const priceList={gpt:8,per_second:{15:93}};
tests.push(["reference roles require exact products and stage frame briefs preserve previous state",()=>{
 const lip=cc.directorPlan({type:"lip",vision:"Red lip combo"});assert.deepEqual(cc.directorSlots("lip").filter(x=>x.required).map(x=>x.id),["liner","color","gloss"]);
 const frames=cc.directorFramePlan(lip);assert.equal(frames.length,5);assert(frames[0].start.includes("bare lips"));assert(frames[2].start.includes("Liner complete"));assert(frames[4].start.includes("Gloss visible"));assert(frames.every(x=>x.brief.includes("Only the lip makeup changes")));
}]);
tests.push(["combined estimate counts missing frames, uses ordinary video price not Tap & Go markup, fails closed",()=>{
 const p=cc.directorPlan({type:"lip",vision:"Red lip combo"});
 assert.deepEqual(cc.directorEstimate(p,{shot0:true,shot2:true},{...priceList,ready:123}),{max:117,pictureMax:24,newPictures:3,reusedPictures:2,film:93,pictureTotal:24,total:117,reserve:117});
 assert.equal(cc.directorEstimate(p,{},null),null);assert.equal(cc.directorEstimate(p,{}, {gpt:8,per_second:{15:0}}),null);assert.equal(cc.directorEstimate(p,{}, {gpt:8,per_second:{15:"93"}}),null);
}]);
tests.push(["reference drafts preserve only valid role IDs and never store uploaded media",()=>{
 const p=cc.directorPlan({type:"skincare",vision:"Serum"});p.selections={outfit:{kind:"picture",id:pictureId,url:"https://private",data:"base64"},product:{kind:"product",id:productId},shot0:{kind:"picture",id:"bad"},shot9:{kind:"picture",id:pictureId}};p.prepCharacter=castId;p.files={product:"private"};
 const r=cc.freeDraft({stage:"review",choice:{title:"Serum",vision:"Serum"},director:p});assert.deepEqual(r.director.selections,{outfit:{kind:"picture",id:pictureId},product:{kind:"product",id:productId}});assert(!JSON.stringify(r).includes("private"));assert(!JSON.stringify(r).includes("base64"));assert.equal(r.director.prepCharacter,castId);
}]);
tests.push(["reference matches must be unambiguous and explicit in the idea",()=>{
 const a={id:productId,kind:"product",title:"Rose Serum"},b={id:setId,kind:"place",title:"Rose Serum"};
 assert.equal(cc.directorMatch("Use my Rose Serum", [a,b],"product"),a);assert.equal(cc.directorMatch("Use my serum", [a,b],"product"),null);assert.equal(cc.directorMatch("Use Rose Serum",[a,{...a,id:pictureId}],"product"),null);
}]);
function prepHarness(storage=new Map()){
 const x=harness(null,null,storage);x.context.scWho={id:castId,name:"Ann",sheet_path:"sheet",lock:""};
 const reads=[],walletCalls=[];
 const records={shoot_list:[{id:pictureId,title:"Ann in red",picture_path:"a/shot"}],my_products:[{id:productId,title:"Rose Serum",image_path:"a/product"}],story_series:[{id:"series"}],story_sets:[{id:setId,place:"Rose Studio",picture_path:"a/place"}]};
 x.context.sb.from=table=>{const q={select(){return q},eq(k,v){reads.push([table,k,v]);return q},not(){return q},order(){return q},in(k,v){reads.push([table,k,v]);return q},limit(){return Promise.resolve({data:records[table]||[]})}};return q;};
 x.context.walPays=()=>true;x.context.walCall=async body=>{walletCalls.push(body);return{ok:true,on:true,prices:priceList}};x.context.shootUrl=async()=>null;
 return {x,reads,walletCalls};
}
tests.push(["preparation retrieves own assets only, estimates all shots, reuses saved frame for free",async()=>{
 const {x,reads,walletCalls}=prepHarness();x.tap("I have an idea");x.input("ccSeed","Use Rose Serum in Rose Studio");x.tap("Review my idea");x.tap("Plan a short video");x.tap("Plan multiple shots");await x.tap("Plan my shots");await x.tap("Find my saved pictures");
 assert(reads.some(r=>r[0]==="shoot_list"&&r[1]==="user_id"&&r[2]==="a"));assert(reads.some(r=>r[0]==="shoot_list"&&r[1]==="character_id"&&r[2]===castId));assert(reads.some(r=>r[0]==="my_products"&&r[1]==="user_id"&&r[2]==="a"));assert(reads.some(r=>r[0]==="story_sets"&&r[1]==="user_id"&&r[2]==="a"));assert.deepEqual(walletCalls.map(r=>r.action),["wallet"]);
 assert(x.find("Up to 133 credits"));assert(x.find("Use suggested: Rose Serum"));x.tap("Use suggested: Rose Serum");assert.equal(x.context.ccState().director.selections.product.id,productId);x.change("ccRefshot0",pictureId);assert(x.find("Up to 125 credits"));assert(x.find("1 reused shot picture · 0 credits"));assert(!x.find("Review starting picture cost"));assert.equal(x.paid(),0);
}]);
tests.push(["saved references recover after refresh and clear when the character changes",async()=>{
 const storage=new Map(),{x}=prepHarness(storage);x.tap("I have an idea");x.input("ccSeed","Use Rose Serum");x.tap("Review my idea");x.tap("Plan a short video");x.tap("Plan multiple shots");await x.tap("Plan my shots");await x.tap("Find my saved pictures");x.change("ccRefshot0",pictureId);
 const {x:y}=prepHarness(storage);y.tap("Plan a short video");y.tap("Plan multiple shots");await y.tap("Find my saved pictures");assert(y.find("Up to 125 credits"));
 y.context.scWho={...y.context.scWho,id:productId};y.context.sbDraw();await y.tap("Find my saved pictures");assert(y.find("Up to 133 credits"));assert.equal(y.paid(),0);
}]);
tests.push(["editing an action clears affected reused shot choices",async()=>{
 const {x}=prepHarness();x.tap("I have an idea");x.input("ccSeed","Use Rose Serum");x.tap("Review my idea");x.tap("Plan a short video");x.tap("Plan multiple shots");await x.tap("Plan my shots");await x.tap("Find my saved pictures");x.change("ccRefshot0",pictureId);x.input("ccShot0","Show the bottle");x.context.sbDraw();assert(x.find("Up to 133 credits"));assert.equal(x.paid(),0);
}]);
tests.push(["device upload stays in memory and is not sent or saved to a draft",async()=>{
 const storage=new Map(),{x}=prepHarness(storage);x.context.FileReader=class {readAsDataURL(){this.result="data:image/png;base64,PRIVATE";this.onload();}};x.context.Image=class {set src(v){this.onload();}};
 x.tap("I have an idea");x.input("ccSeed","Use Rose Serum");x.tap("Review my idea");x.tap("Plan a short video");x.tap("Plan multiple shots");await x.tap("Plan my shots");await x.tap("Find my saved pictures");
 const f=x.node("ccRefFileproduct");f.files=[{type:"image/png",size:100,name:"My serum.png"}];f.onchange();
 assert(x.find("From this device: My serum.png"));assert(![...storage.values()].join("").includes("PRIVATE"));assert.equal(x.paid(),0);
}]);
tests.push(["a missing optional library does not hide the other sources",async()=>{
 const {x}=prepHarness(),from=x.context.sb.from;
 x.context.sb.from=table=>{if(table==="story_sets")return {select(){return this},eq(){return this},not(){return this},limit(){return Promise.resolve({error:"missing table"})}};return from(table);};
 x.tap("I have an idea");x.input("ccSeed","Use Rose Serum");x.tap("Review my idea");x.tap("Plan a short video");x.tap("Plan multiple shots");await x.tap("Plan my shots");await x.tap("Find my saved pictures");
 assert(x.find("Some saved pictures could not be loaded. You can add device pictures, or try again."));assert(x.find("Use suggested: Rose Serum"));assert.equal(x.paid(),0);
}]);
tests.push(["a Director quote shows the approved maximum, cancellation starts no jobs",async()=>{
 const {x}=prepHarness();x.tap("I have an idea");x.input("ccSeed","A coffee video");x.tap("Review my idea");x.tap("Plan a short video");x.tap("Plan multiple shots");await x.tap("Plan my shots");await x.tap("Find my saved pictures");
 const calls=[];x.context.MK_URL="https://test.invalid/studio-make";x.context.fetch=async(url,opts)=>{const a=JSON.parse(opts.body);calls.push(a.action);return{json:async()=>a.action==="director_capability"?{ok:true}:{ok:true,run_id:"test-run",max:141,picture_count:4,video_cap:93}};};
 await x.tap("Get my final total");assert.deepEqual(calls,["director_capability","director_quote"]);assert(x.find("Maximum 141 credits"));assert(x.find("Approve up to 141 credits"));x.tap("Back without spending");assert(x.find("Get my final total"));assert.equal(x.paid(),0);assert.deepEqual(calls,["director_capability","director_quote"]);
}]);
const toQuote=async(x,seed="Use Rose Serum")=>{x.tap("I have an idea");x.input("ccSeed",seed);x.tap("Review my idea");x.tap("Plan a short video");x.tap("Plan multiple shots");await x.tap("Plan my shots");await x.tap("Find my saved pictures");};
const bgHarness=storage=>{const {x}=prepHarness(storage);const ok=[];Object.assign(x.context,{MK_URL:"https://test.invalid/studio-make",mkSleep:()=>Promise.resolve(),walLoad:()=>Promise.resolve(),walShow(){},mkOk:(...a)=>ok.push(a),goCreation(){},zoomOpen(){},location:{hash:""},$:()=>null,gptShrink:async()=>"data:image/jpeg;base64,SMALL"});x.context.document.body.append=()=>{};return {x,ok};};
tests.push(["filming switched off: her price only, nothing to approve",async()=>{
 const {x}=bgHarness();await toQuote(x,"Coffee");const calls=[];
 x.context.fetch=async(url,o)=>{const a=JSON.parse(o.body);calls.push(a.action);return{json:async()=>a.action==="director_capability"?{ok:true,open:false}:{ok:true,open:false,run_id:"r1",max:141,picture_count:4}};};
 await x.tap("Get my final total");assert(x.find("Maximum 141 credits"));assert(!x.find("Approve up to 141 credits"));assert(x.find("Filming isn't open yet, so this is only your price. Nothing was made or charged."));assert.deepEqual(calls,["director_capability","director_quote"]);assert.equal(x.paid(),0);
}]);
tests.push(["a device picture is saved by the server, never straight to storage",async()=>{
 const {x}=bgHarness();x.context.FileReader=class {readAsDataURL(){this.result="data:image/png;base64,BIG";this.onload();}};x.context.Image=class {set src(v){this.onload();}};
 await toQuote(x);const f=x.node("ccRefFileproduct");f.files=[{type:"image/png",size:100,name:"My serum.png"}];f.onchange();const sent=[];
 x.context.fetch=async(url,o)=>{if(!o)return{blob:async()=>({})};const a=JSON.parse(o.body);sent.push(a);return{json:async()=>a.action==="import_pic"?{ok:true,path:"a/director/x"}:{ok:true,open:true,run_id:"r1",max:141,picture_count:4}};};
 await x.tap("Get my final total");const up=sent.find(a=>a.action==="import_pic");assert.equal(up.target,"director");assert.equal(up.image,"data:image/jpeg;base64,SMALL");assert.deepEqual(sent.find(a=>a.action==="director_quote").refs.product,{kind:"upload",path:"a/director/x"});assert(!html.includes('"/director/"+mkId()'));
}]);
tests.push(["an approved video keeps going on another page and says when it's ready",async()=>{
 const {x,ok}=bgHarness(),c=x.context;await toQuote(x,"Coffee");c.Date=class extends Date{static now(){return (c.__t=(c.__t||1e12)+1000);}};let n=0;const calls=[];
 c.fetch=async(url,o)=>{const a=JSON.parse(o.body);calls.push(a.action);if(a.action==="director_approve")c.curPane="cast";return{json:async()=>a.action==="director_next"?(n++<2?{ok:true,status:"working",job_id:"j"+n,mode:n===2?"ready":"scene",index:0}:{ok:true,status:"done",charged:120,video_id:"v1"}):a.action==="check"?{status:"done"}:{ok:true,open:true,run_id:"r1",max:141,picture_count:4,balance:9}};};
 await x.tap("Get my final total");await x.tap("Approve up to 141 credits");assert.equal(calls.filter(a=>a==="director_approve").length,1);assert.equal(n,3);assert.equal(ok.length,1);assert(ok[0][0].includes("ready"));
}]);
tests.push(["after a refresh it picks up the same video, and never approves again",async()=>{
 const {x}=bgHarness(),c=x.context,calls=[];c.fetch=async(url,o)=>{const a=JSON.parse(o.body);calls.push(a.action);return{json:async()=>a.action==="director_active"?{ok:true,status:"paid",run_id:"r9"}:{ok:true,status:"done",charged:1,video_id:"v"}};};
 await c.ccBgAuto();await new Promise(r=>setTimeout(r,5));assert.deepEqual(calls,["director_active","director_next"]);
}]);
tests.push(["a wrong picture waits for her: keep going, or every credit back",async()=>{
 for(const use of [true,false]){const {x}=bgHarness(),c=x.context;await toQuote(x,"Coffee");c.Date=class extends Date{static now(){return (c.__t=(c.__t||1e12)+1000);}};let n=0,said=null;
 c.fetch=async(url,o)=>{const a=JSON.parse(o.body);if(a.action==="director_decide"){said=a;return{json:async()=>use?{ok:true,status:"paid"}:{ok:true,status:"failed",charged:0}};}return{json:async()=>a.action==="director_next"?(n++?{ok:true,status:"done",charged:120,video_id:"v1"}:{ok:true,status:"review",job_id:"j1",index:1,note:"The hand looks wrong.",url:"https://p"}):{ok:true,open:true,run_id:"r1",max:141,picture_count:4}};};
 await x.tap("Get my final total");await x.tap("Approve up to 141 credits");assert(x.find("Check shot picture 2"));await x.tap(use?"It looks good, keep going":"Stop and return my credits");assert.equal(said.use,use);assert.equal(said.job_id,"j1");assert(x.find(use?"Your video is saved":"Stopped. Every credit came back"));assert.equal(n,use?2:1);}
}]);
tests.push(["production never looks for a Director run at sign-in",()=>assert(html.includes("if(wal.test && !was) ccBgAuto();"))]);
tests.push(["the kind of video is read from her words",()=>{const g=cc.directorGuess;assert.equal(g("A lip combo at a warm vanity. Dark brown liner, caramel lip color, clear gloss"),"lip");assert.equal(g("Morning serum routine"),"skincare");assert.equal(g("Get ready with me for church"),"church");assert.equal(g("Cooking jollof rice"),"cooking");assert.equal(g("A funny skit about my wig"),"skit");for(const x of ["A trip on a ship with a clip","A coffee on a rooftop in Accra",""])assert.equal(g(x),"custom");}]);
tests.push(["shop and phone picture types are accepted, other files are not",async()=>{
 const {x}=prepHarness();x.context.FileReader=class {readAsDataURL(){this.result="data:x";this.onload();}};x.context.Image=class {set src(v){this.onload();}};await toQuote(x);
 const pick=(type,name)=>{const f=x.node("ccRefFileproduct");f.files=[{type,size:100,name}];f.onchange();};
 pick("application/pdf","list.pdf");assert(!x.find("From this device: list.pdf"));pick("image/svg+xml","a.svg");assert(!x.find("From this device: a.svg"));pick("image/avif","liner.avif");assert(x.find("From this device: liner.avif"));
}]);
tests.push(["lip combo: products first, one price, she approves the look and the pictures, then it joins by itself",async()=>{
 const {x}=bgHarness(),c=x.context;c.walCall=async()=>({ok:true,on:true,prices:{...priceList,picture_markup:1.5,video_markup:1.5}});c.Date=class extends Date{static now(){return (c.__t=(c.__t||1e12)+1000);}};
 x.tap("I have an idea");x.input("ccSeed","A lip combo by my window");x.tap("Review my idea");x.tap("Plan a short video");x.tap("Plan multiple shots");await x.tap("Plan my shots");
 assert(x.find("How your lip combo plays"));assert(!x.node("ccShot0"));await x.tap("Find my saved pictures");assert(x.find("Up to 200 credits"));assert(!x.find("Already have pictures for some shots? Reuse them here."));
 for(const k of ["liner","color","gloss"])x.change("ccRef"+k,productId);
 const sent=[];let step=0;const pics=[{job_id:"p1",label:"Bare lips",url:"https://p/1",fixed:false}];
 c.fetch=async(url,o)=>{const a=JSON.parse(o.body);sent.push(a);return{json:async()=>({director_capability:{ok:true,open:true},director_quote:{ok:true,open:true,run_id:"r1",max:200,picture_count:8,clip_count:4,recipe:"combo"},director_approve:{ok:true,balance:0},director_answer:{ok:true,status:"paid"},director_fix:{ok:true},director_clips:{ok:true,clips:{}},director_joined:{ok:true},
  director_next:a.action==="director_next"&&[{ok:true,status:"approve",gate:"look",pictures:pics,fixes_left:2,open:true},{ok:true,status:"approve",gate:"pictures",pictures:pics,fixes_left:2,open:true},{ok:true,status:"done",charged:182,video_id:"v"}][step++]})[a.action]};};
 let joins=0;c.__join=()=>{joins++;return joins===1?Promise.reject(Error("Keep this page open and in front while it joins.")):Promise.resolve({blob:{type:"video/mp4"},ext:"mp4"});};c.lcJoin=c.__join;c.EP_BUCKET="my-videos";c.sb.storage={from:()=>({remove:async()=>({}),upload:async()=>({})})};
 const from=c.sb.from;c.sb.from=t=>t==="video_plans"?{select(){return this},eq(){return this},limit:async()=>({data:[]}),insert:async v=>{c.__plan=v;return{};}}:from(t);
 await x.tap("Get my final total");const q=sent.find(a=>a.action==="director_quote");assert.equal(q.recipe,"combo");assert.equal(q.sound,"silent");assert.equal(q.refs.liner.id,productId);assert(x.find("8 pictures, then 4 short clips joined into one video of about 16 seconds."));
 await x.tap("Approve up to 200 credits");assert(x.find("Do you like this lip look?"));assert(x.find("Stop here and pay only for this picture"));
 await x.tap("Yes, make the rest");assert.equal(sent.find(a=>a.action==="director_answer").gate,"look");assert(x.find("Check your pictures"));assert(!sent.some(a=>a.action==="director_clips"));
 await x.tap("Film these");assert(x.find("Your clips are ready"));assert(!c.__plan);await x.tap("Join my clips");assert(x.find("Your lip combo is saved"));assert.equal(joins,2);assert.equal(c.__plan.video_path,"a/reels/combo-r1.mp4");assert.equal(sent.filter(a=>a.action==="director_approve").length,1);assert(sent.some(a=>a.action==="director_joined"));
}]);
(async()=>{for(const [name,fn] of tests)await test(name,fn);console.log(passed+" Create Content checks passed");})().catch(e=>{console.error(e);process.exitCode=1});
