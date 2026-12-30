import { realismPrompt } from "../_shared/realism.mjs";
import {actionOf} from "./actions.mjs";
import {TALK,talkOf} from "./templates.mjs";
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
 "world-effortlessly-expensive":["Effortlessly Expensive","closet","Explain one styling principle, without claiming a purchase or endorsement."],
 ...Object.fromEntries(Object.entries(TALK).map(([id,t])=>[id,[t.title,t.slot,t.topic]]))
};
export const LOCATIONS={bedroom:"the saved bedroom",closet:"the saved closet",kitchen:"the saved kitchen",bathroom:"the saved bathroom",living_room:"the saved living room",podcast_room:"the saved podcast room",gym:"the saved home gym",car:"the saved stationary parked car",backyard:"the saved backyard",pool:"the saved dry poolside seating area",exterior:"the saved house exterior",away:"the place described"};
// The person lives in the room: real contact, things in front and behind, one light for both.
const DEPTH="INSIDE THE ROOM, NOT IN FRONT OF IT: this is one real photo of a person using this space, never a person pasted over a picture of it. The character has real weight and contact with the furniture or surface, with soft contact shadows and fabric that creases where the body rests. Show three layers of depth: something from the room slightly in front or beside the character, the character, and the room continuing well behind at an angle rather than as a flat wall. The room's own light falls on the face and clothes from the same direction, with matching color and shadows. The room behind is softly focused but clearly real and recognizable.";
export function portraitTask(activity,slot,outfit,refs,actionId){
 if(!Object.hasOwn(SPEAKING,activity)||!Object.hasOwn(LOCATIONS,slot)||!refs.sheet||(slot==="away"?!talkOf(activity)?.place:!refs.room))throw Error("Choose an approved character and location");
 // For a kitchen, prefer the native-pixel close detail derived from its approved room.
 // Never pass the full-room establishing shot alongside it: that competes with the portrait framing.
 const action=actionOf(slot,actionId,activity),away=slot==="away",seated=action?.frame==="seated";
 // Every room sends a close detail (Dec 28 2026): the whole-room picture made the model copy its distance, and she came out tiny.
 const detail=!away&&refs.roomDetail;
 const images=[...(refs.face?[refs.face]:[]),refs.sheet,...(away?[]:[detail||refs.room])], roomN=images.length;
 const identity=refs.face?"Image 1 is the character face reference, image 2 is the character sheet.":"Image 1 is the character sheet.";
 const where=slot==="car"?"The vehicle is parked, engine off, subject seated safely, no driving.":slot==="pool"?(action?.id==="feet-in"?"Only the feet and lower legs are in the water. Everything else is dry; the subject is not swimming.":"Subject is on dry poolside seating, not in the water."):slot==="kitchen"?"Position the subject immediately beside the saved kitchen counter, on the camera-facing side or at its near edge. The camera is at close conversational distance, not across the island. Show only the near edge of the countertop at the bottom or side, with one recognizable cabinet, appliance or fixture in the background. Never show the whole island, floor, ceiling, or a room tour. A mug is optional; do not pull back to fit a prop.":"The camera is at close conversational distance, as if sitting across from the character. Use an existing seat or surface from this location; show only the near part of it, never the whole piece of furniture, the floor or the ceiling.";
 const wear=String(outfit||"").replace(/[\x00-\x1f]/g," ").trim().slice(0,160)||"polished everyday clothing appropriate to the location";
 // Script is not a picture prompt; no visible text or second person.
 const prompt=[seated&&slot!=="kitchen"?"Create ONE photorealistic vertical 9:16 seated talking portrait, ready for lip-sync. COMPOSITION IS THE TOP PRIORITY: camera at the character's eye level and close, showing the character from the head to about the knees, or as much of the seat as the action needs. The character fills most of the frame and the head is approximately 18–25% of frame height, with the face, eyes and mouth crisp and in focus. Never a distant view, a wide room tour, or a tiny person. Do not crop the head.":"Create a NEW photorealistic vertical 9:16 editorial talking portrait, rendered at the final framing, not an enlarged crop of a wide photo. SUBJECT FIRST: eye-level, close conversational medium shot, crop at mid-torso or waist, with the entire head close to the upper edge and eyes near the upper third. Head from crown to chin occupies approximately 30–35% of the frame height; head and upper body fill most of the image. The face, eyes and mouth must be crisp and in focus, with realistic skin texture and natural hair detail, no graininess, compression artifacts, or blurred facial detail. Never use a distant full-body view, wide-angle room shot, tiny person, excess headroom, or visible floor. Do not crop the top of the head.","REFERENCE ROLES: "+identity+" Use identity only: exactly the same face, age, hair, skin tone and body proportions. Ignore backgrounds and poses of identity references.",away?"PLACE: "+talkOf(activity).place+". It is a real place in natural light, seen close around the character, without crowds, readable signs or logos.":("Image "+roomN+(detail?" is a close detail cropped from the approved empty location.":" is the approved empty location.")+" Place the character in "+LOCATIONS[slot]+". Use the reference for the actual materials, colors, fixtures, furniture and decor, not its camera or distance. The person is the foreground subject; the room is supporting background. Retain two recognizable reference details at conversational distance, but never pull the camera back to fit more of the room. Do not reproduce the empty reference camera angle, entire room, or full desk. Do not redesign or substitute a different room."),where,...(action?["WHAT THE CHARACTER IS DOING: "+action.pose+". This action is clearly visible in the picture. Use the furniture and surfaces already in the location; add only the small hand prop the action needs. If the exact piece is missing, use the closest existing one. Never leave an empty chair or other furniture between the camera and the character, and nothing covers the face or mouth.",DEPTH]:[]),"Activity: "+SPEAKING[activity][0]+". A "+(action?"natural moment in the middle of the action":"calm moment")+" just before speaking; natural gaze toward camera, mouth visible, unobstructed, "+(action?"":"head and upper torso centered, ")+" eye-level, natural lighting matching the actual location, no mirror reflection or additional people.","Outfit styling only: "+wear+". No captions, labels, logos, collage, watermarks, music or added text. If suggested props are absent, adapt to the existing location.",seated&&slot!=="kitchen"?"FINAL FRAMING CHECK: the character fills most of the picture and the face is large and sharp. If the room takes up more of the picture than the person, move the camera much closer.":"FINAL FRAMING CHECK: waist up, the head is about one third of the picture height. If the character looks small in the room, move the camera much closer."].join("\n");
 return {model:"google/nano-banana-edit",input:{prompt:realismPrompt(prompt,false,4900),image_urls:images,output_format:"png",aspect_ratio:"9:16",nsfw_checker:true}};
}

// HD: the same request on the engine behind ChatGPT pictures (same settings as the Studio's other HD pictures).
export const HD_MODEL="gpt-image-2-6/sunburst-image-to-image";
export const hdTask=t=>({model:HD_MODEL,input:{prompt:t.input.prompt,input_urls:t.input.image_urls,aspect_ratio:"9:16",resolution:"1K",quality:"high",output_format:"png"}});
// The free way: the same words for her own ChatGPT, with the two pictures she attaches by hand.
export const chatPrompt=(activity,slot,outfit,actionId)=>"Make one new picture, vertical 9:16. I attached "+(slot==="away"?"one picture: my character's sheet.":"two pictures, in this order: 1) my character's sheet, 2) the empty location.")+"\n\n"+portraitTask(activity,slot,outfit,{sheet:"1",room:"2"},actionId).input.prompt;

// Reframe an already-paid image, rather than asking the model to recreate the set.
export function reframeTask(activity,slot,direction,refs){
 if(!Object.hasOwn(SPEAKING,activity)||!Object.hasOwn(LOCATIONS,slot)||slot==="away"||!["closer","wider"].includes(direction)||!refs.prior||!refs.sheet||!refs.room)throw Error("Choose an approved character and location");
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
