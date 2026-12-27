import assert from "node:assert/strict";
import {voiceProfile,wavDuration,talkingTask,downloadVideo} from "../../supabase-functions/studio-voice/voice.mjs";
import {start,check} from "../../supabase-functions/studio-world/provider.mjs";
import "../../hq/world/voice-audio.js";
const B=globalThis.DCVoiceAudio,v={voice:"Kore",model:"gemini-3.1-flash-tts-preview",age:"Adult",direction:"Warm and natural."},script="Three useful tips for your AI photos today.";
let count=0;function ok(x,t){assert.ok(x,t);console.log("PASS",t);count++;}
function reject(f,t){assert.throws(f);ok(true,t);}
const pcm=new Uint8Array(96000);pcm[0]=50;const wav=B.wav(pcm);
ok(wavDuration(wav)===2000,"exact 2 second WAV");
reject(()=>wavDuration(B.wav(new Uint8Array(96000))),"silence rejected");
reject(()=>wavDuration(new Uint8Array(20)),"invalid WAV rejected");
reject(()=>B.wav(new Uint8Array(1440002)),"over 30 seconds rejected");
ok(voiceProfile(v).model===v.model,"saved model pinned");
reject(()=>voiceProfile({...v,model:"other"}),"no unsupported model substitution");
reject(()=>voiceProfile({...v,age:"Kid"}),"adult voice only");
let calls=0;const g=await B.synthesize(v,script,"mock-google-key",async(url,opt)=>{
 calls++;ok(url.endsWith(v.model+":generateContent")&&opt.headers["x-goog-api-key"]==="mock-google-key","Google exact saved voice endpoint");
 const body=JSON.parse(opt.body);ok(body.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName==="Kore"&&body.contents[0].parts[0].text.endsWith(script),"exact voice and script request");
 return new Response(JSON.stringify({candidates:[{finishReason:"STOP",content:{parts:[{inlineData:{mimeType:"audio/L16;rate=24000",data:B.b64(pcm)}}]}}]}),{status:200});
});
ok(calls===1&&g===B.b64(wav),"one Google call returns canonical WAV");
calls=0;await assert.rejects(()=>B.synthesize(v,script,"mock-google-key",async()=>{calls++;return new Response("",{status:429});}));
ok(calls===1,"429 no fallback or retry");
const e={provider:"eleven",voice:"el:testvoice123"};
const el=await B.synthesize(e,script,"mock-eleven-key",async(url,opt)=>{
 ok(url.endsWith("testvoice123?output_format=pcm_24000")&&JSON.parse(opt.body).text===script&&JSON.parse(opt.body).model_id==="eleven_multilingual_v2","Eleven exact voice and script");
 return new Response(pcm,{headers:{"content-type":"application/octet-stream"}});
});
ok(el===g,"Eleven canonical WAV");
const task=talkingTask("https://example.test/signed-pic","https://example.test/signed-audio");
ok(task.model==="longcat/avatar-1-6"&&task.input.audio_url.endsWith("signed-audio")&&task.input.image_url.endsWith("signed-pic")&&task.input.resolution==="720p","audio-driven provider contract");
calls=0;ok((await start("mock",task,async()=>{calls++;return new Response(JSON.stringify({code:500}),{status:500});})).kind==="uncertain"&&calls===1,"ambiguous provider start never retried");
ok((await check("mock","safe-task",async()=>new Response(JSON.stringify({code:200,data:{taskId:"other",state:"success"}})))).kind==="working","wrong task ignored");
const mp4=new Uint8Array(16);mp4.set([102,116,121,112],4);
ok(await downloadVideo("https://trusted.test/out.mp4",["trusted.test"],async()=>new Response(mp4))!==null,"valid permitted MP4 header");
ok(await downloadVideo("https://untrusted.test/out.mp4",["trusted.test"],async()=>{throw Error("should not fetch");})===null,"unknown output host denied");
ok(await downloadVideo("https://trusted.test/out.mp4",["trusted.test"],async()=>new Response("not a video file"))===null,"invalid video denied");
console.log(count+" voice provider checks passed");
