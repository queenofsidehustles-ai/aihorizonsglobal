import { realismPrompt } from "../_shared/realism.mjs";
// Pure validation and provider task contract; no keys or automatic fallback.
const GOOGLE=new Set("Leda Aoede Zephyr Laomedeia Kore Sulafat Despina Achernar Gacrux Vindemiatrix Puck Achird Zubenelgenubi Umbriel Orus Iapetus Algieba Schedar Charon Algenib Rasalgethi Sadaltager".split(" "));
export function voiceProfile(v){
 if(!v||v.age==="Kid")throw Error("Choose an adult saved voice");
 if(v.provider==="eleven"&&/^el:[A-Za-z0-9_-]{8,80}$/.test(v.voice))return {provider:"eleven",voice:v.voice,model:"eleven_multilingual_v2",label:String(v.name||"ElevenLabs").slice(0,100)};
 if((!v.provider||v.provider==="google")&&GOOGLE.has(v.voice)&&["gemini-3.8-flash-tts","gemini-3.1-flash-tts-preview","gemini-2.5-flash-preview-tts"].includes(v.model))return {provider:"google",voice:v.voice,model:v.model,direction:String(v.direction||"Speak naturally.").slice(0,1000),label:v.voice};
 throw Error("Choose a supported saved voice; no model substitution");
}
export function wavDuration(bytes){
 // Accept only the canonical WAV written by the browser, 24kHz mono 16-bit PCM.
 if(!(bytes instanceof Uint8Array)||bytes.length<48044||bytes.length>1440044)throw Error("Voice audio must be 1–30 seconds");
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),s=(o,n)=>String.fromCharCode(...bytes.slice(o,o+n));
 if(s(0,4)!=="RIFF"||s(8,8)!=="WAVEfmt "||s(36,4)!=="data"||d.getUint32(4,true)!==bytes.length-8||d.getUint32(16,true)!==16||d.getUint16(20,true)!==1||d.getUint16(22,true)!==1||d.getUint32(24,true)!==24000||d.getUint32(28,true)!==48000||d.getUint16(32,true)!==2||d.getUint16(34,true)!==16||d.getUint32(40,true)!==bytes.length-44||(bytes.length-44)%2)throw Error("Unsupported voice audio format");
 let signal=false;for(let i=44;i<bytes.length;i+=2){if(Math.abs(d.getInt16(i,true))>16){signal=true;break;}}
 if(!signal)throw Error("Audio is silent");
 return Math.ceil((bytes.length-44)/48);
}
export function talkingTask(image,audio,motion=""){
 if(!image||!audio)throw Error("Approved sources unavailable");
 return {model:"longcat/avatar-1-6",input:{image_url:image,audio_url:audio,resolution:"720p",nsfw_checker:true,prompt:realismPrompt("Natural realistic talking to camera, modest expressive face and movements. Preserve the source portrait, setting, appearance and the supplied audio."+(motion?" "+motion:"")+" No additional speech or music.",true,4900)}};
}
export async function downloadVideo(raw,hosts,fetcher=fetch){
 let u;try{u=new URL(raw);}catch{return null;}
 if(u.protocol!=="https:"||u.username||u.password||u.port||!hosts.includes(u.hostname))return null;
 try{const r=await fetcher(u.href,{redirect:"error",signal:AbortSignal.timeout(90000)});
 const limit=100*1024*1024;if(!r.ok||!r.body||Number(r.headers.get("content-length")||0)>limit)return null;
 const rd=r.body.getReader(),chunks=[];let size=0;
 for(;;){const z=await rd.read();if(z.done)break;size+=z.value.length;if(size>limit){await rd.cancel();return null;}chunks.push(z.value);}
 const b=new Uint8Array(size);let off=0;for(const c of chunks){b.set(c,off);off+=c.length;}
 return size>=16&&String.fromCharCode(...b.slice(4,8))==="ftyp"?b:null;
 }catch{return null;}
}

// Short lines fit the existing 30-second recording limit; the actual measured
// WAV duration still wins. No unreviewed truncation or automatic retry.
export function inlineScript(raw){
 const s=typeof raw==="string"?raw.trim():"";
 if(s.length<3||s.length>400||s.split(/\s+/).length>60)throw Error("Keep your words short (up to 60 words and 400 characters)");
 return s;
}
export function inlineMotion(raw,forFilm=false){
 const m=typeof raw==="string"?raw.trim():"";
 if(m.length>400)throw Error("Keep the movement under 400 characters");
 if(!forFilm)return m;
 return (m?"Requested movement: "+m+". ":"")+"Use small natural movements that fit the source picture. One steady shot; keep the person's face, setting, and outfit consistent. Follow only the supplied recording; never add speech.";
}
