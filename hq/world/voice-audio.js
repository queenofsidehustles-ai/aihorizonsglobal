// Browser-only speech using the existing member keys. Exactly one provider call, no fallback.
(function(root){
"use strict";
const gnames=new Set("Leda Aoede Zephyr Laomedeia Kore Sulafat Despina Achernar Gacrux Vindemiatrix Puck Achird Zubenelgenubi Umbriel Orus Iapetus Algieba Schedar Charon Algenib Rasalgethi Sadaltager".split(" "));
function wav(pcm,maxSeconds=30,minSeconds=1){
 if(pcm.length<48000*minSeconds||pcm.length>48000*maxSeconds||pcm.length%2)throw Error(maxSeconds===30?"Voice audio must be 1–30 seconds. Shorten the script and review a new project.":"Playback audio exceeded its supported length.");
 const b=new Uint8Array(44+pcm.length),d=new DataView(b.buffer),s=(off,t)=>{for(let i=0;i<t.length;i++)b[off+i]=t.charCodeAt(i);};
 s(0,"RIFF");d.setUint32(4,b.length-8,true);s(8,"WAVEfmt ");d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,24000,true);d.setUint32(28,48000,true);d.setUint16(32,2,true);d.setUint16(34,16,true);s(36,"data");d.setUint32(40,pcm.length,true);b.set(pcm,44);return b;
}
function b64(bytes){let s="";for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);}
function googlePcm(block,maxSeconds=30){
 const fail=()=>{throw Error("Google returned audio outside the supported 24 kHz mono PCM format. No automatic retry.");};
 if(typeof block.data!=="string"||block.data.length>Math.ceil((48000*maxSeconds+65536)*4/3)+8)fail();
 let bytes;try{bytes=Uint8Array.from(atob(block.data),x=>x.charCodeAt(0));}catch{fail();}
 const mime=String(block.mime_type||"").trim().toLowerCase(),parts=mime.split(";").map(x=>x.trim()),type=parts.shift();
 // Google 3.8 unary responses may carry a complete WAV instead of headerless PCM.
 // Normalize a validated PCM container to the same canonical WAV used by the server.
 if(parts.some(x=>!["codec=pcm","rate=24000","channels=1"].includes(x)))fail();
 if(type==="audio/l16"||type==="audio/pcm"){
   if(bytes.length>=12&&String.fromCharCode(...bytes.slice(0,4))==="RIFF")fail();
   return bytes;
 }
 if(type!=="audio/wav"||bytes.length<44||bytes.length>48000*maxSeconds+65536)fail();
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),tag=(p,n)=>String.fromCharCode(...bytes.slice(p,p+n));
 if(tag(0,4)!=="RIFF"||tag(8,4)!=="WAVE"||d.getUint32(4,true)!==bytes.length-8)fail();
 let fmt=false,pcm=null,i=12;
 for(;i+8<=bytes.length;){
   const name=tag(i,4),size=d.getUint32(i+4,true),at=i+8,end=at+size;
   if(end>bytes.length)fail();
   if(name==="fmt "){
     if(fmt||size<16||d.getUint16(at,true)!==1||d.getUint16(at+2,true)!==1||d.getUint32(at+4,true)!==24000||d.getUint32(at+8,true)!==48000||d.getUint16(at+12,true)!==2||d.getUint16(at+14,true)!==16)fail();
     fmt=true;
   }else if(name==="data"){
     if(pcm!==null)fail();
     pcm=bytes.slice(at,end);
   }
   i=end+(size%2);
 }
 if(i!==bytes.length||!fmt||pcm===null)fail();
 return pcm;
}
async function googleSpeech(v,script,key,fetcher,maxSeconds=30){
   // Exact, explicitly re-approved successor. Speech style is metadata, not words to read.
   const res=await fetcher("https://generativelanguage.googleapis.com/v1beta/interactions",{method:"POST",signal:AbortSignal.timeout(90000),headers:{"Content-Type":"application/json","x-goog-api-key":key},body:JSON.stringify({model:v.model,input:[{type:"user_input",content:[{type:"text",text:script,annotations:[{type:"speech_metadata",style:String(v.direction||"Speak naturally.").slice(0,1000)}]}]}],response_format:{type:"audio",mime_type:"audio/l16",sample_rate:24000},generation_config:{speech_config:[{voice:v.voice}]}})});
   if(!res.ok)throw Error("Google did not return the approved voice. Your account may have been charged; no automatic retry.");
   const j=await res.json(),outputs=(Array.isArray(j.steps)?j.steps:[]).filter(s=>s.type==="model_output").flatMap(s=>Array.isArray(s.content)?s.content:[]),audio=outputs.filter(x=>x.type==="audio");
   if(j.status!=="completed")throw Error("Google did not complete the voice sample. No automatic retry.");
   if(j.model&&j.model!==v.model)throw Error("Google returned a different voice model. No automatic retry.");
   if(audio.length!==1||outputs.some(x=>!["audio","text"].includes(x.type)))throw Error("Google did not return exactly one audio recording. No automatic retry.");
   return googlePcm(audio[0],maxSeconds);
}
async function legacyPlayback(voice,script,direction,key,fetcher=fetch){
 if(!key||!gnames.has(voice))throw Error("Saved voice unavailable");
 const pcm=await googleSpeech({voice,model:"gemini-3.8-flash-tts",direction},script,key,fetcher,120);
 return b64(wav(pcm,120,.1));
}
async function synthesize(v,script,key,fetcher=fetch){
 if(!key)throw Error("Add the saved voice provider key first.");
 if(v?.age==="Kid")throw Error("Choose an adult voice.");
 let res,pcm;
 if(v?.provider==="eleven"&&/^el:[A-Za-z0-9_-]{8,80}$/.test(v.voice)){
   res=await fetcher("https://api.elevenlabs.io/v1/text-to-speech/"+encodeURIComponent(v.voice.slice(3))+"?output_format=pcm_24000",{method:"POST",signal:AbortSignal.timeout(90000),headers:{"Content-Type":"application/json","xi-api-key":key,Accept:"application/octet-stream"},body:JSON.stringify({text:script,model_id:"eleven_multilingual_v2"})});
   if(!res.ok||!(/^(audio\/pcm|audio\/l16|audio\/raw|application\/octet-stream)(;|$)/i.test(res.headers.get("content-type")||"")))throw Error("ElevenLabs did not return the saved voice. Your account may have been charged; no automatic retry.");
   pcm=new Uint8Array(await res.arrayBuffer());
 }else if((!v?.provider||v.provider==="google")&&gnames.has(v.voice)&&v.model==="gemini-3.8-flash-tts"){
   pcm=await googleSpeech(v,script,key,fetcher);
 }else if((!v?.provider||v.provider==="google")&&gnames.has(v.voice)&&["gemini-3.1-flash-tts-preview","gemini-2.5-flash-preview-tts"].includes(v.model)){
   res=await fetcher("https://generativelanguage.googleapis.com/v1beta/models/"+v.model+":generateContent",{method:"POST",signal:AbortSignal.timeout(90000),headers:{"Content-Type":"application/json","x-goog-api-key":key},body:JSON.stringify({contents:[{parts:[{text:String(v.direction||"Speak naturally.").slice(0,1000)+"\nSpeak only the following script, exactly as written; do not read the instructions.\n\n"+script}]}],generationConfig:{responseModalities:["AUDIO"],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:v.voice}}}}})});
   if(!res.ok)throw Error("Google did not return the saved voice. Your account may have been charged; no automatic model change or retry.");
   const j=await res.json(),cand=j.candidates||[],parts=cand[0]?.content?.parts||[],p=parts.filter(x=>x.inlineData);
   if(cand.length!==1||cand[0].finishReason!=="STOP"||p.length!==1||!/^audio\/(?:L16|pcm);\s*(?:codec=pcm;\s*)?rate=24000$/i.test(p[0].inlineData.mimeType||""))throw Error("Google returned an unsupported audio format; no automatic retry.");
   pcm=Uint8Array.from(atob(p[0].inlineData.data),x=>x.charCodeAt(0));
 }else throw Error("Saved voice model unsupported. Choose and approve a supported voice first.");
 return b64(wav(pcm));
}
root.DCVoiceAudio={synthesize,legacyPlayback,wav,b64,supportsGoogle38:true};
})(globalThis);
