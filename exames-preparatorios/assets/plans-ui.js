/* Rumo Exames: plan cards renderer (landing + plans page) */
(function () {
  var RX = window.RX;
  function brl(v) { return v.toLocaleString('pt-BR', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }); }
  RX.brl = brl;
  RX.renderPlans = function (el, period, opts) {
    opts = opts || {};
    var T = RX.t, E = RX.esc;
    el.innerHTML = window.RX_PLANS.map(function (p) {
      var price, unit, note;
      if (p.m === 0) { price = 'R$ 0'; unit = ''; note = T({ en: 'Free forever', pt: 'Grátis para sempre' }); }
      else if (p.cycle) { price = 'R$ ' + brl(p.m); unit = T({ en: '/mo ×12', pt: '/mês ×12' }); note = T({ en: 'R$ ' + brl(p.y) + ' per exam cycle', pt: 'R$ ' + brl(p.y) + ' por ciclo' }); }
      else if (period === 'y') { price = 'R$ ' + brl(Math.round(p.y / 12 * 100) / 100); unit = T({ en: '/mo', pt: '/mês' }); note = T({ en: 'R$ ' + brl(p.y) + ' billed yearly', pt: 'R$ ' + brl(p.y) + ' por ano (12x)' }); }
      else { price = 'R$ ' + brl(p.m); unit = T({ en: '/mo', pt: '/mês' }); note = T({ en: 'or R$ ' + brl(p.y) + ' a year', pt: 'ou R$ ' + brl(p.y) + ' por ano' }); }
      var feats = (opts.compact ? p.f.slice(0, 3) : p.f).map(function (f) { return '<li>' + E(T(f)) + '</li>'; }).join('');
      var href = p.m === 0 ? '/exames-preparatorios/praticar/' : '#';
      return '<div class="card plan' + (p.hl ? ' hl' : '') + '">' + (p.hl ? '<span class="tag">' + E(T(p.tag)) + '</span>' : '') +
        '<h3>' + E(T(p.name)) + '</h3><p class="for">' + E(T(p.for)) + '</p>' +
        '<div class="price"><b class="num">' + price + '</b><span>' + unit + '</span></div><p class="price-note">' + E(note) + '</p>' +
        '<ul>' + feats + '</ul>' +
        '<a class="btn ' + (p.hl ? 'btn-ink' : 'btn-ghost') + '" href="' + href + '"' + (p.m ? ' data-presale="' + p.id + '"' : '') + '>' + E(T(p.cta)) + '</a></div>';
    }).join('');
  };
})();
