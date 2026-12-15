import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const ownerEmail = 'vasquezjordhan@gmail.com';
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
type AuthUser = { id: string; email?: string; created_at: string };

function respond(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function defaultKeyFromJsonEnvironment(name: string) {
  const raw = Deno.env.get(name);
  if (!raw) return null;
  try {
    const keys = JSON.parse(raw);
    return typeof keys.default === 'string' ? keys.default : null;
  } catch {
    return null;
  }
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return respond({ error: 'Método no permitido.' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const publishableKey = Deno.env.get('SUPABASE_ANON_KEY')
    ?? defaultKeyFromJsonEnvironment('SUPABASE_PUBLISHABLE_KEYS');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    ?? defaultKeyFromJsonEnvironment('SUPABASE_SECRET_KEYS');
  const authHeader = request.headers.get('Authorization');
  if (!supabaseUrl || !publishableKey || !serviceRoleKey || !authHeader) {
    return respond({ error: 'La función no está configurada.' }, 500);
  }
  const accessToken = authHeader.replace(/^Bearer\s+/i, '');
  if (!accessToken) return respond({ error: 'Se requiere una sesión válida.' }, 401);

  const callerClient = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: callerResult, error: callerError } = await callerClient.auth.getUser(accessToken);
  if (callerError || callerResult.user?.email?.toLowerCase() !== ownerEmail) {
    return respond({ error: 'Solo la cuenta propietaria puede administrar accesos.' }, 403);
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const { action, email: inputEmail } = await request.json();
    const email = typeof inputEmail === 'string' ? inputEmail.trim().toLowerCase() : '';

    if (action === 'list') {
      const users: AuthUser[] = [];
      for (let page = 1; ; page += 1) {
        const { data, error } = await serviceClient.auth.admin.listUsers({ page, perPage: 1000 });
        if (error) throw error;
        users.push(...data.users);
        if (data.users.length < 1000) break;
      }

      const { data: accessRows, error } = await serviceClient
        .from('admin_access')
        .select('user_id, email, granted_at')
        .order('email');
      if (error) throw error;

      const accessById = new Map(accessRows.map((row) => [row.user_id, row]));
      return respond({ users: users.map((user) => ({
        id: user.id,
        email: user.email,
        created_at: user.created_at,
        is_owner: user.email?.toLowerCase() === ownerEmail,
        has_access: user.email?.toLowerCase() === ownerEmail || accessById.has(user.id),
      })) });
    }

    if (!email || !email.includes('@')) return respond({ error: 'Escribe un correo válido.' }, 400);
    if (email === ownerEmail) return respond({ error: 'La cuenta propietaria siempre conserva acceso.' }, 400);

    let targetUser: AuthUser | null = null;
    for (let page = 1; ; page += 1) {
      const { data, error } = await serviceClient.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw error;
      targetUser = data.users.find((user) => user.email?.toLowerCase() === email) ?? null;
      if (targetUser || data.users.length < 1000) break;
    }

    if (!targetUser) {
      return respond({ error: 'No existe una cuenta Auth con ese correo. Crea primero al usuario en Supabase Authentication → Users.' }, 404);
    }

    if (action === 'grant') {
      const { error } = await serviceClient.from('admin_access').upsert({
        user_id: targetUser.id,
        email,
        granted_by: callerResult.user.id,
      }, { onConflict: 'user_id' });
      if (error) throw error;
      return respond({ ok: true, email, has_access: true });
    }

    if (action === 'revoke') {
      const { error } = await serviceClient.from('admin_access').delete().eq('user_id', targetUser.id);
      if (error) throw error;
      return respond({ ok: true, email, has_access: false });
    }

    return respond({ error: 'Acción no reconocida.' }, 400);
  } catch (error) {
    console.error('admin-access error:', error);
    return respond({ error: 'No se pudo actualizar la lista de accesos.' }, 500);
  }
});
