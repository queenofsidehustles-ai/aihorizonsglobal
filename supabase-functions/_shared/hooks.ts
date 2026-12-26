import { ageIssues, readTies, saysTie, stiffIssue, TIE_RULES, TIES_FIELD } from "./ties.ts";
import { PULL, TALK } from "./talk.ts";
// What makes people unable to stop watching. One place for the storytelling craft, used by dreamcast when it writes a series and its scenes
// (inside the studio and in ChatGPT). It is craft, not a style: it works for a romance, a comedy, a thriller, a faith story or a slice of life, anywhere in the world.
// Her idea, her place and her genre always come first. Nothing here is copied from any show.

// Members come from everywhere. The world of the story is only what she picked, never what we guess about her.
const WORLD = `WHOSE WORLD IT IS: the food, names, music, faith, slang and customs come ONLY from her idea, the place she picked and her own characters. If no setting is specified, use a neutral setting without choosing a culture, country or religion. If the place is an American city, it is everyday life there, which is many kinds of people. Never bring in African, Caribbean, Latin, Asian or any other culture she didn't mention, and never guess who she is or where her family is from. If she did pick or mention one, honor it truly and specifically. Characters you make up: different names, looks, ages and skin tones from story to story, whatever truly fits the place.`;

// She reads this before anything is made. If she has to work it out, it isn't ready.
export const PLAIN = `MAKE SENSE TO SOMEBODY WHO KNOWS NOTHING (check this last, it wins over style):
- The first time a person is named, say who they are to somebody we already know ("Marjorie, his mother").
- Anything that happened before is told in one plain sentence with who, what, and HOW they could do it ("Ann's mother borrowed money from Marjorie, and when she was one week late, Marjorie changed the locks"). Never leave it at "took the house", "put her out" or "stayed quiet".
- Every big thing has a reason we can see. If somebody proud gives in, confesses or hands something back, something just happened that made them. No one changes their mind because the episode is ending.
- Who knew what, and since when, is clear. If two people should have recognised each other or known a fact, say why they didn't.
- Hooks, endings and the logline are whole thoughts in everyday words. No riddles, no clever half-sentences ("being chosen late", "where he stood").
- Things stay true from line to line: what somebody carries, saved for, left behind or wears, and the weather and place.
- Test: a twelve-year-old reads the story once and can tell it back, and answer "why did they do that?" for every person.`;

// A flexible engine, not a required betrayal-and-secret formula. These rules are shared by both writer routes.
const STORY_ENGINE = `HER IDEA IS THE SEED. Keep the member's facts, people, wishes and ending if she supplied one. For a short idea, find three distinct situations internally, then choose the clearest, most entertaining one. Do not show the alternatives or ask for more input.
- Give the lead a specific immediate goal, a believable reason, and active resistance. Give the other person a goal and a reason of their own. Nobody exists only to be cruel or to react.
- Start inside the most interesting problem, not its backstory. Within two seconds, show a person doing, stopping or facing something visibly unexpected. Make us want to see the immediate outcome even without sound. A normal arrival, a key that doesn't fit, an empty chair/room, a worried face or a phone message alone is only setup, not a hook. Skip to the moment someone actively makes the situation harder, unless the member explicitly supplied that opening. Establish the goal and obstacle early.
- In each episode the lead attempts something we can see, someone or something actively opposes it, and the result changes what the lead can do. At least two different developments, not the same object, departure, argument or memory repeated. Escalate a concrete cost or lost option; pay off something before the end. Surprise comes from planted facts and choices, not coincidence or a late unrelated secret. A rival who reverses course must see or experience the action that changes their mind on screen. Do not resolve the conflict with an off-screen conversation.
- Plan one memorable image or action per episode. It can be intimate or funny; it need not be a public humiliation, a lie, an irreversible wrong or a violent act. A recurring object, secret, reversal or dramatic reveal is optional, never a formula.
- Show the chosen feeling through decisions and consequences. Romance: mutual desire, earned connection and freely chosen boundaries; never reward coercion. Family: competing needs and obligations. Faith: a belief tested through a meaningful choice, without preaching or inventing a religion. Thriller: a clear threat and attempts to respond. Cozy: small, meaningful stakes. Do not confuse louder conflict with stronger stakes.
- Keep the cast and threads small; respect her named characters, count and setting. No unrelated subplot, paperwork that needs explaining, invented deadline, lucky rescue, amnesia or sudden change of heart. Use ordinary, readable details if money or work is relevant.
- Family love stays family love; no relative wants another relative like a lover. Adults only in romance. A parent is at least 20 years older than their child; an older sister is really older than her brother. If two people come from different worlds, SHOW both in episode 1 through everyday details.
- If she didn't identify a culture, religion or country, do not assume one. Never replace a member's own events or exact lines just to add drama.`;

