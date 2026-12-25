// What makes people unable to stop watching. One place for the storytelling craft, used by dreamcast when it writes a series and its scenes
// (inside the studio and in ChatGPT). It is craft, not a style: it works for a romance, a comedy, a thriller, a faith story or a slice of life, anywhere in the world.
// Her idea, her place and her genre always come first. Nothing here is copied from any show.

export const HOOK_STORY = `WHAT MAKES PEOPLE UNABLE TO STOP WATCHING. Build the story on all of these, in the kind of story and the feeling she picked:
1. ONE LINE THAT GRABS. A friend could repeat the whole idea in one breath and the other person would say "wait, what?" It holds a person, what they want, and the worst possible thing in the way.
2. SOMEBODY WANTS SOMETHING BADLY, right now, for a reason anyone can feel: love, home, money, pride, a child, a second chance, being believed. Give the lead a flaw that makes the trouble worse. People follow someone who makes a choice, not someone things happen to.
3. SOMEBODY REAL STANDS IN THE WAY, and it is personal: someone close, with a good reason of their own, who is winning at the start. In a gentle story it can be a tempting wrong choice, a proud parent or the lead's own fear, but it always has a face. Never "a misunderstanding", "society" or "fate".
4. A SECRET THE VIEWER HOLDS. Early on, let the viewer learn something one of the characters doesn't know. The fun is waiting for it to blow up.
5. SOMETHING TO LOSE AND A CLOCK. Say exactly what is lost and by when: tonight, before the wedding, by Friday.
6. ONE THING YOU CAN HOLD that carries the secret: a ring, a receipt, a voice note, a key, a recipe card. It comes back and means something new each time. Pick one that belongs to this world, not the first one everybody uses.
7. EVERY EPISODE TURNS ONCE. One big change that can't be undone. Each answer opens a worse question. No episode that only talks, meets, plans or investigates.
8. A CHOICE PEOPLE WILL ARGUE ABOUT. Two sides that both make sense, so viewers take sides in the comments.
9. TRUE TO LIFE. At least one moment where viewers say "I know somebody exactly like that". Small real details of the place, the work, the food, the family.

HOW TO KEEP IT STRONG
- Keep the strongest word in her idea at full strength. If she says enemies, they are enemies because of something one of them really did. If she says betrayal, it was on purpose. Never soften it, never explain it away at the end.
- Give people ordinary goodness and ordinary badness in the same body. Nobody is only there to cheer, listen or help: a friend wants something too.
- Surprise comes from who these people are, planted earlier, never from an accident, a dream, amnesia, a lost twin or a stranger's phone call.
- Skip the first idea that comes to mind for the secret, the object and the ending; it is everybody's first idea. Use the second or third.
- The feeling she picked rules. Funny: the trouble is embarrassing and keeps growing. Romantic: two people who want each other and a real reason they can't. Inspiring or faith: the right choice costs something real, and nobody preaches. Cozy: small stakes that feel enormous to them. No violence, crime or cheating unless her choices call for it.
- Grown adults only in any romance. Say it so no one could wonder about their age.`;

export const HOOK_EPISODES = (n: number) => `HOW THE EPISODES GRIP (use this inside the ${n} episodes)
- Episode 1 opens with the trouble already happening. Not waking up, not arriving, not a nice day first. By its end the lead is in it and can't walk away.
- hook: 2 short sentences. First what we SEE in the opening seconds, already in motion. Then the one thing that turns everything.
- cliffhanger: 1 or 2 short sentences. Cut one breath BEFORE the answer: the door opens, the message lands, the wrong person heard. Write the exact thing we see or hear, never "a secret is revealed" or "everything changes". Each ending is a different kind: a person, an object, a line, a choice, a discovery.
- Each episode begins with the consequence of the last ending, and costs more than the one before.
- Weave a second story line that crosses the first one (someone else who wants something) and let the two collide by the last episode.
- The last episode pays off the main promise with a real, earned answer, then opens one new door.
- ask: a question for the viewers of that episode, under 14 words, in everyday talk, where people honestly disagree.`;

