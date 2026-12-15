// TEST SITE ONLY. Its host can't send a video in pieces, and iPhones refuse to play a video that comes that way.
// So here each of the site's own videos is downloaded whole first, then played. The live site doesn't need or load this.
(function(){
  const P=HTMLMediaElement.prototype, d=Object.getOwnPropertyDescriptor(P,"src"), got={}, mine=u=>{ try{ const x=new URL(u,document.baseURI); return x.origin===location.origin && /\.mp4$/i.test(x.pathname) ? x.href : ""; }catch(e){ return ""; } };
  const whole=u=>got[u]=got[u]||fetch(u).then(r=>{ if(!r.ok) throw 0; return r.blob(); }).then(b=>URL.createObjectURL(b.type==="video/mp4"?b:new Blob([b],{type:"video/mp4"}))).catch(e=>{ delete got[u]; throw e; });
  const put=(v,u)=>{ v.__tv=u; whole(u).then(b=>{ if(v.__tv!==u) return; const go=v.__want||v.autoplay; d.set.call(v,b); if(go){ const p=play.call(v); if(p&&p.catch) p.catch(()=>{}); } },()=>{}); };
  const play=P.play, pause=P.pause;
  P.play=function(){ this.__want=true; return play.call(this); }; P.pause=function(){ this.__want=false; return pause.call(this); };
  Object.defineProperty(P,"src",{ configurable:true, enumerable:true, get:d.get, set(u){ const m=mine(u); if(m) put(this,m); else { this.__tv=""; d.set.call(this,u); } } });
  const fix=v=>{ const m=v.getAttribute&&v.getAttribute("src")&&mine(v.getAttribute("src")); if(m && v.__tv!==m) put(v,m); };
  document.addEventListener("error",e=>{ if(e.target instanceof HTMLMediaElement) fix(e.target); },true);
  new MutationObserver(L=>L.forEach(r=>r.addedNodes.forEach(n=>{ if(n.nodeType!==1) return; if(n.matches("video")) fix(n); n.querySelectorAll&&n.querySelectorAll("video[src]").forEach(fix); }))).observe(document.documentElement,{childList:true,subtree:true});
})();
