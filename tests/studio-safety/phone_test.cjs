// The phone test page borrows the studio's joining and saving code from hq/index.html. If that code moves, this fails instead of the page.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),root=path.join(__dirname,"../../hq"),s=fs.readFileSync(root+"/index.html","utf8"),page=fs.readFileSync(root+"/phone-test/index.html","utf8");
const cut=(a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>0&&j>i,a);return s.slice(i,j);};
const code=cut("function vdMime(){","function vdStory(")+cut("const LC_CUTS=","// Everything is filmed and paid.")+cut("async function saveFile(","let mcSeq=")+cut("const onPhone =","\n")+"\n"+cut("const inApp =","\n");
new Function(code); for(const n of ["function vdJoin","function vdTapPlayers","function lcJoin","function lcMp4","function dcFilm","function vdFilm"]) assert.ok(code.includes(n));
for(const f of page.match(/"[a-z0-9]+\.mp4"/g)) assert.ok(fs.existsSync(root+"/phone-test/"+f.slice(1,-1)),f);
assert.ok(!/supabase|functions\/v1|studio-make/i.test(page)); assert.ok(page.includes("if(LIVE)")); console.log("PASS phone test page uses the studio's own joining code, free clips, no server");