export const HOOK_EPISODES = (n: number) => `HOW THE ${n} EPISODES GRIP
- Each opening shows the immediate disturbance in a picture; the first words increase curiosity. Without the title or backstory, the picture must show a live problem, not a neutral arrival or someone simply discovering an absence. The lead wants something concrete and acts on it.
- Across the episode, choices cause several meaningful developments. A failed attempt, cost or change of advantage keeps the story moving. Do not repeat the same reaction.
- hook: two short sentences: the opening visual and immediate problem or consequential development. Include an anticipated payoff, not just a vague mood.
- cliffhanger: the exact last action, choice or line. The episode answers the question it opened with, and that answer opens a bigger one. Stop right on the new question, the second it lands. It must grow out of what we just saw: no arbitrary withheld answer, new unrelated secret or repeated ending. No apology, explanation, hug or decision to wait until tomorrow ends an episode before the last one.
- The next episode picks up the previous consequence. The final episode delivers the central promise and a satisfying resolution in the chosen feeling. Only leave an ongoing thread if the member wants more episodes.
- ask: a natural viewer question, under 14 words, about the actual conflict.`;

export const HOOK_CHECK = `${PLAIN}
BEFORE YOU SAVE: answer these with Yes or No privately. Would the first image make a stranger curious? Are the immediate goal and obstacle clear? Does a character take meaningful action? Do choices create rising costs or new options? Is there a distinctive, believable development? Does the viewer receive a payoff? Does each ending follow from what happened? Can a stranger follow it? Is the story faithful to her wishes and genre? Fix every No before returning the finished story. Do not add an unrelated twist to manufacture a Yes.`;

export const HOOK_STORY = `${WORLD}
${STORY_ENGINE}
${PULL}
${TIE_RULES}`;

// The lean writer uses the same engine, without adding a competing set of story rules.
export const HOOK_LEAN = (n: number) => `${WORLD}
Write for a phone, as a great storyteller tells friends about something that happened to people they know.
${STORY_ENGINE}
${PULL}
${TIE_RULES}
Put the exact spoken words that tell a stranger who the two main people are to each other, and what one did to the other, inside the hook of episode 1.
${HOOK_EPISODES(n)}
Fields: title, logline, cast and exactly ${n} episodes. story = the whole season in 150 to 250 words, including the ending, so the member can approve it before paying for pictures. The episode descriptions must preserve the central developments.
${HOOK_CHECK}`;

