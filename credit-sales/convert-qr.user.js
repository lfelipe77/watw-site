// ==UserScript==
// @name         Credit Sales - Convert+ proposta e Pix (v0.2, MODO TESTE)
// @namespace    https://weautomatetheworld.com/credit-sales/
// @version      0.2.1
// @description  Percorre o Convert+ da simulacao ate o Pix (campos achados pelo rotulo) e le o Pix pela imagem do QR. Modo teste: nao envia nada ao cliente e nunca confirma a venda sozinho. Nunca faz login.
// @match        https://convertmais.com.br/*
// @match        https://www.convertmais.com.br/*
// @require      https://cdnjs.cloudflare.com/ajax/libs/jsQR/1.4.0/jsQR.min.js
// @updateURL    https://convert-qr.watw-site.pages.dev/credit-sales/convert-qr.user.js
// @downloadURL  https://convert-qr.watw-site.pages.dev/credit-sales/convert-qr.user.js
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_registerMenuCommand
// @run-at       document-idle
// @noframes
// ==/UserScript==
// v0.2 (16 dez). Seletores lidos no portal real no teste de 16 dez. Esta versao NAO envia o Pix ao WhatsApp (isso e a etapa 4 do plano).
// A ficha (dados do cliente) fica so no armazenamento local do Tampermonkey e e apagada ao fim do fluxo. Nada de dados pessoais neste arquivo.

