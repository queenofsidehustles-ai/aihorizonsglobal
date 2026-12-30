// Focused, mocked UI checks for release usability. No provider calls, keys, or real credits.
import assert from 'node:assert/strict';
import fs from 'node:fs';
class Node {
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.dataset={};this.attrs={};this.listeners={};this.isConnected=true;this.textContent='';}
 append(...xs){this.children.push(...xs)}
 replaceChildren(...xs){this.children.forEach(x=>{if(x instanceof Node)x.isConnected=false});this.children=xs}
 setAttribute(k,v){this.attrs[k]=v}
 addEventListener(k,fn){this.listeners[k]=fn}
 focus(){}
 select(){}
}
globalThis.window=globalThis;globalThis.document={createElement:t=>new Node(t),getElementById:()=>null,head:new Node('head')};
await import('../../hq/world/world.js');await import('../../hq/world/tapgo-catalog.js');await import('../../hq/world/influencer-ui.js');
const all=DCWorldActivities, talk=all.filter(m=>m.talking===true);
assert.equal(all.length,50);assert.equal(talk.length,13);
assert.deepEqual(talk.map(m=>m.id).sort(),all.filter(m=>DCInfluencer.supports(m.id)&&m.talking).map(m=>m.id).sort());
assert.equal(all.filter(m=>DCInfluencer.supports(m.id)).length,42); // 29 more offer talking as a choice (Dec 28 2026)
assert.ok(!all.some(m=>m.product&&DCInfluencer.supports(m.id)));
assert.equal(all.find(m=>m.id==='world-the-voice-note').talking,undefined);
console.log('PASS native talking pilot still has 13 dedicated cards and 42 compatible activities');
const src=fs.readFileSync(new URL('../../hq/ready/ready.js',import.meta.url),'utf8');
assert.ok(src.includes('AI Influencer · Talking Videos')&&src.includes('Talking video · script + saved voice')&&src.includes('key==="influencer"?(simple?templateSpeech(m)!=="none":!!(m.worldActivity&&m.talking))')&&src.includes('easyTemplates()&&m?"optional"')&&src.includes('This talking video is not available for this character right now'));
console.log('PASS dedicated collection, card labels, fail-closed unavailable talking flow');
const w={lifestyle:'Luxury',home_type:'Modern mansion',aesthetic:'White, cream and gold',vehicle:'Black SUV',details:'Natural marble and brass'};
const slots=[{slot:'bedroom',active:true},{slot:'kitchen',active:true,approved:{id:'existing'}},{slot:'pool',active:true,candidate:{id:'review'}},{slot:'car',active:true},{slot:'bathroom',active:false}];
const brief=DCWorld.designPrompt(w,slots);
for(const text of ['Luxury','Modern mansion','White, cream and gold','Black SUV','Natural marble and brass','1. Bedroom','2. Car','approved pictures for: Kitchen','Do not create a collage','After each image, wait for my approval'])assert.ok(brief.includes(text),text);
for(const text of ['1. Kitchen','2. Kitchen','Pool:','Bathroom:'])assert.ok(!brief.includes(text),text);
assert.equal(DCWorld.designPrompt(w,[{slot:'bedroom',active:true,approved:{id:'existing'}}]),'');
assert.ok(DCWorld.designPrompt(w,[{slot:'bedroom',active:true,approved:{id:'existing'}}],true).includes('1. Bedroom'));
assert.ok(DCWorld.designPrompt(w,slots,true).includes('Pool:'));
assert.ok(!DCWorld.designPrompt(w,slots,true).includes('Bathroom:'));
console.log('PASS exported matching-room brief includes choices, excludes approved/pending/inactive rooms, requests separate images');
const worldSrc=fs.readFileSync(new URL('../../hq/world/world.js',import.meta.url),'utf8');assert.ok(worldSrc.includes('Return to Tap & Go')&&worldSrc.includes('All Tap & Go templates')&&worldSrc.includes('copy')&&worldSrc.includes('navigator.clipboard.writeText(brief)'));
console.log('PASS return links and local prompt copying');
const voice={name:'Aoede',voice:'Aoede',model:'gemini-3.8-flash-tts'},character={id:'c1',name:'Ann',voice};
const current={id:'i1',activity:'world-content-before-coffee',activity_label:'Content Before Coffee',scope_slot:'kitchen',script:'Exact approved words',voice,picture_url:'approved-picture',state:'portrait_ready',can_cancel:true};
const nodes=h=>[h,...h.children.flatMap(x=>x instanceof Node?nodes(x):[])],find=(h,t)=>nodes(h).find(x=>x.textContent===t);
let allow=true;globalThis.confirm=()=>allow;
function setup(project,run=null,otherProject=null){
 const host=new Node('div'),calls=[];let p={...project},v=run?{...run}:null;
 DCInfluencer.mount({host,owner:'u1',character:{...character},activity:{id:'world-today-s-lesson',t:"Today's Lesson"},initial:{project:p},still:()=>true,getVoiceKey:()=>'',getPayment:()=>{throw Error('Payment must not be touched')},
 client:{rpc:async(name,body)=>{calls.push({name,body});assert.equal(name,'dc_world_read');return {data:{slots:[]}}},functions:{invoke:async(name,{body})=>{calls.push({name,body});assert.equal(body.character_id,character.id);assert.ok(['view','cancel','finish','status'].includes(body.action));
 if(name==='studio-voice'){assert.equal(body.run_id,p.voice_id);if(body.action==='cancel'){assert.equal(body.accept,true);v={...v,state:'cancelled'};}return {data:{enabled:true,run:v}};}
 if(body.action==='cancel'){assert.equal(body.project_id,p.id);assert.equal(body.accept,true);p={...p,state:'cancelled'};}
 if(body.action==='finish'){assert.equal(body.project_id,p.id);assert.equal(body.accept,true);assert.equal(v.state,'cancelled');p={...p,state:'complete'};}
 if(body.action==='status'){assert.equal(body.only_active,true);assert.equal(body.project_id,undefined);return {data:{enabled:true,project:otherProject}};}
 return {data:{enabled:true,project:p}};}}}});
 return {host,calls};
}
let s=setup(current);assert.ok(find(s.host,'Finish that one')&&find(s.host,'Start my new video'));assert.equal(s.calls.length,0);await find(s.host,'Finish that one').onclick();assert.ok(nodes(s.host).some(x=>x.src==='approved-picture'));assert.equal(s.calls.length,0);
console.log('PASS resume keeps the approved picture and sends no requests');
s=setup(current);allow=false;await find(s.host,'Start my new video').onclick();assert.equal(s.calls.length,0);assert.ok(find(s.host,'Finish that one'));
console.log('PASS declined close changes nothing');
s=setup(current);allow=true;await find(s.host,'Start my new video').onclick();assert.deepEqual(s.calls.map(c=>c.body.action||c.name),['cancel','status','dc_world_read']);assert.ok(find(s.host,'Location')&&find(s.host,'What will Ann say?'));assert.equal(nodes(s.host).find(x=>x.tag==='textarea').value,'');
console.log('PASS explicitly closed portrait opens blank form; no quote, generation or payment');
const linked={...current,state:'linked',voice_id:'v1',voice_state:'audio_approved',can_cancel:false};
s=setup(linked,{id:'v1',state:'audio_approved',can_cancel:true,duration_ms:5000,audio_url:'saved-recording'});await find(s.host,'Start my new video').onclick();assert.deepEqual(s.calls.map(c=>c.body.action||c.name),['view','cancel','finish','status','dc_world_read']);assert.ok(find(s.host,'Location'));
console.log('PASS recorded activity is explicitly closed using existing safe terminal transitions');
s=setup(linked,{id:'v1',state:'working',can_cancel:false});await find(s.host,'Start my new video').onclick();assert.deepEqual(s.calls.map(c=>c.body.action),['view']);assert.ok(nodes(s.host).some(x=>x.textContent.includes('may still be running')));
console.log('PASS running film is never cancelled or duplicated');
s=setup({...current,state:'uncertain',can_cancel:true});await find(s.host,'Start my new video').onclick();assert.equal(s.calls.length,0);assert.ok(find(s.host,'Finish that one'));
console.log('PASS uncertain portrait is left for its existing recovery workflow');
s=setup(current,null,{...current,id:'other'});await find(s.host,'Start my new video').onclick();assert.ok(find(s.host,'Finish that one'));assert.deepEqual(s.calls.map(c=>c.body.action),['cancel','status']);
console.log('PASS another tab’s new activity is not bypassed');

