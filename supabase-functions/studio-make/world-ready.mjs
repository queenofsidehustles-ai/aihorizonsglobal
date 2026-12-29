// Pure validation / composition helpers; all database and signing is injected.
import {WORLD_ACTIVITIES} from "./world-activities.mjs";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLOT_LABEL={bedroom:"bedroom",closet:"closet",kitchen:"kitchen",bathroom:"bathroom",living_room:"living room",podcast_room:"podcast room",gym:"home gym",car:"parked car",backyard:"backyard",pool:"pool",exterior:"house exterior"};
export const isWorldMoment=id=>typeof id==="string"&&id.startsWith("world-");
const index=(n,len)=>Number.isInteger(n)&&n>=0&&n<len;
export function selectWorldActivity(moment,raw){
 const m=Object.hasOwn(WORLD_ACTIVITIES,moment)?WORLD_ACTIVITIES[moment]:null;
 if(!m||!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("Choose a location for this activity");
 if(!index(raw.variant,m.settings.length)||!index(raw.end,m.ends.length))throw Error("Review the activity again");
 const shots=[...m.shots,m.ends[raw.end]];
 const mix=["time","light","cam","mood"].map(k=>{
  const n=raw.mix?.[k];if(!index(n,m.mix[k].length))throw Error("Review your style choices again");return m.mix[k][n];
 });
 const style="Style only: "+mix.join("; ");
 if(raw.kind==="one_time"){
  if(raw.slot!=null||raw.version!=null)throw Error("Choose one location");
  return {kind:"one_time",place:m.settings[raw.variant],shots,style,product:m.product,snapshot:{world_scene_kind:"one_time"}};
 }
 if(raw.kind!=="saved"||!m.slot||raw.slot!==m.slot||typeof raw.version!=="string"||!UUID.test(raw.version)||!index(raw.variant,m.positions.length))throw Error("Choose the approved location for this activity");
 return {kind:"saved",slot:m.slot,version:raw.version,place:"The same saved "+SLOT_LABEL[m.slot]+": "+m.positions[raw.variant],shots,style,product:m.product};
}
export async function resolveWorldActivity(selection,lookup,sign){
 if(selection.kind==="one_time")return {...selection,url:null};
 const ref=await lookup(selection.slot,selection.version);
 if(!ref||ref.slot!==selection.slot||ref.version!==selection.version||typeof ref.path!=="string"||!ref.path)throw Error("Saved location changed");
 const url=await sign(ref.path);
 if(!url)throw Error("Saved location unavailable");
 return {...selection,url,snapshot:{world_scene_kind:"saved",world_location_slot:ref.slot,world_location_version:ref.version,world_location_path:ref.path}};
}
// No replacement of identity/outfit/product. The room is always a separate last image.
export function appendWorldReference(faces,worn,product,world){
 const images=[...faces,...worn,...(product?[product]:[])];
 if(world?.url)images.push(world.url);
 return images;
}
// Fixed room and all compatible style choices come from the trusted catalog.
export const activityPlace=selection=>(selection.place+". "+selection.style).slice(0,400);

// A creative picture accepts only a selected approved slot and version, never a
// client URL/path. Other job modes keep their existing reference semantics.
export function selectWorldPicture(raw){
 if(!raw||typeof raw!=="object"||Array.isArray(raw)||Object.keys(raw).length!==2||
    !Object.hasOwn(SLOT_LABEL,raw.slot)||typeof raw.version!=="string"||!UUID.test(raw.version))
  throw Error("Choose an approved saved location");
 return {kind:"saved",slot:raw.slot,version:raw.version};
}
export function worldPictureMatches(old,character,selection){
 return old?.mode==="scene"&&old.character_id===character&&old.world_scene_kind==="saved"&&
 old.world_location_slot===selection.slot&&old.world_location_version===selection.version;
}
export function attachWorldPicture(images,prompt,world,outfit){
 if(!world?.url||world.kind!=="saved"||!images.length)throw Error("Location unavailable");
 // Existing face/sheet and optional clothes refs stay in their original order.
 const room=images.length+1;
 const role=`Picture ${room} is the APPROVED LOCATION reference. Use it only for the exact setting: preserve the architecture, layout, materials, furniture and recognizable details. The requested action and camera may change naturally within that location. If the idea names a different setting, the approved location wins. Do not copy a person or clothing from the location reference. Earlier character references alone determine identity.`;
 const clothing=outfit?` Picture ${room-1} is ONLY the outfit reference, not the location or identity. `:" ";
 const body=outfit?prompt.replace("THE OUTFIT: the LAST attached picture",`THE OUTFIT: picture ${room-1}`):prompt;
 return {images:[...images,world.url],prompt:role+clothing+"\n\n"+body};
}
