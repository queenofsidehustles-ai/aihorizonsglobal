// Can a stranger tell who these people are to each other? No network and no database, so it can be tested alone.
// Dec 25: "The Box on the Step" passed every check, and its first real viewer took the wife (mid 20s) for the husband's (early 40s) daughter.
// Nobody in it ever said "wife", "husband" or "Mama", and the writer had graded its own clarity.
export const TIES = ["couple", "ex couple", "parent and child", "siblings", "grandparent and grandchild", "other family", "friends", "boss and worker", "neighbors", "strangers", "other"] as const;
export type Tie = { a: string; b: string; tie: string };
type Person = { name: string; look?: string };

export const TIE_RULES = `WHO THEY ARE TO EACH OTHER (a stranger scrolling by must know this from the picture and the talk alone; they never see the cast list, the logline or a name on a page)
- In scene 1 or 2 of EVERY episode what they are to each other is heard in the talk, and the same goes for each new person the first time we see them. Calling somebody by their first name tells a viewer nothing.
- It has to sound like a real home. Nobody introduces themselves to their own family: never let a person tell their own husband, wife, parent, child, brother or sister "I'm your ..." and the word for what they are. They both know. It comes out sideways instead: a child calls a parent by the family word they grew up saying; a person tells somebody else (a worker, a neighbor, a friend, a voice on the phone) about their husband or wife; somebody throws the marriage, the wedding day or the years together into the argument; a parent talks about "your father" or "your mother" to the child. Pick a different way for each person, and write every line fresh for this story.
- Read the lines aloud one after another. If two of them follow the same pattern, or a line only explains, write it again as something a hurt, proud or scared person would blurt out.
- A couple must look like a couple: at most 12 years between them, unless her idea is about an age gap. A parent is 20 or more years older than their child. Read the ages in the looks first. If two saved people's ages don't fit a love story, make them family, friends or rivals, and give the lead a partner who fits.
- What is wrong between them is said in plain words by scene 2: who did what to whom. A mood, a look or an object with a name on it is not enough.`;

// "in her mid 20s" → 25, "early 40s" → 42, "is 34" → 34. Null when the look doesn't say.
export function ageOf(look: unknown): number | null {
  const t = String(look ?? "").toLowerCase(), m = /\b(early|mid|middle|late)?[\s-]*(\d)0s\b/.exec(t);
  if (m) return Number(m[2]) * 10 + ({ early: 2, mid: 5, middle: 5, late: 8 } as Record<string, number>)[m[1] || "mid"];
  const w = /\b(?:aged?|is|about|around)\s+(\d\d)\b|\b(\d\d)[\s-]years?[\s-]old\b/.exec(t); return w ? Number(w[1] || w[2]) : null;
}
const low = (v: unknown) => String(v ?? "").trim().toLowerCase();
const person = <T extends { name: string }>(cast: T[], name: unknown): T | undefined => { const n = low(name); if (!n) return undefined; const f = cast.filter((c) => low(c.name).split(/\s+/)[0] === n.split(/\s+/)[0]); return cast.find((c) => low(c.name) === n) || (f.length === 1 ? f[0] : undefined); };
export const readTies = (v: unknown): Tie[] => (Array.isArray(v) ? v : []).filter((t) => t && typeof t === "object").map((t) => ({ a: String(t.a || ""), b: String(t.b || ""), tie: low(t.tie) })).filter((t) => t.a && t.b && (TIES as readonly string[]).includes(t.tie));