(function () {
  'use strict';
  const W = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  const DRY = GM_getValue('dry', true);                 // true = so observa: nao clica nem digita
  const RUN = GM_getValue('run', false);                // true = segue sozinho de tela em tela
  const CONFIRMAR_VENDA = GM_getValue('confirmar', false); // false = para antes de confirmar a venda (modal "Confirma o pagamento por pix?")
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms + Math.random() * 300));
  const txt = (el) => (el && (el.innerText || el.textContent) || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const vis = (e) => e && (e.offsetParent || e.getClientRects().length);

  // Ficha de exemplo SEM dados reais. A ficha real vem do menu "Colar ficha" (JSON) e depois, na etapa 2, do Supabase.
  // Campos que SEMPRE vem do chat: credito, nome, cpf, sexo, docTipo, docNumero, docEmissao, celular, email, cep, numero, complemento, seguro (perguntar ao lead), foto da CNH. Lista: bem, credito, plano, prazo, cpf, sexo (M/F), profissao (texto da lista), estadoCivil, docTipo, docNumero, docEmissao,
  //   renda, celular (COM mascara), email, cep, numero, complemento, seguro (true/false), aceitaRegulamento (true so com o sim do cliente), pagamento ('boleto'|'debito'), nome (para a trava)
  // Padroes decididos pela Ana/Felipe (17 dez): valem quando a ficha nao traz o campo. O resto vem da conversa do WhatsApp.
  const PADRAO = { plano: 'essencial 50%', prazo: '100', profissao: 'autonomo', estadoCivil: 'solteiro', patrimonio: 'nao', renda: '5000,00', aceitaRegulamento: true, pagamento: 'boleto', devolucao: false };
  const f0 = GM_getValue('ficha', null);
  const ficha = f0 ? Object.assign({}, PADRAO, f0) : null;

  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:99999;width:340px;max-height:55vh;overflow:auto;font:12px/1.4 system-ui;background:#111d;color:#fff;padding:8px 10px;border-radius:8px';
  document.documentElement.appendChild(box);
  const log = (m) => { const d = document.createElement('div'); d.textContent = m; box.appendChild(d); box.scrollTop = 1e9; };
  log('Convert+ v0.2 · ' + (DRY ? 'TESTE (nao clica nem digita)' : 'REAL') + ' · ' + (RUN ? 'automatico' : 'manual') + ' · ficha: ' + (ficha ? 'sim' : 'nao'));

  // ---------- helpers ----------
  const setVal = (el, v) => {
    const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const porTexto = (t, sel = 'button,a,[role=button],label,span,div,li') => {
    t = t.toLowerCase();
    const todos = [...document.querySelectorAll(sel)].filter(vis);
    return todos.find((e) => txt(e) === t) || todos.filter((e) => txt(e).includes(t)).sort((a, b) => txt(a).length - txt(b).length)[0];
  };
  // campo achado pelo texto do rotulo (os nomes dos campos mudam a cada carga)
  const campo = (rotulo) => {
    rotulo = rotulo.toLowerCase();
    const lab = [...document.querySelectorAll('label')].filter(vis).find((l) => txt(l).replace(/[*:]/g, '').trim().startsWith(rotulo));
    if (!lab) return null;
    if (lab.htmlFor && document.getElementById(lab.htmlFor)) return document.getElementById(lab.htmlFor);
    const g = lab.closest('.form-group,.col,[class*=col-],div');
    return g && g.querySelector('input:not([type=hidden]):not([type=radio]):not([type=checkbox]),select,textarea');
  };
  async function agir(desc, fn) { // em teste so descreve
    if (DRY) { log('✓ faria: ' + desc); return true; }
    log('→ ' + desc);
    try { await fn(); } catch (e) { log('✗ erro: ' + e.message); return false; }
    await sleep(900); return true;
  }
  async function digitar(rotulo, valor) {
    const el = campo(rotulo);
    if (!el) { log('✗ campo nao achado: ' + rotulo); return false; }
    return agir('preencher ' + rotulo, async () => {
      el.focus();
      if (el.tagName === 'SELECT') {
        const op = [...el.options].find((o) => txt(o) === String(valor).toLowerCase()) || [...el.options].find((o) => txt(o).includes(String(valor).toLowerCase()));
        if (!op) throw new Error('opcao nao achada: ' + rotulo);
        const $ = W.jQuery; $ ? $(el).val(op.value).trigger('change') : setVal(el, op.value);
      } else setVal(el, String(valor));
      el.blur();
    });
  }
  async function clicar(desc, el) {
    if (!el) { log('✗ nao achei: ' + desc); return false; }
    return agir('clicar ' + desc, async () => el.click());
  }
  const parar = (m) => { GM_setValue('run', false); log('■ PAROU: ' + m); };

  // ---------- trava de nome (cliente errado) ----------
  // O portal devolve o nome mascarado (ex.: "FEL*** DA S***"). Compara as letras visiveis com o nome da ficha.
  function nomeBate() {
    const el = campo('nome');
    const portal = el ? (el.value || '').trim().toLowerCase() : '';
    if (!portal || !ficha || !ficha.nome) return null;
    const partesF = ficha.nome.toLowerCase().split(/\s+/);
    const partesP = portal.split(/\s+/);
    return partesP.every((p, i) => { const vis = p.replace(/\*+.*$/, ''); return !vis || (partesF[i] || '').startsWith(vis); });
  }

  // ---------- Pix pela imagem do QR (o botao "copiar" nao usa o clipboard normal) ----------
  async function lerPix() {
    const img = [...document.querySelectorAll('img')].filter(vis).find((i) => /^data:image/.test(i.src) && i.naturalWidth >= 150);
    if (!img) return log('✗ imagem do QR nao achada');
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height);
    const r = typeof jsQR === 'function' ? jsQR(d.data, d.width, d.height) : null;
    if (!r || !r.data) return log('✗ nao consegui decodificar o QR');
    const m = document.body.innerText.match(/Validade[^0-9]*([\d\/]+\s+[\d:]+)/i);
    const pix = r.data;
    GM_setValue('pix_len', pix.length);
    log('✓ Pix lido (' + pix.length + ' caracteres, comeca com ' + pix.slice(0, 6) + ') · validade: ' + (m ? m[1] : '?'));
    log('Versao 0.2 NAO envia ao WhatsApp. Ficha apagada.');
    W.__pixCopiaECola = pix; // so em memoria da pagina, para a etapa 4
    GM_deleteValue('ficha'); GM_setValue('run', false);
    return pix;
  }

  // ---------- passos por tela ----------
  async function passo() {
    const p = location.pathname;
    if (!ficha) return log('Sem ficha: use o menu "Colar ficha (JSON)".');
    if (/\/home/.test(p)) return log('/home: escolha a unidade "Consorcio Nacional Volkswagen" e "Simular / Vender" (ainda manual).');
    if (/\/simulacao\/condicoes/.test(p)) {
      const card = [...document.querySelectorAll('.card.sales-plan')].find((c) => txt(c).includes(ficha.plano || 'essencial 50%') && txt(c).includes('100 m'));
      return clicar('plano ' + (ficha.plano || 'essencial 50%'), card);
    }
    if (/\/grupos/.test(p)) return clicar('Selecionar grupo', document.querySelector('.btn-selecionar-grupo'));
    if (/\/simulacao/.test(p)) {
      const $ = W.jQuery; if (!$) return log('✗ jQuery da pagina nao achado');
      const radios = [...document.querySelectorAll('input.a_produto')];
      await agir('produto Automoveis, tabela 1394, lista 43, ESSENCIAL, credito ' + ficha.credito, async () => {
        radios[0] && radios[0].click(); await sleep(1500);
        $('#tipo_venda').val('1394').trigger('change'); await sleep(2500);
        $('#tipo_agrupamento').val('43').trigger('change'); await sleep(2500);
        const ess = [...document.querySelectorAll('label')].find((l) => txt(l) === 'essencial'); ess && ess.click(); await sleep(800);
        document.getElementById('rangeCredito').noUiSlider.set([ficha.credito, ficha.credito]); await sleep(800);
      });
      return clicar('Encontrar Grupo', porTexto('encontrar grupo'));
    }
    if (/\/clientes\/cadastro_cliente_pf/.test(p)) {
      const b = nomeBate();
      if (b === false) return parar('NOME DO PORTAL NAO BATE com a ficha. Cliente errado? Nada foi enviado.');
      log(b ? '✓ nome do portal bate com a ficha' : '• nome nao conferido (campo vazio)');
      await digitar('nacionalidade', 'brasil');
      await digitar('profiss', ficha.profissao);
      await digitar('estado civil', ficha.estadoCivil);
      await digitar('data de emiss', ficha.docEmissao);
      await digitar('nº do documento', ficha.docNumero);
      await digitar('renda', ficha.renda);
      await digitar('celular', ficha.celular);
      await digitar('e-mail', ficha.email);
      return clicar('CONTINUAR', porTexto('continuar'));
    }
    if (/\/clientes/.test(p)) {
      const inp = [...document.querySelectorAll('input[type=text],input:not([type])')].filter(vis).find((i) => /cpf|cnpj/i.test((i.placeholder || '') + (i.name || '') + (i.id || '')));
      if (!inp) return log('✗ caixa do CPF nao achada (modal "Insira o CPF/CNPJ")');
      await agir('digitar CPF da ficha', async () => { inp.focus(); setVal(inp, ficha.cpf); });
      return clicar('confirmar CPF', porTexto('confirmar') || porTexto('continuar'));
    }
    if (/\/enderecos/.test(p)) {
      const cep = document.getElementById('form-address-cep');
      await agir('CEP', async () => { cep.focus(); setVal(cep, ficha.cep); cep.blur(); await sleep(2500); });
      await agir('numero e complemento', async () => { setVal(document.getElementById('form-address-number'), ficha.numero); setVal(document.getElementById('form-address-complement'), ficha.complemento || ''); });
      await clicar('Analise previa do rating', document.getElementById('analise-previa'));
      if (!DRY) { await sleep(3000); const ok = document.querySelector('.btn_confirm'); ok && ok.click(); await sleep(1000); }
      return clicar('Continuar', document.getElementById('a_continuar'));
    }
    if (/simulador_confirmacao/.test(p)) {
      if (ficha.aceitaRegulamento !== true) return parar('regulamento: falta o "sim" do cliente na ficha.');
      const sim = [...document.querySelectorAll('input[name=terms]')].find((r) => /sim|1|true/i.test(r.value + txt(r.closest('label'))));
      await clicar('regulamento: Sim (confirmado pelo cliente)', sim);
      return clicar('Continuar', document.getElementById('a_continuar'));
    }
    if (/\/seguro/.test(p)) {
      const cb = document.getElementById('aderir-seguro');
      if (cb && !!cb.checked !== !!ficha.seguro) await clicar('seguro ' + (ficha.seguro ? 'sim' : 'nao'), cb);
      log('• foto do documento: ainda NAO automatizada (etapa 6).');
      return parar('anexar documento (etapa 6 do plano).');
    }
    if (/dados_bancarios/.test(p)) {
      const tipo = ficha.pagamento === 'debito' ? 'debito' : 'boleto';
      await clicar('pagamento ' + tipo, document.querySelector('input[name=tipo_pagamento][value=' + tipo + ']'));
      return clicar('Continuar', document.getElementById('a_continuar'));
    }
    if (/forma_pagamento/.test(p)) {
      await clicar('Pix', document.querySelector('input[name=pix-pagamento]'));
      if (!CONFIRMAR_VENDA) return parar('antes de confirmar a venda ("Confirma o pagamento por pix?"). Ligue "confirmar" no menu para seguir.');
      await clicar('Continuar', porTexto('continuar'));
      if (!DRY) { await sleep(1500); const c = porTexto('confirmar'); c && c.click(); }
      return;
    }
    if (/\/pix/.test(p)) return lerPix();
    log('tela nao prevista: ' + p);
  }

  // ---------- mapa da tela (sem valores digitados) ----------
  function mapa() {
    const out = { url: location.pathname, campos: [], botoes: [] };
    document.querySelectorAll('input,select,textarea').forEach((e) => {
      if ((!vis(e) && e.type !== 'radio') || e.type === 'password' || e.type === 'hidden') return;
      const lab = (e.id && document.querySelector('label[for="' + e.id + '"]')) || e.closest('div')?.querySelector('label');
      out.campos.push({ tag: e.tagName.toLowerCase(), tipo: e.type || '', id: e.id || '', rotulo: lab ? txt(lab).slice(0, 60) : '' });
    });
    document.querySelectorAll('button,a.btn,[role=button]').forEach((b) => vis(b) && out.botoes.push(txt(b).slice(0, 50) || b.id));
    try { navigator.clipboard.writeText(JSON.stringify(out)); log('mapa copiado (' + out.campos.length + ' campos).'); } catch (e) { console.log(out); }
  }

  GM_registerMenuCommand('Colar ficha (JSON)', () => { const s = prompt('Cole a ficha em JSON'); if (s) { try { GM_setValue('ficha', JSON.parse(s)); location.reload(); } catch (e) { alert('JSON invalido'); } } });
  GM_registerMenuCommand('Apagar ficha', () => { GM_deleteValue('ficha'); GM_setValue('run', false); location.reload(); });
  GM_registerMenuCommand('Rodar esta tela', passo);
  GM_registerMenuCommand('Automatico: ligar/desligar', () => { GM_setValue('run', !RUN); location.reload(); });
  GM_registerMenuCommand('Teste/real: alternar', () => { GM_setValue('dry', !DRY); location.reload(); });
  GM_registerMenuCommand('Confirmar venda: alternar (cuidado)', () => { GM_setValue('confirmar', !CONFIRMAR_VENDA); location.reload(); });
  GM_registerMenuCommand('Mapear tela (copia JSON)', mapa);

  if (RUN) setTimeout(passo, 1500); // so segue sozinho se o modo automatico foi ligado de proposito
})();
