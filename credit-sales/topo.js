// Cabeçalho único das páginas Credit Sales (Conversas, CRM, Fábrica, fila antiga).
// Cada página só inclui <script src="/credit-sales/topo.js"></script> logo depois de <body>:
// a marca "Fábrica de Robôs da Ana" fica sempre à esquerda e o menu sempre no mesmo lugar.
(function () {
  if (document.getElementById('cs-topo')) return;
  var P = [
    { href: '/credit-sales/conversas/', t: 'Conversas', m: /\/credit-sales\/conversas/ },
    { href: '/credit-sales/crm/', t: 'CRM', m: /\/credit-sales\/crm/ },
    { href: '/credit-sales/dashboard/', t: 'Fábrica', m: /\/credit-sales\/dashboard/ }
  ];
  var path = location.pathname;
  // ilustração: a Ana (menina de cabelo curto com franja) ao lado do robozinho dela
  var art = '<svg viewBox="0 0 64 40" width="58" height="36" aria-hidden="true" focusable="false">' +
    '<defs><linearGradient id="csTg" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#7cf0c5"/><stop offset="1" stop-color="#4c66ff"/></linearGradient></defs>' +
    // menina
    '<path d="M6 39c0-7 5-11 11-11s11 4 11 11z" fill="#ff7ab8"/>' +
    '<circle cx="17" cy="17" r="9" fill="#ffd9bf"/>' +
    '<path d="M7.6 18.5C7 10 11.5 6 17 6s10 4 9.4 12.5c-1.4-3.8-3.4-5.8-5.4-6.3-1.8 2.2-6.4 3.4-11 3.1-.9.9-1.7 2-2.4 3.2z" fill="#3a2350"/>' +
    '<path d="M7.6 18.5c-.4 3 .2 6 1.4 7.6l1.6-5.2zM26.4 18.5c.4 3-.2 6-1.4 7.6l-1.6-5.2z" fill="#3a2350"/>' +
    '<circle cx="13.8" cy="18.6" r="1.2" fill="#1a1530"/><circle cx="20.2" cy="18.6" r="1.2" fill="#1a1530"/>' +
    '<path d="M14.6 22.2q2.4 2 4.8 0" stroke="#c2456f" stroke-width="1.3" fill="none" stroke-linecap="round"/>' +
    '<circle cx="11.6" cy="21.2" r="1.4" fill="#ff9fb8" opacity=".7"/><circle cx="22.4" cy="21.2" r="1.4" fill="#ff9fb8" opacity=".7"/>' +
    // robô
    '<line x1="47" y1="4.5" x2="47" y2="9" stroke="#7cf0c5" stroke-width="1.6"/><circle cx="47" cy="3.6" r="2" fill="#ffd23f"/>' +
    '<rect x="36" y="9" width="22" height="17" rx="6" fill="url(#csTg)"/>' +
    '<rect x="39.5" y="12.5" width="15" height="9" rx="4" fill="#0b1526"/>' +
    '<circle cx="43.6" cy="17" r="1.7" fill="#7cf0c5"/><circle cx="50.4" cy="17" r="1.7" fill="#7cf0c5"/>' +
    '<rect x="34" y="14.5" width="2.4" height="6" rx="1.2" fill="#4c66ff"/><rect x="57.6" y="14.5" width="2.4" height="6" rx="1.2" fill="#4c66ff"/>' +
    '<path d="M38 39c0-6 4-10 9-10s9 4 9 10z" fill="#4c66ff"/><circle cx="47" cy="34" r="2" fill="#7cf0c5"/>' +
    // a mão dada entre os dois
    '<path d="M27 33q5-3 11 0" stroke="#ffd9bf" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
    '</svg>';
  var links = P.map(function (p) {
    var on = p.m.test(path);
    return '<a href="' + p.href + '"' + (on ? ' aria-current="page"' : '') + '>' + p.t + '</a>';
  }).join('');
  var css = '#cs-topo{position:sticky;top:0;z-index:40;height:var(--topo-h);display:flex;align-items:center;gap:12px;padding:0 clamp(10px,2vw,22px);' +
    'background:rgba(9,17,32,.92);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-bottom:1px solid #223454;' +
    'font-family:Inter,system-ui,sans-serif;color:#eaf0ff;box-sizing:border-box}' +
    ':root{--topo-h:58px}@media(max-width:700px){:root{--topo-h:52px}}' +
    '#cs-topo *{box-sizing:border-box}' +
    '#cs-topo .cs-br{display:flex;align-items:center;gap:8px;text-decoration:none;color:inherit;flex:none;min-width:0}' +
    '#cs-topo .cs-br svg{flex:none;filter:drop-shadow(0 4px 10px rgba(76,102,255,.35))}' +
    '#cs-topo .cs-br b{display:block;font:800 17px/1.05 "Bricolage Grotesque",Inter,system-ui,sans-serif;letter-spacing:-.01em;white-space:nowrap}' +
    '#cs-topo .cs-br b span{background:linear-gradient(90deg,#7cf0c5,#8ea0ff 60%,#ff7ab8);-webkit-background-clip:text;background-clip:text;color:transparent}' +
    '#cs-topo .cs-br small{display:block;font:500 11px "JetBrains Mono",ui-monospace,monospace;color:#a9b8d6;letter-spacing:.04em}' +
    '#cs-topo .cs-sp{flex:1}' +
    '#cs-topo nav{display:flex;gap:4px;background:#0e1a30;border:1px solid #223454;border-radius:12px;padding:3px;overflow-x:auto;scrollbar-width:none}' +
    '#cs-topo nav::-webkit-scrollbar{display:none}' +
    '#cs-topo nav a,#cs-topo .cs-bk{font:600 14px Inter,system-ui,sans-serif;padding:7px 14px;border-radius:9px;text-decoration:none;color:#a9b8d6;white-space:nowrap}' +
    '#cs-topo nav a:hover{color:#eaf0ff}' +
    '#cs-topo nav a[aria-current]{background:#4c66ff;color:#fff}' +
    '#cs-topo .cs-bk{border:1px solid #223454;background:transparent;cursor:pointer;display:inline-flex;align-items:center;gap:4px;color:#eaf0ff;flex:none}' +
    '#cs-topo .cs-bk:hover{border-color:#8ea0ff}' +
    '#cs-topo a:focus-visible,#cs-topo button:focus-visible{outline:3px solid #8ea0ff;outline-offset:2px}' +
    '@media(max-width:820px){#cs-topo .cs-br small{display:none}#cs-topo .cs-br b{font-size:15px}}' +
    '@media(max-width:700px){#cs-topo{gap:8px}#cs-topo .cs-br svg{width:44px;height:28px}#cs-topo .cs-br .cs-lg{display:none}#cs-topo .cs-bk .cs-bt{display:none}#cs-topo .cs-bk,#cs-topo nav a{padding:6px 10px;font-size:13px}}' +
    '@media(min-width:701px){#cs-topo .cs-br .cs-sh{display:none}}' +
    '@media(max-width:520px){#cs-topo .cs-br .cs-sh{display:none}#cs-topo .cs-bk,#cs-topo nav a{padding:6px 9px}}' +
    '@media print{#cs-topo{display:none}}';
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);
  var h = document.createElement('header');
  h.id = 'cs-topo';
  h.innerHTML = '<a class="cs-br" href="/credit-sales/conversas/" title="Fábrica de Robôs da Ana">' + art +
    '<span><b class="cs-lg">Fábrica de <span>Robôs da Ana</span></b><b class="cs-sh"><span>Robôs da Ana</span></b><small>Credit Sales</small></span></a>' +
    '<span class="cs-sp"></span>' +
    '<button type="button" class="cs-bk" id="cs-back" aria-label="Voltar"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="cs-bt">Voltar</span></button>' +
    '<nav aria-label="Páginas">' + links + '</nav>';
  var add = function () { if (!document.getElementById('cs-topo')) document.body.insertBefore(h, document.body.firstChild); };
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);

  // "Ver como": seletor no topo para alternar entre a visão Admin e a de cada vendedor.
  // Guarda a escolha em localStorage ('cs-seller' = slug do vendedor, 'cs-view' = 'admin').
  function verComo() {
    if (document.getElementById('cs-vc')) return;
    var view = null, cur = null; try { view = localStorage.getItem('cs-view'); cur = localStorage.getItem('cs-seller'); } catch (e) {}
    var C = window.CS, list = (C.sellers && C.sellers.length) ? C.sellers : [{ slug: 'ana', name: 'Ana', ring: 'piloto' }];
    var curSlug = cur || (C.seller && C.seller.slug) || '';
    var isAdmin = view === 'admin' || /\/credit-sales-admin/.test(location.pathname);
    var label = isAdmin ? 'Admin' : ((C.seller && C.seller.name) || 'Vendedor');
    var st2 = document.createElement('style');
    st2.textContent = '#cs-vc{position:relative;flex:none}#cs-vc>button{font:600 13px Inter,system-ui,sans-serif;display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:9px;border:1px solid ' + (isAdmin ? '#ffd23f' : '#223454') + ';background:' + (isAdmin ? 'rgba(255,210,63,.12)' : 'transparent') + ';color:#eaf0ff;cursor:pointer;white-space:nowrap}' +
      '#cs-vc>button small{font:500 11px "JetBrains Mono",ui-monospace,monospace;color:#a9b8d6}' +
      '#cs-vc ul{position:absolute;right:0;top:calc(100% + 6px);min-width:210px;margin:0;padding:6px;list-style:none;background:#0e1a30;border:1px solid #223454;border-radius:12px;box-shadow:0 12px 30px rgba(0,0,0,.45);display:none;z-index:50}' +
      '#cs-vc.open ul{display:block}#cs-vc li button{width:100%;text-align:left;font:600 14px Inter,system-ui,sans-serif;padding:9px 10px;border:0;border-radius:8px;background:transparent;color:#eaf0ff;cursor:pointer;display:flex;justify-content:space-between;gap:10px}' +
      '#cs-vc li button:hover{background:#16264a}#cs-vc li button[aria-current]{background:#4c66ff}#cs-vc li em{font:500 11px "JetBrains Mono",ui-monospace,monospace;color:#a9b8d6;font-style:normal}#cs-vc li button[aria-current] em{color:#dfe6ff}' +
      '#cs-vc .cs-h{font:500 11px "JetBrains Mono",ui-monospace,monospace;color:#a9b8d6;padding:4px 10px 2px;letter-spacing:.04em}' +
      '#cs-vc button:focus-visible{outline:3px solid #8ea0ff;outline-offset:2px}@media(max-width:700px){#cs-vc>button small{display:none}}';
    document.head.appendChild(st2);
    var box = document.createElement('div'); box.id = 'cs-vc';
    var items = '<li><div class="cs-h">VER COMO</div></li>' +
      '<li><button type="button" data-v="admin"' + (isAdmin ? ' aria-current="true"' : '') + '>Admin <em>todos</em></button></li>' +
      list.map(function (x) { var on = !isAdmin && x.slug === curSlug; return '<li><button type="button" data-s="' + x.slug + '"' + (on ? ' aria-current="true"' : '') + '>' + String(x.name).replace(/[<>&]/g, '') + ' <em>' + (x.ring === 'piloto' ? 'piloto' : 'vendedor') + '</em></button></li>'; }).join('');
    box.innerHTML = '<button type="button" aria-haspopup="true" aria-expanded="false" id="cs-vcb">Ver como: <b>' + String(label).replace(/[<>&]/g, '') + '</b> <small>▾</small></button><ul>' + items + '</ul>';
    var nav = h.querySelector('nav'); h.insertBefore(box, nav);
    var onAdm = /\/credit-sales-admin/.test(location.pathname);
    var oal = document.getElementById('cs-adm'); if (oal) oal.remove();
    var al = document.createElement('a'); al.id = 'cs-adm'; al.href = '/credit-sales-admin/'; al.textContent = 'Admin';
    if (onAdm) al.setAttribute('aria-current', 'page');
    nav.appendChild(al);
    var btn = box.querySelector('#cs-vcb');
    btn.addEventListener('click', function (e) { e.stopPropagation(); var o = box.classList.toggle('open'); btn.setAttribute('aria-expanded', o ? 'true' : 'false'); });
    document.addEventListener('click', function () { box.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') box.classList.remove('open'); });
    box.querySelectorAll('li button').forEach(function (b) {
      b.addEventListener('click', function () {
        try {
          if (b.getAttribute('data-v') === 'admin') { localStorage.setItem('cs-view', 'admin'); }
          else { localStorage.removeItem('cs-view'); localStorage.setItem('cs-seller', b.getAttribute('data-s')); }
        } catch (e) {}
        if (b.getAttribute('data-v') === 'admin') location.href = '/credit-sales-admin/' + (/[?&]vercomo=1/.test(location.search) ? '?vercomo=1' : '');
        else if (/\/credit-sales-admin/.test(location.pathname)) location.href = '/credit-sales/conversas/' + (/[?&]vercomo=1/.test(location.search) ? '?vercomo=1' : '');
        else location.reload();
      });
    });
  }

  // Fase 0 (12/12): configuração do vendedor (anel piloto/estável + chaves ligadas).
  // window.CS.on('chave') diz se um recurso novo está ligado para este vendedor.
  // Se a função falhar, tudo continua como antes (nenhuma chave ligada).
  window.CS = window.CS || { features: [], seller: null, sellers: [], on: function (k) { return this.features.indexOf(k) >= 0; } };
  (function cfg() {
    var tok = null; try { tok = localStorage.getItem('cs-tok'); } catch (e) {}
    if (!tok) { try { var mm = document.cookie.match(/(?:^|; )cs-tok=([^;]+)/); tok = mm ? mm[1] : null; } catch (e) {} }
    // o seletor de teste (?vercomo=1) não depende da configuração: aparece mesmo se ela falhar
    try { if (/[?&]vercomo=1/.test(location.search)) localStorage.setItem('cs-dev-vercomo', '1'); if (/[?&]vercomo=0/.test(location.search)) localStorage.removeItem('cs-dev-vercomo'); if (localStorage.getItem('cs-dev-vercomo') === '1') verComo(); } catch (e) {}
    if (!tok) return;
    var want = null; try { want = localStorage.getItem('cs-seller'); } catch (e) {}
    fetch('https://olxwhjfcyfljqqjhpiaa.supabase.co/functions/v1/credit-sales-config', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: tok, seller: want || undefined })
    }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j) return;
      window.CS.features = Array.isArray(j.features) ? j.features : [];
      window.CS.seller = j.seller || null;
      window.CS.sellers = Array.isArray(j.sellers) ? j.sellers : [];
      if (window.CS.on('topo_nome') && window.CS.seller && window.CS.seller.name) {
        var n = String(window.CS.seller.name);
        h.querySelectorAll('.cs-br b span').forEach(function (el) { el.textContent = 'Robôs ' + (/a$/i.test(n) ? 'da ' : 'do ') + n; });
        h.querySelector('.cs-br').title = 'Fábrica de Robôs ' + (/a$/i.test(n) ? 'da ' : 'do ') + n;
      }
      // Ver como (12/12): chave 'ver_como' (ou ?vercomo=1 na prévia) mostra o seletor Admin / vendedor
      try { if (/[?&]vercomo=1/.test(location.search)) localStorage.setItem('cs-dev-vercomo', '1'); if (/[?&]vercomo=0/.test(location.search)) localStorage.removeItem('cs-dev-vercomo'); } catch (e) {}
      var dev = false; try { dev = localStorage.getItem('cs-dev-vercomo') === '1'; } catch (e) {}
      if (window.CS.on('ver_como') || dev) { var old = document.getElementById('cs-vc'); if (old) old.remove(); verComo(); }
      document.dispatchEvent(new CustomEvent('cs:config', { detail: window.CS }));
    }).catch(function () {});
  })();
  h.querySelector('#cs-back').addEventListener('click', function () {
    // volta para a página anterior do próprio site; se veio de fora (ou abriu direto), vai para as Conversas
    var same = document.referrer && document.referrer.indexOf(location.origin) === 0;
    if (same && history.length > 1) history.back();
    else location.href = '/credit-sales/conversas/';
  });
})();
