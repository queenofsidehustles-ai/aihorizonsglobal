// Deterministic, provider-free framing of an existing trusted PNG.
// Only the authenticated edge calls this with server-owned source bytes.
import {inflateSync,deflateSync} from "node:zlib";
const ERROR="This picture cannot be cropped safely. Your original is saved and no credits were used.";
const fail=()=>{throw Error(ERROR)};
const sig=Uint8Array.of(137,80,78,71,13,10,26,10);
const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=(n&1)?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
const crc=b=>{let n=0xffffffff;for(const x of b)n=crcTable[(n^x)&255]^(n>>>8);return (n^0xffffffff)>>>0;};
const cat=(parts)=>{const b=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let i=0;for(const part of parts){b.set(part,i);i+=part.length;}return b;};
const tag=(bytes,at)=>String.fromCharCode(...bytes.subarray(at,at+4));
function chunk(name,bytes){const b=new Uint8Array(12+bytes.length),d=new DataView(b.buffer);d.setUint32(0,bytes.length);b.set(new TextEncoder().encode(name),4);b.set(bytes,8);d.setUint32(b.length-4,crc(b.subarray(4,b.length-4)));return b;}
const validInt=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
export function cropRect(w,h,zoom,x,y){
 if(!validInt(w,240,4096)||!validInt(h,426,4096)||w*h>6000000||!validInt(zoom,110,150)||!validInt(x,0,100)||!validInt(y,0,100))fail();
 const units=Math.floor(Math.min(w/9,h/16)),n=Math.floor(units*100/zoom),cw=n*9,ch=n*16;
 if(cw<450||ch<800)fail();
 return {x:Math.round((w-cw)*x/100),y:Math.round((h-ch)*y/100),w:cw,h:ch,outW:units*9,outH:units*16};
}
function paeth(a,b,c){const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;}
export function decodePng(b){
 if(!(b instanceof Uint8Array)||b.length<45||b.length>20971520||!sig.every((x,i)=>b[i]===x))fail();
 let w=0,h=0,channels=0,done=false,parts=[],pos=8;const d=new DataView(b.buffer,b.byteOffset,b.byteLength);
 while(pos+12<=b.length){const length=d.getUint32(pos),end=pos+12+length;if(end>b.length)fail();const name=tag(b,pos+4),data=b.subarray(pos+8,end-4);
  if(crc(b.subarray(pos+4,end-4))!==d.getUint32(end-4))fail();
  if(name==="IHDR"){if(pos!==8||length!==13)fail();w=d.getUint32(pos+8);h=d.getUint32(pos+12);const type=data[9];channels=type===2?3:type===6?4:type===0?1:type===4?2:0;
   if(!validInt(w,240,4096)||!validInt(h,426,4096)||w*h>6000000||!channels||data[8]!==8||data[10]||data[11]||data[12])fail();
  }else if(name==="IDAT"){if(!w||done)fail();parts.push(data);}
  else if(name==="IEND"){if(length||end!==b.length)fail();done=true;break;}
  else if(name!=="PLTE"&&name.charCodeAt(0)<97)fail();
  pos=end;
 }
 if(!done||!parts.length)fail();
 const stride=w*channels,expected=(stride+1)*h;let raw;try{raw=inflateSync(cat(parts),{maxOutputLength:expected});}catch{fail();}
 if(raw.length!==expected)fail();
 const out=new Uint8Array(stride*h);for(let row=0;row<h;row++){const offset=(stride+1)*row,f=raw[offset];if(f>4)fail();for(let i=0;i<stride;i++){const at=row*stride+i,a=i>=channels?out[at-channels]:0,b=row?out[at-stride]:0,c=row&&i>=channels?out[at-stride-channels]:0;
  const predict=f===0?0:f===1?a:f===2?b:f===3?((a+b)>>>1):paeth(a,b,c);out[at]=(raw[offset+1+i]+predict)&255;
 }}
 return {w,h,channels,pixels:out};
}
export function encodePng(w,h,c,pixels){
 if(![1,2,3,4].includes(c)||pixels.length!==w*h*c)fail();
 const header=new Uint8Array(13),d=new DataView(header.buffer);d.setUint32(0,w);d.setUint32(4,h);header[8]=8;header[9]=[0,0,4,2,6][c];
 const raw=new Uint8Array((w*c+1)*h);for(let y=0;y<h;y++)raw.set(pixels.subarray(y*w*c,(y+1)*w*c),y*(w*c+1)+1);
 return cat([sig,chunk("IHDR",header),chunk("IDAT",deflateSync(raw,{level:5})),chunk("IEND",new Uint8Array())]);
}
// Bilinear resampling keeps the original output canvas size, but adds no invented detail.
export function cropPng(bytes,zoom,x,y){
 const im=decodePng(bytes),r=cropRect(im.w,im.h,zoom,x,y),out=new Uint8Array(r.outW*r.outH*im.channels);
 const c=im.channels;
 for(let j=0;j<r.outH;j++){const sy=r.y+Math.min(r.h-1,Math.max(0,(j+.5)*r.h/r.outH-.5)),y0=Math.floor(sy),y1=Math.min(r.y+r.h-1,y0+1),dy=sy-y0;
  for(let i=0;i<r.outW;i++){const sx=r.x+Math.min(r.w-1,Math.max(0,(i+.5)*r.w/r.outW-.5)),x0=Math.floor(sx),x1=Math.min(r.x+r.w-1,x0+1),dx=sx-x0;
   for(let k=0;k<c;k++){const a=im.pixels[(y0*im.w+x0)*c+k],b=im.pixels[(y0*im.w+x1)*c+k],d=im.pixels[(y1*im.w+x0)*c+k],e=im.pixels[(y1*im.w+x1)*c+k];out[(j*r.outW+i)*c+k]=Math.round((a+(b-a)*dx)*(1-dy)+(d+(e-d)*dx)*dy);}
  }
 }
 return {bytes:encodePng(r.outW,r.outH,c,out),rect:r};
}

// A close room-detail reference is NOT the portrait crop. Keep native pixels,
// remove most ceiling/floor, and use it solely as supporting decor input.
// decode: for a JPG room picture (its pixels come from the edge's JPG reader). tight: closer still, for a waist-up picture outside the kitchen.
export function kitchenDetailPng(bytes,{tight=false,decode=decodePng}={}){
 let im;try{im=decode(bytes);}catch{return null;}
 if(!im||!validInt(im.w,240,4096)||!validInt(im.h,240,4096)||im.pixels.length!==im.w*im.h*im.channels)return null;
 const side=Math.min(1024,Math.floor(im.w*(tight?.62:.82)),Math.floor(im.h*(tight?.5:.62)));
 if(side<256)return null;
 const x=Math.round((im.w-side)*.5),y=Math.round((im.h-side)*(tight?.75:.65)),c=im.channels;
 const out=new Uint8Array(side*side*c);
 for(let j=0;j<side;j++){
  const i=((y+j)*im.w+x)*c;out.set(im.pixels.subarray(i,i+side*c),j*side*c);
 }
 return {bytes:encodePng(side,side,c,out),rect:{x,y,w:side,h:side}};
}
