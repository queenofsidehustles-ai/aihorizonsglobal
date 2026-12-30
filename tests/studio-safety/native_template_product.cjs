"use strict";
// Exercise the actual client request and server's reference checks/prompt assembly with mocks.
// No real keys, provider requests, database writes, or credits.
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const base=path.join(__dirname,"../.."), source=fs.readFileSync(base+"/hq/ready/ready.js","utf8"), server=fs.readFileSync(base+"/supabase-functions/studio-make/index.ts","utf8");
const strip=s=>require("node:module").stripTypeScriptTypes(s,{mode:"transform"});
const native=source.slice(source.indexOf("  async function nativeProductLooks("),source.indexOf("  async function looks(){"));
const bag={id:"11111111-1111-1111-1111-111111111111",title:"Green leather handbag",image_path:"member/green.jpg"};
const l={cl:"closet",own:1,st:null,n:0,color:"",job:null,url:"",file:null,parts:0}, productQuote={open:true,version:1,credits:12,reserve:18};
let selected=bag, photo=bag.image_path, approved=false, sent=[], paid=[], changed=false, cancelled=false, fail=false, toasts=[];
const ctx={simple:true,x:{looks:[l]},l,m:{id:"quiet-unboxing"},star:{id:"lux",name:"Auntie Lux"},who:{id:"lux"},me:{id:"member"},busy:{},key:"key",here:()=>true,nativeProduct:()=>true,productPriceReady:()=>true,
  selectedRoom:()=>null,roomScope:()=>"",verifiedRoom:async()=>true,productQuote,productPriceFor:n=>12*n+" credits",featuredProduct:()=>selected,productPictureKey:p=>JSON.stringify([p.id,p.image_path]),productScope:()=>JSON.stringify([selected.id,selected.image_path]),kieKeyGet:()=>"test",walPays:()=>true,OWN_CR:12,
  scene:()=>"a clean counter",todo:()=>[l],closetOf:()=>({id:"closet",w:"Orange jumpsuit with white bag"}),closetClothes:async()=>"OUTFIT-REF",FIN:{send:async()=>({finish:{}})},fk:"finish",kind:"worn",
  payHold:async o=>{paid.push(o); if(changed)selected={...bag,id:"another"}; if(cancelled)approved=false;return approved},sb:{from:()=>{let q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:{id:bag.id,image_path:photo}})};return q}},
  mkRun:async o=>{sent.push(o);o.onjob("new-job");return fail?null:{job_id:"new-job",url:"finished"}},ls:{set:()=>true},slot:"slot",keep:()=>({}),save:()=>{},C:{},doneBox:{},made:null,
  work:t=>{if(t)ctx.busy.key=t;else delete ctx.busy.key},drawLooks:()=>{},bal:()=>{},toast:t=>toasts.push(t),mkErr:t=>toasts.push(t),recs:async()=>null,settle:async(l)=>{l.hold=1},fetch:async()=>({ok:true,blob:async()=>({})}),shrink:async()=>"OLD-PICTURE-REF"};
