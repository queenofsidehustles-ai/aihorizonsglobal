// A pretend database and sign-in. Lives in localStorage-free memory; window.DB is the data, window.FAIL names tables that error.
(()=>{ const seed=JSON.parse(sessionStorage.getItem('T_DB')||'null')||window.T_SEED; window.DB=seed; window.FAIL=new Set(JSON.parse(sessionStorage.getItem('T_FAIL')||'[]'));
const keep=()=>sessionStorage.setItem('T_DB',JSON.stringify(window.DB)); window.keepDB=keep; window.WRITES=[];
function Q(t){ const f=[]; let op='select',val,one=0,lim=1e9,ord=[],nots=[]; const q={};
 const run=()=>{ if(FAIL.has(t)||FAIL.has(t+':'+op)) return {data:null,error:{message:'network down'},count:null}; const T=DB[t]||(DB[t]=[]); let rows=T.filter(r=>f.every(x=>x(r)));
  if(op==='insert'){ const a=(Array.isArray(val)?val:[val]).map(v=>({id:crypto.randomUUID(),user_id:'u1',created_at:new Date().toISOString(),updated_at:new Date().toISOString(),...v})); T.push(...a); rows=a; WRITES.push([t,op,val]); keep(); }
  if(op==='update'){ rows.forEach(r=>Object.assign(r,val)); WRITES.push([t,op,val]); keep(); } if(op==='delete'){ DB[t]=T.filter(r=>!rows.includes(r)); keep(); }
  ord.forEach(([c,a])=>rows=[...rows].sort((x,y)=>(x[c]>y[c]?1:-1)*(a?1:-1))); rows=rows.slice(0,lim).map(r=>({...r})); return one?{data:rows[0]||null,error:null}:{data:rows,error:null,count:rows.length}; };
 Object.assign(q,{ select:()=>q, insert:v=>(op='insert',val=v,q), upsert:v=>(op='insert',val=v,q), update:v=>(op='update',val=v,q), delete:()=>(op='delete',q), eq:(c,v)=>(f.push(r=>r[c]===undefined||r[c]===v),q), neq:(c,v)=>(f.push(r=>r[c]!==v),q), in:(c,L)=>(f.push(r=>L.includes(r[c])),q), is:(c,v)=>(f.push(r=>(r[c]??null)===v),q), not:(c,o,v)=>(f.push(r=>(r[c]??null)!==v),q), or:()=>q, gt:(c,v)=>(typeof v==='number'&&f.push(r=>r[c]>v),q), gte:()=>q, lt:()=>q, ilike:()=>q, order:(c,o)=>(ord.push([c,!o||o.ascending!==false]),q), limit:n=>(lim=n,q), range:()=>q, maybeSingle:()=>(one=1,q), single:()=>(one=1,q), then:(a,b)=>new Promise(r=>setTimeout(()=>r(run()),15)).then(a,b), catch:b=>q.then(x=>x,b) }); return q; }
const user={id:window.T_UID||sessionStorage.getItem('T_UID')||'u1',email:'t@t.test',user_metadata:{}}, session={user,access_token:'tok'};
const px='data:image/svg+xml;utf8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="360" height="640"><rect width="360" height="640" fill="#c79"/></svg>');
const ch={on:()=>ch,subscribe:()=>ch,track:async()=>{},presenceState:()=>({})};
window.supabase={createClient:()=>({ from:Q, rpc:async n=>({data:n==='my_access'?[{member:true,host:false}]:false,error:null}), channel:()=>ch, functions:{invoke:async()=>({data:{},error:null})},
 auth:{getSession:async()=>({data:{session}}),onAuthStateChange:()=>{},getUser:async()=>({data:{user}}),signOut:async()=>{}},
 storage:{from:()=>({createSignedUrl:async()=>({data:{signedUrl:px},error:null}),getPublicUrl:()=>({data:{publicUrl:px}}),upload:async()=>({error:null}),remove:async()=>({}),download:async()=>({data:null,error:{}})})} })};
})();
