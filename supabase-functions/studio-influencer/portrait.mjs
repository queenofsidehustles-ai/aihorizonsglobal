// Original tightly framed speaking activities. Fixed environment and identity are references, not invented rooms.
export const SPEAKING={
 "world-today-s-lesson":["Today's Lesson","podcast_room","Share one practical tip or lesson, with a clear next step."],
 "world-mic-check":["Mic Check","podcast_room","Open with a short introduction to your show or topic."],
 "world-content-before-coffee":["Content Before Coffee","kitchen","Share one small thing that makes creating content easier."],
 "world-between-takes":["Between Takes","living_room","Share one behind-the-scenes tip about creating content."],
 "world-the-question-box":["The Question Box","podcast_room","Answer one audience question with a specific example."],
 "world-hello-new-year":["Hello New Year","podcast_room","Share one goal and a practical step toward it."],
 "world-filming-day":["Filming Day","living_room","Explain one preparation habit before recording."],
 "world-fridge-confessions":["Fridge Confessions","kitchen","Share a lighthearted personal reflection or useful reminder."],
 "world-poolside-office":["Poolside Office","pool","Give one tip for organizing your creative work."],
 "world-sunday-sanctuary":["Sunday Sanctuary","backyard","Share a calm reflection or an encouraging idea."],
 "world-slow-start":["Slow Start","bedroom","Give a helpful morning routine tip."],
 "world-the-evening-wind-down":["The Evening Wind Down","bathroom","Share one gentle routine tip or reflection."],
 "world-effortlessly-expensive":["Effortlessly Expensive","closet","Explain one styling principle, without claiming a purchase or endorsement."]
};
export const LOCATIONS={bedroom:"the saved bedroom",closet:"the saved closet",kitchen:"the saved kitchen",bathroom:"the saved bathroom",living_room:"the saved living room",podcast_room:"the saved podcast room",car:"the saved stationary parked car",backyard:"the saved backyard",pool:"the saved dry poolside seating area",exterior:"the saved house exterior"};
export function portraitTask(activity,slot,outfit,refs){
 if(!Object.hasOwn(SPEAKING,activity)||!Object.hasOwn(LOCATIONS,slot)||!refs.sheet||!refs.room)throw Error("Choose an approved character and location");
 // For a kitchen, prefer the native-pixel close detail derived from its approved room.
 // Never pass the full-room establishing shot alongside it: that competes with the portrait framing.
 const detail=slot==="kitchen"&&refs.roomDetail;
 const images=[...(refs.face?[refs.face]:[]),refs.sheet,detail||refs.room], roomN=images.length;
 const identity=refs.face?"Image 1 is the character face reference, image 2 is the character sheet.":"Image 1 is the character sheet.";
 const where=slot==="car"?"The vehicle is parked, engine off, subject seated safely, no driving.":slot==="pool"?"Subject is on dry poolside seating, not in the water.":slot==="kitchen"?"Position the subject immediately beside the saved kitchen counter, on the camera-facing side or at its near edge. The camera is at close conversational distance, not across the island. Show only the near edge of the countertop at the bottom or side, with one recognizable cabinet, appliance or fixture in the background. Never show the whole island, floor, ceiling, or a room tour. A mug is optional; do not pull back to fit a prop.":"Use a plausible existing seat or standing position in this exact location.";
 const wear=String(outfit||"").replace(/[\x00-\x1f]/g," ").trim().slice(0,160)||"polished everyday clothing appropriate to the location";
 // Script is not a picture prompt; no visible text or second person.
 const prompt=[slot==="kitchen"?"Create a NEW photorealistic vertical 9:16 editorial talking portrait, rendered at the final framing, not an enlarged crop of a wide photo. SUBJECT FIRST: eye-level, close conversational medium shot, crop at mid-torso or waist, with the entire head close to the upper edge and eyes near the upper third. Head from crown to chin occupies approximately 30–35% of the frame height; head and upper body fill most of the image. The face, eyes and mouth must be crisp and in focus, with realistic skin texture and natural hair detail, no graininess, compression artifacts, or blurred facial detail. Never use a distant full-body view, wide-angle room shot, tiny person, excess headroom, or visible floor. Do not crop the top of the head.":"Create ONE photorealistic vertical 9:16 MEDIUM talking portrait, ready for lip-sync. COMPOSITION IS THE TOP PRIORITY: camera at eye level, waist or mid-torso to a little above the top of her head; face sharply visible and appropriately sized for speech (head approximately 25–35% of frame height, face no more than 45% of frame width). Leave room on both sides to show recognizable location features. Neither an extreme close-up headshot nor a distant full-body or wide establishing shot. Do not crop the head or include floor.","REFERENCE ROLES: "+identity+" Use identity only: exactly the same face, age, hair, skin tone and body proportions. Ignore backgrounds and poses of identity references.",slot==="kitchen"?("Image "+roomN+(detail?" is a close detail cropped from the approved empty location.":" is the approved empty location.")+" Place the character in "+LOCATIONS[slot]+". Use the reference for the actual materials, colors, fixtures and decor, not its camera or pose. The person is the foreground subject; the room is supporting background. Retain one or two recognizable reference details at conversational distance, but never pull the camera back to fit more of the room. Do not reproduce the empty reference camera angle, entire room, or full desk. Do not redesign or substitute a different room."):"Image "+roomN+" is the approved empty location. Place the character in "+LOCATIONS[slot]+". Treat this image as a location and decor reference ONLY, not the camera composition. Use a natural medium camera distance; visibly retain at least two distinct location reference features (window treatment, fixtures, furnishings) in a coherent background along with the matching palette. Do not reproduce the empty reference camera angle, full desk, or entire room. Do not redesign or substitute a different room.",where,"Activity: "+SPEAKING[activity][0]+". A calm moment just before speaking; natural gaze toward camera, mouth visible, unobstructed, head and upper torso centered, eye-level, natural lighting matching the actual location, no mirror reflection or additional people.","Outfit styling only: "+wear+". No captions, labels, logos, collage, watermarks, music or added text. If suggested props are absent, adapt to the existing location."].join("\n");
 return {model:"google/nano-banana-edit",input:{prompt,image_urls:images,output_format:"png",aspect_ratio:"9:16",nsfw_checker:true}};
}