// The same care inside one episode's scenes.
export const HOOK_SCENES = `${TALK}
HOW THE SCENES GRIP (craft, in the feeling of this series)
- Scene 1 is already in the disturbance: an unusual action, discovery, visible contradiction or active obstacle. The decisive first picture should be interesting before the words; the first words increase curiosity within two seconds. No unexplained reacting face or ordinary arrival.
- By scene 2, make the immediate goal and problem clear. In a short episode, spend at most one scene on discovering an absence or arrival; immediately move to a choice that meets resistance. Each scene shows a new action, choice or visible consequence; the result leads to the next scene. If removing it changes nothing, replace it. Quiet actions count; repetitive looks and suffering do not.
- A solution meets resistance, costs something or changes the advantage. Include a believable surprise, a memorable visual event and a payoff; do not wait for a single big turn or add an unrelated twist.
- For each scene privately ask: what is different now, what is the viewer waiting to see next, and can one still or one small movement show it? If there is no useful answer, rewrite. A final scene delivers an earned result or next question.
- Keep lines natural, useful and short. Aim for 3 to 10 words; one speaker in each scene, within the brief's word limit. Plain information is allowed when needed. Silence is optional only if the visual action delivers information or a consequence.
- Show one decisive pose or visible result, not a chain of hard-to-film actions. Prefer readable objects, positions and faces. Never rely on tiny readable text, a crowd or a camera move to invent an event.
- Pay off something before the final scene; end on the earned beat specified in the episode. For the final episode, deliver the result instead of manufacturing a new cliffhanger. Preserve member-provided material and approved story beats.`;

// One continuing state: the scene changes something, but everything else remains consistent.
export const HOOK_FLOW = `${TIE_RULES}
HOW THE SCENES JOIN
- FEELINGS CARRY OVER. Nobody resets between scenes. Start from the last visible emotion, physical state and consequence. Changes must follow a shown action or clearly stated time jump. Carry the previous episode's ending into the next.
- Track who knows what, what they hold, what was moved, damaged, returned or finished, wardrobe, locations, time and positions. Completed actions stay completed. Only the intended story development changes; no accidental reset or duplicate action. Describe the visible state in picture_prompt, and start film_prompt from it.
- Start every picture_prompt with "SHOT:" and one of: wide, medium, over the shoulder, close-up, extreme close-up, detail. Choose framing to make the decisive action readable; a face close-up only when that face tells the story. No fixed close-up quota or mandatory silent reaction. Maintain room and screen-direction continuity and vary framing when it helps.
- Whoever speaks has their face clearly turned to where we can see it in picture_prompt (front or three-quarter, medium or closer), never from behind, in full profile or tiny in the distance. The camera only moves closer to a face that is already clear in the picture.
- In film_prompt, use the one camera move (or a still camera when more appropriate) and one feasible action from the opening picture. No new character or object appears just because the camera moves. Keep incidental sound natural and purposeful; no invented speech.`;

// She can type one sentence or tell the whole story. A whole story is hers: the writer shapes it and never swaps it for another.
export const STORY_MAX = 6000; // letters, about five or six minutes of talking
const REWRITE = /^Rewrite this story with one change\b/i, OWN = "HER OWN WORDS:";
export const toldInFull = (idea?: string | null): boolean => { const t = String(idea || "").trim(); return REWRITE.test(t) ? t.includes(OWN) : t.length > 450; };
// How many episodes her telling fills: about 2,500 letters is one full episode, and one evening told in a short paragraph is only the first one.
export const toldEpisodes = (idea: string | null | undefined, n: number): number => { const t = String(idea || ""), own = REWRITE.test(t.trim()) && t.includes(OWN) ? t.slice(t.indexOf(OWN) + OWN.length) : t; return Math.max(1, Math.min(n, Math.ceil(own.trim().length / 2500))); };
export const HOOK_TOLD = (k: number, n: number) => `SHE TOLD YOU HER STORY. It is not a seed this time. These rules win over every craft rule in this brief:
- Keep every person, tie, place and event she gave, in her order, with her beginning and her ending. Who did what to whom never changes.
- Lines she wrote for somebody to say stay word for word, said by the same person at the same moment.
- HOW FAR IT GOES: what she told is ${k === 1 ? "EPISODE 1, ALL OF IT, in one episode" : `episodes 1 to ${k}`}${k < n ? ` (unless she says how many episodes it covers). The last thing she told is how episode ${k} ends. Never stretch it over more episodes, never tell the same moment twice, and never hold one of her lines back for later.` : ". Spread it in her order, and never tell the same moment twice."}${k < n ? `
- EPISODE${n - k > 1 ? "S" : ""} ${k + 1}${n - k > 1 ? ` TO ${n}` : ""}: YOU WRITE WHAT HAPPENS NEXT. She is counting on you for this part. Begin with the question her ending leaves open and answer it on screen: what was done, to whom, on which day. Bring the people she made face to face. Now use all the craft above, full strength, with new scenes and new lines. It must fit everything she told, and it never undoes it.` : ""}
- Fill the gaps inside her part with the smallest thing that fits.
- hook and cliffhanger of her episodes use her own moments. If a small thing doesn't add up (someone reads a card that was left behind), fix it quietly without changing what happens.
- "The story" field tells the WHOLE season in up to 250 words: her part in two or three sentences, then everything that comes after it. Never hand her own paragraph back to her.`;
export const HOOK_TOLD_SCENES = `SHE TOLD THIS STORY HERSELF (above). If the series, the cast or this episode now says something different, she changed it later: the newer version wins, names too. Otherwise, for the part that belongs to this episode, follow her events in her order and use the lines she wrote word for word, said by the same person. If one of her lines is too long for a scene, let it run over two scenes, or keep its strongest part in her own words. Don't use what belongs to a later episode.`;

