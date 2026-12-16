/* Painel de proposta (Convert+) no painel direito da conversa.
   SO INTERFACE: dados de exemplo (mock). Nenhum botao envia nada, nao toca no enviador, no banco nem no feed.
   Ligado so quando a flag proposta_ui esta ligada (CS.on) ou com ?proposta=1 (guarda no navegador; ?proposta=0 desliga).
   Plano: credit-sales/convert-qr/plano-analise-credito-qr.md */
(function () {
  'use strict';
  if (window.__csProposta) return; window.__csProposta = true;
  var pn = document.getElementById('pn'); if (!pn) return;

  var css = '\
.pp{margin-top:18px;border:1px solid var(--rule);border-radius:14px;background:var(--surface);padding:12px;font-size:14px}\
.pp h3{margin:0 0 4px;font:700 16px var(--fd);color:var(--ink)}\
.pp .mk{display:inline-block;font:600 11px var(--fm);letter-spacing:.04em;text-transform:uppercase;color:#ffd37a;border:1px solid rgba(255,211,122,.5);border-radius:20px;padding:2px 8px;margin-bottom:8px}\
.pp .sub{color:var(--mute);margin:0 0 10px}\
.pp .bar{height:8px;border-radius:8px;background:var(--panel);overflow:hidden;margin:6px 0 4px}\
.pp .bar i{display:block;height:100%;background:var(--mint);transition:width .25s}\
.pp .cnt{color:var(--mute);font:500 12px var(--fm)}\
.pp h5{margin:14px 0 4px;font:700 12px var(--fm);color:var(--mute);text-transform:uppercase;letter-spacing:.04em}\
.pp ul{list-style:none;margin:0;padding:0}\
.pp li{display:grid;grid-template-columns:22px minmax(0,1fr);gap:8px;padding:6px 0;border-top:1px solid var(--rule);align-items:start}\
.pp li:first-child{border-top:0}\
.pp .dot{width:18px;height:18px;border-radius:50%;margin-top:2px;display:grid;place-items:center;font:700 11px var(--fm)}\
.pp .ok .dot{background:var(--mint);color:#06210f}\
.pp .no .dot{border:2px solid var(--rule);color:transparent}\
.pp .bad .dot{background:var(--red);color:#2a0710}\
.pp .lb{color:var(--ink);overflow-wrap:anywhere}\
.pp .vl{display:block;color:var(--mute);font-size:13px;overflow-wrap:anywhere}\
.pp .no .vl{color:#ffd37a}\
.pp .bad .vl{color:var(--red)}\
.pp .lock{margin-top:12px;border-radius:10px;padding:8px 10px;border:1px solid var(--rule);background:var(--panel)}\
.pp .lock.ok{border-color:rgba(124,240,197,.5)}\
.pp .lock.bad{border-color:var(--red);background:var(--redBg)}\
.pp .lock b{display:block;font-size:13px;margin-bottom:2px}\
.pp .lock .cmp{display:grid;grid-template-columns:auto minmax(0,1fr);gap:2px 8px;font-size:13px;color:var(--mute)}\
.pp .lock .cmp span:nth-child(even){color:var(--ink);overflow-wrap:anywhere}\
.pp .warn{margin-top:12px;border-radius:10px;padding:8px 10px;background:rgba(255,211,122,.12);border:1px solid rgba(255,211,122,.45);color:#ffe3a6;font-size:13px}\
.pp .warn label{display:grid;grid-template-columns:22px minmax(0,1fr);gap:8px;margin-top:8px;color:var(--ink);cursor:pointer;align-items:start}\
.pp .warn input{width:18px;height:18px;margin:2px 0 0}\
.pp .acts{display:flex;flex-direction:column;gap:8px;margin-top:12px}\
.pp .acts button{font:600 15px var(--fb);min-height:46px;border-radius:12px;border:1px solid var(--rule);background:var(--panel);color:var(--ink);cursor:pointer;padding:0 14px;text-align:center}\
.pp .acts button.go{background:var(--accent);border-color:var(--accent);color:#fff}\
.pp .acts button:disabled{opacity:.45;cursor:not-allowed}\
.pp .why{color:var(--mute);font-size:13px;margin:0}\
.pp .why b{color:#ffd37a;font-weight:600}\
.pp .st{margin-top:12px;border-radius:10px;padding:10px;display:grid;grid-template-columns:22px minmax(0,1fr);gap:8px;align-items:start}\
.pp .st.run{background:var(--blueBg);border:1px solid var(--accent)}\
.pp .st.sent{background:rgba(124,240,197,.12);border:1px solid rgba(124,240,197,.5)}\
.pp .st.fail{background:var(--redBg);border:1px solid var(--red)}\
.pp .st b{display:block}\
.pp .st small{color:var(--mute);font-size:13px}\
.pp .spin{width:16px;height:16px;border:3px solid var(--rule);border-top-color:var(--blue);border-radius:50%;animation:ppsp .8s linear infinite;margin-top:2px}\
@keyframes ppsp{to{transform:rotate(360deg)}}\
.pp .demo{margin-top:14px;border-top:1px dashed var(--rule);padding-top:8px}\
.pp .demo label{display:block;color:var(--mute);font-size:12px;margin-bottom:4px}\
.pp .demo select{width:100%;min-height:40px;border-radius:10px;background:var(--panel);color:var(--ink);border:1px solid var(--rule);padding:0 8px;font:14px var(--fb)}\
.pp .note{color:var(--mute);font-size:12px;margin:8px 0 0}\
@media(prefers-reduced-motion:reduce){.pp .spin{animation:none}.pp .bar i{transition:none}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  // Campos da ficha: [grupo, rotulo, chave]
  var FIELDS = [
    ['Dados pessoais', 'Nome completo', 'nome'],
    ['Dados pessoais', 'CPF', 'cpf'],
    ['Dados pessoais', 'Data de nascimento', 'nasc'],
    ['Dados pessoais', 'Estado civil', 'civil'],
    ['Dados pessoais', 'E-mail', 'email'],
    ['Dados pessoais', 'Celular', 'cel'],
    ['Endereco', 'CEP, rua, numero e cidade', 'end'],
    ['Pagamento', 'Boleto ou debito em conta', 'pag'],
    ['Documentos', 'Foto da CNH', 'cnh'],
    ['Aceites do cliente', 'Sim ao regulamento', 'reg'],
    ['Aceites do cliente', 'Sim ao seguro', 'seg']
  ].map(function (f) { return { g: f[0].replace('Endereco', 'Endereço').replace('Pagamento', 'Pagamento').replace('Dados', 'Dados'), l: f[1].replace('numero', 'número').replace('debito', 'débito'), k: f[2] }; });

  var FULL = { nome: 'Maria Souza Lima (exemplo)', cpf: '***.***.***-00', nasc: '14/03/1988', civil: 'Solteira', email: 'maria.exemplo@email.com', cel: '(38) 99999-0000', end: '39400-000, Rua Exemplo, 100, Montes Claros', pag: 'Boleto', cnh: 'Recebida hoje 15:42', reg: 'Sim, ontem 19:10', seg: 'Sim, ontem 19:12' };
  var PORTAL_OK = 'Maria Souza Lima';
  function pick(keys) { var o = {}; keys.forEach(function (k) { o[k] = FULL[k]; }); return o; }

  // Cenarios de exemplo (so para revisar o desenho)
  var SCEN = {
    vazio: { label: 'Nada preenchido', data: {}, portal: '', phase: 'idle' },
    pedindo: { label: 'Pedindo dados no WhatsApp', data: pick(['nome', 'cpf', 'nasc']), portal: '', phase: 'pedindo' },
    parcial: { label: 'Parcial, faltam aceites e CNH', data: pick(['nome', 'cpf', 'nasc', 'civil', 'email', 'cel', 'end', 'pag']), portal: '', phase: 'pedindo' },
    completa: { label: 'Ficha completa', data: pick(['nome', 'cpf', 'nasc', 'civil', 'email', 'cel', 'end', 'pag', 'cnh', 'reg', 'seg']), portal: PORTAL_OK, phase: 'pronta' },
    nomediff: { label: 'Nome do portal diferente', data: pick(['nome', 'cpf', 'nasc', 'civil', 'email', 'cel', 'end', 'pag', 'cnh', 'reg', 'seg']), portal: 'Maria S. Lima', phase: 'pronta' },
    gerando: { label: 'Gerando proposta', data: pick(['nome', 'cpf', 'nasc', 'civil', 'email', 'cel', 'end', 'pag', 'cnh', 'reg', 'seg']), portal: PORTAL_OK, phase: 'gerando' },
    enviado: { label: 'Pix enviado', data: pick(['nome', 'cpf', 'nasc', 'civil', 'email', 'cel', 'end', 'pag', 'cnh', 'reg', 'seg']), portal: PORTAL_OK, phase: 'enviado' },
    lembrete: { label: 'Lembrete enviado (30 min sem pagar)', data: pick(['nome', 'cpf', 'nasc', 'civil', 'email', 'cel', 'end', 'pag', 'cnh', 'reg', 'seg']), portal: PORTAL_OK, phase: 'lembrete' },
    falhou: { label: 'Falhou', data: pick(['nome', 'cpf', 'nasc', 'civil', 'email', 'cel', 'end', 'pag', 'cnh', 'reg', 'seg']), portal: PORTAL_OK, phase: 'falhou' }
  };

  var store = {}; // por conversa, so em memoria
  function get(id) { if (!store[id]) { var s = SCEN.parcial; store[id] = { scen: 'parcial', data: Object.assign({}, s.data), portal: s.portal, phase: s.phase, ready: false, note: '' }; } return store[id]; }
  function setScen(id, key) { var s = SCEN[key]; store[id] = { scen: key, data: Object.assign({}, s.data), portal: s.portal, phase: s.phase, ready: false, note: '' }; }

  function missing(s) { return FIELDS.filter(function (f) { return !s.data[f.k]; }); }
  function nameCheck(s) {
    if (!s.data.nome) return { st: 'no', ficha: '', portal: s.portal };
    if (!s.portal) return { st: 'no', ficha: s.data.nome, portal: '' };
    var a = s.data.nome.replace(/\s*\(exemplo\)/, '').trim().toLowerCase(), b = s.portal.trim().toLowerCase();
    return { st: a === b ? 'ok' : 'bad', ficha: s.data.nome.replace(/\s*\(exemplo\)/, ''), portal: s.portal };
  }

  function render(host, id) {
    var s = get(id), miss = missing(s), total = FIELDS.length, done = total - miss.length, nc = nameCheck(s);
    var groups = {}; FIELDS.forEach(function (f) { (groups[f.g] = groups[f.g] || []).push(f); });
    var busy = s.phase === 'gerando' || s.phase === 'enviado' || s.phase === 'lembrete';

    var lists = Object.keys(groups).map(function (g) {
      return '<h5>' + esc(g) + '</h5><ul>' + groups[g].map(function (f) {
        var v = s.data[f.k];
        return '<li class="' + (v ? 'ok' : 'no') + '"><span class="dot" aria-hidden="true">' + (v ? 'OK' : '') + '</span><span class="lb">' + esc(f.l) + '<span class="vl">' + (v ? esc(v) : 'Falta') + '</span></span></li>';
      }).join('') + '</ul>';
    }).join('');

    var lock = '<div class="lock ' + nc.st + '"><b>Conferência do nome: portal e ficha</b><div class="cmp"><span>Ficha:</span><span>' + (nc.ficha ? esc(nc.ficha) : 'ainda não preenchida') + '</span><span>Portal:</span><span>' + (nc.portal ? esc(nc.portal) : 'ainda não conferido') + '</span></div>' +
      (nc.st === 'bad' ? '<div class="vl" style="color:var(--red);margin-top:4px">Os nomes são diferentes. O robô avisa antes de gerar se o portal não bater com a ficha.</div>' : '') + '</div>';

    var warn = '<div class="warn"><b>O Pix vale 1 hora.</b> Gere a proposta só depois de confirmar com o cliente que ele está pronto para pagar agora. A sua confirmação com o cliente vale como o sim dele. A Ana não precisa abrir o Convert+: o sistema faz tudo.</div>';

    var status = '';
    if (s.phase === 'gerando') status = '<div class="st run" role="status"><span class="spin" aria-hidden="true"></span><span><b>Gerando proposta</b><small>Preenchendo o portal e criando o Pix. Não feche esta conversa.</small></span></div>';
    else if (s.phase === 'enviado') status = '<div class="st sent" role="status"><span class="dot" style="background:var(--mint);color:#06210f;width:18px;height:18px;border-radius:50%;display:grid;place-items:center;font:700 11px var(--fm)" aria-hidden="true">OK</span><span><b>Pix enviado ao cliente</b><small>Enviado às 15:58. Vale até 16:58. Se o cliente não pagar em 30 min, o robô escreve sozinho um lembrete. Passou de 1 hora, é preciso gerar de novo.</small></span></div>';
    else if (s.phase === 'lembrete') status = '<div class="st sent" role="status"><span class="dot" style="background:var(--mint);color:#06210f;width:18px;height:18px;border-radius:50%;display:grid;place-items:center;font:700 11px var(--fm)" aria-hidden="true">OK</span><span><b>Lembrete enviado ao cliente</b><small>O Pix foi enviado às 15:58 e não foi pago em 30 min. O robô escreveu sozinho às 16:28 perguntando se precisa de ajuda. O Pix vale até 16:58.</small></span></div>';
    else if (s.phase === 'falhou') status = '<div class="st fail" role="alert"><span class="dot" style="background:var(--red);color:#2a0710;width:18px;height:18px;border-radius:50%;display:grid;place-items:center;font:700 11px var(--fm)" aria-hidden="true">X</span><span><b>Falhou ao gerar a proposta</b><small>O portal recusou o CPF (exemplo). Nada foi enviado ao cliente. Confira a ficha e tente de novo.</small></span></div>';

    var startLabel = s.phase === 'pedindo' ? 'Pedir de novo os dados que faltam' : 'Iniciar proposta';
    var acts = '<div class="acts">' +
      '<button type="button" data-pp="start" ' + (busy ? 'disabled' : '') + '>' + startLabel + '</button>' +
      '<p class="why">O robô pede os dados ao cliente no WhatsApp, em blocos, e preenche a ficha.</p>' +
      (s.confirm && !busy ? '<div class="warn" role="alertdialog" aria-label="Confirmar envio do Pix"><b>Confirmar?</b> O cliente está pronto para pagar agora? O Pix vale 1 hora.<div class="acts"><button type="button" class="go" data-pp="gen2">Sim, o cliente está pronto: gerar e enviar</button><button type="button" data-pp="no">Ainda não</button></div></div>' : '<button type="button" class="go" data-pp="gen" ' + (busy ? 'disabled' : '') + '>' + (s.phase === 'falhou' ? 'Tentar de novo: gerar proposta e enviar Pix' : 'Gerar proposta e enviar Pix') + '</button>') +
      (miss.length && !busy ? '<p class="why"><b>Atenção:</b> a ficha ainda tem ' + miss.length + ' item(ns) em falta (' + miss.map(function (f) { return esc(f.l); }).join(', ') + '). O sistema pede ao cliente o que faltar antes de preencher o portal.</p>' : '') + '</div>';

    var opts = Object.keys(SCEN).map(function (k) { return '<option value="' + k + '"' + (k === s.scen ? ' selected' : '') + '>' + esc(SCEN[k].label) + '</option>'; }).join('');
    var demo = '<div class="demo"><label for="ppsc">Exemplo para revisar o desenho</label><select id="ppsc" data-pp="scen">' + opts + '</select></div>';

    host.innerHTML = '<h3>Proposta</h3><span class="mk">Prévia: dados de exemplo</span>' +
      '<p class="sub">Ficha do cliente para a proposta no portal Convert+.</p>' +
      '<div class="cnt">' + done + ' de ' + total + ' itens</div><div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + total + '" aria-valuenow="' + done + '"><i style="width:' + Math.round(done / total * 100) + '%"></i></div>' +
      lists + lock + warn + status + acts +
      (s.note ? '<p class="note" role="status">' + esc(s.note) + '</p>' : '') +
      '<p class="note">Nesta prévia os botões não enviam nada ao cliente nem ao portal.</p>' + demo;
  }

  var timer = null;
  function mount() {
    if (pn.hidden || !pn.dataset.id) return;
    var host = pn.querySelector(':scope > .pp');
    var id = pn.dataset.id;
    if (host && host.dataset.id === id) return;
    if (host) host.remove();
    host = document.createElement('section'); host.className = 'pp'; host.dataset.id = id; host.setAttribute('aria-label', 'Proposta');
    pn.appendChild(host); render(host, id);
  }
  function redraw() { var host = pn.querySelector(':scope > .pp'); if (host) render(host, host.dataset.id); }

  pn.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-pp]'); if (!b || !pn.contains(b)) return;
    var host = pn.querySelector(':scope > .pp'); if (!host) return;
    var id = host.dataset.id, s = get(id), a = b.dataset.pp;
    if (a === 'start') { s.phase = 'pedindo'; s.note = 'Prévia: o robô pediria agora os dados que faltam. Nada foi enviado.'; redraw(); }
    if (a === 'gen' && !b.disabled) { s.confirm = true; redraw(); return; }
    if (a === 'no') { s.confirm = false; redraw(); return; }
    if (a === 'gen2') {
      s.confirm = false;
      s.phase = 'gerando'; s.note = ''; redraw();
      clearTimeout(timer); timer = setTimeout(function () { var cur = get(id); cur.phase = 'enviado'; cur.note = 'Prévia: nada foi gerado nem enviado.'; if (pn.querySelector(':scope > .pp')) redraw(); }, 2200);
    }
  });
  pn.addEventListener('change', function (e) {
    var t = e.target; if (!t.dataset || !t.dataset.pp) return;
    var host = pn.querySelector(':scope > .pp'); if (!host) return;
    var id = host.dataset.id;
    if (t.dataset.pp === 'scen') { clearTimeout(timer); setScen(id, t.value); redraw(); }
  });

  new MutationObserver(mount).observe(pn, { childList: true, attributes: true, attributeFilter: ['hidden', 'data-id'] });
  mount();
})();
