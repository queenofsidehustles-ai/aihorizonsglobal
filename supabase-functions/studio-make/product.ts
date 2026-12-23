// Product Video wording: a worn product is worn and stays exact, and every clip makes one small move.
// Pure text, so tests/studio-safety/product_tryon.cjs can read it without a server.

// A product she WEARS. Unlike an outfit swap, the item is the thing being sold, so its own label and hardware stay.
export const wornProduct = (name: string, brandDeal = false) => `

THE PRODUCT, WORN: the LAST attached picture is the real product being sold (clothing, shoes or something else that is worn). ${name} WEARS this exact product on the correct part of the body. It is never held, carried or shown beside ${name}, and there is no second one anywhere.
Copy the product exactly: the same kind of item, height or length, color, shape, material, pattern, trim, straps, closures, heel and toe, and its own label or logo where the real one has it. Knee-high stays knee-high, ankle stays ankle. It fits at its true size for ${name}'s body.
Nothing covers it. The other clothes are plain, with no logos, and chosen so the whole product shows (tall boots go with bare legs, a short skirt, or slim pants tucked inside).
Use that picture ONLY for the product. Never copy the person, body, face, pose, other clothes, background, prices or added text in it. ${name}'s face and body come only from ${name}'s own pictures.${brandDeal ? " This is a paid brand deal, so keep the brand's logo clear and exact." : ""}`;

// The wide picture is made first. The close-up is then the same moment, seen closer.
export const sameMoment = `

THE SAME MOMENT: the attached picture just before the product photo is the wider shot of this same scene. Take ONLY these from it: the same person, body, clothes, place and light. Do NOT copy its framing or repeat that picture. The camera has moved in close, so this new picture shows only the small area described under TIGHT CLOSE-UP, filling the whole frame, and everything else is cut off by the edges. If the product in that picture and the product photo disagree, follow the product photo.`;

export const tryAgain = (fix: string) => fix ? `

THE LAST TRY WAS WRONG. Correct this and keep everything else: ${fix}` : "";

const STEADY = "No fades, no blending between scenes, no ghosting, no see-through hands or legs, no morphing. Natural hands with five fingers, two natural arms and two natural legs. Nobody speaks. No text, no music.";

// Starts AND ends on her approved picture, so the product and the person have to come back to it.
export function productClip(o: { shot: "close" | "full"; move: string; man: boolean; worn: boolean; face?: string; loop: boolean }): string {
  const her = o.man ? "his" : "her", move = o.move.replace(/[.!?\s]+$/, "");
  return [
    `Vertical 9:16 silent video that starts${o.loop ? " and ends" : ""} on this exact picture.`,
    `ONE small, slow, natural movement and nothing else: ${move}.`,
    o.shot === "close"
      ? "The camera is locked. The framing never changes: no zoom, no pan, no tilt, no pulling back, and it never moves up to a face or to anything that isn't already in the picture. The product stays large, sharp and centered the whole time."
      : `The camera is locked: no zoom, no pan, no cut. The whole product stays in the frame and easy to see from the first second to the last. The same person the whole time: the same face, hair, skin tone, body size and clothes.${o.face ? ` ${her === "his" ? "His" : "Her"} face is always this face: ${o.face}` : ""}`,
    `The product never changes: the same kind of item, height or length, color, shape, material, pattern, size and label in every frame. Exactly one of it.${o.worn ? ` It stays worn on ${her} body the whole time, never taken off or held.` : ""}`,
    "The same place and the same light.", STEADY,
  ].join(" ");
}