// Children's shows: curiosity and care instead of danger.
export const HOOK_KIDS = `WHAT KEEPS CHILDREN WATCHING: start with the funny or surprising problem already happening. The child wants one simple thing very much. They try, it goes wrong in a funny way, they try again, it goes more wrong, then they notice something small we saw at the beginning and it helps. The children solve it themselves; grown-ups don't fix it. One phrase or little song-like line comes back in every episode so children can say it along. The lesson is shown by what they do, never told as a speech. Every ending is warm and happy, with one small wonder for next time. Nobody is mean for no reason; nothing scary.`;

// Documentaries: the grip comes from order and choice of true facts, never from adding any.
export const HOOK_DOCU = `HOW A TRUE STORY GRIPS (without adding anything): open each episode at the true moment where the most was at risk, then tell how it came to that. Use the most exact true details in the facts (a date, a price, an object, a number of steps). Say plainly what the person stood to lose. End on a true turning point before its true result. If the facts don't hold something, leave it out. Tell the story like a grandmother who was proud of these people: short sentences, plain words, one step after another, what they stood to lose at each step. No sentence that only repeats another one, and never a note about the writing, the facts or what was left out.`;

// The second reader. Same rules, fresh eyes.
export const HOOK_EDITOR = `YOU ARE NOW THE STORY EDITOR. Review this draft as a stranger scrolling, not a friend praising it. Preserve the member's wishes, exact characters, supplied events and lines, and chosen genre. Repair the situation before polishing dialogue.
- Reject an ordinary opening, unclear goal, passive lead, repeated emotional beat, easy escape with no believable obstacle, predictable sequence of actions, or an unrelated cliffhanger. Replace weak events with choices, consequences and real resistance. Quiet stories need meaningful stakes, not aggression.
- Each episode needs an immediate visible problem, causal changes, a distinctive image or action, a payoff, and an earned next question or final resolution. Ask what the viewer is waiting to see. If the answer is vague, fix it. Do not force a secret or betrayal into every story.
- Check who did what, why, and who knows what when; all ages, names, roles, relationships and episodes agree. Nobody learns the same thing twice. Family love stays family love; adults only in romance.
- Reject a first image that is just ordinary arrival, a key failing, an empty room, a message or a reaction without a live conflict, unless the member supplied that opening. Cut to an active attempt meeting resistance, or an unmistakably surprising action. Check every promised payoff and change of mind has an on-screen cause rather than an off-screen explanation. The next episode follows from the preceding ending. No invented unrelated crisis.
- Fix any failed private Yes/No quality check; return only the full repaired story and its internal checks. Never lower the standard simply to finish. Keep the story clear, original, practical to film and safe for TikTok. Member wishes win.
${PLAIN}`;

