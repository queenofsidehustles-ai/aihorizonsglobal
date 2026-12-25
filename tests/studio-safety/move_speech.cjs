// Offline regression for the existing Make it move / Direct your video panel.
// No paid generation, network, or real member data.
const fs = require("node:fs");
const assert = require("node:assert/strict");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname,"../../hq/index.html"),"utf8");
const take=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const helper=take("function mkSpeechPlan(","function mkMoveBox(");
const director=take("const MK_DIRECT=","// Some ideas have blanks");
const claims=take("function productClaimProblem(","function pvSpeechFit(");
const sent=[],notices=[];
function el(tag,cls,text=""){
  return {tag,cls,text,children:[],style:{},attrs:{},value:"",disabled:false,
    append(...items){this.children.push(...items);},setAttribute(k,v){this.attrs[k]=v;},
    set innerHTML(v){this.children=[];},get innerHTML(){return "";},
  };
}
const api=new Function("el","mkRiskNote","mkFitGroups","mkRun","mkRefresh","toast",helper+"\n"+claims+"\n"+director+"\nreturn {mkSpeechPlan,mkSpeechPrompt,mkSpokenMotion,mkDirect};")(
  el,()=>null,()=>[],async (body)=>{sent.push(body);return null;},()=>{},t=>notices.push(t));
const {mkSpeechPlan,mkSpokenMotion}=api;
const ann="Remember the reason for the season";
assert.equal(mkSpeechPlan(ann,[5,10,15]).recommended,5);
assert.equal(mkSpeechPlan("One two three four five six seven eight nine ten eleven twelve",[5,10,15]).recommended,10);
assert.equal(mkSpeechPlan("word ".repeat(40),[5,10,15]).recommended,null);
assert.equal(mkSpeechPlan("",[5,10,15]).recommended,null);
const p=mkSpokenMotion(ann,"Talking to camera","Warm and confident","action ".repeat(200));
assert.equal(p.split(ann).length-1,1);
assert.ok(p.includes("exactly once")&&p.includes("no repeats")&&p.includes("mouth relaxed and quiet"));
assert.ok(p.length<=600);
const narration=mkSpokenMotion(ann,"Voice-over","","She turns toward the window.");
assert.ok(narration.includes("lips still throughout")&&!narration.includes("lip-sync"));
assert.equal(narration.split(ann).length-1,1);
assert.equal(mkSpokenMotion("","Natural sounds","","She smiles."),"She smiles.");
const all=n=>[n,...n.children.filter(x=>typeof x==="object").flatMap(all)];
const find=(w,fn)=>{const b=all(w).find(fn);assert.ok(b,"missing expected UI control");return b;};
const click=(w,text)=>find(w,n=>n.tag==="button"&&n.text===text).onclick();
const line=(w,t)=>{const inp=find(w,n=>n.placeholder==="✏️ Or write her own line");inp.value=t;inp.onchange();};
const apply=w=>find(w,n=>n.tag==="button"&&n.text.startsWith("✓ Approve")).onclick();
(async()=>{
  const w=api.mkDirect({id:"sample"},null,()=>[]);
  click(w,"Lifestyle vlog");
  click(w,"A slow moment: reading, looking up, laughing");
  click(w,"Talking to camera");line(w,ann);
  assert.ok(all(w).some(n=>n.text==="5 seconds · about 21¢"&&n.attrs["aria-pressed"]==="true"));
  await apply(w);assert.equal(sent.at(-1).seconds,5);assert.equal(sent.at(-1).engine,"seedance_sound");
  assert.equal(sent.at(-1).motion.split(ann).length-1,1);
  assert.ok(!sent.at(-1).motion.includes("while she says her line"));
  click(w,"10 seconds · about 41¢");
  await apply(w);assert.equal(sent.at(-1).seconds,10);
  line(w,"word ".repeat(38));const before=sent.length;await apply(w);assert.equal(sent.length,before);
  assert.ok(notices.at(-1).includes("longer clip"));
  line(w,ann);click(w,"Voice-over");await apply(w);assert.ok(sent.at(-1).motion.includes("lips still throughout"));
  click(w,"Natural sounds");await apply(w);assert.ok(!sent.at(-1).motion.includes(ann));assert.ok(sent.at(-1).motion.includes("no speech"));
  click(w,"TikTok Shop promo");click(w,"Holds the product up to the camera, shows it, uses it, smiles");click(w,"Talking to camera");line(w,"I've been using this for a week.");
  const prev=sent.length;await apply(w);assert.equal(sent.length,prev);assert.ok(notices.at(-1).includes("cannot claim personal use"));
  const quick=take("function mkMoveBox(","function mkFitGroups(");
  assert.ok(quick.includes("mkSpokenMotion(lineText()"));
  assert.ok(quick.includes("if(ln&&!plan.recommended)"));
  assert.ok(!html.includes("I've been using this for a week, here's my honest take."));
  const run=take("async function mkRun(","// Which move groups fit a picture");
  assert.ok(run.includes("await payHold("),"price confirmation must still run");
  console.log("Speech duration, single delivery, voice-over, claim guard and price confirmation passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
