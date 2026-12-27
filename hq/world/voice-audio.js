// Browser-only speech using the existing member keys. Exactly one provider call, no fallback.
(function(root){
"use strict";
const gnames=new Set("Leda Aoede Zephyr Laomedeia Kore Sulafat Despina Achernar Gacrux Vindemiatrix Puck Achird Zubenelgenubi Umbriel Orus Iapetus Algieba Schedar Charon Algenib Rasalgethi Sadaltager".split(" "));
function wav(pcm){
 if(pcm.length<48000||pcm.length>1440000||pcm.length%2)throw Error("Voice audio must be 1–30 seconds. Shorten the script and review a new project.");
 const b=new Uint8Array(44+pcm.length),d=new DataView(b.buffer),s=(off,t)=>{for(let i=0;i<t.length;i++)b[off+i]=t.charCodeAt(i);};
 s(0,"RIFF");d.setUint32(4,b.length-8,true);s(8,"WAVEfmt ");d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,24000,true);d.setUint32(28,48000,true);d.setUint16(32,2,true);d.setUint16(34,16,true);s(36,"data");d.setUint32(40,pcm.length,true);b.set(pcm,44);return b;
}
function b64(bytes){let s="";for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);}
async function synthesize(v,script,key,fetcher=fetch){
 if(!key)throw Error("Add the saved voice provider key first.");
 if(v?.age==="Kid")throw Error("Choose an adult voice.");
 let res,pcm;
 if(v?.provider==="eleven"&&/^el:[A-Za-z0-9_-]{8,80}$/.test(v.voice)){
   res=await fetcher("https://api.elevenlabs.io/v1/text-to-speech/"+encodeURIComponent(v.voice.slice(3))+"?output_format=pcm_24000",{method:"POST",signal:AbortSignal.timeout(90000),headers:{"Content-Type":"application/json","xi-api-key":key,Accept:"application/octet-stream"},body:JSON.stringify({text:script,model_id:"eleven_multilingual_v2"})});
   if(!res.ok||!(/^(audio\/pcm|audio\/l16|audio\/raw|application\/octet-stream)(;|$)/i.test(res.headers.get("content-type")||"")))throw Error("ElevenLabs did not return the saved voice. Your account may have been charged; no automatic retry.");
   pcm=new Uint8Array(await res.arrayBuffer());
 }else if((!v?.provider||v.provider==="google")&&gnames.has(v.voice)&&v.model==="gemini-3.8-flash-tts"){
   // Exact, explicitly re-approved successor. Speech style is metadata, not words to read.
   res=await fetcher("https://generativelanguage.googleapis.com/v1beta/interactions",{method:"POST",signal:AbortSignal.timeout(90000),headers:{"Content-Type":"application/json","x-goog-api-key":key},body:JSON.stringify({model:v.model,input:[{type:"user_input",content:[{type:"text",text:script,annotations:[{type:"speech_metadata",style:String(v.direction||"Speak naturally.").slice(0,1000)}]}]}],response_format:{type:"audio",mime_type:"audio/l16",sample_rate:24000},generation_config:{speech_config:[{voice:v.voice}]}})});
   if(!res.ok)throw Error("Google did not return the approved voice. Your account may have been charged; no automatic retry.");
   const j=await res.json(),outputs=(j.steps||[]).filter(s=>s.type==="model_output").flatMap(s=>s.content||[]),audio=outputs.filter(x=>x.type==="audio");
   if(j.status!=="completed"||(j.model&&j.model!==v.model)||outputs.length!==1||audio.length!==1||!/^audio\/l16(?:;\s*rate=24000)?$/i.test(audio[0].mime_type||"")||typeof audio[0].data!=="string")throw Error("Google returned unexpected audio; no automatic model change or retry.");
   pcm=Uint8Array.from(atob(audio[0].data),x=>x.charCodeAt(0));
 }else if((!v?.provider||v.provider==="google")&&gnames.has(v.voice)&&["gemini-3.1-flash-tts-preview","gemini-2.5-flash-preview-tts"].includes(v.model)){
   res=await fetcher("https://generativelanguage.googleapis.com/v1beta/models/"+v.model+":generateContent",{method:"POST",signal:AbortSignal.timeout(90000),headers:{"Content-Type":"application/json","x-goog-api-key":key},body:JSON.stringify({contents:[{parts:[{text:String(v.direction||"Speak naturally.").slice(0,1000)+"\nSpeak only the following script, exactly as written; do not read the instructions.\n\n"+script}]}],generationConfig:{responseModalities:["AUDIO"],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:v.voice}}}}})});
   if(!res.ok)throw Error("Google did not return the saved voice. Your account may have been charged; no automatic model change or retry.");
   const j=await res.json(),cand=j.candidates||[],parts=cand[0]?.content?.parts||[],p=parts.filter(x=>x.inlineData);
   if(cand.length!==1||cand[0].finishReason!=="STOP"||p.length!==1||!/^audio\/(?:L16|pcm);\s*(?:codec=pcm;\s*)?rate=24000$/i.test(p[0].inlineData.mimeType||""))throw Error("Google returned an unsupported audio format; no automatic retry.");
   pcm=Uint8Array.from(atob(p[0].inlineData.data),x=>x.charCodeAt(0));
 }else throw Error("Saved voice model unsupported. Choose and approve a supported voice first.");
 return b64(wav(pcm));
}
root.DCVoiceAudio={synthesize,wav,b64,supportsGoogle38:true};
})(globalThis);
