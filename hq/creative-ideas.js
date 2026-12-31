// Design-approved test-only Creative Content entry. Uses the existing scene and
// Tap & Go data; no provider calls, billing, or private media storage here.
(function(root,factory){
  const api=factory(); if(typeof module==="object"&&module.exports)module.exports=api;else root.DC_CREATIVE=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
const PHOTO_REALISM = "REALISM STANDARD: When the requested style is photographic, make it look like a real premium editorial photograph, not a CGI render. People can be beautiful, stylish and glamorous: use flattering light and polished styling with believable skin texture, fine hair, natural expression and anatomy; preserve the approved identity, age, skin tone, proportions and exact outfit. No waxy smoothing or exaggerated pores, wrinkles or blemishes. Use believable materials, scale, perspective, contact shadows and depth. Named real places should have credible local geography, terrain, vegetation and architecture, never a generic artificial backdrop. Food should have natural color, texture, moisture, irregularity and plausible preparation; no plastic shine. Exact source references, repair directions and intentional non-photographic art styles take priority.";
const VIDEO_REALISM = "REALISM STANDARD: When the requested style is photographic, make it look like real premium video. Keep attractive, polished people with natural skin, hair, expression, body proportions and consistent identity; no waxy smoothing or exaggerated flaws. Keep authentic geography, real materials, coherent light, shadows, depth and realistic food textures. Motion follows real physics: natural weight shifts and hand contact, gravity, fabric, hair, water and steam; stable anatomy, objects and scenery across frames. Avoid rubbery limbs, flicker, robotic motion, face drift, plastic food and CGI scenery. Respect the chosen movement, exact words, source frames, product details and intentional non-photographic art styles.";
const PHOTO_COMPACT = "REALISM STANDARD: For photos, flattering editorial beauty with natural skin and anatomy, authentic locations, real materials, natural food texture and shadows; no waxy or CGI look. Exact identity, references, repairs and chosen style come first.";
const VIDEO_COMPACT = "REALISM STANDARD: For video, attractive natural faces, authentic settings and food, real gravity, contact, fabric and water motion, consistent identity and light; no CGI, plastic textures or morphing. Exact frames, words, movements and chosen style come first.";
function realismPrompt(prompt, video=false, max=Infinity){
  if(typeof prompt!=="string"||!prompt.trim()||prompt.includes("REALISM STANDARD:"))return prompt;
  // Try the full direction first, then the shorter version if needed. Never
  // shorten identity, exact references, repair instructions or safety text.
  for(const standard of video?[VIDEO_REALISM,VIDEO_COMPACT]:[PHOTO_REALISM,PHOTO_COMPACT]){
    const add="\n\n"+standard;
    if(prompt.length+add.length<=max)return prompt+add;
  }
  return prompt;
}
  const slots={bedroom:"Bedroom",closet:"Closet",kitchen:"Kitchen",bathroom:"Bathroom",living_room:"Living room",podcast_room:"Podcast room",gym:"Home gym",car:"Car",backyard:"Backyard",pool:"Pool",exterior:"House exterior"};
  const categories={life:"Everyday life",lux:"Luxury & soft life",style:"Fashion & beauty",beauty:"Fashion & beauty",travel:"Travel & adventure",food:"Everyday life",biz:"Business & creator life",talk:"Business & creator life",ghana:"Culture & heritage",nigeria:"Culture & heritage",hol:"Special occasions",ugc:"Brand & product ideas",shop:"Brand & product ideas"};
  const photos={life:"soft-latte",lux:"lux-champagne",style:"lux-glam",beauty:"glow-pink",travel:"soft-rooftop",biz:"soft-laptop",talk:"soft-laptop",ghana:"lux-kente",nigeria:"soft-accra",food:"soft-smoothie"};
  // Original starting frames, not copies of third-party class prompts.
  const starterOutfits={"pool-morning":"Swimwear","desk-break":"Relaxed smart-casual clothes","fashion-arrival":"A tailored jacket and trousers","coffee-pause":"A soft lounge set","city-view":"Smart-casual evening clothes","heritage-detail":"Elegant clothes in a neutral color","celebration-prep":"Smart evening clothes","beauty-detail":"A soft robe or lounge set"};
  const wear={sleep:"Comfortable sleepwear",lounge:"A comfortable lounge set",casual:"Relaxed casual clothes",smart:"Smart tailored clothes",evening:"Elegant evening clothes",beach:"Swimwear or resort wear",print:"Traditional print clothing",festive:"Festive party clothes"};
  const starter=[
    ["pool-morning","A morning swim","Luxury & soft life","At the edge of a swimming pool at sunrise, one arm resting on the pale stone rim, face clearly visible, water reflections and relaxed expression.","Glide gently in the water beside the edge, pausing to smile at the camera.","pool","lux-pool"],
    ["desk-break","A little break","Business & creator life","At a work table beside a closed notebook and an iced drink, mid-torso framing, soft daylight and a relaxed smile.","Set the pen down, relax the shoulders and smile toward the camera.","living_room","soft-laptop"],
    ["fashion-arrival","The entrance","Fashion & beauty","Standing beside an open car door, one hand resting on the door, outfit clearly visible, composed editorial framing.","Make a small adjustment to the jacket and turn toward the camera.","car","lux-suit"],
    ["coffee-pause","A quiet coffee","Everyday life","At a window seat with a cup in hand, thoughtful expression, early morning daylight, natural candid photo.","Raise the cup, take a gentle sip and look toward the window.","bedroom","soft-latte"],
    ["city-view","Above the city","Travel & adventure","On a terrace with a sweeping skyline, leaning lightly against the railing, warm twilight, cinematic portrait.","Look from the city view to the camera with a gentle smile and a light breeze.","","soft-rooftop"],
    ["heritage-detail","A woven story","Culture & heritage","At a bright artisan courtyard holding a folded patterned textile, looking at its texture, documentary editorial framing.","Unfold a small edge of the textile and show its detail to the camera.","","lux-kente"],
    ["celebration-prep","Before the toast","Special occasions","Beside a beautifully set table, adjusting one folded napkin, evening light and elegant candid composition.","Straighten the napkin, step back slightly and smile toward the table.","backyard","drama-toast"],
    ["beauty-detail","A moment for me","Fashion & beauty","Seated at a vanity, one small skincare jar in hand, no mirror in frame, face clearly visible in soft daylight.","Close the jar, place it on the counter and smile softly.","bathroom","glow-pink"]
  ].map(([id,title,category,vision,motion,slot,photo])=>({id,title,category,vision,motion,slot,photo,outfit:starterOutfits[id]||""}));
  const clean=(x,n)=>String(x??"").trim().slice(0,n);
  const natural="Keep the same person, outfit and place. Add gentle, natural movement with a steady camera.";
  // A template's four-shot story stays in Tap & Go. This is its first-picture
  // inspiration, not a copy of the entire video or a second template.
  function activityCard(a){
    if(a?.product||["ugc","shop"].includes(a?.c)||!a?.id||!a.t||!Array.isArray(a.settings)||!a.settings[0]||!a.shots?.[0])return null;
    const place=clean(a.settings[0],300), motion=clean(a.shots[0],300);
    return {id:"activity:"+a.id,title:a.t,category:categories[a.c]||"Everyday life",vision:"An establishing portrait in "+place+". Show the moment immediately before this action: "+motion+" Natural pose and expression, clear face, realistic photograph.",motion,slot:a.worldActivity?.slot||"",photo:photos[a.c]||"",outfit:wear[a.wear?.[0]]||""};
  }
  function catalog(activities=[],written=[]){
    const result=[],seen=new Set();
    const add=x=>{if(!x||!x.title||!x.vision)return;const key=x.title.toLowerCase().trim();if(seen.has(key))return;seen.add(key);result.push(x);};
    starter.forEach(add);activities.map(activityCard).forEach(add);
    const writtenCats={"Lifestyle":"Everyday life","Fashion & outfits":"Fashion & beauty","Beauty & self-care":"Fashion & beauty","Fitness & wellness":"Everyday life","Travel":"Travel & adventure","Home & family life":"Everyday life","Kitchen & cooking":"Everyday life","Business & work":"Business & creator life","Creator setups":"Business & creator life","Seasonal & holidays":"Special occasions","Faith & inspiration":"Everyday life"};
    written.forEach((row,i)=>{if(!Array.isArray(row)||!writtenCats[row[0]])return;add({id:"scene:"+i,title:clean(row[1],80),category:writtenCats[row[0]],vision:clean(row[2],3000),motion:natural,slot:"",photo:""});});
    return result;
  }
  const alphabetical=(a,b)=>a.localeCompare(b,"en",{sensitivity:"base"});
  // Keep the existing catalog as the single source of place IDs/descriptions.
  // Only destinations with several scenes require an extra choice.
  function destination(group,label){
    if(group==="africa"){
      if(/Accra|East Legon|Kwame Nkrumah/i.test(label))return "Accra";
      if(/Lagos|Lekki/i.test(label))return "Lagos";
      const names={"Cape Coast Castle":"Cape Coast","Nairobi skyline":"Nairobi","Johannesburg Sandton":"Johannesburg","Cape Town Bo-Kaap":"Cape Town","Marrakech riad":"Marrakech","Kigali streets":"Kigali","Zanzibar Stone Town":"Zanzibar","African wedding":"Celebrations","Afro-beats festival":"Celebrations"};
      return names[label]||label;
    }
    if(group==="cities"){
      const city=["Paris","Milan","London","New York","Tokyo","Seoul","Dubai","Monaco","Beverly Hills","Miami","Barcelona","Amsterdam","Lisbon","Rome","Istanbul","Toronto","Sydney","Singapore"].find(x=>label.startsWith(x+" "));
      return city||label;
    }
    return "";
  }
  function locationGroups(groups=[]){
    return groups.map(g=>{
      const places=g.places.map((p,i)=>({id:g.id+":"+i,label:p[0],description:p[0]+": "+p[1],destination:destination(g.id,p[0])})).sort((a,b)=>alphabetical(a.label,b.label));
      const destinations=[...new Set(places.map(p=>p.destination).filter(Boolean))].sort(alphabetical);
      return {id:g.id,label:g.name,places,destinations};
    }).sort((a,b)=>alphabetical(a.label,b.label));
  }
  function plan(title,vision,motion){const v=clean(vision,3000);return v?{title:clean(title,80)||"My creative idea",vision:v,motion:clean(motion,600)||natural}:null;}
  function filter(cards,category,query){const q=clean(query,100).toLowerCase();return cards.filter(c=>(!category||c.category===category)&&(!q||[c.title,c.vision,c.category].join(" ").toLowerCase().includes(q)));}
  function approved(world){return (world?.slots||[]).filter(x=>x.active===true&&slots[x.slot]&&x.approved?.id&&x.approved?.path).map(x=>({slot:x.slot,label:slots[x.slot],version:x.approved.id,path:x.approved.path}));}
  const IMAGE_REQUEST="Create and render the requested image now with your image generation tool, not just a written description or prompt. Follow the references, shot type and image count below. If a required reference is missing, ask me to attach it first.";
  const IMAGE_FRAMING="FRAMING SAFETY: For a shot intended to show the whole head, leave about 8–12% of the image height as clear space above the highest point of the hair or headwear. Never crowd or clip it. Preserve the chosen full-body, medium, wide or detail shot; do not turn a lifestyle or shopping scene into a face close-up. Intentional macro/detail shots, product-only shots and explicitly requested crops keep their chosen framing.";
  // Picture-only handoffs. Keep multi-image instructions, intentional detail crops and reference order intact.
  function pictureRequest(prompt){
    if(typeof prompt!=="string"||!prompt.trim())return prompt;
    const body=prompt.startsWith(IMAGE_REQUEST)?prompt:IMAGE_REQUEST+"\n\n"+prompt;
    return body.includes("FRAMING SAFETY:")?body:body+"\n\n"+IMAGE_FRAMING;
  }
  function imagePrompt({vision,character,place,savedPlace,outfit,suggestedOutfit=false}){
    if(!clean(vision,3000))return "";
    const s=[character?"Use the attached character sheet as the exact identity reference for "+clean(character,100)+". Keep face, hair, skin tone, age and body unchanged. Show one of this person.":"Create the person described by the member."];
    if(place)s.push((savedPlace?"Use the selected location reference as the exact environment. Preserve the architecture, furniture, materials and layout. Location overrides any other place in the scene: ":"Use this location instead of any other place in the scene: ")+clean(place,500)+".");
    if(outfit)s.push((suggestedOutfit?"Suggested outfit, unless the member describes another outfit in the scene: ":"Use this outfit instead of any conflicting clothing in the scene: ")+clean(outfit,1200)+". Use an attached outfit reference only for clothes, never identity or background.");
    else s.push("Follow any outfit described in the scene; if no clothing is specified, choose a suitable outfit for the activity.");
    s.push("Scene: "+clean(vision,3000),"Photorealistic natural skin texture, believable anatomy, vertical 9:16. No added captions, logos or watermarks.");
    return pictureRequest(realismPrompt(s.join("\n\n")));
  }
  function animationPrompt(motion,words=""){return realismPrompt("Animate the finished picture. Preserve the exact person, face, outfit and setting. "+(clean(motion,600)||natural)+(clean(words,1200)?" Exact spoken words: "+JSON.stringify(clean(words,1200))+". Use a steady shot.":" No speech."),true);}
  return Object.freeze({catalog,filter,plan,locationGroups,approved,slots,imagePrompt,pictureRequest,animationPrompt,realismPrompt,natural});
});
