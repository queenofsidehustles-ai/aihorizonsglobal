// Clips with several people (microdrama, Dec 27 2026). What the "Table for Six" test taught us:
// Nova was filmed in clip 3 without being in its opening picture and came out with half of Zara's hair; Zara took Marjorie's chair in clip 2.
// 1. At most three main people in one clip. 2. Everybody in the clip is really in its opening picture. 3. The seats are read from the picture and
// written into the directions. 4. The finished clip is looked at, person by person. The studio decides, never the model.
type Row = Record<string, unknown>;
export const MAX_PEOPLE = 3;
const t = (v: unknown, n = 200) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const same = (a: unknown, b: string) => t(a).toLowerCase() === b.toLowerCase();
export const names = (l: string[]) => l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`;
function parse(text: string): Row | null { const i = text.indexOf("{"), j = text.lastIndexOf("}"); try { return i < 0 ? null : JSON.parse(text.slice(i, j + 1)); } catch { return null; } }

export const tooMany = (who: string[], n: number) => who.length > MAX_PEOPLE
  ? `Scene ${n} has ${who.length} main people in one clip: ${names(who)}. With more than ${MAX_PEOPLE}, faces start to mix. Split it into two scenes. Nothing was filmed or charged.` : "";
// The clip's own length, from its directions ("photorealistic family drama, 8 seconds, two shots"). The page and the server must agree, so the price is right.
export function clipSecs(film: unknown, or = 15): number { const m = /\b(\d{1,2}) seconds\b/i.exec(String(film || "")), s = m ? Number(m[1]) : or; return Math.max(4, Math.min(15, s)); }

// ---------- Before filming: read the opening picture ----------
export const planAsk = (who: string[], film: string, requiredProps?: string[]) => `The FIRST picture is the opening shot of a video clip. The others are close-ups of the people who must be in it: ${names(who)}.
Read ONLY what the first picture really shows. The directions below are a wish, not a fact: never say somebody or something is there because the directions name it.

DIRECTIONS: ${t(film, 3000)}

