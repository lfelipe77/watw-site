/* Rumo Exames: landing page interactions */
(function () {
  var RX = window.RX, D = window.RX_OAB, T = RX.t, E = RX.esc;
  var subj = {}; D.subjects.forEach(function (s) { subj[s.id] = s; });
  var LET = ['A', 'B', 'C', 'D'];

  /* ---- live demo question ---- */
  var order = D.questions.map(function (_, i) { return i; }).sort(function () { return Math.random() - 0.5; });
  var pos = 0, cur, answered, t0, cuts;
  var stemEl = document.getElementById('demo-stem'), optsEl = document.getElementById('demo-opts'), after = document.getElementById('demo-after'), subjEl = document.getElementById('demo-subj');
  var tally = RX.store.get('rx.demo', { n: 0, c: 0 });

  function show() {
    cur = D.questions[order[pos % order.length]]; pos++; answered = false; cuts = {}; t0 = Date.now();
    subjEl.textContent = subj[cur.s][RX.lang === 'pt' ? 'pt' : 'en'];
    stemEl.textContent = cur.q;
    optsEl.className = 'opts';
    optsEl.innerHTML = cur.o.map(function (o, i) {
      return '<li class="opt" data-i="' + i + '"><button class="pick" type="button"><span class="L">' + LET[i] + '</span><span class="t">' + E(o) + '</span></button>' +
        '<button class="x" type="button" title="' + E(T({ en: 'Cross out', pt: 'Riscar' })) + '" aria-label="' + E(T({ en: 'Cross out option ', pt: 'Riscar alternativa ' })) + LET[i] + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></li>';
    }).join('');
    after.innerHTML = '';
  }
  function answer(i) {
    if (answered) return; answered = true;
    var ok = i === cur.a, secs = Math.round((Date.now() - t0) / 1000);
    tally.n++; if (ok) tally.c++; RX.store.set('rx.demo', tally);
    optsEl.classList.add('locked');
    optsEl.querySelectorAll('.opt').forEach(function (li, j) { if (j === cur.a) li.classList.add('ok'); else if (j === i) li.classList.add('bad'); });
    var pace = secs <= D.exam.paceSeconds ? T({ en: 'within the 3:45 pace', pt: 'dentro do ritmo de 3:45' }) : T({ en: 'over the 3:45 pace', pt: 'acima do ritmo de 3:45' });
    after.innerHTML = '<div class="explain ' + (ok ? 'ok' : 'bad') + '"><div class="verdict">' + (ok ? '✓ ' + E(T({ en: 'Correct', pt: 'Certa' })) : '✕ ' + E(T({ en: 'Not this time. The answer is ', pt: 'Não foi dessa vez. A resposta é ' })) + LET[cur.a]) + '</div>' +
      '<p>' + E(cur.e) + '</p>' +
      (cur.url ? '<a class="ref" href="' + E(cur.url) + '" target="_blank" rel="noopener">' + E(cur.ref) + ' ↗</a>' : '<span class="ref">' + E(cur.ref) + '</span>') +
      '<p class="small muted" style="margin-top:10px">' + secs + ' s · ' + pace + ' · ' + E(T({ en: 'You: ', pt: 'Você: ' })) + tally.c + '/' + tally.n + '</p>' +
      '<div class="cta-row" style="margin-top:12px"><a class="btn btn-ink btn-sm" href="/exames-preparatorios/praticar/">' + E(T({ en: 'See my predicted score: 10-question diagnostic', pt: 'Ver minha nota prevista: diagnóstico de 10 questões' })) + ' →</a></div></div>';
  }
  optsEl.addEventListener('click', function (e) {
    var li = e.target.closest('.opt'); if (!li || answered) return;
    var i = +li.dataset.i;
    if (e.target.closest('.x')) { li.classList.toggle('cut'); return; }
    if (li.classList.contains('cut')) li.classList.remove('cut');
    answer(i);
  });
  document.getElementById('demo-next').addEventListener('click', show);
  show();

  /* ---- ruler example: same 55% hit rate, different amounts of evidence ---- */
  var rulerEl = document.getElementById('hero-ruler'), cap = document.getElementById('ex-cap');
  function ex(n) {
    var pred = RX.predict(n, n * 0.55);
    RX.ruler(rulerEl, pred);
    cap.textContent = T({ en: 'Example: 55% right. ', pt: 'Exemplo: 55% de acertos. ' }) + T({ en: 'Range ', pt: 'Faixa ' }) + Math.round(pred.low) + '–' + Math.round(pred.high) + ' · ' + T({ en: 'pass chance ', pt: 'chance de passar ' }) + Math.round(pred.chance * 100) + '%';
  }
  var exBtns = document.querySelectorAll('[data-ex]'), exCur = 10;
  exBtns.forEach(function (b) { b.addEventListener('click', function () { exCur = +b.dataset.ex; exBtns.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); ex(exCur); }); });
  ex(exCur);

  /* ---- upcoming exams ---- */
  function upcoming() {
    var el = document.getElementById('upcoming'); if (!el) return;
    var today = RX.today();
    var list = window.RX_EXAMS.list.filter(function (x) { return x.date && x.date >= today; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }).slice(0, 6);
    el.innerHTML = list.map(function (x) {
      var d = RX.daysTo(x.date);
      return '<a href="/exames-preparatorios/calendario/#' + x.id + '"><span class="d">' + E(RX.fmtDate(x.date, { year: undefined })) + '<small>' + E(x.date.slice(0, 4)) + '</small></span><span class="t"><b>' + E(x.n) + '</b><span>' + E(x.b !== '—' ? x.b + ' · ' : '') + E(T(x.st)) + '</span></span><span class="c">' + d + ' ' + E(T({ en: 'days', pt: 'dias' })) + '</span></a>';
    }).join('');
  }
  upcoming();

  /* ---- mini plans ---- */
  var mp = document.getElementById('mini-plans');
  function plans() { RX.renderPlans(mp, 'm', { compact: true }); }
  plans();
  mp.addEventListener('click', function (e) {
    var b = e.target.closest('[data-presale]'); if (!b) return;
    e.preventDefault(); location.href = '/exames-preparatorios/planos/?plano=' + b.dataset.presale;
  });

  document.addEventListener('rx:lang', function () {
    subjEl.textContent = subj[cur.s][RX.lang === 'pt' ? 'pt' : 'en'];
    ex(exCur); upcoming(); plans();
  });
})();

