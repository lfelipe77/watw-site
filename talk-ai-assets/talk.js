(function () {
  'use strict';
  var AGENT = 'agent_4401m8n7y86mfds9w4abecqnj1tt';
  var CFG = JSON.parse(document.getElementById('talk-cfg').textContent);
  var $ = function (s) { return document.querySelector(s); };
  var bot = $('#bot'), msgs = $('#chat-msgs'), statusEl = $('#bot-status'), form = $('#chat-form'), input = $('#chat-input');
  var geo = {}, conv = null, live = false, demoTimers = [], synth = 0, reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ES = ['ES','MX','AR','CL','CO','PE','VE','UY','PY','BO','EC','GT','CR','PA','DO','HN','SV','NI','CU'];

  /* ---------- language from location ---------- */
  function pick(c, city) {
    if (c === 'BR' || c === 'PT') return { lang: 'pt-br', name: 'Português', demo: 'pt',
      first: 'Oi, tudo bem? Eu sou a assistente de IA da WATW. Vejo que você está falando ' + (c === 'BR' ? 'do Brasil' : 'de Portugal') + (city ? ', de ' + city : '') + '. Podemos conversar em português? Se preferir outro idioma, é só me avisar. Me conta: que tipo de empresa você tem?' };
    if (ES.indexOf(c) >= 0) return { lang: 'es', name: 'Español', demo: 'en',
      first: 'Hola, soy la asistente de IA de WATW. Veo que nos visitas desde ' + (city || 'tu país') + '. ¿Hablamos en español? Si prefieres otro idioma, avísame. Cuéntame, ¿qué tipo de negocio tienes?' };
    return { lang: 'en', name: 'English', demo: 'en',
      first: "Hi! I'm WATW's AI assistant. " + (c === 'US' ? 'I can see you are visiting from ' + (city || 'the US') + ', so ' : '') + "we'll talk in English, and just tell me if you'd rather use another language. What kind of business do you have?" };
  }
  var L = pick('', '');

  /* ---------- bot state + mouth ---------- */
  function setState(s) {
    bot.setAttribute('class', 'is-' + s);
    var t = CFG.status[s] || '';
    statusEl.textContent = t;
    statusEl.setAttribute('data-s', s);
  }
  var bars = [].slice.call(document.querySelectorAll('#mouth rect'));
  var eyes = [].slice.call(document.querySelectorAll('.rb-eye'));
  var t0 = performance.now();
  function frame(now) {
    var out = 0, inp = 0;
    if (conv && live) { try { out = conv.getOutputVolume() || 0; inp = conv.getInputVolume() || 0; } catch (e) {} }
    if (synth > now) out = Math.max(out, 0.35 + 0.35 * Math.abs(Math.sin(now / 90)));
    var t = (now - t0) / 1000;
    for (var i = 0; i < bars.length; i++) {
      var k = 0.12 + out * (0.9 + 0.6 * Math.abs(Math.sin(t * 9 + i * 1.7)));
      bars[i].style.transform = 'scaleY(' + Math.min(1.5, k).toFixed(3) + ')';
    }
    bot.style.setProperty('--out', out.toFixed(3));
    bot.style.setProperty('--in', inp.toFixed(3));
    requestAnimationFrame(frame);
  }
  if (!reduce) requestAnimationFrame(frame);

  // eyes follow the pointer a little
  document.addEventListener('pointermove', function (e) {
    var r = bot.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height * 0.3;
    var dx = Math.max(-1, Math.min(1, (e.clientX - cx) / 400)), dy = Math.max(-1, Math.min(1, (e.clientY - cy) / 400));
    eyes.forEach(function (el) { el.style.translate = (dx * 5).toFixed(1) + 'px ' + (dy * 3).toFixed(1) + 'px'; });
  }, { passive: true });

  /* ---------- chat UI ---------- */
  function addMsg(role, text, opts) {
    var d = document.createElement('div');
    d.className = 'm ' + (role === 'user' ? 'out' : role === 'sys' ? 'sys' : 'in');
    d.textContent = text;
    msgs.appendChild(d);
    msgs.scrollTop = msgs.scrollHeight;
    return d;
  }
  function typing(on) {
    var t = $('#typing');
    if (on && !t) { t = document.createElement('div'); t.id = 'typing'; t.className = 'm in typing'; t.innerHTML = '<i></i><i></i><i></i>'; msgs.appendChild(t); msgs.scrollTop = msgs.scrollHeight; }
    if (!on && t) t.remove();
  }
  function clean(s) { return String(s || '').replace(/\[[^\]]{1,30}\]/g, '').replace(/\s+/g, ' ').trim(); }

  /* ---------- scripted preview (before the visitor starts) ---------- */
  function playDemo() {
    stopDemo();
    var lines = CFG.demo[L.demo] || CFG.demo.en, at = 600;
    msgs.innerHTML = '';
    setState('idle');
    lines.forEach(function (ln) {
      var role = ln[0], text = ln[1], dur = Math.min(3600, 900 + text.length * 32);
      if (reduce) { addMsg(role, text); return; }
      demoTimers.push(setTimeout(function () {
        if (role === 'bot') { typing(true); setState('speaking'); synth = performance.now() + dur; }
        else { setState('listening'); }
        demoTimers.push(setTimeout(function () { typing(false); addMsg(role === 'bot' ? 'in' : 'user', text); if (role === 'bot') setState('listening'); }, role === 'bot' ? 700 : 500));
      }, at));
      at += dur + 700;
    });
    if (!reduce) demoTimers.push(setTimeout(function () { setState('idle'); addMsg('sys', CFG.demoEnd); }, at));
  }
  function stopDemo() { demoTimers.forEach(clearTimeout); demoTimers = []; typing(false); synth = 0; }

  /* ---------- real conversation ---------- */
  var sdkP = null;
  function loadSdk() {
    if (window.ElevenLabsClient) return Promise.resolve();
    if (sdkP) return sdkP;
    sdkP = new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = '/talk-ai-assets/elevenlabs-client.iife.js?v=1'; s.onload = res; s.onerror = function () { sdkP = null; rej(new Error('sdk')); };
      document.head.appendChild(s);
    });
    return sdkP;
  }
  function ui(state) { // idle | connecting | live | ended
    document.body.setAttribute('data-call', state);
    $('#btn-start').disabled = state === 'connecting';
  }
  function vars() {
    return { first_line: L.first, visitor_country: geo.country || 'unknown', visitor_city: geo.city || 'unknown', visitor_timezone: geo.timezone || 'America/New_York', suggested_language: L.name };
  }
  function begin(textOnly) {
    stopDemo(); msgs.innerHTML = ''; ui('connecting'); setState('thinking');
    addMsg('sys', CFG.connecting);
    var base = { agentId: AGENT, connectionType: textOnly ? 'websocket' : 'webrtc', dynamicVariables: vars() };
    var cb = {
      onConnect: function () { live = true; msgs.innerHTML = ''; ui('live'); setState('listening'); if (textOnly) addMsg('sys', CFG.textMode); },
      onDisconnect: function () { live = false; conv = null; typing(false); ui('ended'); setState('idle'); addMsg('sys', CFG.ended); },
      onError: function (m) { if (window.console) console.warn('talk-ai', m); },
      onModeChange: function (o) { if (!live) return; setState(o.mode === 'speaking' ? 'speaking' : 'listening'); typing(o.mode === 'speaking' && textOnly); },
      onMessage: function (p) {
        var txt = clean(p.message); if (!txt) return;
        typing(false); addMsg(p.role === 'user' || p.source === 'user' ? 'user' : 'in', txt);
        if (textOnly && !(p.role === 'user' || p.source === 'user')) { synth = performance.now() + Math.min(5000, txt.length * 45); setState('speaking'); setTimeout(function () { if (live) setState('listening'); }, Math.min(5000, txt.length * 45)); }
      }
    };
    function go(withLang) {
      var o = Object.assign({}, base, cb);
      o.overrides = { agent: {}, conversation: { textOnly: !!textOnly } };
      if (withLang) o.overrides.agent.language = L.lang;
      return ElevenLabsClient.Conversation.startSession(o);
    }
    loadSdk().then(function () { return go(true).catch(function () { return go(false); }); })
      .then(function (c) { conv = c; })
      .catch(function (err) {
        live = false; ui('idle'); setState('idle'); typing(false);
        var denied = /permission|denied|NotAllowed|microphone/i.test(String(err && (err.message || err.name || err)));
        msgs.innerHTML = '';
        addMsg('sys', denied ? CFG.micDenied : CFG.failed);
        if (denied && !textOnly) { var b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-ghost mini'; b.textContent = CFG.useText; b.onclick = function () { begin(true); }; msgs.appendChild(b); }
      });
  }
  function end() { if (conv) { try { conv.endSession(); } catch (e) {} } }

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-talk]'); if (!t) return;
    e.preventDefault();
    if (document.body.getAttribute('data-call') === 'live' || document.body.getAttribute('data-call') === 'connecting') { $('#console').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    $('#console').scrollIntoView({ behavior: 'smooth', block: 'center' });
    begin(false);
  });
  $('#btn-text').addEventListener('click', function () { if (!live) begin(true); });
  $('#btn-end').addEventListener('click', end);
  $('#btn-mute').addEventListener('click', function () { if (!conv) return; var m = this.getAttribute('aria-pressed') !== 'true'; try { conv.setMicMuted(m); } catch (e) {} this.setAttribute('aria-pressed', m); this.textContent = m ? CFG.unmute : CFG.mute; });
  form.addEventListener('submit', function (e) {
    e.preventDefault(); var v = input.value.trim(); if (!v) return;
    if (!live) { begin(true); var tmp = v; var iv = setInterval(function () { if (live && conv) { clearInterval(iv); conv.sendUserMessage(tmp); } }, 400); setTimeout(function () { clearInterval(iv); }, 15000); input.value = ''; return; }
    try { conv.sendUserMessage(v); } catch (x) {}
    input.value = '';
  });

  /* ---------- geo ---------- */
  function applyGeo(g) {
    geo = g || {}; L = pick(geo.country || '', geo.city || '');
    var chip = $('#geo-chip');
    if (chip && geo.country) chip.textContent = CFG.detected + (geo.city ? geo.city + ', ' : '') + geo.country + ' · ' + L.name;
    var bn = $('#lang-banner');
    if (bn && CFG.page === 'en' && (geo.country === 'BR' || geo.country === 'PT')) bn.hidden = false;
    $('#lang-pill').textContent = L.name;
    if (document.body.getAttribute('data-call') === 'idle') playDemo();
  }
  document.body.setAttribute('data-call', 'idle');
  setState('idle'); playDemo();
  fetch('/api/geo', { cache: 'no-store' }).then(function (r) { return r.json(); }).catch(function () { return {}; }).then(applyGeo);
  // warm the SDK when the visitor shows intent
  ['pointerenter', 'touchstart', 'focusin'].forEach(function (ev) { $('#console').addEventListener(ev, function () { loadSdk().catch(function () {}); }, { once: true, passive: true }); });
  window.addEventListener('beforeunload', end);
})();
