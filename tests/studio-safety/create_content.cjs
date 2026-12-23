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
tests.push(["new name in Home, rail and Create menu, old route retained",()=>{assert(html.includes('<b>Create Content</b>'));assert(html.includes('Create Content<small>Develop an original idea'));assert(html.includes('data-view="scenes"'));assert(html.includes('["scenes","✨","Create Content"'));assert(html.includes('src="create-content.js?v=1"'))}]);
class E{constructor(tag,cls,text){this.tag=tag;this.cls=cls;this.text=text||"";this.children=[];this.value="";this.attrs={};}append(...x){this.children.push(...x)}setAttribute(k,v){this.attrs[k]=v}focus(){this.focused=true}scrollIntoView(){}}
function harness(){
  let tree=new E("root"),body=new E("body"), paid=0;
  const context={CREATE_CONTENT:cc,me:{id:"a"},curPane:"scenes",picsOwn:false,scWho:{lock:"",id:"char"},sbS:{edit:{}},isToon:s=>s==="toon",firstOn:()=>false,document:{body:{classList:{remove(){}}}},el:(...a)=>new E(...a),$:()=>body,sb:{from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{goal:"business"}})})})})},mkRun:()=>{paid++;throw Error("must not generate")}};
  const source=html.slice(html.indexOf("let ccFlow=null;"),html.indexOf("function sbDraw(){",html.indexOf("let ccFlow=null;")));
  vm.createContext(context);vm.runInContext(source,context);
  context.sbDraw=()=>{tree=new E("root");return context.ccDraw(tree);};
  const flat=n=>[n,...n.children.filter(x=>x instanceof E).flatMap(flat)],find=(text)=>flat(tree).find(n=>n.text===text||n.children.some(x=>x instanceof E&&x.text===text));
  const tap=text=>{const n=flat(tree).find(n=>n.onclick&&(n.text===text||n.children.some(x=>x instanceof E&&x.text===text)));assert(n,"missing "+text);return n.onclick();},input=(id,value)=>{const n=flat(tree).find(x=>x.id===id);assert(n);n.value=value;n.oninput();};
  context.sbDraw();return {context,tap,input,find,paid:()=>paid};
}
tests.push(["direct idea review and explicit handoff do not create anything",()=>{const x=harness();x.tap("I have an idea");x.input("ccSeed","Ann in Accra");x.tap("Review my idea");assert.equal(x.context.sbS.edit.SCENE,undefined);x.input("ccVision","Ann in Accra with a blue dress");x.tap("Continue to my picture");assert.equal(x.context.sbS.edit.SCENE,"Ann in Accra with a blue dress");assert.equal(x.paid(),0)}]);
tests.push(["inspiration reads saved focus and offers three distinct ideas",async()=>{const x=harness();x.tap("Inspire me");await new Promise(r=>setImmediate(r));assert(x.find("A day behind the brand"));assert(x.find("A cinematic detail"));assert(x.find("A little movie moment"));x.tap("Show me different ideas");await new Promise(r=>setImmediate(r));assert(x.find("The little details"));assert.equal(x.paid(),0)}]);
tests.push(["develop idea preserves seed when handoff selected",async()=>{const x=harness();x.tap("Help me develop an idea");x.input("ccSeed","Coffee in Ghana");x.tap("Show me three concepts");await new Promise(r=>setImmediate(r));x.tap("A day behind the brand");x.tap("Continue to my picture");assert(x.context.sbS.edit.SCENE.startsWith("Coffee in Ghana"));assert.equal(x.paid(),0)}]);
tests.push(["guided, cartoon, outfit and existing drafts bypass starter",()=>{const x=harness();x.context.firstOn=()=>true;assert.equal(x.context.sbDraw(),false);x.context.firstOn=()=>false;x.context.scWho.lock="toon";assert.equal(x.context.sbDraw(),false);x.context.scWho.lock="";x.context.picsOwn="outfit";assert.equal(x.context.sbDraw(),false);x.context.picsOwn=false;x.context.sbS.edit.SCENE="old";assert.equal(x.context.sbDraw(),false);x.context.sbS.edit={};x.context.sbS.prod={id:"old"};assert.equal(x.context.sbDraw(),false)}]);
tests.push(["customize enters the existing builder",()=>{const x=harness();x.tap("Customize my scene");assert.equal(x.context.sbDraw(),false)}]);
tests.push(["account change clears unsubmitted starter input",()=>{const x=harness();x.tap("I have an idea");x.input("ccSeed","private idea");x.context.me={id:"b"};x.context.sbDraw();assert(x.find("I have an idea"));x.tap("I have an idea");assert.equal(x.context.ccState().seed,"") }]);
(async()=>{for(const [name,fn] of tests)await test(name,fn);console.log(passed+" Create Content checks passed");})().catch(e=>{console.error(e);process.exitCode=1});
