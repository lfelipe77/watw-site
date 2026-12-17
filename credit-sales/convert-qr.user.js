// ==UserScript==
// @name         Credit Sales - Convert+ proposta e Pix (v0.3)
// @namespace    https://weautomatetheworld.com/credit-sales/
// @version      0.3.20
// @description  Pega o job "Fechar venda" no Supabase, preenche o Convert+ da simulacao ate o Pix (campos pelo rotulo), anexa a foto do documento, le o Pix pela imagem do QR e devolve ao Supabase, que manda para o lead pelo enviador. Nunca faz login.
// @match        https://convertmais.com.br/*
// @match        https://www.convertmais.com.br/*
// @require      https://cdnjs.cloudflare.com/ajax/libs/jsQR/1.4.0/jsQR.min.js
// @updateURL    https://raw.githubusercontent.com/lfelipe77/watw-site/site-v4/credit-sales/convert-qr.user.js
// @downloadURL  https://raw.githubusercontent.com/lfelipe77/watw-site/site-v4/credit-sales/convert-qr.user.js
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_xmlhttpRequest
// @grant        GM_registerMenuCommand
// @connect      olxwhjfcyfljqqjhpiaa.supabase.co
// @connect      raw.githubusercontent.com
// @connect      cdnjs.cloudflare.com
// @run-at       document-idle
// @noframes
// ==/UserScript==
// v0.3 (17 dez). Fluxo real: job vem do Supabase (botao "Fechar venda"). A ficha so existe no Tampermonkey durante o job e e apagada ao fim.
// A venda so e confirmada no portal se o job veio autorizado (confirmarOk). Kill switch: sellers.qr_auto_mode='off' => nenhum job e entregue.
// Nenhum dado pessoal neste arquivo. A senha da pagina e digitada uma vez pelo menu e fica so no Tampermonkey.

