const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const html=fs.readFileSync(require("node:path").join(__dirname,"../../hq/index.html"),"utf8");
class N{
 constructor(tag,cls="",text=""){this.tag=tag;this.className=cls;this.textContent=text;this.children=[];this.dataset={};this.style={};this.attrs={};this.isConnected=true;this.open=false;this.hidden=false;this.classList={add(){},remove(){}};}
 append(...xs){this.children.push(...xs);}
 replaceChildren(...xs){this.children=xs;}
 set innerHTML(x){this.children=[];}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(){}
 scrollIntoView(){}
 closest(){return null;}
 querySelectorAll(sel){return walk(this).slice(1).filter(x=>sel==="details.mc-who"?x.tag==="details"&&x.className==="mc-who":sel==="figure[data-title]"?x.tag==="figure"&&"title" in x.dataset:sel.startsWith(".")?String(x.className||"").split(" ").includes(sel.slice(1)):false);}
 querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
 focus(){}
 remove(){this.hidden=true;this.isConnected=false;}
}
const walk=n=>[n,...n.children.flatMap(c=>c instanceof N?walk(c):[])],find=(n,t)=>walk(n).find(x=>x.textContent===t),box=new N("div");
const rows=[
 {id:"new",title:"Zebra lounge",character_id:"a",picture_path:"new.jpg",created_at:"2026-12-29T12:00:00Z"},
 {id:"old",title:"Apple table",character_id:"a",picture_path:"old.jpg",video_path:"movie.mp4",created_at:"2026-12-28T12:00:00Z"},
 {id:"onlyvideo",title:"Video only",character_id:"b",video_path:"only.mp4",created_at:"2026-12-29T11:00:00Z"},
 {id:"coffee",title:"Coffee table",character_id:"b",picture_path:"coffee.jpg",created_at:"2026-12-27T12:00:00Z"},
];
const nodes={mcAlbum:box,mcShortcuts:new N("div"),mcIntro:new N("p"),mcHelp:new N("p"),myFinished:new N("div"),myEpisodes:new N("div")};
let reads=[],paid=[],deletes=[],confirmed=false,saves=[],samples=[];
const sb={from(table){const q={maybeSingle(){return Promise.resolve({data:{id:"p",title:"Coffee Run",scene:"A fictional creator at a cafe.",picture_path:"p.jpg"}})},select(){return q},not(){return q},or(s){reads.push(s);return q},order(){return q},eq(k,v){if(q.del)deletes.push([k,v]);return q},in(){return q},limit(){return q},delete(){q.del=true;return q},then(resolve){resolve({data:table==="shoot_list"?rows:[],error:null})}};return q;}};
const ctx={console,Date,Map,Set,IS_LIVE:false,curPane:"creations",ccLeanOn:()=>true,me:{id:"owner"},scAll:[{id:"a",name:"Ava"},{id:"b",name:"Lux"}],mcGoto:null,mcMove:false,canSample:false,walPays:()=>false,el:(...args)=>new N(...args),$:id=>nodes[id]||walk(box).find(n=>n.id===id),sb,
 loadPlans(){},loadFinished(){},loadEpisodes(){},mkResume(){},loadScWho(){},castFace:()=>new N("img"),shootUrl:async(path)=>{assert.ok(path);return "mock:"+path;},clipSrc:(n,p,pic)=>{assert.ok(p);assert.ok(p!=="only.mp4"||!pic);},zoomBtn:()=>new N("button"),captionButton:()=>new N("button","","Caption"),mkMoveBox:()=>new N("details"),talkEntry:()=>null,saveFile:(path)=>saves.push(path),mkRun:async(body)=>{paid.push(body);return null;},confirm:()=>confirmed,toast(){},mkErr(){},setTimeout(){},flash(){},EP_BUCKET:"mock"};
