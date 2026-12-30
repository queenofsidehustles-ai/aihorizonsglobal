const assert=require("node:assert/strict");
class N {
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.dataset={};this.isConnected=true;this.textContent="";this.attrs={};}
 append(...xs){this.children.push(...xs);}
 replaceChildren(...xs){this.children=xs;}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(k,fn){this["on"+k]=fn;}
 querySelector(){return null;}
}
global.window=global;
global.document={createElement:t=>new N(t),getElementById:()=>true,head:new N("head")};
require("../../hq/world/world.js");
require("../../hq/world/tapgo.js");
const nodes=h=>[h,...h.children.flatMap(x=>x instanceof N?nodes(x):[])];
const find=(h,t)=>nodes(h).find(x=>x.textContent===t);
const flush=()=>new Promise(r=>setImmediate(r));
(async()=>{
 let calls=[],who="owner",room={world:{lifestyle:"Luxury",home_type:"Apartment",aesthetic:"Warm contemporary"},slots:[{slot:"kitchen",active:true,approved:{id:"v1",path:"owner/c/kitchen/v1.jpg"}}]};
 const client={rpc:async(name)=>{calls.push(name);return {data:name==="dc_world_enabled"?true:room}},storage:{from:()=>({createSignedUrl:async()=>({data:{signedUrl:"mock"}})})}};
 const host=new N("div");
 const ctrl=await DCWorld.mount({host,character:{id:"c"},client,userId:"owner",activeUser:()=>who,getPayment:()=>{throw Error("no payment")},simple:true,embedded:true});
 await flush();
 assert.ok(find(host,"Your saved locations"));
 assert.ok(find(host,"Kitchen"));
 assert.ok(find(host,"Upload another location picture"));
 assert.ok(find(host,"Make location pictures in ChatGPT"));
 assert.ok(!find(host,"Return to Tap & Go"));
 assert.deepEqual(calls,["dc_world_enabled","dc_world_read"]);
 assert.ok(ctrl.canClose());ctrl.close();
 const second=new N("div");who="other";
 assert.equal(await DCWorld.mount({host:second,character:{id:"c"},client,userId:"owner",activeUser:()=>who,simple:true,embedded:true}),undefined);
 assert.equal(second.children.length,0);who="owner";
 room={world:room.world,slots:[]};
 const activity=await DCWorldTapGo.forActivity({activity:{slot:"kitchen",positions:["island"]},character:{id:"c",name:"Lux"},client});
 const picker=new N("div");let redraw=0;
 activity.mount(picker,{onChange:()=>redraw++,isBusy:()=>false,openWorld:async()=>{room.slots=[{slot:"kitchen",active:true,approved:{id:"v2",path:"owner/c/kitchen/v2.jpg"}}];return true;}});
 assert.equal(activity.ready(),false);
 find(picker,"Open My World").onclick();await flush();
 assert.equal(activity.ready(),true);
 assert.equal(activity.request({place:0}).version,"v2");assert.equal(redraw,1);
 assert.ok(calls.every(x=>["dc_world_enabled","dc_world_read"].includes(x)));
 console.log("PASS in-place world shows saved rooms first, read-only open, account isolation, exact approved room refresh, no payment calls");
})().catch(e=>{console.error(e);process.exit(1)});
