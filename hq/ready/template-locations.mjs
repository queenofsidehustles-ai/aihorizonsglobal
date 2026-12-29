// Shared by the template picker and the paid server request. Templates that
// require a specific public destination or multiple locations keep their own scene.
const indoor=["living_room","bedroom","closet","kitchen","podcast_room"];
const home=[...indoor,"backyard","pool","exterior"];
const beauty=["bedroom","closet","bathroom","living_room"];
const groups=[
 [home,["stop-scrolling","product-ad","secret-find","package-day","gift-idea","quiet-unboxing","style-it","party-table","three-ways","try-on-haul","three-outfits","photo-shoot","packing-orders","first-sale","fresh-flowers","sunday-reset","party-setup","birthday-dinner","valentines","welcome-in","morning-devotion","quiet-prayer","gratitude-journal","answered-prayer"]],
 [["kitchen"],["kitchen-helper","smoothie-time","sunday-pancakes","pasta-night","meal-prep","lunchbox-morning"]],
 [["car"],["car-review"]],
 [[...home,"bathroom"],["signature-scent"]],
 [beauty,["beauty-find","skin-prep","hair-day","wig-reveal","self-care-night","nail-day","soft-glam","heels-off"]],
 [["bathroom"],["everything-shower"]],
 [["closet","bedroom","living_room"],["walk-in-closet","fit-check","date-night"]],
 [["gym","living_room","backyard"],["gym-day","pilates-morning","leg-day","home-workout","dance-workout","yoga-at-home","walking-pad"]],
 [["living_room","bedroom","kitchen","bathroom"],["morning-routine","cleaning-day"]],
 [["living_room","bedroom"],["movie-night","rainy-day"]],
 [["living_room","podcast_room","bedroom","kitchen"],["work-from-home","goals-journal","podcast-day","quick-tip"]],
 [["pool"],["infinity-pool"]],
 [["backyard","pool","exterior"],["bubble-day"]],
 [["kitchen","living_room","backyard","pool"],["solo-brunch"]]
];
const slots=Object.freeze({bedroom:"Bedroom",closet:"Closet",kitchen:"Kitchen",bathroom:"Bathroom",living_room:"Living room",podcast_room:"Podcast room",gym:"Home gym",car:"Car",backyard:"Backyard",pool:"Pool",exterior:"House exterior"});
export const compatibleSlots=template=>groups.find(([,ids])=>ids.includes(template))?.[0]||[];
export const roomCompatible=(template,slot)=>compatibleSlots(template).includes(slot);
export const roomLabel=slot=>Object.hasOwn(slots,slot)?slots[slot]:"Saved location";
export const roomKey=room=>room?.slot&&room?.version?room.slot+":"+room.version:"";
export const sameRoom=(a,b)=>roomKey(a)===roomKey(b);
export function roomOptions(approved,owner,character,template){
 return (Array.isArray(approved)?approved:[]).filter(r=>roomCompatible(template,r.slot)&&typeof r.version==="string"&&typeof r.path==="string"&&[".jpg",".png",".webp"].some(ext=>r.path===owner+"/"+character+"/"+r.slot+"/"+r.version+ext)).map(r=>({slot:r.slot,version:r.version,path:r.path,label:roomLabel(r.slot)})).sort((a,b)=>a.label.localeCompare(b.label));
}
export function lookRoom(row){
 return row?.world_scene_kind==="saved"&&row.world_location_slot&&row.world_location_version?{slot:row.world_location_slot,version:row.world_location_version}:null;
}
export const pictureNeeded=(look,room)=>!look?.url||!sameRoom(look.room,room);
