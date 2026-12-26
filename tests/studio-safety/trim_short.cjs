"use strict";
// Short lines (Dec 26 2026): the quiet around them is cut, and words never are. Loudness lists shaped like the real clips; no sound files, no cost.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const s=fs.readFileSync(path.join(__dirname,"../../hq/index.html"),"utf8"),i=s.indexOf("function vdTalk(loud"),end="return {from,to};\n}",vdTalk=new Function(s.slice(i,s.indexOf(end,i)+end.length)+"\nreturn vdTalk;")();
const mk=(...p)=>{const l=new Float32Array(400).fill(.005);for(const [a,b,v] of p)for(let k=Math.round(a*50);k<Math.round(b*50);k++)l[k]=v*(.75+.25*Math.sin(k));return l;}, near=(r,a,b,t)=>assert(Math.abs(r.from-a)<.25&&Math.abs(r.to-b)<.25,t+": "+JSON.stringify(r)), whole=(r,t)=>assert(r.from===0&&r.to===8,t+": "+JSON.stringify(r));
near(vdTalk(mk([2.74,3.95,.25],[6.95,8,.05]),8,5),2.6,4.3,"5 words, then room noise at the end");
near(vdTalk(mk([.8,.82,.05],[.86,.9,.05],[1.02,1.04,.05],[1.06,1.08,.05],[1.56,3,.28]),8,7),1.42,3.35,"four clicks in a row are not a word, and she talks fast");
near(vdTalk(mk([.5,5.4,.25]),8,15),.36,5.75,"a longer line, as before");
near(vdTalk(mk([2,3,.25],[5,6,.14]),8,12),1.86,6.35,"a softer part that could be her words is kept");
whole(vdTalk(mk([2,2.9,.25]),8,20),"far too short for her words: keep it all");
whole(vdTalk(mk(),8,5),"no voice found: keep it all");
console.log("trim_short: 6 lines passed");
