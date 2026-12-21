// Finishing a movie trailer: words on screen, movie sound, the title and the Dream Cast end card, made right in the browser. It costs nothing.
// ready.js films the 15 seconds and hands the video here. The stories and all the words are in trailers.js.
(function(){
// The name on the end card lives here and nowhere else in this file. Change these lines if the brand name ever changes.
const BRAND={ top:"MADE WITH", a:"Dream Cast", b:"Studio", lines:["Design your character.","Write your series.","Film it."], link:"mydreamcaststudio.com" };
const W=1080, H=1920, SR=48000, BLACK=.35, TITLE=2.5, CARD=3.2, GRID=[3,6,9,12];
const pick=n=>Math.floor(Math.random()*n), Up=s=>s.charAt(0).toUpperCase()+s.slice(1);

// ---------- the story: which option each shot gets
const shape=m=>({ obj:m.obj.length, a:m.b[0].length, b:m.b[1].length, c:m.b[2].length, find:m.find.length, title:m.titles.length, w0:2, w1:2, w2:2, w3:2, w4:2 });
const rollStory=m=>{ const S=shape(m), v={}; Object.keys(S).forEach(k=>{ v[k]=pick(S[k]); }); return v; };
const okStory=(m,v)=>{ const S=shape(m); return !!v&&Object.keys(S).every(k=>Number.isInteger(v[k])&&v[k]>=0&&v[k]<S[k]); };
const fill=(m,x,s)=>{ const o=m.obj[x.v.obj]||""; return s.replace(/\{Obj\}/g,Up(o)).replace(/\{obj\}/g,o).replace(/\{last\}/g,(m.last||[])[x.place]||"the same place"); };
const shots=(m,x)=>{ const v=x.v, L=[m.b[0][v.a][0], m.b[1][v.b][0], m.b[2][v.c][0], x.pid?m.got:m.find[v.find][0], m.fin[x.end][0]]; return L.map((s,k)=>(m.ab?"Outfit "+m.ab[k]+": ":"")+fill(m,x,s)); };
const say=(m,x,s)=>s.replace(/\{S\}/g,x.man?"HE":"SHE").replace(/\{O\}/g,x.man?"HIM":"HER").replace(/\{P\}/g,x.man?"HIS":"HER").replace(/\{H\}/g,x.man?"HIS":"HERS").replace(/\{IT\}/g,(m.it||[])[x.v.obj]||"PRIZE");
// "KKPeople Easy-Off Bodysuit (black), size M" becomes "KKPEOPLE EASY-OFF BODYSUIT".
const short=t=>{ const a=String(t||"").replace(/\([^)]*\)|\[[^\]]*\]/g," ").split(/[,|·•]| [-–] /)[0].replace(/\s+/g," ").trim().split(" ").slice(0,5); while(a.length>2&&a.join(" ").length>30) a.pop(); return a.join(" ").slice(0,36).toUpperCase()||"MY PRODUCT"; };
// The words follow whatever happens in each shot, so they always fit the scene.
const words=(m,x,name)=>{ const v=x.v, g=(o,k)=>say(m,x,o[1][v["w"+k]]); return { title:say(m,x,m.titles[v.title]), w:[g(m.b[0][v.a],0), g(m.b[1][v.b],1), g(m.b[2][v.c],2), x.pid?short(name):g(m.find[v.find],3), g(m.fin[x.end],4)], star:!!x.pid, card:true, he:!!x.man }; };