/* official past exams (links to the PDFs published by OAB/FGV) */
(function () {
  var RX = window.RX, T = RX.t, E = RX.esc, el = document.getElementById('past');
  if (!el || !window.RX_OAB.exam.past) return;
  function render() {
    el.innerHTML = window.RX_OAB.exam.past.map(function (x) {
      return '<a href="' + E(x.prova) + '" target="_blank" rel="noopener"><span class="d">' + x.n + 'º<small>' + E(RX.fmtDate(x.date, { day: undefined })) + '</small></span><span class="t"><b>' + E(T({ en: x.n + 'th Bar Exam · 1st phase (booklet type 1)', pt: x.n + 'º Exame de Ordem · 1ª fase (caderno tipo 1)' })) + '</b><span>' + E(T({ en: 'Official PDF · 80 questions · 5 hours', pt: 'PDF oficial · 80 questões · 5 horas' })) + '</span></span><span class="c" data-gab="' + E(x.gab) + '">' + E(T({ en: 'Answer key ↗', pt: 'Gabarito ↗' })) + '</span></a>';
    }).join('');
  }
  el.addEventListener('click', function (e) { var g = e.target.closest('[data-gab]'); if (g) { e.preventDefault(); window.open(g.dataset.gab, '_blank', 'noopener'); } });
  render(); document.addEventListener('rx:lang', render);
})();
