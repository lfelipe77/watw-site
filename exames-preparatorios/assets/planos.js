/* Rumo Exames: plans page */
(function () {
  var RX = window.RX, period = 'm';
  var el = document.getElementById('plans');
  var NAMES = { app: 'App', aprovacao: 'Aprovação', premium: 'Premium com videoaulas', passe: 'Passe do 49º Exame' };
  var tpl = document.querySelector('#m-pre form').cloneNode(true);
  function render() { RX.renderPlans(el, period); }
  document.querySelectorAll('[data-p]').forEach(function (b) {
    b.addEventListener('click', function () {
      period = b.dataset.p;
      document.querySelectorAll('[data-p]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      render();
    });
  });
  function presale(id) {
    RX.openModal('m-pre', function (m) {
      var f = m.querySelector('form');
      if (!f) { var ok = m.querySelector('.okmsg'); f = tpl.cloneNode(true); if (ok) ok.replaceWith(f); RX.wireForms(m); }
      var sel = f.querySelector('[name=plano]'); if (NAMES[id]) sel.value = NAMES[id];
      f.dataset.extra = JSON.stringify({ obs: 'Pré-venda · ' + (period === 'y' ? 'anual' : 'mensal') });
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-presale]'); if (!b) return;
    e.preventDefault(); presale(b.dataset.presale);
  });
  document.addEventListener('rx:lang', render);
  render();
  var q = new URLSearchParams(location.search).get('plano');
  if (q && NAMES[q]) setTimeout(function () { presale(q); }, 150);
})();
