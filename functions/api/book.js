// Cloudflare Pages Function: /api/book  (shared booking backend for every niche site)
//   GET  /api/book?site=<siteId>  -> {ok, busy:[{date,start,end}]}   taken times from the business's Google Calendar
//   POST /api/book  {siteId, service, duration, date, time, tz, staff, name, phone, email, extra, page}
//        -> {ok:true} | {ok:false, error:'taken'|'missing'|...}
// It forwards to ONE Google Apps Script web app (env BOOK_WEBHOOK) that owns the Sites sheet,
// writes the Calendar event, logs a row and emails the owner. The token never reaches the browser.
// Env vars (Cloudflare Pages > Settings > Variables and secrets): BOOK_WEBHOOK, BOOK_TOKEN.
const json = (o, status = 200, extra = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extra } });
const clip = (v, n = 300) => String(v ?? '').slice(0, n).trim();
// Client sites on their own domain call this endpoint cross-origin: allow listed origins only (env BOOK_ORIGINS, comma list).
function okOrigin(request, env) {
  const origin = request.headers.get('origin') || '';
  if (!origin) return '';
  const allowed = (env.BOOK_ORIGINS || 'weautomatetheworld.com,pages.dev,localhost').split(',').map(s => s.trim()).filter(Boolean);
  const h = new URL(origin).hostname;
  return allowed.some(a => h === a || h.endsWith('.' + a)) ? origin : null;
}
const cors = o => o ? { 'access-control-allow-origin': o, 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type', vary: 'origin' } : {};
export const onRequestOptions = ({ request, env }) => new Response(null, { status: 204, headers: cors(okOrigin(request, env)) });

export async function onRequestGet({ request, env }) {
  const o = okOrigin(request, env); if (o === null) return json({ ok: false }, 403);
  const site = clip(new URL(request.url).searchParams.get('site'), 80);
  if (!site) return json({ ok: false, error: 'missing' }, 422);
  if (!env.BOOK_WEBHOOK) return json({ ok: false, error: 'not_configured' }, 503);
  const u = new URL(env.BOOK_WEBHOOK);
  u.searchParams.set('site', site); u.searchParams.set('token', env.BOOK_TOKEN || '');
  try {
    const r = await fetch(u, { redirect: 'follow', cf: { cacheTtl: 60 } });
    const j = await r.json();
    return json(j, 200, { 'cache-control': 'public, max-age=60', ...cors(o) });
  } catch { return json({ ok: false, error: 'webhook_down' }, 502); }
}

export async function onRequestPost({ request, env }) {
  const o = okOrigin(request, env); if (o === null) return json({ ok: false }, 403);
  const H = cors(o);
  let d;
  try { d = await request.json(); } catch { return json({ ok: false, error: 'bad_json' }, 400); }
  if (d.site) return json({ ok: true }); // honeypot
  const b = {
    siteId: clip(d.siteId, 80), service: clip(d.service, 120), duration: Math.max(10, Math.min(600, parseInt(d.duration, 10) || 30)),
    date: clip(d.date, 10), time: clip(d.time, 5), tz: clip(d.tz, 60), staff: clip(d.staff, 80),
    name: clip(d.name, 120), phone: clip(d.phone, 40), email: clip(d.email, 160), page: clip(d.page, 300), extra: {},
  };
  if (d.extra && typeof d.extra === 'object') for (const [k, v] of Object.entries(d.extra).slice(0, 8)) b.extra[clip(k, 60)] = clip(v, 1200);
  if (!b.siteId || !b.service || !/^\d{4}-\d{2}-\d{2}$/.test(b.date) || !/^\d{2}:\d{2}$/.test(b.time) || !b.name || b.phone.replace(/\D/g, '').length < 8)
    return json({ ok: false, error: 'missing' }, 422, H);
  if (!env.BOOK_WEBHOOK) return json({ ok: false, error: 'not_configured' }, 503, H);
  b.token = env.BOOK_TOKEN || '';
  b.country = request.cf?.country || '';
  try {
    const r = await fetch(env.BOOK_WEBHOOK, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b), redirect: 'follow' });
    const j = await r.json().catch(() => ({}));
    if (j.ok) return json({ ok: true }, 200, H);
    return json({ ok: false, error: j.error || 'webhook' }, j.error === 'taken' ? 409 : 502, H);
  } catch { return json({ ok: false, error: 'webhook_down' }, 502, H); }
}
export const onRequest = () => json({ ok: false }, 405);
