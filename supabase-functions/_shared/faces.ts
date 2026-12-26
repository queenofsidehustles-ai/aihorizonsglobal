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
export const findAsk = (who: { name: string; look: string }[], one = false, shown = false) => `Find these people in the picture:\n${who.map((w) => `- ${w.name}: ${w.look || "no description"}`).join("\n")}\nFor each one, give the box around the HEAD (top of the hair to under the chin, ear to ear, or the back of the head) as whole numbers from 0 to 1000, where 0,0 is the top left corner and 1000,1000 the bottom right corner of the picture. ${shown ? "The close-ups show who is who. Go by the face, age and hair, NEVER by the clothes: people are sometimes drawn in somebody else's clothes. " : ""}${one ? "One head belongs to ONE person: never give the same head to two names. Somebody who is not in the picture at all is left out." : "If the picture is a row of frames, give the head in EVERY frame where the face can be seen."} "view": "front", "turned" (both eyes or most of the face), "side" or "back".\nReply with ONLY this JSON: {"faces":[{"name":"","view":"","box":[left,top,right,bottom]}]}`;
export type Found = { name: string; view: string; box: number[] };
function parse(text: string): Row | null { const i = text.indexOf("{"), j = text.lastIndexOf("}"); try { return i < 0 ? null : JSON.parse(text.slice(i, j + 1)); } catch { return null; } }
export function readFaces(text: string, who: string[], one = false): Found[] | null {
  const o = parse(text); if (!o || !Array.isArray(o.faces)) return null;
  const list = (o.faces as Row[]).map((f) => ({ name: who.find((n) => n.toLowerCase() === t(f.name).toLowerCase()) || "", view: t(f.view, 10).toLowerCase(), box: (Array.isArray(f.box) ? f.box : []).map(Number) }))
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
export const COMPARE = `Two photographs of a head, LEFT and RIGHT, shown at the same size. A casting office needs to know if an audience would believe this is one person, or a lookalike who was swapped in. In most of these pairs someone WAS swapped in for a lookalike with the same skin tone and haircut, so matching skin and hair proves nothing.
First describe LEFT alone, then RIGHT alone, from what you really see, without copying words from one to the other. Then compare. Ignore light, color, sharpness, feeling, an open mouth, clothes and how the head is turned.
Reply with ONLY this JSON: {"left":{"age":0,"gray":"none | a little | a lot","face":"length, width, cheeks","jaw_and_neck":"","brow_and_eyes":"","nose_and_lips":"","weight":"slim | medium | heavy or muscular"},"right":{"age":0,"gray":"none | a little | a lot","face":"length, width, cheeks","jaw_and_neck":"","brow_and_eyes":"","nose_and_lips":"","weight":"slim | medium | heavy or muscular"},"differences":["the clearest first, each under 10 words, about RIGHT compared with LEFT"],"same_person":0,"why":"one plain sentence under 14 words about what changed on RIGHT, like: his face is wider and the gray hair is gone"}
"same_person" is 0 to 100: how sure you are that it is one person at the same age and weight. 50 means you can't tell.`;
// Tried live on 9 pictures and 3 true matches, twice. Its overall score jumps around (the same pair got 25, then 78), but "gray hair" and "how heavy the face is"
// were right every time: they flagged all four wrong Maliks both times and never a true match. So those facts count most, and one weak sign alone says nothing.
export type Verdict = { name: string; match: "yes" | "ask" | "no" | "unseen"; text: string; points: number; score: number };
export function compared(text: string, name: string): Verdict {
  const o = parse(text), l = (o?.left || {}) as Row, r = (o?.right || {}) as Row, score = Number(o?.same_person); if (!o || !o.left || !o.right || !Number.isFinite(score)) return { name, match: "unseen", text: "", points: 0, score: -1 };
  const gray = (q: Row) => /^none/i.test(t(q.gray)) ? 0 : /^a (little|lot)/i.test(t(q.gray)) ? 1 : -1, heavy = (q: Row) => { const w = t(q.weight).toLowerCase(); return !w ? 0 : /heavy|muscular/.test(w) ? 3 : /slim/.test(w) ? 1 : 2; }, age = (q: Row) => Number(q.age) || 0;
  const g = gray(l) >= 0 && gray(r) >= 0 && gray(l) !== gray(r), w = heavy(l) > 0 && heavy(r) > 0 && heavy(l) !== heavy(r), y = age(l) && age(r) && Math.abs(age(l) - age(r)) >= 8;
  const points = (g ? 2 : 0) + (w ? 2 : 0) + (y ? 2 : 0) + (score < 50 ? 2 : score < 70 ? 1 : 0);
  const says = [w && (heavy(r) > heavy(l) ? "the face looks heavier or wider" : "the face looks slimmer"), g && (gray(r) ? "there is gray hair that isn't on the real one" : "the gray hair is gone"), y && (age(r) < age(l) ? "looks younger" : "looks older")].filter(Boolean) as string[];
  const why = says.length ? `${names(says)}.` : t(o.why).replace(/\b(on|in) (the )?RIGHT\b/gi, "here").replace(/\b(the )?RIGHT\b/gi, "this one").replace(/\b(the )?LEFT\b/gi, "the real one");
  return points >= 3 ? { name, match: "no", text: `${name} doesn't look like the real one: ${why}`, points, score } : points === 2 ? { name, match: "ask", text: `Look closely at ${name}: ${why}`, points, score } : { name, match: "yes", text: "", points, score };
}
