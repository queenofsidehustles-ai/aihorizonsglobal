// Ready-made videos: one finished 15-second video from a moment in hq/ready/data.js.
// Two face close-ups (cut from her sheet on the page) + one picture of her in each outfit + a shot-by-shot prompt = one video, one job.
const one = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
export const READY_CAT = "Ready-made videos";
export const READY_MODEL = "bytedance/seedance-2-mini"; // the old one-job version (15 sec Seedance, 123 kie credits). Replaced Dec 18 2026 by the Veo version below: Seedance drifted faces and outfits.
// Tap & Go on Veo (Dec 18 2026): 1) one photo of her in the look, in the place (Nano Banana edit, about 4 kie credits)
// 2) Veo 3.1 Lite films shots 1 to 3 from that photo (8 sec, 30 kie credits) 3) Veo extends it with shots 4 and 5 (30 kie credits).
// kie.ai's extend returns the whole 16-second video as one file, so nothing has to be joined.
export const READY_VEO = "veo-3-1";
export const READY_EXTEND_KIE = 30; // the extend step's cost: kie.ai's record for it has no cost field
export const readyStartPrompt = (r: ReadyIn) => {
  const pics: string[] = []; let n = 0;
  if (r.faces > 1) { pics.push(`Pictures 1 and 2 are close-ups of my character's face.`); n = 2; } else if (r.faces === 1) { pics.push(`Picture 1 is a close-up of my character's face.`); n = 1; }
  pics.push(`Picture ${++n} shows my character in the outfit.`);
  if (r.product) pics.push(`Picture ${++n} is the real product. Copy its shape, size, colors and label exactly.`);
  return `${pics.join(" ")}
All of these show the SAME one person, my character. Make ONE realistic vertical photo that is the first frame of a phone video: my character in exactly this outfit (same colors, fabric, neckline, sleeves, shoes, jewelry and makeup), with exactly this face, skin tone, hair and body. Do not beautify, slim, lighten or change the age.

Place: ${r.place}. Never copy the background of the outfit picture.
The moment: ${r.shots[0] || "a natural opening moment"}${r.product ? " The product is clearly in the picture, true to its real look." : ""}

Natural light, real skin texture, like a creator filmed it on a phone. Only one of my character. No mirror or reflection. Anyone else far back and out of focus. Five fingers on each hand. No text, captions, signs, brand names or logos${r.product ? " except the words already on the real product" : ""}. Vertical 9:16.`;
};
const veoRules = (product: boolean) => `Keep my character exactly as in the picture in every shot: same face, skin tone, hair, body and outfit, from the first frame to the last. Only one of my character. Never show a mirror or a reflection. Anyone else stays far back and out of focus. Each hand has five fingers. Anything held stays one single item with the same size and shape. Nothing warps, doubles or appears from nowhere. No text, captions, signs, brand names or logos${product ? " except the words already on the real product" : ""}.`;
export const readyClipPrompt = (r: ReadyIn) => `Vertical 9:16 video starting from this exact picture. Realistic, like a real creator filmed it on a phone, with clean cuts. Natural light, small natural movements.
Place: ${r.place}.
${r.shots.slice(0, 3).map((s, i) => `Shot ${i + 1}: ${s}`).join("\n")}
Sounds: ${r.sounds}. Natural sounds only, no music. Nobody speaks.
${veoRules(r.product)}`;
export const readyExtendPrompt = (r: ReadyIn) => `Continue the same video: the same person in the same outfit, in the same place and light, with clean cuts.
${r.shots.slice(3).map((s, i) => `Shot ${i + 4}: ${s}`).join("\n") || "Shot 4: a natural closing moment that ends on a strong final pose."}
Sounds: ${r.sounds}. Natural sounds only, no music. Nobody speaks.
${veoRules(r.product)}`;

