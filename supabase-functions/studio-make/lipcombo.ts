// The lip combo recipe: eight pictures, her approval, then four short clips that each go from a start picture to a finished one.
// It copies the method that worked live on Dec 23 2026 (Ann's lip combo). Test only, used by director.ts.
type Ref={role:string,path:string,bucket:string};
type Pic={key:string,label:string,order:number,from?:string,tool?:"liner"|"color"|"gloss",change?:string,fresh?:boolean};
const BAND="a wide, rich, deep band of liner around both lips, a quarter of the lip deep, solid at both outer corners, in the exact shade of the liner photo";
const NAME={liner:"lip liner",color:"lip color",gloss:"gloss"} as const;
// In the order they are made. The first one sets her lips, light and framing for every close-up after it.
export const PICS:Pic[]=[
  {key:"gloss0",label:"Lip color on, gloss next",order:5,tool:"gloss",fresh:true},
  {key:"gloss1",label:"Gloss on",order:6,from:"gloss0",tool:"gloss",change:"Both lips now wear a thick, even coat of the gloss: wet, glassy and juicy, with big bright reflections across the whole lower lip and the cupid's bow, and no drips. The gloss has moved down and away to the lower right, no longer touching her lips. The liner band and the lip color stay."},
  {key:"liner1",label:"Liner done",order:2,from:"gloss0",tool:"liner",change:"Swap the gloss for the lip liner, its tip just leaving the lower lip. Remove the lip color: the center of both lips is bare, natural, matte lip. The wide, deep liner band stays exactly the same."},
  {key:"liner0",label:"Bare lips",order:1,from:"liner1",tool:"liner",change:"Remove all the liner. Both lips are completely bare: her natural lip color, smooth and moisturized, no makeup on them at all. The liner tip just touches the outer corner of the upper lip, ready to start."},
  {key:"color0",label:"Lip color next",order:3,from:"liner1",tool:"color",change:"Swap the lip liner for the lip color, its colored end or applicator just touching the center of the lower lip. The center of both lips is still bare and matte. The wide, deep liner band stays exactly the same."},
  {key:"color1",label:"Lip color on",order:4,from:"color0",tool:"color",change:"The center of both lips now wears smooth, even lip color in the exact shade of its photo, softly blended into the wide, deep liner band, no gloss. The lip color has moved down and away to the lower right, no longer touching her lips."},
  {key:"face0",label:"Finished look",order:7,fresh:true},
  {key:"face1",label:"Showing it off",order:8,from:"face0",change:"Turn her head a little toward the light and lift her chin slightly, lips softly parted, so bright light glints across both glossy lips. Same makeup, hair and jewelry."},
];
const QUIET=" No sound, no text.",HAND="Realistic hand and nails, warm hard sunlight. Smooth, satisfying, real-time motion.",ONE="One continuous beauty macro shot, no cuts, camera locked still. ";
export const CLIPS=[
  {key:"liner",label:"liner",from:"liner0",to:"liner1",seconds:5,kie:41,prompt:ONE+"The lip liner draws smoothly along the edge of her full lips, from the outer corner over the upper lip and then along the lower lip, in slow confident strokes. Everywhere the tip passes it leaves rich, deep liner pigment that is feathered inward and builds steadily into a wide, thick band around both lips, solid at both corners, while the center stays bare and matte. The pigment appears only where the tip has touched, gradually, never all at once. Her lips stay softly parted and move only a little. The final look is reached well before the end and the liner rests. The liner keeps its shape, its tip and its lettering unchanged. "+HAND+" No gloss, no wetness, no drips."+QUIET},
  {key:"color",label:"lip color",from:"color0",to:"color1",seconds:4,kie:32.8,prompt:ONE+"The lip color glides slowly across the center of her full lower lip, side to side, then across the center of the upper lip, pressing softly so the lips give a little. Everywhere it passes it leaves smooth, creamy, even color, only in the center, melting softly into the wide, deep liner band. The band stays exactly as wide and dark as at the start. Then the hand lifts the lip color down and away to the lower right. Her lips stay softly parted and move only a little. The finish is creamy, not wet: no gloss, no drips. The product keeps its shape, color and lettering unchanged. "+HAND+QUIET},
  {key:"gloss",label:"gloss",from:"gloss0",to:"gloss1",seconds:5,kie:41,prompt:ONE+"The tip of the gloss glides slowly and smoothly across her full lower lip, from the center to one side and back, then lightly along the upper lip, leaving an even coat of gloss. Everywhere the tip passes, the lips turn wet, glassy and juicy, and bright sunlight glints slide across the shine. The gloss clings to the lips and never drips, hangs or runs. Her lips stay softly parted and move only a little. Then the hand lifts the gloss down and away to the lower right and the lips catch the light. The wide, deep liner band and the lip color never smear or change color. The gloss keeps its shape and its label stays sharp and unchanged. "+HAND+QUIET},
  {key:"look",label:"finished look",from:"face0",to:"face1",seconds:4,kie:32.8,prompt:"One continuous beauty close-up, no cuts, camera locked still. She looks into the camera with calm confidence, blinks once naturally, then slowly turns her head a little and lifts her chin, showing off her finished glossy lips. As she turns, warm sunlight slides across the lips and the gloss glints. Her lips stay softly parted. She holds the pose with a hint of a smile in her eyes. Her face, eyes, hair, jewelry, makeup, lip color and wide, deep liner stay exactly the same. Realistic skin, smooth real-time motion. No talking, no hands."+QUIET},
];
export const isCombo=(m:any)=>m?.recipe==="combo";
// The most each part can cost her: a fixed ceiling a little above what each kind of part really cost in the live test.
export function comboParts(pm:number,vm:number,id:()=>string){
  if(!Number.isFinite(pm)||pm<=0||pm>10||!Number.isFinite(vm)||vm<=0||vm>10)return null;
  const up=(kie:number,m:number)=>Math.ceil(kie*0.5*m-1e-9);
  const jobs:any[]=PICS.map((x,i)=>({id:id(),mode:"scene",step:x.key,cap:up(x.fresh?18.5:13,pm),markup:pm,...(i===1?{gate:"look"}:{})}));
  CLIPS.forEach((x,i)=>jobs.push({id:id(),mode:"ready",step:x.key,cap:up(x.kie,vm),markup:vm,...(i===0?{gate:"pictures"}:{})}));
  return {jobs,max:jobs.reduce((n,j)=>n+j.cap,0)};
}
const keep=(role:string)=>"the real "+role+", for its shade only, this item must not appear";
// Which pictures a new still is made from, and what it is asked for. path(key) is a finished picture of this same run.
export function comboStill(p:any,job:any,path:(key:string)=>string|null,old:string|null,editable:(s:string)=>boolean){
  const x=PICS.find(q=>q.key===job.step)!,pic=(role:string,at:string):Ref=>({role,path:at,bucket:"scene-pictures"}),fix=String(job.fix||"").trim();
  const tool:Ref[]=x.tool?[{...p.refs[x.tool],role:"the real "+NAME[x.tool]+", the only product she holds"}]:[];
  const held=x.tool?["The one product in her hand is the "+NAME[x.tool]+". Copy its shape, material, label and the color of its tip or colored end exactly from its photo."]:[];
  const end="Realistic photo, vertical 9:16. No captions or added text.",names=(l:Ref[])=>l.map((r,i)=>"Picture "+(i+1)+": "+r.role).join(". ");
  // Her correction edits the picture she saw. Only a wrong framing or person starts that picture again.
  const redo=!!old&&!!fix&&editable(fix),base=redo?old:x.from?path(x.from):null;
  if(x.from&&!base)return null;
  if(base){
    const list=[pic("the picture to edit",base),...tool],change=redo?fix:x.change!+(fix?" The last try was wrong. Correct this: "+fix:"");
    return {list,prompt:["Edit Picture 1. Change ONLY this: "+change,"Keep everything else exactly as it is in Picture 1: the same woman, framing, lip shape, "+(x.key.startsWith("face")?"makeup, hair, clothes, place":"skin, hand and nails, the makeup not mentioned")+" and light.",...held,names(list),end].join("\n")};
  }
  const wrong=fix?["The last try was wrong. Correct this: "+fix]:[],who:Ref[]=[...(p.face?[p.face]:[]),...(x.tool&&p.face?[]:[p.identity])],shades:Ref[]=[{...p.refs.liner,role:keep("lip liner")},{...p.refs.color,role:keep("lip color")}];
  const shade="Exact shades: the liner on her lips is the liner photo's color, full strength and wide enough to see from across a room, never a thin line. The lip color is the lip color photo's color. Same hue, never pinker, more purple or darker.";
  if(x.tool){
    const list=[...who,...tool,...shades];
    return {list,prompt:["EXTREME CLOSE-UP of the mouth. A realistic vertical 9:16 starting still for a beauty film.","THE ONE OBJECT IN HER HAND IS THE GLOSS. No pencil, no lipstick.",
      "Crop: beauty macro, camera straight on and still, from the tip of the nose to the chin. The mouth is so close that its two corners nearly touch the left and right edges of the frame. No eyes, no hair, no shoulders, no clothes, no table.",
      "Lips: full, plump and softly parted with a small glimpse of clean white teeth, smooth and moisturized. Light: hard, warm, late-day sun from one side, with crisp bright highlights on the lips and skin and clear soft-edged shadows. Rich color, strong contrast, razor-sharp detail, real skin.",
      "Lips now: "+BAND+", melting into the lip color, which sits only in the center. No shine yet.",
      "In the frame with the lips: her fingertips with long glossy almond nails, coming in low from the RIGHT edge so both lips stay in full view, hold only the gloss, its applicator tip (same material and color as in its photo, metal if it is metal there) just touching the center of the lower lip. No other product anywhere.",
      ...held,shade,"The same woman, skin tone and lip shape as her reference. Never copy its framing, pose or clothes.",names(list),...wrong,end].join("\n")};
  }
  const shine=path("gloss1");if(!shine)return null;
  const list=[...who,pic("her finished lips in close-up: copy this lip makeup exactly",shine),...(["outfit","place"].filter(k=>p.refs[k]).map(k=>p.refs[k])),...shades];
  return {list,prompt:["A realistic vertical 9:16 still for a beauty film.","Framing: tight beauty close-up of her whole face from the hairline to the chin, camera straight on, lips the clear star. Hard, warm, late-day sun from one side, crisp highlights, rich contrast.",
    "The member's idea, for the place, clothes and mood only: "+p.vision,"The same exact woman as her reference: face, skin, hair and jewelry. She looks calmly into the camera, lips softly parted, hands out of the frame. No products in view.",
    "Background: "+(p.refs.place?"the place from its picture":"the place from the idea, or a warm room by a window")+", softly blurred, never a plain studio wall.",
    "Both lips, upper and lower, match the close-up: "+BAND+", melting into the lip color in the center, under a glassy high shine.",shade,names(list),...wrong,end].join("\n")};
}
export function comboClip(job:any,path:(key:string)=>string|null){
  const x=CLIPS.find(q=>q.key===job.step)!,start=path(x.from),end=path(x.to);
  return start&&end?{start,end,seconds:x.seconds,prompt:x.prompt}:null;
}
