/* Rumo Exames: shared runtime (language, theme, nav, lead forms, scoring engine). No dependencies. */
(function () {
  'use strict';
  var RX = window.RX = window.RX || {};
  var doc = document.documentElement;
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  RX.store = store;

  /* ---------- language (English first, Portuguese extra) ---------- */
  var qs = new URLSearchParams(location.search);
  var lang = qs.get('lang');
  if (lang !== 'pt' && lang !== 'en') lang = store.get('rx.lang', 'en');
  else store.set('rx.lang', lang);
  RX.lang = lang;
  doc.setAttribute('data-lang', lang);
  doc.setAttribute('lang', lang === 'pt' ? 'pt-BR' : 'en');
  RX.t = function (o) { return o == null ? '' : typeof o === 'string' ? o : (o[RX.lang] || o.en || ''); };
  function applyAttrs() {
    document.querySelectorAll('[data-ph-en]').forEach(function (el) { el.placeholder = el.getAttribute('data-ph-' + RX.lang) || ''; });
    document.querySelectorAll('[data-al-en]').forEach(function (el) { el.setAttribute('aria-label', el.getAttribute('data-al-' + RX.lang) || ''); });
    document.querySelectorAll('.lang button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.set === RX.lang)); });
    var tt = document.querySelector('meta[name="rx-title-' + RX.lang + '"]');
    if (tt) document.title = tt.content;
  }
  RX.setLang = function (l) {
    RX.lang = l; store.set('rx.lang', l);
    doc.setAttribute('data-lang', l); doc.setAttribute('lang', l === 'pt' ? 'pt-BR' : 'en');
    applyAttrs();
    document.dispatchEvent(new CustomEvent('rx:lang'));
  };

  /* ---------- theme ---------- */
  var theme = store.get('rx.theme', null);
  if (theme) doc.setAttribute('data-theme', theme);
  RX.toggleTheme = function () {
    var dark = doc.getAttribute('data-theme') ? doc.getAttribute('data-theme') === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    var next = dark ? 'light' : 'dark';
    doc.setAttribute('data-theme', next); store.set('rx.theme', next);
  };

  /* ---------- UTM capture (kept for the session, sent with leads) ---------- */
  var utm = {};
  ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'ref'].forEach(function (k) { if (qs.get(k)) utm[k] = qs.get(k).slice(0, 120); });
  try {
    if (Object.keys(utm).length) sessionStorage.setItem('rx.utm', JSON.stringify(utm));
    else utm = JSON.parse(sessionStorage.getItem('rx.utm') || '{}');
  } catch (e) {}
  RX.utm = utm;

  /* ---------- helpers ---------- */
  RX.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  RX.today = function () {
    // calendar day in Brasília, so the countdown matches the exam's local date
    var p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    return p; // YYYY-MM-DD
  };
  RX.daysTo = function (iso) {
    var a = Date.parse(RX.today() + 'T00:00:00Z'), b = Date.parse(iso + 'T00:00:00Z');
    return Math.round((b - a) / 864e5);
  };
  RX.fmtDate = function (iso, opts) {
    var d = new Date(iso + 'T12:00:00Z');
    return new Intl.DateTimeFormat(RX.lang === 'pt' ? 'pt-BR' : 'en-GB', Object.assign({ day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }, opts || {})).format(d);
  };
  RX.fmtMonth = function (ym) {
    var d = new Date(ym + '-15T12:00:00Z');
    return new Intl.DateTimeFormat(RX.lang === 'pt' ? 'pt-BR' : 'en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
  };
  var toastEl, toastT;
  RX.toast = function (msg) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('show'); }, 2600);
  };

  /* ---------- scoring engine (Bayesian estimate of the 80-question score) ----------
     n attempts, c correct. p = (c + 1.8) / (n + 4) (prior worth 4 answers at 45%).
     mean = 80p. sd = sqrt(80p(1-p) + 6400p(1-p)/(n+4)): exam-day luck + uncertainty about p.
     80% range = mean ± 1.28 sd. chance = P(score >= 40) with continuity correction. */
  function erf(x) { var s = x < 0 ? -1 : 1; x = Math.abs(x); var t = 1 / (1 + 0.3275911 * x); var y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return s * y; }
  RX.ncdf = function (z) { return 0.5 * (1 + erf(z / Math.SQRT2)); };
  RX.predict = function (n, c, total, pass) {
    total = total || 80; pass = pass || 40;
    var p = (c + 1.8) / (n + 4);
    var mean = total * p;
    var sd = Math.sqrt(total * p * (1 - p) + total * total * p * (1 - p) / (n + 4));
    return { n: n, c: c, p: p, mean: mean, sd: sd, low: Math.max(0, mean - 1.28 * sd), high: Math.min(total, mean + 1.28 * sd), chance: 1 - RX.ncdf((pass - 0.5 - mean) / sd) };
  };
  RX.mastery = function (ns, cs, p) { return (cs + 2 * p) / (ns + 2); };

  /* ---------- ruler (score bar) ---------- */
  RX.ruler = function (el, pred, total) {
    total = total || 80;
    var pct = function (v) { return (Math.max(0, Math.min(total, v)) / total * 100).toFixed(2) + '%'; };
    if (!el.querySelector('.track')) {
      el.innerHTML = '<div class="track"><div class="fail"></div><div class="range"></div><div class="cut"><span>' + RX.esc(RX.t({ en: 'pass mark 40', pt: 'corte 40' })) + '</span></div><div class="me"><span></span></div></div><div class="ticks"><span>0</span><span>10</span><span>20</span><span>30</span><span>40</span><span>50</span><span>60</span><span>70</span><span>80</span></div>';
    }
    el.querySelector('.cut span').textContent = RX.t({ en: 'pass mark 40', pt: 'corte 40' });
    var r = el.querySelector('.range'); r.style.left = pct(pred.low); r.style.width = 'calc(' + pct(pred.high) + ' - ' + pct(pred.low) + ')';
    var m = el.querySelector('.me'); m.style.left = pct(pred.mean);
    m.querySelector('span').textContent = Math.round(pred.mean) + '/80';
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', RX.t({ en: 'Predicted score ', pt: 'Nota prevista ' }) + Math.round(pred.mean) + '/80, ' + RX.t({ en: 'range ', pt: 'faixa ' }) + Math.round(pred.low) + '–' + Math.round(pred.high));
  };

  /* ---------- lead forms → /api/lead (label: Rumo Exames) ---------- */
  RX.sendLead = function (data) {
    var payload = {
      nome: (data.nome || '').trim(),
      escritorio: data.exame || 'OAB 1ª fase',
      email: (data.email || '').trim(),
      whatsapp: (data.whatsapp || '').trim(),
      tipo: 'Rumo Exames',
      obs: data.obs || '',
      pagina: 'Rumo Exames: ' + (data.origem || 'site'),
      url: location.href.slice(0, 300),
      ref: Object.keys(RX.utm).map(function (k) { return k + '=' + RX.utm[k]; }).join('&'),
      site: data.site || ''
    };
    return fetch('/api/lead', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) })
      .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
      .then(function (j) { if (!j || !j.ok) throw new Error('lead'); store.set('rx.contact', { nome: payload.nome, email: payload.email, whatsapp: payload.whatsapp }); return j; });
  };
  function wireForm(f) {
    if (f.dataset.wired) return; f.dataset.wired = '1';
    var saved = store.get('rx.contact', null);
    if (saved) ['nome', 'email', 'whatsapp'].forEach(function (k) { if (f.elements[k] && !f.elements[k].value) f.elements[k].value = saved[k] || ''; });
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var err = f.querySelector('.err'), btn = f.querySelector('button[type=submit]');
      var g = function (k) { return f.elements[k] ? f.elements[k].value : ''; };
      var fail = function (m) { err.hidden = false; err.textContent = RX.t(m); };
      err.hidden = true;
      if (!g('nome').trim()) return fail({ en: 'Please add your name.', pt: 'Escreva seu nome.' });
      var email = g('email').trim(), wa = g('whatsapp').trim();
      if (!email && !wa) return fail({ en: 'Add an email or a WhatsApp number so we can reach you.', pt: 'Deixe um e-mail ou WhatsApp para falarmos com você.' });
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail({ en: 'That email looks incomplete.', pt: 'Esse e-mail parece incompleto.' });
      if (f.elements.consent && !f.elements.consent.checked) return fail({ en: 'Please tick the consent box to continue.', pt: 'Marque o consentimento para continuar.' });
      var extra = f.dataset.extra ? JSON.parse(f.dataset.extra) : {};
      btn.disabled = true; var label = btn.innerHTML; btn.textContent = RX.t({ en: 'Sending…', pt: 'Enviando…' });
      RX.sendLead({
        nome: g('nome'), email: email, whatsapp: wa,
        exame: g('exame') || extra.exame || 'OAB 1ª fase',
        origem: (f.dataset.source || 'site') + (g('plano') || extra.plano ? ' · ' + (g('plano') || extra.plano) : ''),
        obs: [extra.obs, g('obs')].filter(Boolean).join(' · '),
        site: g('site')
      }).then(function () {
        var ok = document.createElement('div'); ok.className = 'okmsg'; ok.setAttribute('role', 'status');
        ok.innerHTML = f.dataset.okEn ? '<span data-l="en">' + f.dataset.okEn + '</span><span data-l="pt">' + f.dataset.okPt + '</span>'
          : '<span data-l="en"><b>You are on the list.</b> We will write once with your plan and when sales open, with the launch price locked in.</span><span data-l="pt"><b>Você está na lista.</b> Vamos escrever com o seu plano e quando as vendas abrirem, com o preço de lançamento garantido.</span>';
        f.replaceWith(ok);
        document.dispatchEvent(new CustomEvent('rx:lead', { detail: { source: f.dataset.source } }));
      }).catch(function () {
        btn.disabled = false; btn.innerHTML = label;
        fail({ en: 'We could not send it right now. Try again in a minute, or email we@weautomatetheworld.com.', pt: 'Não conseguimos enviar agora. Tente de novo em um minuto ou escreva para we@weautomatetheworld.com.' });
      });
    });
  }
  RX.wireForms = function (root) { (root || document).querySelectorAll('form.rx-lead').forEach(wireForm); };

  /* ---------- modal ---------- */
  RX.openModal = function (id, setup) {
    var m = document.getElementById(id); if (!m) return;
    if (setup) setup(m);
    m.classList.add('open'); document.body.style.overflow = 'hidden';
    var f = m.querySelector('input:not([type=hidden]):not([tabindex="-1"]),button'); if (f) setTimeout(function () { f.focus(); }, 50);
  };
  RX.closeModal = function (m) { m.classList.remove('open'); document.body.style.overflow = ''; };

  /* ---------- boot ---------- */
  function boot() {
    applyAttrs();
    document.querySelectorAll('.lang button').forEach(function (b) { b.addEventListener('click', function () { RX.setLang(b.dataset.set); }); });
    document.querySelectorAll('[data-theme-toggle]').forEach(function (b) { b.addEventListener('click', RX.toggleTheme); });
    var menu = document.querySelector('.menu'), navl = document.querySelector('.navl');
    if (menu && navl) {
      menu.addEventListener('click', function () { var o = navl.classList.toggle('open'); menu.setAttribute('aria-expanded', String(o)); });
      navl.addEventListener('click', function (e) { if (e.target.closest('a')) { navl.classList.remove('open'); menu.setAttribute('aria-expanded', 'false'); } });
    }
    document.querySelectorAll('.modal').forEach(function (m) {
      m.addEventListener('click', function (e) { if (e.target === m || e.target.closest('.close')) RX.closeModal(m); });
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') document.querySelectorAll('.modal.open').forEach(RX.closeModal); });
    RX.wireForms();
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }); }, { rootMargin: '0px 0px -8% 0px' });
      document.querySelectorAll('.rv').forEach(function (el) { io.observe(el); });
    } else document.querySelectorAll('.rv').forEach(function (el) { el.classList.add('in'); });
    var y = document.getElementById('yr'); if (y) y.textContent = new Date().getFullYear();
    document.querySelectorAll('[data-countdown]').forEach(function (el) { el.textContent = Math.max(0, RX.daysTo(el.getAttribute('data-countdown'))); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
