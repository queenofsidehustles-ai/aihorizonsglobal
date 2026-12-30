const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const root=path.resolve(__dirname,"../.."),source=fs.readFileSync(root+"/hq/ready/ready.js","utf8");
const html=fs.readFileSync(root+"/hq/index.html","utf8");
class E{constructor(tag,cls,text){this.tag=tag;this.cls=cls;this.text=text||"";this.children=[];this.style={setProperty(){}};this.attrs={};this.dataset={};this.value="";}append(...v){this.children.push(...v)}replaceChildren(...v){this.children=v}setAttribute(k,v){this.attrs[k]=v}}
const flat=e=>[e,...e.children.flatMap(c=>c instanceof E?flat(c):[])];
const R={list:[{id:"coffee",t:"Coffee",ex:["v:old-still"]},{id:"portrait",t:"Portrait",ex:["m:oldprivate"]},{id:"hike",t:"Hiking"},{id:"food",t:"Food",ex:["r:food"]},{id:"new",t:"New"}]};
const ctx={R,templateCatalog:()=>R.list,el:(...x)=>new E(...x),IS_LIVE:false,me:{id:"owner"},canSample:true,stills:{hiking:"published-cover.jpg"},links:{oldprivate:{image:"private-member-image",video:"private-member-video"}},shown:[{t:"Coffee",v:"media/ready/coffee.mp4",i:"coffee.jpg"},{t:"Food",v:"https://sample.test/approved.mp4",i:"approved.jpg"}]};
vm.createContext(ctx);
vm.runInContext(source.slice(source.indexOf("const exOf="),source.indexOf("const watch="))+source.slice(source.indexOf("function sampleInventory()"),source.indexOf("function all(){")),ctx);
const evalIn=s=>vm.runInContext(s,ctx);
assert.equal(evalIn("sampleOf(R.list[0]).v"),"media/ready/coffee.mp4"); // playable wins over old picture
assert.ok(!evalIn("sampleOf(R.list[1]).v")); // private legacy clips must not be republished
assert.equal(evalIn("sampleOf(R.list[3]).v"),"https://sample.test/approved.mp4");
assert.equal(evalIn("cardPic(R.list[2])"),"published-cover.jpg");
assert.equal(evalIn("sampleOf(R.list[4])"),null);
const panel=evalIn("sampleInventory()");assert.ok(flat(panel).some(x=>x.text==="2 video samples · 2 picture only · 1 need a sample"));
panel.open=true;panel.ontoggle();const filter=flat(panel).find(x=>x.tag==="select");filter.value="missing";filter.onchange();assert.ok(flat(panel).some(x=>x.text==="New"));assert.ok(!flat(panel).some(x=>x.text==="Coffee"));
ctx.IS_LIVE=true;assert.equal(evalIn("sampleOf(R.list[0]).v"),"media/ready/coffee.mp4");assert.ok(!evalIn("sampleOf(R.list[1]).v")); // live also keeps private legacy clips private
assert.ok(html.includes("eq(\"user_id\",owner).eq(\"id\",x.id).maybeSingle()"));
assert.ok(html.includes("Never use a personal face, digital twin or private information."));
console.log("PASS sample status, playable priority, private legacy clips remain private, exact owner source and explicit publication notice");