// Comedy runs on a different engine than drama, so it has its own rules, its own second reader and its own plan.
export const isFunny = (choices?: Record<string, unknown> | null): boolean => { const l = (v: unknown) => (Array.isArray(v) ? v : [v]).map(String); const feel = l(choices?.feel); return l(choices?.genre).includes("Comedy") || (feel.includes("Funny") && feel.every((f) => /^(Funny|Lighthearted|Real and relatable)$/.test(f))); };

export const HOOK_COMEDY = `${WORLD}
WHAT MAKES PEOPLE LAUGH AND SEND IT TO A FRIEND. Start with a recognizable person who wants something simple. Their mistaken assumption, awkward predicament, pride, conflicting goals, or well-meant shortcut creates trouble. A growing lie is one option, not the only kind of comedy.
- Try three situations for a short idea; choose the funniest visual one that respects the member's facts. For a fully supplied story, find three ways to stage its existing actions without changing them.
- Let each attempt to solve the problem create a more absurd consequence. Show the comedy in gestures, objects, changed status, timing or choices. Give everyone a believable goal and deliver several actual laughs, not just embarrassment or a punchline at the end.
- The viewer understands the comic problem immediately. A surprise feels fair after the earlier action. No random confusion, endless humiliation or repeated jokes. A quiet payoff can be as funny as a public one.
- Funny does not mean cruel: never make a person's age, appearance, accent, place, wealth, faith or disability the joke. Preserve the member's wishes. Keep the people and situation believable; adults only in romance, family relationships stay familial, ages fit.
- Plan a memorable funny picture that works with sound off. Use natural short dialogue and one payoff the viewer can see before the ending.`;

export const COMEDY_EPISODES = (n: number) => `HOW THE ${n} EPISODES WORK
- Each episode opens in the funny predicament already happening, with a specific goal. Hook: first the visual, then what makes the problem harder.
- Each attempt produces a new visual comic consequence. Give a laugh before the ending. The next episode follows the fallout, not a disconnected joke.
- Cliffhanger: a specific funny consequence or choice; for the final episode, finish with an earned comic payoff. No mandatory public humiliation or withheld answer.
- Ask: a playful viewer question under 14 words.`;

export const COMEDY_CHECK = `BEFORE YOU SAVE, answer privately Yes or No: Can a stranger understand the predicament? Does the character actively try to solve it? Does each solution create a distinct, funnier consequence? Is there an entertaining visual moment that works without sound? Does each episode pay off something? Is the humor kind and faithful to the member's story? Fix every No before saving.`;

export const COMEDY_SCENES = `HOW THE SCENES GET THE LAUGH
- Start inside the funny problem. Within the first two seconds the picture or line generates curiosity; by scene 2 we understand the goal.
- Each scene shows a different action, choice or visible consequence of the previous attempt. Replace scenes that only repeat the same reaction. Ask what the viewer is waiting to see next.
- Use readable visual jokes, changing status, simple actions and short natural dialogue, one speaker. Optional silence only if the picture lands a meaningful joke or consequence.
- Include real comic payoffs before the ending. End on a new problem caused by this episode or the final comic result already promised. Keep the approved story and member's exact events.
- Be kind to everybody. No jokes about age, identity, poverty, looks, accents, faith or disability.`;

export const COMEDY_EDITOR = `YOU ARE NOW THE COMEDY EDITOR. Read as a stranger, not a fan. Keep her idea, people, setting and supplied moments. Reject predictable jokes, unexplained setups, passive characters, repeated reactions, mean humor or a story that only calls itself funny. Rewrite weak scenes around visible actions and the funnier consequences of each attempt, and deliver a memorable comic payoff before the ending. Check who wants what, who knows what, why they act and how earlier attempts cause the next problem. Check continuity, clarity and a satisfying finale. Fix every failed internal quality check without adding unrelated complications. Return the finished series, not commentary. ${PLAIN}`;

