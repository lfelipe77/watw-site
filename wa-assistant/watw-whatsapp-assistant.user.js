// ==UserScript==
// @name         WATW WhatsApp Assistant
// @namespace    https://weautomatetheworld.com/
// @version      1.0.0
// @description  Assistant mode for WhatsApp Web: logs replies to the WATW sheet, pre-fills the right message (you press Send), marks sent, stops on "sair". No bulk auto-sending.
// @match        https://web.whatsapp.com/*
// @run-at       document-start
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @connect      script.google.com
// @connect      script.googleusercontent.com
// @updateURL    https://weautomatetheworld.com/wa-assistant/watw-whatsapp-assistant.user.js
// @downloadURL  https://weautomatetheworld.com/wa-assistant/watw-whatsapp-assistant.user.js
// ==/UserScript==
(function () {
  'use strict';
  var CFG = { dailyCap: 25, minGapSec: 45, poll: 2500 };
  var urlPhone = (new URLSearchParams(location.search).get('phone') || '').replace(/\D/g, ''); // captured before WhatsApp strips it

  // ---------- storage / server ----------
  function get(k, d) { return GM_getValue(k, d); }
  function set(k, v) { GM_setValue(k, v); }
  function setup(force) {
    if (!force && get('endpoint') && get('token')) return true;
    var e = prompt('WATW assistant setup 1/2\nPaste the Web app URL from Apps Script (starts with https://script.google.com/macros/s/...):', get('endpoint', ''));
    if (!e) return false;
    var t = prompt('Setup 2/2\nPaste your secret token (the TOKEN value in the Apps Script):', get('token', ''));
    if (!t) return false;
    set('endpoint', e.trim()); set('token', t.trim()); return true;
  }
  function api(body) {
    return new Promise(function (res) {
      if (!get('endpoint')) return res({ ok: false, error: 'not set up' });
      body.token = get('token');
      GM_xmlhttpRequest({
        method: 'POST', url: get('endpoint'), data: JSON.stringify(body), headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        timeout: 30000,
        onload: function (r) { try { res(JSON.parse(r.responseText)); } catch (x) { res({ ok: false, error: 'bad response' }); } },
        onerror: function () { res({ ok: false, error: 'network' }); }, ontimeout: function () { res({ ok: false, error: 'timeout' }); }
      });
    });
  }

  // ---------- helpers ----------
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function today() { return new Date().toISOString().slice(0, 10); }
  function sentToday() { var d = get('day'); return d === today() ? get('count', 0) : 0; }
  function bump() { var n = sentToday() + 1; set('day', today()); set('count', n); }

  function chatTitle() { var h = $('#main header span[title]') || $('#main header span[dir="auto"]'); return h ? (h.getAttribute('title') || h.textContent || '').trim() : ''; }
  function chatPhone() {
    var t = chatTitle(), d = t.replace(/\D/g, '');
    if (/^\+?[\d\s\-()]{10,}$/.test(t) && d.length >= 10) return d; // unsaved contact shows its number
    var el = $('#main [data-id]'); if (el) { var m = /_(\d{10,15})@c\.us/.exec(el.getAttribute('data-id') || ''); if (m) return m[1]; }
    var cur = get('current'); if (cur && cur.title === t) return cur.phone;
    return '';
  }
  function composer() { return $('#main footer div[contenteditable="true"][role="textbox"]') || $('#main footer div[contenteditable="true"]'); }

  function prefill(text) {
    var box = composer(); if (!box) return false;
    box.focus();
    document.execCommand('selectAll', false, null); document.execCommand('delete', false, null);
    var ok = false;
    try { var dt = new DataTransfer(); dt.setData('text/plain', text);
      ok = box.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); } catch (e) { ok = false; }
    if (!box.textContent.trim()) { // fallback
      text.split('\n').forEach(function (line, i) { if (i) document.execCommand('insertLineBreak'); document.execCommand('insertText', false, line); });
    }
    return !!box.textContent.trim();
  }

  // ---------- panel ----------
  var panel, log;
  function ui() {
    if (panel || !document.body) return;
    panel = document.createElement('div');
    panel.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:99999;width:290px;font:13px/1.35 system-ui,sans-serif;background:#0b1b2b;color:#fff;border-radius:12px;box-shadow:0 6px 24px #0008;padding:10px';
    panel.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><b>WATW Assistant</b><span id="w-cnt" style="opacity:.7"></span></div>' +
      '<div id="w-lead" style="margin:6px 0;min-height:34px;opacity:.95">Open a chat to begin.</div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
      '<button id="w-fill">Fill message</button><button id="w-sent">Mark sent</button><button id="w-next">Next lead</button><button id="w-scan">Log replies</button></div>' +
      '<div id="w-log" style="margin-top:6px;max-height:90px;overflow:auto;font-size:11px;opacity:.8"></div>';
    $$('button', panel).forEach(function (b) { b.style.cssText = 'background:#25d366;border:0;border-radius:6px;padding:4px 8px;font-weight:600;cursor:pointer;color:#06210f'; });
    document.body.appendChild(panel); log = $('#w-log', panel);
    $('#w-fill').onclick = fillCurrent; $('#w-sent').onclick = function () { markSent(true); };
    $('#w-next').onclick = nextLead; $('#w-scan').onclick = function () { scanReplies(true); };
    refreshCount();
  }
  function say(t) { if (!log) return; var d = document.createElement('div'); d.textContent = new Date().toLocaleTimeString().slice(0, 5) + ' ' + t; log.prepend(d); }
  function refreshCount() { var c = $('#w-cnt'); if (c) c.textContent = sentToday() + '/' + CFG.dailyCap + ' today'; }
  function leadBox(html, color) { var l = $('#w-lead'); if (l) { l.innerHTML = html; l.style.color = color || '#fff'; } }

  // ---------- lead resolution ----------
  var lead = null, lastKey = '', urlUsed = false;
  async function resolve() {
    var title = chatTitle(); if (!title) return;
    var ph = chatPhone() || (urlPhone && !urlUsed ? urlPhone : '');
    var key = title + '|' + ph; if (key === lastKey) return; lastKey = key; lead = null;
    var r = await api({ action: 'lookup', phone: ph, name: title });
    if (!r.ok) { leadBox('Sheet: ' + (r.error || 'error'), '#ffb4b4'); return; }
    if (!r.found) { leadBox('Not in the sheet: ' + title); return; }
    lead = r; set('current', { title: title, phone: r.phone }); if (urlPhone) urlUsed = true;
    if (r.optout) { leadBox('🛑 <b>' + r.name + '</b> asked to stop (sair). Do not message.', '#ff8a8a'); lead.blocked = true; return; }
    leadBox('<b>' + r.name + '</b> · ' + r.id + ' · status: ' + (r.status || 'new') + (r.message ? '<br>Message ready.' : '<br>No message in sheet.'));
    if (r.status && /enviado|respondeu|interessado/i.test(r.status)) return; // no auto-fill for leads already contacted
    if (get('autofill', true) && r.message) fillCurrent();
  }
  function fillCurrent() {
    if (!lead || lead.blocked) return say(lead && lead.blocked ? 'Blocked: opt-out.' : 'No lead.');
    if (sentToday() >= CFG.dailyCap) return say('Daily cap reached (' + CFG.dailyCap + '). Stop for today.');
    var gap = (Date.now() - get('lastFill', 0)) / 1000;
    if (gap < CFG.minGapSec && get('lastFillFor') !== lead.row) return say('Wait ' + Math.ceil(CFG.minGapSec - gap) + 's before the next fill (anti-ban pacing).');
    if (prefill(lead.message)) { set('lastFill', Date.now()); set('lastFillFor', lead.row); pending = { row: lead.row, phone: lead.phone, name: lead.name, outs: outCount(), done: false }; say('Message filled. Review, then press Send.'); }
    else say('Could not find the message box. Click inside the chat first.');
  }

  // ---------- sent detection ----------
  var pending = null;
  function outCount() { return $$('#main .message-out').length; }
  async function markSent(manual) {
    var p = pending || (lead && { row: lead.row, phone: lead.phone, name: lead.name });
    if (!p || (pending && pending.done)) return manual && say('Nothing to mark.');
    var r = await api({ action: 'sent', phone: p.phone, name: p.name });
    if (r.ok) { if (pending) pending.done = true; bump(); refreshCount(); say('Marked sent in sheet: ' + p.name); } else say('Sheet: ' + r.error);
  }
  function watchSent() {
    if (pending && !pending.done && outCount() > pending.outs) {
      var box = composer(); if (box && !box.textContent.trim()) { pending.done = true; var p = pending; api({ action: 'sent', phone: p.phone, name: p.name }).then(function (r) { if (r.ok) { bump(); refreshCount(); say('Sent detected. Marked in sheet: ' + p.name); } else { p.done = false; say('Sheet: ' + r.error); } }); }
    }
  }

  // ---------- inbound ----------
  var seen = new Set(get('seen', []));
  async function scanReplies(manual) {
    var title = chatTitle(); if (!title) return;
    var phone = chatPhone(), rows = $$('#main .message-in').slice(-5), n = 0;
    for (var i = 0; i < rows.length; i++) {
      var c = $('[data-pre-plain-text]', rows[i]), t = $('span.selectable-text', rows[i]); if (!c || !t) continue;
      var text = t.innerText.trim(), stamp = c.getAttribute('data-pre-plain-text') || '', k = (phone || title) + '|' + stamp + '|' + text.slice(0, 60);
      if (!text || seen.has(k)) continue;
      var r = await api({ action: 'inbound', phone: phone, name: title, text: text, stamp: stamp });
      if (r.ok) { seen.add(k); n++; if (r.stop) { say('🛑 SAIR from ' + title + ': marked opt-out.'); if (lead) lead.blocked = true; leadBox('🛑 <b>' + title + '</b> asked to stop. Opt-out saved.', '#ff8a8a'); } else if (r.hot) say('🔥 HOT reply from ' + title); else say('Reply logged: ' + title); }
      else say('Sheet: ' + r.error);
    }
    set('seen', Array.from(seen).slice(-400)); if (manual && !n) say('No new replies in this chat.');
  }

  async function nextLead() {
    if (sentToday() >= CFG.dailyCap) return say('Daily cap reached.');
    var r = await api({ action: 'next', limit: 1 }); if (!r.ok || !r.leads.length) return say(r.ok ? 'No more unsent leads.' : 'Sheet: ' + r.error);
        location.href = 'https://web.whatsapp.com/send?phone=' + r.leads[0].phone; // opens the chat; message is then filled from the sheet
  }

  // ---------- boot ----------
  function boot() {
    GM_registerMenuCommand('WATW: set up sheet connection', function () { setup(true); });
    GM_registerMenuCommand('WATW: toggle auto-fill on chat open', function () { set('autofill', !get('autofill', true)); alert('Auto-fill is now ' + (get('autofill', true) ? 'ON' : 'OFF')); });
    var tick = 0;
    setInterval(function () {
      if (!document.body) return; ui();
      if (!get('endpoint') && !tick++) { if (!setup(false)) return; }
      if (!$('#main')) return;
      resolve(); watchSent(); scanReplies(false);
    }, CFG.poll);
  }
  boot();
})();
