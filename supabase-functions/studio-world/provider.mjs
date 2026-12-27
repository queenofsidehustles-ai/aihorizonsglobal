// No fallbacks and no automatic repeat of a paid POST. Fetch is injectable for tests.
const BASE="https://api.kie.ai/api/v1";
export async function request(key,path,body,fetcher=fetch){
 try{
  const r=await fetcher(BASE+path,{method:body?"POST":"GET",signal:AbortSignal.timeout(60000),headers:{Authorization:"Bearer "+key,...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const j=await r.json().catch(()=>null);
  if(!j||typeof j!=="object")return {code:r.status,sure:false,data:null};
  return {code:Number(j.code??r.status),sure:j.code!=null,data:j.data};
 }catch{return {code:503,sure:false,data:null};}
}
export async function start(key,task,fetcher=fetch){
 const r=await request(key,"/jobs/createTask",task,fetcher);
 const tid=String(r.data?.taskId||"");
 if(r.code===200&&/^[A-Za-z0-9_-]{1,160}$/.test(tid))return {kind:"working",task:tid};
 // A 5xx, broken reply, or incomplete success could have charged even without an ID.
 if(r.sure&&[400,401,402,403,422,429].includes(r.code)&&!tid)return {kind:"rejected"};
 return {kind:"uncertain"};
}
export async function check(key,tid,fetcher=fetch){
 const r=await request(key,"/jobs/recordInfo?taskId="+encodeURIComponent(tid),undefined,fetcher);
 if(r.code!==200||!r.data||r.data.taskId&&String(r.data.taskId)!==tid)return {kind:"working"};
 const state=String(r.data.state||"");
 if(state==="fail")return {kind:"failed"};
 if(state!=="success")return {kind:"working"};
 let url="";try{const x=JSON.parse(r.data.resultJson||"{}");if(Array.isArray(x.resultUrls)&&typeof x.resultUrls[0]==="string")url=x.resultUrls[0];}catch{}
 const v=r.data.creditsConsumed;
 const cost=v!==null&&v!==undefined&&v!==""&&Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=100000?Number(v):null;
 return {kind:"success",url,cost};
}
const LIMIT=10*1024*1024;
export async function downloadPicture(raw,allowedHosts,fetcher=fetch){
 let u;try{u=new URL(raw);}catch{return null;}
 if(u.protocol!=="https:"||u.port||u.username||u.password||!allowedHosts.includes(u.hostname))return null;
 try{
  // No redirects: an allowlisted host cannot turn into an arbitrary request.
  const r=await fetcher(u.href,{redirect:"error",signal:AbortSignal.timeout(90000)});
  if(!r.ok||Number(r.headers.get("content-length")||0)>LIMIT||!r.body)return null;
  const read=r.body.getReader();let total=0;const chunks=[];
  while(true){const z=await read.read();if(z.done)break;total+=z.value.byteLength;if(total>LIMIT){await read.cancel();return null;}chunks.push(z.value);}
  if(total<20)return null;const bytes=new Uint8Array(total);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.length;}
  const png=bytes[0]===0x89&&bytes[1]===0x50&&bytes[2]===0x4e&&bytes[3]===0x47&&bytes[4]===0x0d&&bytes[5]===0x0a&&bytes[6]===0x1a&&bytes[7]===0x0a;
  const jpg=bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff;
  const webp=String.fromCharCode(...bytes.slice(0,4))==="RIFF"&&String.fromCharCode(...bytes.slice(8,12))==="WEBP";
  return png?{bytes,mime:"image/png",ext:"png"}:jpg?{bytes,mime:"image/jpeg",ext:"jpg"}:webp?{bytes,mime:"image/webp",ext:"webp"}:null;
 }catch{return null;}
}