Work in this order. First "seen": every person in the first picture, left to right, exactly as drawn, before thinking about names. Then compare EACH of them with EVERY close-up, hair first (braids are not loose curls, gray is not black), then skin, age and face, and only then write "is": the one name that fits, or "nobody". Two names never share one person. One of the expected people is often missing, so "nobody" and "no" are normal answers.
Reply with ONLY this JSON: {"seen":[{"spot":"","hair":"","age":"","wears":"","is":""}],"people":[{"name":"","there":"yes | no | unsure","spot":"","wears":""}],"others":[{"who":"","spot":""}],"empty":[""],"props":[{"thing":"","there":"yes | different | no","looks":""}]}
people: each of ${names(who)}, once. "there" is no when that person cannot be found by face, hair and age. "spot" = where they are, in a few words: which side of the picture, sitting or standing, next to whom. "wears" = clothes and colors as drawn.
others: anybody else you can see, by looks ("bearded man in a green sweater"), with their spot.
empty: chairs or places clearly empty and noticeable, in a few words. Usually [].
props: ${requiredProps ? "the named opening objects listed below (at most 5)" : "up to 4 objects the DIRECTIONS say somebody holds, uses or shows"}. "different" when another kind of that object is there (a china plate, not a paper plate). "looks" = how it really looks in the picture.${requiredProps ? `\nStrict Microdrama check: list every visible person in seen, including unnamed extras. Describe each named person's position and clothes. In props report EXACTLY these opening objects (even if absent): ${JSON.stringify(requiredProps)}. Use each exact name and yes, no, different or unsure. Do not invent visible details. If uncertain, say so.` : ""}`;
export type Plan = { missing: string[]; unsure: string[]; seats: { name: string; spot: string; wears: string }[]; others: { who: string; spot: string }[]; empty: string[]; props: { thing: string; there: string; looks: string }[] };
export function readPlan(text: string, who: string[], requiredProps?: string[]): Plan | null {
  const o = parse(text); if (!o || !Array.isArray(o.people)) return null;
  const list = o.people as Row[], arr = (v: unknown) => (Array.isArray(v) ? v : []) as Row[], missing: string[] = [], unsure: string[] = [], seats: Plan["seats"] = [];
  const seen = arr(o.seen);
  if(requiredProps){
    const props=arr(o.props), confirmed=seen.map(q=>t(q?.is).toLowerCase());
    if(!Array.isArray(o.seen)||!Array.isArray(o.others)||!Array.isArray(o.props)||seen.length!==who.length||new Set(confirmed).size!==who.length||confirmed.some(n=>!who.some(w=>w.toLowerCase()===n))||arr(o.others).length) return null;
    if(list.length!==who.length||who.some(n=>list.filter(q=>same(q?.name,n)).length!==1)||list.some(q=>!t(q?.spot)||!t(q?.wears)))return null;
    if(props.length!==requiredProps.length||requiredProps.some(n=>props.filter(q=>same(q?.thing,n)).length!==1)||props.some(q=>!/^yes$/i.test(t(q?.there))||!t(q?.looks)))return null;
  }
  // who each drawn person is decides; the yes/no list alone once said Nova was there and Zara wasn't, the wrong way round
  for (const n of who) { const p = list.find((q) => same(q?.name, n)); // somebody the answer leaves out was not found
    if (!p || /^no$/i.test(t(p.there)) || (seen.length && !seen.some((q) => same(q?.is, n)))) missing.push(n); else { if (!/^yes$/i.test(t(p.there))) unsure.push(n); seats.push({ name: n, spot: t(p.spot, 140), wears: t(p.wears, 160) }); } }
  return { missing, unsure, seats, others: arr(o.others).map((q) => ({ who: t(q?.who, 100), spot: t(q?.spot, 100) })).filter((q) => q.who).slice(0, 4),
    empty: (Array.isArray(o.empty) ? o.empty : []).map((q) => t(q, 100)).filter(Boolean).slice(0, 3),
    props: arr(o.props).map((q) => ({ thing: t(q?.thing, 80), there: t(q?.there, 12).toLowerCase(), looks: t(q?.looks, 100) })).filter((q) => q.thing).slice(0, requiredProps ? 5 : 4) };
}
export function planStop(p: Plan, n: number): string {
  const no = [...p.missing, ...p.unsure]; if (!no.length) return "";
  return `${names(no)} ${no.length > 1 ? "don't" : "doesn't"} seem to be in scene ${n}'s picture. Somebody the video maker only knows from a sheet can come out with the wrong hair or face. Make the picture again with ${no.length > 1 ? "them" : `${no[0]}`} in it, or take ${no.length > 1 ? "them" : `${no[0]}`} out of this scene. Nothing was filmed or charged.`;
}
export const propNotes = (p: Plan) => p.props.filter((q) => q.there === "different" || q.there === "no").map((q) => q.there === "different" ? `The picture shows ${q.looks || "a different one"} instead of ${q.thing}.` : `${q.thing} isn't in the picture, so the video maker has to invent it.`);
export function seating(p: Plan): string {
  return `WHERE EVERYBODY IS (from image 1, true in every shot, nobody swaps or takes another person's place): ${p.seats.map((s) => `${s.name}: ${s.spot}, wearing ${s.wears}`).join(". ")}.${p.others.length ? ` Also there: ${p.others.map((o) => `${o.who}, ${o.spot}`).join("; ")}.` : ""}${p.empty.length ? ` Empty: ${p.empty.join("; ")}. Keep it empty or out of frame.` : ""} When the camera cuts closer, the same person is still in the same place.`;
}