export const COMEDY_PLAN = { type: "object", description: "Private planning: fill first, then write the finished story.", properties: {
  three_ideas: { type: "array", minItems: 3, maxItems: 3, items: { type: "string" }, description: "Three different funny situations faithful to her idea; for a detailed story, stage the same events three ways." },
  pick: { type: "string", description: "Choose the most entertaining visual approach, and why." },
  goal_and_resistance: { type: "string", description: "Who wants what, and the obstacle, habit or mistaken assumption that makes it difficult." },
  three_steps: { type: "array", minItems: 3, maxItems: 3, items: { type: "string" }, description: "Three attempts and their increasingly funny, visible consequences." },
  who_is_who: { type: "string", description: "Relationships and motivations, who knows what and when." },
  distinctive_moments: { type: "string", description: "Memorable visual jokes and actual payoffs in each episode." },
  endings: { type: "string", description: "Funny next consequences and the final comic resolution." },
}, required: ["three_ideas", "pick", "goal_and_resistance", "three_steps", "who_is_who", "distinctive_moments", "endings"] };

// The writer plans the bones first and then writes from them. The plan is never saved or shown.
export const PLAN = { type: "object", description: "Private planning only. Fill this first, then write the whole story. Do not show the plan to the member.", properties: {
  three_ideas: { type: "array", minItems: 3, maxItems: 3, items: { type: "string" }, description: "Three distinct compelling ways to develop a short seed, each with a visible opening, goal and obstacle. For a fully supplied story, three ways to stage its existing events without changing any fact, line or ending." },
  pick: { type: "string", description: "The strongest faithful approach and why a stranger will want to keep watching." },
  goal_and_resistance: { type: "string", description: "What the lead wants now, what actively stops them, and the other person's believable motive." },
  actions_and_costs: { type: "string", description: "What people try, how each choice creates the next problem or changes the stakes; no unrelated subplot." },
  feeling: { type: "string", description: "The member's chosen feeling shown through actions, not mood alone." },
  who_is_who: { type: "string", description: "Every person's relationship and what they know; preserve supplied names and facts." },
  distinctive_moments: { type: "string", description: "Each episode's memorable visual event and the meaningful payoff viewers anticipate." },
  question_ladder: { type: "string", description: "For each episode in order: the one question a viewer carries, the thing somebody finds, sees or lets slip that answers it, and the bigger question that answer opens. Every step must follow from the one before." },
  the_guess: { type: "string", description: "The obvious outcome and a believable, earned alternative if her supplied story permits it." },
  first_seconds: { type: "string", description: "The visible opening disturbance and short first words, understandable in the first two seconds." },
  endings: { type: "string", description: "Each episode's earned next problem, or the final resolution, arising from earlier choices." },
}, required: ["three_ideas", "pick", "goal_and_resistance", "actions_and_costs", "feeling", "who_is_who", "distinctive_moments", "question_ladder", "the_guess", "first_seconds", "endings"] };

// deno-lint-ignore no-explicit-any
export function gripForm(form: any, funny = false): any {
  const f = structuredClone(form);
  f.properties = { plan: funny ? COMEDY_PLAN : PLAN, ...f.properties };
  f.required = ["plan", "story", ...f.required.filter((r: string) => r !== "story")];
  f.properties.story.description = "The whole season in plain words, including the ending, so the member can approve it. Include the actions and consequences, not a teaser that withholds the result. If she supplied a full story, its rules win.";
  return f;
}

// deno-lint-ignore no-explicit-any
export function editForm(form: any): any {
  const f = structuredClone(form);
  f.properties = { who_is_who: { type: "string", description: "Fill in first: every person and exactly what they are to each of the others, and the one thing that was done, by whom, to whom. Never shown." },
    boring_now: { type: "array", maxItems: 6, items: { type: "string" }, description: "What is passive, repeated, predictable, unclear or unearned in the draft, and the meaningful action or consequence that replaces it. Never shown." },
    wrong_now: { type: "array", maxItems: 10, items: { type: "string" }, description: "Every line in the draft that doesn't agree with who_is_who (a wrong 'your sister', the wrong parent, the wrong person speaking, somebody knowing too early), and every ending that is weak. Then fix each one." }, ...f.properties };
  f.required = ["who_is_who", "boring_now", "wrong_now", "title", "logline", "story", "cast", "episodes"];
  return f;
}

