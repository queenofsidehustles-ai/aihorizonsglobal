// What the character is DOING in each room while talking (Dec 28 2026). Built in, so nobody has to write it.
// pose: the still picture. move: what happens while talking. frame: "waist" keeps the face big; "seated" shows more of the body when the action needs it.
// Every action touches something in the room, which is what stops the room from looking like a flat backdrop.
// The page shows the same ids and names (hq/world/influencer-ui.js); a test keeps the two lists equal.
import {talkOf} from "./templates.mjs";
const A=(id,label,frame,pose,move)=>({id,label,frame,pose,move});
export const ACTIONS={
 kitchen:[
  A("cocoa","Making hot cocoa","waist","standing at the counter, one hand holding a warm mug and the other holding a spoon in it, light steam rising","slowly stirs the mug, then rests the spoon and holds the mug in both hands"),
  A("cooking","Cooking at the stove","waist","standing at the stove turned toward the camera, one hand on a wooden spoon resting in a pan","gently stirs the pan, looking down for a moment and then back to the camera"),
  A("fridge","Opening the fridge","waist","standing beside the open fridge, one hand on its door, turned toward the camera with the lit shelves beside the shoulder","keeps a hand on the open fridge door, glances inside once, then turns back to the camera"),
  A("glass","Grabbing a glass","waist","standing at the counter by an open cabinet, one hand setting a clear glass on the counter","sets the glass down softly and rests a hand beside it"),
  A("magazine","Reading a magazine at the island","waist","sitting on a stool at the island, forearms on the countertop, a plain open magazine with no readable words under the hands","turns one page, then looks up and leans in slightly on the forearms"),
  A("chopping","Preparing fruit","waist","standing at the counter arranging whole fruit in a bowl with both hands, no knife","places one piece of fruit in the bowl, then rests both hands on the counter"),
  A("leaning","Leaning on the counter","waist","leaning one hip against the counter, one hand flat on the countertop and a coffee cup in the other","shifts weight naturally and lifts the cup a little without drinking")
 ],
 podcast_room:[
  A("host","Sitting in the host's chair","waist","sitting IN the host's chair at the desk, back against the chair, forearms resting on the desk, the microphone on its stand just to one side and pointed toward the mouth","talks into the microphone like a real host, small nods, one hand opening naturally above the desk"),
  A("lean-in","Leaning in to the mic","waist","sitting in the host's chair, leaning forward with elbows on the desk and hands loosely together, the microphone just to one side","leans in a little as if sharing a secret, then eases back into the chair"),
  A("notes","Holding note cards","waist","sitting in the host's chair, holding blank note cards low above the desk, the microphone just to one side","glances at the note cards once, lowers them to the desk and looks back to the camera"),
  A("headphones","Wearing headphones","waist","sitting in the host's chair wearing plain headphones, one hand resting on the desk, the microphone just to one side","touches one ear cup lightly, then rests the hand on the desk"),
  A("mug","With a warm mug","waist","sitting back in the host's chair, both hands around a plain mug resting on the desk, the microphone just to one side","turns the mug a little on the desk, then opens one hand while making a point")
 ],
 living_room:[
  A("sofa","Sitting back on the sofa","waist","sitting deep in the corner of the sofa, back against the cushions, one arm resting along the armrest, a cushion pressed beside the body","settles into the sofa and opens one hand while making a point"),
  A("sofa-legs","Curled up on the sofa","seated","sitting on the sofa with legs tucked to one side, one elbow on the back of the sofa, sinking naturally into the cushions","leans the head slightly toward the hand on the sofa back, then gestures softly"),
  A("coffee-table","Pouring tea at the coffee table","seated","sitting on the edge of the sofa, leaning forward to a coffee table with a teapot and cup, one hand on the cup","turns the cup on its saucer, then sits up and looks at the camera"),
  A("book","Reading a book","waist","sitting in the seat with an open book with no readable words in the lap","closes the book over one finger and looks up to the camera"),
  A("flowers","Arranging flowers","waist","standing at a table in the room, both hands arranging flowers in a vase","adjusts one stem, then rests a hand on the table"),
  A("window","By the window","waist","standing close beside the window, one hand holding the edge of the curtain, window light falling across one side of the face","lets go of the curtain and turns toward the camera")
 ],
 bedroom:[
  A("bed-edge","Sitting on the edge of the bed","seated","sitting on the edge of the bed, one hand pressed into the bedding so it dips","smooths the bedding once, then rests both hands in the lap"),
  A("in-bed","Sitting up in bed with coffee","waist","sitting up in bed against the pillows and headboard, covers over the legs, both hands around a mug","holds the mug close at chest height and nestles into the pillows"),
  A("make-bed","Fluffing the pillows","waist","standing beside the bed holding a pillow with both hands","gives the pillow a gentle squeeze and sets it on the bed"),
  A("journal","Writing in a journal","seated","sitting on the bed with a plain open notebook in the lap, a pen in one hand","writes for a moment, then looks up at the camera"),
  A("curtains","Opening the curtains","waist","standing at the window, one hand drawing the curtain aside, morning light across the face","draws the curtain a little further and turns to the camera")
 ],
 bathroom:[
  A("face-cloth","Freshening up","waist","standing at the vanity with a small towel held in both hands at chest height","folds the towel and sets it on the counter"),
  A("cream","Putting on hand cream","waist","standing at the vanity, rubbing cream into the hands above the counter","slowly rubs the cream into both hands"),
  A("tub-edge","Sitting on the edge of the tub","seated","fully dressed or in a closed robe, sitting on the edge of the bathtub, one hand resting on the rim","trails a hand along the rim of the tub, then rests it in the lap"),
  A("candle","Setting out a candle","waist","standing at the counter, one hand placing a lit candle in a glass holder","slides the candle gently into place and rests a hand on the counter"),
  A("hair","Fixing hair","waist","standing at the vanity turned toward the camera, one hand smoothing the hair behind one ear","smooths the hair once, then rests the hand on the counter")
 ],
 closet:[
  A("rack","Choosing from the rack","waist","standing beside the hanging clothes, one hand holding a hanger out from the rack","slides one hanger along the rail, then turns to the camera"),
  A("hold-up","Holding up an outfit","waist","holding a garment on its hanger in front of one shoulder","tilts the garment slightly to look at it, then looks back to the camera"),
  A("shoes","Picking shoes","seated","sitting on the closet bench holding one shoe in both hands, more shoes on the shelf behind","turns the shoe to look at it, then lowers it to the lap"),
  A("bag","Reaching for a handbag","waist","standing at the shelves, one hand on a plain handbag on a shelf at shoulder height","lifts the handbag down and holds it at the waist"),
  A("jewelry","Putting on a bracelet","waist","standing at the dressing surface, fastening a bracelet on one wrist","fastens the bracelet, then lowers both hands")
 ],
 gym:[
  A("weights","Lifting light weights","waist","standing on the gym floor holding one light dumbbell at the waist, the weight rack close beside","does one slow, small curl, then holds the dumbbell at the waist"),
  A("bench","Resting on the bench","seated","sitting on the workout bench, forearms on the knees, a small towel around the neck","dabs the neck with the towel, then rests the forearms back on the knees"),
  A("mat","Stretching on the mat","seated","sitting on an exercise mat with legs crossed, one arm reaching gently to the side","eases out of the stretch and rests both hands on the knees"),
  A("treadmill","Walking on the treadmill","waist","walking slowly on the treadmill, one hand on the rail","walks at an easy, steady pace, one hand staying on the rail"),
  A("water-break","Taking a water break","waist","standing beside the equipment, one hand on it and a plain water bottle in the other","lowers the water bottle and leans a hand on the equipment"),
  A("lace-up","Tying a shoelace","seated","sitting on the workout bench leaning forward, both hands at the laces of one sneaker, face up toward the camera","finishes the lace, then sits up and rests the hands on the knees")
 ],
 car:[
  A("seat","Settled in the seat","waist","sitting in the parked car's seat with the seat belt on, one hand resting on the door armrest","relaxes into the seat and gestures with one hand"),
  A("coffee","With a coffee","waist","sitting in the parked car's seat, holding a plain takeaway cup at chest height","lowers the cup a little and leans toward the camera"),
  A("sunglasses","Taking off sunglasses","waist","sitting in the parked car's seat, holding sunglasses in one hand just below the chin, eyes visible","lowers the sunglasses to the lap and looks at the camera"),
  A("bag-search","Looking in a bag","waist","sitting in the parked car's seat with a plain handbag open in the lap, one hand inside it","looks in the bag for a moment, then looks up to the camera")
 ],
 backyard:[
  A("water-plants","Watering the plants","waist","standing beside the plants, holding a small watering can tilted over a pot","waters the plant gently, then holds the can upright"),
  A("patio-chair","Relaxing in a patio chair","seated","sitting back in the outdoor chair, one arm on the armrest, a glass of iced tea in the other hand","sinks back into the chair and lifts the glass slightly while talking"),
  A("set-table","Setting the outdoor table","waist","standing at the outdoor table, both hands placing a plate on it","sets the plate down and rests both hands on the table"),
  A("herbs","Tending the garden","seated","kneeling beside the garden bed, one hand holding a leafy plant","touches the leaves, then sits back and looks at the camera"),
  A("stroll","Walking the path","waist","standing on the garden path in mid-step, one hand brushing the leaves beside it","takes one slow small step forward, hand brushing the leaves")
 ],
 pool:[
  A("lounge","On a lounge chair","seated","reclining on a pool lounge chair with the backrest raised, legs stretched along the chair, one arm resting behind the head","shifts comfortably on the lounge chair and gestures with one hand"),
  A("feet-in","Feet in the water","seated","sitting on the pool's edge, feet and lower legs in the water with ripples around them, hands resting on the coping, clothes dry","moves the feet slowly in the water, making small ripples"),
  A("cold-drink","Holding a cold drink","waist","sitting at the poolside seat, holding a tall iced drink at chest height","swirls the ice gently and lowers the glass"),
  A("sunhat","Adjusting a sun hat","waist","sitting on the poolside seat wearing a wide sun hat, one hand on its brim, face fully lit and visible","tips the brim up a little, then lowers the hand"),
  A("pool-magazine","Reading by the pool","seated","sitting on a pool lounge chair with a plain open magazine with no readable words on the lap","turns a page, then looks up to the camera"),
  A("laptop","Working by the pool","seated","sitting at a dry poolside table with a plain laptop open, hands on its keys","types for a moment, then looks up and rests both hands on the table")
 ],
 exterior:[
  A("front-door","At the front door","waist","standing at the entrance, one hand on the door handle, turned back toward the camera","keeps a hand on the door and turns toward the camera"),
  A("steps","Sitting on the front steps","seated","sitting on the entrance steps, forearms resting on the knees","leans forward on the forearms and gestures with one hand"),
  A("arrival","Arriving home","waist","standing on the front path with a plain bag on one arm, holding keys","lowers the keys and shifts the bag on the arm"),
  A("railing","Leaning by the entrance","waist","leaning one shoulder against the wall or column beside the entrance, arms relaxed","shifts against the wall and opens one hand while talking")
 ]
};
// "template" is the video's own action (Pack With Me packs), known from the video, in any room.
export const actionOf=(slot,id,activity="")=>id==="template"&&talkOf(activity)?{id,label:"What this video is about",frame:talkOf(activity).frame,pose:talkOf(activity).pose,move:talkOf(activity).move}:(Object.hasOwn(ACTIONS,slot)&&ACTIONS[slot].find(a=>a.id===id))||null;
// A fresh one each time, never the one this room had last.
export function pickAction(slot,last="",rand=Math.random){
 const all=Object.hasOwn(ACTIONS,slot)?ACTIONS[slot]:[],rest=all.filter(a=>a.id!==last),from=rest.length?rest:all;
 return from.length?from[Math.min(from.length-1,Math.floor(rand()*from.length))]:null;
}
// Words for the talking video. Without an action (older projects, plain My Voice clips) the original words are used.
export function talkingMotion(slot,id,activity=""){
 const a=actionOf(slot,id,activity);
 return a?"While talking, the character "+a.move+". Movements are small, slow and natural, hands stay away from the mouth, and the body stays in contact with the furniture or surface shown. The camera stays still.":"";
}
