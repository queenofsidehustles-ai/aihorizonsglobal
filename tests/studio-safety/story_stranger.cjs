"use strict";
// Can a stranger tell who is who? The rules behind the check. No AI, no cost.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{pathToFileURL}=require("node:url"),root=path.join(__dirname,"../..");
(async()=>{
  const t=await import(pathToFileURL(path.join(root,"supabase-functions/_shared/ties.ts")).href),h=await import(pathToFileURL(path.join(root,"supabase-functions/_shared/hooks.ts")).href);
  for(const [look,age] of [["Woman in her mid 20s, matching",25],["A man in his early 40s with",42],["A woman in her late 50s",58],["A woman in her 40s.",45],["She is 34 with",34],["A tall man",null]]) assert.equal(t.ageOf(look),age,look);
  const cast=[{name:"Ann",look:"Woman in her mid 20s"},{name:"Malik Grant",look:"A man in his early 40s"},{name:"June",look:"A woman in her late 50s"},{name:"EFUA",look:"A woman in her 40s."}];
  // The episode that confused its first viewer.
  assert.equal(t.ageIssues([{a:"Ann",b:"Malik",tie:"couple"}],cast).length,1); assert.equal(t.ageIssues([{a:"Ann",b:"Malik Grant",tie:"couple"}],cast,"She loves an older man").length,0);
  assert.equal(t.ageIssues([{a:"EFUA",b:"Malik Grant",tie:"couple"},{a:"June",b:"Ann",tie:"parent and child"},{a:"Malik Grant",b:"Ann",tie:"parent and child"}],cast).length,0);
  assert.equal(t.ageIssues([{a:"EFUA",b:"Malik Grant",tie:"parent and child"}],cast).length,1);
  const box=[{who:"Malik",line:"That'll save me a trip.",action:"Ann sets the taped box down on the step and freezes as Malik speaks."},{who:"Ann",line:"Five years, Malik. You don't live here.",action:"Ann steps back into the doorway, away from her husband."},{who:"Malik",line:"I wrote you every week. I never stopped.",action:"June sets two boxes down between the steps and Malik."}];
  const v=t.strangerView(box,cast); assert(/Person \d: a woman, looks about 25/.test(v.text)&&/a man, looks about 42/.test(v.text)); assert(!/husband/.test(v.text),"the answer is never given away"); assert(!/We see:[^\n]*(Ann|Malik|June)/.test(v.text)); assert(v.text.includes('"Five years, Malik. You don\'t live here."'),"spoken words stay as they are"); assert(!v.text.includes("EFUA"));
  const truth=[{a:"Ann",b:"Malik Grant",tie:"couple"},{a:"Ann",b:"June",tie:"parent and child"}],L=v.label, say=(tie,sure,k=true)=>({ties:[{a:L.Ann,b:L["Malik Grant"],tie,sure},{a:L.June,b:L.Ann,tie:"parent and child",sure:true}],problem:"x",knows_problem:k,lost:["who is the man"]});
  assert.equal(t.strangerIssues(truth,say("couple",true),L,cast).length,0); assert.equal(t.strangerIssues(truth,say("ex couple",true),L,cast).length,0);
  assert(/took them for parent and child/.test(t.strangerIssues(truth,say("parent and child",true),L,cast)[0])); assert(/could only guess/.test(t.strangerIssues(truth,say("couple",false),L,cast)[0])); assert(/what is wrong/.test(t.strangerIssues(truth,say("couple",true,false),L,cast)[0]));
  assert.equal(t.strangerIssues([{a:"Ann",b:"June",tie:"friends"}],{ties:[{a:L.Ann,b:L.June,tie:"siblings",sure:true}],knows_problem:true},L,cast).length,1);
  const story=(hook,tie)=>({episodes:[{n:1,hook}],quality_review:{ties:[{a:"Ann",b:"Malik Grant",tie}]}});
  assert.equal(h.storyClarity(story('Ann says, "Five years, Malik."',"couple"),cast).length,2); assert.equal(h.storyClarity(story('Ann says, "Daddy, you sold our house."',"parent and child"),cast).length,0); assert.equal(h.storyClarity({episodes:[{hook:"Mama!"}]},cast).length,1);
  assert(t.saysTie("Twenty years of marriage, and you sold our house?")&&!t.saysTie("Put that down. I can explain."));
  // Clear is not enough: a family doesn't introduce itself.
  assert.equal(t.stiffIssue(["I'm your wife, Malik, and you sold our house.","I\u2019m your husband. I lost my job.","I'm your daughter. Daddy called me."]).length,1); assert.equal(t.stiffIssue(["I'm your wife, Malik.","Mama, Daddy called me last night.","I'm your ride. Get in."]).length,0);
  assert.equal(h.storyClarity({episodes:[{hook:"\"I'm your wife, Malik.\""},{hook:"\"I'm your wife. Why?\""}],quality_review:{ties:[{a:"EFUA",b:"Malik Grant",tie:"couple"}]}},cast).length,1);
  assert(!/sold our house|never called|he's back/.test(t.TIE_RULES),"no sample lines for the writer to copy");
  const pv=t.planView("S",[{n:1,hook:"H1",cliffhanger:"C1"},{n:2,hook:"H2",cliffhanger:"C2"}],1,[{place:"Porch",who:"Ann",line:"Hi",action:"A"}]); assert(pv.indexOf("C1")<pv.indexOf("LATER")&&pv.indexOf("H2")>pv.indexOf("LATER")&&/Ann says: "Hi"/.test(pv)); assert(/LATER[^\n]*\nnone/.test(t.planView("S",[{n:1}],1,[])));
  // Told before it writes: who fits as whom.
  const fit=t.fitLine([{name:"EFUA",look:"A woman in her 40s.",man:false},{name:"Malik Grant",look:"A man in his early 40s",man:true},{name:"Ann",look:"Woman in her mid 20s",man:false}]);
  assert(/EFUA and Malik Grant fit as husband and wife/.test(fit)&&/Malik Grant fits as Ann's father, never as a husband/.test(fit)&&/EFUA fits as Ann's mother/.test(fit),fit); assert.equal(t.fitLine([{name:"A",look:"tall",man:true}]),"");
  assert.equal(t.missingStars({episodes:[{hook:"Ann comes home.",cliffhanger:"EFUA says no."}]},["EFUA","Malik Grant","Ann"]).length,1);
  assert.deepEqual(t.proofIssues({mistakes:[{what:"Drew is inside, then arrives.",certain:true},{what:"maybe",certain:false}]}),["Drew is inside, then arrives."]); assert.deepEqual(t.proofIssues(null),[]);
  for(const x of [h.HOOK_LEAN(3),h.HOOK_STORY,h.HOOK_FLOW]) assert(x.includes("WHO THEY ARE TO EACH OTHER"));
  // On the page: two people too far apart to look like a couple are pointed out while she picks, before anything is paid for.
  const html=fs.readFileSync(path.join(root,"hq/index.html"),"utf8"),f=html.match(/^const srAge=.*$/m)[0]+"\n"+html.match(/^function srGapNote\(.*$/m)[0],note=new Function("isMan",f+"\nreturn srGapNote;")(l=>/\bman\b/i.test(l)&&!/\bwoman\b/i.test(l));
  const C=cast.map(c=>({name:c.name,lock:c.look})); assert(/Ann/.test(note([C[0],C[1]]))&&/father and daughter/.test(note([C[0],C[1]]))); assert.equal(note([C[1],C[3]]),""); assert.equal(note([C[0],C[1],C[3]]),""); assert.equal(note([C[0]]),""); assert(/mother and son/.test(note([C[1],C[2]])));
  console.log("story_stranger: all checks passed");
})().catch(e=>{console.error(e);process.exitCode=1});