// ---------- After filming: look at the clip ----------
export const clipAsk = (who: string[], film: string, strict=false) => `You check a finished video clip for a drama series. The strips are frames in time order; the number under each frame is its second. After them come close-ups of the real people: ${names(who)}. The last picture is the clip's opening shot.
Video makers often change a person partway: other hair (half braids, half curls), lighter or darker skin, another face, another person's hair, other clothes. Do NOT assume anyone is right because of where they stand or what the directions say.

DIRECTIONS: ${t(film, 2500)}

For each person go through EVERY frame they are in. First write what you really see: hair (style and texture on BOTH sides of the head), skin tone, clothes. Then compare with the close-up (face, hair, skin) and the opening shot (clothes, place).
Reply with ONLY this JSON: {"people":[{"name":"","frames":[{"at":0,"hair":"","clothes":""}],"match":"yes | unsure | no | unseen","at":0,"why":""}],"swaps":[{"at":0,"why":""}],"extra":[{"at":0,"why":""}]}
match "no" = in at least one clear frame the hair, face, skin or clothes are plainly not the same person or outfit; "at" is that second. Expression, tears, light, blur, angle and a hidden or small face are not reasons for "no". "unseen" = never clearly shown.
swaps: somebody sits or stands in another person's place compared with the opening shot. extra: a person who is not in the opening shot and not in the DIRECTIONS.
Each why is one plain sentence under 16 words for a non-technical person, with the name. Say "no" only when you are sure. Empty lists are normal.${strict ? `\nLook hard for DOUBLES: in every single frame count how many times each person appears. The same person twice in one frame (a big close-up with the same woman standing behind it, a ghost, a twin, one picture laid over another) goes in "extra" with its second, even if it lasts one frame. It is the worst mistake there is.\nFor Microdrama also return "quality_checked": true only if the visible frames permit assessment of scenery, appearance, motion and objects. Return "quality": [{"at":0,"why":""}] with any clearly visible waxy skin, plastic food, CGI-like scenery, distorted anatomy, implausible hand contact, disappearing props, or broken visual continuity. Do not claim to hear the sound or see movement between sampled frames. If uncertain, say so by setting quality_checked false. Include actual inspected frame evidence for each person.` : ""}`;
export type ClipCheck = { good: boolean; problems: { kind: string; at: number; text: string }[]; checked: string[]; unseen: string[] };
export function readClip(text: string, who: string[], secs = 15, strict=false): ClipCheck | null {
  const o = parse(text); if (!o || !Array.isArray(o.people)) return null;
  const list = o.people as Row[], at = (v: unknown) => Math.max(0, Math.min(secs, Math.round(Number(v) || 0))), problems: ClipCheck["problems"] = [], checked: string[] = [], unseen: string[] = [];
  for (const n of who) { const p = list.find((q) => same(q?.name, n)), m = t(p?.match).toLowerCase();
    if (!p || !/^(yes|no|unsure)$/.test(m) || (strict && (m==="unsure" || (m==="yes" && (!Array.isArray(p.frames)||!p.frames.length))))) { unseen.push(n); continue; }
    checked.push(n); if (m === "no") problems.push({ kind: "face", at: at(p.at), text: t(p.why, 160) || `${n} changes partway.` }); }
  for (const k of ["swaps", "extra"]) for (const q of (Array.isArray(o[k]) ? o[k] as Row[] : []).slice(0, 2)) if (t(q?.why)) problems.push({ kind: k === "swaps" ? "place" : "extra", at: at(q.at), text: t(q.why, 160) });
  if(strict){
    if(o.quality_checked!==true||!Array.isArray(o.quality)) problems.push({kind:"review",at:0,text:"The visual quality check was inconclusive. Watch this clip yourself."});
    else for(const q of (o.quality as Row[]).slice(0,5))if(t(q?.why))problems.push({kind:"quality",at:at(q.at),text:t(q.why,160)});
  }
  return { good: !problems.length && !unseen.length, problems, checked, unseen };
}

