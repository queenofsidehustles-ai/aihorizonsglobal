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
 const images=[...(refs.face?[refs.face]:[]),refs.sheet,refs.room], roomN=images.length;
 const identity=refs.face?"Image 1 is the character face reference, image 2 is the character sheet.":"Image 1 is the character sheet.";
 const where=slot==="car"?"The vehicle is parked, engine off, subject seated safely, no driving.":slot==="pool"?"Subject is on dry poolside seating, not in the water.":"Use a plausible existing seat or standing position in this exact location.";
 const wear=String(outfit||"").replace(/[\x00-\x1f]/g," ").trim().slice(0,160)||"polished everyday clothing appropriate to the location";
 // Script is not a picture prompt; no visible text or second person.
 const prompt=["Create ONE photorealistic vertical 9:16 MEDIUM CLOSE-UP talking-head portrait, ready for lip-sync. COMPOSITION IS THE TOP PRIORITY: camera is close to her at eye level, frame from chest to a little above the top of her head, with her face large and sharply visible (head about 30–40% of the frame height). Her upper body fills most of the frame width. No tiny distant person, no full-body shot, no wide establishing shot, no visible floor.","REFERENCE ROLES: "+identity+" Use identity only: exactly the same face, age, hair, skin tone and body proportions. Ignore backgrounds and poses of identity references.","Image "+roomN+" is the approved empty location. Place the character in "+LOCATIONS[slot]+". Treat this image as a location and decor reference ONLY, not the camera composition. Move the camera much closer to her; crop the room naturally behind her so a recognizable portion of the same window treatment, fixtures, furnishings and palette remains in the background. Do not reproduce the empty reference camera angle, full desk, or entire room. Do not redesign or substitute a different room.",where,"Activity: "+SPEAKING[activity][0]+". A calm moment just before speaking; natural gaze toward camera, mouth visible, unobstructed, head and upper torso centered, eye-level, natural lighting matching the actual location, no mirror reflection or additional people.","Outfit styling only: "+wear+". No captions, labels, logos, collage, watermarks, music or added text. If suggested props are absent, adapt to the existing location."].join("\n");
 return {model:"google/nano-banana-edit",input:{prompt,image_urls:images,output_format:"png",aspect_ratio:"9:16",nsfw_checker:true}};
}
