// One real face per person (Dec 26 2026). A character made in ChatGPT had only a sheet, where the face is about 120 pixels wide, so every picture guessed the rest:
// Malik came out wider, heavier, younger and without his gray hair, and the picture check said he was fine.
// 1. Nobody goes into a realistic story picture without a close-up the member said yes to. 2. The check cuts the faces out and compares only those. 3. The studio decides, not the model.
type Row = Record<string, unknown>;
const t = (v: unknown, n = 160) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
export const names = (l: string[]) => l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`;

// Saved people in this scene who have no close-up yet. Somebody the studio has never saved is handled by the page (they need a character first).
// Only a cut-out or photo she said yes to counts. June's saved "face" was her first picture, sitting in a chair across the room, and she vanished from two scenes (Dec 26).
export const clearFace = (p?: string | null) => /\/(closeup|face)\//.test(String(p || ""));
export function noCloseUp(people: { name: string }[], chars: { name: string; face_path?: string | null }[] | null): string[] {
  return people.filter((c) => { const s = (chars || []).find((x) => x.name.trim().toLowerCase() === String(c.name).trim().toLowerCase()); return !!s && !clearFace(s.face_path); }).map((c) => c.name);
}

// ---------- Two faces side by side (Dec 26, later) ----------
// Asked about a whole scene, the model copied the same words into both halves of the form and passed three wrong Maliks. So the faces are cut out and compared on their own.
export const findAsk = (who: { name: string; look: string }[], one = false, shown = false) => `Find these people in the picture:\n${who.map((w) => `- ${w.name}: ${w.look || "no description"}`).join("\n")}\nFor each one, give the box around the HEAD (top of the hair to under the chin, ear to ear, or the back of the head) as whole numbers from 0 to 1000, where 0,0 is the top left corner and 1000,1000 the bottom right corner of the picture. ${shown ? "The close-ups show who is who. Go by the face, age and hair, NEVER by the clothes: people are sometimes drawn in somebody else's clothes. " : ""}${one ? "One head belongs to ONE person: never give the same head to two names. Somebody who is not in the picture at all is left out." : "If the picture is a row of frames, give the head in EVERY frame where the face can be seen."} "view": "front", "turned" (both eyes or most of the face), "side" or "back". "facing": "left", "right" (nose points toward that side of the image), "center" or "unknown".\nReply with ONLY this JSON: {"faces":[{"name":"","view":"","facing":"","box":[left,top,right,bottom]}]}`;
export type Found = { name: string; view: string; facing?: string; box: number[] };
function parse(text: string): Row | null { const i = text.indexOf("{"), j = text.lastIndexOf("}"); try { return i < 0 ? null : JSON.parse(text.slice(i, j + 1)); } catch { return null; } }
export function readFaces(text: string, who: string[], one = false): Found[] | null {
  const o = parse(text); if (!o || !Array.isArray(o.faces)) return null;
  const list = (o.faces as Row[]).map((f) => ({ name: who.find((n) => n.toLowerCase() === t(f.name).toLowerCase()) || "", view: t(f.view, 10).toLowerCase(), ...(/^(left|right|center|unknown)$/.test(t(f.facing)) ? { facing: t(f.facing) } : {}), box: (Array.isArray(f.box) ? f.box : []).map(Number) }))
    .filter((f) => f.name && f.box.length === 4 && f.box.every((v) => v >= 0 && v <= 1000) && f.box[2] - f.box[0] > 8 && f.box[3] - f.box[1] > 8).slice(0, 15);
  if (!one) return list;
  // One picture: one head per person and one person per head. Two names on one head means we only know the first.
  const over = (a: number[], b: number[]) => { const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]), s = (q: number[]) => (q[2] - q[0]) * (q[3] - q[1]); return w > 0 && h > 0 ? w * h / Math.min(s(a), s(b)) : 0; };
  const kept: Found[] = []; for (const f of list) if (!kept.some((k) => k.name === f.name || over(k.box, f.box) > .5)) kept.push(f);
  return kept;
}
// Is this cut-out really one clear face? A stray tap once sent a picture of Malik's shoes to the picture maker, and she would have paid for it.
export const FACE_IN = `Look at this picture. Is there ONE person's face in it, big and clear, seen from the front or three-quarter, whole from hair to chin? Reply with ONLY this JSON: {"face":"yes | no","people":0,"box":[left,top,right,bottom],"why":""}. "box" is around the head, whole numbers from 0 to 1000. "why" is empty when face is yes.`;
export function faceIn(text: string): boolean | null {
  const o = parse(text); if (!o || !o.face) return null; const b = (Array.isArray(o.box) ? o.box : []).map(Number);
  return /^yes/i.test(t(o.face)) && !(Number(o.people) > 1) && b.length === 4 && b[3] - b[1] >= 250;
}
// Said about somebody whose face we already found: it can't be right, so it is never shown. (It said Ann looked older AND that she wasn't there.)
const GONE = /\b(absent|missing|not (?:there|visible|present|shown|in (?:the|this|it))|isn't (?:there|visible|present|shown|in)|nowhere|doesn't appear)\b/i;
export const contradicts = (text: string, found: string[]) => GONE.test(text) && found.some((n) => { const f = n.trim().split(/\s+/)[0]; return new RegExp(`\\b${f.replace(/[^\p{L}\p{N}]/gu, "")}\\b(?:\\s+\\w+)?\\s+(?:is|isn't|was|does|doesn't|are|and)\\b[^.;]{0,30}${GONE.source}|\\b(?:no|without)\\s+${f.replace(/[^\p{L}\p{N}]/gu, "")}\\b`, "iu").test(text); });
// A board belongs to the specific approved close-up, never the previous version of a character.
// Three panels in order: three-quarter right, profile right, profile left.
export function angleBoard(c?: { face_path?: string | null; pack?: Record<string,string> | null } | null): string | null {
  const p = c?.pack?.facehold_board;
  return clearFace(c?.face_path) && typeof p === "string" && p.startsWith(c!.face_path + "-angles-") ? p : null;
}
export const HOLD_LOOK = "Preserve the approved head exactly: face shape and age, hairline, hair length (top, sides and back), density, curl/coil texture, and both amount and placement of gray. Never add length, volume, curls, gray or signs of age. The approved reference wins over earlier scene images and generic descriptions.";
export const COMPARE = `Two photographs of a head, LEFT is the approved person and RIGHT is the new picture. Describe each independently before comparing. A lookalike with a similar face but different hair is NOT a continuity match. Compare the visible hairline, length on top/sides/back, texture and gray distribution, not just presence of gray. Account for lighting, expression, perspective and angle; never guess concealed features. Use unknown if unclear.
Reply with ONLY JSON: {"left":{"age":0,"gray":"none | a little | a lot | unknown","gray_location":"none | temples only | sides | widespread | unknown","hair_length":"bald | shaved | close cropped | short | medium | long | unknown","hair_texture":"none | straight | wavy | loose curls | tight curls | tight coils | unknown","face":"length, width, cheeks","weight":"slim | medium | heavy or muscular | unknown"},"right":{"age":0,"gray":"none | a little | a lot | unknown","gray_location":"none | temples only | sides | widespread | unknown","hair_length":"bald | shaved | close cropped | short | medium | long | unknown","hair_texture":"none | straight | wavy | loose curls | tight curls | tight coils | unknown","face":"","weight":"slim | medium | heavy or muscular | unknown"},"same_person":0,"why":"one plain sentence about visible changes on RIGHT"}
"same_person" is 0 to 100: confidence of the same person at the same age and weight; 50 when unsure. Matching hair alone is not enough. Use the exact listed categories.`;
export type Verdict = { name: string; match: "yes" | "ask" | "no" | "unseen"; text: string; points: number; score: number; saw?: string };
export function compared(text: string, name: string): Verdict {
  const o = parse(text), l = (o?.left || {}) as Row, r = (o?.right || {}) as Row, score = Number(o?.same_person);
  if (!o || !o.left || !o.right || o.same_person == null || !Number.isFinite(score) || score < 0 || score > 100) return { name, match: "unseen", text: "", points: 0, score: -1 };
  // Read live on 20 pairs, twice each (Dec 26). One step apart (straight/wavy, short/close cropped) is how the same person reads in another light: it flagged Ann and June in every picture.
  // Real drift showed as gray that came or went or spread, hair two steps longer, or years added. Small steps count once, together.
  const GRAY = ["none","a little","a lot"], LEN = ["bald","shaved","close cropped","short","medium","long"], TEX = ["straight","wavy","loose curls","tight curls","tight coils"], W = ["slim","medium","heavy or muscular"];
  const at = (q: Row, k: string, list: string[]) => list.indexOf(t(q[k]).toLowerCase()), step = (k: string, list: string[]) => { const a = at(l,k,list), b = at(r,k,list); return a < 0 || b < 0 ? -1 : Math.abs(a-b); };
  const gray = step("gray",GRAY), len = step("hair_length",LEN), tex = step("hair_texture",TEX), wt = step("weight",W), age = (q: Row) => Number(q.age), ages = age(l)>0 && age(r)>0 && age(l)<120 && age(r)<120;
  const moved = gray === 0 && at(l,"gray",GRAY) > 0 && t(l.gray_location).toLowerCase() !== t(r.gray_location).toLowerCase() && /widespread/i.test(t(l.gray_location)+t(r.gray_location));
  const older = ages && Math.abs(age(l)-age(r)) >= 8;
  const big = [gray > 0 && (at(r,"gray",GRAY) > at(l,"gray",GRAY) ? "more gray hair" : "less gray hair"), len > 1 && (at(r,"hair_length",LEN) > at(l,"hair_length",LEN) ? "longer hair" : "shorter hair"), tex > 2 && "a different hair texture", wt > 1 && "a different build", older && (age(r) < age(l) ? "looks younger" : "looks older")].filter(Boolean) as string[];
  const small = [len === 1 && "hair length", tex > 0 && tex < 3 && "hair texture", moved && "where the gray is", wt === 1 && "face or build"].filter(Boolean) as string[];
  const unknown = gray < 0 || len < 0 || !ages;
  const row = (q: Row) => ["gray","gray_location","hair_length","hair_texture","weight","age"].map(k => t(q[k], 24)).join("/"), saw = `${row(l)} > ${row(r)}`;
  const points = big.length*2 + (small.length ? 1 : 0) + (score < 50 ? 2 : score < 70 ? 1 : 0), out = { name, points, score, saw };
  const why = big.length ? names(big) : score < 70 ? "the face match is uncertain" : unknown ? "some features are not clear enough to compare" : `${names(small)} may have changed`;
  return points >= 3 ? { ...out, match:"no", text:`${name} doesn't look like the real one: ${why}.` } : points === 2 || unknown || score < 70 ? { ...out, match:"ask", text:`Look closely at ${name}: ${why}.` } : { ...out, match:"yes", text:"" };
}
// Never allow a later, more optimistic sample to erase an earlier mismatch.
export function worstMatch(a: Verdict["match"], b: Verdict["match"]): Verdict["match"] {
  const rank = { yes:0, unseen:1, ask:2, no:3 }; return rank[a]>=rank[b]?a:b;
}
export function reviewCurrent(path: unknown, version: unknown, review: unknown): boolean {
  const r = review as Row | null;
  return typeof path==="string" && !!path && typeof version==="string" && !!version && r?.path===path && r?.version===version && r?.approved===true;
}