// Who starts the clip, asked on its own (the big check said "fine" while Zara sat in Marjorie's chair). The model only lists faces; the code compares the lists.
export const startAsk = (who: string[]) => `Two pictures from the same scene: A = OPENING PICTURE, B = STRIP 1, and in B look ONLY at the first frame on the left. The close-ups show who is who: ${names(who)}.
Go by face, hair and age, never by the seat. Sometimes a different person sits in the same chair in B, so look at A and B separately.
Reply with ONLY this JSON: {"a":[{"name":"","spot":"","hair":"","clothes":""}],"b":[{"name":"","spot":"","hair":"","clothes":""}]}
List every person you can see in each. "name" is one of ${names(who)}, or "other". "spot" is left, middle or right, and front or back.`;
export function startSwaps(text: string, who: string[]): ClipCheck["problems"] {
  const o = parse(text); if (!o || !Array.isArray(o.a) || !Array.isArray(o.b) || !o.a.length || !o.b.length) return [];
  const set = (l: unknown) => who.filter((n) => (l as Row[]).some((q) => same(q?.name, n))), a = set(o.a), b = set(o.b), came = b.filter((n) => !a.includes(n)), went = a.filter((n) => !b.includes(n));
  if (came.length && went.length) return [{ kind: "place", at: 0, text: `${names(came)} ${came.length > 1 ? "are" : "is"} there at the start instead of ${names(went)}.` }];
  return came.length ? [{ kind: "place", at: 0, text: `${names(came)} ${came.length > 1 ? "aren't" : "isn't"} in the opening picture but ${came.length > 1 ? "are" : "is"} there at the start.` }] : [];
}

// The same person twice in one frame, asked on its own (the big check said "fine" to two Anns, Dec 30). The model only lists who it sees; the code counts.
export const doubleAsk = (who: string[]) => `These strips are frames from one video, in time order. The number under each frame is its second. The close-ups show who is who: ${names(who)}.
Take the frames ONE AT A TIME. Each frame is its own picture; never mix it with the frame beside it. In each frame list EVERY human figure: the big one in front, small ones behind, half hidden ones, faint or see-through ones, only a back or a body. Look behind and beside any big face: is there a second body or face there?
Name each figure by face, hair and clothes. If two figures in one frame are the same person, list that person TWICE. That happens when a video maker makes a mistake, and it is exactly what we are looking for. Do not tidy it up and do not assume each person is there once.
Reply with ONLY this JSON, one entry for every frame: {"frames":[{"at":2.2,"seen":["Name | big, front middle","Name | small, behind left"]}]}
Name is one of ${names(who)}, or "other".`;
export function doubles(text: string, who: string[], frames: number): ClipCheck["problems"] {
  const o = parse(text), l = Array.isArray(o?.frames) ? o!.frames as Row[] : [], hits = new Map<string, number>();
  for (const f of l) { const seen = (Array.isArray(f?.seen) ? f.seen as unknown[] : []).map((x) => String(x || "").split("|")[0]); for (const n of who) if (seen.filter((x) => same(x, n)).length > 1 && !hits.has(n)) hits.set(n, Math.max(0, Number(f.at) || 0)); }
  if (hits.size) return [...hits].map(([n, at]) => ({ kind: "double", at: Math.round(at), text: `${n} seems to be there twice in the same picture. Watch this part closely.` }));
  return l.length < frames * 0.7 ? [{ kind: "review", at: 0, text: "We couldn't check every part for the same person showing up twice. Watch for that yourself." }] : [];
}

// Strict Microdrama-only comparison: an incomplete response is not a pass.
// The first sampled video frame may be slightly after time zero, so this is a
// review flag, not proof of a generation failure or a reason to remake it.
export function openingComparison(text: string, who: string[]): ClipCheck["problems"] {
  const o=parse(text), review=()=>[{kind:"review",at:0,text:"The opening frame comparison was inconclusive. Watch the start yourself."}];
  if(!o||!Array.isArray(o.a)||!Array.isArray(o.b))return review();
  const a=o.a as Row[], b=o.b as Row[];
  if(a.length!==who.length||b.length!==who.length||who.some(n=>a.filter(q=>same(q?.name,n)).length!==1||b.filter(q=>same(q?.name,n)).length!==1))return review();
  if([...a,...b].some(q=>!t(q?.spot)||!t(q?.hair)||!t(q?.clothes)))return review();
  const side=(v:unknown)=>t(v).toLowerCase().match(/\b(left|middle|right)\b/)?.[1]||"";
  const changed=who.filter(n=>{const aa=side(a.find(q=>same(q?.name,n))?.spot),bb=side(b.find(q=>same(q?.name,n))?.spot);return aa&&bb&&aa!==bb});
  return changed.length?[{kind:"place",at:0,text:names(changed)+" may have changed position at the start. Compare with the opening picture."}]:[];
}