export const FACE_ASK = `This is a character reference sheet showing one made-up character several times. Find the two LARGEST face close-ups on it: the one facing most straight ahead, and the one turned to the side (three-quarter). Give a tight box for each HEAD only, from just above the hair to just below the chin, including the hair at the sides, with as little clothing as possible. Also find the largest FULL-LENGTH photo, where this person stands and shows from head to feet: give a box around the whole person in that one photo, from just above the hair to just below the shoes, with no other photo and no words in it. Answer with JSON only: {"front":[ymin,xmin,ymax,xmax],"side":[ymin,xmin,ymax,xmax],"full":[ymin,xmin,ymax,xmax]} where each number is 0 to 1000, measured across the whole picture (0 = top or left edge, 1000 = bottom or right edge). Use null for one that is not there.`;
// Only a box that could really be a head on a sheet.
export function faceBox(v: unknown): number[] | null {
  if (!Array.isArray(v) || v.length !== 4) return null;
  const b = v.map((n) => Math.max(0, Math.min(1000, Number(n))));
  if (b.some((n) => !Number.isFinite(n))) return null;
  const h = b[2] - b[0], w = b[3] - b[1];
  return h >= 40 && w >= 30 && h <= 950 && w <= 900 ? b : null;
}

// With real close-ups attached, written words about her face only pull it toward someone else ("oval face, straight nose"). So they stay out.
const bodyWords = (lock: string) => one(lock, 1500).split(/(?<=\.)\s+/).filter((s) => !/\b(face|nose|lips|eyes?|features|beautiful|attractive|cheeks?|cheekbones|jaw|jawline|chin)\b/i.test(s)).join(" ").slice(0, 700);
export const outfitPrompt = (name: string, lock: string, his: string, outfit: string, color: string, own: boolean, faces = 0, body = false, touches = "") =>
`${body ? `Picture 1 is a full-length photo of ${name}. EDIT THIS PHOTO: keep the same person with exactly the same body, and change only the clothes, the finishing touches listed below, the background and the light. The plain black top, pants and sneakers in it are only placeholders: take them off completely first, then dress ${name} in the outfit. No black sleeve, round neckline or black fabric from them may show under or around the new clothes. Where the outfit is strapless, sleeveless or low cut, the shoulders, arms and neckline are bare. Keep the width of ${his} arms, bust, waist, stomach, hips and thighs exactly as in picture 1. ${faces > 1 ? `Pictures 2 and 3 are close-ups` : `Picture 2 is a close-up`} of ${name}'s face: copy this exact face, with the same face shape and width, cheeks, chin, nose width, lip fullness, eyes, brows, skin tone and hairline.

` : faces ? `${faces > 1 ? `Pictures 1 and 2 are close-ups` : `Picture 1 is a close-up`} of ${name}'s face. Copy this exact face: the same face shape and width, cheeks, chin, nose width, lip fullness, eyes, brows, skin tone and hairline. Picture ${faces + 1} is ${name}'s character sheet: use its full-length photo for ${his} hair, body shape and size.

` : ""}Make one realistic full-length photo of ${name}, the exact person on ${body ? "pictures 1 to " + (faces + 1) : "the attached " + (faces ? "pictures" : "character sheet")}: same face, skin tone, hair, age and body shape. Do not beautify, slim or lighten ${name}, and do not change ${his} age. ${name}'s waist, hips, arms, bust and thighs stay exactly as full as in the full-length photo${body ? "" : " on the sheet"}. ${body ? `These pictures all show ONE person, so show only one.` : `The sheet shows ${name} from several angles: it is ONE person, so show only one.`}

${own
  ? `THE OUTFIT: the LAST attached picture shows the clothes to wear. Dress ${name} in exactly this outfit: same pieces, style, colors, pattern, fabric and cut, and the same shoes and accessories if they show. Use that picture ONLY for the clothes. The person wearing them there is a stranger: never copy that person's face, hair, skin, body size, body shape, arms, pose or background. The clothes are made in ${name}'s own size and follow ${name}'s own body, so they fill out where ${name} is fuller.${outfit ? ` The whole outfit in words, with any shoes, hat or jewelry the picture cuts off: ${outfit}.` : ""}`
  : `THE OUTFIT: ${outfit}. It fits ${name}'s own body well and looks current and stylish. Never the plain black clothes from the sheet.`}${color ? `\nCOLOR: make the main pieces of this outfit ${color}. This replaces the colors named above. Keep the same pieces, cut and fabric, with shoes and accessories that go with ${color}.` : ""}${touches ? `\n\n${touches}` : ""}

