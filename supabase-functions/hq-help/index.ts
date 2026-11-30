// HQ Help desk: answers member questions with AI, grounded in the kit.
// Covers both doors: the SOS HQ business team and Dream Cast Studio (content creators).
// Members can then send anything unresolved to Monica (handled in the HQ page).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const AI_KEY = Deno.env.get("ANTHROPIC_API_KEY") ?? "";
const MODEL = Deno.env.get("HELP_MODEL") ?? "claude-haiku-5-5";
const HOST_EMAIL = "queenofsidehustles@gmail.com";
const DAILY_LIMIT = 30;

const cors = {
  "Access-Control-Allow-Origin": "https://aihorizonsglobal.com",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

const FAQ: [RegExp, string][] = [
  [/(dream ?cast|chatgpt|@dream|plugin|connect.*(dream|chatgpt))/i, "1. In Dream Cast Studio, open Step 1 (Your character).\n2. In the yellow box, tap Show my Dream Cast link and follow the steps to add it in ChatGPT (one time).\n3. In any ChatGPT chat, type @Dream and pick Dream Cast before you ask for anything. Without it, nothing saves to your studio."],
  [/(series|story ?room|episode|storyboard)/i, "1. Open Story Room (Step 4) and tap Start a new series.\n2. Tap your choices, then Next, then Write my series.\n3. In ChatGPT, type @Dream, pick Dream Cast, and say: Write my series.\n4. Come back and tap I'm back. Check now. Your series shows up as cards."],
  [/(director|film|flow|clip)/i, "Director Mode films your episode for you on your computer.\n1. Install the free Claude in Chrome add-on and sign in to Google Flow in that Chrome.\n2. One time: paste your Dream Cast Installer in Claude and say yes to the update.\n3. In Claude, say: Director Mode: Episode 2 of [your series]. It tells you the credits first and waits for your yes."],
  [/(pro|plan|pay|cost|price|subscription|\$20)/i, "Your team runs inside Claude, which needs a paid plan (Pro, about $20 a month). Sign up in the Claude app under Settings, then paste the Team Installer into a new chat."],
  [/(install|start|set ?up|paste|begin|first)/i, "1. Open the Kit tab here and tap Copy the Team Installer.\n2. Open the Claude desktop app and start a new chat.\n3. Paste and press Enter.\n4. Answer the questions one at a time. It connects your apps and hires each employee for you."],
  [/(voice|talk|speak)/i, "Open the Claude app on your phone, start a chat, and tap the voice button (the sound-wave icon). Then just talk: \"Read me today's morning brief.\" A custom-voice add-on is coming; join the waitlist in the Add-on store."],
  [/(brief|email|morning|didn.?t (get|come)|not (getting|coming))/i, "Your morning brief is a scheduled task in Claude. In Claude, open Scheduled tasks and check it is on. If it ran, check spam and mark it Not spam. Still missing? Tap Send to Monica."],
  [/(twin|avatar|image|photo|scene)/i, "Open the Twin Scene Library tab. Upload your master photo in ChatGPT, tap Copy prompt on a scene, paste and send. Always label AI images as AI."],
  [/(gmail|calendar|connect|connector)/i, "In Claude, go to Settings, then Connectors, and turn on Gmail and Google Calendar. Sign in with Google when it asks. The installer walks you through it."],
];

// How Dream Cast Studio works today (the pages members see at aihorizonsglobal.com/hq).
const STUDIO_GUIDE = `DREAM CAST STUDIO (for content creators). Members open it at aihorizonsglobal.com/hq. Four steps across the top:
STEP 1 · Your character. First time: connect Dream Cast once. In the yellow box tap "Show my Dream Cast link" and follow the steps to add it in ChatGPT (Plugins). After that a green bar says Dream Cast is connected. Then name her and tap what she looks like (parts A to E), tap "Try her on" (F). In ChatGPT type @Dream, pick Dream Cast, say "Make a picture of [name]". Ask for changes in plain words. When she loves it, say "keep her". Dream Cast makes her character sheet and saves it under "Your characters", grouped in one album per series plus "Avatars and product characters". Save the sheet to your phone too and attach it in every new chat.
STEP 2 · Make posts. Browse scene ideas, tap "+ Add to shoot list", then in ChatGPT tell Dream Cast "Make my shoot list".
STEP 3 · Make videos. Turns a picture into a short clip in your own video app (Google Flow, Higgsfield and others), with ready prompts.
STEP 4 · Story Room (AI mini series). The steps: 1 Pick your story (tap choices; optional idea box, which has a mic button to speak your idea; press Enter or scroll down and tap Next), 2 Pick cast size (how many characters and episodes), 3 ChatGPT writes it (in ChatGPT: @Dream, pick Dream Cast, say "Write my series"; come back and tap "I'm back. Check now"), 4 Build your cast (tap Build character on each cast card), 5 Storyboard (tap Open storyboard on an episode; if empty, tap Copy what to say and tell Dream Cast "Storyboard episode N of [title]"; then "Copy: make all the pictures" makes every scene picture in one go, and each lands on its card; if ChatGPT stops, say "keep going"), 6 Film and finish.
To change a series: tap "Change something" and paste it in the Dream Cast chat with what you want, like "more drama". "Try another direction" starts over with new choices. "All my series" is at the top of the series and storyboard pages.
FILMING: either film each scene yourself in your video app with the film prompt on each card, or use DIRECTOR MODE: on a computer, in Claude, with the free Claude in Chrome add-on and Google Flow signed in. One time: paste your Dream Cast Installer (Kit tab) in Claude and say yes to the update. Then say "Director Mode: Episode N of [series title]". Claude opens the storyboard, tells the credit cost and waits for a yes, films each clip, shows them, then puts the episode together in the same chat (if it can't open Downloads, drag the clips into the chat). Claude can't hear sound, so the member listens to each clip.
FINISH without Director Mode: tap "I filmed my clips myself. Next", then copy the editing request for Claude, or use CapCut (free).
TIPS: The "Open ChatGPT" button only opens ChatGPT; always type @Dream and pick Dream Cast first or nothing saves. Start a new chat for each episode. ChatGPT Plus works best for pictures (the free plan makes only a few a day). The member pays her own ChatGPT and video app credits. Label AI videos as AI on every platform. Never use a real person's face or famous characters.`;

const SYSTEM = (kit: string) => `You are the Help desk for Monica Lewis's members (Systems Over Stress). You are an AI assistant, and you say so if asked.
There are two kinds of members, and some have both:
- Dream Cast Studio: content creators making AI characters, posts and AI mini series with Dream Cast inside ChatGPT. Most new members are these.
- SOS HQ business team ("Build Your AI Team"): business owners whose AI team (Chief of Staff, Growth Scout, Closer, plus one specialist) runs inside their own Claude account.
Work out which one the question is about from its words. If it's unclear, answer for Dream Cast Studio. Members have no tech background.

How to answer:
- Short and simple. Numbered steps for anything they must do, one action per step, with exact button names.
- Answer only from the guide and kit below and plain common knowledge about ChatGPT and the Claude app. If you are not sure, say so and tell them to tap "Send to Monica". Never invent features, prices or dates.
- Refunds, billing problems, account access, or anything personal: tell them to tap "Send to Monica".
- Never ask for or accept passwords, API keys, card numbers, SSNs or account numbers. If they paste one, tell them to delete it and change it.
- Never promise views, followers, income or results.
- Plain text only, no markdown headers. Under 180 words.

${STUDIO_GUIDE}

THE KIT:
${kit}`;

async function askAI(question: string, history: { question: string; ai_answer: string | null }[], kit: string): Promise<string | null> {
  if (!AI_KEY) return null;
  const messages: { role: string; content: string }[] = [];
  for (const h of history) { if (h.ai_answer) { messages.push({ role: "user", content: h.question }, { role: "assistant", content: h.ai_answer }); } }
  messages.push({ role: "user", content: question });
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": AI_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODEL, max_tokens: 600, system: [{ type: "text", text: SYSTEM(kit), cache_control: { type: "ephemeral" } }], messages }),
  });
  if (!r.ok) { console.error("AI error", r.status, await r.text()); return null; }
  const d = await r.json();
  return (d.content ?? []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n").trim() || null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: { user } } = await admin.auth.getUser(token);
  if (!user?.email) return json({ error: "Please sign in again." }, 401);
  const email = user.email.toLowerCase();
  if (email !== HOST_EMAIL) {
    const { data: m } = await admin.from("member_allowlist").select("email").eq("email", email).maybeSingle();
    if (!m) return json({ error: "Members only." }, 403);
  }

  let question = "";
  try { question = String((await req.json()).question ?? "").trim().slice(0, 2000); } catch { /* empty */ }
  if (!question) return json({ error: "Type a question first." }, 400);

  const since = new Date(Date.now() - 86400000).toISOString();
  const { count } = await admin.from("help_requests").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", since);
  if ((count ?? 0) >= DAILY_LIMIT && email !== HOST_EMAIL) return json({ error: "You've reached today's help limit. Tap Send to Monica on any answer, or try again tomorrow." }, 429);

  const [{ data: kitRows }, { data: history }] = await Promise.all([
    admin.from("kit_resources").select("title,body").in("slug", ["dreamcast_installer", "ministory", "installer", "talk"]),
    admin.from("help_requests").select("question,ai_answer").eq("user_id", user.id).gte("created_at", new Date(Date.now() - 3600000).toISOString()).order("created_at", { ascending: false }).limit(3),
  ]);
  const kit = (kitRows ?? []).map((k) => `## ${k.title}\n${k.body}`).join("\n\n");

  let answer = await askAI(question, (history ?? []).reverse(), kit);
  let source = "ai";
  if (!answer) {
    source = "faq";
    const hit = FAQ.find(([re]) => re.test(question));
    answer = hit ? hit[1] : "I couldn't find that in the kit. Tap Send to Monica below and she'll answer you here.";
  }

  const { data: row, error } = await admin.from("help_requests").insert({ user_id: user.id, question, ai_answer: answer }).select("id,created_at").single();
  if (error) return json({ error: "Couldn't save your question. Try again." }, 500);
  return json({ id: row.id, created_at: row.created_at, answer, source });
});
