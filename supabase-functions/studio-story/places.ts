// Which scenes happen in the same place, and whose clothes carry over. No network and no database, so it can be tested alone.
// The writer often names one porch three ways ("Front porch step, moving-day morning", "Front porch step", "Front walk, below the steps").
// Matching letter for letter gave every one of those its own house, and the people new clothes (first full episode test, Dec 25).
const plain = (v: unknown) => String(v ?? "").slice(0, 200).replace(/[\u2018\u2019\u02bc`]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
const TIME = /\b(dawn|sunrise|morning|noon|midday|afternoon|sunset|dusk|evening|night|nighttime|midnight|day|daytime|later|earlier|tonight|today|tomorrow|moments|minutes|hours|same time|continuous)\b/;
const VIEW = /^(facing|looking|seen|viewed|view|from|toward|towards|by|at|near|beside|next to|in front of|close|wide)\b/;
// The place itself: no time of day, no "facing the door".
export function spotOf(v: unknown): string {
  const [first, ...rest] = plain(v).split(/\s*(?:,|;| - | \u2013 | \u2014 )\s*/).filter(Boolean);
  const keep = rest.filter((x) => !TIME.test(x) && !VIEW.test(x));
  return [(first || "").replace(/\s+(?:at|in the|that|the next|next|late|early)\s+(?:late |early )?(?:dawn|sunrise|morning|noon|afternoon|sunset|dusk|evening|night|midnight|day)$/, ""), ...keep].join(", ");
}
const SMALL = new Set("a an the of in on at to by and or with her his their my our below above under over outside inside upstairs downstairs near next front back left right same small big large old new room area space edge side open corner".split(" "));
const words = (v: unknown) => new Set(spotOf(v).replace(/\b[\p{L}]+'s?\b/gu, " ").replace(/[^\p{L}\p{N} ]/gu, " ").split(/\s+/).map((w) => w.length > 3 ? w.replace(/s$/, "") : w).filter((w) => w && !SMALL.has(w)));
const OUT = "porch step stoop walk driveway yard lawn garden gate doorstep curb".split(" ");
// "same": one spot. "near": the same home or building seen from another spot (a front step and the front walk). "": somewhere else.
export function placeMatch(a: unknown, b: unknown): "same" | "near" | "" {
  const x = spotOf(a), y = spotOf(b); if (!x || !y) return "";
  if (x === y) return "same";
  // Two different people's homes are never the same house.
  const owner = (t: string) => (/\b([\p{L}]+)'s?\b/u.exec(t) || [])[1] || "", ox = owner(x), oy = owner(y); if (ox && oy && ox !== oy) return "";
  const p = words(a), q = words(b), both = [...p].filter((w) => q.has(w));
  if (both.some((w) => OUT.includes(w)) && [...p].some((w) => OUT.includes(w)) && [...q].some((w) => OUT.includes(w))) return "near";
  return both.length >= 2 && both.length / Math.min(p.size, q.size) >= 0.6 ? "near" : "";
}
// Time has passed or somebody changed: clothes don't carry over from the scene before.
export const NEW_CLOTHES = /\b(next (day|morning|night|week|month|year)|days? later|weeks? later|months? later|years? (later|earlier|ago)|the following|flashback|has changed (clothes|into)|now wear(s|ing)|changed into)\b/i;
export type Shot = { episode: number; n: number; place?: string | null; picture_prompt?: string | null; action?: string | null; picture_path: string | null };
export type Pick = { path: string; from: string; shared: number; newDay: boolean; near: boolean; wear: string; wearFrom: string; wearWho: string[] };
// The earlier picture that sets the place, and (when somebody in this scene isn't in that one) the latest picture that shows their clothes.
export function pickRefs(all: Shot[], epn: number, n: number, now: Shot, whoIn: (s: Shot) => string[]): Pick {
  const people = whoIn(now), past = all.filter((q) => q.picture_path && (q.episode < epn || (q.episode === epn && q.n < n)));
  const kind = (k: "same" | "near") => past.filter((q) => placeMatch(q.place, now.place) === k);
  const today = (l: Shot[]) => l.filter((q) => q.episode === epn), same = kind("same"), near = kind("near");
  const pool = today(same).length ? today(same) : same.length ? same : today(near).length ? today(near) : near, isNear = pool.length > 0 && pool[0] !== undefined && !same.includes(pool[0]);
  // A confessional is one spot and one outfit all season. Anywhere else, a new episode is a new day with new clothes.
  const newDay = pool.length > 0 && pool[0].episode !== epn && !/confession/i.test(String(now.place || ""));
  let best = -1, got: Shot | null = null;
  for (const q of pool) { const k = whoIn(q).filter((m) => people.includes(m)).length; if (k > best) { best = k; got = q; } }
  const dressed = new Set(got && !newDay ? whoIn(got).filter((m) => people.includes(m)) : []), left = people.filter((m) => !dressed.has(m));
  let wear: Shot | null = null;
  if (left.length && !NEW_CLOTHES.test(`${now.place || ""} ${now.action || ""} ${now.picture_prompt || ""}`))
    for (const q of today(past).sort((x, y) => y.n - x.n)) if (whoIn(q).some((m) => left.includes(m))) { wear = q; break; }
  return { path: got?.picture_path || "", from: got ? `${got.episode}-${got.n}` : "", shared: Math.max(best, 0), newDay, near: isNear,
    wear: wear?.picture_path || "", wearFrom: wear ? `${wear.episode}-${wear.n}` : "", wearWho: wear ? whoIn(wear).filter((m) => left.includes(m)) : [] };
}
// "Ann looks off camera toward EFUA": Efua is named, but she is not in the picture. (dreamcast has the same rule.)
export const offCamera = (t: string) => t.replace(/\b(?:toward|towards|at|to|facing)\s+[^,.;]{1,40}?\s+(?:who is )?off[- ](?:camera|screen)\b[^,.;]*/gi, "off camera").replace(/\boff[- ](?:camera|screen)\s+(?:toward|towards|at|to|facing)\s+[^,.;]*/gi, "off camera").replace(/(^|[.;]\s*)(?:\p{Lu}[\p{L}'-]*\s+){1,3}(?:remains |stays |is )?off[- ]?(?:camera|screen)\b[^.;]*/gu, "$1off camera"); // "Ann remains offscreen beside the aisle": she is not in the picture
// How close we are, in plain words. An empty wide shot of the room as a reference made everybody small and far away.
export function closeness(prompt: unknown): string {
  const k = (/^\s*SHOT:\s*([a-z][a-z -]*)/i.exec(String(prompt || "")) || [])[1]?.trim().toLowerCase() || "";
  if (/extreme/.test(k)) return "FRAMING: only the eyes and mouth, or the one thing named, fill the picture.";
  if (/close/.test(k)) return "FRAMING: head and shoulders fill the picture.";
  if (/medium|shoulder/.test(k)) return "FRAMING: the camera is near. People are cut at the waist or hips and their faces are large, never small full-length figures across a room.";
  return "";
}
// A name written on a box or a door is not a person in the picture ("a taped box marked MALIK").
export const unlabel = (t: string) => t.replace(/\b(marked|labell?ed|reading|that (?:says|reads)|addressed to|with the (?:name|word))\s+["'\u201c\u2018]?[\p{Lu}][\p{L}]*(?:\s+[\p{Lu}][\p{L}]*)?["'\u201d\u2019]?/gu, "$1");
// What somebody looks like in one short line, for the video maker: age, skin, hair, beard. No clothes and no beauty words.
// Without it, a camera moving in on a small face invented an older man with a gray mustache (Dec 25).
export function faceLine(name: string, look: string): string {
  const parts = String(look || "").replace(/\s+/g, " ").split(/(?<=[.;])\s+|,\s+/).map((x) => x.trim().replace(/[.;]+$/, "")).filter(Boolean);
  const want = /\b(\d0s|\d\d|teen|age|aged|young|old(er)?|skin|hair|braids?|locs|curls?|afro|bald|ponytail|bun|beard|mustache|moustache|stubble|goatee|clean-shaven|freckles|glasses|gr[ae]y|face)\b/i, wear = /\b(shirt|jacket|coat|suit|dress|trousers|pants|chinos|shoes|loafers|heels|outfit|style of|cardigan|jewelry|wears?|wearing|camera|picture|expression|makeup|blush|lashes)\b/i;
  const got: string[] = []; let n = 0;
  for (const p of parts) { if (!want.test(p) || wear.test(p) || n + p.length > 230) continue; got.push(p); n += p.length + 2; }
  if (!got.length) return "";
  const man = /\b(man|male|he|his)\b/i.test(look) && !/\bwoman\b/i.test(look), hairy = /\b(beard|bearded|mustache|moustache|stubble|goatee|facial hair)\b/i.test(look);
  return `${name}: ${got.join(", ")}${man && !hairy ? ", clean-shaven, no beard or mustache" : ""}.`;
}

// What somebody wears, in the scene's own words. If this scene forgot to say it, the last scene here that did still counts: same day, same clothes.
const GARMENT = /\b(shirt|blouse|top|tee|sweater|cardigan|hoodie|jacket|coat|blazer|suit|dress|gown|skirt|trousers|pants|chinos|jeans|leggings|shorts|outfit|uniform|scrubs|robe|apron|scarf|hat|kente|kaftan|vest|shoes|loafers|heels|boots|sneakers|sandals)\b/i;
export function dress(name: string, prompts: (string | null | undefined)[]): string {
  const f = String(name).trim().split(/\s+/)[0].replace(/[^\p{L}\p{N}'-]/gu, ""); if (!f) return "";
  for (const p of prompts) for (const re of [`\\b${f}\\b[^.;]{0,60}?\\b(?:wears?|wearing|is dressed in|dressed in)\\b([^.;]+)`, `\\b${f}\\b,? in ((?:a|an|her|his|the)\\b[^.;]+)`]) {
    const m = new RegExp(re, "iu").exec(String(p || "")); if (!m) continue;
    const w = m[1].split(/,?\s+(?:and\s+)?(?:stands?|standing|sits?|sitting|seated|holds?|holding|watch(?:es|ing)|fac(?:es|ing)|looks?|looking|speaks?|speaking|leans?|leaning|kneels?|kneeling|walks?|walking|turns?|turning|reach(?:es|ing)|near|beside|inside|behind|by the|at the|on the)\b/i)[0].replace(/^[\s,:]+|[\s,:]+$/g, "");
    if (GARMENT.test(w)) return w.slice(0, 260);
  }
  return "";
}
