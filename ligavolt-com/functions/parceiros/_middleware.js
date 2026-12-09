// Password gate for /parceiros/* (partner area: contracts, splits, prices).
// Set PARTNER_PASSWORD in Cloudflare Pages > Settings > Variables and secrets (as a secret).
// Any user name works; only the password is checked. Without the secret the area stays closed.
const deny = (msg, status = 401) => new Response(msg, {
  status,
  headers: { 'WWW-Authenticate': 'Basic realm="LigaVolt parceiros", charset="UTF-8"', 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }
});
const same = (a, b) => { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };

export async function onRequest({ request, env, next }) {
  const pw = env.PARTNER_PASSWORD;
  if (!pw) return new Response('Área de parceiros ainda não configurada.', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  const h = request.headers.get('Authorization') || '';
  if (h.startsWith('Basic ')) {
    let dec = '';
    try { dec = new TextDecoder().decode(Uint8Array.from(atob(h.slice(6)), c => c.charCodeAt(0))); } catch {}
    const pass = dec.slice(dec.indexOf(':') + 1);
    if (dec.includes(':') && same(pass, pw)) {
      const res = await next();
      const out = new Response(res.body, res);
      out.headers.set('X-Robots-Tag', 'noindex, nofollow');
      out.headers.set('Cache-Control', 'private, no-store');
      return out;
    }
  }
  return deny('Área restrita a parceiros LigaVolt. Peça a senha ao Felipe.');
}