vm.createContext(ctx);vm.runInContext(native,ctx);
(async()=>{
  await ctx.nativeProductLooks();assert.equal(sent.length,0);assert.equal(paid.length,1);assert.equal(paid[0].ask,true);assert.equal(paid[0].reserve,18);assert.equal(paid[0].price,"about 12 credits");
  photo="member/new.jpg";approved=true;await ctx.nativeProductLooks();assert.equal(sent.length,0);assert.equal(paid.length,1);
  photo=bag.image_path;changed=true;await ctx.nativeProductLooks();assert.equal(sent.length,0);changed=false;selected=bag;
  await ctx.nativeProductLooks();assert.equal(sent.length,1);assert.equal(sent[0].character_id,"lux");assert.equal(sent[0].mode,"outfit");assert.equal(sent[0].quality,"gpt");assert.equal(sent[0].outfit_image,"OUTFIT-REF");assert.equal(sent[0].confirm,true);assert.deepEqual(JSON.parse(JSON.stringify(sent[0].ready_product)),{id:bag.id,path:bag.image_path,template:"quiet-unboxing",accept:true,credits:12,reserve:18});
  assert.equal(l.url,"finished");assert.equal(l.job,"new-job");
  approved=false;await ctx.nativeProductLooks(0);assert.equal(l.url,"finished");assert.equal(sent.length,1);
  approved=true;await ctx.nativeProductLooks(0);assert.equal(sent.length,2);assert.equal(sent[1].outfit_image,"OLD-PICTURE-REF");
  fail=true;await ctx.nativeProductLooks(0);assert.equal(l.hold,1);const count=sent.length;await ctx.nativeProductLooks(0);assert.equal(sent.length,count);
  // An existing product picture changes rooms only after explicit approval;
  // the same native path also supports a room without a product.
  const room={slot:"kitchen",version:"22222222-2222-2222-2222-222222222222",label:"Kitchen"};
  ctx.selectedRoom=()=>room;ctx.roomScope=()=>room.slot+":"+room.version;ctx.shots=()=>["Open the box"];ctx.verifiedRoom=async()=>true;
  l.hold=0;l.url="old-room-picture";l.job="old-room-job";l.room=null;fail=false;approved=false;
  await ctx.nativeProductLooks();assert.equal(l.url,"old-room-picture");assert.equal(l.job,"old-room-job");assert.equal(sent.length,count);
  approved=true;await ctx.nativeProductLooks();assert.equal(sent.length,count+1);assert(sent.at(-1).ready_product);assert.deepEqual(JSON.parse(JSON.stringify(sent.at(-1).ready_location)),{slot:room.slot,version:room.version,template:"quiet-unboxing",accept:true,action:"Open the box",credits:12,reserve:18});
  assert.equal(l.room.version,room.version);assert.equal(l.room.slot,room.slot);
  selected=null;ctx.productScope=()=>"";ctx.productPictureKey=p=>p?JSON.stringify([p.id,p.image_path]):"";
  await ctx.nativeProductLooks();assert.equal(sent.length,count+2);assert.equal(sent.at(-1).ready_product,undefined);assert.equal(sent.at(-1).ready_location.slot,"kitchen");
  ctx.verifiedRoom=async()=>false;await ctx.nativeProductLooks();assert.equal(sent.length,count+2);ctx.verifiedRoom=async()=>true;selected=bag;
  // Run the server's real preflight block independently from the rest of the paid endpoint.
  const validation=server.slice(server.indexOf("    let featured: {title:"),server.indexOf("    let worldSelection:"));
  const sv={a:{ready_product:{id:bag.id,path:bag.image_path,template:"quiet-unboxing",accept:true,credits:12,reserve:18}},READY_PRODUCT_ENABLED:true,cronKey:false,mode:"outfit",once:"request",payCredits:true,CS:{},creditPrice:()=>12,holdFor:()=>18,picKie:()=>6,UUID:/^[0-9a-f-]{36}$/,uid:"member",db:{from:()=>{let q={select:()=>q,eq:(name,val)=>{assert(name==="id"?val===bag.id:val==="member");return q},maybeSingle:async()=>({data:{title:bag.title,image_path:photo}})};return q}},signed:async()=> "PRODUCT-REF",clip:(s,n)=>s.slice(0,n),out:(v,status)=>({v,status})};
  vm.createContext(sv);vm.runInContext(strip("async function validate(){"+validation+"return featured;}"),sv);
  assert.equal((await sv.validate()).url,"PRODUCT-REF");
  sv.READY_PRODUCT_ENABLED=false;assert.equal((await sv.validate()).status,400);sv.READY_PRODUCT_ENABLED=true;
  sv.a.ready_product.credits=11;assert.equal((await sv.validate()).status,409);sv.a.ready_product.credits=12;
  photo="member/other.jpg";assert.equal((await sv.validate()).status,409);photo=bag.image_path;
  sv.a.ready_product.accept=false;assert.equal((await sv.validate()).status,400);sv.a.ready_product.accept=true;
  sv.mode="ready";assert.equal((await sv.validate()).status,400);sv.mode="outfit";
  const assemble=server.slice(server.indexOf("      if (featured) {\n        // shootPrompt"),server.indexOf("      if (shoot2) model = GPT_MODEL"));
  const pctx={templateWorld:null,featured:{title:bag.title,url:"PRODUCT-REF",template:"quiet-unboxing"},images:["FACE","SHEET","OUTFIT"],own:true,prompt:"the outfit in the LAST attached picture; copy from the LAST picture; nothing held"};
  vm.createContext(pctx);vm.runInContext(strip(assemble),pctx);
  assert.equal(pctx.images[3],"PRODUCT-REF");assert(pctx.prompt.includes("attached picture 3"));assert(pctx.prompt.includes("Picture 4 is the exact product photo"));assert(pctx.prompt.includes("remove the original handbag"));assert(pctx.prompt.includes("open, plain package"));
  for(const [template,words] of [["style-it","Wear or carry"],["skin-prep","skincare item"],["signature-scent","fragrance container"],["kitchen-helper","in the kitchen"],["wig-reveal","hair item"]]){
    pctx.featured.template=template;pctx.prompt="outfit";pctx.images=["FACE","SHEET","OUTFIT"];vm.runInContext(strip(assemble),pctx);assert(pctx.prompt.includes(words),template);
  }
  assert(source.includes("const h=featured||room?\"\":await faces(star)"));assert(source.includes("...(featured||room?{confirm:true}:{}),"));
  assert(server.indexOf('if(a.ready_product!==undefined)')<server.indexOf('const r = await kie(key, "/jobs/createTask"'));
  console.log("PASS native template product: explicit approval, price/reserve, canceled/stale selection blocked, separate exact product and outfit refs, correct character, template-specific action, replacement preserves old picture on cancel, uncertain request held, explicit project allowlist, owner/photo check, no extra paid crop or auto retry");
})().catch(e=>{console.error(e);process.exit(1)});
