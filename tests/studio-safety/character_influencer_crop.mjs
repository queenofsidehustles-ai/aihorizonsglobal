import assert from "node:assert/strict";
import {cropPng,cropRect,decodePng,encodePng,kitchenDetailPng} from "../../supabase-functions/studio-influencer/crop.mjs";
import "../../hq/world/influencer-ui.js";
let n=0;const ok=(cond,msg)=>{assert.ok(cond,msg);console.log("PASS "+msg);n++};
const W=768,H=1344,C=3,data=new Uint8Array(W*H*C);
// Synthetic kitchen geometry: pale background; 60x84 pixel head at same relative
// position as the distant Ann portrait, plus a colored counter and torso.
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*C;const head=x>=423&&x<483&&y>=550&&y<634,body=x>=385&&x<520&&y>=634&&y<805;const rgb=head?[111,55,33]:body?[170,125,90]:[226,223,217];data.set(rgb,i);}
const source=encodePng(W,H,C,data);const start=performance.now();
const a=cropPng(source,150,64,52),out=decodePng(a.bytes);console.log("Crop time ms:",Math.round(performance.now()-start));
ok(a.rect.w===504&&a.rect.h===896&&out.w===756&&out.h===1344,"Ann-size source supports only a modest 150% crop with sufficient native pixels");
ok(a.rect.x===169&&a.rect.y===233,"camera pans to keep face and upper body in view");
let occupied=0;for(let i=0;i<out.pixels.length;i+=3)if(out.pixels[i]===111&&out.pixels[i+1]===55&&out.pixels[i+2]===33)occupied++;
ok(occupied>60*84*1.7,"subject is actually larger, not a new AI image with a similar wide shot");
ok(a.bytes.length>0&&decodePng(source).w===W,"original is still unchanged");
for(const z of [110,115,125,135,145,150])for(const px of [0,64,100])for(const py of [0,52,100])assert.deepEqual(DCInfluencer.cropRect(W,H,z,px,py),cropRect(W,H,z,px,py));
ok(true,"54 preview geometries precisely match server crop");
assert.throws(()=>cropRect(W,H,300,64,52));assert.throws(()=>DCInfluencer.cropRect(W,H,300,64,52));assert.throws(()=>cropRect(480,854,150,50,50));assert.throws(()=>cropPng(Uint8Array.of(1,2,3),125,50,50));ok(true,"reject grainy threefold crop, low native pixels and unsupported source in preview and server");
const detail=kitchenDetailPng(source),room=decodePng(detail.bytes);
ok(room.w===629&&room.h===629&&detail.rect.x===70&&detail.rect.y===465,"room detail removes wide establishing-shot ceiling and floor");
const pixelIndex=(detail.rect.y*W+detail.rect.x)*C;
ok(room.pixels.subarray(0,3).every((v,i)=>v===data[pixelIndex+i]),"room detail keeps native source pixels without upscaling");
ok(kitchenDetailPng(Uint8Array.of(1,2,3))===null,"unsupported room format falls back safely");
const corrupt=source.slice();corrupt[30]^=1;assert.throws(()=>decodePng(corrupt));ok(true,"invalid PNG checksum rejected");
console.log(n+" deterministic crop geometry/codec checks passed");
