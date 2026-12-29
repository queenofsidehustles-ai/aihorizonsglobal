"use strict";
// No browser, database, provider or credit requests: mock the existing picture handoff.
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const source=fs.readFileSync(require("node:path").join(__dirname,"../../hq/ready/ready.js"),"utf8");
const helpers=source.slice(source.indexOf("const productPicturePreview="),source.indexOf("const backName="));
const handoff=source.slice(source.indexOf("      handoffs[i]=async("),source.indexOf('      if(featuredProduct()&&l.url'));
const bag={id:"green",title:"Green leather handbag",image_path:"member/green.jpg"};
const l={cl:"",file:null,own:0,st:{w:"Orange printed jumpsuit and white bag"},n:0,parts:0,color:"",url:"https://test.invalid/old-look",job:"old-job"};
let dialog,imported,got=null,selected=bag,photo=bag.image_path,toasts=[],saved=0,expensive=0;
const ctx={ccLeanOn:()=>true,handoffs:[],i:0,l,here:()=>true,busy:{},key:"key",featuredProduct:()=>selected,star:{id:"lux",name:"Auntie Lux",sheet_path:"sheet"},me:{id:"member"},
  sb:{from:()=>{let q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:{id:bag.id,image_path:photo}})};return q}},
  shootUrl:async path=>"https://test.invalid/"+path,closetOf:()=>null,whereOf:()=>"terrace",m:{},x:{},opts:()=>["daylight"],lookText:()=>l.st.w,FIN:{send:async()=>({finish:{}})},fk:"finish",kind:"worn",
  gptPic:async o=>{dialog=o;return got},gptImport:async o=>{imported=o;return {ok:true,job_id:"new-job",url:"https://test.invalid/new-look"}},save:()=>saved++,work:()=>{},drawLooks:()=>{},toast:s=>toasts.push(s),mkErr:e=>{throw Error(e)},made:null,retryImport:null,foot:()=>{},mkRun:()=>expensive++};
vm.createContext(ctx);
vm.runInContext(helpers+"\nconst productScope=()=>productPictureKey(featuredProduct());\n"+handoff,ctx);
(async()=>{
  // Canceling a correction retains the original picture and job untouched.
  await ctx.handoffs[0](false,true);
  assert.equal(l.job,"old-job");assert.equal(saved,0);assert.equal(imported,undefined);
  assert.equal(dialog.extraRefs.length,2);
  assert.equal(dialog.extraRefs[0].url,l.url);
  assert.equal(dialog.extraRefs[1].url,"https://test.invalid/"+bag.image_path);
  assert(dialog.prompt.includes("Image 3 is the exact product reference only"));
  assert(dialog.prompt.includes("Replace any competing item"));
  assert(dialog.prompt.includes("Green leather handbag"));
  // Stale photo: do not open the dialog or import a wrong product.
  photo="member/changed.jpg";dialog=null;await ctx.handoffs[0](false,true);assert.equal(dialog,null);assert.equal(l.job,"old-job");assert(toasts.at(-1).includes("selected product photo"));
  // Replacing the display imports the new approved picture through the existing path.
  photo=bag.image_path;got={shoot_id:"finished",import_id:"import-1"};
  await ctx.handoffs[0](false,true);
  assert.equal(l.url,"https://test.invalid/new-look");assert.equal(imported.character_id,"lux");assert.equal(imported.target,"look");assert.equal(imported.shoot_id,"finished");assert.equal(l.job,"new-job");assert.equal(l.importPending,null);assert.equal(expensive,0);
  // A reviewed product gets a real, non-countdown paid confirmation.
  assert(source.includes('"I can see the correct "+featured.title+" in the picture."'));
  assert(source.includes("if(nativeNeeded())return nativeProductLooks()"));
  assert(source.includes("if((featured||room)&&(!await verifyProduct()||!await verifiedRoom()"));
  console.log("PASS exact product photo handoff, explicit correction, cancel preserves original, stale product blocked, same character, existing import, no paid picture, manual product approval before film");
})().catch(e=>{console.error(e);process.exit(1)});
