// Gate for /beira-rio/*: one password, remembered for a year in an HttpOnly cookie.
// The password lives only in the Cloudflare secret BEIRA_RIO_PASSWORD (never in the repo).
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function token(secret) {
  const k = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode('beira-rio-v1')));
}
function same(a, b) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
const page = (msg, status = 200) => new Response(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Acesso restrito</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#2B3539;font-family:system-ui,sans-serif;color:#fff}form{background:#fff;color:#1A1A1A;padding:28px;border-radius:14px;width:min(360px,90vw);border-top:5px solid #FF5A00}h1{font-size:20px;margin:0 0 6px}p{margin:0 0 16px;color:#555;font-size:14px}input{width:100%;box-sizing:border-box;padding:12px;font-size:16px;border:1px solid #bbb;border-radius:8px}button{margin-top:12px;width:100%;padding:12px;font-size:16px;font-weight:700;border:0;border-radius:8px;background:#FF5A00;color:#fff;cursor:pointer}.e{color:#b00020;margin-top:10px;font-size:14px;min-height:18px}</style></head><body>
<form method="post"><h1>Beira Rio · WATW</h1><p>Digite a senha uma vez. Este aparelho fica liberado.</p><div style="position:relative"><input id="pw" type="password" name="p" autocomplete="current-password" autofocus aria-label="Senha" required style="padding-right:46px"><button type="button" id="eye" aria-label="Mostrar senha" aria-pressed="false" style="position:absolute;right:4px;top:4px;bottom:4px;width:38px;margin:0;padding:0;background:transparent;color:#555;font-size:18px">&#128065;</button></div><button>Entrar</button><div class="e" role="alert">${msg}</div></form><script>var e=document.getElementById("eye"),i=document.getElementById("pw");e.onclick=function(){var s=i.type==="password";i.type=s?"text":"password";e.setAttribute("aria-pressed",s);e.setAttribute("aria-label",s?"Ocultar senha":"Mostrar senha");e.style.opacity=s?".5":"1"}</script></body></html>`,
  { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } });

export async function onRequest({ request, env, next }) {
  if (!env.BEIRA_RIO_PASSWORD) { const seen = Object.keys(env).filter(k => /BEIRA|RIO|PASS/i.test(k)).map(k => JSON.stringify(k)).join(', '); return page('Acesso ainda não configurado. Nomes parecidos vistos neste deploy: ' + (seen || 'nenhum') + '.', 503); }
  const want = await token(env.BEIRA_RIO_PASSWORD);
  const m = (request.headers.get('cookie') || '').match(/(?:^|;\s*)br_auth=([a-f0-9]+)/);
  if (m && same(m[1], want)) {
    const res = await next();
    const r = new Response(res.body, res);
    r.headers.set('cache-control', 'private, no-store');
    r.headers.set('x-robots-tag', 'noindex, nofollow');
    return r;
  }
  if (request.method === 'POST') {
    const f = await request.formData();
    const given = String(f.get('p') || '');
    if (same(await token(given), want)) {
      return new Response(null, { status: 303, headers: { location: new URL(request.url).pathname, 'set-cookie': `br_auth=${want}; Max-Age=31536000; Path=/beira-rio; HttpOnly; Secure; SameSite=Lax`, 'cache-control': 'no-store' } });
    }
    await new Promise(r => setTimeout(r, 800));
    return page('Senha incorreta.', 401);
  }
  return page('', 401);
}
