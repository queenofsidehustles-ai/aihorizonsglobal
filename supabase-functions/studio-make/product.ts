// Product Video wording: a worn product is worn and stays exact, and every clip makes one small move.
// Pure text, so tests/studio-safety/product_tryon.cjs can read it without a server.

// A product she WEARS. Unlike an outfit swap, the item is the thing being sold, so its own label and hardware stay.
// A bag is carried the way that bag is made to be carried: "never held" would be wrong for it.
export const wornProduct = (name: string, brandDeal = false, carry = false) => carry ? `

THE PRODUCT, CARRIED: the LAST attached picture is the real product being sold, a bag. ${name} carries this exact bag the natural way for its handles or strap: short top handles in one hand or in the crook of the arm, a long strap on the shoulder or across the body. There is only one bag, and nobody holds it up to the camera.
Copy the bag exactly: the same kind of bag, shape, proportions, color, material, handles or strap, stitching, zipper, hardware, tags and its own label or logo where the real one has it. Add no strap, logo, charm or pocket that the real one doesn't have. It is its true size next to ${name}'s body, hanging naturally with real weight.
The whole bag shows and nothing covers its front. The clothes are plain, with no logos.
Use that picture ONLY for the bag. Never copy the background, prices or added text in it. ${name}'s face and body come only from ${name}'s own pictures.${brandDeal ? " This is a paid brand deal, so keep the brand's logo clear and exact." : ""}` : `

THE PRODUCT, WORN: the LAST attached picture is the real product being sold (clothing, shoes or something else that is worn). ${name} WEARS this exact product on the correct part of the body. It is never held, carried or shown beside ${name}, and there is no second one anywhere.
Copy the product exactly: the same kind of item, height or length, color, shape, material, pattern, trim, straps, closures, heel and toe, and its own label or logo where the real one has it. Knee-high stays knee-high, ankle stays ankle. It fits at its true size for ${name}'s body.
Nothing covers it. The other clothes are plain, with no logos, and chosen so the whole product shows (tall boots go with bare legs, a short skirt, or slim pants tucked inside).
Use that picture ONLY for the product. Never copy the person, body, face, pose, other clothes, background, prices or added text in it. ${name}'s face and body come only from ${name}'s own pictures.${brandDeal ? " This is a paid brand deal, so keep the brand's logo clear and exact." : ""}`;

// The wide picture is made first. The close-up is then the same moment, seen closer.
export const sameMoment = `

THE SAME MOMENT: the attached picture just before the product photo is the wider shot of this same scene. Take ONLY these from it: the same person, body, clothes, place and light. Do NOT copy its framing or repeat that picture. The camera has moved in close, so this new picture shows only the small area the scene asks for up close, filling the whole frame, and everything else is cut off by the edges. If the product in that picture and the product photo disagree, follow the product photo.`;

// Said last, because the reference pictures show the character in another outfit and the scene has general outfit words.
export const sameClothes = `

THE CLOTHES: exactly the garments and colors worn in the wider shot (the picture just before the product photo). Never the outfit from the character's own reference pictures, which are only for the face and body. Ignore any other outfit words above. If the wider shot shows a cream jacket, the sleeve here is that same cream jacket.`;

export const tryAgain = (fix: string) => fix ? `

THE LAST TRY WAS WRONG. Correct this and keep everything else: ${fix}` : "";

const STEADY = "No fades, no blending between scenes, no ghosting, no see-through hands or legs, no morphing. Natural hands with five fingers, two natural arms and two natural legs. Nobody speaks. No text, no music.";

// Starts AND ends on her approved picture, so the product and the person have to come back to it.
export function productClip(o: { shot: "close" | "full"; move: string; man: boolean; worn: boolean; carry?: boolean; face?: string; loop: boolean }): string {
  const her = o.man ? "his" : "her", move = o.move.replace(/[.!?\s]+$/, "");
  return [
    `Vertical 9:16 silent video that starts${o.loop ? " and ends" : ""} on this exact picture.`,
    `ONE small, slow, natural movement and nothing else: ${move}.`,
    o.shot === "close"
      ? "The camera is locked. The framing never changes: no zoom, no pan, no tilt, no pulling back, and it never moves up to a face or to anything that isn't already in the picture. The product stays large, sharp and centered the whole time."
      : `The camera is locked: no zoom, no pan, no cut. The whole product stays in the frame and easy to see from the first second to the last. The same person the whole time: the same face, hair, skin tone, body size and clothes.${o.face ? ` ${her === "his" ? "His" : "Her"} face is always this face: ${o.face}` : ""}`,
    `The product never changes: the same kind of item, height or length, color, shape, material, pattern, size and label in every frame. Exactly one of it.${o.carry ? ` It stays on the same arm or in the same hand the whole time, hanging naturally, and is never put down, opened or swapped.` : o.worn ? ` It stays worn on ${her} body the whole time, never taken off or held.` : ""}`,
    "The same place and the same light.", STEADY,
  ].join(" ");
}
