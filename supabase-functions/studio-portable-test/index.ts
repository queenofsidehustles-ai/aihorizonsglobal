// Test-only export endpoint; pinned recipe and no paid action accepted.
import {createClient} from "npm:@supabase/supabase-js@2.45.4";
import {director} from "https://raw.githubusercontent.com/queenofsidehustles-ai/aihorizonsglobal/87c910c378c7a8ed52158e687d8c6125a9e6c7a4/supabase-functions/studio-make/director.ts";
import {isKid} from "https://raw.githubusercontent.com/queenofsidehustles-ai/aihorizonsglobal/87c910c378c7a8ed52158e687d8c6125a9e6c7a4/supabase-functions/_shared/kids.ts";
const URL_=Deno.env.get("SUPABASE_URL")!;
const TEST="bmxlqgnutzwjaphqxrak.supabase.co";
const ORIGIN="https://chatgpt-molew-portable-video-test-dec31.aihorizonsglobal.pages.dev";
const SAFE_PIC = "TIKTOK-SAFE: keep this safe to post on TikTok and Instagram. No nudity, nothing see-through, no lingerie, underwear, bra-only or towel-only looks, and no open robe. Swimwear only at a beach or pool, or when the outfit itself is swimwear. No poses or camera angles that focus on the chest, bottom or crotch. Fitted, short and cut-out clothes are fine.";
const SAFE_VID = SAFE_PIC + " No suggestive dancing, body rolls or slow pans over the body.";
function safeAdd(p: string, video: boolean, max: number): string {
  const add = "\n\n" + (video ? SAFE_VID : SAFE_PIC);
  return p.length + add.length <= max ? p + add : (video ? SAFE_VID : SAFE_PIC) + "\n\n" + p; // a long prompt gets it at the top, where it can't be cut off
}

Deno.serve(async req=>{
 const origin=req.headers.get("origin");
 const cors={"Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Vary":"Origin"};
 const out=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json"}});
 if(new URL(URL_).hostname!==TEST)return out({error:"Test only."},403);
 if(origin&&origin!==ORIGIN)return out({error:"Preview only."},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return out({error:"POST only."},405);
 const a=await req.json().catch(()=>null);
 if(!a||!["director_export","director_export_run"].includes(a.action))return out({error:"Export only."},403);
 const auth=req.headers.get("authorization")||"";
 if(!/^Bearer\s+\S+$/i.test(auth))return out({error:"Please sign in again."},401);
 const db=createClient(URL_,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false}});
 const {data:{user},error}=await db.auth.getUser(auth.replace(/^Bearer\s+/i,""));
 if(error||!user)return out({error:"Please sign in again."},401);
 const asMember=createClient(URL_,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:auth}},auth:{persistSession:false}});
 const {data:member,error:memberError}=await asMember.rpc("is_member");
 if(memberError||member!==true)return out({error:"This is for Molew Studio members."},403);
 const uid=user.id;
 const signed=async(bucket:string,path:string)=>{const {data}=await db.storage.from(bucket).createSignedUrl(path,3600);return data?.signedUrl??null;};
 const kidChar=async(uid:string,c:{id:string;lock?:string|null})=>{if(isKid(c.lock))return true;const {count,error}=await db.from("make_jobs").select("id",{count:"exact",head:true}).eq("user_id",uid).eq("character_id",c.id).eq("category","kid");return !!error||(count||0)>0;};
 return director(a,{db,uid,CS:null,credOn:false,enabled:false,out,signed,safeAdd,kidChar});
});
