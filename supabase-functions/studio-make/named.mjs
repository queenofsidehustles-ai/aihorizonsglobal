// Which of her characters she named in her request. Whole names first (longest wins, so "Nia Brooks" beats "Nia"),
// then a first name that only one character has. Two with that first name: ask which one. A name with no sheet yet: say so.
// Dec 28 2026: a microphone writes "Anne", "ants" or "Antilax". A name that only SOUNDS right is never used by itself: she is asked, with the names to tap.
const norm = (t) => " " + String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘]/g, "'").replace(/[^a-z0-9' -]+/g, " ").replace(/-/g, " ").replace(/\s+/g, " ").trim() + " ";
const first = (n) => norm(n).trim().split(" ")[0];
// Roughly how a name sounds: the first letter, then the consonants, with ck, x and ks alike.
export const sound = (t) => { const w = norm(t).replace(/[^a-z]/g, "").replace(/ph/g, "f").replace(/x/g, "ks").replace(/ck/g, "k").replace(/[cq]/g, "k").replace(/z/g, "s"); return (w[0] || "") + w.slice(1).replace(/[aeiouyhw]/g, "").replace(/(.)\1+/g, "$1"); };
function near(a, b) { // one letter changed, added or missing
  if (a === b) return true; if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  let x = a.length, y = b.length; while (x > i && y > i && a[x - 1] === b[y - 1]) { x--; y--; }
  return x - i <= 1 && y - i <= 1;
}
const COMMON = new Set("a an and any are art as at all ask add am my me her him his she he it its the this that them they some someone something one two new old own our your you us we i in on at to of for with from by or so but not no can may day way man men woman women girl lady kid kids mom dad reel video clip story series drama trailer product outfit dress shoes bag lip hair skin cat dog car home house kitchen room pool gym bed bath closet podcast office cafe coffee tea food music dance fun cute nice good best hot cool real live love life look looks make made making put have having let show give star starring feature featuring where who what when while then now please talking walking sitting standing wearing holding cooking using doing being more most each every another cozy luxury luxurious modern big small short long quick simple tiktok shop fit check get ready find week weeks top fashion ad ads".split(" "));
const CUE = new Set("with of put make have let starring star featuring feature show give for where character named called film".split(" "));
const list = (l) => l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " or " + l[l.length - 1];
// Dec 29 2026: "Make a reel of Ann in" reached Dramatina as "Make it real off and in". Put the reel back.
export const heardRight = (t) => String(t || "").replace(/\b(make|create|do|film|want|need)\s+(?:me\s+|us\s+)?(?:it\s+|an?\s+)?(?:real|reel)\s+(?:off|of)\b/gi, "$1 a reel of");
// A name the microphone lost: "a reel of and in a kitchen". After "of" or "with", a little word followed by another little word is where a name should be.
const LOST = new Set("and an end any in".split(" ")), AFTER = new Set("in at on and by talking walking sitting standing wearing doing making holding".split(" ")), WHO = new Set("of with starring featuring".split(" "));
const lostAt = (words) => words.findIndex((w, i) => i > 0 && WHO.has(words[i - 1]) && LOST.has(w) && (AFTER.has(words[i + 1] || "") || (w === "in" && ["the", "a", "her", "his", "my"].includes(words[i + 1]))));
// Talking about Dream Cast is a topic, not an item to sell, unless she also asks to show, sell, wear or hold something.
export const aboutStudio = (t) => /\b(dream ?cast|mol+(ew|u|oo|lew) (ai )?studios?|molew)\b/i.test(String(t || "")) && !/\b(products?|sell|selling|promo\w*|review\w*|unbox\w*|haul|shop|trending|best.?seller?s?|try.?on|wear\w*|hold\w*|using|apply\w*|my own (item|product))\b/i.test(String(t || ""));
// A video with nothing to sell, in the place she named when there is one.
// Never a movie trailer: those are asked for by name.
export function plainVideo(list, ok, command) {
  const fit = list.filter((t) => !t.product && !t.film && ok(t)), said = String(command || "").toLowerCase(), words = norm(command).trim().split(" ").filter((w) => w.length > 3 && !["make", "reel", "with", "talking", "about", "dream", "cast", "dreamcast", "molew", "studio", "video"].includes(w));
  const score = (t) => { const text = norm(`${t.t || ""} ${t.d || ""}`); return words.filter((w) => text.includes(" " + w)).length + (String(t.room || "").split(",").some((r) => r && said.includes(r)) ? 5 : 0); };
  return fit.sort((a, b) => score(b) - score(a))[0] || null;
}
export function namedIn(command, chars, unfinished) {
  const cmd = norm(command), at = (n) => cmd.indexOf(" " + norm(n).trim() + " ");
  const whole = chars.filter((c) => norm(c.name).trim().length > 1 && at(c.name) >= 0);
  const best = whole.filter((c) => !whole.some((o) => o !== c && norm(o.name).includes(norm(c.name)))).sort((a, b) => at(a.name) - at(b.name));
  if (best.length) return { star: best[0] };
  const half = unfinished.find((c) => norm(c.name).trim().length > 1 && at(c.name) >= 0);
  if (half) return { ask: `${half.name} doesn't have a character sheet yet. Open My cast, finish ${half.name}, then ask me again.` };
  const words = cmd.trim().split(" ").map((w) => w.replace(/'s$/, "").replace(/'/g, "")).filter(Boolean);
  // A longer name heard a little wrong ("Auntie Lucks", "Antilax"): one to three words in a row that sound just like it.
  const runs = new Set(); for (let i = 0; i < words.length; i++) for (let n = 1; n <= 3 && i + n <= words.length; n++) runs.add(sound(words.slice(i, i + n).join("")));
  const heard = chars.filter((c) => norm(c.name).trim().includes(" ") && sound(c.name).length > 3 && runs.has(sound(c.name)));
  const firsts = chars.filter((c) => first(c.name).length > 2 && cmd.includes(" " + first(c.name) + " "));
  if (heard.length) return ask(heard);
  const names = [...new Set(firsts.map((c) => first(c.name)))];
  if (names.length === 1 && firsts.length === 1) return { star: firsts[0] };
  if (names.length === 1 && firsts.length > 1) return { ask: `Which one do you mean: ${list(firsts.slice(0, 5).map((c) => c.name))}?`, pick: firsts.slice(0, 5) };
  if (names.length) return {};
  // A short name heard a little wrong ("Anne", "ants"): only the word right where a name goes, or the whole answer.
  const spots = words.length <= 3 ? words : words.filter((_, i) => i > 0 && CUE.has(words[i - 1]));
  const close = chars.filter((c) => { const f = first(c.name).replace(/'/g, ""); return f.length > 2 && spots.some((w) => w.length > 2 && !COMMON.has(w) && w[0] === f[0] && (near(w, f) || near(w.replace(/s$/, ""), f))); });
  if (close.length) return ask(close);
  const at0 = lostAt(words); if (at0 < 0) return {};
  const maybe = chars.filter((c) => { const f = first(c.name).replace(/'/g, ""); return f.length > 2 && f[0] === words[at0][0] && near(words[at0], f); });
  return maybe.length ? ask(maybe) : { ask: "I didn't catch the name. Who should star?", pick: [], lost: true };
}
const ask = (l) => { const p = l.slice(0, 5); return { ask: `Did you mean ${list(p.map((c) => c.name))}?`, pick: p }; };