// ---------- fonts and drawing
let fontP=null; const fonts=()=>fontP||(fontP=Promise.all([["DC Cinzel","600","cinzel-600"],["DC Cinzel","700","cinzel-700"],["DC Poppins","500","poppins-500"],["DC Poppins","700","poppins-700"]].map(([f,w,u])=>new FontFace(f,"url(ready/fonts/"+u+".woff2)",{ weight:w }).load().then(q=>document.fonts.add(q)))).catch(()=>{ fontP=null; }));
const CZ='"DC Cinzel",Georgia,serif', PP='"DC Poppins",system-ui,sans-serif';
const canvas=(w,h)=>{ const c=document.createElement("canvas"); c.width=w; c.height=h; return c; };
const spaced=(g,t,y,sp)=>{ const L=[...t], w=L.reduce((a,c)=>a+g.measureText(c).width,0)+sp*(L.length-1); let x=(W-w)/2; g.textAlign="left"; L.forEach(c=>{ g.fillText(c,x,y); x+=g.measureText(c).width+sp; }); return w; };
const wide=(g,t,sp)=>[...t].reduce((a,c)=>a+g.measureText(c).width,0)+sp*([...t].length-1);
// Words split into 1 to 3 even lines, as big as fits.
function lay(g,text,size,sp,max,lines=3,min=44){ const ws=String(text).trim().split(/\s+/); for(let z=size;z>=min;z-=3){ g.font="700 "+z+"px "+CZ; for(let n=1;n<=Math.min(lines,ws.length);n++){ let best=null; const go=(i,left,acc)=>{ if(left===1){ const L=[...acc,ws.slice(i).join(" ")], w=Math.max(...L.map(l=>wide(g,l,sp))); if(!best||w<best.w) best={ L,w }; return; } for(let k=i+1;k<=ws.length-left+1;k++) go(k,left-1,[...acc,ws.slice(i,k).join(" ")]); }; go(0,n,[]); if(best.w<=max) return { L:best.L, z }; } } g.font="700 "+min+"px "+CZ; return { L:[String(text).slice(0,40)], z:min }; }
// One picture per line of words: the words, with a soft dark glow behind them so they read on any color.
function glow(paint){ const t=canvas(W,H), g=t.getContext("2d"); paint(g,"#fffcf5"); const o=canvas(W,H), q=o.getContext("2d");
  const s=canvas(W/8,H/8), sg=s.getContext("2d"), dark=canvas(W,H), dg=dark.getContext("2d"); dg.drawImage(t,0,0); dg.globalCompositeOperation="source-in"; dg.fillStyle="#000"; dg.fillRect(0,0,W,H);
  sg.drawImage(dark,0,0,s.width,s.height); q.imageSmoothingQuality="high"; // small and stretched back up: a wide blur that also works on iPhones, which have no canvas filter
  const s2=canvas(W/24,H/24); s2.getContext("2d").drawImage(s,0,0,s2.width,s2.height); q.globalAlpha=1; for(let i=0;i<3;i++) q.drawImage(s2,0,0,W,H); for(let i=0;i<2;i++) q.drawImage(s,0,0,W,H);
  q.globalAlpha=.8; [[-3,0],[3,0],[0,-3],[0,3]].forEach(([a,b])=>q.drawImage(dark,a,b)); q.globalAlpha=1; q.drawImage(t,0,0); return o; }
