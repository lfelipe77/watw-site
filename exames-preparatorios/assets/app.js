/* Rumo Exames: practice app (diagnostic, daily plan, training, mini mock exam, error notebook).
   Everything runs in the browser; progress is kept in localStorage under rx.oab.v1. */
(function () {
  'use strict';
  var RX = window.RX, D = window.RX_OAB, T = RX.t, E = RX.esc;
  var LET = ['A', 'B', 'C', 'D'];
  var SUBJ = {}; D.subjects.forEach(function (s) { SUBJ[s.id] = s; });
  var QBY = {}; D.questions.forEach(function (q) { QBY[q.id] = q; });
  var PACE = D.exam.paceSeconds;
  var KEY = 'rx.oab.v1';
  var WHY = [
    { id: 'nao-sabia', en: 'Didn’t know it', pt: 'Não sabia' },
    { id: 'confundi', en: 'Mixed it up', pt: 'Confundi' },
    { id: 'atencao', en: 'Not paying attention', pt: 'Falta de atenção' },
    { id: 'tempo', en: 'Ran out of time', pt: 'Falta de tempo' },
    { id: 'chutei', en: 'Guessed', pt: 'Chutei' }
  ];
  var WHYBY = {}; WHY.forEach(function (w) { WHYBY[w.id] = w; });

  var S = RX.store.get(KEY, null);
  if (!S || S.v !== 1) S = { v: 1, edition: 'oab-49', hours: 2, days: 6, onboarded: false, diag: false, att: [], flags: {}, hist: [] };
  function save() { RX.store.set(KEY, S); }

  var $ = function (id) { return document.getElementById(id); };
  function sname(id) { return SUBJ[id] ? SUBJ[id][RX.lang === 'pt' ? 'pt' : 'en'] : T({ en: 'Review', pt: 'Revisão' }); }
  function fmtT(s) { s = Math.max(0, Math.round(s)); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pct(x) { return Math.round(x * 100) + '%'; }

  /* ---------------- statistics ---------------- */
  function pred(att) { att = att || S.att; return RX.predict(att.length, att.filter(function (a) { return a.ok; }).length); }
  function subjStats(att) {
    att = att || S.att;
    var p = pred(att).p, by = {};
    D.subjects.forEach(function (s) { by[s.id] = { id: s.id, w: s.w, n: 0, c: 0 }; });
    att.forEach(function (a) { if (by[a.s]) { by[a.s].n++; if (a.ok) by[a.s].c++; } });
    return D.subjects.map(function (s) {
      var x = by[s.id]; x.m = RX.mastery(x.n, x.c, p); x.gain = x.w * (1 - x.m); return x;
    });
  }
  function priorities() { return subjStats().slice().sort(function (a, b) { return b.gain - a.gain; }); }
  function edition() { return D.exam.editions.filter(function (e) { return e.id === S.edition; })[0] || D.exam.editions[1]; }
  function daysLeft() { return Math.max(0, RX.daysTo(edition().date)); }
  function phase(d) { return d > 60 ? 1 : d >= 15 ? 2 : 3; }
  var PHASES = {
    1: { en: 'Phase 1 of 3: foundation and volume', pt: 'Fase 1 de 3: base e volume' },
    2: { en: 'Phase 2 of 3: mock exams', pt: 'Fase 2 de 3: simulados' },
    3: { en: 'Phase 3 of 3: final review', pt: 'Fase 3 de 3: revisão final' }
  };
  function today() { return RX.today(); }
  function todayAtt() { var t = today(); return S.att.filter(function (a) { return a.d === t; }); }
  function streak() {
    var days = {}; S.att.forEach(function (a) { days[a.d] = 1; });
    var n = 0, d = new Date(today() + 'T12:00:00Z');
    if (!days[today()]) d.setUTCDate(d.getUTCDate() - 1);
    while (days[d.toISOString().slice(0, 10)]) { n++; d.setUTCDate(d.getUTCDate() - 1); }
    return n;
  }
  function lastBy() { var m = {}; S.att.forEach(function (a) { m[a.q] = a; }); return m; }
  function wrongIds() { var m = lastBy(); return Object.keys(m).filter(function (k) { return !m[k].ok && QBY[k]; }); }
  function flaggedIds() { return Object.keys(S.flags).filter(function (k) { return S.flags[k] && QBY[k]; }); }
  function plan() {
    var total = S.hours * 20, top = priorities().slice(0, 3), ta = todayAtt();
    var rows = top.map(function (s, i) {
      return { s: s.id, n: Math.round(total * [0.4, 0.3, 0.2][i]), done: ta.filter(function (a) { return a.s === s.id && a.m !== 'diag'; }).length, gain: s.gain };
    });
    rows.push({ s: 'rev', n: Math.round(total * 0.1), done: ta.filter(function (a) { return a.m === 'rev'; }).length });
    return { total: total, rows: rows };
  }
  function pushHist() {
    var p = pred(), t = today();
    S.hist = (S.hist || []).filter(function (h) { return h.d !== t; });
    S.hist.push({ d: t, m: Math.round(p.mean * 10) / 10 });
    if (S.hist.length > 120) S.hist = S.hist.slice(-120);
  }

  /* ---------------- question picking ---------------- */
  function pick(subject, count, exclude) {
    exclude = exclude || {};
    var last = lastBy();
    function rank(pool) {
      return shuffle(pool.slice()).map(function (q) {
        var l = last[q.id], tier = !l ? 0 : !l.ok ? 1 : 2;
        return { q: q, k: tier * 1e13 + (l ? l.ts : 0) };
      }).sort(function (a, b) { return a.k - b.k; }).map(function (x) { return x.q.id; });
    }
    var pool = D.questions.filter(function (q) { return (!subject || q.s === subject) && !exclude[q.id]; });
    var out = rank(pool).slice(0, count);
    if (out.length < count) {
      // the bank for this subject is exhausted: fill with the subjects where the most points are still available
      var used = {}; out.forEach(function (id) { used[id] = 1; }); Object.keys(exclude).forEach(function (k) { used[k] = 1; });
      var pr = priorities().map(function (s) { return s.id; });
      var rest = rank(D.questions.filter(function (q) { return !used[q.id]; })).sort(function (a, b) { return pr.indexOf(QBY[a].s) - pr.indexOf(QBY[b].s); });
      out = out.concat(rest.slice(0, count - out.length));
    }
    if (out.length < count) out = out.concat(rank(D.questions).slice(0, count - out.length)); // whole bank seen: repeat oldest
    return out;
  }
  function diagSet() {
    var order = ['etica', 'etica', 'const', 'civil', 'pcivil', 'penal', 'ppenal', 'trab', 'adm', 'trib'], used = {};
    return order.map(function (s) {
      var c = shuffle(D.questions.filter(function (q) { return q.s === s && !used[q.id]; }))[0];
      used[c.id] = 1; return c.id;
    });
  }

  /* ---------------- views ---------------- */
  var current = 'home';
  function show(v) {
    current = v;
    ['onboard', 'quiz', 'result', 'home', 'errors'].forEach(function (x) { $('v-' + x).classList.toggle('on', x === v); });
    if (v !== 'quiz') stopClock();
    window.scrollTo(0, 0);
  }
  function rerender() {
    if (current === 'onboard') renderOnboard(); else if (current === 'quiz') renderQ(); else if (current === 'result') renderResult(); else if (current === 'errors') renderErrors(); else renderHome();
  }
  document.addEventListener('rx:lang', rerender);

  /* ---------------- onboarding ---------------- */
  var ob = null;
  function renderOnboard() {
    if (!ob) ob = { edition: S.edition, hours: S.hours, days: S.days };
    var t = today();
    var eds = D.exam.editions.filter(function (e) { return e.date >= t; });
    if (!eds.some(function (e) { return e.id === ob.edition; }) && eds.length) ob.edition = eds[0].id;
    var exams = [
      { n: 'OAB 1ª fase', d: { en: '80 questions · FGV', pt: '80 questões · FGV' }, on: true },
      { n: 'ENAM', d: { en: 'Judiciary · soon', pt: 'Magistratura · em breve' } },
      { n: 'EEAR / ESA', d: { en: 'Military · soon', pt: 'Militares · em breve' } },
      { n: L('Courts', 'Tribunais'), d: { en: 'Public service · soon', pt: 'Concursos · em breve' } },
      { n: 'CNU', d: { en: 'Federal · soon', pt: 'Federal · em breve' } },
      { n: 'ENEM', d: { en: 'University · soon', pt: 'Vestibular · em breve' } }
    ];
    function L(en, pt) { return T({ en: en, pt: pt }); }
    var editing = S.onboarded;
    $('v-onboard').innerHTML = '<div class="ob">' +
      '<div><span class="kicker">' + E(editing ? L('Settings', 'Ajustes') : L('Step 1 of 2 · 30 seconds', 'Passo 1 de 2 · 30 segundos')) + '</span><h1 style="margin-top:12px">' + E(editing ? L('Your exam and your hours', 'Sua prova e suas horas') : L('Let’s set up your plan.', 'Vamos montar seu plano.')) + '</h1><p class="lede" style="margin-top:10px">' + E(L('We use your exam date and the time you have to decide what to practise each day.', 'Usamos a data da prova e o tempo que você tem para decidir o que treinar a cada dia.')) + '</p></div>' +
      '<div class="q"><b>' + E(L('Which exam?', 'Qual prova?')) + '</b><div class="examgrid">' + exams.map(function (x) {
        return '<button type="button" class="examcard" ' + (x.on ? 'aria-pressed="true"' : 'disabled aria-disabled="true"') + '><b>' + E(x.n) + '</b><span>' + E(T(x.d)) + '</span></button>';
      }).join('') + '</div><p class="small muted">' + E(L('Other exams are on the way. ', 'As outras provas estão a caminho. ')) + '<a href="/exames-preparatorios/calendario/">' + E(L('Follow one in the calendar', 'Siga uma no calendário')) + '</a>.</p></div>' +
      '<div class="q"><b>' + E(L('Which edition?', 'Qual edição?')) + '</b><div class="chips" data-k="edition">' + eds.map(function (e) {
        return '<button type="button" class="chip" data-v="' + e.id + '" aria-pressed="' + (e.id === ob.edition) + '">' + E(e.label) + ' · ' + E(RX.fmtDate(e.date)) + '<small>' + RX.daysTo(e.date) + ' ' + E(L('days left', 'dias')) + (e.note ? ' · ' + E(T(e.note)) : '') + '</small></button>';
      }).join('') + '</div></div>' +
      '<div class="q"><b>' + E(L('How many hours a day can you study?', 'Quantas horas por dia você pode estudar?')) + '</b><div class="chips" data-k="hours">' + [1, 2, 3, 4].map(function (h) {
        return '<button type="button" class="chip" data-v="' + h + '" aria-pressed="' + (h === ob.hours) + '">' + h + 'h<small>' + h * 20 + ' ' + E(L('questions', 'questões')) + '</small></button>';
      }).join('') + '</div></div>' +
      '<div class="q"><b>' + E(L('How many days a week?', 'Quantos dias por semana?')) + '</b><div class="chips" data-k="days">' + [4, 5, 6, 7].map(function (d) {
        return '<button type="button" class="chip" data-v="' + d + '" aria-pressed="' + (d === ob.days) + '">' + d + ' ' + E(L('days', 'dias')) + '</button>';
      }).join('') + '</div><p class="small muted" id="ob-sum"></p></div>' +
      '<div class="cta-row" style="margin-top:0">' +
      (editing ? '<button class="btn btn-ink" type="button" id="ob-save">' + E(L('Save', 'Salvar')) + '</button><button class="btn btn-ghost" type="button" id="ob-cancel">' + E(L('Cancel', 'Cancelar')) + '</button>'
        : '<button class="btn btn-ink" type="button" id="ob-go">' + E(L('Start the 10-question diagnostic', 'Começar o diagnóstico de 10 questões')) + ' <span aria-hidden="true">→</span></button><button class="btn btn-ghost" type="button" id="ob-skip">' + E(L('Skip and practise freely', 'Pular e treinar livre')) + '</button>') +
      '</div>' +
      (editing ? '<div class="notice">' + E(L('Want to start over? ', 'Quer recomeçar do zero? ')) + '<button class="backlink" type="button" id="ob-reset" style="color:var(--red)">' + E(L('Erase my progress on this device', 'Apagar meu progresso neste aparelho')) + '</button></div>' : '') +
      '</div>';
    function sum() {
      var e = D.exam.editions.filter(function (x) { return x.id === ob.edition; })[0];
      var weeks = Math.max(0, RX.daysTo(e.date)) / 7;
      $('ob-sum').textContent = T({ en: 'That is ', pt: 'São ' }) + (ob.hours * 20 * ob.days) + T({ en: ' questions a week, about ', pt: ' questões por semana, cerca de ' }) + Math.round(ob.hours * 20 * ob.days * weeks).toLocaleString(RX.lang === 'pt' ? 'pt-BR' : 'en') + T({ en: ' until the exam.', pt: ' até a prova.' });
    }
    $('v-onboard').querySelectorAll('.chips').forEach(function (g) {
      g.addEventListener('click', function (e) {
        var b = e.target.closest('.chip'); if (!b) return;
        var k = g.dataset.k; ob[k] = k === 'edition' ? b.dataset.v : +b.dataset.v;
        g.querySelectorAll('.chip').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        sum();
      });
    });
    sum();
    function commit() { S.edition = ob.edition; S.hours = ob.hours; S.days = ob.days; S.onboarded = true; save(); ob = null; }
    if (editing) {
      $('ob-save').onclick = function () { commit(); RX.toast(T({ en: 'Plan updated', pt: 'Plano atualizado' })); go('home'); };
      $('ob-cancel').onclick = function () { ob = null; go('home'); };
      var armed = false;
      $('ob-reset').onclick = function () {
        if (!armed) { armed = true; this.textContent = T({ en: 'Click again to erase everything', pt: 'Clique de novo para apagar tudo' }); return; }
        S = { v: 1, edition: 'oab-49', hours: 2, days: 6, onboarded: false, diag: false, att: [], flags: {}, hist: [] }; save(); ob = null; go('onboard');
      };
    } else {
      $('ob-go').onclick = function () { commit(); startSession('diag'); };
      $('ob-skip').onclick = function () { commit(); go('home'); };
    }
  }

  /* ---------------- quiz session ---------------- */
  var Q = null, clock = null;
  function startSession(mode, opts) {
    opts = opts || {};
    var ids;
    if (mode === 'diag') ids = diagSet();
    else if (mode === 'sim') ids = pick(null, opts.n || 20);
    else if (mode === 'rev') ids = shuffle(opts.ids || wrongIds()).slice(0, opts.n || 20);
    else ids = pick(opts.subject || null, opts.n || 10);
    if (!ids.length) { RX.toast(T({ en: 'Nothing to review yet. Nice.', pt: 'Nada para revisar ainda. Boa.' })); return; }
    Q = { mode: mode, ids: ids, i: 0, sel: {}, cut: {}, spent: {}, done: {}, why: {}, subject: opts.subject || null, title: opts.title || null,
          start: Date.now(), qStart: Date.now(), limit: mode === 'sim' ? ids.length * PACE : 0, flagsAtStart: {} };
    show('quiz'); renderQ(); startClock();
  }
  function startClock() {
    stopClock();
    clock = setInterval(function () {
      if (!Q) return;
      var el = $('q-clock'); if (!el) return;
      var el2 = (Date.now() - Q.start) / 1000;
      if (Q.mode === 'sim') {
        var left = Q.limit - el2;
        el.textContent = fmtT(left);
        el.className = 'clock mono' + (left < 300 ? ' over' : left < Q.limit * 0.25 ? ' warn' : '');
        if (left <= 0) { finishSim(true); }
      } else {
        var q = (Date.now() - Q.qStart) / 1000;
        el.textContent = fmtT(Q.mode === 'diag' ? el2 : q);
        el.className = 'clock mono' + (Q.mode !== 'diag' && !Q.done[Q.i] && q > PACE ? ' over' : Q.mode !== 'diag' && !Q.done[Q.i] && q > PACE * 0.8 ? ' warn' : '');
      }
    }, 500);
  }
  function stopClock() { if (clock) clearInterval(clock); clock = null; }
  function addSpent() { if (!Q) return; Q.spent[Q.i] = (Q.spent[Q.i] || 0) + (Date.now() - Q.qStart) / 1000; Q.qStart = Date.now(); }

  var MODE = {
    diag: { en: 'Diagnostic', pt: 'Diagnóstico' }, train: { en: 'Practice', pt: 'Treino' },
    sim: { en: 'Mini mock exam', pt: 'Minissimulado' }, rev: { en: 'Error review', pt: 'Revisão de erros' }
  };
  function renderQ() {
    if (!Q) return go('home');
    var q = QBY[Q.ids[Q.i]], n = Q.ids.length, sel = Q.sel[Q.i], done = Q.done[Q.i], cut = Q.cut[Q.i] || {};
    var feedback = Q.mode === 'train' || Q.mode === 'rev';
    var answeredCount = Object.keys(Q.sel).length;
    var progress = Q.mode === 'sim' ? answeredCount / n : (Q.i + (done || (Q.mode === 'diag' && sel != null) ? 1 : 0)) / n;
    var title = Q.title || T(MODE[Q.mode]);
    var primary;
    if (Q.mode === 'diag') primary = Q.i < n - 1 ? T({ en: 'Next', pt: 'Próxima' }) : T({ en: 'See my score', pt: 'Ver minha nota' });
    else if (Q.mode === 'sim') primary = Q.i < n - 1 ? T({ en: 'Next', pt: 'Próxima' }) : T({ en: 'Review and submit', pt: 'Revisar e entregar' });
    else primary = done ? (Q.i < n - 1 ? T({ en: 'Next question', pt: 'Próxima questão' }) : T({ en: 'Finish', pt: 'Concluir' })) : T({ en: 'Check answer', pt: 'Conferir' });
    var primaryDisabled = !done && sel == null && Q.mode !== 'sim';
    var locked = feedback && done;

    $('v-quiz').innerHTML = '<div class="quiz">' +
      '<div class="qbar"><div class="top"><button class="backlink" type="button" id="q-exit">✕ <span>' + E(T({ en: 'Exit', pt: 'Sair' })) + '</span></button><span class="mode">' + E(title) + '</span><span class="clock mono" id="q-clock">' + (Q.mode === 'sim' ? fmtT(Q.limit - (Date.now() - Q.start) / 1000) : '0:00') + '</span></div>' +
      '<div class="prog" role="progressbar" aria-valuemin="0" aria-valuemax="' + n + '" aria-valuenow="' + Math.round(progress * n) + '"><i style="width:' + (progress * 100).toFixed(1) + '%"></i></div></div>' +
      '<div class="card qcard"><div class="qmeta"><span class="qnum">' + E(T({ en: 'Question ', pt: 'Questão ' })) + (Q.i + 1) + '/' + n + '</span><span style="display:flex;gap:8px;align-items:center"><span class="pill">' + E(sname(q.s)) + '</span>' +
      '<button class="flag" type="button" id="q-flag" aria-pressed="' + (!!S.flags[q.id]) + '" title="F">⚑ ' + E(T({ en: 'Flag', pt: 'Marcar' })) + '</button></span></div>' +
      '<p class="qstem" lang="pt-BR">' + E(q.q) + '</p>' +
      '<ul class="opts' + (locked ? ' locked' : '') + '" id="q-opts" lang="pt-BR">' + q.o.map(function (o, i) {
        var cls = 'opt';
        if (locked) { if (i === q.a) cls += ' ok'; else if (i === sel) cls += ' bad'; }
        else if (i === sel) cls += ' sel';
        if (cut[i] && !locked) cls += ' cut';
        return '<li class="' + cls + '" data-i="' + i + '"><button class="pick" type="button" aria-pressed="' + (i === sel) + '"><span class="L">' + LET[i] + '</span><span class="t">' + E(o) + '</span></button>' +
          '<button class="x" type="button" title="' + E(T({ en: 'Cross out', pt: 'Riscar' })) + '" aria-label="' + E(T({ en: 'Cross out option ', pt: 'Riscar alternativa ' })) + LET[i] + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></li>';
      }).join('') + '</ul>' +
      '<div id="q-fb">' + (locked ? feedbackHtml(q) : '') + '</div>' +
      '<div class="qactions"><span class="hint"><kbd>1</kbd>–<kbd>4</kbd> ' + E(T({ en: 'choose', pt: 'escolher' })) + ' · <kbd>X</kbd> ' + E(T({ en: 'cross out', pt: 'riscar' })) + ' · <kbd>Enter</kbd> ' + E(T({ en: 'confirm', pt: 'confirmar' })) + '</span>' +
      '<span style="display:flex;gap:8px">' + (Q.mode === 'sim' && Q.i > 0 ? '<button class="btn btn-ghost" type="button" id="q-prev">←</button>' : '') +
      '<button class="btn btn-ink" type="button" id="q-go"' + (primaryDisabled ? ' disabled' : '') + '>' + E(primary) + ' <span class="k">↵</span></button></span></div>' +
      (Q.mode === 'sim' ? '<div class="palette" aria-label="' + E(T({ en: 'Questions', pt: 'Questões' })) + '">' + Q.ids.map(function (id, i) {
        return '<button type="button" data-j="' + i + '" class="' + (Q.sel[i] != null ? 'done' : '') + (S.flags[id] ? ' fl' : '') + (i === Q.i ? ' cur' : '') + '">' + (i + 1) + '</button>';
      }).join('') + '</div><p class="small muted" style="margin-top:10px">' + answeredCount + '/' + n + ' ' + E(T({ en: 'answered · no corrections until you submit, like the real exam', pt: 'respondidas · correção só na entrega, como na prova' })) + '</p>' : '') +
      (Q.mode === 'diag' ? '<p class="small muted" style="margin-top:14px">' + E(T({ en: 'No corrections until the end, like the real exam. Not sure? Pick your best guess: it still tells us something.', pt: 'Correção só no fim, como na prova. Na dúvida, escolha seu melhor palpite: isso também nos diz algo.' })) + '</p>' : '') +
      '</div></div>';
    bindQ();
  }
  function feedbackHtml(q) {
    var a = Q.done[Q.i], ok = a.ok, t = a.t;
    var w = Math.min(t / (PACE * 2), 1) * 100;
    var b = a.before, af = a.after, d = Math.round(af.mean) - Math.round(b.mean);
    var html = '<div class="explain ' + (ok ? 'ok' : 'bad') + '"><div class="verdict">' + (ok ? '✓ ' + E(T({ en: 'Correct', pt: 'Certa' })) : '✕ ' + E(T({ en: 'The answer is ', pt: 'A resposta é ' })) + LET[q.a]) + '</div>' +
      '<p lang="pt-BR">' + E(q.e) + '</p>' +
      (q.url ? '<a class="ref" href="' + E(q.url) + '" target="_blank" rel="noopener">' + E(q.ref) + ' ↗</a>' : '<span class="ref">' + E(q.ref) + '</span>') +
      '<div class="pace"><span class="mono">' + fmtT(t) + '</span><span class="bar"><i class="' + (t > PACE ? 'slow' : '') + '" style="width:' + w.toFixed(0) + '%"></i><b title="3:45"></b></span><span>' + E(t > PACE ? T({ en: 'over the 3:45 pace', pt: 'acima do ritmo de 3:45' }) : T({ en: 'within the 3:45 pace', pt: 'dentro do ritmo de 3:45' })) + '</span></div>' +
      '<div class="delta"><span>' + E(T({ en: 'Predicted score', pt: 'Nota prevista' })) + '</span> <b>' + Math.round(b.mean) + '</b> → <b class="' + (d > 0 ? 'up' : d < 0 ? 'down' : '') + '">' + Math.round(af.mean) + '</b><span class="muted">· ' + E(T({ en: 'pass chance ', pt: 'chance ' })) + pct(af.chance) + '</span></div>';
    if (!ok) {
      html += '<div class="why"><p>' + E(T({ en: 'Why did you miss it? It shapes your review.', pt: 'Por que errou? Isso orienta sua revisão.' })) + '</p><div class="chips" id="q-why">' + WHY.map(function (w) {
        return '<button type="button" class="chip sm" data-w="' + w.id + '" aria-pressed="' + (a.why === w.id) + '">' + E(T(w)) + '</button>';
      }).join('') + '</div></div>';
    }
    return html + '</div>';
  }
  function bindQ() {
    var q = QBY[Q.ids[Q.i]];
    $('q-opts').addEventListener('click', function (e) {
      var li = e.target.closest('.opt'); if (!li) return;
      var i = +li.dataset.i;
      if ($('q-opts').classList.contains('locked')) return;
      if (e.target.closest('.x')) { toggleCut(i); return; }
      choose(i);
    });
    $('q-go').onclick = primary;
    var pv = $('q-prev'); if (pv) pv.onclick = function () { addSpent(); Q.i--; renderQ(); };
    $('q-flag').onclick = function () { S.flags[q.id] = !S.flags[q.id]; if (!S.flags[q.id]) delete S.flags[q.id]; save(); this.setAttribute('aria-pressed', String(!!S.flags[q.id])); var pb = document.querySelector('.palette .cur'); if (pb) pb.classList.toggle('fl', !!S.flags[q.id]); };
    var wy = $('q-why'); if (wy) wy.addEventListener('click', setWhy);
    document.querySelectorAll('.palette button').forEach(function (b) { b.onclick = function () { addSpent(); Q.i = +b.dataset.j; renderQ(); }; });
    var armed = false;
    $('q-exit').onclick = function () {
      var unsaved = (Q.mode === 'diag' || Q.mode === 'sim') && Object.keys(Q.sel).length;
      if (unsaved && !armed) { armed = true; this.querySelector('span').textContent = T({ en: 'Exit without saving?', pt: 'Sair sem salvar?' }); return; }
      Q = null; go(S.onboarded ? 'home' : 'onboard');
    };
  }
  function setWhy(e) {
    var b = e.target.closest('[data-w]'); if (!b) return;
    var a = Q.done[Q.i]; a.why = b.dataset.w; a.rec.why = a.why; save();
    $('q-why').querySelectorAll('.chip').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
  }
  function toggleCut(i) {
    var c = Q.cut[Q.i] = Q.cut[Q.i] || {};
    c[i] = !c[i];
    if (c[i] && Q.sel[Q.i] === i) delete Q.sel[Q.i];
    renderQ();
  }
  function choose(i) {
    if (Q.done[Q.i]) return;
    if (Q.cut[Q.i]) Q.cut[Q.i][i] = false;
    Q.sel[Q.i] = i;
    if (Q.mode === 'sim') { renderQ(); return; }
    renderQ();
  }
  function record(idx, mode) {
    var id = Q.ids[idx], q = QBY[id], ch = Q.sel[idx];
    var rec = { q: id, s: q.s, ch: ch == null ? -1 : ch, ok: ch === q.a, t: Math.round(Q.spent[idx] || 0), m: mode, d: today(), ts: Date.now() };
    S.att.push(rec); return rec;
  }
  function primary() {
    var n = Q.ids.length;
    if (Q.mode === 'diag') {
      if (Q.sel[Q.i] == null) return;
      addSpent();
      if (Q.i < n - 1) { Q.i++; renderQ(); return; }
      var before = pred();
      for (var k = 0; k < n; k++) record(k, 'diag');
      S.diag = true; pushHist(); save();
      lastResult = { mode: 'diag', ids: Q.ids.slice(), sel: Object.assign({}, Q.sel), spent: Object.assign({}, Q.spent), before: before };
      Q = null; go('result'); return;
    }
    if (Q.mode === 'sim') {
      addSpent();
      if (Q.i < n - 1) { Q.i++; renderQ(); return; }
      finishSim(false); return;
    }
    // practice / review: check, then next
    if (!Q.done[Q.i]) {
      if (Q.sel[Q.i] == null) return;
      addSpent();
      var b = pred(), rec = record(Q.i, Q.mode);
      if (rec.ok && Q.mode === 'rev') { /* fixed */ }
      Q.done[Q.i] = { ok: rec.ok, t: rec.t, before: b, after: pred(), rec: rec, why: null };
      save(); renderQ();
      var fb = $('q-fb'); if (fb && fb.scrollIntoView) fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return;
    }
    if (Q.i < n - 1) { Q.i++; Q.qStart = Date.now(); renderQ(); return; }
    var got = Object.keys(Q.done).filter(function (k) { return Q.done[k].ok; }).length;
    pushHist(); save();
    RX.toast(T({ en: 'Done: ', pt: 'Feito: ' }) + got + '/' + n + T({ en: ' right', pt: ' certas' }));
    Q = null; go('home');
  }
  var simArmed = false;
  function finishSim(timeUp) {
    var n = Q.ids.length, answered = Object.keys(Q.sel).length;
    if (!timeUp && answered < n && !simArmed) {
      simArmed = true;
      var b = $('q-go'); b.innerHTML = E(T({ en: 'Submit with ', pt: 'Entregar com ' }) + (n - answered) + T({ en: ' blank', pt: ' em branco' }));
      return;
    }
    simArmed = false;
    stopClock();
    var before = pred();
    for (var k = 0; k < n; k++) record(k, 'sim');
    pushHist(); save();
    lastResult = { mode: 'sim', ids: Q.ids.slice(), sel: Object.assign({}, Q.sel), spent: Object.assign({}, Q.spent), before: before, timeUp: timeUp, elapsed: (Date.now() - Q.start) / 1000 };
    Q = null; go('result');
    if (timeUp) RX.toast(T({ en: 'Time is up. Submitted.', pt: 'Tempo esgotado. Prova entregue.' }));
  }
  document.addEventListener('keydown', function (e) {
    if (current !== 'quiz' || !Q) return;
    if (e.target.matches('input,textarea,select') || e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key.toLowerCase(), map = { '1': 0, '2': 1, '3': 2, '4': 3, a: 0, b: 1, c: 2, d: 3 };
    if (map[k] != null && !(Q.done[Q.i])) { if (lastX) { toggleCut(map[k]); lastX = false; } else choose(map[k]); e.preventDefault(); }
    else if (k === 'x') { lastX = true; setTimeout(function () { lastX = false; }, 1500); }
    else if (k === 'enter') { var b = $('q-go'); if (b && !b.disabled) { e.preventDefault(); b.click(); } }
    else if (k === 'f') { var f = $('q-flag'); if (f) f.click(); }
    else if (Q.mode === 'sim' && k === 'arrowleft' && Q.i > 0) { addSpent(); Q.i--; renderQ(); }
    else if (Q.mode === 'sim' && k === 'arrowright' && Q.i < Q.ids.length - 1) { addSpent(); Q.i++; renderQ(); }
  });
  var lastX = false;

  /* ---------------- result ---------------- */
  var lastResult = null;
  function renderResult() {
    var R = lastResult; if (!R) return go('home');
    var p = pred(), n = R.ids.length;
    var got = R.ids.filter(function (id, i) { return R.sel[i] === QBY[id].a; }).length;
    var times = R.ids.map(function (_, i) { return R.spent[i] || 0; });
    var avg = times.reduce(function (a, b) { return a + b; }, 0) / n;
    var top = priorities().slice(0, 3);
    var isSim = R.mode === 'sim';
    var bySub = {};
    R.ids.forEach(function (id, i) { var s = QBY[id].s; bySub[s] = bySub[s] || { n: 0, c: 0 }; bySub[s].n++; if (R.sel[i] === QBY[id].a) bySub[s].c++; });
    var head = isSim ? T({ en: 'Mini mock exam: result', pt: 'Minissimulado: resultado' }) : T({ en: 'Your predicted score today', pt: 'Sua nota prevista hoje' });
    $('v-result').innerHTML = '<div class="res">' +
      '<div><span class="kicker">' + E(isSim ? T({ en: 'Mock exam', pt: 'Simulado' }) : T({ en: 'Diagnostic complete', pt: 'Diagnóstico concluído' })) + '</span><h1 style="margin-top:10px">' + E(head) + '</h1></div>' +
      '<div class="card panel"><div class="bigscore"><b class="num">' + Math.round(p.mean) + '</b><span>' + E(T({ en: 'of 80 · you need 40', pt: 'de 80 · precisa de 40' })) + '</span></div>' +
      '<div class="ruler" id="r-ruler"></div>' +
      '<p class="small muted">' + E(T({ en: 'Range ', pt: 'Faixa ' })) + Math.round(p.low) + '–' + Math.round(p.high) + E(T({ en: ' (80% confidence). With ', pt: ' (80% de confiança). Com ' })) + S.att.length + E(T({ en: ' answers the range is still wide; every question narrows it.', pt: ' respostas a faixa ainda é larga; cada questão a estreita.' })) + '</p></div>' +
      '<div class="stats">' +
      stat(T({ en: 'This session', pt: 'Nesta sessão' }), got + '/' + n, pct(got / n) + T({ en: ' right', pt: ' de acerto' })) +
      stat(T({ en: 'Pass chance', pt: 'Chance de passar' }), pct(p.chance), T({ en: 'score ≥ 40 if the exam were today', pt: 'nota ≥ 40 se a prova fosse hoje' })) +
      stat(T({ en: 'Average time', pt: 'Tempo médio' }), fmtT(avg), avg > PACE ? T({ en: 'over the 3:45 pace', pt: 'acima do ritmo de 3:45' }) : T({ en: 'within the 3:45 pace', pt: 'dentro do ritmo de 3:45' })) +
      stat(T({ en: 'Days to the exam', pt: 'Dias para a prova' }), String(daysLeft()), edition().label + ' · ' + RX.fmtDate(edition().date)) +
      '</div>' +
      '<div class="card panel"><h3>' + E(T({ en: 'Where your next points are', pt: 'Onde estão seus próximos pontos' })) + '</h3><p class="small muted" style="margin-top:6px">' + E(T({ en: 'Points you could still gain in each subject: its weight on the exam times what you are still missing.', pt: 'Pontos que você ainda pode ganhar em cada matéria: o peso dela na prova vezes o quanto você ainda erra.' })) + '</p>' +
      '<div class="gain" style="margin-top:12px">' + top.map(function (s, i) {
        return '<div class="g card"><span class="i">0' + (i + 1) + '</span><span><b>' + E(sname(s.id)) + '</b><br><span class="small muted">' + s.w + E(T({ en: ' questions on the exam', pt: ' questões na prova' })) + '</span></span><span class="pts">+' + s.gain.toFixed(1) + '</span><button class="btn btn-ghost btn-sm" type="button" data-train="' + s.id + '">' + E(T({ en: 'Practise', pt: 'Treinar' })) + '</button></div>';
      }).join('') + '</div></div>' +
      (isSim ? '<div class="card panel"><h3>' + E(T({ en: 'By subject', pt: 'Por matéria' })) + '</h3><div class="smap">' + Object.keys(bySub).map(function (s) {
        var x = bySub[s], r = x.c / x.n;
        return '<div class="srow"><span>' + E(sname(s)) + '</span><span class="w">' + x.c + '/' + x.n + '</span><span class="m"><i style="width:' + (r * 100) + '%;background:' + color(r) + '"></i></span><span class="pc">' + pct(r) + '</span><span></span></div>';
      }).join('') + '</div></div>' : '') +
      '<div class="card panel"><h3>' + E(T({ en: 'Answers', pt: 'Gabarito' })) + '</h3><div class="smap">' + R.ids.map(function (id, i) {
        var q = QBY[id], ch = R.sel[i], ok = ch === q.a;
        return '<details class="srow" style="display:block;padding:10px 4px"><summary style="cursor:pointer;display:flex;gap:10px;align-items:center"><b class="mono" style="color:' + (ok ? 'var(--green)' : 'var(--red)') + '">' + (ok ? '✓' : '✕') + '</b><span class="mono small">' + (i + 1) + '</span><span>' + E(sname(q.s)) + '</span><span class="small muted" style="margin-left:auto">' + (ch == null ? E(T({ en: 'blank', pt: 'em branco' })) : LET[ch]) + ' · ' + E(T({ en: 'answer ', pt: 'gabarito ' })) + LET[q.a] + '</span></summary>' +
          '<div style="padding:10px 0 4px"><p lang="pt-BR" style="font-weight:500">' + E(q.q) + '</p><p lang="pt-BR" class="small" style="margin-top:6px"><b>' + LET[q.a] + ')</b> ' + E(q.o[q.a]) + '</p><p lang="pt-BR" class="small muted" style="margin-top:6px">' + E(q.e) + '</p>' + (q.url ? '<a class="ref small" style="color:var(--green)" href="' + E(q.url) + '" target="_blank" rel="noopener">' + E(q.ref) + ' ↗</a>' : '<span class="small mono">' + E(q.ref) + '</span>') + '</div></details>';
      }).join('') + '</div></div>' +
      '<div class="cta-row" style="margin-top:4px"><button class="btn btn-ink" type="button" id="r-home">' + E(T({ en: 'Go to my daily plan', pt: 'Ir para meu plano do dia' })) + ' →</button><button class="btn btn-ghost" type="button" id="r-save">' + E(T({ en: 'Email me this plan', pt: 'Receber o plano por e-mail' })) + '</button><button class="btn btn-ghost" type="button" id="r-share">' + E(T({ en: 'Share my score', pt: 'Compartilhar minha nota' })) + '</button></div>' +
      '</div>';
    RX.ruler($('r-ruler'), p);
    $('r-home').onclick = function () { go('home'); };
    $('r-save').onclick = openSave;
    $('r-share').onclick = share;
    $('v-result').querySelectorAll('[data-train]').forEach(function (b) { b.onclick = function () { startSession('train', { subject: b.dataset.train, n: 10, title: T({ en: 'Practice · ', pt: 'Treino · ' }) + sname(b.dataset.train) }); }; });
  }
  function stat(a, b, c) { return '<div class="card stat"><small>' + E(a) + '</small><b class="num">' + E(b) + '</b><em>' + E(c) + '</em></div>'; }
  function color(r) { return r >= 0.7 ? 'var(--green)' : r >= 0.5 ? 'var(--amber)' : 'var(--red)'; }

  function share() {
    var p = pred();
    var txt = T({ en: 'My predicted OAB 1st phase score today: ' + Math.round(p.mean) + '/80 (pass mark 40). Find out yours in 10 minutes:', pt: 'Minha nota prevista hoje na OAB 1ª fase: ' + Math.round(p.mean) + '/80 (corte 40). Descubra a sua em 10 minutos:' });
    var url = location.origin + '/exames-preparatorios/?utm_source=share&utm_medium=app' + (RX.lang === 'pt' ? '&lang=pt' : '');
    if (navigator.share) navigator.share({ text: txt, url: url }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(txt + ' ' + url).then(function () { RX.toast(T({ en: 'Copied. Paste it anywhere.', pt: 'Copiado. Cole onde quiser.' })); });
  }
  function openSave() {
    RX.openModal('m-save', function (m) {
      var f = m.querySelector('form'); if (!f) return;
      var p = pred(), top = priorities().slice(0, 3).map(function (s) { return SUBJ[s.id].pt; }).join(', ');
      f.dataset.extra = JSON.stringify({ exame: 'OAB 1ª fase · ' + edition().label, obs: 'Nota prevista ' + Math.round(p.mean) + '/80 (faixa ' + Math.round(p.low) + '-' + Math.round(p.high) + ', chance ' + pct(p.chance) + ') · ' + S.att.length + ' respostas · ' + S.hours + 'h/dia, ' + S.days + ' dias/sem · focar: ' + top + ' · idioma ' + RX.lang });
    });
  }

  /* ---------------- dashboard ---------------- */
  function ringSvg(done, n) {
    var r = 15, c = 2 * Math.PI * r, f = n ? Math.min(done / n, 1) : 0;
    return '<svg class="ring" viewBox="0 0 38 38" aria-hidden="true"><circle cx="19" cy="19" r="' + r + '" fill="none" stroke="var(--line)" stroke-width="4"/><circle cx="19" cy="19" r="' + r + '" fill="none" stroke="' + (f >= 1 ? 'var(--green)' : 'var(--ink)') + '" stroke-width="4" stroke-linecap="round" stroke-dasharray="' + (c * f).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 19 19)"/></svg>';
  }
  function spark() {
    var h = (S.hist || []).slice(-30);
    if (h.length < 2) return '<p class="small muted" style="margin-top:10px">' + E(T({ en: 'Your score line appears after your second day of practice.', pt: 'A linha da sua nota aparece a partir do segundo dia de treino.' })) + '</p>';
    var W = 300, H = 70, xs = function (i) { return (i / (h.length - 1)) * W; }, ys = function (v) { return H - (v / 80) * H; };
    var pts = h.map(function (x, i) { return xs(i).toFixed(1) + ',' + ys(x.m).toFixed(1); }).join(' ');
    return '<svg class="spark" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="' + E(T({ en: 'Predicted score over time', pt: 'Nota prevista ao longo do tempo' })) + '"><polygon class="ar" points="0,' + H + ' ' + pts + ' ' + W + ',' + H + '"/><line class="cut" x1="0" x2="' + W + '" y1="' + ys(40) + '" y2="' + ys(40) + '"/><polyline class="ln" points="' + pts + '"/></svg>';
  }
  function renderHome() {
    if (!S.onboarded) return go('onboard');
    var p = pred(), d = daysLeft(), ph = phase(d), pl = plan(), ta = todayAtt(), st = streak();
    var stats = subjStats(), wr = wrongIds().length, fl = flaggedIds().length;
    var left = pl.rows.reduce(function (a, r) { return a + Math.max(0, r.n - r.done); }, 0);
    $('v-home').innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;margin-bottom:20px"><div><span class="kicker">OAB 1ª fase · ' + E(edition().label) + ' · ' + E(RX.fmtDate(edition().date)) + '</span><h1 style="margin-top:10px">' + E(T({ en: 'Your plan for today', pt: 'Seu plano de hoje' })) + '</h1></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-ghost btn-sm" type="button" id="h-set">' + E(T({ en: 'Exam and hours', pt: 'Prova e horas' })) + '</button><button class="btn btn-ghost btn-sm" type="button" id="h-save">' + E(T({ en: 'Email me my plan', pt: 'Receber por e-mail' })) + '</button></div></div>' +
      (!S.diag ? '<div class="card panel" style="margin-bottom:16px;display:flex;gap:14px;align-items:center;justify-content:space-between;flex-wrap:wrap"><span><b>' + E(T({ en: 'Take the 10-question diagnostic', pt: 'Faça o diagnóstico de 10 questões' })) + '</b><br><span class="small muted">' + E(T({ en: 'It sets your starting score and the plan below.', pt: 'Ele define sua nota de partida e o plano abaixo.' })) + '</span></span><button class="btn btn-ink btn-sm" type="button" id="h-diag">' + E(T({ en: 'Start the diagnostic', pt: 'Começar diagnóstico' })) + ' →</button></div>' : '') +
      '<div class="dash"><div style="display:flex;flex-direction:column;gap:16px">' +
      // score
      '<div class="card panel"><h3><span>' + E(T({ en: 'Predicted score', pt: 'Nota prevista' })) + '</span><span class="pill">' + E(T({ en: 'pass chance ', pt: 'chance de passar ' })) + '<b>' + (S.att.length >= 10 ? pct(p.chance) : E(T({ en: 'after 10 answers', pt: 'após 10 respostas' }))) + '</b></span></h3>' +
      '<div class="bigscore" style="margin-top:8px"><b class="num" style="font-size:clamp(60px,10vw,92px)">' + Math.round(p.mean) + '</b><span>/80 · ' + E(T({ en: 'range ', pt: 'faixa ' })) + Math.round(p.low) + '–' + Math.round(p.high) + '</span></div>' +
      '<div class="ruler" id="h-ruler"></div>' + spark() + '</div>' +
      // plan
      '<div class="card panel"><h3><span>' + E(T(PHASES[ph])) + '</span><span class="mono small muted">' + d + ' ' + E(T({ en: 'days left', pt: 'dias' })) + '</span></h3>' +
      '<div class="phase" aria-hidden="true"><i class="' + (ph > 1 ? 'done' : 'on') + '"></i><i class="' + (ph > 2 ? 'done' : ph === 2 ? 'on' : '') + '"></i><i class="' + (ph === 3 ? 'on' : '') + '"></i></div>' +
      '<p class="small muted" style="margin-top:10px">' + E(T({ en: S.hours + 'h today = ' + pl.total + ' questions, aimed at the subjects with the most points left.', pt: S.hours + 'h hoje = ' + pl.total + ' questões, nas matérias com mais pontos a ganhar.' })) + '</p>' +
      '<div class="plan-rows">' + pl.rows.map(function (r, i) {
        var isRev = r.s === 'rev', done = r.done >= r.n;
        var sub = isRev ? T({ en: wr + ' questions in your error notebook', pt: wr + ' questões no caderno de erros' }) : '+' + r.gain.toFixed(1) + T({ en: ' points available · weight ', pt: ' pontos possíveis · peso ' }) + SUBJ[r.s].w;
        return '<div class="prow' + (done ? ' done' : '') + '"><span><b>' + E(isRev ? T({ en: 'Review your mistakes', pt: 'Revisão dos erros' }) : sname(r.s)) + '</b><br><span class="sub">' + E(sub) + '</span></span><span class="cnt">' + Math.min(r.done, r.n) + '/' + r.n + '</span>' +
          '<button class="btn ' + (done ? 'btn-ghost' : 'btn-ink') + ' btn-sm" type="button" data-row="' + i + '"' + (isRev && !wr ? ' disabled' : '') + '>' + E(done ? T({ en: 'More', pt: 'Mais' }) : T({ en: 'Start', pt: 'Começar' })) + '</button></div>';
      }).join('') + '</div>' +
      '<p class="small muted" style="margin-top:12px">' + E(left ? T({ en: left + ' questions left today.', pt: 'Faltam ' + left + ' questões hoje.' }) : T({ en: 'Today’s plan is done. Anything more is a bonus.', pt: 'Plano de hoje concluído. O que vier agora é bônus.' })) + '</p></div>' +
      // subjects
      '<div class="card panel"><h3><span>' + E(T({ en: 'Subject map', pt: 'Mapa de matérias' })) + '</span><span class="small muted mono">' + E(T({ en: 'weight · mastery', pt: 'peso · domínio' })) + '</span></h3><div class="smap">' + stats.map(function (s) {
        var seen = s.n > 0;
        return '<div class="srow"><span>' + E(sname(s.id)) + (seen ? ' <span class="small muted mono">' + s.c + '/' + s.n + '</span>' : '') + '</span><span class="w">' + s.w + '</span><span class="m"><i style="width:' + (s.m * 100).toFixed(0) + '%;background:' + (seen ? color(s.m) : 'var(--line2)') + '"></i></span><span class="pc">' + (seen ? pct(s.m) : '—') + '</span><button type="button" data-train="' + s.id + '" title="' + E(T({ en: 'Practise ', pt: 'Treinar ' }) + sname(s.id)) + '" aria-label="' + E(T({ en: 'Practise ', pt: 'Treinar ' }) + sname(s.id)) + '">→</button></div>';
      }).join('') + '</div><p class="small muted" style="margin-top:10px">' + E(T({ en: 'Mastery blends your hit rate in the subject with your overall level, so one lucky answer does not count as mastery.', pt: 'O domínio combina seu acerto na matéria com seu nível geral, para que um acerto de sorte não conte como domínio.' })) + '</p></div>' +
      '</div>' +
      // side column
      '<div style="display:flex;flex-direction:column;gap:16px">' +
      '<div class="stats" style="grid-template-columns:1fr 1fr">' + stat(T({ en: 'Today', pt: 'Hoje' }), String(ta.length), T({ en: 'questions answered', pt: 'questões respondidas' })) + stat(T({ en: 'Streak', pt: 'Sequência' }), String(st), st === 1 ? T({ en: 'day in a row', pt: 'dia seguido' }) : T({ en: 'days in a row', pt: 'dias seguidos' })) + '</div>' +
      '<div class="quick">' +
      qa('dark', 'h-mix', T({ en: 'Mixed practice', pt: 'Treino misto' }), T({ en: '10 questions with instant feedback', pt: '10 questões com correção na hora' })) +
      qa('', 'h-sim', T({ en: 'Mini mock exam', pt: 'Minissimulado' }), T({ en: '20 questions · 75 min · real pace', pt: '20 questões · 75 min · ritmo real' })) +
      qa('', 'h-err', T({ en: 'Error notebook', pt: 'Caderno de erros' }), wr + ' ' + T({ en: 'to redo', pt: 'para refazer' })) +
      qa('', 'h-flag', T({ en: 'Flagged', pt: 'Marcadas' }), fl + ' ' + T({ en: 'questions', pt: 'questões' })) +
      '</div>' +
      '<div class="card panel"><h3>' + E(T({ en: 'How the score works', pt: 'Como a nota funciona' })) + '</h3><p class="small" style="margin-top:8px;color:var(--ink2)">' + E(T({ en: 'We estimate your hit rate from every answer, starting from a cautious prior, and project it to 80 questions. The range includes exam-day luck and how little we know yet. Pass chance is the probability of 40 or more.', pt: 'Estimamos seu acerto a partir de todas as respostas, partindo de uma premissa cautelosa, e projetamos para 80 questões. A faixa inclui a sorte do dia e o quanto ainda sabemos pouco. A chance de passar é a probabilidade de 40 ou mais.' })) + '</p></div>' +
      '<div class="notice">' + E(T({ en: D.questions.length + ' original questions in the bank so far, all 20 subjects, new ones every week. Once you have seen them all, the oldest come back for review.', pt: D.questions.length + ' questões originais no banco até agora, das 20 matérias, com novas toda semana. Depois de ver todas, as mais antigas voltam para revisão.' })) + '</div>' +
      '<div class="card panel"><h3>' + E(T({ en: 'Full dress rehearsal', pt: 'Ensaio geral' })) + '</h3><p class="small" style="margin:8px 0 12px;color:var(--ink2)">' + E(T({ en: 'Once a week, take a past official FGV exam on paper in 5 hours and check the answer key.', pt: 'Uma vez por semana, faça uma prova oficial anterior da FGV no papel, em 5 horas, e confira o gabarito.' })) + '</p><a class="btn btn-ghost btn-sm" href="/exames-preparatorios/#provas-oficiais">' + E(T({ en: 'Official past exams', pt: 'Provas oficiais anteriores' })) + ' →</a></div>' +
      '<div class="card panel" style="background:var(--night);color:var(--night-t);border-color:var(--line2)"><b style="font:700 18px/1.2 var(--fd)">' + E(T({ en: 'Unlimited practice, summaries and video lessons', pt: 'Treino ilimitado, resumos e videoaulas' })) + '</b><p class="small" style="margin:8px 0 14px;opacity:.75">' + E(T({ en: 'Paid plans are in pre-sale. Join the list to keep the launch price.', pt: 'Os planos pagos estão em pré-venda. Entre na lista e garanta o preço de lançamento.' })) + '</p><a class="btn btn-mint btn-sm" href="/exames-preparatorios/planos/">' + E(T({ en: 'See plans', pt: 'Ver planos' })) + ' →</a></div>' +
      '</div></div>';
    RX.ruler($('h-ruler'), p);
    $('h-set').onclick = function () { go('onboard'); };
    $('h-save').onclick = openSave;
    var hd = $('h-diag'); if (hd) hd.onclick = function () { startSession('diag'); };
    $('h-mix').onclick = function () { startSession('train', { n: 10 }); };
    $('h-sim').onclick = function () { startSession('sim', { n: 20 }); };
    $('h-err').onclick = function () { go('errors'); };
    $('h-flag').onclick = function () { var ids = flaggedIds(); if (!ids.length) { RX.toast(T({ en: 'Flag questions with ⚑ while you practise.', pt: 'Marque questões com ⚑ durante o treino.' })); return; } startSession('rev', { ids: ids, title: T({ en: 'Flagged questions', pt: 'Questões marcadas' }) }); };
    $('v-home').querySelectorAll('[data-row]').forEach(function (b) {
      b.onclick = function () {
        var r = pl.rows[+b.dataset.row], n = Math.max(5, Math.min(10, r.n - r.done > 0 ? r.n - r.done : 10));
        if (r.s === 'rev') startSession('rev', { n: n });
        else startSession('train', { subject: r.s, n: n, title: T({ en: 'Plan · ', pt: 'Plano · ' }) + sname(r.s) });
      };
    });
    $('v-home').querySelectorAll('[data-train]').forEach(function (b) { b.onclick = function () { startSession('train', { subject: b.dataset.train, n: 10, title: T({ en: 'Practice · ', pt: 'Treino · ' }) + sname(b.dataset.train) }); }; });
  }
  function qa(cls, id, a, b) { return '<button type="button" class="qa ' + cls + '" id="' + id + '"><b>' + E(a) + '</b><span>' + E(b) + '</span></button>'; }

  /* ---------------- error notebook ---------------- */
  var errFilter = 'all';
  function renderErrors() {
    var last = lastBy(), ids = wrongIds();
    var list = ids.map(function (id) { return last[id]; }).sort(function (a, b) { return b.ts - a.ts; });
    var whyOf = function (a) { var w = null; S.att.forEach(function (x) { if (x.q === a.q && x.why) w = x.why; }); return w; };
    var counts = {}; list.forEach(function (a) { var w = whyOf(a) || 'none'; counts[w] = (counts[w] || 0) + 1; });
    var shown = list.filter(function (a) { return errFilter === 'all' || (whyOf(a) || 'none') === errFilter; });
    $('v-errors').innerHTML = '<div style="max-width:860px;margin:0 auto">' +
      '<button class="backlink" type="button" id="e-back">← ' + E(T({ en: 'Back to my plan', pt: 'Voltar ao plano' })) + '</button>' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-end;gap:14px;flex-wrap:wrap;margin:8px 0 18px"><div><span class="kicker">' + E(T({ en: 'Error notebook', pt: 'Caderno de erros' })) + '</span><h1 style="margin-top:10px">' + list.length + ' ' + E(T({ en: 'to redo', pt: 'para refazer' })) + '</h1></div>' +
      (list.length ? '<button class="btn btn-ink" type="button" id="e-redo">' + E(T({ en: 'Redo these now', pt: 'Refazer agora' })) + ' →</button>' : '') + '</div>' +
      (list.length ? '<div class="chips" id="e-f" style="margin-bottom:14px"><button type="button" class="chip sm" data-f="all" aria-pressed="' + (errFilter === 'all') + '">' + E(T({ en: 'All', pt: 'Todos' })) + ' · ' + list.length + '</button>' + WHY.concat([{ id: 'none', en: 'No reason yet', pt: 'Sem motivo' }]).filter(function (w) { return counts[w.id]; }).map(function (w) {
        return '<button type="button" class="chip sm" data-f="' + w.id + '" aria-pressed="' + (errFilter === w.id) + '">' + E(T(w)) + ' · ' + counts[w.id] + '</button>';
      }).join('') + '</div>' : '') +
      '<div class="errs">' + (shown.length ? shown.map(function (a) {
        var q = QBY[a.q], w = whyOf(a);
        return '<div class="card erow"><div class="top"><span class="pill">' + E(sname(q.s)) + '</span>' + (w ? '<span class="tagwhy">' + E(T(WHYBY[w])) + '</span>' : '') + '<span class="small muted mono" style="margin-left:auto">' + E(RX.fmtDate(a.d)) + '</span></div>' +
          '<p lang="pt-BR">' + E(q.q) + '</p><p class="ans" lang="pt-BR">' + E(T({ en: 'You: ', pt: 'Você: ' })) + (a.ch >= 0 ? LET[a.ch] + ') ' + E(q.o[a.ch]) : E(T({ en: 'blank', pt: 'em branco' }))) + '<br><b style="color:var(--green)">' + LET[q.a] + ') ' + E(q.o[q.a]) + '</b></p>' +
          (q.url ? '<a class="ref" style="font:500 12.5px var(--fm);color:var(--green)" href="' + E(q.url) + '" target="_blank" rel="noopener">' + E(q.ref) + ' ↗</a>' : '<span class="small mono">' + E(q.ref) + '</span>') + '</div>';
      }).join('') : '<div class="card empty"><p style="font:700 20px var(--fd);color:var(--ink)">' + E(T({ en: 'No mistakes to redo.', pt: 'Nenhum erro para refazer.' })) + '</p><p style="margin-top:6px">' + E(T({ en: 'Questions you miss land here, with the reason you tag. Get one right again and it leaves the notebook.', pt: 'As questões que você erra vêm para cá, com o motivo que você marcar. Acertou de novo, ela sai do caderno.' })) + '</p></div>') + '</div></div>';
    $('e-back').onclick = function () { go('home'); };
    var r = $('e-redo'); if (r) r.onclick = function () { startSession('rev', { ids: shown.map(function (a) { return a.q; }), n: 20 }); };
    var f = $('e-f'); if (f) f.addEventListener('click', function (e) { var b = e.target.closest('[data-f]'); if (!b) return; errFilter = b.dataset.f; renderErrors(); });
  }

  /* ---------------- routing ---------------- */
  function go(v) {
    var hash = { home: '#plano', errors: '#erros', onboard: S.onboarded ? '#ajustes' : '#inicio', result: '#resultado', quiz: '#treino' }[v];
    if (location.hash !== hash) history.replaceState(null, '', hash);
    show(v);
    rerender();
  }
  window.addEventListener('hashchange', function () { route(); });
  function route() {
    var h = location.hash;
    if (!S.onboarded) return go('onboard');
    if (h === '#erros') return go('errors');
    if (h === '#ajustes') return go('onboard');
    if (h === '#diagnostico') return startSession('diag');
    if (h === '#simulado') return startSession('sim', { n: 20 });
    go('home');
  }
  route();
})();
