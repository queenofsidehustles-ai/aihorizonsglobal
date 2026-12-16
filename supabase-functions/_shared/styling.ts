// Complete My Look: makeup, jewelry, nails, bag and shoes that go with an outfit (Dream Cast Studio, grown-up characters only).
// The words join the one picture being made, so finishing a look never costs a second picture. It can never change who the character is.
export const PARTS: Record<string, string> = { makeup: "Makeup", skin: "Grooming", beard: "Facial hair", eyes: "Eye makeup", lashes: "Lashes", lips: "Lips", ears: "Earrings", jewelry: "Other jewelry", nails: "Nails", bag: "Bag", shoes: "Shoes" };
export const HER = ["makeup", "eyes", "lashes", "lips", "ears", "jewelry", "nails", "bag", "shoes"], HIS = ["skin", "beard", "ears", "jewelry", "nails", "bag", "shoes"];
const BRAND = /\b(gucci|prada|chanel|dior|versace|fendi|louis vuitton|balenciaga|herm[eè]s|burberry|nike|adidas|jordans?|yeezy|valentino|givenchy|balmain|rolex|cartier|tiffany|birkin|louboutins?|telfar|fenty|mac cosmetics|barbie|disney)\b/i;
// Anything that would change her face, skin tone, age, body or hairstyle instead of finishing the look.
const WHO = /\b(face shape|jaw ?line|cheek ?bones? (?:higher|lifted)|(?:smaller|bigger|thinner|slimmer|narrower|wider|different|new) (?:nose|face|lips|eyes|waist|body|chin|hips|bust)|(?:light|fair|dark|pale|white)(?:er)? skin|skin (?:tone|color|lighten\w*|bleach\w*)|lighten\w*|bleach\w*|slim(?:mer|ming)|younger|older|years? old|weight|curv(?:y|ier)|breasts?|bust|surgery|plumped|wig|braids|haircut|hairstyle|hair colou?r|eye colou?r|contact lens\w*|nude body|naked|topless|lingerie)\b/i;
const tidy = (v: unknown) => String(v ?? "").replace(/[<>{}\[\]`"“”]/g, "").replace(/\s+/g, " ").trim().replace(/[.,;:\s]+$/, "").slice(0, 120);
export type Finish = Record<string, string>;
export const partBad = (t: string) => WHO.test(t) ? "who" : BRAND.test(t) || /https?:|www\./i.test(t) ? "brand" : "";
// What the page sent, checked. "bad" names the first choice that can't be used, so she can fix it before anything is paid for.
export function readFinish(v: unknown, man: boolean): { fin: Finish; bad: string } {
  const fin: Finish = {}; if (!v || typeof v !== "object" || Array.isArray(v)) return { fin, bad: "" };
  for (const p of man ? HIS : HER) { const t = tidy((v as Record<string, unknown>)[p]); if (!t) continue;
    const b = partBad(t); if (b) return { fin: {}, bad: b === "who" ? `${PARTS[p]}: styling can't change the face, skin tone, hair, age or body. Pick another choice.` : `${PARTS[p]}: please leave out brand names.` };
    fin[p] = t; }
  return { fin, bad: "" };
}
// Does this picture still need her original look? Her sheet is made plain, so her own makeup and earrings are only on the picture she started from.
export const wantsOriginal = (fin: Finish, man: boolean) => ({ ears: !fin.ears || fin.ears === "keep", face: !(man ? ["skin", "beard"] : ["makeup", "eyes", "lashes", "lips"]).some((p) => fin[p] && fin[p] !== "keep") });
// worn: a picture that will be filmed, so both hands stay free and a bag hangs from the shoulder.
export function finishWords(fin: Finish, name: string, his: string, man: boolean, worn: boolean): string {
  const L: string[] = [], kept = `exactly as it shows in ${name}'s own pictures`;
  for (const p of man ? HIS : HER) { const t = fin[p]; if (!t) continue; const n = PARTS[p];
    if (t === "keep") L.push(`- ${n}: ${kept}.`);
    else if (t === "none") L.push(`- ${n}: ${p === "makeup" ? "none, bare natural skin" : p === "jewelry" ? "no necklace, bracelets, rings or watch" : p === "beard" ? "clean-shaven" : p === "eyes" ? "no eye makeup" : p === "lashes" ? "natural lashes only" : p === "lips" ? "no lip color" : p === "nails" ? "short, clean and bare" : p === "shoes" ? "barefoot" : "none"}.`);
    else if (p === "bag") L.push(`- Bag: exactly one ${t.replace(/^(?:an?|one)\s+/i, "")}${worn ? `, hanging from ${his} shoulder or worn across ${his} body so both hands stay free` : ""}.`);
    else L.push(`- ${n}: ${t}.`); }
  const face = man ? ["skin", "beard"] : ["makeup", "eyes", "lashes", "lips"], set = face.some((p) => fin[p]), stay: string[] = [];
  if (!set) stay.push(man ? `Keep ${his} grooming and facial hair exactly as they show in ${name}'s own pictures.` : `Keep ${his} makeup exactly as it shows in ${name}'s own face pictures: the same lip color, eye makeup, lashes and brows. Never tone it down.`);
  if (!fin.ears) stay.push(`Keep any earrings and piercings ${name} wears in ${his} own pictures, unless the outfit names or shows other earrings: then wear the outfit's earrings.`);
  if (face.some((p) => fin[p] && !/^(keep|none)$/.test(fin[p]))) L.push(`- ${man ? "The grooming is neat and easy to see" : "Professionally applied and easy to see in this picture, even from head to toe: the eye color, the lashes and the lip color and shine all show"}.`);
  return `FINISHING TOUCHES: ${stay.join(" ")}${L.length ? `\n${L.join("\n")}\nThese replace any makeup, jewelry, bag or shoes written or shown anywhere else.` : ""} They sit on top of ${name}'s real face: ${his} face shape, features, skin tone, age, body and hairstyle stay exactly the same.`;
}
