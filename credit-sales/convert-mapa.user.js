// ==UserScript==
// @name         Credit Sales - Convert+ mapa das opcoes (so le, nao vende)
// @namespace    https://weautomatetheworld.com/credit-sales/
// @version      0.1.0
// @description  Na tela Simulacao de Venda mostra o botao "Mapear opcoes": percorre cada categoria (azulejo), tabela e lista de preco e mostra o mapa completo numa caixa para copiar. Nao simula, nao escolhe grupo, nao vende, nao envia nada para fora.
// @match        https://convertmais.com.br/*
// @match        https://www.convertmais.com.br/*
// @grant        none
// @run-at       document-idle
// @noframes
// ==/UserScript==
(function () {
  'use strict';
  if (!/\/simulacao\/?$/.test(location.pathname)) return;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const sa = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const vis = (e) => e && (e.offsetParent || e.getClientRects().length);
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:99999;width:420px;font:12px/1.4 system-ui;background:#111e;color:#fff;padding:8px 10px;border-radius:8px';
  const btn = document.createElement('button');
  btn.textContent = 'Mapear opções (só lê)'; btn.style.cssText = 'font:13px system-ui;padding:6px 10px;margin-bottom:6px;cursor:pointer';
  const ta = document.createElement('textarea');
  ta.readOnly = true; ta.style.cssText = 'display:none;width:100%;height:42vh;font:11px/1.3 monospace;background:#fff;color:#000';
  const st = document.createElement('div'); st.textContent = 'pronto';
  box.append(btn, st, ta); document.documentElement.appendChild(box);
  const opts = (id) => { const e = document.getElementById(id); return e ? [...e.options].filter((o) => o.value).map((o) => ({ v: o.value, t: (o.textContent || '').trim() })) : []; };
  const setSel = (id, v) => { const e = document.getElementById(id); if (!e) return; e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); if (window.jQuery) window.jQuery(e).trigger('change'); };
  const esperaMudar = async (id, antes, ms) => { for (let t = 0; t < ms / 400; t++) { await sleep(400); const a = opts(id).map((o) => o.v).join(','); if (a && a !== antes) return true; } return false; };
  btn.addEventListener('click', async () => {
    btn.disabled = true; const out = [];
    try {
      const tiles = ['automoveis', 'motocicletas', 'imoveis', 'servicos', 'pesados', 'imovel estendido'];
      for (const nome of tiles) {
        const tile = [...document.querySelectorAll('label,div,button,a,span')].filter(vis).filter((e) => sa(e.textContent) === nome).sort((a, b) => a.querySelectorAll('*').length - b.querySelectorAll('*').length)[0];
        if (!tile) { out.push('## ' + nome + ': azulejo nao achado'); continue; }
        st.textContent = 'categoria: ' + nome; const antes = opts('tipo_venda').map((o) => o.v).join(',');
        tile.click(); await esperaMudar('tipo_venda', antes, 6000); await sleep(600);
        const tabs = opts('tipo_venda'); out.push('## ' + nome.toUpperCase() + ' (' + tabs.length + ' tabelas)');
        for (const tb of tabs) {
          st.textContent = nome + ' / ' + tb.t; const a2 = opts('tipo_agrupamento').map((o) => o.v).join(',');
          setSel('tipo_venda', tb.v); await esperaMudar('tipo_agrupamento', a2, 4000); await sleep(300);
          const ls = opts('tipo_agrupamento');
          out.push('  - ' + tb.v + ' ' + tb.t + '  =>  ' + (ls.length ? ls.map((l) => l.v + ':' + l.t).join(' | ') : '(sem listas)'));
        }
      }
      st.textContent = 'pronto: selecione tudo na caixa branca, copie ou tire print';
    } catch (e) { out.push('ERRO ' + e); st.textContent = 'erro'; }
    ta.value = out.join('\n'); ta.style.display = 'block'; btn.disabled = false; ta.focus(); ta.select();
  });
})();
