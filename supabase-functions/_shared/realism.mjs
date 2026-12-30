// Prompt-only visual direction. No providers, billing, or state changes.
const PHOTO_REALISM = "REALISM STANDARD: When the requested style is photographic, make it look like a real premium editorial photograph, not a CGI render. People can be beautiful, stylish and glamorous: use flattering light and polished styling with believable skin texture, fine hair, natural expression and anatomy; preserve the approved identity, age, skin tone, proportions and exact outfit. No waxy smoothing or exaggerated pores, wrinkles or blemishes. Use believable materials, scale, perspective, contact shadows and depth. Named real places should have credible local geography, terrain, vegetation and architecture, never a generic artificial backdrop. Food should have natural color, texture, moisture, irregularity and plausible preparation; no plastic shine. Exact source references, repair directions and intentional non-photographic art styles take priority.";
const VIDEO_REALISM = "REALISM STANDARD: When the requested style is photographic, make it look like real premium video. Keep attractive, polished people with natural skin, hair, expression, body proportions and consistent identity; no waxy smoothing or exaggerated flaws. Keep authentic geography, real materials, coherent light, shadows, depth and realistic food textures. Motion follows real physics: natural weight shifts and hand contact, gravity, fabric, hair, water and steam; stable anatomy, objects and scenery across frames. Avoid rubbery limbs, flicker, robotic motion, face drift, plastic food and CGI scenery. Respect the chosen movement, exact words, source frames, product details and intentional non-photographic art styles.";
const PHOTO_COMPACT = "REALISM STANDARD: For photos, flattering editorial beauty with natural skin and anatomy, authentic locations, real materials, natural food texture and shadows; no waxy or CGI look. Exact identity, references, repairs and chosen style come first.";
const VIDEO_COMPACT = "REALISM STANDARD: For video, attractive natural faces, authentic settings and food, real gravity, contact, fabric and water motion, consistent identity and light; no CGI, plastic textures or morphing. Exact frames, words, movements and chosen style come first.";
export function realismPrompt(prompt, video=false, max=Infinity){
  if(typeof prompt!=="string"||!prompt.trim()||prompt.includes("REALISM STANDARD:"))return prompt;
  // Try the full direction first, then the shorter version if needed. Never
  // shorten identity, exact references, repair instructions or safety text.
  for(const standard of video?[VIDEO_REALISM,VIDEO_COMPACT]:[PHOTO_REALISM,PHOTO_COMPACT]){
    const add="\n\n"+standard;
    if(prompt.length+add.length<=max)return prompt+add;
  }
  return prompt;
}