Standing relaxed, facing the camera, seen from head to toe with both feet showing, arms relaxed. Plain light gray studio background, soft even light that keeps ${his} real skin tone. Real skin texture, real fabric. Nothing in the hands. No text, brand names, logos or emblems on anything. Vertical 9:16.

Who ${name} is (leave out any clothes named here): ${faces ? bodyWords(lock).slice(0, body ? 350 : 700) : one(lock, 900)}`; // with her full-length photo attached, a few words are enough

// A photo outfit (the Closet, or one she uploaded): a real fashion photo of her in exactly that outfit, not an edit of her plain sheet photo.
export const shootPrompt = (name: string, lock: string, his: string, outfit: string, color: string, faces: number, body: boolean, place: string, touches = "", photo = true) => {
  const f = body ? 1 : 0, face = faces ? `${faces > 1 ? `Pictures ${f + 1} and ${f + 2} are close-ups` : `Picture ${f + 1} is a close-up`} of ${name}'s face: copy this exact face, with the same face shape and width, cheeks, chin, nose, lips, eyes, brows, skin tone and hairline. ` : "";
  return `Take one real, high-end fashion photo of ${name} wearing ${photo ? "the outfit in the LAST attached picture" : "the outfit described below"}. It should look like a campaign shot people stop scrolling for.

WHO: ${body ? `Picture 1 is a full-length photo of ${name}. Use it ONLY for ${his} true body shape, size, hair and skin tone, never for the pose, the light or the plain black clothes. ` : ""}${face}${body ? "" : `Picture ${faces + 1} is ${name}'s character sheet: one person seen from several angles. Use it for ${his} body shape, size, hair and skin tone, never for the clothes. `}Keep ${name}'s own face, skin tone, hair, age and full body shape exactly. Do not beautify, slim, lighten or change ${his} age. Show only one person.

THE OUTFIT: ${photo ? `copy it exactly from the LAST picture: every piece, the same color, fabric, shine, pattern, neckline, sleeves, length, draping, trims, gloves, belt, jewelry and shoes. Add nothing and leave nothing out. The person wearing it there is a stranger: never copy that person's face, hair, skin, body or pose. ` : `${outfit}. Every piece is there, with rich fabric, sharp construction and real detail, like a piece from a luxury boutique. `}It is made in ${name}'s own size and fits ${his} curves and proportions beautifully.${photo && outfit ? ` In words: ${outfit}.` : ""}${color ? ` COLOR: make the main pieces ${color} instead.` : ""}

THE PHOTO: ${place || "a beautiful real place that suits this outfit"}, softly out of focus behind ${name}, with flattering light and true shadows. A natural, confident pose with weight on one leg and relaxed arms, facing the camera. Head to toe in frame with both shoes showing. Believable anatomy: hips, knees and ankles line up, two arms, two legs, five fingers on each hand. Nothing held in the hands. Crisp fabric, real skin texture. Nobody else in focus. No text, brand names or logos. Vertical 9:16.${touches ? `\n\n${touches}` : ""}

${faces ? `About ${name}: ${bodyWords(lock).slice(0, 350)}` : `Who ${name} is (leave out any clothes named here): ${one(lock, 900)}`}`; };

export type ReadyIn = { faces: number; looks: number; place: string; shots: string[]; sounds: string; product: boolean; strict?: "" | "worn" | "held"; world?: boolean };
// Dramatina's product reels (agent.ts): a stricter lock, so the product video stays about the product.
const strictRules = (k?: string) => !k ? "" : `

