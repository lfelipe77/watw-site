// Password gate for /parceiros/* (partner area: contracts, splits, prices).
// Set PARTNER_PASSWORD in Cloudflare Pages > Settings > Variables and secrets (as a secret).
// Password-only page; a correct password sets a signed cookie for 30 days.
// Changing the secret logs everyone out. Without the secret the area stays closed.
const COOKIE = 'lv_parc', DAYS = 30;
const enc = new TextEncoder();
const same = (a, b) => { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };
async function sign(pw, exp) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode('lv-parceiros-v1|' + exp));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function validCookie(request, pw) {
  const m = (request.headers.get('Cookie') || '').match(new RegExp('(?:^|;\\s*)' + COOKIE + '=(\\d+)\\.([0-9a-f]{64})'));
  if (!m || +m[1] < Date.now()) return false;
  return same(m[2], await sign(pw, m[1]));
}
const page = (err, status) => new Response(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Área de parceiros · LigaVolt</title><link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>*{box-sizing:border-box}body{margin:0;min-height:100svh;display:grid;place-items:center;background:#05080f;color:#eaf1f8;font:16px/1.5 Archivo,system-ui,sans-serif;padding:20px}
form{width:min(380px,100%);background:#0e1726;border:1px solid #1d2b42;border-radius:22px;padding:30px;display:grid;gap:14px}
h1{margin:0;font-size:26px;line-height:1.1}p{margin:0;color:#9aabbf}label{display:grid;gap:6px;font-weight:700;font-size:14px}
input{font:inherit;color:inherit;background:#05080f;border:1px solid #1d2b42;border-radius:12px;padding:13px 14px}input:focus{outline:2px solid #2ad4ff;border-color:transparent}
button{font:800 16px inherit;font-family:inherit;border:0;border-radius:999px;padding:14px;background:#2ad4ff;color:#04121c;cursor:pointer}
.e{color:#ff7b82;font-weight:700}.logo{display:flex;align-items:center;gap:10px;font-weight:900;font-size:20px}</style></head><body>
<form method="post"><div class="logo"><svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="#0b1630" stroke="#2ad4ff" stroke-width="2"/><path d="M18 6l-7 11h5.5l-2.5 9 8.5-12.5H17z" fill="#fff"/></svg>LigaVolt</div>
<h1>Área de parceiros</h1><p>Digite a senha para entrar.</p>${err ? '<p class="e">Senha incorreta. Tente de novo.</p>' : ''}
<label>Senha<input type="password" name="senha" autocomplete="current-password" autofocus required></label><button>Entrar</button></form></body></html>`,
  { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } });

export async function onRequest({ request, env, next }) {
  const pw = env.PARTNER_PASSWORD;
  if (!pw) return new Response('Área de parceiros ainda não configurada.', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  const url = new URL(request.url);
  if (url.searchParams.has('sair')) return new Response(null, { status: 303, headers: { Location: '/parceiros/', 'Set-Cookie': `${COOKIE}=; Path=/parceiros; Max-Age=0; HttpOnly; Secure; SameSite=Lax` } });
  if (request.method === 'POST') {
    let senha = '';
    try { senha = String((await request.formData()).get('senha') || ''); } catch {}
    if (senha && same(senha, pw)) {
      const exp = String(Date.now() + DAYS * 864e5);
      return new Response(null, { status: 303, headers: { Location: url.pathname, 'Cache-Control': 'no-store', 'Set-Cookie': `${COOKIE}=${exp}.${await sign(pw, exp)}; Path=/parceiros; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax` } });
    }
    await new Promise(r => setTimeout(r, 700));
    return page(true, 401);
  }
  if (await validCookie(request, pw)) {
    const res = await next();
    const out = new Response(res.body, res);
    out.headers.set('X-Robots-Tag', 'noindex, nofollow');
    out.headers.set('Cache-Control', 'private, no-store');
    return out;
  }
  return page(false, 401);
}