// Do the ages in the looks fit what they are to each other? Her own idea about an age gap always wins.
export function ageIssues(ties: Tie[], cast: Person[], idea = ""): string[] {
  const out: string[] = [], gapWanted = /\b(age gap|years? (older|younger)|older (man|woman|lover|husband|wife|boyfriend|girlfriend)|younger (man|woman|lover|husband|wife|boyfriend|girlfriend)|half (his|her) age)\b/i.test(idea);
  for (const t of ties) {
    const a = person(cast, t.a), b = person(cast, t.b), x = ageOf(a?.look), y = ageOf(b?.look); if (!a || !b || x == null || y == null) continue;
    const gap = Math.abs(x - y);
    if (/couple/.test(t.tie) && gap > 12 && !gapWanted) out.push(`${a.name} looks about ${x} and ${b.name} about ${y}: as a couple they look like parent and child. Make them something else to each other, or give the lead a partner close in age`);
    if (t.tie === "parent and child" && gap < 17) out.push(`${a.name} (about ${x}) and ${b.name} (about ${y}) are too close in age to be parent and child`);
    if (t.tie === "siblings" && gap > 16) out.push(`${a.name} (about ${x}) and ${b.name} (about ${y}) look like parent and child, not siblings`);
  }
  return out;
}
const KIN = /\b(husband|wife|hubby|wifey|married|marry|marriage|wedding|anniversary|vows|divorce|fianc[eé]e?|boyfriend|girlfriend|ex|mother|mom|mommy|mama|mum|father|dad|daddy|papa|parents?|son|daughter|child|children|kids?|sister|brother|sis|bro|siblings?|twin|cousin|aunt|auntie|uncle|niece|nephew|grandma|grandmother|granny|nana|grandpa|grandfather|in-law|family|boss|best friend|friends?|neighbou?r|roommate|coworker|employee|landlord|teacher|coach|pastor|partner|widow)\b/i;
export const saysTie = (t: unknown) => KIN.test(String(t ?? ""));

