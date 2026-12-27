// Isolated Ann pilot: apply reviewed frontend diffs only, never change shared build settings.
const fs=require("node:fs"),{execFileSync}=require("node:child_process");
if(process.env.CF_PAGES_BRANCH!=="chatgpt/ann-pilot-preview-dec27") throw Error("Ann pilot build is preview-branch only");
const patches=["hq-index-integration.patch","tapgo-integration.patch","voice-integration.patch","influencer-integration.patch","critical-review-integration.patch"];
for(const p of patches){
 const args=["--include=hq/index.html","--include=hq/ready/ready.js","--include=hq/podcast.js","hq/world/"+p];
 execFileSync("git",["apply","--check",...args],{stdio:"inherit"});
 execFileSync("git",["apply",...args],{stdio:"inherit"});
}
function replaceOnce(p,from,to){
 const s=fs.readFileSync(p,"utf8");
 if(s.split(from).length!==2)throw Error("Unexpected integration anchor: "+p);
 fs.writeFileSync(p,s.replace(from,()=>to));
}
// Test project's legacy studio-make has newer atomic wallet safeguards. Keep it unchanged.
// Expose just the two speaking activity cards after the authenticated enrollment RPC.
replaceOnce("hq/world/tapgo.js","if(!existing.has(m.id))r.list.push(m);",'if(["world-today-s-lesson","world-content-before-coffee"].includes(m.id)&&!existing.has(m.id))r.list.push(m);');
replaceOnce("hq/world/tapgo.js",'const result=await client.functions.invoke("studio-make",{body:{action:"world_ready_status"}});enabled=!result.error&&result.data?.world_ready===true;', 'const result=await client.rpc("dc_world_enabled");enabled=!result.error&&result.data===true;');
replaceOnce("hq/ready/ready.js","  // Everything below belongs to this character and this video, even if she picks someone else while it works.",'  if(m.worldActivity){p.append(el("p","tiny","This talking pilot is not available. No video was started."));return;}\n  // Everything below belongs to this character and this video, even if she picks someone else while it works.');
replaceOnce("hq/index.html","world/influencer-ui.js?v=20261227world3","world/influencer-ui.js?v=20261227world4");
console.log("ANN_PILOT_FRONTEND_READY");
