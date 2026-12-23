"use strict";
// Regression for the homepage-only release merged into the Product Video draft.
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const h=fs.readFileSync(path.join(__dirname,"../../hq/index.html"),"utf8");
const home=h.slice(h.indexOf('<div id="homeDc"'),h.indexOf('<div id="homeBiz"'));
for(const id of ["firstExperience","homeArrive","homeNext","goalSlot","goalAsk","homeMain","homeMore","homeSetup","keysStart"]){
 assert.equal((home.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id);
}
for(const image of ["hero-ann.jpg","hero-man.jpg","avatar.jpg","tapgo.jpg","product.jpg","pictures.jpg"])assert(home.includes("media/home/"+image),image);
assert(home.includes("data-product-studio")); assert(home.includes("data-safe"));
assert(h.includes('id="profSheet"')); assert(h.includes('id="dcTop"')); assert(h.includes("const VIRAL_HIDDEN = true;"));
assert(!/^<<<<<<<|^=======|^>>>>>>>/m.test(h));
const needle='#ugcDoor,[data-product-studio]'; assert.equal(h.split(needle).length-1,1,"one draft-aware click handler");
let listener,picks=0,draws=0,timer;
const d={pid:"p1",owner:"u1",plan:{title:"Saved draft"}};
const ctx={ugc:d,me:{id:"u1"},sbS:{},picsOwn:true,location:{hash:"#home"},document:{addEventListener:(e,fn)=>{assert.equal(e,"click");listener=fn;}},ugcPick:()=>picks++,setTimeout:f=>timer=f,picsDraw:()=>draws++,sbDraw:()=>draws++,$:()=>({scrollIntoView(){}})};
vm.createContext(ctx);vm.runInContext(h.slice(h.indexOf("function productStudio("),h.indexOf("async function showProductResume(")),ctx);
listener({target:{closest:()=>({dataset:{}})}});
assert.equal(ctx.location.hash,"#scenes");assert.equal(ctx.sbS.mode,"ugc");assert.equal(picks,0);assert.equal(d.plan.title,"Saved draft");timer();assert.equal(draws,2);
listener({target:{closest:()=>({dataset:{productStudio:"brief"}})}});assert.equal(d.openBrief,true);
ctx.me={id:"u2"};listener({target:{closest:()=>({dataset:{}})}});assert.equal(picks,1);
console.log("PASS homepage cards, guide, safety, profile, navigation and single product handler; preserves saved draft for same member");