const modalBody=new N("body"),templates=[{id:"coffee-run",t:"Coffee Run"},{id:"airport-look",t:"Airport Look"}];ctx.document={body:modalBody};ctx.readyLoad=async()=>{};ctx.window={READY:{list:templates},DCWorldActivities:[],prompt:()=>{throw Error("Free text forbidden");},confirm:()=>confirmed};ctx.setSample=async(...args)=>{samples.push(args);return {ok:true};};
vm.createContext(ctx);
vm.runInContext(html.slice(html.indexOf("async function sampleTemplatePicker"),html.indexOf("// 🛡️ TikTok-safe")),ctx);
vm.runInContext(html.slice(html.indexOf("const mcMoney ="),html.indexOf("// Save a picture or clip she made."))+"\n"+html.slice(html.indexOf("let mcSeq=0"),html.indexOf("// The three ways to make a picture")),ctx);
(async()=>{
 await vm.runInContext("loadCreations()",ctx);
 assert.ok(reads.includes("picture_path.not.is.null,video_path.not.is.null"));
 assert.ok(find(box,"Recently added"));assert.ok(find(nodes.mcShortcuts,"Create something new"));
 const albums=box.querySelectorAll("details.mc-who"),ava=albums.find(a=>a.dataset.name==="ava"),lux=albums.find(a=>a.dataset.name==="lux");
 assert.equal(ava.open,true);assert.deepEqual(ava.querySelectorAll("figure[data-title]").map(f=>f.id),["mc-new","mc-old"]);
 vm.runInContext("mcQ='coffee';mcFilter($('mcAlbum'))",ctx);assert.equal(ava.hidden,true);assert.equal(lux.hidden,false);assert.equal(lux.open,true);
 assert.equal(lux.querySelectorAll("figure[data-title]").find(f=>f.id==="mc-coffee").hidden,false);
 assert.equal(lux.querySelectorAll("figure[data-title]").find(f=>f.id==="mc-onlyvideo").hidden,true);
 vm.runInContext("mcQ='';mcMode='clips';loadCreations()",ctx);await new Promise(r=>setImmediate(r));
 const video=walk(box).find(x=>x.id==="mc-onlyvideo");assert.ok(video);assert.ok(!find(video,"Save picture"));assert.ok(!find(video,"⬇ Save picture"));find(video,"⬇ Save video").onclick();assert.deepEqual(saves,["only.mp4"]);
 assert.equal(paid.length,0);assert.equal(deletes.length,0);
 const pic=vm.runInContext("mcFig({id:'x',title:'My picture',picture_path:'p.jpg',character_id:'a'},{pre:'t-',cost:{},who:{name:'Ava'},ver:'',reload(){}})",ctx);
 const more=find(pic,"More options");assert.ok(more);assert.ok(find(pic,"⬇ Save picture"));assert.ok(find(pic,"Set as character’s face reference"));assert.ok(find(pic,"Creates a fresh AI picture from the same idea. The result may look different. Your original stays saved. Costs credits or uses your own key."));
 await find(pic,"🗑 Delete").onclick();assert.equal(deletes.length,0);
 await find(pic,"Make another picture from this idea").onclick();assert.equal(paid.length,1);assert.equal(paid[0].confirm,true);assert.equal(paid[0].pictureReview,true);assert.equal(paid[0].redoReview,true);assert.equal(paid[0].reviewStill(),true);
 ctx.me={id:"other"};assert.equal(paid[0].reviewStill(),false);await find(pic,"Make another picture from this idea").onclick();assert.equal(paid.length,1);
 ctx.me={id:"owner"};assert.ok(!find(pic,"Template samples (admin only)"));ctx.canSample=true;
 const admin=vm.runInContext("mcFig({id:'p',title:'Coffee Run',picture_path:'p.jpg',character_id:'a'},{pre:'t-',cost:{},who:{name:'Ava'},ver:'',reload(){}})",ctx);
 assert.ok(find(admin,"Template samples (admin only)"));assert.ok(find(admin,"Add picture as template sample"));await find(admin,"Add picture as template sample").onclick();assert.equal(samples.length,0);
 const modal=modalBody.children.at(-1),choice=walk(modal).find(x=>x.tag==="select");assert.equal(choice.value,"coffee-run");const publish=find(modal,"Publish sample");await publish.onclick();assert.equal(samples.length,0);
 confirmed=true;ctx.me={id:"other"};await publish.onclick();assert.equal(samples.length,0);ctx.me={id:"owner"};await publish.onclick();assert.equal(samples.length,1);assert.deepEqual(samples[0],["p","image","Ready-made · Coffee Run · cover","Ready-made videos"]);
 assert.ok(html.includes(".mc-move-action>summary{")&&html.includes("min-height:44px")&&html.includes('mv.classList.add("mc-move-action")'));
 console.log("PASS newer-first, title search, picture/video filters, video-only items, exact download, delete cancellation, explicit redo review and stale-account guard (all mocked)");
})().catch(e=>{console.error(e);process.exit(1)});
