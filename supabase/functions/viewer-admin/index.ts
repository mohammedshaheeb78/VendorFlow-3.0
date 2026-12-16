import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const respond = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

  try {
    const authHeader = req.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '');
    if (!token) return respond({ ok: false, error: 'Sign-in required' }, 401);

    const url = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const admin = createClient(url, serviceKey);
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData.user) return respond({ ok: false, error: 'Invalid session' }, 401);

    const metadata = authData.user.app_metadata || {};
    if (metadata.vendorflow_access !== 'true') {
      return respond({ ok: false, error: 'Only the VendorFlow owner can manage viewer access' }, 403);
    }

    const body = await req.json().catch(() => ({}));
    if (body.action === 'list') {
      const { data: profiles, error } = await admin
        .from('viewer_profiles')
        .select('user_id,display_name,status,created_at,reviewed_at')
        .eq('status', 'pending')
        .order('created_at', { ascending: true });
      if (error) throw error;

      const users = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (users.error) throw users.error;
      const byId = new Map(users.data.users.map((u) => [u.id, u]));
      return respond({
        ok: true,
        viewers: (profiles || []).map((p) => ({
          ...p,
          email: byId.get(p.user_id)?.email || ''
        }))
      });
    }

    if (body.action === 'approve' || body.action === 'reject') {
      const userId = String(body.user_id || '');
      if (!/^[0-9a-f-]{36}$/i.test(userId)) return respond({ ok: false, error: 'Invalid viewer account' }, 400);

      const status = body.action === 'approve' ? 'approved' : 'rejected';
      const { data: profile, error: profileError } = await admin
        .from('viewer_profiles')
        .select('user_id')
        .eq('user_id', userId)
        .maybeSingle();
      if (profileError) throw profileError;
      if (!profile) return respond({ ok: false, error: 'Viewer registration not found' }, 404);

      const { data: target, error: targetError } = await admin.auth.admin.getUserById(userId);
      if (targetError || !target.user) return respond({ ok: false, error: 'User account not found' }, 404);
      const app_metadata = { ...(target.user.app_metadata || {}) };
      if (status === 'approved') {
        app_metadata.vendorflow_viewer = 'true';
        app_metadata.viewer_approved = 'true';
      } else {
        delete app_metadata.vendorflow_viewer;
        delete app_metadata.viewer_approved;
      }
      const { error: updateError } = await admin.auth.admin.updateUserById(userId, { app_metadata });
      if (updateError) throw updateError;

      const { error: saveError } = await admin.from('viewer_profiles')
        .update({ status, reviewed_at: new Date().toISOString() })
        .eq('user_id', userId);
      if (saveError) throw saveError;
      return respond({ ok: true, status });
    }

    return respond({ ok: false, error: 'Unsupported action' }, 400);
  } catch (error) {
    return respond({ ok: false, error: error instanceof Error ? error.message : String(error) }, 500);
  }
});
