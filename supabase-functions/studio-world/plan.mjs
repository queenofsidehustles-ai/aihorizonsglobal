import { realismPrompt } from "../_shared/realism.mjs";
// Original reusable architectural briefs; no paid text-model request is needed.
const SLOTS = {
 exterior:"The exterior arrival view with entrance, exterior materials, landscaping, and unmistakable home architecture. If an apartment, show a plausible building entrance, not a mansion.",
 living_room:"The main living room. Establish the interior's windows, floor, wall finishes, sofa arrangement, and distinctive but restrained fixed decor.",
 bedroom:"Main bedroom: fixed bed, headboard, nightstands, window position, clear approach around the bed, subtle coordinated decor.",
 closet:"Dressing area with organized wardrobe storage, hanging space, shelves, bench or dressing surface appropriate to the home; no visible mirror.",
 kitchen:"Kitchen with coherent cabinetry, appliance and counter layout, preparation surface and clear walkway. Add a kitchen island only if the home has room.",
 bathroom:"Bathroom with recognizable fixed vanity, sink, shower or tub, stone or tile surfaces and natural lighting. Compose without any visible mirror.",
 podcast_room:"A practical podcast and teaching corner: consistent desk, recording seat, one microphone, acoustic treatment and a believable uncluttered background.",
 gym:"Home gym: a weight rack with light dumbbells, workout bench, exercise mat and one treadmill, open floor space, durable flooring and windows. Compose without any visible mirror.",
 backyard:"The private backyard or appropriate outdoor living area, showing the same exterior materials, house windows, paving, plants, outdoor seating and clear physical layout.",
 pool:"The home's pool area with fixed water shape, coping, adjacent dry terrace, seating, house facade and landscaping. If a shared pool suits the property, make a plausible matching shared amenity.",
 car:"The empty stationary signature vehicle, viewed from an open front passenger doorway toward the driver area; fixed dashboard geometry, seats and upholstery, no person, no readable plates or badges."
};
const interior=new Set(["living_room","bedroom","closet","kitchen","bathroom","podcast_room","gym"]);
const style=(d)=>[
 ["Lifestyle",d.lifestyle,80],["Home type",d.home_type,80],["Design and palette",d.aesthetic,120],["Additional design direction",d.details,500]
].map(([n,v,m])=>n+": "+String(v??"").replace(/[\x00-\x1f]+/g," ").trim().slice(0,m)).join("\n");
export function roomPrompt(design,slot,referenceSlot=null){
 if(!Object.hasOwn(SLOTS,slot))throw Error("Invalid room");
 if(referenceSlot&&!Object.hasOwn(SLOTS,referenceSlot))throw Error("Invalid anchor");
 const ref=referenceSlot
 ? interior.has(slot)&&interior.has(referenceSlot)
   ? "The attached image is the approved style anchor from another room in the SAME home. Preserve its architectural language, finishes, colors, trim, window treatment and daylight character. Design this different room naturally; do NOT copy its sofa, exact floor plan or portable props."
   : "The attached image is the approved reference of the SAME home's exterior/outdoor environment. Respect the exact existing facade, windows, paving, landscaping and layout that are visible. Show the requested neighboring outdoor area as a physically plausible continuation; do not redesign the house."
 : "Establish an original, recognizable location in this world. The fixed architecture and furniture will become a reference for future content.";
 const car=slot==="car"?"\nVehicle preference: "+(String(design.vehicle||"").trim().slice(0,120)||"a parked vehicle appropriate to the chosen lifestyle")+". Keep product styling plausible; no readable logo or plate.":"";
 return "Generate ONE original photorealistic empty environment reference, not a collage.\nWORLD DESIGN BRIEF (visual styling only):\n"+style(design)+car+"\nREQUESTED LOCATION: "+SLOTS[slot]+"\n"+ref+"\nEye-level wide establishing shot, natural daylight, realistic materials, stable straight architecture, sufficient open space for a creator to stand or sit. No people, no faces, no silhouettes, no reflective people, no mirrors, no captions, no signs, no visible branding or watermark. Vertical 9:16 framing; show as much of the real layout as possible. The picture is a reusable location reference, not a lifestyle portrait.";
}
export function makeTask(design,slot,engine,referenceUrl,referenceSlot){
 if(!["budget","gpt"].includes(engine))throw Error("Invalid quality");
 if(Boolean(referenceUrl)!==Boolean(referenceSlot))throw Error("Anchor missing");
 const prompt=realismPrompt(roomPrompt(design,slot,referenceSlot),false,4900);
 const model=engine==="gpt"?(referenceUrl?"gpt-image-2-6/sunburst-image-to-image":"gpt-image-2-6/sunburst-text-to-image"):(referenceUrl?"google/nano-banana-edit":"google/nano-banana");
 const input=engine==="gpt"?{prompt,...(referenceUrl?{input_urls:[referenceUrl]}:{}),aspect_ratio:"9:16",resolution:"1K",quality:"high",output_format:"png"}:{prompt,...(referenceUrl?{image_urls:[referenceUrl]}:{}),output_format:"png",aspect_ratio:"9:16"};
 return {model,input};
}
