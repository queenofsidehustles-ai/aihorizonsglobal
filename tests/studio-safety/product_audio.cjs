// Pure simulation of the older live recorder, still used where a browser can't build the film frame by frame (joining.py tests that way). Nothing leaves this process.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const h=fs.readFileSync(require("node:path").join(__dirname,"../../hq/index.html"),"utf8");
const code="async function vdFilm(){return null}\n"+h.slice(h.indexOf("const vdRewind="),h.indexOf("async function vdWhole("))+"\nasync function vdWhole(){return whole;}\n"+h.slice(h.indexOf("async function vdJoin("),h.indexOf("function vdStory("));
async function run({requireSound=true,quiet=false,broken=false,whole=true,lag=0}={}){
  let currentTime=0,playing=-1,closed=false,next=0;const track={stop(){}};
  const ac={resume:async()=>{},close:async()=>{closed=true;},get currentTime(){return currentTime;},
    createMediaStreamDestination:()=>({stream:{getAudioTracks:()=>[track]}}),
    createAnalyser:()=>({connect(){},getFloatTimeDomainData(a){a.fill(quiet===true||quiet===playing?0:.1);}}),
    createGain:()=>({gain:{value:1},connect(){}}),
    createMediaElementSource:()=>{if(broken)throw Error("connection");return {connect(){}};}};
  const ctx={fillRect(){},drawImage(){},fillText(){}};
  class Stream{getTracks(){return [track];}}
  class Recorder{constructor(){this.mimeType="video/mp4";this.state="inactive";} start(){this.state="recording";} stop(){this.state="inactive";this.ondataavailable({data:new Blob(["video"])});this.onstop();}}
  class Worker{set onmessage(fn){this.timer=setInterval(()=>{currentTime+=.25;fn();},1);} terminate(){clearInterval(this.timer);}}
  const x={performance,whole,setTimeout,clearTimeout,Blob,Worker,MediaStream:Stream,MediaRecorder:Recorder,window:{},vdMime:()=>"video/mp4",fetch:async()=>({ok:true,blob:async()=>new Blob(["clip"])}),URL:{createObjectURL:()=>"blob:local",revokeObjectURL(){}},
    document:{createElement(tag){if(tag==="canvas")return {getContext:()=>ctx,captureStream:()=>({getVideoTracks:()=>[track]})};const id=next++;return {readyState:2,duration:lag?4:1,videoWidth:720,videoHeight:1280,at:0,get currentTime(){return Math.max(0,this.at+(playing===id?currentTime-this.from-lag:0));},set currentTime(t){this.at=t;this.from=currentTime;setTimeout(()=>this.onseeked?.(),0);},from:0,play:async()=>{playing=id;},pause(){}};}}};
  vm.createContext(x);vm.runInContext(code,x);
  try{return await x.vdJoin(["clip1","clip2"],()=>{},{audioContext:ac,requireSound});}finally{assert(closed);}
}
(async()=>{
  assert.equal((await run()).ext,"mp4");
  await assert.rejects(run({quiet:true}),/No audible sound/);
  await assert.rejects(run({quiet:1}),/No audible sound/);
  await assert.rejects(run({broken:true}),/Could not connect/);
  assert.equal((await run({requireSound:false,quiet:true})).ext,"mp4");
  await assert.rejects(run({whole:false}),/too busy[^]*saved[^]*free/);await assert.rejects(run({lag:1.5}),/too busy/); // cut short, or the picture fell behind the voice
  console.log("PASS: talking reels require detectable audio in every talking clip; failed audio connection rejects; non-product joins retain existing behavior");
})().catch(e=>{console.error(e);process.exitCode=1;});
