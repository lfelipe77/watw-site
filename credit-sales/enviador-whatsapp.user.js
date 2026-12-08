// ==UserScript==
// @name         Credit Sales - enviador WhatsApp Web
// @namespace    https://weautomatetheworld.com/credit-sales/
// @version      1.2.0
// @downloadURL  https://enviador-whatsapp.watw-site.pages.dev/credit-sales/enviador-whatsapp.user.js
// @updateURL    https://enviador-whatsapp.watw-site.pages.dev/credit-sales/enviador-whatsapp.user.js
// @description  Envia no WhatsApp Web somente as respostas que a Ana aprovou na página /credit-sales/ (uma por aprovação, nunca reenvia) e lê as mensagens novas dos leads (com os áudios transcritos), sem abrir nem marcar conversas como lidas.
// @match        https://web.whatsapp.com/*
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        unsafeWindow
// @connect      olxwhjfcyfljqqjhpiaa.supabase.co
// @run-at       document-idle
// @noframes
// @sandbox      JavaScript
// ==/UserScript==

(function () {
  'use strict';

  const API = 'https://olxwhjfcyfljqqjhpiaa.supabase.co/functions/v1/wa-sender';
  const POLL_MS = 20000;          // checks the queue every 20 s
  const MIN_GAP_MS = 30000;       // at least 30 s between two sends
  const MAX_PER_HOUR = 20;        // hard cap, keeps volume low
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const norm = (s) => String(s || '').normalize('NFC').replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+$/g, '')).join('\n').trim();
  const flat = (s) => norm(s).replace(/\s+/g, ' ');

  let paused = GM_getValue('paused', false);
  let busy = false;
  let lastSend = 0;
  let sentLog = [];
  let lastNote = '';

  // ---------- small status badge ----------
  const badge = document.createElement('div');
  badge.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99999;font:12px/1.3 system-ui,sans-serif;padding:6px 10px;border-radius:8px;color:#fff;cursor:pointer;max-width:340px;box-shadow:0 2px 8px rgba(0,0,0,.4)';
  badge.title = 'Clique para pausar ou ligar o enviador';
  badge.addEventListener('click', () => { paused = !paused; GM_setValue('paused', paused); show(); });
  function show(extra) {
    if (extra !== undefined) lastNote = extra;
    badge.style.background = paused ? '#8a6d00' : (busy ? '#1f6feb' : '#1a7f37');
    badge.textContent = (paused ? '⏸ Enviador pausado' : (busy ? '⏳ Enviador enviando…' : '✅ Enviador ligado')) + (lastNote ? ' · ' + lastNote : '');
  }
  const mountBadge = () => { if (!document.body.contains(badge)) document.body.appendChild(badge); };
  setInterval(mountBadge, 3000);

  GM_registerMenuCommand('Trocar senha do enviador', () => { GM_setValue('pw', ''); askPassword(); });
  GM_registerMenuCommand('Pausar / ligar', () => { paused = !paused; GM_setValue('paused', paused); show(); });

  function askPassword() {
    let pw = GM_getValue('pw', '');
    if (!pw) {
      pw = (window.prompt('Enviador Credit Sales: digite a senha da página /credit-sales/ (fica salva só neste navegador)') || '').trim();
      if (pw) GM_setValue('pw', pw);
    }
    return pw;
  }

  function api(body, timeout) {
    return new Promise((resolve) => {
      GM_xmlhttpRequest({
        method: 'POST', url: API, headers: { 'Content-Type': 'application/json' },
        data: JSON.stringify({ ...body, password: GM_getValue('pw', '') }), timeout: timeout || 20000,
        onload: (r) => { let j = {}; try { j = JSON.parse(r.responseText); } catch (_) {} resolve({ status: r.status, ...j }); },
        onerror: () => resolve({ status: 0, error: 'network' }),
        ontimeout: () => resolve({ status: 0, error: 'timeout' }),
      });
    });
  }

  // ---------- WhatsApp Web DOM helpers ----------
  const fire = (el) => {
    const o = { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerId: 1, pointerType: 'mouse', isPrimary: true };
    el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new MouseEvent('mousedown', o));
    el.dispatchEvent(new PointerEvent('pointerup', o)); el.dispatchEvent(new MouseEvent('mouseup', o));
    el.dispatchEvent(new MouseEvent('click', o));
  };
  const searchInput = () => document.querySelector('#side input[type="text"], input[data-tab="3"], input[role="textbox"][aria-label*="esquisar"]');
  const composer = () => document.querySelector('#main footer [contenteditable="true"]');
  function readEditable(root) {
    if (!root) return '';
    const paras = root.querySelectorAll('p');
    const walk = (n) => {
      let s = '';
      n.childNodes.forEach((c) => {
        if (c.nodeType === 3) s += c.nodeValue;
        else if (c.nodeName === 'IMG') s += c.getAttribute('alt') || '';
        else if (c.nodeName === 'BR') s += '\n';
        else s += walk(c);
      });
      return s;
    };
    if (paras.length) return [...paras].map((p) => walk(p).replace(/\n$/, '')).join('\n');
    return walk(root);
  }
  const composerText = () => norm(readEditable(composer()));
  function headerTitle() {
    const h = document.querySelector('#main header');
    const s = h && h.querySelector('span[dir="auto"]');
    return s ? norm(s.textContent) : '';
  }
  function setSearch(v) {
    const inp = searchInput();
    if (!inp) return false;
    inp.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, v);
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }
  function chatRowsMatching(title) {
    // only rows in the "Conversas" section of the search results (not Contatos / Mensagens)
    const rows = [...document.querySelectorAll('#pane-side [role="row"], #pane-side [role="listitem"]')];
    const out = []; let section = '';
    for (const r of rows) {
      const s = r.querySelector('span[title]');
      if (!s) { section = norm(r.innerText); continue; }
      if (section && !/^conversas$/i.test(section) && !/^chats$/i.test(section)) continue;
      if (norm(s.getAttribute('title')) === title) out.push(s);
    }
    return out;
  }
  const lastRow = () => { const rs = document.querySelectorAll('#main [role="row"]'); return rs[rs.length - 1] || null; };
  const rowKey = (r) => r ? (r.querySelector('[data-id]')?.getAttribute('data-id') || r.innerText.slice(0, 80)) : '';
  function rowText(r) {
    const t = r && (r.querySelector('.copyable-text .selectable-text') || r.querySelector('.selectable-text'));
    return t ? readEditable(t) : '';
  }
  async function clearComposer() {
    const c = composer(); if (!c) return;
    c.focus();
    const sel = getSelection(); sel.removeAllRanges(); const rg = document.createRange(); rg.selectNodeContents(c); sel.addRange(rg);
    c.dispatchEvent(new InputEvent('beforeinput', { inputType: 'deleteContentBackward', bubbles: true, cancelable: true }));
    await sleep(300);
  }
  async function waitFor(fn, ms) { const end = Date.now() + ms; while (Date.now() < end) { const v = fn(); if (v) return v; await sleep(250); } return null; }

  // ---------- one job: open the exact chat, type the exact text, send once ----------
  async function sendOne(job) {
    const title = norm(job.chat_title);
    const text = norm(job.text);
    if (!title || /^contato sem nome/i.test(title)) return 'Contato sem nome salvo no WhatsApp: envie à mão.';
    if (!text) return 'Texto vazio.';

    if (!setSearch(title)) return 'Não achei a busca do WhatsApp Web.';
    await sleep(1800);
    let hits = chatRowsMatching(title);
    if (hits.length === 0) { await sleep(2500); hits = chatRowsMatching(title); }
    if (hits.length === 0) return `Conversa "${title}" não encontrada na busca.`;
    if (hits.length > 1) return `Mais de uma conversa chamada "${title}": não envio para não errar.`;

    fire(hits[0]);
    const opened = await waitFor(() => headerTitle() === title && composer(), 6000);
    if (!opened) return `Não consegui abrir a conversa "${title}" (título do topo: "${headerTitle() || 'nenhum'}").`;
    const aria = composer().getAttribute('aria-label') || '';
    if (/ para /.test(aria) && norm(aria.split(' para ').slice(1).join(' para ')) !== title) return `O campo de texto não é da conversa "${title}".`;
    if (composerText()) return 'Já havia texto digitado nessa conversa: não mexi.';

    const before = rowKey(lastRow());
    const c = composer(); c.focus();
    const dt = new DataTransfer(); dt.setData('text/plain', text);
    c.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    await sleep(700);
    if (flat(composerText()) !== flat(text)) { await clearComposer(); return 'O texto digitado não ficou igual ao aprovado: não enviei.'; }
    if (headerTitle() !== title) { await clearComposer(); return 'A conversa mudou antes do envio: não enviei.'; }

    const btn = document.querySelector('#main footer button[aria-label="Enviar"], #main footer button[aria-label="Send"]') ||
                document.querySelector('#main footer [data-icon="send"], #main footer [data-icon="wds-ic-send-filled"]')?.closest('button');
    if (!btn) { await clearComposer(); return 'Botão Enviar não encontrado: não enviei.'; }
    fire(btn);

    const gone = await waitFor(() => !composerText(), 6000);
    if (!gone) { await clearComposer(); return 'O WhatsApp não aceitou o envio (o texto ficou no campo).'; }
    // composer emptied: the message left. Look for it at the bottom for the log.
    const seen = await waitFor(() => { const r = lastRow(); return r && rowKey(r) !== before && flat(rowText(r)) === flat(text); }, 8000);
    return seen ? null : null; // sent either way once the composer emptied; never resend
  }


  // ---------- READER: new messages + phone numbers, straight from WhatsApp Web's memory ----------
  // Reads the in-page data store, so it never opens a chat and never marks anything as read.
  const READ_MS = 60000;
  let reading = false, lastRead = 0;
  const SKIP_TYPES = new Set(['e2e_notification', 'notification_template', 'gp2', 'protocol', 'ciphertext', 'call_log', 'notification', 'broadcast_notification']);
  const mmss = (s) => { s = Math.round(Number(s) || 0); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function store() {
    try { const W = (typeof unsafeWindow !== 'undefined' ? unsafeWindow : window); return W.require('WAWebCollections'); } catch (_) { return null; }
  }
  function msgOut(m) {
    const t = m.type;
    let body;
    if (t === 'chat') body = m.body || '';
    else if (t === 'ptt' || t === 'audio') body = '[áudio ' + mmss(m.duration) + ']';
    else if (t === 'image') body = '[imagem]' + (m.caption ? ' ' + m.caption : '');
    else if (t === 'video' || t === 'ptv') body = '[vídeo]' + (m.caption ? ' ' + m.caption : '');
    else if (t === 'document') body = '[documento] ' + (m.filename || m.caption || '');
    else if (t === 'revoked') body = '[mensagem apagada]';
    else if (t === 'sticker') body = '[figurinha]';
    else if (t === 'location') body = '[localização]';
    else if (t === 'vcard' || t === 'multi_vcard') body = '[contato]';
    else body = '[' + t + ']';
    return { wid: String(m.id._serialized || m.id), from_me: !!m.id.fromMe, t: m.t, type: t, body, secs: (t === 'ptt' || t === 'audio') ? Math.round(Number(m.duration) || 0) : null };
  }
  function chatInfo(C, c) {
    const ct = C.Contact.get(c.id);
    const pn = ct && ct.phoneNumber && ct.phoneNumber.user ? ct.phoneNumber.user : (c.id.server === 'c.us' ? c.id.user : '');
    return {
      key: c.id._serialized,
      title: norm(c.formattedTitle || (ct && (ct.name || ct.pushname)) || ''),
      phone: pn ? '+' + pn : '',
      lid: c.id._serialized,
      is_contact: !!(ct && (ct.isMyContact || ct.isAddressBookContact)),
      t: c.t || 0,
    };
  }
  async function readTick() {
    if (reading || busy || paused) return;
    if (Date.now() - lastRead < READ_MS) return;
    const C = store(); if (!C || !C.Chat) { show('leitura: sem acesso à memória do WhatsApp'); console.warn('[CreditSales] reader: no WAWebCollections', typeof unsafeWindow, typeof (typeof unsafeWindow !== 'undefined' ? unsafeWindow.require : undefined)); return; }
    reading = true; lastRead = Date.now();
    try {
      const seen = GM_getValue('seen3', null) || {};
      // a chat counts as a possible new lead if it has unread messages or got a message after the reader was first installed
      let start = GM_getValue('start', 0);
      if (!start) { start = Math.floor(Date.now() / 1000) - 6 * 3600; GM_setValue('start', start); }
      const chats = C.Chat.getModelsArray().filter((c) => c.id && !['g.us', 'broadcast', 'newsletter'].includes(c.id.server) && !(c.id.user === 'status'));
      const changed = chats.filter((c) => (c.t || 0) > (seen[c.id._serialized] || 0));
      console.log('[CreditSales] reader: chats', chats.length, 'changed', changed.length);
      if (!changed.length) return;
      const probe = changed.map((c) => ({ ...chatInfo(C, c), is_new: (c.unreadCount || 0) > 0 || (c.t || 0) > start }));
      const sel = await api({ action: 'reader_select', chats: probe });
      if (sel.status !== 200) { console.warn('[CreditSales] reader_select', sel.status, sel.error, sel.detail); return show('leitura: sem conexão (' + sel.status + ')'); }
      console.log('[CreditSales] reader: selected', (sel.keys || []).length);
      const want = new Set(sel.keys || []);
      const toSend = probe.filter((p) => want.has(p.key)).map((p) => {
        const c = C.Chat.get(p.key);
        const msgs = c ? c.msgs.getModelsArray().filter((m) => !SKIP_TYPES.has(m.type)).slice(-80).map(msgOut) : [];
        return { title: p.title, phone: p.phone, lid: p.lid, is_contact: p.is_contact, is_new: p.is_new, msgs };
      });
      let ok = true, drafting = 0, newIn = 0;
      for (let i = 0; i < toSend.length; i += 20) {
        const r = await api({ action: 'reader_ingest', chats: toSend.slice(i, i + 20) });
        if (r.status !== 200) { console.warn('[CreditSales] reader_ingest', r.status, r.error, r.detail); ok = false; break; }
        drafting += r.drafting || 0;
        (r.results || []).forEach((x) => { newIn += (x && x.new_in) || 0; });
      }
      if (ok) {
        // remember only up to the newest message actually sent: WhatsApp can bump chat.t a moment before the message lands in chat.msgs
        const sentMax = {};
        toSend.forEach((x) => { sentMax[x.lid] = Math.max(0, ...x.msgs.map((m) => m.t || 0)); });
        changed.forEach((c) => { const k = c.id._serialized; seen[k] = (k in sentMax) ? Math.min(c.t || 0, sentMax[k]) : (c.t || 0); });
        GM_setValue('seen3', seen);
        if (newIn) show('📥 ' + newIn + ' mensagem(ns) nova(s) de lead');
      }
    } catch (e) {
      show('leitura: ' + (e && e.message || e));
    } finally { reading = false; }
  }

  // ---------- AUDIO: voice notes -> text (Whisper on Cloudflare, called by the server) ----------
  // Takes the audio bytes from WhatsApp Web's own media download, the same one the page uses to play it.
  // Never opens the chat and never plays the audio, so the lead does not see it as listened.
  const AUDIO_MS = 60000;
  let transcribing = false, lastAudio = 0, audioDone = 0;
  async function audioBlob(wid) {
    const W = (typeof unsafeWindow !== 'undefined' ? unsafeWindow : window);
    const { Msg } = W.require('WAWebCollections');
    let msg = Msg.get(wid);
    if (!msg && Msg.getMessagesById) { try { msg = ((await Msg.getMessagesById([wid])) || {}).messages?.[0]; } catch (_) {} }
    if (!msg) return { err: 'mensagem fora da memória do WhatsApp Web' };
    if (!msg.mediaData || msg.mediaData.mediaStage === 'REUPLOADING') return { err: 'áudio sem mídia' };
    try { await msg.downloadMedia({ downloadEvenIfExpensive: true, rmrReason: 1, isUserInitiated: true }); } catch (e) { return { err: 'download: ' + (e && e.message || e) }; }
    const stage = String(msg.mediaData.mediaStage || '');
    if (stage.includes('ERROR') || stage === 'FETCHING') return { err: 'download: ' + stage };
    let blob = null;
    try { blob = W.require('WAWebMediaInMemoryBlobCache').InMemoryMediaBlobCache.get(msg.mediaObject && msg.mediaObject.filehash); } catch (_) {}
    if (!blob && msg.mediaObject && msg.mediaObject.mediaBlob) { try { blob = msg.mediaObject.mediaBlob.forceToBlob(); } catch (_) {} }
    if (!blob) return { err: 'áudio não ficou disponível' };
    return { blob, mime: msg.mimetype || 'audio/ogg' };
  }
  async function toB64(blob) {
    const u = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  }
  async function audioTick() {
    if (transcribing || reading || busy || paused) return;
    if (Date.now() - lastAudio < AUDIO_MS) return;
    lastAudio = Date.now(); transcribing = true;
    try {
      const todo = await api({ action: 'audio_todo' });
      if (todo.status !== 200 || !todo.ready) return; // server not set up yet (no Cloudflare key) or offline
      for (const it of (todo.items || [])) {
        if (busy || paused) break;
        const a = await audioBlob(it.wa_message_id);
        if (a.err) { console.warn('[CreditSales] audio', it.wa_message_id, a.err); await api({ action: 'audio_fail', wid: it.wa_message_id, reason: a.err }); continue; }
        if (a.blob.size > 5 * 1024 * 1024) { await api({ action: 'audio_fail', wid: it.wa_message_id, reason: 'áudio grande demais' }); continue; }
        const r = await api({ action: 'audio_transcribe', wid: it.wa_message_id, mime: a.mime, b64: await toB64(a.blob) }, 90000);
        if (r.status === 200 && r.ok) { audioDone++; show('🎤 ' + audioDone + ' áudio(s) transcrito(s)'); }
        else console.warn('[CreditSales] transcribe', it.wa_message_id, r.status, r.error, r.detail);
      }
    } catch (e) {
      console.warn('[CreditSales] audioTick', e);
    } finally { transcribing = false; }
  }

  async function tick() {
    if (paused || busy || transcribing) return show();
    if (!searchInput()) return show('aguardando o WhatsApp carregar');
    if (!GM_getValue('pw', '')) { askPassword(); if (!GM_getValue('pw', '')) return show('sem senha'); }
    if (composer() && composerText()) return show('alguém está digitando, espero');
    const now = Date.now();
    sentLog = sentLog.filter((t) => now - t < 3600000);
    if (now - lastSend < MIN_GAP_MS) return show();
    if (sentLog.length >= MAX_PER_HOUR) return show('limite de ' + MAX_PER_HOUR + '/hora');

    const r = await api({ action: 'claim' });
    if (r.status === 401) { GM_setValue('pw', ''); return show('senha errada'); }
    if (r.status !== 200) return show('sem conexão (' + (r.error || r.status) + ')');
    if (r.send_mode === 'off') return show('envio desligado no servidor');
    if (!r.job) return show('fila vazia');

    busy = true; show('enviando para ' + r.job.chat_title);
    let err = null;
    try { err = await sendOne(r.job); } catch (e) { err = 'Erro no enviador: ' + (e && e.message || e); }
    try { setSearch(''); } catch (_) {}
    lastSend = Date.now(); if (!err) sentLog.push(lastSend);
    const rep = await api({ action: 'report', id: r.job.id, ok: !err, error: err });
    busy = false;
    show((err ? '❌ ' + r.job.chat_title + ': ' + err : '✔ enviada para ' + r.job.chat_title) + (rep.result === 'ok' ? '' : ' (status não gravado)'));
  }

  show('iniciando');
  setTimeout(() => { mountBadge(); tick(); }, 8000);
  setInterval(tick, POLL_MS);
  setInterval(() => { if (GM_getValue('pw', '')) readTick().then(audioTick); }, 15000);
})();