(function () {
  'use strict';
  const W = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  const API = 'https://olxwhjfcyfljqqjhpiaa.supabase.co/functions/v1/credit-jobs';
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms + Math.random() * 300));
  const txt = (el) => (el && (el.innerText || el.textContent) || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const vis = (e) => e && (e.offsetParent || e.getClientRects().length);

  const PADRAO = { plano: 'essencial 50%', prazo: '100', profissao: 'autonomo', estadoCivil: 'solteiro', patrimonio: 'nao', renda: '5000,00', docEmissao: '02/02/2022', docNumero: '123456789', aceitaRegulamento: true, pagamento: 'boleto', devolucao: false };
  const job = GM_getValue('job', null);                     // {id, lead_id, ficha, started}
  const ficha = job ? Object.assign({}, PADRAO, job.ficha) : null;

  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:99999;width:340px;max-height:45vh;overflow:auto;font:12px/1.4 system-ui;background:#111d;color:#fff;padding:8px 10px;border-radius:8px';
  document.documentElement.appendChild(box);
  const log = (m) => { const d = document.createElement('div'); d.textContent = m; box.appendChild(d); box.scrollTop = 1e9; };

  // ---------- API (Supabase) ----------
  function api(body) {
    const password = GM_getValue('pw', '');
    return new Promise((res) => GM_xmlhttpRequest({
      method: 'POST', url: API, headers: { 'content-type': 'application/json' },
      data: JSON.stringify(Object.assign({ password }, body)), timeout: 30000,
      onload: (r) => { let j = null; try { j = JSON.parse(r.responseText); } catch (e) {} res({ status: r.status, json: j }); },
      onerror: () => res({ status: 0, json: null }), ontimeout: () => res({ status: 0, json: null }),
    }));
  }
  function baixar(url) {
    return new Promise((res) => GM_xmlhttpRequest({ method: 'GET', url, responseType: 'blob', timeout: 60000, onload: (r) => res(r.status === 200 ? r.response : null), onerror: () => res(null), ontimeout: () => res(null) }));
  }
  async function falhar(msg) {
    log('■ ERRO: ' + msg);
    if (job) await api({ action: 'fail', job: job.id, error: msg });
    GM_deleteValue('job'); // apaga a ficha local
  }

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
  const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const campo = (rotulo) => {
    rotulo = semAcento(rotulo);
    const rot = (l) => semAcento(txt(l)).replace(/[*:?]/g, '').trim();
    const labs = [...document.querySelectorAll('label')].filter(vis);
    const lab = labs.find((l) => rot(l).startsWith(rotulo)) || labs.find((l) => rot(l).includes(rotulo));
    if (!lab) return null;
    if (lab.htmlFor && document.getElementById(lab.htmlFor)) return document.getElementById(lab.htmlFor);
    const g = lab.closest('.form-group,.col,[class*=col-],div');
    return g && g.querySelector('input:not([type=hidden]):not([type=radio]):not([type=checkbox]),select,textarea');
  };
  async function digitar(rotulo, valor) {
    const el = campo(rotulo);
    if (!el) { log('✗ campo nao achado: ' + rotulo); return false; }
    el.focus();
    if (el.tagName === 'SELECT') {
      const v = semAcento(valor); const op = [...el.options].find((o) => semAcento(txt(o)) === v) || [...el.options].find((o) => semAcento(txt(o)).includes(v));
      if (!op) { log('✗ opcao nao achada: ' + rotulo); return false; }
      const $ = W.jQuery; $ ? $(el).val(op.value).trigger('change') : setVal(el, op.value);
    } else setVal(el, String(valor));
    el.blur(); await sleep(500); return true;
  }
  async function clicar(desc, el) {
    if (!el) { log('✗ nao achei: ' + desc); return false; }
    log('→ ' + desc); el.click(); await sleep(1200); return true;
  }

  // CONTINUAR do cadastro: prefere botao real, rola ate ele, clica e confere se a pagina avancou; se nao, mostra o erro visivel do portal
  async function continuarForm() {
    const url0 = location.href;
    const btn = [...document.querySelectorAll('button,input[type=submit],input[type=button],a.btn,[role=button]')].filter(vis)
      .filter((e) => /continuar/.test(semAcento(e.value || e.textContent)))
      .sort((a, b) => (a.textContent || '').length - (b.textContent || '').length)[0] || porTexto('continuar');
    if (!btn) return falhar('botao CONTINUAR nao encontrado no formulario do cliente');
    btn.scrollIntoView({ block: 'center' }); await sleep(600);
    if (btn.disabled || btn.getAttribute('disabled') !== null) log('! CONTINUAR parece desabilitado');
    log('→ CONTINUAR (botao ' + (btn.tagName || '').toLowerCase() + ')');
    btn.click();
    let aviso = false;
    for (let t = 0; t < 12; t++) {
      await sleep(1000);
      if (location.href !== url0) return true;
      // modal "Atencao! Aviso Legal ... um SMS sera enviado ao cliente": o portal avisa o cliente por SMS; basta clicar OK
      const modal = [...document.querySelectorAll('.swal2-popup,.modal,[role=dialog],div')].filter(vis).filter((e) => /aviso legal/.test(semAcento(e.textContent)))
        .sort((a, b) => (a.textContent || '').length - (b.textContent || '').length)[0];
      if (modal && !aviso) {
        const ok = [...modal.querySelectorAll('button,a,[role=button],input[type=button]')].filter(vis).find((e) => semAcento(e.value || e.textContent).trim() === 'ok')
          || [...document.querySelectorAll('button')].filter(vis).find((e) => semAcento(e.textContent).trim() === 'ok');
        if (ok) { log('→ Aviso Legal (SMS de ciencia ao cliente): OK'); ok.click(); aviso = true; GM_setValue('cont_tries', 0); await sleep(1500); }
      }
    }
    const erros = [...document.querySelectorAll('.has-error,.is-invalid,.error,.invalid-feedback,.help-block,.text-danger,[class*=erro],[class*=error],.alert-danger,.toast,.swal2-popup')]
      .filter(vis).map((e) => (e.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 4).join(' | ');
    const nt = (GM_getValue('cont_tries', 0) || 0) + 1; GM_setValue('cont_tries', nt);
    if (nt < 2) { log('! pagina nao avancou; erro visivel: ' + (erros || 'nenhum') + ' - tentando de novo'); return false; }
    GM_setValue('cont_tries', 0);
    return falhar('CONTINUAR nao avancou. Erro visivel no portal: ' + (erros || 'nenhum mostrado'));
  }

  // trava de nome: o portal devolve o nome mascarado (FEL*** DA S***); compara as letras visiveis com o nome da ficha
  function nomeBate() {
    const el = campo('nome');
    const portal = el ? (el.value || '').trim().toLowerCase() : '';
    if (!portal || !ficha || !ficha.nome) return null;
    // ignora particulas (de, da, do, dos, das, e); cada trecho visivel do portal tem de aparecer, em ordem, no nome da ficha
    const lim = (t) => t.toLowerCase().split(/\s+/).filter((x) => x && !/^(de|da|do|dos|das|e)$/.test(x));
    const f = lim(ficha.nome), p = lim(portal);
    let i = 0;
    for (const x of p) {
      const v = x.replace(/\*+.*$/, '');
      if (!v) continue;
      while (i < f.length && !f[i].startsWith(v)) i++;
      if (i >= f.length) return false;
      i++;
    }
    return lim(portal)[0].replace(/\*+.*$/, '') ? f[0].startsWith(p[0].replace(/\*+.*$/, '')) : true;
  }

  // foto do documento: baixa do Supabase (URL assinada curta), anexa no input do portal e apaga a copia
  async function anexarDocumento() {
    const r = await api({ action: 'doc_url', job: job.id });
    const d = r.json && r.json.result;
    if (!d || !d.url) return log('• sem foto do documento no job');
    const blob = await baixar(d.url);
    if (!blob) return falhar('nao consegui baixar a foto do documento');
    const input = document.getElementById('add-documento') || document.querySelector('input[type=file]');
    if (!input) return falhar('campo de anexo do documento nao achado');
    const file = new File([blob], d.name || 'documento.jpg', { type: blob.type || 'image/jpeg' });
    const dt = new DataTransfer(); dt.items.add(file);
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    log('✓ documento anexado');
    await sleep(2500);
    await api({ action: 'doc_done', job: job.id }); // apaga a copia no Supabase
  }

  // Pix lido pela imagem do QR (o botao "copiar" nao usa o clipboard normal)
  // jsQR: o @require nao chegou no escopo do script (typeof undefined); baixa por GM_xmlhttpRequest e avalia
  async function carregarJsQR() {
    if (typeof jsQR === 'function') return jsQR;
    for (const url of ['https://raw.githubusercontent.com/lfelipe77/watw-site/site-v4/credit-sales/vendor/jsQR.js', 'https://cdnjs.cloudflare.com/ajax/libs/jsQR/1.4.0/jsQR.min.js']) {
      const code = await new Promise((res) => GM_xmlhttpRequest({ method: 'GET', url, timeout: 30000, onload: (r) => res(r.status === 200 ? r.responseText : null), onerror: () => res(null), ontimeout: () => res(null) }));
      if (!code) continue;
      try {
        const f = new Function('var define=undefined;var module={exports:{}};var exports=module.exports;' + code + '\n;return (typeof module.exports==="function")?module.exports:(module.exports&&module.exports.default)||module.exports.jsQR||(typeof self!=="undefined"&&self.jsQR)||null;');
        const fn = f(); if (typeof fn === 'function') return fn;
      } catch (e) { log('! jsQR nao avaliou: ' + e.message); }
    }
    return null;
  }

  async function lerPix() {
    // espera a tela do Pix carregar (ate 25 s); le o copia-e-cola do texto/campos da pagina e, se nao achar, decodifica a imagem do QR
    const PIXRE = /000201[0-9A-Za-z\/.\-:@*+_ ]{60,}?6304[0-9A-Fa-f]{4}/;
    const noHtml = () => {
      const h = document.documentElement.outerHTML.replace(/&amp;/g, '&').replace(/\s+/g, '');
      const m = h.match(PIXRE); return m ? m[0] : null;
    };
    const copiaCola = () => {
      const h = noHtml(); if (h) return h;
      const fontes = [...document.querySelectorAll('input,textarea')].map((e) => e.value || '').concat([document.body.innerText || '']);
      for (const f of fontes) { const m = String(f).replace(/\s+/g, '').match(/000201[0-9A-Za-z\/.\-:@*+_ ]{60,}?6304[0-9A-Fa-f]{4}/); if (m) return m[0]; }
      return null;
    };
    const imgQR = () => [...document.querySelectorAll('img,canvas')].filter(vis).find((i) => i.getBoundingClientRect().width >= 120 && (i.tagName === 'CANVAS' || /^(data:|blob:|https?:)/.test(i.src)) && !/logo|bradesco|\.svg/i.test(i.src));
    let codigo = null, el = null;
    for (let t = 0; t < 25 && !codigo && !el; t++) { codigo = copiaCola(); el = imgQR(); if (!codigo && !el) await sleep(1000); }
    let r = codigo ? { data: codigo } : null;
    if (!r && el) {
      try {
        const w = el.naturalWidth || el.width, h = el.naturalHeight || el.height;
        const k = w < 300 ? Math.ceil(300 / w) : 1, mg = 4 * k;
        const c = document.createElement('canvas'); c.width = w * k + 2 * mg; c.height = h * k + 2 * mg;
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = false; g.drawImage(el, mg, mg, w * k, h * k);
        const d = g.getImageData(0, 0, c.width, c.height);
        const J = await carregarJsQR();
        r = J ? J(d.data, d.width, d.height) : null;
        if (!r) r = J ? J(d.data, d.width, d.height, { inversionAttempts: 'attemptBoth' }) : null;
      } catch (e) {
        log('! canvas bloqueado (' + e.message + '); baixando a imagem do QR');
        try {
          const src = el.src; const blob = src && /^blob:/.test(src) ? await (await fetch(src)).blob() : (src ? await baixar(src) : null);
          if (blob) {
            const bmp = await createImageBitmap(blob);
            const c2 = document.createElement('canvas'); c2.width = bmp.width; c2.height = bmp.height;
            const g2 = c2.getContext('2d'); g2.drawImage(bmp, 0, 0);
            const d2 = g2.getImageData(0, 0, c2.width, c2.height);
            const J2 = await carregarJsQR(); r = J2 ? J2(d2.data, d2.width, d2.height) : null;
          } else log('! imagem do QR nao baixou (src ' + String(src).slice(0, 30) + ')');
        } catch (e2) { log('! QR por download falhou: ' + e2.message); }
      }
    }
    if (!r || !r.data) {
      // 3o caminho: clica em "Copiar codigo do QR Code" e captura o texto que a pagina manda para a area de transferencia
      let cap = null;
      try {
        const cb = W.navigator.clipboard; const orig = cb && cb.writeText && cb.writeText.bind(cb);
        if (orig) cb.writeText = (t) => { cap = String(t); return orig(t); };
        const onCopy = () => { try { const sel = String(W.getSelection() || ''); if (sel) cap = cap || sel; } catch (e) {} };
        document.addEventListener('copy', onCopy, true);
        const oec = document.execCommand.bind(document);
        document.execCommand = (c, ...a) => { if (c === 'copy') { const f = document.activeElement; if (f && f.value) cap = cap || f.value; } return oec(c, ...a); };
        const bt = [...document.querySelectorAll('button,a,[role=button]')].filter(vis).find((e) => /copiar codigo/.test(semAcento(e.textContent)));
        if (bt) { log('→ copiando codigo do QR Code'); bt.click(); for (let t = 0; t < 4 && !cap; t++) await sleep(500); }
        if (!cap && W.navigator.clipboard && W.navigator.clipboard.readText) { try { cap = await W.navigator.clipboard.readText(); } catch (e) {} }
      } catch (e) { log('! copia do codigo falhou: ' + e.message); }
      if (cap && /000201/.test(cap)) r = { data: cap.replace(/\s+/g, '') };
    }
    if (!r || !r.data) {
      const ims = [...document.querySelectorAll('img,canvas,svg')].filter(vis).map((i) => i.tagName + ':' + (i.naturalWidth || i.width || (i.getBoundingClientRect && Math.round(i.getBoundingClientRect().width))) + ':' + String(i.src || '').slice(0, 20)).slice(0, 6).join(' ');
      const diag = 'jsQR=' + typeof jsQR + ' codigo=' + (codigo ? 'sim' : 'nao') + ' el=' + (el ? el.tagName : 'nao') + ' midia=[' + ims + ']';
      log('! diag: ' + diag);
      return falhar('Pix nao lido na tela /pix. diag: ' + diag);
    }
    const m = document.body.innerText.match(/Validade[^0-9]*(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})/i);
    const iso = m ? `${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}:00-03:00` : new Date(Date.now() + 55 * 60000).toISOString();
    const prop = (document.body.innerText.match(/Proposta N°\s*(\d+)/i) || [])[1] || null;
    const resp = await api({ action: 'pix', job: job.id, pix: r.data, valid_until: iso, proposta: prop, name_ok: GM_getValue('name_ok', false) === true });
    const res = resp.json && resp.json.result;
    log(res && res.ok ? (res.sent ? '✓ Pix enviado ao lead pelo WhatsApp' : '✓ Pix guardado (envio desligado: ' + (res.motivo || '') + ')') : '✗ servidor recusou: ' + JSON.stringify(res || resp.status));
    GM_deleteValue('job'); GM_deleteValue('name_ok');
  }

  // ---------- passos por tela ----------
  async function passo() {
    const p = location.pathname;
    if (Date.now() - job.started > 2 * 3600 * 1000) return falhar('job com mais de 2 horas');
    if (/\/home/.test(p)) {
      const un = porTexto('consórcio nacional volkswagen') || porTexto('consorcio nacional volkswagen');
      if (un) { await clicar('unidade Volkswagen', un); await sleep(1500); }
      return clicar('Simular / Vender', porTexto('simular / vender') || porTexto('simular'));
    }
    if (/\/simulacao\/condicoes/.test(p)) {
      const card = [...document.querySelectorAll('.card.sales-plan')].find((c) => txt(c).includes(ficha.plano) && txt(c).includes('100 m'));
      return clicar('plano ' + ficha.plano, card);
    }
    if (/\/grupos/.test(p)) return clicar('Selecionar grupo', document.querySelector('.btn-selecionar-grupo'));
    if (/\/simulacao/.test(p)) {
      const $ = W.jQuery; if (!$) return falhar('jQuery da pagina nao achado');
      const radios = [...document.querySelectorAll('input.a_produto')];
      radios[0] && radios[0].click(); await sleep(1500);
      $('#tipo_venda').val('1394').trigger('change'); await sleep(2500);
      $('#tipo_agrupamento').val('43').trigger('change'); await sleep(2500);
      const ess = [...document.querySelectorAll('label')].find((l) => txt(l) === 'essencial'); ess && ess.click(); await sleep(800);
      const sl = document.getElementById('rangeCredito');
      if (!sl || !sl.noUiSlider) return falhar('slider de credito nao achado');
      sl.noUiSlider.set([Number(ficha.credito), Number(ficha.credito)]); await sleep(800);
      return clicar('Encontrar Grupo', porTexto('encontrar grupo'));
    }
    if (/\/clientes\/cadastro_cliente_pf/.test(p)) {
      // Felipe (17/12): sem trava de nome. O CPF veio da propria conversa do lead do job e o Pix vai so para esse lead;
      // o nome do portal (mascarado) so e registrado no log para conferencia.
      const nomePortal = ((campo('nome') || {}).value || '').trim();
      GM_setValue('name_ok', true);
      log('• nome no portal: ' + (nomePortal || '(vazio)') + ' (sem trava de nome)');
      await digitar('nacionalidade', 'brasil');
      await digitar('profiss', ficha.profissao);
      await digitar('estado civil', ficha.estadoCivil);
      await digitar('nome da empresa', 'AUTONOMO');
      await digitar('tipo de documento', 'carteira nacional');
      await digitar('possui patrim', 'nao');
      await digitar('data de emiss', ficha.docEmissao);
      await digitar('nº do documento', ficha.docNumero);
      await digitar('renda', ficha.renda);
      // data de nascimento vem pronta do portal (pelo CPF); sexo nao e perguntado ao cliente: vem da ficha ou do primeiro nome
      const fem = ficha.sexo ? /^f/i.test(ficha.sexo) : /a$/i.test(String(ficha.nome || '').trim().split(/\s+/)[0]);
      const rot = porTexto(fem ? 'feminino' : 'masculino', 'label');
      if (rot) await clicar('sexo ' + (fem ? 'feminino' : 'masculino') + (ficha.sexo ? '' : ' (deduzido do nome)'), rot);
      await digitar('celular', ficha.celular);
      await digitar('e-mail', ficha.email);
      // campos obrigatorios (*) do formulario: se algum nao foi achado ou ficou vazio, para com erro claro em vez de travar no CONTINUAR
      const vazios = ['profiss', 'estado civil', 'possui patrim', 'renda', 'celular', 'e-mail'].filter((rot) => {
        const el = campo(rot);
        return !el || !String(el.value || '').trim() || /^selecione/i.test(el.tagName === 'SELECT' ? txt(el.options[el.selectedIndex]) : '');
      });
      if (vazios.length) return falhar('formulario do cliente: campo obrigatorio nao preenchido (' + vazios.join(', ') + ')');
      return continuarForm();
    }
    if (/\/clientes/.test(p)) {
      // modal "Insira o CPF/CNPJ": a caixa nao tem nome/id com "cpf", entao acha pelo texto do modal
      const acharCaixa = () => {
        const alvo = [...document.querySelectorAll('div,section,form,label,p,h1,h2,h3,span')].filter(vis).filter((e) => /insira o cpf/i.test(e.textContent || '')).sort((x, y) => (x.textContent || '').length - (y.textContent || '').length);
        for (const e of alvo) {
          let c = e;
          for (let k = 0; k < 6 && c; k++, c = c.parentElement) {
            const i = [...c.querySelectorAll('input')].filter(vis).find((x) => !['hidden', 'radio', 'checkbox', 'button', 'submit'].includes(x.type));
            if (i) return { inp: i, modal: c };
          }
        }
        const i = [...document.querySelectorAll('input[type=text],input:not([type])')].filter(vis).find((x) => /cpf|cnpj/i.test((x.placeholder || '') + (x.name || '') + (x.id || '')));
        return i ? { inp: i, modal: document } : null;
      };
      let r = acharCaixa();
      for (let t = 0; !r && t < 5; t++) { await sleep(1000); r = acharCaixa(); }
      if (!r) return falhar('caixa do CPF nao achada (modal "Insira o CPF/CNPJ")');
      const d = String(ficha.cpf).replace(/\D/g, '');
      const mask = d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : d;
      r.inp.focus(); r.inp.click();
      setVal(r.inp, mask);
      r.inp.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: '0' }));
      const $ = W.jQuery; if ($) { try { $(r.inp).trigger('input').trigger('keyup').trigger('change'); } catch (e) {} }
      await sleep(800);
      if ((r.inp.value || '').replace(/\D/g, '') !== d) { r.inp.focus(); setVal(r.inp, d); await sleep(500); }
      log('• CPF digitado na caixa do modal');
      const bts = [...r.modal.querySelectorAll('button,a,[role=button]')].filter(vis);
      const bt = bts.find((b) => /^continuar$/i.test((b.textContent || '').trim())) || bts.find((b) => /confirmar|continuar/i.test(b.textContent || ''));
      return clicar('continuar CPF', bt || porTexto('continuar'));
    }
    if (/\/enderecos/.test(p)) {
      // se o portal ja trouxe o endereco pelo CPF, segue com o que veio; so preenche o que estiver vazio
      const cep = document.getElementById('form-address-cep');
      const num = document.getElementById('form-address-number');
      if ((cep.value || '').replace(/\D/g, '').length < 8) {
        cep.focus(); setVal(cep, ficha.cep || ''); cep.blur(); await sleep(2500);
      } else log('• CEP ja veio do portal: ' + cep.value);
      if (!(num.value || '').trim()) setVal(num, ficha.numero || 'S/N'); else log('• numero ja veio do portal');
      const comp = document.getElementById('form-address-complement');
      if (comp && !(comp.value || '').trim()) setVal(comp, ficha.complemento || '');
      await clicar('Analise previa do rating', document.getElementById('analise-previa'));
      await sleep(3000); const ok = document.querySelector('.btn_confirm'); ok && ok.click(); await sleep(1000);
      return clicar('Continuar', document.getElementById('a_continuar'));
    }
    if (/simulador_confirmacao/.test(p)) {
      if (ficha.aceitaRegulamento !== true) return falhar('regulamento: falta o "sim" do cliente.');
      const sim = [...document.querySelectorAll('input[name=terms]')].find((r) => /sim|1|true/i.test(r.value + txt(r.closest('label'))));
      await clicar('regulamento: Sim', sim);
      return clicar('Continuar', document.getElementById('a_continuar'));
    }
    if (/\/seguro/.test(p)) {
      const cb = document.getElementById('aderir-seguro');
      const quer = String(ficha.seguro).toLowerCase() === 'true' || ficha.seguro === true || String(ficha.seguro).toLowerCase() === 'sim';
      if (cb && !!cb.checked !== quer) await clicar('seguro ' + (quer ? 'sim' : 'nao'), cb);
      await anexarDocumento();
      return clicar('Continuar', document.getElementById('a_continuar'));
    }
    if (/dados_bancarios/.test(p)) {
      await clicar('pagamento boleto', document.querySelector('input[name=tipo_pagamento][value=boleto]'));
      return clicar('Continuar', document.getElementById('a_continuar'));
    }
    if (/forma_pagamento/.test(p)) {
      await clicar('Pix', document.querySelector('input[name=pix-pagamento]'));
      if (ficha.confirmarOk !== true) return falhar('job sem autorizacao para confirmar a venda');
      const achaModal = () => [...document.querySelectorAll('.swal2-popup,.modal,[role=dialog],div')].filter(vis)
        .filter((e) => /confirma o pagamento por pix/.test(semAcento(e.textContent)))
        .sort((a, b) => (a.textContent || '').length - (b.textContent || '').length)[0];
      let modal = achaModal();
      if (!modal) { await clicar('Continuar', porTexto('continuar')); for (let t = 0; !modal && t < 10; t++) { await sleep(1000); modal = achaModal(); } }
      if (!modal) { log('! modal "Confirma o pagamento por pix" nao apareceu'); return false; }
      // so confirma a venda no portal se o job esta autorizado e o pagamento e Pix (checado acima e aqui)
      if (ficha.confirmarOk !== true || /^cart/i.test(String(ficha.pagamento || ''))) return falhar('job sem autorizacao ou pagamento nao e Pix: venda NAO confirmada');
      // o "modal" achado pelo texto e so o paragrafo: sobe ate o container que tem o botao CONFIRMAR
      const achaBt = (raiz) => [...raiz.querySelectorAll('button,a,[role=button],input[type=button],input[type=submit]')].filter(vis).find((e) => semAcento(e.value || e.textContent).trim() === 'confirmar');
      let bt = null;
      for (let c = modal, k = 0; c && !bt && k < 8; c = c.parentElement, k++) bt = achaBt(c);
      if (!bt) bt = achaBt(document);
      if (!bt) return falhar('botao CONFIRMAR do modal nao achado');
      bt.scrollIntoView({ block: 'center' });
      log('→ Confirmar a venda por Pix (modal)');
      const url0 = location.href;
      for (let k = 0; k < 3; k++) {
        ['mousedown', 'mouseup', 'click'].forEach((ev) => bt.dispatchEvent(new MouseEvent(ev, { bubbles: true, cancelable: true, view: window })));
        if (k === 0) bt.click();
        for (let t = 0; t < 6; t++) { await sleep(1000); if (location.href !== url0 || !vis(bt)) return true; }
        log('! modal ainda aberto, clicando de novo (' + (k + 1) + ')');
      }
      return falhar('modal CONFIRMAR nao fechou apos 3 cliques');
    }
    if (/\/pix/.test(p)) return lerPix();
    log('tela nao prevista: ' + p);
  }

  // ---------- ciclo ----------
  async function ciclo() {
    if (job) { log('Convert+ v0.3 · job em andamento'); return setTimeout(passo, 1500); }
    if (!GM_getValue('pw', '')) return log('Convert+ v0.3 · falta a senha da pagina (menu do Tampermonkey).');
    log('Convert+ v0.3 · aguardando "Fechar venda"');
    const tick = async () => {
      if (GM_getValue('job', null)) return;
      const r = await api({ action: 'claim' });
      const j = r.json && r.json.result;
      if (j && j.id) {
        GM_setValue('job', { id: j.id, lead_id: j.lead_id, ficha: j.ficha, started: Date.now() });
        // ja dentro do fluxo da venda: continua nesta tela (nunca volta ao inicio e recomeca a venda)
        if (/\/(pix|forma_pagamento|dados_bancarios|seguro|simulador_confirmacao|enderecos|clientes\/cadastro_cliente_pf)/.test(location.pathname)) { location.reload(); return; }
        location.href = '/AdminConvertMais/ConvertMaisWeb/home'; return;
      }
      setTimeout(tick, 20000);
    };
    tick();
  }

  GM_registerMenuCommand('Definir senha da pagina', () => { const s = prompt('Senha da pagina Credit Sales'); if (s) { GM_setValue('pw', s.trim()); location.reload(); } });
  GM_registerMenuCommand('Cancelar job atual (apaga ficha)', () => { GM_deleteValue('job'); GM_deleteValue('name_ok'); location.reload(); });
  ciclo();
})();
