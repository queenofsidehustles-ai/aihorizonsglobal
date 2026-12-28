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
