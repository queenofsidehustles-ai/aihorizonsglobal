// One real face per person (Dec 26 2026). A character made in ChatGPT had only a sheet, where the face is about 120 pixels wide, so every picture guessed the rest:
// Malik came out wider, heavier, younger and without his gray hair, and the picture check said he was fine.
// 1. Nobody goes into a realistic story picture without a close-up the member said yes to. 2. The check fills in a form, feature by feature. 3. The studio decides, not the model.
type Row = Record<string, unknown>;
const t = (v: unknown, n = 160) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
export const names = (l: string[]) => l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`;

// Saved people in this scene who have no close-up yet. Somebody the studio has never saved is handled by the page (they need a character first).
export function noCloseUp(people: { name: string }[], chars: { name: string; face_path?: string | null }[] | null): string[] {
  return people.filter((c) => { const s = (chars || []).find((x) => x.name.trim().toLowerCase() === String(c.name).trim().toLowerCase()); return !!s && !s.face_path; }).map((c) => c.name);
}

export const FACE_RULES = `The picture maker very often draws SOMEBODY ELSE who only looks similar: same skin, same haircut, another person. Your job is to catch that, so start from "this may be somebody else" and look for what is different.
Judge bone structure like someone comparing two passport photos: how long and how wide the face is, how heavy the jaw and cheeks are, how thick the neck is, the shape of the eyes, nose and lips. The CLOSE-UP is the truth; use the SHEET for the build, and for everything when there is no close-up.
Light, feeling, makeup, a turned head, a hat, a new hairstyle the scene asks for, and clothes are NOT differences. A slim long face that became wide, a lean neck that became thick, or gray hair that is gone ARE differences, even when everything else matches.`;
// Per person. "now" = the picture being checked, "real" = the close-up and sheet.
export const FACE_FORM = `{"name":"","seen":"clear | side | far | hidden | missing","now":{"age":0,"gray":"none | a little | a lot","face":"","neck_and_build":"","beard":"","skin":"","hair":""},"real":{"age":0,"gray":"none | a little | a lot","face":"","neck_and_build":"","beard":"","skin":"","hair":""},"face_shape":"same | slightly | different","jaw_and_cheeks":"same | slightly | different","build":"same | slightly | different","eyes_nose_lips":"same | slightly | different","skin_tone":"same | slightly | different","hair_texture":"same | slightly | different","beard":"same | slightly | different","why":""}`;
export const FACE_HOW = `"seen" is "hidden" when the face can't be seen (back of the head), "far" when it is too small to judge, "missing" when the person should be there and isn't. Fill in "now" from the picture being checked BEFORE you look at "real". "slightly" = you can see it when they are side by side; "different" = anyone would notice. "why": one short plain sentence under 15 words saying what changed, like "Malik's face is wider and his gray hair is gone." Use the name, never guess he or she.`;

export type Verdict = { name: string; match: "yes" | "no" | "missing" | "unseen"; text: string };
const BITS: [string, string][] = [["face_shape", "a different face shape"], ["jaw_and_cheeks", "a heavier or lighter jaw"], ["build", "a different build"], ["eyes_nose_lips", "different eyes, nose or lips"], ["skin_tone", "a different skin tone"], ["hair_texture", "different hair"], ["beard", "a different beard"]];
export function faceVerdict(q: Row, name: string): Verdict {
  const v = (k: string) => t(q[k], 20).toLowerCase(), seen = v("seen"), now = (q.now || {}) as Row, real = (q.real || {}) as Row;
  if (/^missing/.test(seen)) return { name, match: "missing", text: t(q.why) || `${name} isn't in the picture.` };
  if (/^hidden/.test(seen)) return { name, match: "unseen", text: "" };
  const far = /^far/.test(seen), off = BITS.filter(([k]) => /^different/.test(v(k))), bit = BITS.filter(([k]) => /^slight/.test(v(k)));
  const a = Number(now.age), b = Number(real.age), aged = a > 0 && b > 0 && Math.abs(a - b) >= 8 ? (a < b ? "younger" : "older") : "";
  const g = (o: Row) => /^none/i.test(t(o.gray)) ? 0 : /^a (little|lot)/i.test(t(o.gray)) ? (/lot/i.test(t(o.gray)) ? 2 : 1) : -1, ga = g(now), gb = g(real);
  const gray = !far && ga >= 0 && gb >= 0 && ga !== gb && (ga === 0 || gb === 0) ? (ga === 0 ? "no gray hair" : "gray hair that wasn't there") : "";
  // One thing anyone would notice is enough. So are two small ones together: that is how a lookalike passes.
  if (!off.length && !aged && !gray && (far || bit.length < 2)) return { name, match: "yes", text: "" };
  const list = [aged && `looks ${aged}`, gray && `has ${gray}`, (off.length ? off : bit).length && `has ${names((off.length ? off : bit).slice(0, 2).map(([, w]) => w))}`].filter(Boolean) as string[];
  return { name, match: "no", text: t(q.why) || `${name} ${names(list)}.` };
}