const line=text=>glow((g,c)=>{ const { L,z }=lay(g,text,80,4,W-150); g.fillStyle=c; g.textBaseline="alphabetic"; const y=1500-(L.length-1)*z*1.2; L.forEach((l,i)=>spaced(g,l,y+i*z*1.2,4)); });
const costar=name=>glow((g,c)=>{ const { L,z }=lay(g,name,84,4,W-150,2); g.fillStyle=c; const y=1510-(L.length-1)*z*1.12; L.forEach((l,i)=>spaced(g,l,y+i*z*1.12,4)); g.font="600 46px "+CZ; spaced(g,"CO-STARRING",y-z*1.15,8); });
const tiny=text=>glow((g,c)=>{ g.font="500 32px "+PP; g.fillStyle=c; g.textAlign="center"; g.fillText(text,W/2,1580); });
const label=()=>{ const c=canvas(W,H), g=c.getContext("2d"); g.font="500 26px "+PP; g.fillStyle="rgba(255,255,255,.82)"; g.shadowColor="rgba(0,0,0,.7)"; g.shadowBlur=8; g.fillText("AI-generated",40,170); return c; };
const titleCard=text=>{ const c=canvas(W,H), g=c.getContext("2d"); g.fillStyle="#000"; g.fillRect(0,0,W,H); const { L,z }=lay(g,text,150,10,W-140,3,60), y=H/2+z*.3-(L.length-1)*z*.6; L.forEach((l,i)=>{ g.fillStyle=i===L.length-1?"#cd2828":"#fffcf5"; spaced(g,l,y+i*z*1.2,10); }); return c; };
function endCard(last){ const c=canvas(W,H), g=c.getContext("2d"), s=canvas(27,48), k=1.5; s.getContext("2d").drawImage(last,0,0,27,48); g.imageSmoothingQuality="high"; g.drawImage(s,0,0,W,H); g.fillStyle="rgba(0,0,0,.45)"; g.fillRect(0,0,W,H); g.fillStyle="rgba(42,20,56,.45)"; g.fillRect(0,0,W,H);
  g.textAlign="center"; g.textBaseline="top"; const t=(s2,y,f,col)=>{ g.font=f; g.fillStyle=col; g.fillText(s2,W/2,y*k); }; t(BRAND.top,384,"500 "+26*k+"px "+PP,"#f2d9a6");
  const gr=g.createLinearGradient(W*.1,0,W*.9,0); gr.addColorStop(0,"#ff4fb8"); gr.addColorStop(1,"#e3b75a"); t(BRAND.a,430,"700 "+92*k+"px "+PP,gr); t(BRAND.b,530,"700 "+92*k+"px "+PP,gr);
  g.fillStyle="#f2d9a6"; g.fillRect(W/2-135,662*k,270,3); BRAND.lines.forEach((q,i)=>t(q,704+i*50,"500 "+31*k+"px "+PP,"#fff"));
  g.font="500 "+34*k+"px "+PP; const w=g.measureText(BRAND.link).width+102, x=(W-w)/2, y=900*k; g.fillStyle="#ff4fb8"; g.beginPath(); const r=54; g.moveTo(x+r,y); g.arcTo(x+w,y,x+w,y+108,r); g.arcTo(x+w,y+108,x,y+108,r); g.arcTo(x,y+108,x,y,r); g.arcTo(x,y,x+w,y,r); g.fill(); g.fillStyle="#fff"; g.textBaseline="middle"; g.fillText(BRAND.link,W/2,y+57); return c; }

// ---------- where the cuts are, so the words change with the picture. The film engine doesn't cut at exactly 3, 6, 9 and 12 seconds.
const until=(el,ev,ms,go)=>new Promise((ok,no)=>{ const t=setTimeout(()=>{ el.removeEventListener(ev,f); no(new Error(ev)); },ms), f=()=>{ clearTimeout(t); ok(); }; el.addEventListener(ev,f,{ once:true }); if(go) go(); });
function near(found,dur){ let was=0; return GRID.map((g,i)=>{ const want=g*dur/15, hit=found.filter(c=>c.t>was+1.2&&c.t<dur-1.2*(4-i)&&Math.abs(c.t-want)<=1.35).sort((a,b)=>Math.abs(a.t-want)-Math.abs(b.t-want))[0]; const t=hit?hit.t:Math.max(want,was+1.2); was=t; return +t.toFixed(3); }); }
async function cuts(v,dur){ const c=canvas(27,48), g=c.getContext("2d",{ willReadFrequently:true }), step=.125, D=[], end=Date.now()+25000; let was=null;
  try{ for(let t=step/2;t<dur-.1;t+=step){ if(Date.now()>end) break; await until(v,"seeked",4000,()=>{ v.currentTime=t; }); g.drawImage(v,0,0,27,48); const d=g.getImageData(0,0,27,48).data; if(was){ let s=0; for(let i=0;i<d.length;i+=4) s+=Math.abs(d[i]-was[i])+Math.abs(d[i+1]-was[i+1])+Math.abs(d[i+2]-was[i+2]); D.push({ t:t-step/2, s:s/(d.length/4*3) }); } was=d; } }catch(e){}
  const found=D.filter((q,i)=>{ const n=D.slice(Math.max(0,i-4),i+5).filter(z=>z!==q).map(z=>z.s).sort((a,b)=>a-b), mid=n[Math.floor(n.length/2)]||0; return q.s>9&&q.s>mid*2.6&&q.s>=Math.max(...n); });
  return { all:found.map(q=>+q.t.toFixed(3)), use:near(found,dur) }; }

