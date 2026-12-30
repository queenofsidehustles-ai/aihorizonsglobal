// No network, authenticated account, provider or credit calls.
"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.resolve(__dirname,"../.."),html=fs.readFileSync(path.join(root,"hq/index.html"),"utf8"),cc=require(path.join(root,"hq/create-content.js")),lib=require(path.join(root,"hq/creative-ideas.js"));
const cat={window:{}};vm.runInNewContext(fs.readFileSync(path.join(root,"hq/world/tapgo-catalog.js"),"utf8"),cat);
const cards=lib.catalog(cat.window.DCWorldActivities,[]);assert(cards.length>40&&cards.every(x=>x.vision&&x.motion));assert.equal(new Set(cards.map(x=>x.title)).size,cards.length);
assert(lib.imagePrompt({vision:"Relax",character:"Lux",place:"Pool",savedPlace:true}).includes("exact environment"));
assert(!lib.imagePrompt({vision:"Relax",place:"Beach"}).includes("reference as the exact environment"));assert(lib.animationPrompt("Wave","Hello").includes('Exact spoken words: "Hello"'));
class E{constructor(tag,cls,text){this.tag=tag;this.cls=cls;this.text=text||"";this.children=[];this.value="";this.attrs={};this.dataset={};this.style={};this.isConnected=true;}append(...v){this.children.push(...v);for(const x of v)if(x instanceof E)x.parent=this;}remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);this.isConnected=false;}replaceChildren(...v){this.children=v}setAttribute(k,v){this.attrs[k]=v}focus(){}scrollIntoView(){}}
const data=JSON.parse(fs.readFileSync(path.join(root,"supabase-functions/builder/builder.json"),"utf8"));
const groups=lib.locationGroups(data.groups);assert.equal(groups.reduce((n,g)=>n+g.places.length,0),data.groups.reduce((n,g)=>n+g.places.length,0));assert.deepEqual(groups.map(g=>g.label),groups.map(g=>g.label).sort((a,b)=>a.localeCompare(b,"en",{sensitivity:"base"})));assert.equal(groups.find(g=>g.id==="africa").places.filter(p=>p.destination==="Accra").length,6);assert.equal(cards.find(x=>x.title==="The Voice Note").outfit,"Comfortable sleepwear");
const source=html.slice(html.indexOf("let ccFlow=null;"),html.indexOf("function sbDraw(){",html.indexOf("let ccFlow=null;")));
const storage=new Map(),calls=[],copies=[],errors=[];let tree,worldAvailable=false;
const c={IS_LIVE:false,CREATE_CONTENT:cc,DC_CREATIVE:lib,window:cat.window,location:{hash:"#scenes"},SC:{scenes:[]},SBL:JSON.parse(fs.readFileSync(path.join(root,"supabase-functions/builder/builder.json"),"utf8")),me:{id:"member"},scWho:{id:"lux",name:"Auntie Lux",sheet_path:"sheet",lock:""},curPane:"scenes",picsOwn:false,sbS:{edit:{}},firstOn:()=>false,isToon:()=>false,el:(...x)=>new E(...x),$:()=>new E("host"),document:{body:{classList:{remove(){}}}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},walPays:()=>true,walFmt:String,wal:{prices:{budget:4,gpt:8}},ENG:{budget:{cents:2},gpt:{cents:5}},sbEng:()=>c.sbS.eng||"budget",sbReady:()=>!!c.scWho?.sheet_path&&!!c.sbS.edit.SCENE?.trim(),sbText:()=>c.sbS.edit.SCENE,toast:x=>errors.push(x),copyText:x=>copies.push(x),readyAdd:async()=>{},shootUrl:async()=> "https://test.invalid/pic",sbShrink:async()=> "mock-outfit-image",
 sb:{functions:{invoke:async(name,args)=>{assert.equal(name,"studio-make");assert.equal(args.body.action,"world_picture_status");return {data:{ok:true,world_picture:worldAvailable}};}},rpc:async()=>({data:{slots:[{slot:"pool",active:true,approved:{id:"v",path:c.me.id+"/lux/pool/v.jpg"}},{slot:"pool",active:true,approved:{id:"foreign",path:"foreign/lux/pool/foreign.jpg"}}]}}),storage:{from:()=>({createSignedUrl:async()=>({data:{signedUrl:"https://test.invalid/ref"}})})},from:()=>{const q={select:()=>q,eq:()=>q,not:()=>q,order:()=>q,limit:async()=>({data:[{id:"look",title:"Blue dress",scene:"Blue dress",result_path:c.me.id+"/look.jpg"}]}),maybeSingle:async()=>({data:{id:"saved",title:"Imported",character_id:c.scWho.id,picture_path:"member/pic.jpg"}})};return q;}},
 externalPromptDialog:async o=>{copies.push(o.prompt);calls.push({kind:"export",options:o});return null;},gptPic:async o=>{calls.push({kind:"dialog",options:o});return {shoot_id:"saved"};},gptImport:async()=>{throw Error("A saved picture must not be imported again");},
 mkRun:async b=>{calls.push({kind:"generation",...b});return {url:"https://test.invalid/image",shoot_id:"created"};},sbShowResult:(out,L)=>out.append(new E("h3",null,"Your picture"),c.ccFilmBox({id:L.shoot_id},L,{onclip:async()=>{}}))};
