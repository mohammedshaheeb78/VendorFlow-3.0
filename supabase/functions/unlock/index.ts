import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
Deno.serve(async req=>{
 if(req.method==='OPTIONS') return new Response('ok',{headers:cors});
 try {
  const {code}=await req.json();
  if(!code || code!==Deno.env.get('VENDORFLOW_SHARED_CODE')) return new Response(JSON.stringify({ok:false,error:'Incorrect shared code'}),{status:401,headers:{...cors,'Content-Type':'application/json'}});
  const authHeader=req.headers.get('Authorization')||'';
  const token=authHeader.replace(/^Bearer\s+/i,'');
  if(!token) throw new Error('Missing signed-in session');
  const admin=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const {data:userData,error:userError}=await admin.auth.getUser(token);
  if(userError || !userData.user) throw new Error('Could not verify this phone session');
  const {error}=await admin.auth.admin.updateUserById(userData.user.id,{app_metadata:{vendorflow_access:'true'}});
  if(error) throw error;
  return new Response(JSON.stringify({ok:true}),{headers:{...cors,'Content-Type':'application/json'}});
 } catch(e) { return new Response(JSON.stringify({ok:false,error:String(e)}),{status:500,headers:{...cors,'Content-Type':'application/json'}}); }
});
