// No network or video generation. The three pilot plans must be identical
// in the preview and the submitted five-shot list, with exact 3-second timing.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const root=path.join(__dirname,"../.."),read=p=>fs.readFileSync(path.join(root,p),"utf8");
const data=read("hq/ready/data.js"),ready=read("hq/ready/ready.js"),w={};
new Function("window",data)(w);
const select=ready.match(/^const pv=\(m,x\)=>.*;$/m)[0];
const shot=ready.match(/^const shots=\(m,x\)=>.*;$/m)[0];
const make=new Function(select+"\n"+shot+"\nreturn shots;")();
const pilot=["skin-prep","everything-shower","pasta-night"];
for(const id of pilot){
  const m=w.READY.list.find(m=>m.id===id);
  assert.ok(m);
  for(const pid of m.opt?["","pr1"]:["pr1"]){
    for(let end=0;end<3;end++){
      const list=make(m,{pid,end});
      assert.equal(list.length,5);
      list.forEach((s,i)=>{
        assert.ok(s.startsWith(i*3+"–"+(i+1)*3+"s · "),id+" shot "+i);
        assert.ok(s.length<=240,id+" shot too long");
        assert.ok(/sound|rustle|sizzle|tap|sauce/i.test(s),id+" missing sound");
      });
      assert.ok(!/undefined|\{setting\}/.test(list.join(" ")));
    }
  }
}
const shower=w.READY.list.find(m=>m.id==="everything-shower");
assert.ok(/Fully dressed/.test(shower.d));
assert.ok(!/\brobe\b|\bshower\b/i.test([...shower.shots,...shower.ends].join(" ")));
assert.ok(/product/.test(shower.shots[0]));assert.ok(/the one product/.test(shower.shots[3])); // two bottles showed up here on Dec 25
assert.ok(/Exactly ONE of the product exists/.test(read("supabase-functions/studio-make/ready.ts")));
const pasta=w.READY.list.find(m=>m.id==="pasta-night");
assert.ok(/already made/.test(pasta.shots[0])&&/same spaghetti/.test(pasta.shots[1])&&/waiting plate/.test(pasta.shots[2]));
assert.ok(ready.includes("st=shots(m,x)")&&ready.includes("shots:st"));
assert.ok(ready.includes("await payHold({ who:star.name, what:\"Film the video:"));
assert.ok(ready.includes("FILM_CR=123"));
assert.ok(read("hq/index.html").includes("20261225pilot2"));
console.log("3 templates, 12 ending/product combinations: timing, continuity, sound and existing payment path passed.");
