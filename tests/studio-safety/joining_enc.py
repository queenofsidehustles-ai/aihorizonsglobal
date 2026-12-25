# Stands in for the AAC encoder that Chrome on Linux doesn't have. Shared by the joining tests.
import base64,subprocess
JS=r'''(()=>{class AE{constructor(o){this.o=o;this.p=[];this.state="unconfigured";}static async isConfigSupported(c){return{supported:c.codec==="mp4a.40.2",config:c};}
configure(c){this.c=c;this.state="configured";}encode(a){const n=a.numberOfFrames,ch=a.numberOfChannels,out=new Float32Array(n*ch);for(let c=0;c<ch;c++){const d=new Float32Array(n);a.copyTo(d,{planeIndex:c,format:"f32-planar"});for(let i=0;i<n;i++)out[i*ch+c]=d[i];}this.p.push(out);}
async flush(){const t=this.p.reduce((a,x)=>a+x.length,0),all=new Float32Array(t);let i=0;for(const x of this.p){all.set(x,i);i+=x.length;}const b=new Uint8Array(all.buffer);let s="";for(let k=0;k<b.length;k+=32768)s+=String.fromCharCode(...b.subarray(k,k+32768));const f=await window.__aac(btoa(s),this.c.sampleRate,this.c.numberOfChannels);let ts=0;f.forEach((q,k)=>{const d=Uint8Array.from(atob(q),c=>c.charCodeAt(0));this.o.output({byteLength:d.length,timestamp:ts,type:"key",copyTo(x){x.set(d);}},k?{}:{decoderConfig:{}});ts+=1024/this.c.sampleRate*1e6;});}close(){this.state="closed";}}window.AudioEncoder=AE;})();'''
def enc(b,rate,ch):
    r=subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(rate),'-ac',str(ch),'-i','-','-c:a','aac','-b:a','160k','-f','adts','-'],input=base64.b64decode(b),capture_output=True).stdout;out=[];i=0
    while i+7<=len(r):
        n=((r[i+3]&3)<<11)|(r[i+4]<<3)|(r[i+5]>>5);h=7 if r[i+1]&1 else 9;out.append(base64.b64encode(r[i+h:i+n]).decode());i+=n
    return out