STRICT RULES for this product video:
- FACE LOCK: the face is exactly the face in the face pictures in every single shot, from the first frame to the last. Same face shape, eyes, nose, lips, skin tone, hairline, hair color and hair length. Never a different person, never a different age.
- OUTFIT LOCK: ${k === "worn" ? "the outfit is the product. It is worn in every shot, exactly as in its picture: same color, fabric, cut and fit. No other outfit, no jacket or robe over it, no outfit change." : "one outfit only, the same in every shot. No outfit change."}
- PRODUCT LOCK: ${k === "worn" ? "the product is clearly visible in every shot." : "the real product is in her hands or right beside her in every shot, the same single item with the same label, size and colors."} No other products appear.
- MOVEMENT LOCK: she never spins, turns around or shows her back. To show other angles, the camera moves, not her. Her arms and hands stay attached and natural, moving with her body.
- No phone in her hands and no selfie pose, unless a shot says so. No mirrors or reflections.
- Nothing extra: no other people, no pets, no extra props that pull attention from the product.`;
export function readyPrompt(r: ReadyIn): string {
  const L = ["A", "B", "C"], pics: string[] = []; let n = 0;
  if (r.faces > 1) { pics.push(`Pictures 1 and 2 are close-ups of my character's face.`); n = 2; } else if (r.faces === 1) { pics.push(`Picture 1 is a close-up of my character's face.`); n = 1; }
  for (let i = 0; i < r.looks; i++) pics.push(r.looks > 1 ? `Picture ${++n} is Outfit ${L[i]}.` : `Picture ${++n} is the outfit, worn in every shot.`);
  if (r.product) pics.push(`Picture ${++n} is the real product. Copy its shape, size, colors and label exactly. There is only ONE of it and its label never changes.`);
  if(r.world)pics.push(`Picture ${++n} is the approved EMPTY LOCATION, the only source for the environment. It is not a face, outfit or product picture.`);
  return `${pics.join(" ")}
The face pictures and the outfit pictures all show the SAME one person, my character. Copy the face, skin tone, eyes, hair and body exactly in every shot. Copy each outfit exactly from its picture: same colors, same fabric, same neckline, same sleeve length, from the first frame to the last. Her or his makeup, grooming, nails, earrings, jewelry and shoes come from the outfit picture and stay the same in every shot of that outfit. Never copy the place or background of the outfit pictures: the place is the one named below.

A realistic vertical video, 15 seconds, 5 shots of about 3 seconds with clean cuts, like a real creator filmed it on a phone. Natural light, real skin texture, small natural movements.

Place: ${r.place}.${r.world?" Keep the saved location's fixed architecture, layout, furniture, windows, surfaces and recognizable details in every shot. The location reference takes precedence over the descriptive words and all other image backgrounds. A different camera position or compatible lighting can change the view, never the permanent room. If a named surface or fixed prop isn't present, adapt the action to an existing suitable surface instead of adding or moving structural furniture. Do not cut to another room. My character is really inside this space, using it: sitting on, leaning on, reaching for or walking past its real furniture, with contact shadows and the room's own light on the skin and clothes. The camera sees the room at an angle, with something near the lens, my character in the middle and the room going back behind. As the camera moves, near things pass faster than far ones. Never a person in front of a flat picture of a room.":""}

${r.shots.map((s, i) => `Shot ${i + 1}: ${s}`).join("\n")}

Sounds: ${r.sounds}. Natural sounds only, no music. Nobody speaks.

Rules: only one of my character. Never show a mirror or a reflection. Anyone else stays far back and out of focus. Each room has only the furniture that belongs in it. Each hand has five fingers. Anything held stays one single item with the same size and shape. Nothing warps, doubles or appears from nowhere. Shots in the same place keep the same room and light. No text, captions, signs, brand names, logos or emblems anywhere: not on clothes, glasses, bags, cups, cars, doors or walls.${r.product ? " The only words allowed are the ones already printed on the real product." : ""}${strictRules(r.strict)}`;
}
export const cleanShots = (v: unknown) => Array.isArray(v) ? v.slice(0, 6).map((s) => one(s, 260)).filter(Boolean) : [];
