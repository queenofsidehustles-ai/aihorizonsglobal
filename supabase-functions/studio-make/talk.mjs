// Dramatina and talking videos (Dec 29 2026). She never films a talking video herself: she works out the room and the topic, and opens the My World
// talking page with them filled in. That page keeps its own script, voice, prices and yeses, so nothing here can start or charge anything.
const NAME = { kitchen: "kitchen", podcast_room: "podcast room", living_room: "living room", bedroom: "bedroom", bathroom: "bathroom", closet: "closet", backyard: "backyard", pool: "poolside", car: "parked car", gym: "home gym" };
// One talking video for each room. The gym has no video of its own, so a lesson is taught there.
export const TALK_IN = { kitchen: "world-content-before-coffee", podcast_room: "world-mic-check", living_room: "world-between-takes", bedroom: "world-slow-start", bathroom: "world-the-evening-wind-down", closet: "world-effortlessly-expensive", backyard: "world-sunday-sanctuary", pool: "world-poolside-office", car: "world-one-more-song", gym: "world-today-s-lesson" };
const ROOMS = [["podcast_room", /\bpod ?cast\b|\bstudio mic\b/i], ["kitchen", /\bkitchen\b/i], ["living_room", /\bliving ?room\b|\bsofa\b|\bcouch\b|\blounge\b/i], ["bedroom", /\bbed ?room\b|\bin bed\b/i], ["bathroom", /\bbath ?room\b|\bvanity\b/i], ["closet", /\bcloset\b|\bdressing room\b/i], ["backyard", /\bback ?yard\b|\bgarden\b|\bpatio\b|\bterrace\b/i], ["pool", /\bpool ?(side)?\b/i], ["gym", /\bgym\b|\bwork ?out room\b/i], ["car", /\b(in|inside) (her|his|a|the|my|their)( \w+)? car\b/i]];
export const roomIn = (t) => (ROOMS.find((r) => r[1].test(String(t || ""))) || [""])[0];
const NO = /\b(no|without|not|don'?t|doesn'?t|isn'?t) (any )?(talk\w*|speak\w*|words|voice|say\w*)\b|\bsilent\b/i;
const YES = /\b(talk(s|ing)?|speak(s|ing)?|say(s|ing)?|tell(s|ing)?|explain(s|ing)?|teach(es|ing)?|introduc(e|es|ing)|announc(e|es|ing)|voice ?over)\b/i;
export const wantsTalk = (t) => { const s = String(t || ""); return !NO.test(s) && YES.test(s); };
const tidy = (t) => String(t || "").replace(/\b(dream ?cast( studio)?|mol+(ew|u|oo|lew) (ai )?studios?|molew)\b/gi, "Molew Studio").replace(/\s+/g, " ").replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, "");
// What she talks about, in the member's own words.
export function topicOf(t) {
  const m = /\b(?:talk\w*|speak\w*|tell\w*|explain\w*|teach\w*|introduc\w*|announc\w*|say\w*)\b(?:\s+(?:to|at|into)\s+(?:the|a)?\s*(?:camera|people|viewers|audience|mic))?(?:\s+(?:people|viewers|them|us|everyone|her audience|his audience))?[\s,]*(?:about|that|on|why|how|to)?\s+(.{3,})$/i.exec(tidy(t));
  if (!m) return "";
  let rest = m[1]; if (/^(in|at|by|from) /i.test(rest)) { const x = /\b(?:about|on why|how to)\s+(.{3,})$/i.exec(rest); if (!x) return ""; rest = x[1]; } // "teaching in the kitchen about prompts"
  const s = tidy(rest.replace(/^(?:(?:she|he|they|and|then)\s+)*(?:tells?|says?|explains?)\s+(?:people|viewers|them|everyone)?\s*(?:that|about|why|how)?\s*/i, ""));
  const said = s.replace(/\s+(?:in|at|by) (?:a|an|the|her|his)(?: \w+)? (?:kitchen|podcast room|living ?room|bedroom|bathroom|closet|backyard|garden|pool|gym|car)$/i, "");
  return /^(the )?(camera|mic|people|viewers)$/i.test(said) ? "" : said.slice(0, 180);
}
// The talking choice for this plan. rooms: the ones this character has saved and approved. voice: a saved adult voice.
export function talkPlan({ text, topic, wanted, name, rooms = [], voice }) {
  const asked = roomIn(text), has = (r) => rooms.includes(r), order = ["podcast_room", "kitchen", "living_room", "bedroom", "closet", "backyard", "pool", "bathroom", "gym", "car"];
  const room = asked || order.find(has) || "podcast_room", need = [];
  if (!has(room)) { const other = order.filter((r) => r !== room && has(r)).map((r) => NAME[r]); need.push(`${name} doesn't have a ${NAME[room]} saved in My World yet.${other.length ? ` You can add it, or choose one ${name} already has: ${other.join(", ")}.` : " Add it there first."}`); }
  if (!voice) need.push(`${name} doesn't have a saved voice yet. You'll choose one on the next page.`);
  return { wanted: !!wanted, id: TALK_IN[room], room, place: NAME[room][0].toUpperCase() + NAME[room].slice(1), say: `${name} will talk to the camera in the ${NAME[room]}. Check the topic below.`, topic: String(text || "").split(/\n| \/ /).map(topicOf).find(Boolean) || tidy(topic).slice(0, 180), has_room: has(room), has_voice: !!voice, need };
}
