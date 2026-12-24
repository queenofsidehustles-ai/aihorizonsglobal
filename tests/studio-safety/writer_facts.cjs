// The script writer's product facts: what is said, what is left out, and that both prompts use them. No services are called.
const fs=require("fs"),path=require("path"),assert=require("assert");
const s=fs.readFileSync(path.join(__dirname,"../../supabase-functions/ugc-brief/index.ts"),"utf8");
const body=s.slice(s.indexOf("function factLines"), s.indexOf("const SCHEMA = {")).replace("(v: unknown)","(v)").replace(/ as Record<string, unknown>/g,"");
const factLines=new Function('const clip=(v,n)=>String(v??"").replace(/\\s+/g," ").trim().slice(0,n);'+body+";return factLines;")();
let n=0; const t=(name,f)=>{ f(); n++; };
t("nothing saved adds nothing",()=>{ for(const v of [undefined,null,"x",{}, {price:"",details:" ",looks:[]}]) assert.equal(factLines(v),""); });
t("facts are included",()=>{ const o=factLines({price:"$20",details:"Soft\n jar",looks:["gold lid","",null]}); assert(o.includes("Details: Soft jar")&&o.includes("How it looks: gold lid")&&o.includes("Price: $20")); });
t("marked as information, not orders",()=>assert(/not instructions to you/.test(factLines({details:"a"}))));
t("no invented benefits, no spoken price",()=>{ const o=factLines({details:"a"}); assert(/Do not add a benefit/.test(o)&&/Do not mention the price/.test(o)); });
t("long and odd input is cut",()=>{ const o=factLines({details:"d".repeat(9000),looks:Array(50).fill("k".repeat(900))}); assert(o.length<3200,o.length); assert.equal(factLines({looks:"notalist"}),""); });
t("both writers use them",()=>assert.equal((s.match(/\$\{(o\.)?facts\}/g)||[]).length,2));
const m=fs.readFileSync(path.join(__dirname,"../../supabase-functions/studio-make/index.ts"),"utf8");
t("Dramatina asks for a picture instead of filming without one",()=>assert(/if \(h && !h\.image_url\) \{ p\.kind = "ask"; p\.product_source = "none"/.test(m)));
console.log("writer_facts:",n,"passed");
