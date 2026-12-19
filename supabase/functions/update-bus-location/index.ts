import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

function isValidCoordinate(value, min, max) {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= min &&
    value <= max
  );
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceRoleKey) {
    return jsonResponse({ error: 'Server configuration is incomplete.' }, 500);
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return jsonResponse({ error: 'Missing authorization header.' }, 401);
  }

  // Validate the caller's JWT using the anon client + user Authorization header.
  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: { Authorization: authHeader },
    },
  });

  const {
    data: { user },
    error: userError,
  } = await userClient.auth.getUser();

  if (userError || !user) {
    return jsonResponse({ error: 'Invalid or expired session.' }, 401);
  }

  let payload;
  try {
    payload = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  // Only accept GPS telemetry from the client; bus_id and trip_id are derived on the server.
  const { latitude, longitude, accuracy } = payload ?? {};

  if (!isValidCoordinate(latitude, -90, 90)) {
    return jsonResponse({ error: 'Invalid latitude value.' }, 400);
  }

  if (!isValidCoordinate(longitude, -180, 180)) {
    return jsonResponse({ error: 'Invalid longitude value.' }, 400);
  }

  if (!isValidCoordinate(accuracy, 0, 5000)) {
    return jsonResponse({ error: 'Invalid GPS accuracy value.' }, 400);
  }

  // Privileged client stays strictly on the server to bypass RLS only after auth + assignment checks.
  const adminClient = createClient(supabaseUrl, supabaseServiceRoleKey);

  const { data: assignedBus, error: busError } = await adminClient
    .from('buses')
    .select('id, bus_code, display_name, route_name, is_active')
    .eq('driver_id', user.id)
    .eq('is_active', true)
    .maybeSingle();

  if (busError) {
    return jsonResponse({ error: 'Failed to verify assigned bus.' }, 500);
  }

  if (!assignedBus) {
    return jsonResponse(
      { error: 'Forbidden: no active bus is assigned to this driver.' },
      403
    );
  }

  const { data: activeTrip, error: tripError } = await adminClient
    .from('trips')
    .select('id, status')
    .eq('bus_id', assignedBus.id)
    .eq('status', 'active')
    .order('started_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (tripError) {
    return jsonResponse({ error: 'Failed to verify active trip.' }, 500);
  }

  if (!activeTrip) {
    return jsonResponse(
      { error: 'No active trip found for the assigned bus.' },
      409
    );
  }

  const updatedAt = new Date().toISOString();

  const { error: upsertError } = await adminClient
    .from('bus_locations')
    .upsert(
      {
        bus_id: assignedBus.id,
        trip_id: activeTrip.id,
        latitude,
        longitude,
        accuracy_m: accuracy,
        updated_at: updatedAt,
      },
      { onConflict: 'bus_id' }
    );

  if (upsertError) {
    return jsonResponse({ error: 'Failed to update bus location.' }, 500);
  }

  return jsonResponse(
    {
      ok: true,
      bus_code: assignedBus.bus_code,
      trip_id: activeTrip.id,
      updated_at: updatedAt,
    },
    200
  );
});

