/* Free, local starter concepts. No network, generation, or billing operations. */
(function(root,factory){const api=factory(); if(typeof module==="object"&&module.exports)module.exports=api; else root.CREATE_CONTENT=api;})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  const lanes={
    business:[
      ["A day behind the brand","A warm, realistic behind-the-scenes moment in a neat workspace; the character is preparing for the day.","Business lifestyle picture"],
      ["The little details","A relaxed morning at a tidy work table, showing care and preparation without advertising claims.","Brand storytelling picture"],
      ["A welcoming moment","A polished, inviting workspace; the character looks camera-ready and approachable.","Business introduction picture"]],
    brands:[
      ["Editorial lifestyle","A clean editorial lifestyle scene in a bright modern setting, with room for a brand's visual identity.","UGC concept picture"],
      ["Behind the camera","A creator setting up a small content shoot in a sunlit studio.","Creator portfolio picture"],
      ["Everyday discovery","A natural lifestyle moment in a cozy, carefully styled room.","Lifestyle concept picture"]],
    page:[
      ["A day in your life","A candid morning in a beautiful café, with warm window light and a confident, relaxed character.","Lifestyle picture"],
      ["An evening out","A quiet city evening, warm lights in the background, and a polished personal style.","Lifestyle picture"],
      ["A little escape","A peaceful weekend stroll in a leafy neighborhood, natural golden-hour light.","Lifestyle picture"]],
    unsure:[
      ["A little everyday magic","A simple, relatable morning moment in a welcoming café with soft window light.","Lifestyle picture"],
      ["A new chapter","A confidently styled character in a bright creative workspace, ready for a fresh start.","Personal brand picture"],
      ["A moment of calm","A relaxed afternoon in a reading nook with soft natural light.","Lifestyle picture"]]
  };
  const fresh=[
    ["A cinematic detail","A close, intimate editorial composition, textured surroundings, thoughtful lighting and natural posture.","Editorial picture"],
    ["From another angle","An eye-level candid composition with layered foreground and background, like a frame from a short film.","Storytelling picture"],
    ["A quieter perspective","A minimalist visual with a single strong focal point, calm atmosphere and intentional framing.","Editorial picture"]];
  const unexpected=[
    ["A little movie moment","A dramatic but believable cinematic setup, rich atmosphere and a clear story hinted at in one frame.","Cinematic picture"],
    ["The unexpected setting","A visually striking location with thoughtful color contrast, an original atmosphere and a natural pose.","Creative picture"],
    ["A dreamlike escape","A tasteful imaginative setting with soft atmospheric light, grounded in believable details.","Creative picture"]];
  const tags=["Your lane","A fresh perspective","Something unexpected"];
  const seedDirections=[
    ["Warm, natural and relatable.","Use an intimate editorial composition with thoughtful light.","Give the idea a cinematic atmosphere and a memorable composition."],
    ["Make the moment polished and welcoming, with a confident visual style.","Use layered foreground and background, like a candid film frame.","Use a visually striking color contrast and an original atmosphere."],
    ["Use a relaxed, understated look with soft light.","Create a minimalist composition around a single clear focal point.","Use soft atmospheric light for a tasteful imaginative look."]
  ];
  function clean(v,n){return String(v||"").trim().slice(0,n);}
  function ideas({goal="",seed="",turn=0}={}){
    const index=Number.isFinite(turn)?Math.max(0,Math.floor(turn))%3:0, subject=clean(seed,350);
    const lane=Object.prototype.hasOwnProperty.call(lanes,goal)?lanes[goal]:lanes.unsure;
    return [lane[index],fresh[index],unexpected[index]].map(([title,recipe,format],i)=>{
      // The member's idea leads. Do not silently replace their requested place, people, outfit, or action.
      const vision=subject?subject+"\nCreative direction: keep all requested details; adapt only unspecified styling and composition. "+seedDirections[index][i]:recipe;
      return {tag:tags[i],title,description:subject?seedDirections[index][i]:recipe,format,vision:clean(vision,600)};
    });
  }
  function plan({title="",vision=""}={}){
    const text=clean(vision,600); if(!text)return null;
    return {title:clean(title,80)||"My creative idea",vision:text};
  }
  function remote(value,seed="",previousTitles=[]){
    if(!Array.isArray(value)||value.length!==3)return null;
    const subject=clean(seed,350), result=[], prior=new Set((Array.isArray(previousTitles)?previousTitles:[]).map(v=>clean(v,80).toLowerCase()));
    for(let i=0;i<3;i++){
      const x=value[i];if(!x||typeof x!=="object")return null;
      for(const [k,n] of Object.entries({title:80,description:240,format:60,direction:190})){
        if(typeof x[k]!=="string"||!x[k].trim()||x[k].trim().length>n)return null;
      }
      if(prior.has(x.title.trim().toLowerCase()))return null;
      const direction=x.direction.trim();
      result.push({tag:tags[i],title:x.title.trim(),description:x.description.trim(),format:x.format.trim(),vision:subject?subject+"\nCreative direction (keep all requested details): "+direction:direction});
    }
    if(new Set(result.map(x=>x.title.toLowerCase())).size!==3||new Set(result.map(x=>x.vision.toLowerCase())).size!==3)return null;
    return result;
  }
  // A conservative single-shot suggestion. No extra props, actions or identity changes.
  function motion(vision=""){
    const v=clean(vision,600);
    const direction="Keep the exact person, outfit, objects and setting in the starting picture. Add subtle natural movement appropriate to the scene, with smooth steady camera movement. Do not add new props, people or actions that contradict the picture.";
    return v?direction+" Original idea: "+v.slice(0,340):direction;
  }
  function captionGoal(focus){
    return focus==="business"||focus==="brands"?"Promote or sell":focus==="page"?"Start a conversation":"Entertain";
  }
  const isPicture=format=>/picture|photo|image/i.test(String(format||""));
  function captionKey(uid,meta={},format="Picture"){
    if(!uid)return "";
    const picture=isPicture(format);
    const id=picture?meta.shootId:meta.videoPath||meta.shootId;
    if(!id)return "";
    return ["dc_cap_v2",uid,picture?"picture":"video",id].map(encodeURIComponent).join(":");
  }
  // Store only free planning data. Never persist signed media, job IDs, or a paid action.
  function freeDraft(value){
    if(!value||typeof value!=="object")return null;
    const seed=clean(value.seed,600), stage=value.stage==="loading"?(value.ideas?.length===3?"ideas":seed?"develop":"choose"):value.stage;
    if(!["idea","develop","ideas","review"].includes(stage))return null;
    const prior=Array.isArray(value.ideas)&&value.ideas.length===3?value.ideas.map((x,i)=>({tag:tags[i],title:clean(x?.title,80),description:clean(x?.description,240),format:clean(x?.format,60),vision:clean(x?.vision,600)})):[];
    if(prior.some(x=>!x.title||!x.vision))prior.length=0;
    const choice=plan(value.choice||{});
    if(stage==="review"&&!choice)return null;
    if(stage==="ideas"&&!prior.length)return null;
    return {stage,seed,turn:Number.isInteger(value.turn)?Math.min(1000,Math.max(0,value.turn)):0,goal:typeof value.goal==="string"?clean(value.goal,40):null,choice,ideas:prior,source:value.source==="ai"?"ai":"library"};
  }
  return Object.freeze({ideas,plan,remote,motion,captionGoal,captionKey,isPicture,freeDraft});
});
