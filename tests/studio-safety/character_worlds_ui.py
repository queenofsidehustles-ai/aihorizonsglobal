"""No-network desktop/mobile tests of My World UI against an in-memory API.
Run from any directory: python tests/studio-safety/character_worlds_ui.py.
"""
import json, os, base64
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
JS=ROOT/"hq/world/world.js"
# A valid small PNG fixture, not a real member picture.
PNG=base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jH4QAAAAASUVORK5CYII=")
DATA="data:image/png;base64,"+base64.b64encode(PNG).decode()
MOCK=r'''
() => {
 window.owner="u1";window.allow=true;window.calls=[];window.worlds={};window.files={};window.uploadError=false;window.finishError=false;
 window.confirm=()=>true;
 const copy=x=>JSON.parse(JSON.stringify(x)),good=data=>({data:copy(data),error:null}),bad=message=>({data:null,error:{message}});
 const empty=()=>({world:null,slots:[]});
 window.sbMock={
   async rpc(method,a={}){
     calls.push([method,copy(a)]);
     if(method==="dc_world_enabled")return good(allow);
     if(!allow||owner!=="u1")return bad("World is not available");
     const w=worlds[a.p_character]??=empty();
     if(method==="dc_world_read")return good(w);
     if(method==="dc_world_save"){
       if((w.world?.revision||0)!==a.p_revision)return bad("World changed");
       w.world={lifestyle:a.p_lifestyle,home_type:a.p_home_type,aesthetic:a.p_aesthetic,vehicle:a.p_vehicle,details:a.p_details,revision:a.p_revision+1};
       for(const s of w.slots)s.active=a.p_slots.includes(s.slot);
       for(const k of a.p_slots)if(!w.slots.some(s=>s.slot===k))w.slots.push({slot:k,active:true,approved:null,candidate:null,pending:[],history:[]});
       return good(w);
     }
     const s=w.slots.find(s=>s.slot===a.p_slot);
     if(!s)return bad("Location is not available");
     if(method==="dc_world_begin_upload"){
       const v={id:a.p_id,path:a.p_character+"/"+a.p_slot+"/"+a.p_id+".jpg",mime:a.p_mime};s.pending.push(v);return good({...v,state:"pending"});
     }
     if(method==="dc_world_finish_upload"){
       const v=s.pending.find(x=>x.id===a.p_id);
       if(finishError||!v||!files[v.path])return bad("Picture upload not finished");
       s.pending=s.pending.filter(x=>x.id!==v.id);s.history.push({...v,created_at:new Date().toISOString()});s.candidate=v;return good(w);
     }
     if(method==="dc_world_approve"){
       if(s.candidate?.id!==a.p_id)return bad("Picture changed");
       s.approved=s.candidate;s.candidate=null;return good(w);
     }
     if(method==="dc_world_review_version"){s.candidate=s.history.find(v=>v.id===a.p_id);return good(w);}
     if(method==="dc_world_cancel_pending"){s.pending=s.pending.filter(x=>x.id!==a.p_id);return good(w);}
     return bad("Unexpected request");
   },
   storage:{from(bucket){
     if(bucket!=="character-worlds")throw Error("Unexpected bucket");
     return {
       async upload(p,blob,opts){calls.push(["upload",p,opts,blob.type,blob.size]);if(uploadError)return bad("Upload failed");files[p]=true;return good({path:p});},
       async createSignedUrl(p){calls.push(["sign",p]);return files[p]?good({signedUrl:window.fixture}):bad("missing");}
     };
   }}
 };
 window.openWorld=async id=>{const h=document.getElementById("test");h.replaceChildren();await DCWorld.mount({host:h,character:{id,name:id},client:sbMock,userId:owner,activeUser:()=>owner});}
}
'''
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM","/usr/bin/chromium"),args=["--no-sandbox"])
    for phone in [False,True]:
        checks=[]
        page=browser.new_page(viewport={"width":390 if phone else 1060,"height":850})
        errs=[];page.on("pageerror",lambda err:errs.append(str(err)))
        page.route("**/*",lambda route:route.abort())
        page.set_content("<!doctype html><html><head><meta name='viewport' content='width=device-width,initial-scale=1'><style>body{font:16px system-ui;margin:10px}.btn{padding:9px;border:1px solid #c4b5a8;border-radius:6px}</style></head><body><main id='test'></main></body></html>")
        page.add_script_tag(path=str(JS));page.evaluate(MOCK)
        page.evaluate("(d)=>window.fixture=d",DATA)
        # about:blank has opaque origin and randomUUID may be unavailable; stub only for test.
        page.evaluate("()=>{let n=0;if(!crypto.randomUUID)Object.defineProperty(crypto,'randomUUID',{value:()=> 'test-'+(++n)})}")
        def check(condition,msg):
            assert condition,msg
            checks.append(msg)
        page.evaluate("async()=>{allow=false;await openWorld('ann')}")
        check(page.locator(".dc-world").count()==0,"disabled feature hidden")
        page.evaluate("async()=>{allow=true;await openWorld('ann')}")
        page.locator(".dc-world summary").first.click()
        page.get_by_role("button",name="Build My World").wait_for()
        check(page.locator(".dw-check input:checked").count()==9,"nine locations preselected")
        page.get_by_label("Lifestyle").select_option("Luxury")
        page.get_by_label("Home type").select_option("Modern mansion")
        page.get_by_label("Interior style and palette").select_option("Contemporary luxury — white, cream and gold")
        page.get_by_label("Signature vehicle (optional)").fill("Black Escalade")
        page.get_by_role("button",name="Build My World").click()
        page.locator("[data-slot=kitchen]").wait_for()
        check(page.locator("[data-slot]").count()==9,"one action saves nine rooms")
        check(page.get_by_role("button",name="Copy location prompts").is_visible(),"ChatGPT prompt copy is immediately visible")
        check(page.get_by_role("link",name="Open ChatGPT").is_visible(),"ChatGPT opens separately")
        check(page.get_by_label("Locations to include in prompts").input_value()=="missing","missing rooms preselected")
        page.get_by_text("View personalized prompts",exact=True).click()
        check("Black Escalade" in page.get_by_label("Personalized location prompts for ChatGPT").input_value(),"prompts use saved personal choices")
        def upload(slot="kitchen"):
            page.locator(f"[data-slot={slot}] input[type=file]").set_input_files({"name":"room.png","mimeType":"image/png","buffer":PNG})
        def click_approve(slot="kitchen"):
            b=page.locator(f"[data-slot={slot}]").get_by_role("button",name="Approve this picture")
            b.click(timeout=8000)
        upload();page.locator("[data-slot=kitchen] figcaption",has_text="New picture to review").wait_for(timeout=8000)
        check(page.locator("[data-slot=kitchen]").get_by_text("No approved picture yet").count()==1,"upload does not auto approve")
        click_approve()
        page.locator("[data-slot=kitchen] figcaption",has_text="Approved location").wait_for()
        check(page.evaluate("worlds.ann.slots.find(s=>s.slot==='kitchen').approved!==null"),"approved picture saved")
        page.get_by_label("Locations to include in prompts").select_option("all")
        page.get_by_text("View personalized prompts",exact=True).click()
        check("Kitchen:" in page.get_by_label("Personalized location prompts for ChatGPT").input_value(),"approved rooms can be included when explicitly selected")
        page.get_by_label("Locations to include in prompts").select_option("missing")
        check("Kitchen:" not in page.get_by_label("Personalized location prompts for ChatGPT").input_value(),"missing rooms exclude approved rooms")

        upload();page.locator("[data-slot=kitchen] figcaption",has_text="New picture to review").wait_for()
        check(page.locator("[data-slot=kitchen] figcaption",has_text="Approved location").count()==1,"replacement preserves current approval")
        click_approve();page.get_by_text("Earlier pictures · 1").wait_for()
        page.get_by_text("Earlier pictures · 1").click();page.locator("[data-slot=kitchen]").get_by_role("button",name="Review",exact=True).click()
        page.locator("[data-slot=kitchen] figcaption",has_text="New picture to review").wait_for()
        click_approve()
        check(page.evaluate("worlds.ann.slots.find(s=>s.slot==='kitchen').approved.id===worlds.ann.slots.find(s=>s.slot==='kitchen').history[0].id"),"older approved anchor restored explicitly")
        page.evaluate("finishError=true")
        upload("bedroom")
        page.locator("[data-slot=bedroom]").get_by_role("button",name="Recover upload").wait_for()
        page.evaluate("finishError=false")
        page.locator("[data-slot=bedroom]").get_by_role("button",name="Recover upload").click()
        page.locator("[data-slot=bedroom] figcaption",has_text="New picture to review").wait_for()
        click_approve("bedroom")
        page.get_by_role("button",name="Refresh world").click()
        page.locator("[data-slot=bedroom] figcaption",has_text="Approved location").wait_for()
        check(page.locator("[data-slot]").count()==9,"refresh loads saved locations")
        check(page.evaluate("document.documentElement.scrollWidth<=innerWidth"),"no horizontal overflow")
        check(page.evaluate("calls.filter(x=>x[0]==='upload').every(x=>x[2].upsert===false&&x[3]==='image/jpeg')"),"bounded non-overwriting JPEG upload")
        check(page.evaluate("calls.every(x=>x[0].startsWith('dc_world_')||x[0]==='upload'||x[0]==='sign')"),"no provider calls")
        page.evaluate("async()=>openWorld('other')")
        page.locator(".dc-world summary").first.click()
        page.get_by_role("button",name="Build My World").wait_for()
        check(page.locator(".dw-card").count()==0,"second character starts separate")
        check(not errs,"no page errors")
        print(("Mobile" if phone else "Desktop")+": "+str(len(checks))+" UI checks passed")
        page.close()
    browser.close()
