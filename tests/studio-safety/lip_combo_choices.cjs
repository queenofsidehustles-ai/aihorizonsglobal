const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const root=path.resolve(__dirname,"../.."),s=fs.readFileSync(root+"/hq/ready/ready.js","utf8"),lip=fs.readFileSync(root+"/hq/ready/lipcombo.js","utf8"),html=fs.readFileSync(root+"/hq/index.html","utf8");
class Elem{constructor(tag,cls,text){this.tag=tag;this.text=text;this.children=[];this.style={};}append(...x){this.children.push(...x)}set innerHTML(x){this.children=[]}setAttribute(){}}
const box=new Elem("div"),old={id:"lip-combo",t:"Lip Combo",combo:"Detailed recipe",ex:["v:lips"]};
let capabilityChecks=0,enabled=false,opened=[];
const ctx={IS_LIVE:false,productPicturePreview:()=>true,R:{list:[old,{id:"coffee",t:"Coffee Run"}]},el:(...args)=>new Elem(...args),$r:()=>box,me:{id:"owner"},curPane:"ready",seq:1,lipCombo:m=>{opened.push(m.id);return "premium";}};
ctx.window={LIPCOMBO:{ready:async()=>{capabilityChecks++;return enabled;}}};ctx.LIPCOMBO=ctx.window.LIPCOMBO;
vm.createContext(ctx);
vm.runInContext(s.slice(s.indexOf("const easyTemplates="),s.indexOf("const templateMatches=")),ctx);
const base=s.indexOf("async function one(m){"),end=s.indexOf('  const back=el("a","ca-back","← Back to templates"); back.href="#ready"; box.append(back);',base);
assert(end>base);
vm.runInContext(s.slice(base,end)+'return "regular";}',ctx);
const evalIn=x=>vm.runInContext(x,ctx);
(async()=>{
 const list=evalIn("templateCatalog()");
 assert.equal(list.length,3);
 assert.equal(list[0].t,"Lip Combo");assert.equal(list[0].combo,undefined);assert.equal(list[0].ex[0],"v:lips");
 assert.equal(list[1].t,"Signature Lip Combo");assert.equal(list[1].id,"signature-lip-combo");assert.equal(list[1].premiumLip,true);assert.equal(list[1].ex.length,0);
 assert.match(evalIn("templateBadge(templateCatalog()[0])"),/lower cost/);
 assert.match(evalIn("templateBadge(templateCatalog()[1])"),/higher cost/);
 assert.equal(await evalIn("one(templateCatalog()[0])"),"regular");assert.equal(capabilityChecks,0);
 await evalIn("one(templateCatalog()[1])");assert.equal(capabilityChecks,1);assert.equal(opened.length,0);
 assert.ok(box.children[1].children.some(e=>e.text?.includes("Nothing has been started or charged")));
 enabled=true;assert.equal(await evalIn("one(templateCatalog()[1])"),"premium");assert.deepEqual(opened,["signature-lip-combo"]);
 assert.equal(old.combo,"Detailed recipe");
 ctx.IS_LIVE=true;assert.equal(evalIn("templateCatalog().length"),3);assert.equal(evalIn("templateCatalog()[1].id"),"signature-lip-combo");
 assert.ok(lip.includes('title=o.templateTitle||"Lip Combo"'));assert.ok(html.includes("window.readyMix?.templateCatalog?.()"));
 console.log("PASS separate cards and sample identities, regular never uses premium capability, unavailable premium never silently falls back, premium approved route on test and live");
})().catch(e=>{console.error(e);process.exit(1)});
