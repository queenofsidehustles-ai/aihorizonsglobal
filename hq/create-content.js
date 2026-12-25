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
  const directorRecipes={
    lip:{title:"Lip combo",refs:["Bare-lip close-up","Lip liner and its exact shade","Lip color and its exact shade","Gloss and its exact shade","Finished lip reference"],shots:[
      [2,"Medium close-up, steady","Show the exact lip products beside the face.","Bare lips and products visible."],
      [3,"Lips only, steady","Trace the lip edge with the liner.","Liner complete; no fill yet."],
      [3,"Lips only, steady","Apply the lip color inside the liner.","Both lips evenly colored."],
      [3,"Macro close-up, steady","Apply one thin layer of gloss.","Gloss visible, liner and color retained."],
      [4,"Face close-up, gentle pullback","Turn slightly to reveal the finished look.","Match the finished lip reference."]]},
    skincare:{title:"Skincare routine",refs:["Exact product photos including label and cap","Product texture reference","Before and application references"],shots:[
      [2,"Close-up, steady","Show the product on the counter.","Product label visible."],
      [3,"Hand close-up, steady","Open the product as designed.","Cap or lid open."],
      [4,"Macro close-up, steady","Dispense the product as designed.","Texture and amount visible."],
      [4,"Face close-up, steady","Apply to the intended area as directed.","Product applied naturally."],
      [2,"Medium close-up, steady","Relax and look toward the camera.","Natural finish, no invented results."]]},
    church:{title:"Get ready for church",refs:["Exact outfit, shoes, jewelry and bag","Dressed full-length reference"],shots:[
      [3,"Medium shot, steady","Smooth the outfit already being worn.","Same outfit, neat fit."],
      [3,"Detail close-up, steady","Fasten one accessory from the reference.","Accessory in place."],
      [3,"Low close-up, steady","Put on the specified shoes.","Shoes worn, not held."],
      [2,"Medium detail, steady","Carry the specified bag in its intended position if present; otherwise show an outfit detail.","Bag or outfit detail matches."],
      [4,"Full-length, gentle pullback","Take a small step and reveal the finished look.","All pieces match the reference."]]},
    cooking:{title:"Cooking",refs:["Ingredients and utensils","Dish in each relevant preparation stage","Finished dish reference"],shots:[
      [2,"Overhead, steady","Show the ingredients for the chosen dish.","Ingredients organized."],
      [3,"Hands close-up, steady","Perform one preparation action appropriate to the dish.","Prepared ingredients visible."],
      [4,"Close-up, steady","Perform one actual cooking or assembly action.","Next stage visible."],
      [3,"Detail shot, steady","Plate the prepared dish.","Dish plated."],
      [3,"Medium detail, gentle pullback","Reveal the finished dish.","Match the finished reference."]]},
    skit:{title:"Product skit",refs:["Exact product, scale and intended use","Before and after action references"],shots:[
      [3,"Medium shot, steady","Show a relatable problem suited to the idea.","Problem clearly visible."],
      [2,"Product detail, steady","Introduce the exact product naturally.","Product recognizable."],
      [4,"Medium close-up, steady","Use or wear the product as intended.","One clear use action complete."],
      [3,"Detail shot, steady","Show the visible result of that action.","No invented benefit or testimonial."],
      [3,"Medium shot, gentle pullback","React naturally and resolve the opening moment.","Clear story payoff."]]},
    custom:{title:"My own idea",refs:["Photos of any product or object that must match","Starting and finished look references"],shots:[
      [3,"Medium shot, steady","Introduce the person and setting from the idea.","Subject and setting established."],
      [4,"Close-up, steady","Show one important natural action from the idea.","Action complete."],
      [3,"Detail shot, steady","Reveal a meaningful visual detail.","Detail visible."],
      [5,"Medium shot, gentle pullback","Resolve the idea in a memorable final frame.","Clear final moment."]]}
  };
  const directorTypes=Object.keys(directorRecipes).map(id=>Object.freeze({id,title:directorRecipes[id].title}));
  function directorPlan({type="custom",vision="",sound="silent"}={}){
    if(!Object.hasOwn(directorRecipes,type)||!clean(vision,600))return null;
    const r=directorRecipes[type], continuity="Keep the same face, hair, clothing, lighting, place and exact product size. Items intended to be worn stay worn. "+(type==="lip"?"Only the lip makeup changes, in order; keep all other makeup unchanged.":"Only change what the action requires. Finished steps stay finished; carry forward hand and object positions and physical progress even when the camera angle changes.");
    return {type,vision:clean(vision,600),sound:sound==="natural"?"natural":"silent",references:["Saved character sheet","Exact outfit reference","Same place or saved Set Card",...r.refs],continuity,shots:r.shots.map(([seconds,camera,action,ending])=>({seconds,camera,action,ending}))};
  }
  // Reads the kind of video from her own words, so she doesn't have to pick it. She can still change it.
  function directorGuess(vision=""){
    const t=clean(vision,600).toLowerCase(), has=re=>re.test(t);
    if(has(/\b(skit|sketch|funny|comedy|prank|argu\w+)\b/))return "skit";
    if(has(/\blip ?(combo|liner|stick|gloss|oil|tint|kit)s?\b|\b(ombr[eé]|glossy|lined) lips?\b/))return "lip";
    if(has(/\b(skincare|skin care|serum|cleanser|moisturi[sz]er|sunscreen|toner|face (cream|mask|wash))\b/))return "skincare";
    if(has(/\bchurch\b|\bsunday (best|service|outfit)\b/))return "church";
    if(has(/\b(cook\w*|recipe|baking|bakes?|fry(ing)?|jollof|meal prep|chopping|saut[eé]\w*)\b/))return "cooking";
    return "custom";
  }
  function directorRemote(shots,settings){
    const base=directorPlan(settings);if(!base||!Array.isArray(shots)||shots.length<3||shots.length>6||(base.type==="lip"&&shots.length!==5))return null;
    const result=[];
    for(const shot of shots){
      if(!shot||!Number.isInteger(shot.seconds)||shot.seconds<1||shot.seconds>8)return null;
      const item={seconds:shot.seconds};
      for(const [key,max] of Object.entries({camera:100,action:280,ending:180})){
        if(typeof shot[key]!=="string"||!shot[key].trim()||shot[key].trim().length>max)return null;
        item[key]=shot[key].trim();
      }
      result.push(item);
    }
    if(result.reduce((sum,x)=>sum+x.seconds,0)!==15)return null;
    return {...base,shots:result};
  }
  // Reference requests distinguish the real source photos from the new shot pictures.
  function directorSlots(type){
    const shared=[{id:"outfit",label:"Outfit",kind:"picture",required:false},{id:"place",label:"Place",kind:"place",required:false}];
    const special={
      lip:[{id:"liner",label:"Lip liner",kind:"product",required:true},{id:"color",label:"Lip color",kind:"product",required:true},{id:"gloss",label:"Gloss",kind:"product",required:true}],
      skincare:[{id:"product",label:"Skincare product",kind:"product",required:true}],
      church:[{id:"product",label:"Bag or accessories (if used)",kind:"product",required:false}],
      cooking:[{id:"ingredients",label:"Ingredients or finished dish",kind:"picture",required:false}],
      skit:[{id:"product",label:"Product",kind:"product",required:true}],
      custom:[{id:"product",label:"Product (if used)",kind:"product",required:false}]
    };
    return Object.hasOwn(special,type)?[...shared,...special[type]]:[];
  }
  // Save IDs, not images, provider URLs, prices, authorizations or job data.
  const validId=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
  function directorSelections(value,plan){
    const result={};
    if(!value||typeof value!=="object")return result;
    const roles=[...directorSlots(plan.type),...plan.shots.map((_,i)=>({id:"shot"+i,kind:"picture"}))];
    for(const role of roles){
      const x=value[role.id];
      if(x&&x.kind===role.kind&&validId(x.id))result[role.id]={kind:x.kind,id:x.id};
    }
    return result;
  }
  function directorMatch(vision,assets,kind){
    const norm=v=>String(v||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
    const idea=" "+norm(vision)+" ";
    const matching=assets.filter(a=>a.kind===kind&&norm(a.title).length>=4&&idea.includes(" "+norm(a.title)+" "));
    return matching.length===1?matching[0]:null;
  }
  function directorFramePlan(plan){
    if(!directorRemote(plan?.shots,plan||{}))return [];
    return plan.shots.map((shot,i)=>({
      role:"shot"+i, camera:shot.camera,
      start:i===0?(plan.type==="lip"?"Show bare lips before any liner, color or gloss.":"Show the opening situation before the first action."):"Carry forward the previous shot's end: "+plan.shots[i-1].ending,
      action:shot.action,
      brief:"Create a vertical 9:16 still, framed for "+shot.camera+". "+plan.continuity+" Keep the picture appropriate for the instant just before this shot's action. Respect the member's idea: "+plan.vision
    }));
  }
  // A single 15-second Seedance Mini pass plus one HD starting picture per shot
  // not explicitly reused. Prices are estimates; execution and a locked quote come later.
  function directorEstimate(plan,prepared,pricing){
    if(!directorRemote(plan?.shots,plan||{})||!pricing)return null;
    const n=plan.shots.filter((_,i)=>!prepared?.["shot"+i]).length;
    const film=pricing.per_second?.[15],pic=pricing.gpt;
    if(!Number.isSafeInteger(film)||film<=0||!Number.isSafeInteger(pic)||pic<=0)return null;
    const total=film+n*pic;
    const reserve=film*2+n*Math.max(pic*2,pic+4);
    if(!Number.isSafeInteger(total)||!Number.isSafeInteger(reserve))return null;
    // What the server can approve at most: a picture's real cost moves, so its ceiling is half again its usual price.
    const pictureMax=n*Math.ceil(pic*1.5);
    return {max:film+pictureMax,pictureMax,newPictures:n,reusedPictures:plan.shots.length-n,film,pictureTotal:n*pic,total,reserve};
  }
  // Lip combos follow one tested recipe: eight pictures she approves, then four short clips joined into one video.
  const comboSteps=["Finished look first, to pull people in","Liner drawn on, thick and rich around the edges","Lip color in the middle","Gloss on top","Close-up of the shiny lips","Your character shows off the finished look"];
  const isCombo=type=>type==="lip";
  // The same ceilings the server uses (studio-make/lipcombo.ts). 
  function comboEstimate(pricing){
    const pm=Number(pricing?.picture_markup),vm=Number(pricing?.video_markup),up=(kie,m)=>Math.ceil(kie*0.5*m-1e-9);
    if(!(pm>0)||!(vm>0))return null;
    const pictureMax=2*up(18.5,pm)+6*up(13,pm),film=2*up(41,vm)+2*up(32.8,vm);
    return {max:pictureMax+film,pictureMax,film,pictures:8,clips:4};
  }
  function directorDraft(value,vision){
    if(!value||value.vision!==vision)return null;
    const base=directorPlan(value);if(!base)return null;
    const plan=directorRemote(value.shots,value);
    // Preserve a valid edited plan, never a pending request or paid action.
    return {...base,shots:plan?.shots||base.shots,source:value.source==="ai"&&plan?"ai":"starter",selections:plan?directorSelections(value.selections,plan):{},prepCharacter:validId(value.prepCharacter)?value.prepCharacter:null};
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
    return {stage,seed,turn:Number.isInteger(value.turn)?Math.min(1000,Math.max(0,value.turn)):0,goal:typeof value.goal==="string"?clean(value.goal,40):null,choice,ideas:prior,source:value.source==="ai"?"ai":"library",director:choice?directorDraft(value.director,choice.vision):null};
  }
  return Object.freeze({ideas,plan,remote,motion,captionGoal,captionKey,isPicture,freeDraft,directorTypes:Object.freeze(directorTypes),directorPlan,directorGuess,directorRemote,directorDraft,directorSlots,directorSelections,directorMatch,directorEstimate,directorFramePlan,comboSteps:Object.freeze(comboSteps),isCombo,comboEstimate});
});