// "I'm your husband," said to his own wife: clear, but nobody talks like that. Once in an episode can land; more is a roll call.
const ROLL = /\bI(?:['\u2019]m| am) your (?:own |only |older |younger |big |little |baby )?(?:husband|wife|mother|mom|mama|father|dad|daddy|son|daughter|child|sister|brother|aunt|uncle|cousin|grandmother|grandfather)\b/i;
export const stiffLines = (lines: unknown[]): string[] => lines.map((l) => String(l ?? "").trim()).filter((l) => ROLL.test(l));
export const stiffIssue = (lines: unknown[]): string[] => { const s = stiffLines(lines); return s.length > 1 ? [`${s.length} lines have people introduce themselves to their own family (${s.slice(0, 3).map((l) => `"${l.slice(0, 90)}"`).join(", ")}). Nobody talks like that at home. Keep what each line tells us, and let it come out the way real family says it, a different way each time`] : []; };

const TIE_ITEM = { type: "object", additionalProperties: false, required: ["a", "b", "tie"], properties: { a: { type: "string" }, b: { type: "string" }, tie: { type: "string", enum: [...TIES] } } };
export const TIES_FIELD = { type: "array", minItems: 1, maxItems: 12, items: TIE_ITEM, description: "What the people really are to each other, one row for every pair that matters, with their names exactly as in the cast. Used to check that a stranger sees the same thing. Private." };

// ---- The stranger ---- gets what a viewer gets: how people look, what they do and the spoken words. No names, no cast list, no plan.
export type Scene = { n?: number; place?: string; who?: string; line?: string; action?: string; picture_prompt?: string };
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export function strangerView(scenes: Scene[], cast: Person[]): { text: string; label: Record<string, string> } {
  const label: Record<string, string> = {}, seen: Person[] = [], first = (c: Person) => c.name.trim().split(/\s+/)[0];
  const inText = (c: Person, t: string) => new RegExp(`(^|[^\\p{L}])(${esc(c.name.trim())}|${esc(first(c))})(?![\\p{L}])`, "iu").test(t);
  for (const s of scenes) for (const c of cast) if (!seen.includes(c) && inText(c, `${s.who || ""} . ${s.action || ""} . ${s.picture_prompt || ""}`)) seen.push(c);
  seen.forEach((c, i) => { label[c.name] = `Person ${i + 1}`; });
  const hide = (t: string) => {
    let o = t; for (const c of seen) for (const n of [c.name.trim(), first(c)]) o = o.replace(new RegExp(`(^|[^\\p{L}])${esc(n)}(?![\\p{L}])`, "giu"), `$1${label[c.name]}`);
    return o.replace(/\b(his|her|their) (?:own |ex-?|late |older |younger |estranged )?(husband|wife|mother|mama|mom|father|dad|son|daughter|sister|brother|boyfriend|girlfriend|fianc[eé]e?|mother-in-law|father-in-law|aunt|uncle|cousin|boss|best friend)\b/gi, "the other person");
  };
  const who = seen.map((c) => { const a = ageOf(c.look), l = String(c.look || ""), w = /\b(woman|girl|lady)\b/i.test(l) ? "a woman" : /\b(man|boy|guy)\b/i.test(l) ? "a man" : "a person"; return `${label[c.name]}: ${w}${a != null ? `, looks about ${a}` : ""}`; });
  const rows = scenes.map((s, i) => { const sp = person(cast, s.who), words = String(s.line || "").trim(); return `Scene ${i + 1}. We see: ${hide(String(s.action || ""))}\n  We hear: ${words && !/^(no one|nobody|none)?$/i.test(String(s.who || "").trim()) ? `${sp && label[sp.name] || "a voice"}: "${words}"` : "(no words)"}`; });
  return { text: `THE PEOPLE, by how they look:\n${who.join("\n")}\n\nTHE VIDEO:\n${rows.join("\n")}`, label };
}
export const STRANGER = `You are an ordinary person scrolling on your phone. You just watched this short video once. You know nothing else: no title, no names except those you hear, nothing about the series.
Answer honestly from what you saw and heard. When nobody said it, go by how they look and act, the way people do: a woman of 25 and a man of 42 who argue at a house look like a daughter and her father. Do not be generous and do not work it out like a puzzle. If you would be guessing, set sure to false.
In "problem", say in one plain sentence what is wrong between them, or "I don't know". In "lost", list what confused you, in everyday words.`;
export const STRANGER_FORM = { type: "object", additionalProperties: false, required: ["ties", "problem", "knows_problem", "lost"], properties: {
  ties: { type: "array", maxItems: 12, items: { type: "object", additionalProperties: false, required: ["a", "b", "tie", "sure"], properties: { a: { type: "string", description: "Person 1" }, b: { type: "string", description: "Person 2" }, tie: { type: "string", enum: [...TIES] }, sure: { type: "boolean" } } } },
  problem: { type: "string" }, knows_problem: { type: "boolean" }, lost: { type: "array", maxItems: 4, items: { type: "string" } } } };

const group = (t: string) => /couple/.test(t) ? "couple" : t, CLOSE = ["couple", "parent and child", "siblings", "grandparent and grandchild"];
// Every close tie on screen has to be read right. Returns what to fix, in words the writer can use. Empty: a stranger gets it.
export function strangerIssues(truth: Tie[], said: unknown, label: Record<string, string>, cast: Person[]): string[] {
  const o = said && typeof said === "object" ? said as Record<string, unknown> : {}, out: string[] = [];
  const got = (Array.isArray(o.ties) ? o.ties : []) as { a?: string; b?: string; tie?: string; sure?: boolean }[], key = (a: unknown, b: unknown) => [low(a), low(b)].sort().join("|");
  for (const t of truth) {
    const a = person(cast, t.a), b = person(cast, t.b), la = a && label[a.name], lb = b && label[b.name]; if (!a || !b || !la || !lb) continue;
    const r = got.find((g) => key(g.a, g.b) === key(la, lb)), want = group(t.tie), saw = r ? group(low(r.tie)) : "";
    if (CLOSE.includes(want)) { if (saw !== want || r?.sure !== true) out.push(`${a.name} and ${b.name} are ${t.tie}, but a stranger ${saw && saw !== want ? `took them for ${low(r!.tie)}` : "could only guess"}. Say it out loud by scene 2 (or the first time they are both there)`); }
    else if (CLOSE.includes(saw) && r?.sure === true) out.push(`${a.name} and ${b.name} are ${t.tie}, but a stranger took them for ${low(r.tie)}. Make it plain in what somebody says`);
  }
  if (o.knows_problem === false) out.push(`a stranger couldn't say what is wrong between them${Array.isArray(o.lost) && o.lost.length ? ` (${o.lost.slice(0, 2).map((x) => String(x).slice(0, 140)).join("; ")})` : ""}. Say who did what to whom in plain words by scene 2`);
  return out;
}

// ---- Before the story is written: what the people she picked can believably be to each other, worked out from their looks.
export function fitLine(people: { name: string; look?: string; man: boolean }[]): string {
  const P = people.map((p) => ({ ...p, age: ageOf(p.look) })).filter((p) => p.age != null) as { name: string; man: boolean; age: number }[], out: string[] = [];
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    const [old, young] = P[i].age >= P[j].age ? [P[i], P[j]] : [P[j], P[i]], gap = old.age - young.age;
    if (gap <= 12 && old.man !== young.man) out.push(`${old.name} and ${young.name} fit as husband and wife (or a couple)`);
    else if (gap >= 17) out.push(`${old.name} fits as ${young.name}'s ${old.man ? "father" : "mother"}, never as a husband, wife or lover`);
    else if (gap <= 12) out.push(`${old.name} and ${young.name} fit as ${old.man ? "brothers" : "sisters"} or friends`);
  }
  return out.length ? `\n- HOW THESE PEOPLE FIT TOGETHER, BY AGE: ${out.join("; ")}. When her idea has a husband, wife, couple, parent or child in it, give those parts to the people here who fit, before making anybody up.` : "";
}
// Somebody she picked has to be in the episodes, not only in the cast list.
export function missingStars(args: unknown, stars: string[]): string[] {
  const a = args && typeof args === "object" ? args as Record<string, unknown> : {}, eps = (Array.isArray(a.episodes) ? a.episodes : []).map((e) => `${(e as Record<string, unknown>)?.hook || ""} ${(e as Record<string, unknown>)?.cliffhanger || ""}`).join(" ");
  return stars.filter((n) => !new RegExp(`(^|[^\\p{L}])${esc(n.trim().split(/\s+/)[0])}(?![\\p{L}])`, "iu").test(eps)).map((n) => `${n} was picked for this story but does nothing in any episode. Give ${n} a real part in what happens`);
}
// A second pair of eyes that only looks for things that can't both be true.
export const PROOF = `You check a finished story for mistakes. Do not judge the style and do not suggest improvements. Find only things that cannot both be true, or that a careful reader would call wrong:
- somebody is in two places, arrives twice, or does something before they got there
- family ties that can't all hold (work out the whole family from the cast lines: a man's aunt can't also be his brother's sister)
- somebody knows, holds, wears or gives back a thing they couldn't have
- an amount, a length of time or an age that changes
- the logline, the story, the cast lines and the episodes say different things
Go through the people one by one, then the events in order. List each mistake once, in one plain sentence that names the people. Set certain to true only when it is really impossible. An empty list is a good answer.`;
export const PROOF_FORM = { type: "object", additionalProperties: false, required: ["family", "mistakes"], properties: { family: { type: "string", description: "The whole family in one or two sentences, worked out from the text" },
  mistakes: { type: "array", maxItems: 6, items: { type: "object", additionalProperties: false, required: ["what", "certain"], properties: { what: { type: "string" }, certain: { type: "boolean" } } } } } };
export const proofIssues = (said: unknown): string[] => { const m = said && typeof said === "object" ? (said as Record<string, unknown>).mistakes : null; return (Array.isArray(m) ? m : []).filter((x) => x && x.certain === true && String(x.what || "").trim()).map((x) => String(x.what).trim().slice(0, 300)); };

// The same kind of reader for one episode's scenes: it knows the plan, and checks the scenes tell that episode, in order, without spending what comes later.
export const PLAN_READER = `You compare one episode's scenes with the plan they were written from. Do not judge the style. Report only these:
- a scene shows or tells something the plan saves for a LATER episode
- the ending of this episode is already shown or told before the last scene, so the last scene is no surprise
- the last scene doesn't land on the ending the plan gives
- a viewer never sees or hears something this episode's part of the plan depends on, like WHY somebody did the thing everybody is upset about
- a scene tells the viewer nothing new: it only repeats, explains or reacts to what the scene before already gave us
- a line doesn't answer or push against the line before it, though the two people are talking to each other
- somebody or something is in two places, or an action happens twice
Say each one in one plain sentence with the scene number and what to do instead. Set certain to true only when you are sure. An empty list is a good answer.`;
export function planView(story: unknown, episodes: unknown, ep: number, scenes: Scene[]): string {
  const eps = (Array.isArray(episodes) ? episodes : []) as Record<string, unknown>[], tell = (e: Record<string, unknown>, i: number) => `Episode ${Number(e?.n) || i + 1}: starts with ${String(e?.hook || "")} Ends with ${String(e?.cliffhanger || "")}`, num = (e: Record<string, unknown>, i: number) => Number(e?.n) || i + 1;
  return `THE WHOLE STORY:\n${String(story || "")}\n\nTHIS EPISODE:\n${eps.map((e, i) => num(e, i) === ep ? tell(e, i) : "").filter(Boolean).join("\n")}\n\nLATER EPISODES (nothing from here may be shown or told yet):\n${eps.map((e, i) => num(e, i) > ep ? tell(e, i) : "").filter(Boolean).join("\n") || "none"}\n\nTHE SCENES OF EPISODE ${ep}:\n${scenes.map((q, i) => `Scene ${i + 1} (${q.place || ""}). We see: ${q.action || ""} ${String(q.picture_prompt || "").slice(0, 500)}\n  ${q.who || "Nobody"} says: "${q.line || ""}"`).join("\n")}`;
}