let writeCalls=[],fail=false;
const h=new Node('div');
DCInfluencer.mount({host:h,owner:'u1',character:{...character},activity:{id:'world-content-before-coffee',t:'Content Before Coffee'},initial:{},still:()=>true,
  getVoiceKey:()=>'',getPayment:()=>{throw Error('Payment must not be touched')},
  writeScript:async input=>{writeCalls.push(input);if(fail)throw Error("The script writer isn't set up yet.");return "Here are three practical ideas."},
  client:{rpc:async name=>{assert.equal(name,'dc_world_read');return {data:{slots:[]}}},functions:{invoke:async()=>{throw Error('Unexpected paid request')}}}});
await new Promise(r=>setImmediate(r));
const field=label=>nodes(h).find(x=>x.attrs['aria-label']===label);
assert.ok(field('Topic')&&field('Your script')&&find(h,'Write My Script'));
find(h,'Plan three posts in five minutes').onclick();
assert.equal(field('Topic').value,'Plan three posts in five minutes');
assert.equal(writeCalls.length,0);
await find(h,'Write My Script').onclick();
assert.equal(writeCalls.length,1);assert.match(writeCalls[0],/Plan three posts in five minutes/);
assert.equal(field('Your script').value,'Here are three practical ideas.');
assert.ok(find(h,'Your script is ready. Read it and edit anything you like.'));
console.log('PASS suggested idea is free to choose; explicit write populates editable script');
field('Topic').value='A fresh idea';field('Topic').oninput();
field('Your script').value='Keep these words';field('Your script').oninput();
fail=true;await find(h,'Write My Script').onclick();
assert.equal(field('Topic').value,'A fresh idea');assert.equal(field('Your script').value,'Keep these words');
assert.ok(nodes(h).some(x=>x.attrs.role==='status'&&x.textContent.includes("The script writer isn't set up yet.")));
console.log('PASS server error is visible by the script button and preserves draft');
field('Topic').value=' ';field('Topic').oninput();await find(h,'Write My Script').onclick();
assert.equal(writeCalls.length,2);assert.ok(find(h,'Enter or choose a topic first.'));
console.log('PASS empty topic never invokes provider');
for(const [bio,want] of [[true,'Your script is ready. Read it and edit anything you like. It was written from Ann’s saved biography.'],[false,'Your script is ready. Read it and edit anything you like. Ann has no saved biography, so this is a general script.'],[undefined,'Your script is ready. Read it and edit anything you like.']]){
 const bh=new Node('div');
 DCInfluencer.mount({host:bh,owner:'u1',character:{...character},activity:{id:'world-content-before-coffee',t:'Content Before Coffee'},initial:{},still:()=>true,getVoiceKey:()=>'',getPayment:()=>{throw Error('Payment must not be touched')},writeScript:async()=>({text:'Listen, love. Plan it first.',bio}),client:{rpc:async()=>({data:{slots:[]}}),functions:{invoke:async()=>{throw Error('Unexpected paid request')}}}});
 await new Promise(r=>setImmediate(r));find(bh,'Plan three posts in five minutes').onclick();await find(bh,'Write My Script').onclick();
 assert.equal(nodes(bh).find(x=>x.attrs['aria-label']==='Your script').value,'Listen, love. Plan it first.');assert.ok(find(bh,want),want);
}
console.log('PASS the page says whether the saved biography was used');