// Who still needs her own look before a clip is paid for (Dec 26). Only a check of THIS picture that said yes to that very person lets her skip the extra tick.
export type Look = { name: string; why: "unchecked" | "unsure" | "no"; text: string };
export function needsLook(check: unknown, path: unknown, people: string[]): Look[] {
  const c = (check || {}) as Row, same = (a: unknown, b: string) => t(a).toLowerCase() === t(b).toLowerCase();
  const fresh = !!path && c.path === path, seen = fresh && Array.isArray(c.samples) ? c.samples as Row[] : [], said = fresh && Array.isArray(c.problems) ? c.problems as Row[] : [];
  return people.flatMap((name): Look[] => {
    const mine = seen.filter((q) => same(q.name, name)), gone = said.find((q) => t(q.text).toLowerCase() === `${name} isn't in this picture.`.toLowerCase()), bad = mine.find((q) => q.match === "no");
    if (gone || bad) return [{ name, why: "no", text: t((gone || bad)!.text) }];
    if (!mine.length || mine.every((q) => q.match === "unseen" || q.ok === false)) return [{ name, why: "unchecked", text: `${name} hasn't been checked in this picture.` }];
    const ask = mine.find((q) => q.match !== "yes" || q.ok === false);
    return ask ? [{ name, why: "unsure", text: t(ask.text) || `The check isn't sure about ${name}.` }] : [];
  });
}
export const lookedAt = (need: Look[], review: unknown): Look[] => { const l = (review as Row | null)?.people, yes = (Array.isArray(l) ? l : []).map((x) => t(x).toLowerCase()); return need.filter((q) => !yes.includes(t(q.name).toLowerCase())); };
// Fix character appearance: one head, cut out and enlarged, with the approved close-up beside it. The page puts back only the part she picked.
// The saved side views are NOT sent: Malik's had almost none of his gray, and the scenes copied them.
export const fixPrompt = (name: string, part: "hair" | "face" | "both") => `Edit the FIRST picture. The SECOND picture is the approved close-up of ${name} and is the final word on how ${name} looks.

Change only ${name}'s ${part === "hair" ? "hair" : part === "face" ? "face" : "hair and face"} so it clearly matches the approved close-up: ${part === "face" ? "same face shape, jaw, cheeks, eyes, brows, nose, lips, skin tone, lines and marks, same age and build" : "same hairline, same length on top, sides and back, same texture, same color, and the same amount of gray in the same places (none if there is none)"}${part === "both" ? ", and the same face shape, eyes, nose, lips, skin tone, lines and age" : ""}. The camera sees ${name} from another angle here, so carry the same look around the head naturally.${part === "face" ? "" : " Any gray must still show in this light. Do not make the hair fuller, longer or neater than in the close-up."} Light it with the light that is already in the first picture. Do not beautify, smooth the skin or make anyone younger.

Keep everything else exactly as it is: head size and position, the way ${name} is turned, where ${name} looks, expression, mouth, ${part === "hair" ? "face, " : part === "face" ? "hair, " : ""}jewelry, clothes, other people, background and lighting. Never copy the clothes, pose or background of the close-up. Do not zoom, crop or move anything.

One square picture framed exactly like the first. No text, logos or watermarks.`;