// Reframe an already-paid image, rather than asking the model to recreate the set.
export function reframeTask(activity,slot,direction,refs){
 if(!Object.hasOwn(SPEAKING,activity)||!Object.hasOwn(LOCATIONS,slot)||!["closer","wider"].includes(direction)||!refs.prior||!refs.sheet||!refs.room)throw Error("Choose an approved character and location");
 const images=[refs.prior,...(refs.face?[refs.face]:[]),refs.sheet,...(direction==="wider"?[refs.room]:[])];
 const identity=refs.face?"Image 2 is the face reference; image 3 is the character sheet.":"Image 2 is the character sheet.";
 const adjustment=direction==="closer"?"ZOOM IN on the character in image 1. Move the virtual camera forward to the same position directly in front of her. Crop away the distant foreground floor, excessive ceiling and unused sides. Bring her from a distant shot to a waist-up medium portrait with her face sharply visible.":"ZOOM OUT from the face in image 1 to a waist-up medium portrait. Do not create a distant full-room view. Image "+images.length+" shows the approved empty room; use it only to reveal matching decor around the person.";
 const prompt=[
  "Edit image 1, the existing talking picture. Do not generate a fresh scene. It must show exactly the same person, outfit, lighting, activity and "+LOCATIONS[slot]+".",
  adjustment,
  "Final 9:16 vertical talking portrait: her head and shoulders are large enough for lip-sync; face about one third of image width, head about one quarter of image height, mid-torso and head visible. Do not use an extreme face-only headshot or distant full-body view. Retain recognizable fixtures and decor beside her. No floor, not a high-ceiling establishing shot.",
  identity+" Use these ONLY for exact facial identity, hair, skin tone, age and body proportions. Never copy the reference pose, background, or framing.",
  "Keep the person's mouth unobstructed and face toward camera at eye level. Preserve the same location and pose; no new people, text, logo, or watermark."
 ].join("\n");
 return {model:"google/nano-banana-edit",input:{prompt,image_urls:images,output_format:"png",aspect_ratio:"9:16",nsfw_checker:true}};
}