const catalogLook={id:"linen",t:"White linen set",w:"white linen trousers and blouse"};
c.readyLoad=async()=>{};
c.window.readyMix={loadClosetPhotos:async()=>{},closetOf:id=>id===catalogLook.id?catalogLook:null,closetPic:()=> "media/closet/linen.jpg",photos:(box,m,star,id,pick)=>{assert.equal(star,c.scWho);const b=new E("button",null,catalogLook.t);b.onclick=()=>pick(catalogLook);box.append(b);return true;},closetClothes:async()=> "data:image/jpeg;base64,CLOSET"};
vm.createContext(c);vm.runInContext(source,c);
c.starPick={set:x=>{assert.equal(x,c.scWho)}};c.readyWith=id=>{assert.equal(id,c.scWho.id);c.location.hash="#ready"};
c.sbDraw=()=>{tree=new E("root");return c.ccDraw(tree)||c.ccProduction(tree)};
const all=()=>{const flat=n=>[n,...n.children.filter(x=>x instanceof E).flatMap(flat)];return flat(tree)};
const tap=async t=>{const x=all().find(e=>e.onclick&&(e.text===t||e.children.some(k=>k instanceof E&&k.text===t)));assert(x,"Missing button: "+t);assert(!x.disabled,"Disabled: "+t);await x.onclick();};
const input=(id,v)=>{const e=all().find(x=>x.id===id||x.attrs["aria-label"]===id);assert(e,"Missing field: "+id);e.value=v;e.oninput();};
const select=(label,v)=>{const e=all().find(x=>x.attrs["aria-label"]===label);assert(e,"Missing selection: "+label);e.value=v;e.onchange();};
const paid=()=>calls.filter(x=>x.kind==="generation").length;
const tick=()=>new Promise(r=>setImmediate(r));
(async()=>{
 // Reproduce a previous test deployment's on-device draft, which used to
 // force the member into Create My Own on each refresh.
 storage.set("dc_cc_free_v1:member",JSON.stringify({v2:true,stage:"own",ownText:"A saved rooftop idea",savedTitle:"Rooftop",savedMotion:"Smile",savedOutfit:"Linen"}));
 c.sbDraw();for(const t of ["Use a Template","Find an Idea","Make My Own"])assert(all().some(e=>e.text===t));assert(!all().some(e=>e.id==="ccV2Vision"));
 const readyBack=new E("button",null,"← Back to Create Content");const old$=c.$;c.$=id=>id==="ccTemplateBack"?readyBack:all().find(e=>e.id===id)||old$(id);
 assert(html.includes('id="ccTemplateBack" hidden'));assert(html.includes("ccV2ReadyBack(v);"));
 await tap("Use a Template");assert.equal(c.location.hash,"#ready");c.curPane="ready";c.ccV2ReadyBack("ready");assert(!readyBack.hidden);
 c.sbS.mode="podcast";c.picsOwn="outfit";const star=c.scWho;
 c.location.hash="#ready/example";readyBack.onclick();assert.equal(c.location.hash,"#scenes");assert.equal(c.sbS.mode,"scene");assert.equal(c.picsOwn,false);assert.equal(c.scWho,star);assert.equal(paid(),0);
 c.curPane="scenes";c.ccV2ReadyBack("scenes");assert(readyBack.hidden);c.sbDraw();assert(all().some(e=>e.text==="Find an Idea"));
 // One creative entry; the original two specialty tools are in More options.
 const menu=all().find(e=>e.id==="ccMoreOptions");assert(menu&&menu.tag==="details"&&!menu.open);
 assert.deepEqual(menu.children[1].children.map(e=>e.text),["Outfit swap","Podcast reel","Help me develop an idea","Customize my scene","Make an ad with Dramatina"]);
 let header=new E("header"),picturesDrawn=0, podcastOpens=0; c.window.scrollTo=()=>{};
 c.picsDraw=()=>{picturesDrawn++;header=new E("header");c.ccV2ToolHeader(header,c.curPane,false);};
 c.podOpen=id=>{assert.equal(id,c.scWho.id);podcastOpens++;c.sbS.mode="podcast";c.picsOwn=false;c.picsDraw();};
 assert(c.ccV2ToolHeader(header,"scenes",false));assert.equal(header.children.length,0);
 assert(html.includes('else if(!ccV2ToolHeader(p,v,toon))'));
 const original=c.ccState();await tap("Outfit swap");assert.equal(c.picsOwn,"outfit");assert.equal(picturesDrawn,1);
 assert.equal(header.children.length,1);assert.equal(header.children[0].text,"← Back to Create Content");header.children[0].onclick();
 assert.equal(c.picsOwn,false);assert.equal(c.ccState(),original);assert.equal(header.children.length,0);
 await tap("Podcast reel");assert.equal(podcastOpens,1);assert.equal(c.sbS.mode,"podcast");assert.equal(header.children.length,1);
 header.children[0].onclick();assert.equal(c.sbS.mode,"scene");assert.equal(c.scWho,star);assert.equal(c.ccState(),original);assert.equal(paid(),0);
 c.firstOn=()=>true;assert(!c.ccV2ToolHeader(new E("header"),"scenes",false));c.firstOn=()=>false;
 assert(!c.ccV2ToolHeader(new E("header"),"scenes",true));assert(!c.ccV2ToolHeader(new E("header"),"drops",false));
 c.sbS.mode="ugc";assert(!c.ccV2ToolHeader(new E("header"),"scenes",false));c.sbS.mode="scene";c.sbS.prod={id:"product"};assert(!c.ccV2ToolHeader(new E("header"),"scenes",false));delete c.sbS.prod;
 await tap("Make My Own");assert.equal(all().find(e=>e.id==="ccV2Vision").value,"");assert(all().find(e=>e.id==="ccLeanMake").disabled);await tap("Use my last idea");assert.equal(all().find(e=>e.id==="ccV2Vision").value,"A saved rooftop idea");
 input("ccV2Vision","A new edit to the saved rooftop idea");await tap("← Back to Create Content");
 assert(all().some(e=>e.text==="Use a Template"));assert(!all().some(e=>e.id==="ccV2Vision"));
 assert.equal(JSON.parse(storage.get("dc_cc_own_v1:member")).ownDraft,"A new edit to the saved rooftop idea");
 // New in-memory session, same browser storage. Do not reopen the child page.
 vm.runInContext("ccFlow=null",c);c.sbDraw();assert(all().some(e=>e.text==="Find an Idea"));
 await tap("Make My Own");assert.equal(all().find(e=>e.id==="ccV2Vision").value,"A new edit to the saved rooftop idea");
 await tap("← Back to Create Content");await tap("Find an Idea");await tap("← Back to Create Content");
 assert(all().some(e=>e.text==="Make My Own"));assert.equal(paid(),0);

 await tap("Find an Idea");input("Search creative ideas","the voice note");await tap("Use this idea");
 assert(all().some(e=>e.text==="Suggested: Comfortable sleepwear"));
 assert(all().some(e=>e.text==="Use the suggested location"));
 const labels=all().filter(e=>["Location","Outfit","Product"].includes(e.text)).map(e=>e.text);assert.deepEqual(labels,["Location","Outfit","Product"]);
 assert(all().some(e=>e.text==="Choose from the Closet"));assert(all().some(e=>e.text==="Upload an outfit picture"));
 const originalIdea=all().find(e=>e.id==="ccV2Vision").value;await tap("Suggest another idea");assert(all().some(e=>e.text==="Use this suggestion"));assert.equal(all().find(e=>e.id==="ccV2Vision").value,originalIdea);assert.equal(paid(),0);
 select("Location","custom");input("Describe your location","A sunset rooftop café");await tap("Copy picture prompt");assert(copies.at(-1).includes("A sunset rooftop café"));select("Location","");

 assert(!all().some(e=>e.text.startsWith("In the video:")));
 assert.equal(all().find(e=>e.cls==="cc-lean-detail cc-picture-options").open,false);
 const optional=all().find(e=>e.cls==="cc-lean-detail cc-picture-options");optional.open=true;optional.ontoggle();c.sbDraw();assert(all().find(e=>e.cls==="cc-lean-detail cc-picture-options").open);
 assert(all().find(e=>e.text==="Create in ChatGPT")&&tree.children[0].children.some(e=>e.text==="Create in ChatGPT"));
 assert.equal(all().find(e=>e.attrs["aria-label"]==="Location").children.length,14);
 select("Location","africa");assert(all().find(e=>e.attrs["aria-label"]==="City or area"));assert(!all().find(e=>e.attrs["aria-label"]==="Choose a place"));
 await tap("Review picture cost · about 4 credits");assert.equal(paid(),0);assert(errors.pop().includes("Choose a place"));
 select("City or area","Accra");const place=all().find(e=>e.attrs["aria-label"]==="Choose a place");assert.equal(place.children.length,7);assert.deepEqual(place.children.slice(1).map(e=>e.text),place.children.slice(1).map(e=>e.text).sort((a,b)=>a.localeCompare(b,"en",{sensitivity:"base"})));
 select("Choose a place","africa:0");await tap("Copy picture prompt");assert(copies.at(-1).includes("Accra rooftop lounge")&&copies.at(-1).includes("Comfortable sleepwear"));
 select("Outfit","custom");input("Describe your outfit","Cream linen suit");await tap("Copy picture prompt");assert(copies.at(-1).includes("Cream linen suit")&&!copies.at(-1).includes("Comfortable sleepwear"));
 select("Location","cities");select("City or area","Paris");assert.equal(all().find(e=>e.attrs["aria-label"]==="Choose a place").children.length,3);
 select("City or area","Milan");assert(!all().find(e=>e.attrs["aria-label"]==="Choose a place"));await tap("Copy picture prompt");assert(copies.at(-1).includes("Milan Galleria")&&!copies.at(-1).includes("Accra rooftop lounge"));
 select("Location","");select("Outfit","");
 await tap("← Back to ideas");assert.equal(all().find(e=>e.attrs["aria-label"]==="Search creative ideas").value,"the voice note");await tap("← Back to Create Content");await tap("Make My Own");assert.equal(all().find(e=>e.id==="ccV2Vision").value,"A new edit to the saved rooftop idea");input("ccV2Vision","At the edge of a swimming pool");await tap("← Back to Create Content");
 assert.equal(JSON.parse(storage.get("dc_cc_own_v1:member")).ownDraft,"At the edge of a swimming pool");
 await tap("Make My Own");assert.equal(all().find(e=>e.id==="ccV2Vision").value,"At the edge of a swimming pool");
 assert(all().some(e=>e.text==="Use the location in my idea"));assert(all().some(e=>e.text==="Use a finished picture I already have"));assert(!all().some(e=>e.text==="Add a picture"));assert.deepEqual(all().filter(e=>["Location","Outfit","Product"].includes(e.text)).map(e=>e.text),["Location","Outfit","Product"]);
 select("Location","upload");assert(all().find(e=>e.id==="ccLeanMake").disabled);c.gptShrink=async()=> "data:image/jpeg;base64,ROOM";const roomFile=all().find(e=>e.type==="file"&&e.accept==="image/*");roomFile.files=[{name:"room.jpg"}];await roomFile.onchange();assert(all().some(e=>e.alt==="Your location picture"));await tap("Copy picture prompt");assert(copies.at(-1).includes("Your uploaded location picture"));assert(all().find(e=>e.id==="ccLeanMake").disabled);await tap("Create in ChatGPT");assert(calls.filter(x=>x.kind==="dialog").at(-1).options.extraRefs.some(x=>x.label==="Location reference"&&x.url==="data:image/jpeg;base64,ROOM"));await tap("← Back to my idea");select("Location","");

 assert.equal(paid(),0);
 // A fresh library selection keeps its matching original action.
 c.me={id:"member2"};c.scWho={id:"lux",name:"Auntie Lux",sheet_path:"sheet",lock:""};c.sbDraw();
 await tap("Find an Idea");input("Search creative ideas","morning swim");await tap("Use this idea");
 assert.equal(paid(),0);assert(c.sbS.edit.SCENE.includes("swimming pool"));
 await tap("Copy video prompt");assert(copies.at(-1).includes("Glide gently"));
 select("Location","world");await tick();assert(all().find(e=>e.attrs["aria-label"]==="Saved location"));assert(!all().some(e=>e.value==="foreign"));
 select("Saved location","v");assert(all().find(e=>e.text.startsWith("Review picture cost")).disabled);
 await tap("Create in ChatGPT");assert.equal(paid(),0);
 assert(calls.find(x=>x.kind==="dialog").options.prompt.includes("exact environment"));
 assert.equal(calls.find(x=>x.kind==="dialog").options.pictureOnly,true);assert(html.includes("Use this picture as it is. Your selected location, outfit or product won’t be added to it. No video will be made."));
 assert.equal(calls.find(x=>x.kind==="dialog").options.extraRefs[0].label,"Location reference");
 assert.equal(c.sbS.last.shoot_id,"saved");assert.deepEqual(errors,[]);
 // Same workflow when the new test server is deployed: no new tool or paid
 // call until the original Make my picture button is clicked.
 worldAvailable=true;c.me={id:"worldmember"};c.sbDraw();
 await tap("Find an Idea");input("Search creative ideas","morning swim");await tap("Use this idea");
 select("Location","world");await tick();assert(all().find(e=>e.text.startsWith("Review picture cost")).disabled);
 select("Saved location","v");assert(!all().find(e=>e.text.startsWith("Review picture cost")).disabled);
 const refBlock=all().find(e=>e.cls==="cc-world-reference");assert(refBlock&&refBlock.style.cssText.includes("flex-direction:column")&&refBlock.style.cssText.includes("gap:10px"));assert.deepEqual(refBlock.children.map(e=>e.tag),["img","a","p"]);assert.equal(refBlock.children[1].cls,null);assert.equal(refBlock.children[1].text,"⬇️ Save location picture");
 assert.equal(paid(),0);select("Outfit","catalog");await tick();assert(all().find(e=>e.id==="ccLeanMake").disabled);await tap("White linen set");assert(!all().find(e=>e.id==="ccLeanMake").disabled);assert(all().some(e=>e.alt==="White linen set"));
 await tap("Copy picture prompt");assert(copies.at(-1).includes("white linen trousers and blouse"));
 await tap("Change outfit");await tap("White linen set");assert.equal(paid(),0);
 assert.equal(await c.ccV2CatalogImage(c.ccV2RefState(c.ccState())),"data:image/jpeg;base64,CLOSET");
 // Existing saved outfits remain separate and still produce the correct reference.
 select("Outfit","closet");await tick();select("Saved outfit","look");
 await tap("Review picture cost · about 4 credits");
 const roomCall=calls.find(x=>x.kind==="generation");
 assert.equal(roomCall.pictureReview,true);assert.equal(c.sbS.last.pictureOnly,true);
 assert.equal(all().filter(e=>e.text==="← Back to my idea").length,1);assert(all().some(e=>e.text==="Create another picture"));
 assert.equal(roomCall.world_picture.slot,"pool");assert.equal(roomCall.world_picture.version,"v");
 assert.deepEqual(Object.keys(roomCall.world_picture).sort(),["slot","version"]);
 assert(roomCall.world_picture_accept&&roomCall.confirm&&roomCall.scene.includes("Selected saved location: Pool")&&roomCall.outfit_image==="mock-outfit-image");
 assert.equal(c.sbS.last.shoot_id,"created");assert.equal(paid(),1);
 calls.splice(calls.findIndex(x=>x.kind==="generation"),1);
 c.me={id:"other"};c.scWho={id:"otherChar",name:"Another",sheet_path:"sheet",lock:""};c.sbDraw();
 await tap("Make My Own");input("ccV2Vision","A horse on the beach. "+"A detailed custom request. ".repeat(40));
 assert(c.sbS.edit.SCENE.length>600);assert.equal(paid(),0);
 select("Location","home");select("Choose a place","home:0");select("Outfit","custom");input("Describe your outfit","Cream linen suit");
 await tap("Review picture cost · about 4 credits");assert.equal(paid(),1);
 const b=calls.find(x=>x.kind==="generation");assert.equal(b.character_id,"otherChar");assert(b.confirm&&b.scene.includes("horse on the beach")&&b.scene.includes("Marble kitchen island")&&b.scene.includes("Cream linen suit")&&!b.scene.includes("Auntie Lux"));assert.equal(c.sbS.last.shoot_id,"created");
 const made=c.sbS.last,active=c.ccState();active.busy=true;assert(!c.ccV2ToChoices());assert.equal(c.sbS.last,made);active.busy=false;
 await tap("← Back to my idea");assert.equal(c.sbS.last,null);assert.equal(all().find(e=>e.id==="ccV2Vision").value,made.vision);assert.equal(paid(),1);await tap("← Back to Create Content");assert(all().some(e=>e.text==="Use a Template"));
 await tap("Make My Own");assert(all().find(e=>e.id==="ccV2Vision").value.includes("horse on the beach"));await tap("← Back to Create Content");
 // Upload an outfit without a paid call, using the existing scene reference.
 c.me={id:"upload-member"};c.scWho={id:"lux",name:"Auntie Lux",sheet_path:"sheet",lock:""};c.sbDraw();
 await tap("Make My Own");input("ccV2Vision","A walk in the garden");select("Outfit","upload");
 assert(all().some(e=>e.text==="Upload an outfit picture"));assert(all().find(e=>e.id==="ccLeanMake").disabled);
 c.gptShrink=async()=> "data:image/jpeg;base64,MOCK";
 const fi=all().find(e=>e.id==="ccOutfitUpload");fi.files=[{name:"outfit.jpg"}];await fi.onchange();
 assert(!all().find(e=>e.id==="ccLeanMake").disabled);assert(all().some(e=>e.alt==="Your outfit picture"));
 await tap("Copy picture prompt");assert(copies.at(-1).includes("Match the attached outfit photo exactly")&&copies.at(-1).includes("not the face or place"));
 assert.equal(paid(),1);
 await tap("Review picture cost · about 4 credits");assert.equal(paid(),2);
 assert.equal(calls.filter(x=>x.kind==="generation").at(-1).outfit_image,"data:image/jpeg;base64,MOCK");
 assert(calls.filter(x=>x.kind==="generation").at(-1).confirm);
 await tap("← Back to my idea");assert(all().some(e=>e.alt==="Your outfit picture"));
 await tap("Create in ChatGPT");assert.equal(paid(),2);
 assert(calls.filter(x=>x.kind==="dialog").at(-1).options.extraRefs.some(x=>x.label==="Outfit reference"&&x.url==="data:image/jpeg;base64,MOCK"));
 await tap("← Back to my idea");await tap("Remove picture");assert(all().find(e=>e.id==="ccLeanMake").disabled);
 await tap("← Back to Create Content");
 // The "Help me write it" older plan path also has a visible exit, without resetting any paid job.
 await tap("Make My Own");input("ccV2Vision","Podcast office");await tap("Help me write it");
 c.ccReview("Podcast office","Talk at a microphone");c.ccApply("video");
 assert(all().some(e=>e.text==="← Back to Create Content"));await tap("← Back to Create Content");assert(all().some(e=>e.text==="Find an Idea"));assert.equal(paid(),2);
 // One product library, same creative entry and a single explicitly approved picture.
 c.me={id:"product-member"};c.scWho={id:"lux",name:"Auntie Lux",sheet_path:"sheet",lock:""};c.sbDraw();
 const serum={id:"serum",title:"Glow serum",image_path:"product-member/serum.jpg",category:"Beauty"};
 const shoes={id:"shoes",title:"Gold shoes",image_path:"product-member/shoes.jpg",category:"Fashion"};
 let productRows=[serum,shoes,{id:"foreign",title:"Foreign",image_path:"other/foreign.jpg"}];
 const fromOrig=c.sb.from;c.sb.from=name=>{if(name!=="my_products")return fromOrig(name);let id;const q={select:()=>q,eq:(k,v)=>{if(k==="user_id")assert.equal(v,c.me.id);if(k==="id")id=v;return q;},order:async()=>({data:productRows}),maybeSingle:async()=>({data:productRows.find(x=>x.id===id)})};return q;};
 c.prodWears=p=>/shoes/.test(p.title);c.ugcGuess=(t,w)=>w?"outfit":"skin";c.UGC_TAP={skin:[["skin-prep"],["beauty-find"]],outfit:[["style-it"]]};
 c.ugc={};c.pvPaidPending=()=>false;c.newProductDraft=()=>({});c.saveProductDraft=()=>{};c.productStudio=p=>calls.push({kind:"ad",product:p});
 c.curPane="myproducts";c.ccProductStart(serum);assert.equal(c.location.hash,"#scenes");c.curPane="scenes";c.sbDraw();
 assert.equal(c.ccProduct(c.ccState()).id,"serum");assert(all().some(e=>e.text==="Glow serum"));assert.equal(paid(),2);
 await tap("Use a Template");assert.equal(c.ccReadyProduct().id,"serum");
 assert(c.ccProductFitsTemplate({id:"skin-prep",opt:1,with:{}},serum));assert(!c.ccProductFitsTemplate({id:"coffee-run"},serum));assert(!c.ccProductFitsTemplate({id:"style-it",product:1},serum));assert(c.ccProductFitsTemplate({id:"stop-scrolling",product:1},serum));
 // Perfume uses the existing Signature Scent card, ranked before generic product cards.
 const templates=[{id:"stop-scrolling",t:"Stop Scrolling",product:1},{id:"beauty-find",t:"Beauty Find",product:1},{id:"quiet-unboxing",t:"Quiet Unboxing",product:1},{id:"signature-scent",t:"Signature Scent",best:"perfume, body mist and beauty gifts",product:1},{id:"style-it",t:"Style It",product:1},{id:"coffee-run",t:"Coffee Run"},{id:"talk",t:"Talking",product:1,talking:true},{id:"trailer",t:"Trailer",tr:true,opt:1,with:{}}];
 for(const p of [{title:"Luxury perfume"},{title:"Vanilla body mist"},{title:"Eau de toilette"},{title:"Coco",category:"Fragrance"}]){
  assert(c.ccProductFitsTemplate(templates[3],p));assert.equal(c.ccProductTemplates(templates,p)[0].id,"signature-scent");assert(!c.ccProductFitsTemplate(templates[4],p));
 }
 assert(!c.ccProductFitsTemplate(templates[3],{title:"Fragrance-free Glow serum"}));assert(!c.ccProductFitsTemplate(templates[3],{title:"Home fragrance candle"}));
 assert(c.ccProductFitsTemplate(templates[4],{title:"Green leather handbag"}));
 const unknown={title:"Coco",category:"Beauty"};
 assert(!c.ccProductFitsTemplate(templates[3],unknown));assert(c.ccProductTemplates(templates,unknown,{all:true}).some(m=>m.id==="signature-scent"));
 assert.deepEqual(Array.from(c.ccProductTemplates(templates,unknown,{query:"perfume"}),m=>m.id),["signature-scent"]);
 assert(!c.ccProductTemplates(templates,unknown,{all:true}).some(m=>["talk","trailer","coffee-run"].includes(m.id)));
 assert.equal(paid(),2);

 c.curPane="ready";c.ccV2ReadyBack("ready");readyBack.onclick();c.curPane="scenes";c.ccV2ReadyBack("scenes");c.sbDraw();assert.equal(c.ccReadyProduct(),null);assert.equal(c.ccProduct(c.ccState()).id,"serum");
 await tap("Make an ad with Dramatina");assert.equal(calls.at(-1).product.id,"serum");
 await tap("Find an Idea");input("Search creative ideas","the voice note");await tap("Use this idea");assert(all().some(e=>e.text==="Glow serum"));
 assert.equal(all().find(e=>e.text==="Use it").attrs["aria-pressed"],"true");
 await tap("Copy picture prompt");assert(copies.at(-1).includes("Featured product: Glow serum"));
 await tap("Copy video prompt");assert(copies.at(-1).includes("exact product"));
 select("Location","world");await tick();select("Saved location","v");assert(all().find(e=>e.id==="ccLeanMake").disabled);
 select("Outfit","catalog");await tick();await tap("White linen set");assert(all().find(e=>e.id==="ccLeanMake").disabled);
 await tap("Create in ChatGPT");const prodDialog=calls.filter(x=>x.kind==="dialog").at(-1).options;assert(prodDialog.extraRefs.some(x=>x.label==="Product reference"));assert(prodDialog.extraRefs.some(x=>x.label==="Location reference"));assert(prodDialog.extraRefs.some(x=>x.label==="Outfit reference"&&x.url==="data:image/jpeg;base64,CLOSET"));assert.equal(paid(),2);
 await tap("← Back to my idea");select("Location","");select("Outfit","upload");const prodFile=all().find(e=>e.id==="ccOutfitUpload");prodFile.files=[{name:"outfit.jpg"}];await prodFile.onchange();assert(all().find(e=>e.id==="ccLeanMake").disabled);select("Outfit","custom");input("Describe your outfit","Cream suit");
 await tap("Review picture cost · about 4 credits");const prodCall=calls.filter(x=>x.kind==="generation").at(-1);assert.equal(prodCall.product_id,"serum");assert.equal(prodCall.category,"Scene Builder");assert(prodCall.confirm&&prodCall.scene.includes("Glow serum")&&prodCall.scene.includes("Cream suit"));assert(!prodCall.outfit_image&&!prodCall.world_picture&&!prodCall.wear);assert.equal(paid(),3);
 await tap("← Back to my idea");await tap("Change");await tick();assert(!all().some(e=>e.text==="Foreign"));await tap("Gold shoes");assert.equal(all().find(e=>e.text==="Wear it").attrs["aria-pressed"],"true");await tap("Review picture cost · about 4 credits");assert.equal(calls.filter(x=>x.kind==="generation").at(-1).product_id,"shoes");assert.equal(calls.filter(x=>x.kind==="generation").at(-1).wear,true);assert.equal(paid(),4);
 await tap("← Back to my idea");productRows=[serum];await tap("Review picture cost · about 4 credits");assert.equal(paid(),4);assert(errors.pop().includes("product photo changed"));
 await tap("Remove");assert.equal(c.ccProduct(c.ccState()),null);assert.equal(paid(),4);await tap("← Back to ideas");await tap("← Back to Create Content");
 c.me={id:"different"};c.sbDraw();assert.equal(c.ccProduct(c.ccState()),null);
 await tap("Make My Own");input("ccV2Vision","A quiet garden photo");await tap("Create in ChatGPT");assert(c.sbS.last.pictureOnly);assert.equal(paid(),4);await tap("Create another picture");assert(all().some(e=>e.text==="Make My Own"));assert.equal(paid(),4);
 // Inline product upload: explicit save, retry same saved product if photo fails, no generation or navigation.
 c.me={id:"inline-member"};c.sbDraw();await tap("Make My Own");input("ccV2Vision","An elegant product portrait");
 let insertCount=0,photoCount=0;const inlineProduct={id:"uploaded",title:"My new perfume",image_path:"inline-member/perfume.jpg"};
 c.sb.from=name=>{if(name!=="my_products")return fromOrig(name);let id;const q={select:()=>q,eq:(k,v)=>{if(k==="user_id")assert.equal(v,c.me.id);if(k==="id")id=v;return q;},order:async()=>({data:[]}),insert:row=>{assert.equal(row.title,"My new perfume");insertCount++;return q;},single:async()=>({data:{id:"uploaded"}}),maybeSingle:async()=>({data:id==="uploaded"?inlineProduct:null})};return q;};
 c.cbShrink=async()=>"data:image/jpeg;base64,PRODUCT";c.mpPhoto=async(id,image)=>{assert.equal(id,"uploaded");assert.equal(image,"data:image/jpeg;base64,PRODUCT");photoCount++;return photoCount===1?"Try again.":"";};
 await tap("＋ Add a product");await tick();await tap("Upload a product picture");input("Product name","My new perfume");
 const productFile=all().find(e=>e.type==="file"&&e.accept==="image/*");productFile.files=[{name:"product.jpg"}];await productFile.onchange();assert.equal(insertCount,0);await tap("Save to My Products and use");assert.equal(insertCount,1);assert.equal(photoCount,1);await tap("Save to My Products and use");assert.equal(insertCount,1);assert.equal(photoCount,2);assert.equal(c.ccProduct(c.ccState()).id,"uploaded");assert.equal(paid(),4);assert.equal(c.curPane,"scenes");await tap("Remove");await tap("← Back to Create Content");
 c.IS_LIVE=true;c.ccV2ReadyBack("ready");assert(!readyBack.hidden&&readyBack.onclick);c.me={id:"live"};c.sbS.edit={};c.sbS.last=null;c.sbDraw();assert(all().some(e=>e.text==="Find an Idea"));assert(all().some(e=>e.text==="Make My Own"));assert(vm.runInContext("ccLeanOn()",c));assert.equal(paid(),4);
 await tap("Make My Own");input("ccV2Vision","Coffee by the pool");assert(all().some(e=>e.text==="Review picture cost · about 4 credits"));assert(all().some(e=>e.cls==="cc-lean-detail cc-picture-options"));assert.equal(paid(),4);
 console.log("PASS restored draft menu, explicit back navigation, latest edit retained, paid busy guard, catalog + paired prompts, entry on approved live and test, exact saved room export, account isolation, reuse of an existing picture without paid/import duplication, product library handoff, matching templates, exact product photo, incompatible reference guard, ChatGPT product + room export, wearable product, stale product and account isolation");
})().catch(e=>{console.error(e);process.exit(1);});
