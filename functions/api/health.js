const reply = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  }
});

export async function onRequest({request, env}) {
  if (request.method !== 'GET') {
    const response = reply({ok: false}, 405);
    response.headers.set('Allow', 'GET');
    return response;
  }
  try {
    const result = await env.DB.prepare('SELECT 1 AS ok').first();
    if (result?.ok !== 1) return reply({ok: false, database: 'unavailable'}, 503);
    return reply({ok: true, database: 'connected'});
  } catch {
    return reply({ok: false, database: 'unavailable'}, 503);
  }
}
