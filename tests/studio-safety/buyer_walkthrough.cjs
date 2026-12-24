// No network or generation: run actual styling panel and completed-builder reset.
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const root=path.join(__dirname,"../../hq"),h=fs.readFileSync(root+"/index.html","utf8"),r=fs.readFileSync(root+"/ready/ready.js","utf8"),f=fs.readFileSync(root+"/ready/finish.js","utf8");
class E{
  constructor(tag,cls,text=""){this.tag=tag;this.cls=cls;this.textContent=text;this.children=[];this.attrs={};this.isConnected=true;this.value="";}
  append(...x){this.children.push(...x)} set innerHTML(v){this.children=[]} get firstChild(){return this.children[0]} setAttribute(k,v){this.attrs[k]=v} focus(){} scrollIntoView(){} removeAttribute(k){delete this[k];} querySelector(sel){return all(this,e=>sel==="#"+e.id)[0]||null;}
}
const all=(e,p)=>[...(p(e)?[e]:[]),...(e.children||[]).flatMap(x=>typeof x==="object"?all(x,p):[])], find=(e,t)=>all(e,x=>x.textContent===t)[0];
(async()=>{
  assert(r.indexOf('bt("Shop the Closet"')<r.indexOf('const upload=bt("Use my own outfit"'));assert(r.includes("r.firstElementChild.after(upload)"));
  const mem=new Map(), host=new E("div"), c={id:"ann",name:"Ann",lock:""},key="ready:ann:coffee";
  const x={window:{},me:{id:"m"},isMan:()=>false,isToon:()=>false,toast(){},el:(...a)=>new E(...a),localStorage:{getItem:k=>mem.get(k)||null,setItem:(k,v)=>mem.set(k,v)},sb:{from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:null})})})})}};
  mem.set("dc_fin_m_"+key,JSON.stringify({v:{lips:"Nude gloss",ears:"Gold hoops"},t:"My look",mine:{}}));
  vm.createContext(x);vm.runInContext(f,x);x.window.FIN.panel(host,{c,key,kind:"worn",collapseOnSave:true,onChange(){}});await new Promise(ok=>setImmediate(ok));
  const row=all(host,e=>e.attrs["aria-label"]==="Change lips")[0];assert(row);row.onclick();const select=all(host,e=>e.id==="fin_lips")[0];assert(select);select.value="Classic red lips";select.onchange();assert(find(host,"Edit saved look"));assert.equal(JSON.parse(mem.get("dc_fin_m_"+key)).v.lips,"Classic red lips");assert.equal(JSON.parse(mem.get("dc_fin_m_"+key)).v.ears,"Gold hoops");
  find(host,"Edit saved look").onclick();assert(all(host,e=>e.attrs["aria-label"]==="Change lips").length);console.log("PASS Change saves only the selected part, closes, and reopens with other choices intact");
  const nodes={},$=id=>nodes[id]??(nodes[id]=new E("field"));let resets=0,nav=0,notice,guide=false;const saved={id:"old",name:"Ann",status:"kept",sheet_path:"saved-sheet"};
  $("cbName").value="Ann";$("cbReset").click=()=>{resets++;y.cbWho=null;};
  const y={$,cbWho:saved,cbIdShow:saved,cbLockedSig:"lock",mkCb:{cid:"old",job:"paid",changes:["one"]},cbChars:[saved],location:{hash:"#builder"},srCast:null,backTo:{get:()=>null},window:{firstGuideOn:()=>guide},mkOk:(msg,label)=>notice={msg,label},mkErr:msg=>notice={msg},castGo:()=>nav++,toast(){}};
  vm.createContext(y);vm.runInContext(h.slice(h.indexOf("function cbAfterSaved("),h.indexOf("// ---------- Make pictures:")),y);
  y.castDone("old");assert.equal(resets,1);assert.equal($("cbName").value,"");assert.equal(y.mkCb.job,null);assert.equal(y.cbChars[0].sheet_path,"saved-sheet");assert.match(notice.msg,/Make another/);assert.equal(nav,0);
  y.cbWho={id:"new",name:"New"};$("cbName").value="New";y.castDone("old");assert.equal(resets,1);assert.equal($("cbName").value,"New");
  y.cbChars=[{...saved,status:"draft",sheet_path:null}];y.castDone("old");assert.equal(resets,1);assert.match(notice.msg,/couldn't confirm/);
  y.cbChars=[saved];y.cbWho=saved;$("cbName").value="Ann";guide=true;y.castDone("old");assert.equal(nav,1);assert.equal(resets,2);
  console.log("PASS completed character resets matching builder only; saved sheet stays safe; unfinished/unrelated work is preserved; guided route is unchanged");
})().catch(e=>{console.error(e);process.exitCode=1;});
