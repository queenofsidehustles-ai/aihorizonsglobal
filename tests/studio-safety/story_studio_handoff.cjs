// No real network, wallet, media or database. Exercise the real text tools and the Studio's
// batch and review logic with a tiny in-memory DB + DOM. Run with Node 24+.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const {registerHooks,stripTypeScriptTypes}=require('node:module');
const {pathToFileURL}=require('node:url');
const root=path.join(__dirname,'../..'),mcp=path.join(root,'supabase-functions/dreamcast/index.ts');
const html=fs.readFileSync(path.join(root,'hq/index.html'),'utf8');
const text=fs.readFileSync(mcp,'utf8');
let count=0;function pass(t){count++;console.log('PASS '+t);}
const id='11111111-1111-4111-8111-111111111111',uid='u',cast=['Ann','June'].map((name,i)=>({name,role:i?'Buyer':'Owner',about:i?'Buys the diner':'Owns the diner',look:'A woman in her 40s with short dark hair.',gender:'woman'}));
const chars=cast.map((c,i)=>({id:'c'+i,name:c.name,status:'kept',lock:c.look,face_path:'u/closeup/'+i,pack:{}}));
const choice={genre:['Drama'],len:'Under 1 minute',look:'Realistic',plan:{writer:'chatgpt',by:'studio'}};
const draft={id,user_id:uid,status:'brief',choices:choice,idea:'A diner is secretly sold',film_tool:'Film here'};
let data={story_series:[structuredClone(draft)],story_scenes:[],story_jobs:[],story_sets:[]},fail=new Set(),writes=[];
globalThis.Deno={env:{get:()=>''},serve:()=>{}};
globalThis.fetch=async()=>{throw Error('Network prohibited in this test');};
globalThis.fakeTable=(name)=>{
  let filters=[],mode='select',values,limit=Infinity,head=false;
  const rows=()=>data[name]||(data[name]=[]);
  const run=()=>{
    if(fail.has(name))return {data:null,count:null,error:{message:'pretend load failure'}};
    let hits=rows().filter(r=>filters.every(f=>f(r))).slice(0,limit);
    if(mode==='insert'){hits=[].concat(values).map(r=>({...r}));rows().push(...hits);writes.push([name,mode]);}
    if(mode==='update'){hits.forEach(r=>Object.assign(r,values));writes.push([name,mode]);}
    if(mode==='delete'){data[name]=rows().filter(r=>!hits.includes(r));writes.push([name,mode]);}
    if(mode==='upsert'){throw Error('Unexpected overwrite');}
    return {data:head?null:hits,count:hits.length,error:null};
  };
  const q={select:(_c,o)=>{head=!!o?.head;return q;},eq:(c,v)=>{filters.push(r=>r[c]===v);return q;},is:(c,v)=>{filters.push(r=>(r[c]??null)===v);return q;},gt:(c,v)=>{filters.push(r=>r[c]>v);return q;},in:(c,v)=>{filters.push(r=>v.includes(r[c]));return q;},order:()=>q,limit:n=>{limit=n;return q;},insert:v=>{mode='insert';values=v;return q},update:v=>{mode='update';values=v;return q},delete:()=>{mode='delete';return q},upsert:()=>{mode='upsert';return q},maybeSingle:async()=>{const r=run();return {...r,data:r.data?.[0]??null}},single:async()=>q.maybeSingle(),then:(a,b)=>Promise.resolve(run()).then(a,b)};
  return q;
};
const mocks={
  'jsr:@supabase/supabase-js@2':'export const createClient=()=>({from:globalThis.fakeTable,storage:{from:()=>({})}})',
  'npm:fast-png@6.2.0':'export const decode=()=>({})',
  'npm:jpeg-js@0.4.4':'export default {}'
};
const hooks=registerHooks({resolve(spec,ctx,next){return mocks[spec]?{url:'data:text/javascript,'+encodeURIComponent(mocks[spec]),shortCircuit:true}:next(spec,ctx)}});
const tmp=path.join(path.dirname(mcp),'_test_handoff_'+process.pid+'.ts');
function uiSource(start,end){const i=html.indexOf(start);assert(i>=0,start);const j=html.indexOf(end,i);assert(j>i,end);return html.slice(i,j);}
const scenes=Array.from({length:5},(_,i)=>({n:i+1,place:'Diner',who:i%2?'June':'Ann',line:i===0?'You bought my diner?':'Tell me the truth.',action:'They talk.',picture_prompt:(i%2?'June':'Ann')+' alone in the diner.',film_prompt:(i%2?'June':'Ann')+' says "'+(i===0?'You bought my diner?':'Tell me the truth.')+'"'}));
const save={series_id:id,title:'Table Nine',logline:'A secretly sold diner.',story:'Ann learns that June bought the diner.',cast,episodes:[{n:1,title:'The Sale',hook:'Ann asks her sister about the diner.',cliffhanger:'June bought the diner.'}],checked:true};
(async()=>{
  try{
    fs.writeFileSync(tmp,text+'\nexport {callTool,INSTRUCTIONS};\n');
    const {callTool:ct,INSTRUCTIONS}=await import(pathToFileURL(tmp));
    const call=(n,a)=>ct(n,a,chars,uid);
    const first=await call('save_series',save);
    assert.match(first,/NOW, as part of her already-approved story, call plan_episode/);
    assert.match(first,/without waiting for another message or approval/);
    assert(data.story_series[0].status==='written'&&data.story_scenes.length===0);
    pass('Approved story saves and immediately requests the written first episode, no separate approval.');
    const plan=await call('plan_episode',{series:id,episode:1});
    assert.match(plan,/For a new episode, the approved story is the approval/);assert.match(plan,/one spoken line/);assert.match(plan,/Do not make pictures or ask for a cast page here/);
    const board=await call('save_storyboard',{series_id:id,episode:1,scenes,checked:true});
    assert.match(board,/Saved ✓ 5 scenes/);assert.match(board,/return to Dream Cast Studio/);assert.equal(data.story_scenes.length,5);assert.equal(data.story_scenes[0].line,'You bought my diner?');
    pass('Five written scene cards and exact dialogue save; the next step is Studio production.');
    const old=data.story_scenes[0];old.picture_path='existing-picture';old.clip_path='existing-clip';
    const second=await call('save_series',save);
    assert.match(second,/already has saved scenes/);assert.equal(old.picture_path,'existing-picture');
    const replace=await call('save_storyboard',{series_id:id,episode:1,scenes:scenes.slice(0,3),checked:true});
    assert.match(replace,/Nothing was changed/);assert.equal(data.story_scenes.length,5);assert.equal(old.clip_path,'existing-clip');
    pass('Existing episodes, pictures and clips cannot be replaced by the automatic handoff.');
    fail.add('story_scenes');const safe=await call('save_series',save);assert.match(safe,/could not be checked/);assert.doesNotMatch(safe,/NOW, as part/);fail.clear();
    pass('An uncertain storyboard is not treated as missing.');
    data.story_scenes=[];data.story_jobs=[{user_id:uid,series_id:id,episode:1,status:'working'}];
    assert.match(await call('save_series',save),/already being made/);data.story_jobs=[];
    assert.doesNotMatch(await call('save_series',{...save,studio:true}),/call plan_episode/);
    pass('In-progress episodes and the separate Studio paid writer keep their existing safe behavior.');
    await call('save_storyboard',{series_id:id,episode:1,scenes,checked:true});
    data.story_sets=[{series_id:id,user_id:uid,place:'Diner',place_key:'diner',picture_path:'set1',card_text:'The fixed diner'}];
    const pic=await call('episode_pictures',{series:id,episode:1});
    assert.match(pic,/1 scene picture/);assert.doesNotMatch(pic,/BEFORE THE SCENES/);assert.match(pic,/Do not require new side views/);
    const angle=await call('episode_pictures',{series:id,episode:1,angles_for:'June'});
    assert.match(angle,/OPTIONAL correction for June ONLY/);assert.match(angle,/one row/i);assert.doesNotMatch(angle,/Ann ALONE/);
    assert.match(INSTRUCTIONS,/ChatGPT for writing → Dream Cast Studio for production/);
    pass('No mandatory side views; the explicitly requested one-person repair is still available.');

    // Parse every script and the actual TS (no transpiler downloads).
    let scripts=0;for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim()){new vm.Script(m[1]);scripts++;}
    stripTypeScriptTypes(text,{mode:'strip'});pass(scripts+' UI scripts and the real TypeScript parse.');

    const list=scenes.map(q=>({...q,id:'s'+q.n,picture_path:null}));
    const sr={scenes:list,sets:[],setsOff:false,ep:1,view:'pics',urls:{},ch:{plan:{}}};
    let called=[],allow=false,stop=false;
    const ctx={sr,ENG:{budget:{cents:2},gpt:{cents:8}},srEngine:()=>'gpt',srSetOf:p=>sr.sets.find(s=>s.place===p),srPlaceKey:s=>s.toLowerCase(),srKids:()=>false,
      srFaceStop:()=>false,kieKeyGet:()=>true,walPays:()=>true,wal:{prices:{picture_markup:1.5}},walFmt:String,engMoney:String,srCents:(_,l)=>l.length*8,
      payHold:async o=>{called.push(['quote',o.cents,o.what]);return allow},srRunStart:()=>({say:()=>{},last:()=>{},end:()=>{},stop:false}),
      srBuildSet:async(x,p)=>{called.push(['set',p]);sr.sets.push({place:p,picture_path:'set/diner'});return true;},
      srMakeScene:async(x,e,s)=>{called.push(['picture',s.n]);s.picture_path='new/'+s.n;return true;},srLoadScenes:async()=>{},pcSeen:{},pcKey:()=>'',toast:()=>{},srPicUrl:s=>s.picture_path,
      srDraw:()=>{},window:{scrollY:0,scrollTo:()=>{}},mkErr:()=>{stop=true}};
    const funcs=uiSource('function srPlacesUnavailable(', 'const GPT_TIP=');
    const env=vm.createContext(ctx);vm.runInContext(funcs+';this.batch=srMakeAll;this.places=srPlacesFirst',env);
    const x={title:'Table Nine',choices:{}},e={n:1},button={};
    assert.deepEqual(Array.from(env.places(x,list)),['Diner']);await env.batch(x,e,list,button);
    assert.equal(called.length,1);assert.equal(called[0][1],48);assert.match(called[0][2],/Diner first/);
    allow=true;called=[];await env.batch(x,e,list,button);
    assert.deepEqual(called.map(q=>q[0]),['quote','set',...Array(5).fill('picture')]);assert.equal(env.places(x,list).length,0);
    pass('One quoted batch generates one empty set then five pictures; cancellation creates nothing.');
    list.forEach(q=>q.picture_path=null);sr.setsOff=true;called=[];await env.batch(x,e,list,button);assert(stop&&!called.length);
    pass('A failed saved-location lookup stops production before payment.');
    // Exercise the actual consolidated review function with a mock DOM, exact asset versions.
    class E{constructor(tag,cls,t){this.tag=tag;this.children=[];this.text=t||'';this.style={};}append(...q){this.children.push(...q)}}
    let approval=false,dialogs=[],allLoaded=[];
    const review=vm.createContext({sr:{ep:1},ssCall:async b=>({ok:true,scenes:b.scenes.map(n=>({n,people:[]}))}),fcReal:()=>true,fcAsset:async s=>({picture_path:'p'+s.n,updated_at:'version'+s.n}),sb:{storage:{from:()=>({createSignedUrl:async p=>({data:{signedUrl:p}})})}},el:(...q)=>new E(...q),srInScene:(_,s)=>[s.who],srAnd:a=>a.join(' and '),srLine:()=>{},pcSeen:{},pcKey:()=>'',srKept:n=>chars.find(c=>c.name===n),clearFace:()=>true,shootUrl:async p=>p,fcBoard:()=>null,srImg:async u=>{allLoaded.push(u)},mkErr:()=>{},fcDialog:async(t,b,y)=>{dialogs.push({t,b,y});return approval}});
    vm.runInContext(uiSource('async function fcFilmReview(', 'async function rfBoard(')+';this.review=fcFilmReview',review);
    assert.equal(await review.review({cast_list:cast},scenes),null);assert.equal(dialogs.length,1);assert.match(dialogs[0].t,/5 scene pictures/);
    assert(dialogs[0].b.children.filter(c=>c.tag==='div').length>=6);
    approval=true;dialogs=[];const approved=await review.review({cast_list:cast},scenes);assert.equal(dialogs.length,1);
    assert.equal(Object.keys(approved).length,5);for(const q of scenes){assert(approved[q.n].approved&&approved[q.n].version==='version'+q.n&&approved[q.n].path==='p'+q.n);}
    pass('One episode review preserves the exact five picture versions; cancel approves none.');
    console.log(count+' checks passed; zero live calls.');
  }finally{hooks.deregister();fs.rmSync(tmp,{force:true});}
})().catch(e=>{console.error(e);process.exitCode=1});
