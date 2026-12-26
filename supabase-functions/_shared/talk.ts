// People talking to each other, and a story that keeps opening. No network and no database, so it can be tested alone.
// Dec 25 2026: our episodes had one person speaking in each scene, telling us what had already happened. Nobody answered anybody, and nothing new came out.

// For the whole story. A way of building it, never a plot: it holds for a romance, a faith story or a quiet family one.
export const PULL = `WHY PEOPLE KEEP WATCHING (build the season on this)
- The viewer always carries ONE question. Every episode answers the question it opened with, and the answer is worse, stranger or bigger than anyone thought. In a gentle story the question is gentle, but it is there.
- Nothing important is simply confessed or explained. It is FOUND: somebody sees, picks up, reads, overhears, notices or recognises something, and has to face the other person with it. Whoever is hiding something holds out, says half, or tries to stop it. The full truth costs them.
- The first thing we learn is never the whole truth. Decide what is really going on before you write, plant it early in plain sight, and let it out one piece at a time. Each piece changes how we see what came before. It all has to make sense looking back.
- The way it happened must hold up. If somebody did a thing they could not do alone in real life, how they managed it is part of the story, and it is one of the pieces that comes out.
- At least two people want opposite things in the same room, right now, and neither can just walk away.`;

// For one episode's scenes. One speaker in each scene is how it is filmed; the conversation runs across the cuts.
export const TALK = `IT IS A CONVERSATION CUT INTO SHOTS (this comes before every other scene rule)
- Each scene is one short shot of one person saying one short thing. The NEXT scene is somebody answering it, dodging it, denying it or stopping it. The camera goes back and forth between them, the way it does on TV. Read only the lines from top to bottom: it must sound like people in the same room talking to each other.
- Two or more people speak in every episode with two or more people in it. The same person never speaks in three scenes in a row, and most scenes change speaker.
- Lines are short and unfinished, the way people really talk when something is at stake: 3 to 10 words. A question gets a bad answer, a silence or another question. Nobody makes a speech, sums up, or tells somebody what they both already know.
- EVERY scene gives the viewer one thing they did not have a moment ago: a fact, a find, a lie caught, a name, a decision, a change in who has the upper hand. If a scene only shows a feeling about the last thing, give its place to something new.
- Somebody finds or holds up the proof on screen. We see it in their hands before anyone explains it.
- The last scene is the line or the action that opens the next question, and it stops there. Nobody answers it and nobody calms down.`;

type Line = { n?: number; who?: string; line?: string };
const clean = (v: unknown) => String(v ?? "").trim(), nobody = (v: unknown) => /^(no ?one|nobody|none)?$/i.test(clean(v));
export const spoken = (scenes: Line[]): Line[] => scenes.filter((s) => !nobody(s?.who) && clean(s?.line));
// What the rules above mean in numbers. people: how many are in the story. Returns what to fix, in words the writer can use.
export function talkIssues(scenes: Line[], people = 2): string[] {
  const said = spoken(scenes), out: string[] = [], who = said.map((s) => clean(s.who).toLowerCase().split(/\s+/)[0]); if (people < 2 || scenes.length < 4) return out;
  if (new Set(who).size < 2) return ["only one person speaks. Make it a conversation: somebody answers, in the next scene"];
  let run = 1, longest = 1, turns = 0; for (let i = 1; i < who.length; i++) { if (who[i] === who[i - 1]) longest = Math.max(longest, ++run); else { run = 1; turns++; } }
  if (longest > 2) out.push(`the same person speaks in ${longest} scenes in a row. Let somebody answer, interrupt or refuse in between`);
  if (turns < Math.ceil((who.length - 1) / 2)) out.push("the talk hardly goes back and forth. Most scenes should be somebody answering the scene before");
  const long = said.filter((s) => clean(s.line).split(/\s+/).length > 14); if (long.length) out.push(`too many words to feel like talking (scene ${long.map((s) => s.n).join(", ")}). Cut each to its strongest 10 words or fewer`);
  return out;
}
// One scene films one spoken line. Dec 26: a five-scene script came in with two or three lines inside some scenes; the Studio kept one and "You bought my diner?" would have been lost without a word.
export function packedScenes(scenes: { n?: number; line?: string; film_prompt?: string }[]): { n: number; lost: string[] }[] {
  const flat = (v: unknown) => clean(v).toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, "").replace(/\s+/g, " ").trim();
  return scenes.map((s, i) => { const line = flat(s.line), words = clean(s.film_prompt).split(/STRICT RULES/i)[0]; let rest = line;
    const lost = [...words.matchAll(/["\u201c]([^"\u201c\u201d]{2,300})["\u201d]/g)].map((m) => clean(m[1])).filter((q) => { const f = flat(q); if (!f || !/ /.test(f)) return false; if (rest.includes(f)) { rest = rest.replace(f, " "); return false; } return !(line && f.includes(line)); });
    return { n: Number(s.n) || i + 1, lost }; }).filter((x) => x.lost.length);
}
