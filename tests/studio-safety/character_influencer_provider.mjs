import assert from "node:assert/strict";
import fs from "node:fs";
import {SPEAKING,LOCATIONS,portraitTask,reframeTask} from "../../supabase-functions/studio-influencer/portrait.mjs";
import {voiceProfile,wavDuration} from "../../supabase-functions/studio-voice/voice.mjs";
import {WORLD_ACTIVITIES} from "../../supabase-functions/studio-make/world-activities.mjs";
import {start} from "../../supabase-functions/studio-world/provider.mjs";
import "../../hq/world/voice-audio.js";
import "../../hq/world/influencer-ui.js";
const A=globalThis.DCVoiceAudio,I=globalThis.DCInfluencer;let n=0;
function ok(v,t){assert.ok(v,t);console.log("PASS",t);n++;}
function reject(f,t){assert.throws(f);ok(true,t);}
ok(Object.keys(SPEAKING).length===42&&Object.keys(SPEAKING).every(id=>I.supports(id)&&WORLD_ACTIVITIES[id]&&!WORLD_ACTIVITIES[id].product),"13 talking cards plus 29 with talking as a choice; none with a product");
ok(Object.keys(WORLD_ACTIVITIES).filter(id=>I.supports(id)).length===42,"only selected cards change");
ok(Object.keys(LOCATIONS).length===12,"nine original locations plus optional exterior, home gym and away from home");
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
const detailRef="https://signed.test/native-room-detail";
const detail=portraitTask("world-content-before-coffee","kitchen","Cream blazer",{...refs,roomDetail:detailRef});
ok(detail.input.image_urls.join("|")===[refs.face,refs.sheet,detailRef].join("|")&&!detail.input.image_urls.includes(refs.room),"kitchen uses native room detail as sole decor reference, not competing whole-room view");
ok(detail.input.prompt.includes("SUBJECT FIRST")&&detail.input.prompt.includes("30–35%")&&detail.input.prompt.includes("eyes and mouth must be crisp")&&detail.input.prompt.includes("not across the island")&&detail.input.prompt.includes("never pull the camera back"),"fresh subject-first framing and sharp face instructions cannot be overridden to fit counter");
ok(a.model===detail.model&&a.input.aspect_ratio===detail.input.aspect_ratio&&a.input.nsfw_checker===detail.input.nsfw_checker,"quality improvement preserves existing model quote and safety");
ok(portraitTask("world-today-s-lesson","podcast_room","", {...refs,roomDetail:detailRef}).input.image_urls.join("|")===[refs.face,refs.sheet,detailRef].join("|"),"every room uses its close detail (the whole-room view made her tiny, Dec 28)");
// Keep the actual edge path wired to the tested native-detail helper before any payment claim.
const edge=fs.readFileSync(new URL("../../supabase-functions/studio-influencer/index.ts",import.meta.url),"utf8");
const startAt=edge.indexOf('if(a.action==="start"){'), claimAt=edge.indexOf('const claim=await step(id,"claim"',startAt);
const prepare=edge.slice(startAt,claimAt);
ok(prepare.includes('kitchenDetailPng(new Uint8Array')&&prepare.includes('base(id)+"/room-detail"')&&prepare.includes('portraitTask(j.activity,j.slot,j.outfit,{...refs,roomDetail},j.action)')&&!prepare.includes('await start('),"actual edge derives private kitchen detail before the existing explicit payment claim");
const prior="https://signed.test/prior";
const closer=reframeTask("world-content-before-coffee","kitchen","closer",{...refs,prior});
ok(closer.input.image_urls.join("|")===[prior,refs.face,refs.sheet].join("|")&&closer.input.prompt.includes("ZOOM IN")&&closer.input.prompt.includes("saved kitchen"),"closer retake edits prior exact room; no competing wide room reference");
const wider=reframeTask("world-content-before-coffee","kitchen","wider",{...refs,prior});
ok(wider.input.image_urls.join("|")===[prior,refs.face,refs.sheet,refs.room].join("|")&&wider.input.prompt.includes("ZOOM OUT"),"wider retake uses original location to reveal matching room");
ok(closer.model===a.model&&closer.input.aspect_ratio===a.input.aspect_ratio&&closer.input.nsfw_checker,"same provider, price model and output safeguards");
reject(()=>reframeTask("world-content-before-coffee","kitchen","invalid",{...refs,prior}),"unsupported reframe direction blocked");
reject(()=>reframeTask("world-content-before-coffee","kitchen","closer",refs),"missing previously paid reference rejected");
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
const longPcm=new Uint8Array(40*48000);longPcm[0]=50;
let legacyCalls=0;
const legacyAudio=await A.legacyPlayback("Aoede","A longer story paragraph.","Natural speech.","mock-google",async(url,o)=>{
 legacyCalls++;const p=JSON.parse(o.body);assert.ok(url.endsWith("/interactions")&&p.model==="gemini-3.8-flash-tts"&&p.generation_config.speech_config[0].voice==="Aoede");
 return new Response(JSON.stringify({status:"completed",steps:[{type:"model_output",content:[{type:"audio",mime_type:"audio/l16",data:A.b64(longPcm)}]}]}));
});
ok(legacyCalls===1&&atob(legacyAudio).length===44+40*48000,"legacy reader uses one successor request and permits longer playback without weakening 30s talking limit");
await assert.rejects(()=>A.synthesize(v,script,"mock-google",async()=>new Response(JSON.stringify({status:"completed",steps:[{type:"model_output",content:[{type:"audio",mime_type:"audio/l16",data:A.b64(longPcm)}]}]}))));
ok(true,"talking generation still rejects audio over 30 seconds");
{ // HD and ChatGPT use the very same words as Standard (Dec 29 2026).
 const {hdTask,chatPrompt}=await import("../../supabase-functions/studio-influencer/portrait.mjs");
 const h=hdTask(a);ok(h.model==="gpt-image-2-6/sunburst-image-to-image"&&h.input.prompt===a.input.prompt&&h.input.input_urls===a.input.image_urls&&h.input.aspect_ratio==="9:16"&&!("image_urls" in h.input),"HD sends the same request to the ChatGPT engine");
 const make=fs.readFileSync(new URL("../../supabase-functions/studio-make/index.ts",import.meta.url),"utf8");ok(make.includes('const GPT_MODEL = "'+h.model+'"'),"HD is the Studio's own HD engine");
 const w=chatPrompt("world-poolside-office","pool","White linen","");ok(/two pictures, in this order/.test(w)&&/Image 1 is the character sheet/.test(w)&&/Image 2 is the approved empty location/.test(w)&&w.includes("White linen"),"ChatGPT words match the two pictures she attaches");
 ok(edge.indexOf('task=hdTask(task)')<edge.indexOf('const claim=await step(id,"claim"')&&edge.indexOf('task=hdTask(task)')>0,"HD engine chosen before the one paid request");
}
