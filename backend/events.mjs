// Add-only anonymous measurement; cleanup requires separate owner approval.
const limits = new Map();
export async function events(request, env) {
  if (new URL(request.url).pathname !== '/api/_site/events') return null;
  const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
  if (request.method !== 'POST') return reply({ error: 'method_not_allowed' }, 405);
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return reply({ error: 'origin_not_allowed' }, 403);
  const key = request.headers.get('x-shipsite-qa-visit') || request.headers.get('cf-connecting-ip') || 'unknown';
  const now = Date.now();
  for (const [k, v] of limits) if (v.until <= now) limits.delete(k);
  const limit = limits.get(key) || { count: 0, until: now + 60000 };
  limits.set(key, limit);
  if (++limit.count > 120) return reply({ error: 'rate_limited' }, 429);
  let body;
  try {
    const text = await request.text();
    if (text.length > 8192) return reply({ error: 'payload_too_large' }, 413);
    body = JSON.parse(text);
  } catch { return reply({ error: 'invalid_json' }, 400); }
  if (!body || !/^[a-z][a-z0-9_]{1,39}$/.test(body.name) || typeof body.path !== 'string' || !/^\/(?!\/)/.test(body.path) || body.path.length > 512 || /[?#\r\n]/.test(body.path)) return reply({ error: 'invalid_event' }, 400);
  const props = body.props ?? {};
  if (!props || typeof props !== 'object' || Array.isArray(props) || Object.keys(props).length > 24 || Object.entries(props).some(([k, v]) => !/^[a-z][a-z0-9_]{0,39}$/i.test(k) || /^(text|draft|input|content|email|filename|prompt)$/i.test(k) || !['string', 'number', 'boolean'].includes(typeof v) || (typeof v === 'string' && (v.length > 200 || /[^\s@]+@[^\s@]+\.[^\s@]+/.test(v))) || (typeof v === 'number' && !Number.isFinite(v)))) return reply({ error: 'invalid_props' }, 400);
  if (!env.DB) return reply({ error: 'measurement_store_unavailable' }, 503);
  // Accept only the kit's consented, anonymous visit identifier; otherwise store no identifier.
  const sid = typeof body.sid === 'string' && /^[0-9a-f]{16}$/.test(body.sid) ? body.sid : '';
  const id = 'evt_' + [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
  try {
    await env.DB.prepare('INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)').bind(id, body.name, body.path, JSON.stringify(props), new Date().toISOString(), sid).run();
    return reply({ ok: true, id }, 202);
  } catch { return reply({ error: 'measurement_store_unavailable' }, 503); }
}
