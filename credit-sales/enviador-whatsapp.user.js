// ==UserScript==
// @name         Credit Sales - enviador WhatsApp Web
// @namespace    https://weautomatetheworld.com/credit-sales/
// @version      1.8.2
// @downloadURL  https://enviador-whatsapp.watw-site.pages.dev/credit-sales/enviador-whatsapp.user.js
// @updateURL    https://enviador-whatsapp.watw-site.pages.dev/credit-sales/enviador-whatsapp.user.js
// @description  Envia no WhatsApp Web somente as respostas que a Ana aprovou na página /credit-sales/ (uma por aprovação, nunca reenvia) e manda o áudio de saudação da Gabi quando aprovado junto ou sozinho ~10 s depois da frase do anúncio de um contato novo, e lê as mensagens novas dos leads (com os áudios transcritos), sem abrir nem marcar conversas como lidas.
// @match        https://web.whatsapp.com/*
// @match        https://weautomatetheworld.com/credit-sales/conversas/*
// @match        https://www.weautomatetheworld.com/credit-sales/conversas/*
// @match        https://*.watw-site.pages.dev/credit-sales/conversas/*
// @match        https://watw-site.pages.dev/credit-sales/conversas/*
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_addValueChangeListener
// @grant        GM_notification
// @grant        unsafeWindow
// @connect      olxwhjfcyfljqqjhpiaa.supabase.co
// @run-at       document-idle
// @noframes
// @sandbox      JavaScript
// ==/UserScript==