export const HOOK_CHECK = `BEFORE YOU SAVE, read it as a tired person scrolling on a phone at night, and fix whatever fails:
- Would the first three seconds stop you? - Could you repeat the idea in one line? - Is there someone you'd want to shout at? - Do you know something a character doesn't? - Is anything in it vague ("a secret", "the truth", "old wounds", "past mistakes")? Name the real thing. - Does each ending stop before the answer? - Is there anybody who could be cut without changing the story? Give them something to want. - Is it still HER idea, her place and her people? - Is it told in plain everyday words, with no "must decide whether", "as old wounds resurface", "will love be enough" or other movie-poster talk?`;

// The same care inside one episode's scenes.
export const HOOK_SCENES = `HOW THE SCENES GRIP (craft, in the feeling of this series)
- Scene 1 is already in the middle of it: a face reacting, a thing that shouldn't be there, a line nobody expects. No greetings, no arriving, no view of the city first. Someone who never saw this series should stop scrolling.
- Scenes 1 to 3 make clear who wants what and what goes wrong. The big turn lands about two thirds in. After it nobody can go back.
- Every scene changes something: somebody learns, hides, refuses, takes or loses. If a scene could be cut without missing it, replace it.
- Let the viewer see something a character misses: a hand hiding a thing, a look, a name on a screen described in the action.
- Show the thing that carries the secret up close at least once.
- People don't say what they feel. They dodge, tease, change the subject, answer a question with a question, say the small thing instead of the big one. No line that only explains the story, no line that names a feeling, no full names or "as you know".
- Lines sound like this person, from this place, with this history: short, with contractions, their own way of saying things. Two people should never sound the same. Aim for one line people will repeat. Respectful, never a cartoon of how a place or people talk.
- Use silence: one or two scenes with no words, just a face taking it in.
- Change the place, the distance or the energy from scene to scene. If two people carry a second story line, cut to them once.
- The last scene stops one breath before the answer. End on the face, the thing or the half-said line, not on an explanation.`;

// Children's shows: curiosity and care instead of danger.
export const HOOK_KIDS = `WHAT KEEPS CHILDREN WATCHING: start with the funny or surprising problem already happening. The child wants one simple thing very much. They try, it goes wrong in a funny way, they try again, it goes more wrong, then they notice something small we saw at the beginning and it helps. The children solve it themselves; grown-ups don't fix it. One phrase or little song-like line comes back in every episode so children can say it along. The lesson is shown by what they do, never told as a speech. Every ending is warm and happy, with one small wonder for next time. Nobody is mean for no reason; nothing scary.`;

// Documentaries: the grip comes from order and choice of true facts, never from adding any.
export const HOOK_DOCU = `HOW A TRUE STORY GRIPS (without adding anything): open each episode at the true moment where the most was at risk, then tell how it came to that. Use the most exact true details in the facts (a date, a price, an object, a number of steps). Say plainly what the person stood to lose. End on a true turning point before its true result. If the facts don't hold something, leave it out.`;

// The writer plans the bones first and then writes from them. The plan is never saved or shown.
export const PLAN = { type: "object", description: "Fill this in FIRST, then write everything else from it. Short, concrete answers. Never shown to anyone.", properties: {
  one_line: { type: "string", description: "The idea a friend would repeat, under 20 words" },
  wants: { type: "string", description: "Who wants what, why now, and the flaw that makes it worse" },
  in_the_way: { type: "string", description: "The person in the way, what they want, and why they think they're right" },
  what_really_happened: { type: "string", description: "The exact thing somebody did: who, what, when. No vague words." },
  viewer_knows: { type: "string", description: "What the viewer learns before a character does, and in which episode" },
  lose_by_when: { type: "string", description: "What is lost and the deadline" },
  object: { type: "string", description: "The thing you can hold, and what it means the first time and the last time" },
  second_line: { type: "string", description: "The second story line and where it collides with the first" },
  first_seconds: { type: "string", description: "The first thing we see and hear in episode 1" },
  weak_spot: { type: "string", description: "The most ordinary part of this plan, and what you are doing instead" },
}, required: ["one_line", "wants", "in_the_way", "what_really_happened", "viewer_knows", "lose_by_when", "object", "second_line", "first_seconds", "weak_spot"] };

// deno-lint-ignore no-explicit-any
export function gripForm(form: any): any {
  const f = structuredClone(form);
  f.properties = { plan: PLAN, ...f.properties };
  f.required = ["plan", "story", ...f.required.filter((r: string) => r !== "story")];
  f.properties.story.description = "The story in about 120 words, in plain everyday words: who, what they want, who is in the way, what somebody really did, what is at stake. Do not give away the last answer.";
  return f;
}
