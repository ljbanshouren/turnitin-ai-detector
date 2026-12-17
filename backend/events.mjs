// First-party anonymous measurement. Retention is an owner-authorized operation,
// never a side effect of accepting an event.
const names = new Set(['task_start', 'task_complete', 'export', 'cta_click', 'purchase', 'price_view', 'checkout_completed', 'first_paid_use', 'checkout_expired', 'task_failed', 'example_run', 'review_feedback', 'benchmark_result', 'interpretation_check', 'privacy_incident', 'margin_review', 'page_view', 'task_error', 'paywall_shown', 'tool_job']);
export async function events(request, env) {
  if (new URL(request.url).pathname !== '/api/_site/events') return null;
  const reply = (body, status) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
  if (request.method !== 'POST') return reply({ error: 'method_not_allowed' }, 405);
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return reply({ error: 'origin_not_allowed' }, 403);
  if (Number(request.headers.get('Content-Length')) > 16384) return reply({ error: 'payload_too_large' }, 413);
  let event;
  try {
    const raw = await request.text();
    if (raw.length > 16384) return reply({ error: 'payload_too_large' }, 413);
    event = JSON.parse(raw);
  } catch { return reply({ error: 'invalid_json' }, 400); }
  if (!event || !names.has(event.name) || typeof event.path !== 'string' || !event.path.startsWith('/') || event.path.length > 2048 || /[?#]/.test(event.path) || (event.props != null && (typeof event.props !== 'object' || Array.isArray(event.props)))) return reply({ error: 'invalid_event' }, 400);
  if (!env.DB) return reply({ error: 'measurement_not_connected' }, 503);
  const id = 'evt_' + Array.from(crypto.getRandomValues(new Uint8Array(8)), n => n.toString(16).padStart(2, '0')).join('');
  try {
    // The site's measurement mode is aggregate: never persist a browser sid.
    await env.DB.prepare('INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)').bind(id, event.name, event.path, JSON.stringify(event.props || {}), new Date().toISOString(), null).run();
    return reply({ ok: true, id }, 201);
  } catch (error) {
    console.error('event_insert_failed', error?.message);
    return reply({ error: 'measurement_unavailable' }, 503);
  }
}
