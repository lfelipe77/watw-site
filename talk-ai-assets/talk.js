(function () {
  var AGENT = 'agent_4401m8n7y86mfds9w4abecqnj1tt';
  var ES = ['ES','MX','AR','CL','CO','PE','VE','UY','PY','BO','EC','GT','CR','PA','DO','HN','SV','NI','CU'];
  function lines(c, city) {
    var inC = city ? (' de ' + city) : '';
    if (c === 'BR' || c === 'PT') {
      return { lang: 'pt-br', name: 'Português', first: 'Oi, tudo bem? Eu sou a assistente de IA da WATW. Vejo que você está falando ' + (c === 'BR' ? 'do Brasil' : 'de Portugal') + (city ? ', de ' + city : '') + '. Podemos conversar em português? Se preferir outro idioma, é só me avisar. Me conta: que tipo de empresa você tem?' };
    }
    if (ES.indexOf(c) >= 0) {
      return { lang: 'es', name: 'Español', first: 'Hola, soy la asistente de IA de WATW. Veo que nos visitas desde ' + (city || 'tu país') + '. ¿Hablamos en español? Si prefieres otro idioma, avísame. Cuéntame, ¿qué tipo de negocio tienes?' };
    }
    var from = c === 'US' ? ('I can see you are visiting from ' + (city ? city : 'the US') + ', so ') : '';
    return { lang: 'en', name: 'English', first: "Hi! I'm WATW's AI assistant. " + from + "we'll talk in English, and just tell me if you'd rather use another language. What kind of business do you have?" };
  }
  function start(geo) {
    var L = lines(geo.country || '', geo.city || '');
    var vars = { first_line: L.first, visitor_country: geo.country || 'unknown', visitor_city: geo.city || 'unknown', visitor_timezone: geo.timezone || 'America/New_York', suggested_language: L.name };
    var w = document.createElement('elevenlabs-convai');
    w.setAttribute('agent-id', AGENT);
    w.setAttribute('variant', 'expanded');
    w.setAttribute('dynamic-variables', JSON.stringify(vars));
    w.setAttribute('override-language', L.lang);
    w.setAttribute('override-first-message', L.first);
    document.body.appendChild(w);
    var s = document.createElement('script');
    s.src = 'https://unpkg.com/@elevenlabs/convai-widget-embed'; s.async = true; document.body.appendChild(s);
    window.__talk = w;
    var chip = document.getElementById('geo-chip');
    if (chip && geo.country) chip.textContent = (document.documentElement.lang.indexOf('pt') === 0 ? 'Detectamos: ' : 'Detected: ') + (geo.city ? geo.city + ', ' : '') + geo.country + ' · ' + L.name;
    // offer the other-language page
    var ptPage = document.documentElement.lang.indexOf('pt') === 0;
    var bn = document.getElementById('lang-banner');
    if (bn && !ptPage && (geo.country === 'BR' || geo.country === 'PT')) bn.hidden = false;
  }
  function fire() {
    var w = window.__talk; if (!w) return;
    var tryClick = function () {
      var r = w.shadowRoot; if (!r) return false;
      var b = r.querySelector('button'); if (!b) return false;
      b.click(); return true;
    };
    if (!tryClick()) { w.scrollIntoView({ behavior: 'smooth' }); }
  }
  document.addEventListener('click', function (e) { var t = e.target.closest('[data-talk]'); if (t) { e.preventDefault(); fire(); } });
  fetch('/api/geo', { cache: 'no-store' }).then(function (r) { return r.json(); }).catch(function () { return {}; }).then(start);
})();