// ---------- the sound: what was filmed, plus a low hum that builds, hits on the cuts, and a rise into the reveal and the title
async function sound(bytes,film,C,total){ const OA=window.OfflineAudioContext||window.webkitOfflineAudioContext, ac=new OA(2,Math.ceil(total*SR),SR); let raw=null; try{ raw=await new Promise((ok,no)=>{ const p=ac.decodeAudioData(bytes.slice(0),ok,no); if(p&&p.then) p.then(ok,no); }); }catch(e){}
  const out=ac.createGain(); out.connect(ac.destination); const T=film+BLACK, nb=ac.createBuffer(1,SR*4,SR), nd=nb.getChannelData(0); for(let i=0;i<nd.length;i++) nd[i]=Math.random()*2-1;
  if(raw){ let sum=0, n=0; const d=raw.getChannelData(0); for(let i=0;i<d.length;i+=7){ sum+=d[i]*d[i]; n++; } const r=Math.sqrt(sum/Math.max(1,n)), s=ac.createBufferSource(), g=ac.createGain(); s.buffer=raw; g.gain.value=Math.min(5,.07/(r+.002)); g.gain.setValueAtTime(g.gain.value,Math.max(0,film-.12)); g.gain.linearRampToValueAtTime(0,film); s.connect(g); g.connect(out); s.start(0); s.stop(film); }
  const hum=ac.createGain(), pts=[[0,.5],[C[0],.8],[C[1],1.1],[C[2]-.05,1.6],[C[2]+.1,.45],[C[3],.6],[film-1,1.1],[film-.02,1.5],[film+.03,.0001],[T-.01,.0001],[T+.05,.6],[total-1.2,.35],[total-.05,.0001]]; hum.gain.setValueAtTime(pts[0][1],0); pts.slice(1).forEach(([t,v])=>hum.gain.linearRampToValueAtTime(v,Math.max(.01,t))); hum.connect(out);
  [[41,.05],[61.5,.034],[82.6,.026],[123,.012]].forEach(([f,a])=>{ const o=ac.createOscillator(), g=ac.createGain(); o.frequency.value=f; g.gain.value=a; o.connect(g); g.connect(hum); o.start(0); });
  const noise=(t,dur,lo,hi,env)=>{ const s=ac.createBufferSource(), a=ac.createBiquadFilter(), b=ac.createBiquadFilter(), g=ac.createGain(); s.buffer=nb; s.loop=true; a.type="highpass"; a.frequency.value=lo; b.type="lowpass"; b.frequency.value=hi; s.connect(a); a.connect(b); b.connect(g); env(g.gain); g.connect(out); s.start(Math.max(0,t),Math.random()*2); s.stop(Math.max(0,t)+dur); };
  noise(0,film,60,240,g=>{ g.setValueAtTime(.02,0); g.linearRampToValueAtTime(.05,C[2]); g.linearRampToValueAtTime(.02,C[3]); g.linearRampToValueAtTime(.05,film-.05); });
  const boom=(t,a)=>{ const o=ac.createOscillator(), g=ac.createGain(); o.frequency.setValueAtTime(110,t); o.frequency.exponentialRampToValueAtTime(38,t+.45); g.gain.setValueAtTime(.0001,t); g.gain.linearRampToValueAtTime(a,t+.012); g.gain.exponentialRampToValueAtTime(.001,t+2); o.connect(g); g.connect(out); o.start(t); o.stop(t+2.1); noise(t,.5,80,1400,q=>{ q.setValueAtTime(a*.45,t); q.exponentialRampToValueAtTime(.001,t+.4); }); };
  const rise=(t,len,a)=>{ const s=Math.max(0,t-len); noise(s,t-s,400,3200,g=>{ g.setValueAtTime(.0005,s); g.exponentialRampToValueAtTime(a,t-.03); g.linearRampToValueAtTime(0,t); }); };
  boom(.02,.3); boom(C[0],.24); boom(C[1],.28); boom(C[3],.36); boom(T,.6); rise(C[2],1.3,.13); rise(film,1.3,.17);
  const mix=await new Promise((ok,no)=>{ ac.oncomplete=e=>ok(e.renderedBuffer); const p=ac.startRendering(); if(p&&p.catch) p.catch(no); });
  let sum=0; for(let c=0;c<2;c++){ const d=mix.getChannelData(c); for(let i=0;i<d.length;i++) sum+=d[i]*d[i]; } const k=.15/(Math.sqrt(sum/(2*mix.length))+1e-6); for(let c=0;c<2;c++){ const d=mix.getChannelData(c); for(let i=0;i<d.length;i++) d[i]=.93*Math.tanh(d[i]*k); } return mix; }

