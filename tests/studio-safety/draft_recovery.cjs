// No browser, network, or generation credits. Exercise the actual draft recovery code.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const s=fs.readFileSync('hq/ready/ready.js','utf8');
const code=s.slice(s.indexOf('  const drop=l=>'),s.indexOf('  // Looks still going from before'));
const keep=s.slice(s.indexOf('const keep=x=>'),s.indexOf('\n',s.indexOf('const keep=x=>')));
const state={looks:[]};let rows=[],saved=0,queried=[];
const ctx={x:state,star:{id:'ann'},recs:async ids=>(queried=ids,rows),shootUrl:async p=>'signed:'+p,here:()=>true,busy:{},key:'ann:coffee',save:()=>saved++};
vm.createContext(ctx);vm.runInContext(code+'\n'+keep+'\nthis.recover=back2;this.persist=keep;',ctx);
(async()=>{
  let l={n:1,own:1,importPending:'exact',file:'data:image/png;base64,x'};
  assert.equal(ctx.persist({looks:[l]}).looks[0].importPending,'exact');
  assert(!('file' in ctx.persist({looks:[l]}).looks[0]));
  state.looks=[l];rows=[{id:'other',character_id:'ann',status:'done',result_path:'wrong'},{id:'exact',character_id:'different',status:'done',result_path:'wrong'}];
  await ctx.recover();assert(!l.job&&!l.url);assert.equal(l.importPending,'exact');console.log('PASS pending import never guesses a picture or accepts another character');
  rows=[{id:'exact',character_id:'ann',status:'done',result_path:'correct'}];
  await ctx.recover();assert.equal(queried[0],'exact');assert.equal(l.job,'exact');assert.equal(l.url,'signed:correct');assert(l.imported&&!l.importPending&&saved);console.log('PASS exact completed import restored after lost response');
  state.looks=[l=ctx.persist({looks:[l]}).looks[0]];rows=null;await ctx.recover();assert(l.hold&&l.job==='exact'&&!l.url);console.log('PASS lookup failure keeps saved picture ID');
  rows=[];await ctx.recover();assert(l.hold&&l.job==='exact');console.log('PASS missing imported record is held without starting a generation');
  rows=[{id:'exact',character_id:'ann',status:'done',result_path:'correct'}];await ctx.recover();assert(l.url==='signed:correct');console.log('PASS verified picture link restored after retry');
})().catch(e=>{console.error(e);process.exitCode=1});