(function () {
  'use strict';

  // v1.7.3: on the /credit-sales/conversas/ page this script does ONE thing: when Ana sends a live recording (🎙) the page posts a
  // "nudge" and this passes it to the WhatsApp Web tab (same Chrome, shared Tampermonkey storage) so the queue is read at once.
  // The audio itself never goes through here: it travels page -> server -> WhatsApp tab like every other message.
  if (location.hostname !== 'web.whatsapp.com') {
    window.addEventListener('message', (e) => {
      if (e.source !== window || !e.data || typeof e.data.csNudge !== 'number') return;
      GM_setValue('nudge', Date.now());
    });
    return;
  }

  const API = 'https://olxwhjfcyfljqqjhpiaa.supabase.co/functions/v1/wa-sender';
  const VERSION = typeof GM_info !== 'undefined' ? GM_info.script.version : '1.8.2';
  const POLL_MS = 3000;           // checks the queue every 3 s
  const MIN_GAP_MS = 2000;        // 2 s between two sends ("digitando…" already takes a few seconds)
  const AFTER_AUDIO_MS = [3000, 3000]; // the text that follows a greeting audio goes 3 s later
  // v1.8.0: Chrome slows the timers of a hidden tab down to one per minute. A small worker keeps the time; if WhatsApp blocks it, the normal timer is used.
  let clock = null, clockId = 0; const clockCb = new Map();
  try {
    clock = new Worker(URL.createObjectURL(new Blob(['onmessage=(e)=>setTimeout(()=>postMessage(e.data.id),e.data.ms)'], { type: 'text/javascript' })));
    clock.onmessage = (e) => { const f = clockCb.get(e.data); clockCb.delete(e.data); if (f) f(); };
    clock.onerror = () => { clock = null; };
  } catch (_) { clock = null; }
  const later = (f, ms) => {
    let done = false; const id = ++clockId;
    const go = () => { if (done) return; done = true; clockCb.delete(id); f(); };
    setTimeout(go, ms);
    if (clock) { clockCb.set(id, go); try { clock.postMessage({ id, ms }); } catch (_) {} }
  };
  const every = (f, ms) => { const loop = () => { try { f(); } catch (e) { console.warn('[CreditSales]', e); } later(loop, ms); }; later(loop, ms); };
  const sleep = (ms) => new Promise((r) => later(r, ms));
  const norm = (s) => String(s || '').normalize('NFC').replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+$/g, '')).join('\n').trim();
  const flat = (s) => norm(s).replace(/\s+/g, ' ');
  // WhatsApp formatting marks (*bold*, _italic_, ~strike~): the composer or the sent row may show the text with the marks consumed or kept, so compare without them
  // list markers at line start ("- ", "* ", "• ", "1. ") are consumed by the composer when it builds a list, so ignore them on both sides
  const noList = (s) => norm(s).replace(/^[ \t]*(?:[-*•–]|\d{1,2}[.)])[ \t]+/gm, '');
  const noMarks = (s) => flat(noList(s)).replace(/[*_~]/g, '').replace(/\s+/g, ' ').trim();
  // v1.8.0: what must match is what the lead reads: every letter and number, in order. Emoji, list markers, spaces and quotes may be redrawn by WhatsApp.
  const core = (s) => norm(s).normalize('NFKC').replace(/^[ \t]*\d{1,2}[ \t]*[.)\-–][ \t]+/gm, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const sameText = (a, b) => noMarks(a) === noMarks(b) || (core(b).length > 0 && core(a) === core(b));

  let paused = GM_getValue('paused', false);
  let busy = false;
  let lastSend = 0;
  let lastNote = '';
  let gap = MIN_GAP_MS;

  // ---------- small status badge ----------
  const badge = document.createElement('div');
  badge.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99999;font:12px/1.3 system-ui,sans-serif;padding:6px 10px;border-radius:8px;color:#fff;cursor:pointer;max-width:340px;box-shadow:0 2px 8px rgba(0,0,0,.4)';
  badge.title = 'Clique para pausar ou ligar o enviador';
  badge.addEventListener('click', () => { paused = !paused; GM_setValue('paused', paused); show(); });
  function show(extra) {
    if (extra !== undefined) lastNote = extra;
    badge.style.background = paused ? '#8a6d00' : (busy ? '#1f6feb' : '#1a7f37');
    badge.textContent = (paused ? '⏸ Enviador pausado' : (busy ? '⏳ Enviador enviando…' : '✅ Enviador ligado')) + ' v' + VERSION + (lastNote ? ' · ' + lastNote : '');
  }
  const mountBadge = () => { if (!document.body.contains(badge)) document.body.appendChild(badge); };
  setInterval(() => { mountBadge(); mountPanel(); }, 3000);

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
        data: JSON.stringify({ ...body, v: VERSION, password: GM_getValue('pw', '') }), timeout: timeout || 20000,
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
    // WhatsApp turns "- item" / "1. item" lines into real lists (<li>, no <p>): read those blocks too, as lines
    const paras = [...root.querySelectorAll('p, li')].filter((b) => !b.querySelector('p, li'));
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

  // ---------- v1.8.0: which chat is really open ----------
  // WhatsApp's own id of the open chat. The header text alone gave false alarms ("a conversa mudou") with emoji names and late redraws.
  let openedId = '';
  function activeChat() { try { const C = store(); return (C && C.Chat && ((C.Chat.getActive && C.Chat.getActive()) || C.Chat.getModelsArray().find((c) => c.active))) || null; } catch (_) { return null; } }
  const activeId = () => { const a = activeChat(); return (a && a.id && String(a.id._serialized || '')) || ''; };
  const stillHere = (title) => { const id = activeId(); return id && openedId ? id === openedId : headerTitle() === title; };
  const isOpenChat = (chat, title) => !!chat && (norm(chat.formattedTitle) === title || (!!openedId && String(chat.id && chat.id._serialized) === openedId));

  // ---------- v1.8.0: "digitando…" / "gravando áudio…" ----------
  // Only a signal for the lead's screen: any failure here is ignored and never stops a send.
  async function presence(chatOrRef, state) {
    try {
      const C = store(); const chat = typeof chatOrRef === 'string' ? (C && C.Chat && C.Chat.get(chatOrRef)) : chatOrRef;
      if (!chat || !chat.id) return false;
      const B = req(['WAWebChatStateBridge'], (m) => (m.sendChatStateComposing ? m : (m.default && m.default.sendChatStateComposing ? m.default : null)));
      if (!B) return false;
      const P = req(['WAWebPresenceChatAction'], (m) => (m.sendPresenceAvailable ? m : null));
      if (P && state !== 'paused') { try { await withTimeout(Promise.resolve(P.sendPresenceAvailable()), 1500, 'presença'); } catch (_) {} }
      const f = state === 'recording' ? B.sendChatStateRecording : state === 'paused' ? B.sendChatStatePaused : B.sendChatStateComposing;
      await withTimeout(Promise.resolve(f(chat.id)), 1500, 'digitando');
      return true;
    } catch (_) { return false; }
  }
  const typingMs = (t) => Math.min(6000, 1500 + t.length * 22);   // short text about 2 s, long text 6 s at most
  async function showing(chat, state, ms) { await presence(chat, state); for (let left = ms; left > 0; left -= 3000) { await sleep(Math.min(3000, left)); if (left > 3000) await presence(chat, state); } }
  // messages due in the next seconds: the lead already sees "digitando…" while it waits its turn
  const soonAt = {};
  function showSoon(list) {
    for (const x of (Array.isArray(list) ? list : []).slice(0, 4)) {
      if (!x.chat_ref || Date.now() - (soonAt[x.chat_ref] || 0) < 4000) continue;
      soonAt[x.chat_ref] = Date.now(); presence(x.chat_ref, x.kind === 'audio' ? 'recording' : 'composing');
    }
  }

  // the contact as shown on screen: the lead's title, WhatsApp's name for this chat, or exactly this chat's phone number
  const phoneOf = (chat) => String((chat && chat.contact && chat.contact.phoneNumber && chat.contact.phoneNumber.user) || (chat && chat.id && chat.id.server === 'c.us' && chat.id.user) || '');
  function sameContact(shown, chat, title) {
    const s = norm(shown);
    if (!s || !chat) return false;
    if (s === title || s === norm(chat.formattedTitle)) return true;
    const p = phoneOf(chat);
    return !!p && /^\+[\d\s()-]+$/.test(s) && s.replace(/\D/g, '') === p;
  }

  // ---------- open the exact chat (one match in Conversas, header must match) ----------
  // opens the chat straight from WhatsApp Web's memory (no search); null if it could not
  async function openByRef(ref, title) {
    try {
      const C = store(); const chat = ref && C && C.Chat && C.Chat.get(ref);
      if (!chat) return false;
      const Cmd = req(['WAWebCmd'], (m) => m.Cmd || (m.default && m.default.Cmd) || null);
      if (!Cmd) return false;
      if (typeof Cmd.openChatBottom === 'function') { try { await Cmd.openChatBottom({ chat }); } catch (_) { await Cmd.openChatBottom(chat); } }
      else if (typeof Cmd.openChatAt === 'function') await Cmd.openChatAt(chat);
      else return false;
      // names made only of emoji show as images in the header, so also accept WhatsApp's own active chat id
      const activeIs = () => { try { const a = C.Chat.getActive && C.Chat.getActive(); return !!(a && a.id && a.id._serialized === ref); } catch (_) { return false; } };
      const own = String((chat.id && chat.id._serialized) || ref);
      const ok = !!(await waitFor(() => (activeIs() || activeId() === own) && composer(), 6000)) || (!activeId() && headerTitle() === title && !!composer());
      if (ok) { openedId = activeId(); await sleep(250); }
      return ok;
    } catch (e) { console.warn('[CreditSales] openByRef', e); return false; }
  }
  // ---------- v1.8.1: the one group the sender may write to (call bookings and reminders) ----------
  const AGENDA = 'Agenda - Ligações';
  const groupKey = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  async function openAgenda() {
    const C = store(); if (!C || !C.Chat) return 'Grupo da agenda: não consegui ler a lista de conversas.';
    const groups = C.Chat.getModelsArray().filter((c) => c.id && c.id.server === 'g.us');
    const nameOf = (c) => String(c.formattedTitle || c.name || (c.groupMetadata && c.groupMetadata.subject) || '');
    const hits = groups.filter((c) => groupKey(nameOf(c)) === groupKey(AGENDA));
    if (hits.length !== 1) {
      const near = groups.map(nameOf).filter((n) => /agenda|liga/i.test(n)).join(' | ');
      return `Grupo "${AGENDA}": ${hits.length} encontrados${near ? ` (parecidos: ${near})` : ''}: não envio.`;
    }
    const ref = hits[0].id._serialized;
    if (!(await openByRef(ref, norm(nameOf(hits[0]))))) return `Não consegui abrir a conversa "${AGENDA}".`;
    if (activeId() !== ref) return `A conversa aberta não confere com o grupo "${AGENDA}".`;
    if (composerText()) return 'Já havia texto digitado nessa conversa: não mexi.';
    return null;
  }
  async function openChat(title, ref) {
    openedId = '';
    if (title === AGENDA) return await openAgenda();
    if (!title || /^contato sem nome/i.test(title)) return 'Contato sem nome salvo no WhatsApp: envie à mão.';
    if (ref && await openByRef(ref, title)) {
      // v1.8.2: the chat was opened by WhatsApp's own id. A saved contact may show a name while the lead has only the number (or the other way round),
      // so the field may name the contact by either; it also gets a few seconds to redraw after the chat changes.
      const chat = activeChat();
      const forWhom = () => { const c = composer(); const a = (c && c.getAttribute('aria-label')) || ''; return / para /.test(a) ? a.split(' para ').slice(1).join(' para ') : null; };
      if (chat && sameContact(headerTitle(), chat, title)) {
        if (!(await waitFor(() => forWhom() === null || sameContact(forWhom(), chat, title), 4000))) return `O campo de texto não é da conversa "${title}" (o campo diz: "${forWhom()}").`;
        if (openedId && activeId() !== openedId) return 'A conversa mudou antes do envio: não enviei.';
      }
      if (composerText()) return 'Já havia texto digitado nessa conversa: não mexi.';
      return null;
    }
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
    openedId = activeId();
    if (composerText()) return 'Já havia texto digitado nessa conversa: não mexi.';
    return null;
  }

  // ---------- v1.8.0: puts the text in the field and waits until it is really the approved text ----------
  // Way 1: paste the whole text. Way 2: line by line. Both are checked letter by letter; the second only runs after the field is empty again.
  async function typeText(text) {
    const ok = () => sameText(composerText(), text);
    const focusEnd = () => { const c = composer(); if (c) c.focus(); return c; };
    let c = focusEnd(); if (!c) return false;
    const dt = new DataTransfer(); dt.setData('text/plain', text);
    c.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    if (await waitFor(ok, 3000)) return true;
    console.warn('[CreditSales] texto colado saiu diferente', composerText().length, text.length);
    await clearComposer();
    if (await waitFor(() => !composerText(), 1500) === null) return false;
    c = focusEnd(); if (!c) return false;
    const lines = text.split('\n');
    for (let i = 0; i < lines.length; i++) {
      if (i) c.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertLineBreak', bubbles: true, cancelable: true }));
      if (lines[i]) document.execCommand('insertText', false, lines[i]);
      await sleep(40);
    }
    if (await waitFor(ok, 2500)) return true;
    await clearComposer();
    return false;
  }
  // Way 3: the field did not take the text, nothing was sent. Uses WhatsApp Web's own send function for this exact chat, once, and checks that it showed up.
  async function sendFromMemory(chat, title, text, job) {
    const fail = 'O texto digitado não ficou igual ao aprovado: não enviei.';
    if (composerText()) return fail;
    const send = req(['WAWebSendTextMsgChatAction'], (m) => m.sendTextMsgToChat || (m.default && m.default.sendTextMsgToChat));
    if (!send || !isOpenChat(chat, title) || job.dead) return fail;
    const beforeIds = new Set(chat.msgs.getModelsArray().map((m) => String(m.id._serialized || m.id)));
    try { const p = send(chat, text, {}); if (p && p.catch) p.catch((e) => console.warn('[CreditSales] sendTextMsgToChat', e)); }
    catch (e) { console.warn('[CreditSales] sendTextMsgToChat', e); }
    const msg = await waitFor(() => chat.msgs.getModelsArray().slice(-6).find((m) => m.id && m.id.fromMe && !beforeIds.has(String(m.id._serialized || m.id)) && sameText(m.body, text)), 10000);
    presence(chat, 'paused');
    return msg ? null : 'Sem confirmação do envio. Confira no WhatsApp antes de mandar de novo.'; // never tried again by itself
  }

  // ---------- one job: open the exact chat, type the exact text, send once ----------
  async function sendOne(job) {
    const title = norm(job.chat_title);
    const text = norm(job.text);
    if (!text) return 'Texto vazio.';
    const no = await openChat(title, job.chat_ref);
    if (no) return no;

    const chat = activeChat();
    await showing(chat, 'composing', typingMs(text));
    if (job.dead) return 'Demorou demais: não enviei.';
    if (!stillHere(title)) return 'A conversa mudou antes do envio: não enviei.';
    if (composerText()) return 'Alguém começou a digitar nessa conversa: não enviei.';

    const before = rowKey(lastRow());
    if (!(await typeText(text))) return await sendFromMemory(chat, title, text, job);
    if (job.dead || !stillHere(title)) { await clearComposer(); return 'A conversa mudou antes do envio: não enviei.'; }

    const btn = document.querySelector('#main footer button[aria-label="Enviar"], #main footer button[aria-label="Send"]') ||
                document.querySelector('#main footer [data-icon="send"], #main footer [data-icon="wds-ic-send-filled"]')?.closest('button');
    if (!btn) { await clearComposer(); return 'Botão Enviar não encontrado: não enviei.'; }
    fire(btn);

    const gone = await waitFor(() => !composerText(), 6000);
    if (!gone) { await clearComposer(); return 'O WhatsApp não aceitou o envio (o texto ficou no campo).'; }
    // composer emptied: the message left. Look for it at the bottom for the log.
    const seen = await waitFor(() => { const r = lastRow(); return r && rowKey(r) !== before && sameText(rowText(r), text); }, 5000);
    presence(chat, 'paused');
    return seen ? null : null; // sent either way once the composer emptied; never resend
  }


  // ---------- GREETING AUDIO: the voice note approved together with a new lead's first reply ----------
  // Sent with WhatsApp Web's own media pipeline as a voice note (PTT), the same path as a recorded audio.
  // The bytes come from the server (private), cached here by their SHA-256.
  const W_ = () => (typeof unsafeWindow !== 'undefined' ? unsafeWindow : window);
  function req(names, pick) {
    for (const n of names) { try { const m = W_().require(n); const v = pick(m); if (v) return v; } catch (_) {} }
    return null;
  }
  async function mediaAsset(key) {
    if (String(key).indexOf('rec-') === 0) { // live recording from the page: used once, never kept in Tampermonkey storage
      const r = await api({ action: 'media', key }, 60000);
      if (r.status !== 200 || !r.b64) return { err: 'não consegui baixar a gravação do servidor (' + (r.error || r.status) + ')' };
      return { key, mime: r.mime, seconds: r.seconds, waveform: r.waveform, sha256: r.sha256, b64: r.b64 };
    }
    const cached = GM_getValue('media:' + key, null);
    const head = await api({ action: 'media', key, sha_only: true });
    if (head.status !== 200) return { err: 'áudio não encontrado no servidor (' + (head.error || head.status) + ')' };
    if (cached && cached.sha256 === head.sha256) return cached;
    const a = await api({ action: 'media', key }, 60000);
    if (a.status !== 200 || !a.b64) return { err: 'não consegui baixar o áudio do servidor' };
    const keep = { key, mime: a.mime, seconds: a.seconds, waveform: a.waveform, sha256: a.sha256, b64: a.b64 };
    GM_setValue('media:' + key, keep);
    return keep;
  }
  async function withTimeout(p, ms, what) {
    let t; const to = new Promise((_, rej) => { t = setTimeout(() => rej(new Error(what + ': demorou demais')), ms); });
    try { return await Promise.race([p, to]); } finally { clearTimeout(t); }
  }
  // moto video (private storage, short-lived link from the server): downloaded once, sent as a normal video
  function fetchBytes(url, timeout) {
    return new Promise((resolve) => {
      GM_xmlhttpRequest({
        method: 'GET', url, responseType: 'arraybuffer', timeout: timeout || 90000,
        onload: (r) => resolve(r.status === 200 && r.response ? { buf: r.response } : { err: 'download ' + r.status }),
        onerror: () => resolve({ err: 'download: rede' }),
        ontimeout: () => resolve({ err: 'download: demorou demais' }),
      });
    });
  }
  async function sendVideo(job) {
    const title = norm(job.chat_title);
    if (!job.video_url) return 'Vídeo "' + (job.video_name || job.media_key) + '" não encontrado na pasta motos: não enviado.';
    const W = W_();
    const C = store();
    const OpaqueData = req(['WAWebMediaOpaqueData'], (m) => (m.default && m.default.createFromData ? m.default : (m.createFromData ? m : null)));
    const prepRawMedia = req(['WAWebPrepRawMedia', 'WAWebMediaPrep'], (m) => m.prepRawMedia);
    if (!C || !C.Chat || !OpaqueData || !prepRawMedia) return 'Não achei as peças de mídia do WhatsApp Web (versão nova?). Vídeo não enviado.';
    const dl = await fetchBytes(job.video_url);
    if (dl.err) return 'Não consegui baixar o vídeo (' + dl.err + '): não enviado.';

    const no = await openChat(title, job.chat_ref);
    if (no) return no;
    const chat = activeChat();
    if (!isOpenChat(chat, title)) return 'A conversa aberta não confere com "' + title + '": vídeo não enviado.';
    await sleep(1000);
    if (job.dead || !stillHere(title)) return 'A conversa mudou antes do envio: vídeo não enviado.';
    if (composer() && composerText()) return 'Alguém começou a digitar nessa conversa: vídeo não enviado.';

    const mime = 'video/mp4';
    const file = new W.File([new W.Uint8Array(dl.buf)], job.video_name || 'moto.mp4', { type: mime });
    const beforeIds = new Set(chat.msgs.getModelsArray().map((m) => String(m.id._serialized || m.id)));
    try {
      const od = await OpaqueData.createFromData(file, mime);
      const mp = prepRawMedia(od, {});
      await withTimeout(mp.waitForPrep(), 90000, 'preparar o vídeo');
      if (job.dead) return 'Demorou demais: vídeo não enviado.';
      const sent = mp.sendToChat.length === 1 ? mp.sendToChat({ chat, options: {} }) : mp.sendToChat(chat, {});
      if (sent && sent.catch) sent.catch((e) => console.warn('[CreditSales] sendToChat video', e));
    } catch (e) {
      return 'O WhatsApp não aceitou o vídeo: ' + (e && e.message || e);
    }
    const msg = await waitFor(() => chat.msgs.getModelsArray().slice(-6).find((m) => m.id && m.id.fromMe && !beforeIds.has(String(m.id._serialized || m.id)) && (m.type === 'video' || m.type === 'document')), 30000);
    if (!msg) return 'O vídeo não apareceu na conversa: não foi enviado.';
    await waitFor(() => (msg.ack || 0) >= 1, 120000);
    return null;
  }
  // v1.7.6: an audio without stored waveform went out as a flat line in the chat (32 of the answer audios and every live recording).
  // WhatsApp Web only draws the bars when it is given the waveform, so it is computed here from the audio itself:
  // 64 bars, 1..100 (same shape as the stored ones), plus the real duration.
  async function waveformOf(bytes) {
    try {
      const W = W_();
      const AC = W.AudioContext || W.webkitAudioContext;
      const ctx = new AC();
      let buf;
      try { buf = await withTimeout(ctx.decodeAudioData(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)), 15000, 'decodificar o áudio'); } finally { try { ctx.close(); } catch (_) {} }
      const ch = buf.getChannelData(0), n = 64, step = Math.max(1, Math.floor(ch.length / n)), vals = [];
      let mx = 0;
      for (let i = 0; i < n; i++) {
        let sum = 0, cnt = 0;
        for (let j = i * step; j < Math.min(ch.length, (i + 1) * step); j += 4) { sum += Math.abs(ch[j]); cnt++; }
        const v = cnt ? sum / cnt : 0; vals.push(v); if (v > mx) mx = v;
      }
      if (!(mx > 0)) return null;
      return { seconds: Math.max(1, Math.round(buf.duration)), waveform: vals.map((v) => Math.max(1, Math.min(100, Math.round(100 * v / mx)))) };
    } catch (e) { console.warn('[CreditSales] waveform', e); return null; }
  }
  async function sendAudio(job) {
    const title = norm(job.chat_title);
    const a = await mediaAsset(job.media_key);
    if (a.err) return a.err;
    const W = W_();
    const C = store();
    const OpaqueData = req(['WAWebMediaOpaqueData'], (m) => (m.default && m.default.createFromData ? m.default : (m.createFromData ? m : null)));
    const prepRawMedia = req(['WAWebPrepRawMedia', 'WAWebMediaPrep'], (m) => m.prepRawMedia);
    if (!C || !C.Chat || !OpaqueData || !prepRawMedia) return 'Não achei as peças de áudio do WhatsApp Web (versão nova?). Áudio não enviado; o texto segue normal.';

    const no = await openChat(title, job.chat_ref);
    if (no) return no;
    const chat = activeChat();
    if (!isOpenChat(chat, title)) return 'A conversa aberta não confere com "' + title + '": áudio não enviado.';

    // a short human pause before the voice note goes
    await showing(chat, 'recording', Math.min(5000, 2000 + 100 * (Number(a.seconds) || 0)));
    if (job.dead || !stillHere(title)) return 'A conversa mudou antes do envio: áudio não enviado.';
    if (composer() && composerText()) return 'Alguém começou a digitar nessa conversa: áudio não enviado.';

    const bin = atob(a.b64);
    const bytes = new W.Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const mime = 'audio/ogg; codecs=opus';
    const file = new W.File([bytes], String(job.media_key).indexOf('rec-') === 0 ? 'gravacao.ogg' : 'saudacao.ogg', { type: mime });
    const beforeIds = new Set(chat.msgs.getModelsArray().map((m) => String(m.id._serialized || m.id)));
    const opts = { isPtt: true };
    let wf = Array.isArray(a.waveform) && a.waveform.length && a.seconds ? { seconds: a.seconds, waveform: a.waveform } : null;
    if (!wf) wf = await waveformOf(bytes);
    if (wf) opts.precomputedFields = { duration: Math.round(wf.seconds), waveform: W.Uint8Array.from(wf.waveform) };
    try {
      const od = await OpaqueData.createFromData(file, mime);
      const mp = prepRawMedia(od, opts);
      await withTimeout(mp.waitForPrep(), 45000, 'preparar o áudio');
      if (job.dead) return 'Demorou demais: áudio não enviado.';
      const sent = mp.sendToChat.length === 1 ? mp.sendToChat({ chat, options: {} }) : mp.sendToChat(chat, {});
      if (sent && sent.catch) sent.catch((e) => console.warn('[CreditSales] sendToChat', e));
    } catch (e) {
      return 'O WhatsApp não aceitou o áudio: ' + (e && e.message || e);
    }
    // the voice note must show up in the chat; after that WhatsApp delivers it on its own (never resend)
    const msg = await waitFor(() => chat.msgs.getModelsArray().slice(-6).find((m) => m.id && m.id.fromMe && !beforeIds.has(String(m.id._serialized || m.id)) && (m.type === 'ptt' || m.type === 'audio')), 20000);
    if (!msg) return 'O áudio não apareceu na conversa: não foi enviado.';
    await waitFor(() => (msg.ack || 0) >= 1, 45000);
    if (msg.type !== 'ptt') console.warn('[CreditSales] greeting went as a normal audio file, not a voice note');
    return null;
  }

  // ---------- READER: new messages + phone numbers, straight from WhatsApp Web's memory ----------
  // Reads the in-page data store, so it never opens a chat and never marks anything as read.
  // v1.6.4: the local check is free (WhatsApp's own memory, no network), so it runs every 5 s. The server is called ONLY for chats
  // whose last-message time changed (new lead message, Ana's own send, rename). Safety net: every FULL_MS (and at start) all chats
  // are checked once (ALL of them, no time window): only {key, title, t} goes up and the server answers which ones differ from what it
  // stored (check:1), so a night offline or a missed event is fully recovered and an in-sync chat costs nothing. A renamed chat counts as changed.
  const READ_MS = 4000;
  const FULL_MS = 10 * 60 * 1000, FULL_MAX = 2000, PROBE_BATCH = 500;
  let reading = false, lastRead = 0, lastFull = 0, lastActive = Date.now();
  const miss = {}, titles = {}; // per-chat: tries while a message is not loaded yet / last seen title (rename detection)
  const touch = () => { lastActive = Date.now(); }; // "hot" conversation: the send queue is polled faster for a while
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
      const full = Date.now() - lastFull > FULL_MS;
      const renamed = (c) => { const k = c.id._serialized; const t = norm(c.formattedTitle || ''); const prev = titles[k]; titles[k] = t; return prev !== undefined && prev !== t && t !== ''; };
      let changed = chats.filter((c) => (c.t || 0) > (seen[c.id._serialized] || 0) || renamed(c));
      const have = new Set(changed.map((c) => c.id._serialized));
      if (full) {
        // every other chat, newest first, goes up as a light check against the server's stored last message (no cap by age)
        chats.forEach((c) => { if (!(c.id._serialized in titles)) titles[c.id._serialized] = norm(c.formattedTitle || ''); });
        const extra = chats.filter((c) => (c.t || 0) > 0 && !have.has(c.id._serialized)).sort((a, b) => (b.t || 0) - (a.t || 0)).slice(0, FULL_MAX);
        changed = changed.concat(extra);
      }
      if (!changed.length) { if (full) lastFull = Date.now(); return; }
      console.log('[CreditSales] reader: chats', chats.length, 'changed', changed.length, full ? '(full pass)' : '');
      const probe = changed.map((c) => ({ ...chatInfo(C, c), is_new: (c.unreadCount || 0) > 0 || (c.t || 0) > start, check: full ? 1 : 0 }));
      const keys = [];
      for (let i = 0; i < probe.length; i += PROBE_BATCH) {
        const sel = await api({ action: 'reader_select', chats: probe.slice(i, i + PROBE_BATCH) });
        if (sel.status !== 200) { lastRead = Date.now() + 26000; console.warn('[CreditSales] reader_select', sel.status, sel.error, sel.detail); return show('leitura: sem conexão (' + sel.status + ')'); }
        (sel.keys || []).forEach((k) => keys.push(k));
      }
      console.log('[CreditSales] reader: selected', keys.length);
      const want = new Set(keys);
      const toSend = probe.filter((p) => want.has(p.key)).map((p) => {
        const c = C.Chat.get(p.key);
        const msgs = c ? c.msgs.getModelsArray().filter((m) => !SKIP_TYPES.has(m.type)).slice(-80).map(msgOut) : [];
        return { title: p.title, phone: p.phone, lid: p.lid, is_contact: p.is_contact, is_new: p.is_new, msgs };
      });
      let ok = true, drafting = 0, newIn = 0;
      for (let i = 0; i < toSend.length; i += 20) {
        const r = await api({ action: 'reader_ingest', chats: toSend.slice(i, i + 20) });
        if (r.status !== 200) { lastRead = Date.now() + 26000; console.warn('[CreditSales] reader_ingest', r.status, r.error, r.detail); ok = false; break; }
        drafting += r.drafting || 0;
        (r.results || []).forEach((x) => { newIn += (x && x.new_in) || 0; });
      }
      if (ok) {
        // remember only up to the newest message actually sent: WhatsApp can bump chat.t a moment before the message lands in chat.msgs
        const sentMax = {};
        toSend.forEach((x) => { sentMax[x.lid] = Math.max(0, ...x.msgs.map((m) => m.t || 0)); });
        changed.forEach((c) => {
          const k = c.id._serialized, ct = c.t || 0;
          if (!(k in sentMax) || sentMax[k] >= ct) { seen[k] = ct; delete miss[k]; return; }
          // the newest message is not in WhatsApp's memory yet: retry a few times, then wait for the next 10 min pass instead of hammering
          miss[k] = (miss[k] || 0) + 1;
          seen[k] = miss[k] >= 3 ? ct : Math.min(ct, sentMax[k]);
          if (miss[k] >= 3) delete miss[k];
        });
        GM_setValue('seen3', seen);
        if (full) lastFull = Date.now();
        if (newIn) { touch(); show('📥 ' + newIn + ' mensagem(ns) nova(s) de lead'); }
      }
    } catch (e) {
      lastRead = Date.now() + 26000;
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

  // ---------- DOCUMENTO: foto do documento (CNH/RG) para a proposta ----------
  // So quando existe um job de proposta aberto para o lead (credit_jobs, status coletando/ficha, sem documento): baixa a imagem mais recente
  // pelo mesmo download do WhatsApp Web (sem abrir a conversa) e sobe para um bucket PRIVADO temporario no Supabase (apagado 10 min apos o Pix).
  // Nada fica em log; so o caminho no job.
  const CJ = 'https://olxwhjfcyfljqqjhpiaa.supabase.co/functions/v1/credit-jobs';
  function cj(body, timeout) {
    return new Promise((resolve) => GM_xmlhttpRequest({
      method: 'POST', url: CJ, headers: { 'Content-Type': 'application/json' },
      data: JSON.stringify({ ...body, password: GM_getValue('pw', '') }), timeout: timeout || 30000,
      onload: (r) => { let j = {}; try { j = JSON.parse(r.responseText); } catch (_) {} resolve({ status: r.status, ...j }); },
      onerror: () => resolve({ status: 0 }), ontimeout: () => resolve({ status: 0 }),
    }));
  }
  let docBusy = false, lastDoc = 0;
  // Checks that the document photo is readable: size in pixels and sharpness (variance of the Laplacian on a gray copy at most 800 px wide).
  async function fotoNitida(blob) {
    try {
      const bmp = await createImageBitmap(blob);
      const lado = Math.min(bmp.width, bmp.height);
      if (lado < 300) return { ok: false, motivo: 'pequena' };
      const k = Math.min(1, 800 / Math.max(bmp.width, bmp.height));
      const w = Math.max(8, Math.round(bmp.width * k)), h = Math.max(8, Math.round(bmp.height * k));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bmp, 0, 0, w, h);
      const d = x.getImageData(0, 0, w, h).data;
      const g = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
      let n = 0, sum = 0, sq = 0;
      for (let yy = 1; yy < h - 1; yy++) for (let xx = 1; xx < w - 1; xx++) {
        const i = yy * w + xx, l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w];
        n++; sum += l; sq += l * l;
      }
      const v = sq / n - (sum / n) * (sum / n);
      return { ok: v >= 8, motivo: v >= 8 ? '' : 'borrada', v: Math.round(v) };
    } catch (_) { return { ok: true, motivo: '' }; }
  }
  async function docTick() {
    if (docBusy || transcribing || reading || busy || paused) return;
    if (Date.now() - lastDoc < 20000) return;
    lastDoc = Date.now(); docBusy = true;
    try {
      const todo = await cj({ action: 'doc_todo' });
      for (const it of (todo.items || [])) {
        const a = await audioBlob(it.wa_message_id);
        if (a.err || !a.blob || a.blob.size > 6 * 1024 * 1024) { await cj({ action: 'doc_fail', lead_id: it.lead_id }); continue; }
        const q = await fotoNitida(a.blob);
        // never blocks the job: a weak photo still goes up, only flagged for Ana
        const mime = String(a.blob.type || (a.mime || '')).startsWith('image/') ? (a.blob.type || a.mime) : 'image/jpeg';
        const r = await cj({ action: 'doc_put', lead_id: it.lead_id, mime, b64: await toB64(a.blob) }, 90000);
        if (r.status === 200 && r.ok) show('documento recebido'); else await cj({ action: 'doc_fail', lead_id: it.lead_id });
      }
    } catch (e) { console.warn('[CreditSales] docTick', e); } finally { docBusy = false; }
  }

  let claiming = false, fastUntil = 0, typed = { t: '', at: 0 };
  async function tick() {
    const autoDue = Date.now() < autoUntil;
    const urgent = Date.now() < fastUntil; // a recording was just sent from the page: do not wait for the transcription cycle
    if (paused || busy || claiming) return show(); // v1.8.0: transcribing (network only) no longer holds the replies
    if (!searchInput()) return show('aguardando o WhatsApp carregar');
    if (!GM_getValue('pw', '')) { askPassword(); if (!GM_getValue('pw', '')) return show('sem senha'); }
    // someone is typing: wait. But a text left there untouched for 40 s no longer holds every other lead (WhatsApp keeps it as a draft of that chat)
    const half = composer() ? composerText() : '';
    if (!half) typed = { t: '', at: 0 };
    else {
      if (half !== typed.t) typed = { t: half, at: Date.now() };
      if (Date.now() - typed.at < 40000) return show('alguém está digitando, espero');
    }
    const now = Date.now();
    if (now - lastSend < gap && !autoDue) return show();

    claiming = true;
    let r;
    try { r = await api({ action: 'claim', audio_ok: true, video_ok: true }); } finally { claiming = false; }
    if (r.status === 401) { GM_setValue('pw', ''); return show('senha errada'); }
    if (r.status !== 200) return show('sem conexão (' + (r.error || r.status) + ')');
    if (r.auto_phrase) autoPhrase = plain(r.auto_phrase);
    if (r.send_mode === 'off') return show('envio desligado no servidor');
    showSoon(r.soon);
    if (!r.job) return show(autoDue ? '🎤 áudio automático aguardando a hora' : 'fila vazia');

    touch();
    const isAudio = r.job.kind === 'audio', isVideo = r.job.kind === 'video';
    busy = true; show((isAudio ? '🎤 mandando áudio para ' : isVideo ? '🎬 mandando vídeo para ' : 'enviando para ') + r.job.chat_title);
    let err = null;
    // v1.8.0: a step that never answers no longer leaves the sender stuck: after the limit the job is dropped (never resent by itself) and the queue goes on
    const work = isAudio ? sendAudio(r.job) : isVideo ? sendVideo(r.job) : sendOne(r.job);
    try { err = await withTimeout(work, isVideo ? 330000 : 240000, 'envio'); } catch (e) { r.job.dead = true; err = /^envio: /.test(e && e.message || '') ? 'O envio demorou demais e foi largado. Confira no WhatsApp.' : 'Erro no enviador: ' + (e && e.message || e); }
    try { setSearch(''); } catch (_) {}
    lastSend = Date.now();
    gap = isAudio ? AFTER_AUDIO_MS[0] + Math.floor(Math.random() * (AFTER_AUDIO_MS[1] - AFTER_AUDIO_MS[0])) : MIN_GAP_MS;
    later(tick, gap + 300);
    let rep = {};
    for (let i = 0; i < 4; i++) { // the result must reach the server, or a sent message would look stuck
      rep = await api({ action: 'report', id: r.job.id, ok: !err, error: err });
      if (rep.status === 200) break;
      await sleep(2000 * (i + 1));
    }
    busy = false;
    show((err ? '❌ ' + r.job.chat_title + ': ' + err : (isAudio ? '✔ áudio enviado para ' : isVideo ? '✔ vídeo enviado para ' : '✔ enviada para ') + r.job.chat_title) + (rep.result === 'ok' ? '' : ' (status não gravado)'));
  }

  // ---------- v1.8.0: "ANA, PRECISA DE VOCÊ": what the robot could not solve, shown inside WhatsApp Web ----------
  // Ana works with the chat open, not with the system page. Click a line: the conversation opens. "ok" hides it until the lead writes again.
  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;left:8px;bottom:44px;z-index:99998;width:290px;max-height:46vh;overflow:auto;font:13px/1.35 system-ui,sans-serif;background:#fff;color:#111;border:2px solid #d93025;border-radius:10px;box-shadow:0 4px 16px rgba(0,0,0,.35);display:none';
  let helpItems = [], helpOpen = GM_getValue('helpOpen', true), helpKnown = null;
  const helpKey = (x) => x.id + '|' + x.quando;
  const mountPanel = () => { if (!document.body.contains(panel)) document.body.appendChild(panel); };
  function el(tag, css, text) { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text !== undefined) e.textContent = text; return e; }
  function drawHelp() {
    const hidden = GM_getValue('helpDone', {});
    const list = helpItems.filter((x) => !hidden[helpKey(x)]);
    panel.replaceChildren();
    panel.style.display = list.length ? 'block' : 'none';
    if (!list.length) return;
    const head = el('div', 'background:#d93025;color:#fff;font-weight:600;padding:7px 10px;cursor:pointer;position:sticky;top:0', 'Ana, precisa de você (' + list.length + ') ' + (helpOpen ? '▾' : '▸'));
    head.addEventListener('click', () => { helpOpen = !helpOpen; GM_setValue('helpOpen', helpOpen); drawHelp(); });
    panel.appendChild(head);
    if (!helpOpen) return;
    for (const x of list) {
      const row = el('div', 'display:flex;gap:8px;align-items:flex-start;padding:7px 10px;border-top:1px solid #eee');
      const main = el('div', 'flex:1;min-width:0;cursor:pointer');
      main.appendChild(el('div', 'font-weight:600', x.nome));
      main.appendChild(el('div', 'color:#b3261e', x.motivo));
      if (x.texto) main.appendChild(el('div', 'color:#555;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', '“' + x.texto + '”'));
      main.title = 'Abrir a conversa';
      main.addEventListener('click', async () => { if (busy) return show('enviando, tente em alguns segundos'); if (!(await openByRef(x.chat_ref, norm(x.nome)))) show('não consegui abrir: procure por ' + x.nome); });
      const ok = el('button', 'border:1px solid #ccc;background:#f6f6f6;color:#111;border-radius:6px;padding:3px 8px;cursor:pointer', 'ok');
      ok.addEventListener('click', () => { const d = GM_getValue('helpDone', {}); d[helpKey(x)] = Date.now(); for (const k in d) if (Date.now() - d[k] > 3 * 864e5) delete d[k]; GM_setValue('helpDone', d); drawHelp(); });
      row.append(main, ok); panel.appendChild(row);
    }
  }
  function beep() {
    try { const A = new (window.AudioContext || window.webkitAudioContext)(); [880, 1175].forEach((f, i) => { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = f; g.gain.value = 0.08; o.connect(g); g.connect(A.destination); o.start(A.currentTime + i * 0.18); o.stop(A.currentTime + i * 0.18 + 0.15); }); setTimeout(() => A.close(), 1200); } catch (_) {}
  }
  async function helpTick() {
    if (!GM_getValue('pw', '')) return;
    const r = await api({ action: 'pendencias' });
    if (r.status !== 200 || !Array.isArray(r.items)) return; // older server: no panel
    helpItems = r.items;
    const now = new Set(helpItems.map(helpKey));
    const fresh = helpKnown ? helpItems.filter((x) => !helpKnown.has(helpKey(x))) : [];
    helpKnown = now;
    drawHelp();
    if (fresh.length) {
      beep();
      try { GM_notification({ title: 'Ana, precisa de você', text: fresh[0].nome + ': ' + fresh[0].motivo, timeout: 15000, onclick: () => { try { window.focus(); } catch (_) {} openByRef(fresh[0].chat_ref, norm(fresh[0].nome)); } }); } catch (_) {}
    }
  }

  // ---------- AUTO GREETING: a new contact sends the ad phrase -> the Gabi voice note goes by itself ~10 s later ----------
  // The server decides (switch sellers.greeting_auto off|test|live, first message only, once per lead, hourly limit).
  // Only the audio is automatic; the text reply still waits for Ana's approval.
  let autoUntil = 0;
  const autoSeen = new Set();
  const plain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  // every word must appear, in any order: "oi, quero simular o meu consórcio" matches "simular consorcio"
  let autoPhrase = plain('simular consorcio');
  const hasPhrase = (body) => { const t = plain(body); return autoPhrase.split(' ').every((w) => !w || t.includes(w)); };
  // LIVE: every new message (from a lead or typed by Ana on her phone) triggers a read ~3 s later,
  // so it reaches the page and the AI draft almost at once instead of waiting for the 30 s cycle.
  let liveT = null, liveTries = 0;
  function liveRead(delay) {
    clearTimeout(liveT);
    liveT = setTimeout(async () => {
      if (!GM_getValue('pw', '') || paused) return;
      if (reading || busy) { if (++liveTries < 40) liveRead(1500); return; }
      liveTries = 0; lastRead = 0;
      try { await readTick(); await audioTick(); await docTick(); } catch (e) { console.warn('[CreditSales] live read', e); }
    }, delay);
  }
  function onAnyMsg(m) {
    try {
      if (!m || !m.id || !m.isNewMsg || SKIP_TYPES.has(m.type)) return;
      const r = m.id.remote && (m.id.remote.server || String(m.id.remote._serialized || m.id.remote).split('@')[1]);
      if (['g.us', 'broadcast', 'newsletter'].includes(r)) return;
      touch();
      if (!m.id.fromMe && (m.type === 'ptt' || m.type === 'audio')) lastAudio = 0; // a new voice note is transcribed now, not in the next minute
      liveRead(1500);
    } catch (_) {}
  }
  async function onNewMsg(m) {
    onAnyMsg(m);
    try {
      if (!m || !m.id || m.id.fromMe || m.type !== 'chat' || !m.isNewMsg) return;
      const wid = String(m.id._serialized || m.id);
      if (autoSeen.has(wid)) return;
      if (!hasPhrase(m.body)) return;
      autoSeen.add(wid);
      if (paused || !GM_getValue('pw', '')) return;
      const C = store(); if (!C || !C.Chat) return;
      const chatId = m.id.remote && (m.id.remote._serialized || m.id.remote);
      await sleep(1500); // let WhatsApp file the message in its chat
      const c = C.Chat.get(chatId);
      if (!c || !c.id || ['g.us', 'broadcast', 'newsletter'].includes(c.id.server)) return;
      const info = chatInfo(C, c);
      const msgs = c.msgs.getModelsArray().filter((x) => !SKIP_TYPES.has(x.type)).slice(-80).map(msgOut);
      const ing = await api({ action: 'reader_ingest', chats: [{ title: info.title, phone: info.phone, lid: info.lid, is_contact: info.is_contact, is_new: true, msgs }] });
      const leadId = ing.status === 200 && ing.results && ing.results[0] && ing.results[0].lead_id;
      if (!leadId) { console.warn('[CreditSales] auto: ingest', ing.status, ing.error, ing.results); return; }
      const r = await api({ action: 'auto_greet', lead_id: leadId, wid });
      console.log('[CreditSales] auto greeting', info.title, r.result);
      if (!r.result || r.result.r !== 'queued') return;
      const wait = Math.max(0, Number(r.result.wait_ms) || 0);
      autoUntil = Date.now() + wait + 90000; touch();
      show('🎤 áudio automático para ' + info.title + ' em ' + Math.round(wait / 1000) + ' s');
      later(tick, wait + 300);
    } catch (e) { console.warn('[CreditSales] auto greeting', e); }
  }
  function hookAuto() {
    const C = store();
    if (!C || !C.Msg || typeof C.Msg.on !== 'function') return setTimeout(hookAuto, 5000);
    C.Msg.on('add', (m) => { onNewMsg(m); });
    console.log('[CreditSales] auto greeting + leitura ao vivo: listening');
  }
  // while an auto audio is due, check the queue every 3 s instead of every 20 s
  every(() => { if (Date.now() < autoUntil && !busy) tick(); }, 3000);
  // a live recording was sent on the page (same Chrome): read the queue now, then every 2 s for a minute
  GM_addValueChangeListener('nudge', (name, oldV, newV, remote) => {
    if (!remote) return;
    fastUntil = Date.now() + 60000; touch();
    tick().catch(() => {});
  });
  every(() => { if (Date.now() < fastUntil && !busy) tick().catch(() => {}); }, 2000);

  console.log('[CreditSales] enviador iniciado', typeof GM_info !== 'undefined' ? GM_info.script.version : '');
  show('iniciando');
  setTimeout(() => { mountBadge(); tick(); hookAuto(); }, 8000);
  // send-queue polling follows the conversation: 3 s while hot (activity in the last 2 min), 8 s up to 10 min, then 15 s
  const pollDelay = () => { const idle = Date.now() - lastActive; return idle < 120000 ? POLL_MS : idle < 600000 ? 8000 : 15000; };
  (function pollLoop() { later(async () => { try { await tick(); } catch (_) {} pollLoop(); }, pollDelay()); })();
  every(() => { if (GM_getValue('pw', '')) readTick().then(audioTick).then(docTick); }, 5000);
  every(helpTick, 20000); later(helpTick, 12000);
})();
