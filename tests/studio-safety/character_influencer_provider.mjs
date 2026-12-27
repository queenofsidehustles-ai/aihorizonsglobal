import assert from "node:assert/strict";
import {SPEAKING,LOCATIONS,portraitTask} from "../../supabase-functions/studio-influencer/portrait.mjs";
import {voiceProfile,wavDuration} from "../../supabase-functions/studio-voice/voice.mjs";
import {WORLD_ACTIVITIES} from "../../supabase-functions/studio-make/world-activities.mjs";
import {start} from "../../supabase-functions/studio-world/provider.mjs";
import "../../hq/world/voice-audio.js";
import "../../hq/world/influencer-ui.js";
const A=globalThis.DCVoiceAudio,I=globalThis.DCInfluencer;let n=0;
function ok(v,t){assert.ok(v,t);console.log("PASS",t);n++;}
function reject(f,t){assert.throws(f);ok(true,t);}
ok(Object.keys(SPEAKING).length===13&&Object.keys(SPEAKING).every(id=>I.supports(id)&&WORLD_ACTIVITIES[id]&&!WORLD_ACTIVITIES[id].product),"13 original compatible non-product speaking cards");
ok(Object.keys(WORLD_ACTIVITIES).filter(id=>I.supports(id)).length===13,"only selected cards change");
ok(Object.keys(LOCATIONS).length===10,"all nine requested locations plus optional exterior available");
const refs={sheet:"https://signed.test/sheet",face:"https://signed.test/face",room:"https://signed.test/room"};
const a=portraitTask("world-today-s-lesson","kitchen","Cream blazer",refs);
ok(a.model==="google/nano-banana-edit"&&a.input.aspect_ratio==="9:16"&&a.input.nsfw_checker,"pinned portrait model and framing");
ok(a.input.image_urls.join("|")===[refs.face,refs.sheet,refs.room].join("|")&&a.input.prompt.includes("Image 3 is the approved empty location"),"face, sheet and distinct room references");
ok(a.input.prompt.includes("saved kitchen")&&a.input.prompt.includes("Do not redesign")&&a.input.prompt.includes("Cream blazer"),"room and clothing directions");
const b=portraitTask("world-today-s-lesson","car","",{sheet:refs.sheet,room:refs.room});
ok(b.input.image_urls.length===2&&b.input.prompt.includes("Image 2 is the approved empty location")&&b.input.prompt.includes("no driving"),"no face fallback to sheet only and stationary car");
ok(portraitTask("world-poolside-office","pool","",refs).input.prompt.includes("not in the water"),"poolside talking pose");
reject(()=>portraitTask("world-first-impressions","kitchen","",refs),"product claim unsupported in talking pilot");
reject(()=>portraitTask("world-today-s-lesson","fake","",refs),"unknown location rejected");
reject(()=>portraitTask("world-today-s-lesson","kitchen","",{sheet:refs.sheet}),"no missing room fallback");
let calls=0;ok((await start("mock",a,async()=>{calls++;return new Response(JSON.stringify({code:500}),{status:500});})).kind==="uncertain"&&calls===1,"portrait provider ambiguous start never retried");
const v={voice:"Kore",model:"gemini-3.8-flash-tts",age:"Adult",direction:"Warm and natural."},script="Save the character sheet before making the video.";
ok(voiceProfile(v).model===v.model,"new explicitly saved Google model supported");
const pcm=new Uint8Array(96000);pcm[0]=50;calls=0;
const bytes=await A.synthesize(v,script,"mock-google",async(url,opt)=>{
 calls++;const j=JSON.parse(opt.body),item=j.input[0].content[0];
 ok(url.endsWith("/interactions")&&j.model===v.model&&j.generation_config.speech_config[0].voice===v.voice,"exact Google successor and voice");
 ok(item.text===script&&item.annotations[0].style===v.direction&&j.response_format.mime_type==="audio/l16"&&j.response_format.sample_rate===24000,"script separate from style and raw 24k request");
 return new Response(JSON.stringify({status:"completed",model:v.model,steps:[{type:"model_output",content:[{type:"audio",mime_type:"audio/l16",data:A.b64(pcm)}]}]}));
});
ok(calls===1&&wavDuration(Uint8Array.from(atob(bytes),x=>x.charCodeAt(0)))===2000,"one request, canonical 2s WAV");
calls=0;await assert.rejects(()=>A.synthesize(v,script,"mock-google",async()=>{calls++;return new Response("",{status:429});}));ok(calls===1,"new model quota failure has no fallback");
await assert.rejects(()=>A.synthesize(v,script,"mock-google",async()=>new Response(JSON.stringify({status:"incomplete",steps:[]}))));ok(true,"partial interaction rejected");
await assert.rejects(()=>A.synthesize(v,script,"mock-google",async()=>new Response(JSON.stringify({status:"completed",steps:[{type:"model_output",content:[{type:"audio",mime_type:"audio/l16",data:A.b64(pcm)},{type:"audio",mime_type:"audio/l16",data:A.b64(pcm)}]}]}))));ok(true,"extra audio block rejected");
console.log(n+" connected activity/provider checks passed");
