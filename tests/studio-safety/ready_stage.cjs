// Execute the actual Tap & Go footer and Dramatina stage map without network or generation.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('hq/index.html','utf8'),ready=fs.readFileSync('hq/ready/ready.js','utf8');
const map=html.slice(html.indexOf('  function readyNext(stage)'),html.indexOf('  function readyGuide()'));
const code=ready.slice(ready.indexOf('  const todo=()=>'),ready.indexOf('  const lock=()=>'));
function el(tag,cls,text=''){
  return {tag,cls,textContent:text,children:[],dataset:{},style:{},setAttribute(){},append(...v){this.children.push(...v)},prepend(...v){this.children.unshift(...v)},replaceChildren(...v){this.children=v},set innerHTML(v){this.children=[]}};
}
const search=(e,cls)=>e?.cls===cls?e:(e?.children||[]).map(x=>search(x,cls)).find(Boolean);
function run({url='',key=false,pending=false,hold=false,working='',made=null,checking=false}={}){
  const F=el('div'),review=el('div'),p=el('div'),x={looks:[{url,importPending:pending,hold}]};
  let keyPurpose;const ctx={el,F,review,p,x,m:{t:'Coffee Run'},star:{name:'Ann'},prod:null,here:()=>true,costOf:()=>4,needIn:()=>7,lookEstimate:()=>3,costTxt:n=>n+" credits",priceLabel:(max,estimate)=>"Usually "+estimate+" credits · max "+max+" credits",
    busy:{draft:working},key:'draft',whereOf:()=> 'cafe',opts:()=>['morning'],lookText:()=> 'Kimono',cast:{},LG:{children:[]},L:{},scenePanel:{},
    made,wal:{loading:checking},gptPic:()=>{},handoffs:[],retryImport:null,kieKeyGet:()=>key,keysOpen:(_,k,purpose)=>{keyPurpose=purpose;assert.equal(k,'kie')},filmCost:()=> 'up to 93 credits',filmIn:()=>93,credits:100,regain(){},film(){throw Error('generation must not run')},looks(){throw Error('generation must not run')}};
  vm.createContext(ctx);vm.runInContext(map+code+'\nfoot();this.next=readyNext(p.dataset.readyStage);',ctx);
  const b=search(F,'btn rd-go')||search(review,'btn rd-go');
  return {stage:p.dataset.readyStage,tip:ctx.next?.[0],b,review,F,getPurpose:()=>keyPurpose};
}
let r=run();assert.equal(r.stage,'picture');assert(r.b.textContent.includes('picture key'));assert(r.tip.includes('ChatGPT'));r.b.onclick();assert.equal(r.getPurpose(),'picture');console.log('PASS no key: picture choices remain available');
r=run({url:'saved'});assert.equal(r.stage,'video-key');assert(r.b.textContent.includes('video key'));assert(r.tip.includes('finished picture is saved'));r.b.onclick();assert.equal(r.getPurpose(),'video');assert(JSON.stringify(r.review).includes('won’t need to make the picture again'));console.log('PASS saved picture: video key wording and stage');
r=run({url:'saved',key:true});assert.equal(r.stage,'film');assert(r.b.textContent.includes('Film it'));assert(r.tip.includes('confirm the cost'));console.log('PASS film approval: cost confirmation guidance');
r=run({pending:true});assert.equal(r.stage,'pending');assert(r.tip.includes('retry the same transfer'));console.log('PASS pending transfer: recovery guidance');
r=run({hold:true});assert.equal(r.stage,'recover');assert(r.b.textContent.includes('Get my look back'));console.log('PASS held picture: free recovery without a key');
r=run({working:'Bringing in your picture…'});assert.equal(r.stage,'busy');assert(r.b.disabled);console.log('PASS busy: no duplicate action while transfer runs');
r=run({url:'saved',made:{shoot_id:'done'}});assert.equal(r.stage,'finished');assert(r.b.textContent.includes('Save my video'));console.log('PASS finished video: download without reconnecting key');

r=run({url:"saved",checking:true});assert.equal(r.stage,"payment-check");assert(r.b.disabled);assert(!r.b.textContent.includes("key"));console.log("PASS wallet loading: no premature video key prompt");

r=run({key:true});assert.match(r.b.textContent,/Make this look · Usually 3 credits · max 7 credits/);assert(JSON.stringify(r.review).includes("Choosing outfits is free"));console.log("PASS studio credits: clear price and free outfit selection");