const worldHost=new Node("div"),worldCalls=[],approvedRoom={slot:"kitchen",active:true,approved:{id:"approved",path:"room.jpg"},history:[],pending:[]};
await DCWorld.mount({host:worldHost,character:{id:'c1',name:'Ann'},userId:'u1',activeUser:()=>'u1',client:{
  rpc:async(name)=>{worldCalls.push(name);if(name==='dc_world_enabled')return {data:true};assert.equal(name,'dc_world_read');return {data:{world:w,slots:[approvedRoom]}};},
  storage:{from:()=>({createSignedUrl:async()=>({data:{signedUrl:'mock.jpg'}})})}
}});
const pane=worldHost.children[0];pane.open=true;pane.listeners.toggle();await new Promise(r=>setImmediate(r));
assert.ok(find(worldHost,'Design in ChatGPT · no Molew Studio credits'));
const copyBtn=find(worldHost,'Copy location prompts');
assert.ok(copyBtn&&find(worldHost,'Open ChatGPT'));
assert.equal(nodes(worldHost).find(x=>x.attrs['aria-label']==='Locations to include in prompts').value,'all');
let copied='';
Object.defineProperty(globalThis,'navigator',{value:{clipboard:{writeText:async value=>{copied=value;}}},configurable:true});
await copyBtn.listeners.click();
assert.match(copied,/Kitchen:/);assert.match(copied,/matching alternatives only/);
assert.ok(find(worldHost,'Prompts copied. Paste them into ChatGPT.'));
assert.deepEqual(worldCalls,['dc_world_enabled','dc_world_read']);
assert.equal(approvedRoom.approved.id,'approved');
console.log('PASS ChatGPT copy remains available with every room approved; no writes or paid calls');