// ---------- putting it together. Plays the film once and records it, so it takes about as long as the trailer.
const TYPES=["video/mp4;codecs=avc1.640028,mp4a.40.2","video/mp4;codecs=avc1.4D0028,mp4a.40.2","video/mp4;codecs=avc1.42E028,mp4a.40.2","video/mp4","video/webm;codecs=vp9,opus","video/webm"];
const typeOf=()=>window.MediaRecorder&&HTMLCanvasElement.prototype.captureStream ? TYPES.find(t=>MediaRecorder.isTypeSupported(t))||"" : "";
const err=(m,k)=>Object.assign(new Error(m),{ kind:k||"" });
async function make({ blob, spec, tell, gate }){
  const type=typeOf(); if(!type) throw err("This browser can't add the words. Open Dream Cast Studio in Chrome or Safari and try again.","old"); tell("Getting the words ready…",.02); await fonts();
  const v=document.createElement("video"), src=URL.createObjectURL(blob); v.muted=true; v.playsInline=true; v.setAttribute("playsinline",""); v.preload="auto"; v.style.cssText="position:fixed;width:2px;height:2px;opacity:.01;pointer-events:none;left:0;bottom:0"; document.body.append(v); let ac=null, rec=null, pic="", wurl="", clock=null;
  try{
    await until(v,"loadeddata",30000,()=>{ v.src=src; v.load(); }); const film=Math.min(20,Number.isFinite(v.duration)?v.duration:15);
    if(!spec.cuts){ tell("Finding where each scene changes…",.06); const c=await cuts(v,film); spec.cuts=c.use; } const C=spec.cuts, T=film+BLACK, E=T+TITLE, total=spec.card?E+CARD:E+.3;
    await until(v,"seeked",8000,()=>{ v.currentTime=Math.max(0,film-.12); }); const last=canvas(270,480); last.getContext("2d").drawImage(v,0,0,270,480);
    tell("Adding the movie sound…",.16); const mix=await sound(await blob.arrayBuffer(),film,C,total);
    const seg=[0,...C,film], say=[]; const put=(im,a,b,fi=.16,fo=.14)=>say.push({ im,a,b,fi,fo }); spec.w.forEach((t,i)=>{ if(!t) return; put(i===3&&spec.star?costar(t):line(t), seg[i]+(i?.22:.15), seg[i+1]-(i===4?.1:.12)); }); if(spec.star) put(tiny("AI character. Not showing product results."),seg[4]+.25,film-.05);
    const mark=label(), TC=titleCard(spec.title||" "), EC=spec.card?endCard(last):null, cv=canvas(W,H), g=cv.getContext("2d",{ alpha:false }); g.imageSmoothingQuality="high";
    const frame=(t,still)=>{ g.globalAlpha=1; if(t<film){ g.drawImage(v,0,0,W,H); const s=still?0:v.currentTime; say.forEach(q=>{ if(s<q.a||s>=q.b) return; g.globalAlpha=Math.max(0,Math.min(1,(s-q.a)/q.fi+.05,(q.b-s)/q.fo)); g.drawImage(q.im,0,0); }); g.globalAlpha=1; g.drawImage(mark,0,0); return; }
      g.fillStyle="#000"; g.fillRect(0,0,W,H); if(t>=T&&(t<E+.5||!EC)){ g.globalAlpha=Math.min(1,(t-T)/.12, EC?1:Math.max(0,(total-t)/.3)); g.drawImage(TC,0,0); } if(EC&&t>=E){ g.globalAlpha=Math.min(1,(t-E)/.5); g.drawImage(EC,0,0); } g.globalAlpha=1; };
    await until(v,"seeked",8000,()=>{ v.currentTime=.001; }); frame(0,true);
    ac=new (window.AudioContext||window.webkitAudioContext)({ sampleRate:SR }); const wake=()=>Promise.race([ac.resume().catch(()=>{}),new Promise(r=>setTimeout(r,900))]); await wake(); if(ac.state!=="running"){ await gate(); await wake(); if(ac.state!=="running") throw err("Tap the button again to finish your trailer.","tap"); }
    const dest=ac.createMediaStreamDestination(), a=ac.createBufferSource(); a.buffer=mix; a.connect(dest); const stream=new MediaStream([...cv.captureStream(30).getVideoTracks(),...dest.stream.getAudioTracks()]);
    rec=new MediaRecorder(stream,{ mimeType:type, videoBitsPerSecond:9000000, audioBitsPerSecond:192000 }); const bits=[], done=new Promise((ok,no)=>{ rec.onstop=ok; rec.onerror=()=>no(err("The recording stopped.")); }); rec.ondataavailable=e=>{ if(e.data&&e.data.size) bits.push(e.data); };
    let hid=document.hidden; const hide=()=>{ if(document.hidden) hid=true; }; document.addEventListener("visibilitychange",hide);
    try{ tell("Putting your trailer together…",.22); rec.start(500); await v.play(); const t0=ac.currentTime+.02; a.start(t0); let stuck=0, seen=-1, still="";
      wurl=URL.createObjectURL(new Blob(["let t=setInterval(()=>postMessage(0),33);onmessage=()=>clearInterval(t);"],{ type:"text/javascript" })); clock=new Worker(wurl);
      await new Promise((ok,no)=>{ clock.onmessage=()=>{ const t=ac.currentTime-t0; if(hid) return no(err("hidden","hidden")); if(t<film-.5){ if(v.currentTime===seen){ if(++stuck>75) return no(err("The video stopped playing.","stuck")); } else { stuck=0; seen=v.currentTime; } if(t-v.currentTime>.35) v.currentTime=t+.05; } frame(Math.max(0,t)); if(!still&&t>seg[4]+1.4){ const s=canvas(540,960); s.getContext("2d").drawImage(cv,0,0,540,960); still=s.toDataURL("image/jpeg",.88); pic=still; } tell("Putting your trailer together…",.22+.78*Math.min(1,t/total)); if(t>=total) ok(); }; });
    } finally { document.removeEventListener("visibilitychange",hide); try{ clock&&clock.terminate(); }catch(e){} if(wurl) URL.revokeObjectURL(wurl); if(rec.state!=="inactive"){ rec.stop(); } }
    await done; stream.getTracks().forEach(t=>t.stop()); const kind=type.split(";")[0], file=new Blob(bits,{ type:kind }); if(file.size<100000) throw err("The recording came out empty.");
    const head=new Uint8Array(await file.slice(0,65536).arrayBuffer()); let easy=false; for(let i=0;i<head.length-3&&!easy;i++) easy=head[i]===97&&head[i+1]===118&&head[i+2]===99&&head[i+3]===49; // "avc1": the kind every app takes
    return { easy, blob:file, still:pic, ext:kind==="video/mp4"?"mp4":"webm", total };
  } finally { try{ v.pause(); v.remove(); URL.revokeObjectURL(src); }catch(e){} try{ ac&&ac.close(); }catch(e){} }
}
window.TRAILER={ rollStory, okStory, shots, words, make, cuts, near, short, typeOf, BRAND };
})();