// A compact private checklist in the existing response, not another model request.
// Strict booleans avoid treating a missing answer or a string like "no" as a pass.
export const STORY_REVIEW_KEYS = ["visible_opening", "opening_beyond_setup", "goal_and_resistance", "active_choices_and_cost", "distinctive_payoff", "on_screen_causes", "earned_endings", "faithful_and_clear"] as const;
export const EPISODE_REVIEW_KEYS = ["opening_and_goal", "causal_changes", "escalation_and_payoff", "earned_ending", "faithful_and_clear"] as const;
export const SCENE_REVIEW_KEYS = ["new_action_or_consequence", "necessary_and_distinct", "one_readable_picture_or_clip", "reason_to_watch_or_final_payoff"] as const;
const reviewObject = (keys: readonly string[]) => ({
  type: "object", properties: Object.fromEntries(keys.map(k => [k, { type: "boolean" }])),
  required: [...keys], additionalProperties: false,
});
const STORY_REVIEW = { ...reviewObject(STORY_REVIEW_KEYS), description: "AFTER writing, answer each question Yes (true) or No (false): is the opening a visual disturbance; is there an active conflict or unexpected action beyond an ordinary arrival/discovery, or is that opening exactly supplied by the member; is the goal resisted; do active choices create consequences and meaningful stakes appropriate to her genre; does the story deliver distinctive visual moments and real payoffs; is every change of mind and resolution caused by an event we see rather than an off-screen conversation; are endings earned and final resolution delivered; is it clear and faithful to the member and genre? Repair every No before returning the final story. Never claim Yes just to pass. Private, never saved." };
const boardReview = (count: number) => ({
  type: "object", additionalProperties: false, required: [...EPISODE_REVIEW_KEYS, "scenes"],
  description: "Private review of the finished episode, not the episode number. Return all five episode-wide booleans directly inside quality_review, then the numbered scenes array. Answer truthfully and repair any No before returning.",
  properties: {
    opening_and_goal: {type:"boolean",description:"Opening and goal clear by scene 2?"},
    causal_changes: {type:"boolean",description:"Does each change cause the next?"},
    escalation_and_payoff: {type:"boolean",description:"Do meaningful consequences develop and is there a payoff?"},
    earned_ending: {type:"boolean",description:"Is the ending earned?"},
    faithful_and_clear: {type:"boolean",description:"Faithful, clear and within production limits?"},
    scenes: { type: "array", minItems: count, maxItems: count, items: { type: "object", additionalProperties: false,
      properties: { n: { type: "integer" }, ...reviewObject(SCENE_REVIEW_KEYS).properties },
      required: ["n", ...SCENE_REVIEW_KEYS],
      description: "One check for each numbered scene after writing: does it show a new action or visible consequence; would removing it damage the episode; can one still or simple clip communicate it; is there a reason to continue watching or a satisfying final payoff? Repair every No.",
    } },
  },
});
// Only the built-in fiction writer uses the private schema; public save tools and kids/docs stay unchanged.
// deno-lint-ignore no-explicit-any
function withReview(form: any, review: Record<string, unknown>): any {
  const f = structuredClone(form);
  f.properties = { ...f.properties, quality_review: review };
  f.required = [...f.required, "quality_review"];
  return f;
}
// deno-lint-ignore no-explicit-any
export const storyReviewForm = (form: any): any => withReview(form, { ...STORY_REVIEW, properties: { ...STORY_REVIEW.properties, ties: TIES_FIELD }, required: [...STORY_REVIEW.required, "ties"] });
// deno-lint-ignore no-explicit-any
export const sceneReviewForm = (form: any, count: number): any => { const r = boardReview(count); return withReview(form, { ...r, required: [...r.required, "ties"], properties: { ...r.properties, ties: TIES_FIELD } }); };
const record = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const allYes = (v: unknown, keys: readonly string[]): boolean => keys.every(k => record(v)[k] === true);
export function storyReviewPassed(args: unknown, count: number): boolean {
  const a = record(args);
  if (!allYes(a.quality_review, STORY_REVIEW_KEYS) ||
      !["title", "logline", "story"].every(k => typeof a[k] === "string" && String(a[k]).trim().length > 0) ||
      !Array.isArray(a.cast) || !a.cast.length || !Array.isArray(a.episodes) || a.episodes.length !== count) return false;
  return a.episodes.every((v, i) => {
    const e = record(v);
    return e.n === i + 1 && ["title", "hook", "cliffhanger"].every(k => typeof e[k] === "string" && String(e[k]).trim().length > 0);
  });
}
// What a stranger would get wrong about a finished story: ages that don't fit, or nobody saying who they are. Words the editor can act on.
export function storyClarity(args: unknown, cast: { name: string; look?: string }[], idea = ""): string[] {
  const a = record(args), ties = readTies(record(a.quality_review).ties), first = record(Array.isArray(a.episodes) ? a.episodes[0] : null);
  const out = ageIssues(ties, cast, idea);
  if (!ties.length) out.push("say in quality_review.ties what the people are to each other");
  if (!saysTie(first.hook)) out.push("the hook of episode 1 never says what the people are to each other. Put it in somebody's spoken words there");
  out.push(...stiffIssue((Array.isArray(a.episodes) ? a.episodes : []).flatMap((e) => [record(e).hook, record(e).cliffhanger])));
  return out;
}
// Dec 25 2026: a drama is a conversation cut into short shots, so it needs more of them (each clip is trimmed to its line).
// talk false = children's shows, documentaries and one-voice stories: they keep the old counts and the old filming cost.
export function storySceneCount(len: unknown, talk = true): number {
  const l = String(len || "1 to 3 minutes"), k = /under/i.test(l) ? 0 : /3 to 10/i.test(l) ? 2 : 1;
  return (talk ? [8, 10, 12] : [5, 8, 12])[k];
}
export function sceneReviewPassed(args: unknown, count: number): boolean {
  const a = record(args), r = record(a.quality_review);
  if (!allYes(r, EPISODE_REVIEW_KEYS) || !Array.isArray(a.scenes) || !Array.isArray(r.scenes) || a.scenes.length !== count || r.scenes.length !== count) return false;
  const checks = r.scenes;
  return a.scenes.every((v, i) => {
    const scene = record(v), check = record(checks[i]);
    return scene.n === i + 1 && check.n === i + 1 &&
      ["place", "action", "picture_prompt", "film_prompt"].every(k => typeof scene[k] === "string" && String(scene[k]).trim().length > 0) &&
      allYes(check, SCENE_REVIEW_KEYS);
  });
}

// Diagnostic contains field names and counts only; never member text or prompts.
export function sceneReviewIssues(args: unknown, count: number): string[] {
  const a=record(args), r=record(a.quality_review), issues:string[]=[];
  for(const k of EPISODE_REVIEW_KEYS) if(r[k]!==true) issues.push("episode."+k+(r[k]===false?".no":".missing_or_invalid"));
  if(!Array.isArray(a.scenes)||a.scenes.length!==count) issues.push("scene_count");
  if(!Array.isArray(r.scenes)||r.scenes.length!==count) issues.push("review_count");
  for(let i=0;i<count;i++){
    const scene=record(Array.isArray(a.scenes)?a.scenes[i]:undefined), check=record(Array.isArray(r.scenes)?r.scenes[i]:undefined);
    if(scene.n!==i+1) issues.push("scene"+(i+1)+".number");
    if(check.n!==i+1) issues.push("review"+(i+1)+".number");
    for(const k of ["place","action","picture_prompt","film_prompt"]) if(typeof scene[k]!=="string"||!String(scene[k]).trim()) issues.push("scene"+(i+1)+"."+k);
    for(const k of SCENE_REVIEW_KEYS) if(check[k]!==true) issues.push("review"+(i+1)+"."+k);
  }
  return issues;
}
