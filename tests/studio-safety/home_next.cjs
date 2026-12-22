// The rules behind Home's one recommendation (hq/home-next.js). Pure logic: no browser, no network.
const H=require('../../hq/home-next.js'), assert=require('assert');
const NOW=Date.parse('2026-12-22T12:00:00Z'), ago=(d,h=0,m=0)=>new Date(NOW-d*864e5-h*36e5-m*6e4).toISOString();
const A={id:'a',name:'Ama',status:'kept',sheet_path:'s',updated_at:ago(30)};
const base=o=>({chars:[A],shoots:[],plans:[],jobs:[],products:[],series:[],scenes:[],storyJobs:[],wholes:[],tap:null,plan:null,goal:'',hidden:{},...o});
const pic=(id,d,o={})=>({id,title:'Beach',category:'Scene Builder',character_id:'a',picture_path:'p',video_path:null,created_at:ago(d),...o});
const tap=(id,d)=>pic(id,d,{category:'Ready-made videos',video_path:'v'});
const pick=o=>H.pick(base(o),NOW); let n=0; const t=(name,got,want)=>{ assert.deepStrictEqual(got,want,name+': '+JSON.stringify(got)); n++; console.log('PASS '+name); };
// data we couldn't load
for(const k of ['chars','shoots']) t(k+' unavailable: no claim about her work',[pick({[k]:null}).id,pick({[k]:null}).made],['unknown',null]);
t('everything unavailable',H.pick(null,NOW).id,'unknown');
t('smaller lists unavailable: still answers',pick({plans:null,jobs:null,products:null,series:null,scenes:null,storyJobs:null,wholes:null,goal:null,shoots:[pic('1',1)]}).id,'more');
// really being made, or not
const job=o=>({id:'j',mode:'scene',status:'working',character_id:'a',created_at:ago(0,0,3),...o});
t('a job started 3 minutes ago comes first',pick({jobs:[job()],series:[{id:'s',status:'written',title:'S',episodes:[{}],updated_at:ago(1)}]}).id,'busy');
t('stale job (2 hours) is ignored',pick({jobs:[job({created_at:ago(0,2)})]}).id,'first');
t('failed and done jobs are ignored',pick({jobs:[job({status:'failed'}),job({status:'done'})]}).id,'first');
t('made long ago but being saved now still counts',pick({jobs:[job({created_at:ago(0,2),made_at:ago(0,0,2)})]}).id,'busy');
t('story film job',pick({storyJobs:[{series_id:'s',kind:'film',status:'working',created_at:ago(0,0,2)}],series:[{id:'s',status:'written',title:'Accra',episodes:[{}],updated_at:ago(1)}]}).title,'A video scene for Accra');
t('failed and unsure story jobs are ignored',pick({storyJobs:[{status:'failed',created_at:ago(0,0,2)},{status:'unsure',created_at:ago(0,0,2)}]}).id,'first');
t('whole video stuck for an hour is ignored',pick({wholes:[{status:'clips',step_at:ago(0,1)}]}).id,'first');
// unfinished work
const B=(d,o)=>({id:'b',name:'Bead Test',status:'draft',sheet_path:null,started:true,updated_at:ago(d),...o});
t('recent unfinished character',pick({chars:[A,B(1)]}).title,'Bead Test');
t('unfinished character she moved on from',pick({chars:[A,B(6)],shoots:[tap('1',3)]}).id!=='continue',true);
t('a name with no picture is not a project',pick({chars:[A,B(1,{started:false})]}).id,'first');
const S=d=>({id:'s',status:'written',title:'Gate',episodes:[{n:1},{n:2}],choices:{videos:{1:{path:'x',at:ago(20)}}},updated_at:ago(d)});
t('13 days is inside the window',pick({series:[S(13)]}).title,'Gate'); t('15 days is outside it',pick({series:[S(15)]}).id!=='continue',true);
t('scene work keeps a series recent',pick({series:[S(30)],scenes:[{series_id:'s',updated_at:ago(1)}]}).title,'Gate');
t('one quick picture since: the series still shows',pick({series:[S(4)],shoots:[pic('1',1)]}).title,'Gate');
t('three finished things since: she moved on',pick({series:[S(4)],shoots:[pic('1',1),pic('2',1),pic('3',2)]}).id!=='continue',true);
t('every episode finished: not unfinished',pick({series:[{...S(1),choices:{videos:{1:{path:'x'},2:{path:'y'}}}}]}).id!=='continue',true);
t('newest unfinished wins',pick({series:[S(3)],chars:[A,B(1)]}).title,'Bead Test');
t('dismissed: the next one shows',pick({series:[S(3)],chars:[A,B(1)],hidden:{'char:b':Date.parse(ago(1))}}).title,'Gate');
t('worked on again after hiding: it comes back',pick({chars:[A,B(0,{updated_at:ago(0,1)})],hidden:{'char:b':Date.parse(ago(1))}}).title,'Bead Test');
const T=o=>({c:'a',n:'Ama',m:'coffee-run',t:'Coffee Run',at:Date.parse(ago(1)),look:'need',done:false,...o});
t('Tap & Go look in progress',pick({tap:T()}).title,'Ama · Coffee Run'); t('Tap & Go already filmed',pick({tap:T({done:true})}).id!=='continue',true); t('Tap & Go look being made',pick({tap:T({look:'making',at:NOW-6e4,started:NOW-3*6e4})}).id,'busy');
t('Tap & Go look marked making for hours: check it, not "being made"',[pick({tap:T({look:'making'})}).id,pick({tap:T({look:'making'})}).btn],['continue','Check my look →']);
t('Tap & Go look: the real start time decides, not the last time she opened it',pick({tap:T({look:'making',at:NOW-6e4,started:NOW-3*36e5})}).id,'continue');
const P={mode:'ugc',id:'p1',star:'a',label:'Cherry gloss',at:Date.parse(ago(1))};
t('product draft',[pick({plan:P}).id,pick({plan:P}).title],['plan','Continue your Cherry gloss video']); t('an old draft with no date is not pushed',pick({plan:{...P,at:undefined}}).id!=='plan',true);
const H1='11111111-aaaa-4aaa-8aaa-111111111111', H2='22222222-bbbb-4bbb-8bbb-222222222222', ad=(ref,h,m=0)=>({ref,title:'Talking ad · Ama',character_id:'a',video_path:'v',created_at:ago(0,h,m)}), hero=(id,h,m=0,o={})=>pic(id,0,{title:'Talking ad · hero picture',category:'UGC Brief',video_path:'v',created_at:ago(0,h,m),...o});
t('draft finished: its own joined video is there',pick({plan:{...P,hero:H1},plans:[ad('talk-1-'+H1,2)]}).id!=='plan',true);
t('draft finished: its own single take is there',pick({plan:{...P,hero:H1,single:true},shoots:[hero(H1,2)]}).id!=='plan',true);
t('draft finished: its own multi-shot video is there',pick({plan:{...P,whole:'ugc-5'},wholes:[{status:'joined',ref:'ugc-5',updated_at:ago(0,2)}]}).id!=='plan',true);
t('another product video, same character: the draft stays',pick({plan:{...P,hero:H1},plans:[ad('talk-1-'+H2,2)],shoots:[hero(H2,2,5)]}).id,'plan');
t('an older video with no id: the draft stays',pick({plan:{...P,hero:H1},plans:[ad('talk-1',2)]}).id,'plan');
t('a multi-shot video of another project: the draft stays',pick({plan:{...P,whole:'ugc-5'},wholes:[{status:'joined',ref:'ugc-6',updated_at:ago(0,2)}]}).id,'plan');
t('the talking take is filmed but the ad is not joined yet: the draft stays',pick({plan:{...P,hero:H1,single:false},shoots:[hero(H1,2)]}).id,'plan');
// two different videos close together are two creations
t('two joined ads 10 minutes apart count as two',pick({shoots:[hero(H1,2,12),hero(H2,2,2)],plans:[ad('talk-1-'+H1,2,10),ad('talk-2-'+H2,2)]}).made,2);
t('two single-take ads 10 minutes apart count as two',pick({shoots:[hero(H1,2,10),hero(H2,2)]}).made,2);
t('a joined ad and a separate single take count as two',pick({shoots:[hero(H1,2,12),hero(H2,2,5)],plans:[ad('talk-1-'+H1,2)]}).made,2);
t('two older joined ads with no ids still count as two',pick({shoots:[hero(H1,2,12),hero(H2,2,2)],plans:[ad('talk-1',2,10),ad('talk-2',2)]}).made,2);
t('two podcasts from two pictures count as two',pick({shoots:[hero(H1,2,12,{title:'P',category:'Podcast reel'}),hero(H2,2,2,{title:'Q',category:'Podcast reel'})],plans:[{...ad('podcast-1-'+H1,2,10),title:'Podcast reel'},{...ad('podcast-2-'+H2,2),title:'Podcast reel'}]}).made,2);
t('a five-shot product video is one creation, not six',pick({shoots:[1,2,3,4,5].map(i=>hero('w'+i,2,i,{title:'UGC: shot '+i})),wholes:[{status:'joined',ref:'ugc-5',parts:['w1','w2','w3','w4','w5'],updated_at:ago(0,2)}],plans:[{ref:'viral-9',title:'UGC: demo · Ama',character_id:'a',video_path:'v',created_at:ago(0,2)}]}).made,1);
// a new draft can start from a picture that already has a video (podcasts keep the picture): only a video finished AFTER this draft was begun finishes it
const at=(d,h=0,m=0)=>Date.parse(ago(d,h,m)), POD={mode:'podcast',star:'a',label:'Podcast · Ama',at:at(0,0,5),begun:at(0,0,30),hero:H1};
t('podcast draft on a filmed picture: the older joined video does not finish it',pick({plan:{...POD},plans:[{...ad('podcast-1-'+H1,5),title:'Podcast reel'}]}).id,'plan');
t('podcast draft on a filmed picture: the older single take does not finish it',pick({plan:{...POD,single:true},shoots:[hero(H1,6,0,{category:'Podcast reel'})],jobs:[{status:'done',mode:'move',shoot_id:H1,updated_at:ago(0,5)}]}).id,'plan');
t('podcast draft: its own joined video, finished after it was begun',pick({plan:{...POD},plans:[{...ad('podcast-1-'+H1,5),title:'Podcast reel'},{...ad('podcast-2-'+H1,0,10),title:'Podcast reel'}]}).id!=='plan',true);
t('podcast draft: its own single take on an old picture, finished after it was begun',pick({plan:{...POD,single:true},shoots:[hero(H1,6,0,{category:'Podcast reel'})],jobs:[{status:'done',mode:'move',shoot_id:H1,updated_at:ago(0,0,10)}]}).id!=='plan',true);
t('opened again after its video finished: still finished',pick({plan:{...POD,at:at(0,0,1)},plans:[{...ad('podcast-2-'+H1,0,10),title:'Podcast reel'}]}).id!=='plan',true);
t('a caption edit today does not make an old video look new',pick({plan:{...POD},plans:[{...ad('podcast-1-'+H1,5),title:'Podcast reel',updated_at:ago(0,0,1)}]}).id,'plan');
t('a draft with no start time uses the last time it was touched',pick({plan:{...POD,begun:undefined},plans:[{...ad('podcast-1-'+H1,5),title:'Podcast reel'}]}).id,'plan');
t('an older multi-shot video does not finish a newer draft',pick({plan:{...P,begun:at(0,0,30),whole:'ugc-5'},wholes:[{status:'joined',ref:'ugc-5',updated_at:ago(0,2)}]}).id,'plan');
// dates that can't be true
const later=h=>new Date(NOW+h*36e5).toISOString(), J=o=>[{status:'working',mode:'scene',...o}];
t('job dated tomorrow is not "being made"',pick({jobs:J({created_at:later(24)})}).id,'first');
t('job with an unreadable date is not "being made"',[pick({jobs:J({created_at:'soon'})}).id,pick({jobs:J({created_at:null})}).id],['first','first']);
t('a clock five minutes behind still shows real work',pick({jobs:J({created_at:later(5/60)})}).id,'busy');
t('story and multi-shot work dated tomorrow',[pick({storyJobs:[{status:'working',created_at:later(24)}]}).id,pick({wholes:[{status:'clips',step_at:later(24)}]}).id],['first','first']);
t('Tap & Go look with a bad or future start is never "being made"',[NaN,'x',null,NOW+864e5].map(v=>pick({tap:T({look:'making',at:NOW-6e4,started:v})}).id),['continue','continue','continue','continue']);
t('a draft dated next week is not pushed',pick({plan:{...P,at:NOW+7*864e5}}).id!=='plan',true);
// Make this one move
{ const r=pick({shoots:[pic('new',1),pic('old',2)]}); t('Make this one move: the newest saved picture, by its own id',[r.alt.btn,r.alt.act],['Make this one move',{go:'move',id:'new',who:'a'}]); }
t('draft for a deleted character',pick({plan:{...P,star:'zz'}}).id!=='plan',true);
// progress, without judging her
t('no character: create or bring one in',[pick({chars:[]}).id,!!pick({chars:[]}).alt],['character',true]);
t('character, nothing made: a picture first, a video is optional',[pick({}).id,/can stay a picture/.test(pick({}).text)],['first',true]);
t('uploads are not creations',pick({shoots:[pic('u',1,{category:'My uploads'}),pic('f',1,{category:'Face close-up'})]}).made,0);
t('an upload she filmed is',pick({shoots:[pic('u',1,{category:'My uploads',video_path:'v'})]}).made,1);
t('a picture made in ChatGPT is a creation',pick({shoots:[pic('c',1,{category:'Saved from ChatGPT'})]}).made,1);
t('a finished talking ad counts once, not twice',pick({shoots:[pic('h',1,{title:'Talking ad · hero picture',category:'UGC Brief',video_path:'v'}),pic('k',1,{title:'Talk + show · label',category:'UGC Brief',video_path:'v'})],plans:[{ref:'show-1',title:'Talk + show · Ama',character_id:'a',video_path:'v',created_at:ago(1)}]}).made,1);
t('the picture an ad starts from is not a finished creation',pick({shoots:[pic('h',1,{title:'Talking ad · hero picture',category:'UGC Brief'}),pic('q',1,{category:'Podcast reel'})]}).made,0);
t('picture-only maker, one picture',[pick({shoots:[pic('1',1)]}).id,pick({shoots:[pic('1',1)]}).act.go],['more','scenes']);
t('picture-only maker, three pictures',[pick({shoots:[pic('1',1),pic('2',2),pic('3',3)]}).id,pick({shoots:[pic('1',1),pic('2',2),pic('3',3)]}).act.go],['again','scenes']);
// goal and recent work
const G={image_path:'i',id:'p',title:'Perfume',created_at:ago(0,2)};
t('goal brands, no product',pick({goal:'brands',shoots:[pic('1',1)]}).act.to,'#myproducts');
t('goal business, older product',[pick({goal:'business',shoots:[pic('1',1)],products:[{...G,created_at:ago(40)}]}).id],['goal']);
t('recent work outranks the goal',pick({goal:'brands',shoots:[pic('1',1),pic('2',2),pic('3',3)]}).act.go,'scenes');
t('new product',pick({shoots:[tap('1',3)],products:[G]}).title,'Show off Perfume'); t('a product with no photo is not pushed',pick({shoots:[tap('1',3)],products:[{...G,image_path:null}]}).id,'easy');
t('new product hidden',pick({shoots:[tap('1',3)],products:[G],hidden:{'prod:p':Date.parse(G.created_at)}}).id,'easy');
t('goal page or not sure: Tap & Go after a video',[pick({goal:'page',shoots:[tap('1',1)]}).id,pick({goal:'unsure',shoots:[tap('1',1)]}).id],['easy','easy']);
t("Monica's test account",pick({chars:[A,B(6)],shoots:[tap('1',3),tap('2',5),tap('3',5),tap('4',6),tap('5',6),tap('6',7)],series:[S(7)],products:[G]}).title,'Show off Perfume');
const all=[pick({}),pick({chars:[]}),pick({shoots:[pic('1',1)]}),pick({goal:'brands'}),pick({shoots:[tap('1',1)]}),pick({chars:[A,B(1)]})];
t('never calls her new, a beginner or experienced',all.some(r=>/beginner|newbie|experienced|expert|new to ai/i.test([r.title,r.text,r.k].join(' '))),false);
console.log(n+' passed');
