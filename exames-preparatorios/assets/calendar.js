/* Rumo Exames: exam calendar page */
(function () {
  var RX = window.RX, C = window.RX_EXAMS, T = RX.t, E = RX.esc;
  var fam = 'all', q = '';
  var tpl = document.querySelector('#m-follow form').cloneNode(true);
  var today = RX.today();
  var items = C.list.filter(function (x) { return !x.date || x.date >= today; });

  function monthOf(x) { return x.date ? x.date.slice(0, 7) : x.month || null; }
  function matches(x) {
    if (fam !== 'all' && x.f !== fam) return false;
    if (!q) return true;
    var s = (x.n + ' ' + x.b + ' ' + T(C.families[x.f]) + ' ' + T(x.note || '')).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    return q.split(/\s+/).every(function (w) { return s.indexOf(w) >= 0; });
  }
  function norm(s) { return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim(); }

  function chips() {
    var counts = { all: items.length }; items.forEach(function (x) { counts[x.f] = (counts[x.f] || 0) + 1; });
    var keys = ['all'].concat(Object.keys(C.families).filter(function (k) { return counts[k]; }));
    document.getElementById('c-f').innerHTML = keys.map(function (k) {
      return '<button type="button" data-f="' + k + '" aria-pressed="' + (k === fam) + '">' + E(k === 'all' ? T({ en: 'All', pt: 'Todas' }) : T(C.families[k])) + '<b>' + counts[k] + '</b></button>';
    }).join('');
  }
  function strip(list) {
    var start = new Date(today.slice(0, 7) + '-15T12:00:00Z'), out = '';
    for (var i = 0; i < 13; i++) {
      var d = new Date(start); d.setUTCMonth(start.getUTCMonth() + i);
      var ym = d.toISOString().slice(0, 7);
      var these = list.filter(function (x) { return monthOf(x) === ym; });
      var label = new Intl.DateTimeFormat(RX.lang === 'pt' ? 'pt-BR' : 'en-GB', { month: 'short', timeZone: 'UTC' }).format(d).replace('.', '');
      out += '<button type="button" data-m="' + ym + '"' + (i === 0 ? ' class="now"' : '') + ' title="' + these.length + '"><span class="mo">' + E(label) + (d.getUTCMonth() === 0 ? ' ’' + String(d.getUTCFullYear()).slice(2) : '') + '</span><span class="dots">' +
        these.slice(0, 12).map(function (x) { return '<i class="' + (x.live ? 'o' : x.date ? '' : 't') + '"></i>'; }).join('') + '</span></button>';
    }
    document.getElementById('c-strip').innerHTML = out;
  }
  function row(x) {
    var d = x.date, left = d ? RX.daysTo(d) : null, db;
    if (d) {
      var dt = new Date(d + 'T12:00:00Z');
      db = '<div class="db"><b>' + dt.getUTCDate() + '</b><span>' + E(new Intl.DateTimeFormat(RX.lang === 'pt' ? 'pt-BR' : 'en-GB', { month: 'short', timeZone: 'UTC' }).format(dt).replace('.', '')) + '</span></div>';
    } else db = '<div class="db tbd"><b>' + (x.month ? '~' : '?') + '</b><span>' + E(x.month ? T({ en: 'usual', pt: 'típico' }) : T({ en: 'TBC', pt: 'a conf.' })) + '</span></div>';
    var acts = '';
    if (x.live) acts += '<a class="btn btn-mint btn-xs" href="/exames-preparatorios/praticar/">' + E(T({ en: 'Practise', pt: 'Treinar' })) + '</a>';
    acts += '<button class="btn btn-ink btn-xs" type="button" data-follow="' + x.id + '">' + E(T({ en: 'Follow', pt: 'Seguir' })) + '</button>';
    if (d) acts += '<button class="btn btn-ghost btn-xs" type="button" data-ics="' + x.id + '" title="' + E(T({ en: 'Add to calendar', pt: 'Adicionar à agenda' })) + '">+ ' + E(T({ en: 'Calendar', pt: 'Agenda' })) + '</button>';
    return '<div class="ex" id="' + x.id + '">' + db + '<div><h3>' + E(x.n) + '</h3><div class="meta"><span class="fam">' + E(T(C.families[x.f])) + '</span>' + (x.b && x.b !== '—' ? '<span>' + E(T({ en: 'Board: ', pt: 'Banca: ' })) + E(x.b) + '</span>' : '') + '<span>' + E(T(x.st)) + '</span>' +
      (x.note ? '<span>' + E(T(x.note)) + '</span>' : '') + (left != null ? '<span class="left">' + (left === 0 ? E(T({ en: 'today', pt: 'hoje' })) : left + ' ' + E(T({ en: 'days', pt: 'dias' }))) + '</span>' : '') +
      '<a href="' + E(x.src) + '" target="_blank" rel="noopener nofollow" style="color:var(--muted)">' + E(T({ en: 'source', pt: 'fonte' })) + ' ↗</a></div></div><div class="acts">' + acts + '</div></div>';
  }
  function render() {
    var list = items.filter(matches);
    document.getElementById('c-count').textContent = list.length + ' ' + T({ en: 'exams', pt: 'provas' });
    document.getElementById('c-checked').textContent = RX.fmtDate(C.checked);
    strip(list);
    var groups = {}, order = [];
    list.slice().sort(function (a, b) {
      var ma = monthOf(a) || '9999', mb = monthOf(b) || '9999';
      if (ma !== mb) return ma < mb ? -1 : 1;
      var da = a.date || '9999', db = b.date || '9999';
      return da < db ? -1 : da > db ? 1 : 0;
    }).forEach(function (x) { var m = monthOf(x) || 'tbd'; if (!groups[m]) { groups[m] = []; order.push(m); } groups[m].push(x); });
    document.getElementById('c-list').innerHTML = order.length ? order.map(function (m) {
      var title = m === 'tbd' ? T({ en: 'Date to be set by the notice', pt: 'Data a confirmar pelo edital' }) : RX.fmtMonth(m);
      return '<div class="mgroup"><h2 id="m-' + m + '">' + E(title.charAt(0).toUpperCase() + title.slice(1)) + ' <small>' + groups[m].length + '</small></h2>' + groups[m].map(row).join('') + '</div>';
    }).join('') : '<div class="card empty" style="margin-top:20px;padding:40px;text-align:center"><p>' + E(T({ en: 'No exam matches that search yet. Tell us which one you want and we will add it.', pt: 'Nenhuma prova com essa busca ainda. Diga qual você quer e a gente adiciona.' })) + '</p></div>';
  }
  function ics(x) {
    var d = x.date.replace(/-/g, ''), next = new Date(x.date + 'T12:00:00Z'); next.setUTCDate(next.getUTCDate() + 1);
    var d2 = next.toISOString().slice(0, 10).replace(/-/g, '');
    var esc = function (s) { return String(s).replace(/[,;\\]/g, function (c) { return '\\' + c; }); };
    var body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Rumo Exames//WATW//PT', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      'UID:' + x.id + '@weautomatetheworld.com', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z',
      'DTSTART;VALUE=DATE:' + d, 'DTEND;VALUE=DATE:' + d2, 'SUMMARY:' + esc('Prova: ' + x.n),
      'DESCRIPTION:' + esc('Confira o edital oficial: ' + x.src + ' · Treine em https://weautomatetheworld.com/exames-preparatorios/'),
      'BEGIN:VALARM', 'TRIGGER:-P7D', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc('Falta 1 semana: ' + x.n), 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([body], { type: 'text/calendar' }));
    a.download = x.id + '.ics'; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  document.getElementById('c-f').addEventListener('click', function (e) { var b = e.target.closest('[data-f]'); if (!b) return; fam = b.dataset.f; chips(); render(); });
  var qi = document.getElementById('c-q');
  qi.addEventListener('input', function () { q = norm(qi.value); render(); });
  document.getElementById('c-strip').addEventListener('click', function (e) {
    var b = e.target.closest('[data-m]'); if (!b) return;
    var h = document.getElementById('m-' + b.dataset.m);
    if (h) h.scrollIntoView({ behavior: 'smooth', block: 'start' }); else RX.toast(T({ en: 'No dated exam that month yet.', pt: 'Nenhuma prova com data nesse mês ainda.' }));
  });
  document.getElementById('c-list').addEventListener('click', function (e) {
    var f = e.target.closest('[data-follow]'), c = e.target.closest('[data-ics]');
    var byId = function (id) { return items.filter(function (x) { return x.id === id; })[0]; };
    if (c) { ics(byId(c.dataset.ics)); return; }
    if (f) {
      var x = byId(f.dataset.follow);
      RX.openModal('m-follow', function (m) {
        var form = m.querySelector('form');
        if (!form) { // already followed one exam on this page: put a fresh form back
          var ok = m.querySelector('.okmsg'); form = tpl.cloneNode(true); if (ok) ok.replaceWith(form); else m.querySelector('.box').appendChild(form);
          RX.wireForms(m);
        }
        m.querySelector('#m-follow-h').textContent = x.n;
        form.dataset.extra = JSON.stringify({ exame: x.n, obs: 'Seguir prova: ' + x.n + (x.date ? ' (' + x.date + ')' : '') });
      });
    }
  });
  document.addEventListener('rx:lang', function () { chips(); render(); });
  chips(); render();
  if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t) setTimeout(function () { t.scrollIntoView({ block: 'center' }); }, 60); }
})();