// ---------- Two faces side by side (Dec 26, later) ----------
// Asked about a whole scene, the model copied the same words into both halves of the form and passed three wrong Maliks. So the faces are cut out and compared on their own.
export const findAsk = (who: { name: string; look: string }[]) => `Find these people in the picture:\n${who.map((w) => `- ${w.name}: ${w.look || "no description"}`).join("\n")}\nFor each one, give the box around the HEAD (top of the hair to under the chin, ear to ear) as whole numbers from 0 to 1000, where 0,0 is the top left corner and 1000,1000 the bottom right corner of the picture. If the picture is a row of frames, give the head in EVERY frame where the face can be seen. "view": "front", "turned" (both eyes or most of the face), "side" or "back".\nReply with ONLY this JSON: {"faces":[{"name":"","view":"","box":[left,top,right,bottom]}]}`;
export type Found = { name: string; view: string; box: number[] };
function parse(text: string): Row | null { const i = text.indexOf("{"), j = text.lastIndexOf("}"); try { return i < 0 ? null : JSON.parse(text.slice(i, j + 1)); } catch { return null; } }
export function readFaces(text: string, who: string[]): Found[] | null {
  const o = parse(text); if (!o || !Array.isArray(o.faces)) return null;
  return (o.faces as Row[]).map((f) => ({ name: who.find((n) => n.toLowerCase() === t(f.name).toLowerCase()) || "", view: t(f.view, 10).toLowerCase(), box: (Array.isArray(f.box) ? f.box : []).map(Number) }))
    .filter((f) => f.name && f.box.length === 4 && f.box.every((v) => v >= 0 && v <= 1000) && f.box[2] - f.box[0] > 8 && f.box[3] - f.box[1] > 8).slice(0, 15);
}
export const COMPARE = `Two photographs of a head, LEFT and RIGHT, shown at the same size. A casting office needs to know if an audience would believe this is one person, or a lookalike who was swapped in. In most of these pairs someone WAS swapped in for a lookalike with the same skin tone and haircut, so matching skin and hair proves nothing.
First describe LEFT alone, then RIGHT alone, from what you really see, without copying words from one to the other. Then compare. Ignore light, color, sharpness, feeling, an open mouth, clothes and how the head is turned.
Reply with ONLY this JSON: {"left":{"age":0,"gray":"none | a little | a lot","face":"length, width, cheeks","jaw_and_neck":"","brow_and_eyes":"","nose_and_lips":"","weight":"slim | medium | heavy or muscular"},"right":{"age":0,"gray":"none | a little | a lot","face":"length, width, cheeks","jaw_and_neck":"","brow_and_eyes":"","nose_and_lips":"","weight":"slim | medium | heavy or muscular"},"differences":["the clearest first, each under 10 words, about RIGHT compared with LEFT"],"same_person":0,"why":"one plain sentence under 14 words about what changed on RIGHT, like: his face is wider and the gray hair is gone"}
"same_person" is 0 to 100: how sure you are that it is one person at the same age and weight. 50 means you can't tell.`;
export function compared(text: string, name: string): Verdict & { score: number; raw: Row | null } {
  const o = parse(text); if (!o) return { name, match: "unseen", text: "", score: -1, raw: null };
  return { name, match: "yes", text: t(o.why), score: Number(o.same_person), raw: o };
}
