// Browser-driven, no real auth, database, provider, or credit operations.
"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{chromium}=require("playwright");
const root=path.resolve(__dirname,"../.."),html=fs.readFileSync(path.join(root,"hq/index.html"),"utf8"),lib=require(path.join(root,"hq/creative-ideas.js"));
const activityVM=require("vm"),ctx={window:{}};activityVM.runInNewContext(fs.readFileSync(path.join(root,"hq/world/tapgo-catalog.js"),"utf8"),ctx);
const catalog=lib.catalog(ctx.window.DCWorldActivities,[]);
assert(catalog.length>40);assert(catalog.every(x=>x.vision&&x.motion));assert.equal(new Set(catalog.map(x=>x.title)).size,catalog.length);assert(lib.filter(catalog,"Luxury & soft life","pool").length);
assert(lib.imagePrompt({vision:"Relax",character:"Lux",place:"Pool",savedPlace:true}).includes("exact environment"));
assert(!lib.imagePrompt({vision:"Relax",place:"Beach"}).includes("reference as the exact environment"));
assert(lib.animationPrompt("Wave","Hello").includes('Exact spoken words: "Hello"'));
assert.equal(lib.approved({slots:[{active:false,slot:"pool",approved:{id:"v",path:"p"}},{active:true,slot:"pool",approved:{id:"v",path:"p"}}]}).length,1);
const source=html.slice(html.indexOf("let ccFlow=null;"),html.indexOf("function sbDraw(){",html.indexOf("let ccFlow=null;")));
const setup=`
const IS_LIVE=false, SB_URL="https://test.invalid", SB_KEY="mock";
let curPane="scenes", me={id:"member"},scWho={id:"lux",name:"Auntie Lux",sheet_path:"sheet",lock:""},picsOwn=false,SC={scenes:[]};
const calls=[], copies=[], errors=[], SBL=window.fixtureLocations, sbS={edit:{}}, ENG={budget:{cents:2},gpt:{cents:5}},wal={prices:{budget:4,gpt:8}};
const store=new Map(),localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
const el=(t,c,txt)=>{const e=document.createElement(t);if(c)e.className=c;if(txt!=null)e.textContent=txt;return e;};
const $=id=>document.getElementById(id),firstOn=()=>false,isToon=()=>false,walPays=()=>true,walFmt=String,sbEng=()=>sbS.eng||"budget",sbReady=()=>!!scWho?.sheet_path&&!!sbS.edit.SCENE?.trim(),sbText=()=>sbS.edit.SCENE,toast=x=>errors.push(x),copyText=(value,btn)=>copies.push(value),readyAdd=async()=>{};
const sb={rpc:async()=>({data:{slots:[{slot:"pool",active:true,approved:{id:"v",path:"member/lux/pool/v.jpg"}}]}}),storage:{from:()=>({createSignedUrl:async()=>({data:{signedUrl:"https://test.invalid/mock.jpg"}})})},from:(table)=>{const q={select:()=>q,eq:()=>q,not:()=>q,order:()=>q,limit:async()=>({data:[{id:"look",title:"Blue dress",scene:"Blue dress",result_path:"member/look.jpg"}]}),maybeSingle:async()=>({data:{id:"saved",title:"Imported",character_id:scWho.id,picture_path:"member/pic.jpg"}})};return q;}};
const shootUrl=async()=> "https://test.invalid/mock.jpg", sbShrink=async()=> "data:image/jpeg;base64,mock";
const gptPic=async o=>{calls.push({kind:"importDialog",options:o});return {shoot_id:"saved"};};
const gptImport=async()=>{throw Error("Should not import an existing saved picture twice");};
const mkRun=async b=>{calls.push({kind:"generation",...b});return {url:"https://test.invalid/mock.jpg",shoot_id:"created"};};
const sbShowResult=(out,L)=>{out.append(el("h3",null,"Your picture"),ccFilmBox({id:L.shoot_id},L,{onclip:async()=>{}}));};
function sbDraw(){const host=$("sbBox");host.replaceChildren();if(!ccDraw(host))ccProduction(host);}
`;
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox"]});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});const pageErrors=[];page.on("pageerror",e=>pageErrors.push(e.message));
 await page.route("**/*",route=>route.abort());await page.setContent('<main id="sbBox"></main>');
 await page.addScriptTag({content:"window.fixtureLocations="+JSON.stringify(JSON.parse(fs.readFileSync(path.join(root,"supabase-functions/builder/builder.json"),"utf8")))});
 for(const p of ["hq/create-content.js","hq/creative-ideas.js","hq/world/tapgo-catalog.js"])await page.addScriptTag({content:fs.readFileSync(path.join(root,p),"utf8")});
 await page.addScriptTag({content:setup+"\n"+source+"\nsbDraw();"});
 const click=async t=>page.getByRole("button",{name:t,exact:true}).click(),count=async()=>page.evaluate(()=>calls.filter(x=>x.kind==="generation").length);
 for(const t of ["Use a Template","Explore Creative Ideas","Create My Own"])assert.equal(await page.getByRole("button",{name:new RegExp(t)}).count(),1);
 await page.getByRole("button",{name:/Explore Creative Ideas/}).click();
 await page.getByRole("searchbox",{name:"Search creative ideas"}).fill("morning swim");
 await click("Use this idea");assert.equal(await count(),0);assert((await page.getByLabel("Your idea or prompt").inputValue()).includes("swimming pool"));
 await page.locator("summary",{hasText:"Other ways to create"}).click();
 await click("Copy animation prompt");assert((await page.evaluate(()=>copies.at(-1))).includes("Glide gently"));
 await page.getByLabel("Location",{exact:true}).selectOption("world");
 await page.getByLabel("Saved location").selectOption("v");
 assert(await page.getByRole("button",{name:/Make my picture/}).isDisabled());
 await click("Create in ChatGPT");assert.equal(await count(),0);
 const opts=await page.evaluate(()=>calls.find(x=>x.kind==="importDialog").options);
 assert(opts.prompt.includes("exact environment"));assert.equal(opts.extraRefs[0].label,"Location reference");
 assert.equal(await page.getByRole("heading",{name:"Your picture",exact:true}).count(),1);
 // New account cannot see the first member's prompt or selection.
 await page.evaluate(()=>{me={id:"other"};scWho={id:"otherChar",name:"Another",sheet_path:"sheet",lock:""};sbDraw();});
 await page.getByRole("button",{name:/Create My Own/}).click();
 await page.getByLabel("Your idea or prompt").fill("A horse on the beach. "+"A detailed custom request. ".repeat(40));
 await click("Use my idea");assert((await page.getByLabel("Your idea or prompt").inputValue()).length>600);
 assert.equal(await count(),0);
 await click("Make my picture · about 4 credits");assert.equal(await count(),1);
 assert(await page.getByRole("heading",{name:"Your picture",exact:true}).isVisible());
 const body=await page.evaluate(()=>calls.filter(x=>x.kind==="generation")[0]);assert.equal(body.character_id,"otherChar");assert(body.confirm);assert(body.scene.includes("A horse on the beach"));assert(!body.scene.includes("Auntie Lux"));
 assert.deepEqual(pageErrors,[]);console.log("PASS mobile creative entry, searchable paired ideas, exact saved room export, no duplicate import, account isolation, long custom prompt and explicit one picture request");
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1);});
