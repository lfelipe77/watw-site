/* WATW booking machine (shared by every niche template).
   Reads <script id="site-data" type="application/json"> written by build.py.
   Demo mode: full flow, nothing is sent. Live mode: POST to booking.endpoint (Pages Function -> Apps Script ->
   Google Calendar + Sheet + owner email) and, if the endpoint answers busy times, hides taken slots. */
(() => {
  const dataEl = document.getElementById('site-data');
  const root = document.getElementById('booking-app');
  if (!dataEl || !root) return;
  const D = JSON.parse(dataEl.textContent);
  const T = D.t;                       // UI strings in the site language
  const B = D.booking || {};
  const TZ = D.tz || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const LOCALE = D.locale || 'en-US';
  const live = D.mode === 'live' && !!B.endpoint;
  const st = { step: 0, svc: null, staff: '', date: null, time: null, busy: {}, sending: false, done: false };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const toMin = hm => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
  const toHM = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  const fmtTime = hm => { const [h, m] = hm.split(':').map(Number); return new Date(Date.UTC(2000, 0, 1, h, m)).toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }); };
  const slotLabel = t => B.windows ? `${fmtTime(t)} – ${fmtTime(toHM(Math.min(toMin(t) + (B.interval || 120), 1439)))}` : fmtTime(t);
  const dateObj = ymd => { const [y, m, d] = ymd.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const fmtDay = (ymd, opt) => dateObj(ymd).toLocaleDateString(LOCALE, Object.assign({ timeZone: 'UTC' }, opt));

  // "now" in the business time zone, so a visitor in another zone sees the right slots
  function nowInTZ() {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date()).map(x => [x.type, x.value]));
    return { ymd: `${p.year}-${p.month}-${p.day}`, min: (+p.hour % 24) * 60 + +p.minute };
  }
  function days() {
    const n = nowInTZ(), out = [];
    const base = dateObj(n.ymd);
    for (let i = 0; i < (B.daysAhead || 14); i++) {
      const d = new Date(base.getTime() + i * 864e5);
      const ymd = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
      const s = slots(ymd, d.getUTCDay(), i === 0 ? n.min : -1);
      out.push({ ymd, wd: d.getUTCDay(), slots: s });
    }
    return out;
  }
  function slots(ymd, wd, nowMin) {
    const ranges = ((D.bookingHours || D.hours) || {})[wd] || [];
    const dur = (st.svc && st.svc.duration) || B.interval || 30;
    const step = B.interval || 30, lead = B.leadMinutes ?? 120;
    const busy = st.busy[ymd] || [];
    const out = [];
    for (const [o, c] of ranges) {
      let a = toMin(o); const z = toMin(c) === 0 ? 1440 : toMin(c);
      for (let t = a; t + Math.min(dur, B.windows ? step : dur) <= z; t += step) {
        if (nowMin >= 0 && t < nowMin + lead) continue;
        if (busy.some(([bs, be]) => t < be && t + dur > bs)) continue;
        out.push(toHM(t));
      }
    }
    return out;
  }
  async function loadBusy() {
    if (!live || !B.availability) return;
    try {
      const r = await fetch(`${B.endpoint}?site=${encodeURIComponent(B.siteId || '')}`, { headers: { accept: 'application/json' } });
      const j = await r.json();
      if (j && j.ok && Array.isArray(j.busy)) {
        st.busy = {};
        for (const b of j.busy) { // {date:'yyyy-mm-dd', start:'HH:mm', end:'HH:mm'} in business time
          (st.busy[b.date] = st.busy[b.date] || []).push([toMin(b.start), toMin(b.end) || 1440]);
        }
        if (st.step === 1) render();
      }
    } catch (e) { /* availability is a bonus; the owner still confirms */ }
  }

  const steps = [T.stepService, T.stepTime, T.stepDetails];
  function head() {
    return `<ol class="bk-steps" aria-label="${esc(T.progress)}">${steps.map((s, i) =>
      `<li class="${i < st.step ? 'done' : ''} ${i === st.step ? 'on' : ''}" ${i === st.step ? 'aria-current="step"' : ''}><span>${i + 1}</span>${esc(s)}</li>`).join('')}</ol>`;
  }
  function stepService() {
    const groups = {};
    D.services.forEach((s, i) => { (groups[s.category || ''] = groups[s.category || ''] || []).push([s, i]); });
    return `<fieldset class="bk-fs"><legend class="bk-h" tabindex="-1">${esc(T.pickService)}</legend>
      ${Object.entries(groups).map(([g, list]) => `${g ? `<p class="bk-group">${esc(g)}</p>` : ''}<div class="bk-svcs">${list.map(([s, i]) => `
        <button type="button" class="bk-svc" data-svc="${i}" aria-pressed="${st.svc === s}">
          <span class="bk-svc-n">${esc(s.name)}</span>
          <span class="bk-svc-m">${B.windows ? esc(s.desc || '') : (s.duration ? esc(durLabel(s.duration)) : '')}${s.price ? ` · ${esc(s.price)}` : ''}</span>
        </button>`).join('')}</div>`).join('')}
      ${D.servicesNote ? `<p class="bk-note">${esc(D.servicesNote)}</p>` : ''}
    </fieldset>`;
  }
  function durLabel(m) { return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : `${m} min`; }
  function stepTime() {
    const ds = days();
    if (!st.date || !ds.find(d => d.ymd === st.date && d.slots.length)) st.date = (ds.find(d => d.slots.length) || {}).ymd || null;
    const cur = ds.find(d => d.ymd === st.date);
    const groups = [[T.morning, 0, 720], [T.afternoon, 720, 1020], [T.evening, 1020, 1441]];
    const staff = D.staff && D.staff.length ? `<label class="bk-lbl" for="bk-staff">${esc(T.staff)}</label>
      <select id="bk-staff" class="bk-in">${['', ...D.staff.map(s => s.name)].map(n => `<option value="${esc(n)}" ${n === st.staff ? 'selected' : ''}>${esc(n || T.anyStaff)}</option>`).join('')}</select>` : '';
    return `<fieldset class="bk-fs"><legend class="bk-h" tabindex="-1">${esc(T.pickTime)}</legend>
      <p class="bk-sel">${esc(st.svc.name)}${B.windows ? '' : ' · ' + esc(durLabel(st.svc.duration || 30))}</p>
      ${staff}
      <div class="bk-days" role="group" aria-label="${esc(T.day)}">${ds.map(d => `
        <button type="button" class="bk-day" data-day="${d.ymd}" aria-pressed="${d.ymd === st.date}" ${d.slots.length ? '' : 'disabled'}>
          <small>${esc(fmtDay(d.ymd, { weekday: 'short' }))}</small><b>${dateObj(d.ymd).getUTCDate()}</b><small>${esc(fmtDay(d.ymd, { month: 'short' }))}</small>
        </button>`).join('')}</div>
      ${cur && cur.slots.length ? groups.map(([lab, a, z]) => {
        const s = cur.slots.filter(t => toMin(t) >= a && toMin(t) < z);
        return s.length ? `<p class="bk-group">${esc(lab)}</p><div class="bk-times">${s.map(t => `<button type="button" class="bk-time${B.windows ? ' bk-win' : ''}" data-time="${t}" aria-pressed="${t === st.time}">${esc(slotLabel(t))}</button>`).join('')}</div>` : '';
      }).join('') : `<p class="bk-note">${esc(T.noSlots)}</p>`}
      <p class="bk-note">${esc(live && B.availability ? T.tzNoteLive : T.tzNote).replace('{tz}', TZ.replace(/_/g, ' '))}</p>
    </fieldset>`;
  }
  function field(f) {
    const id = `bk-${f.id}`, req = f.required ? 'required' : '';
    const lab = `<label class="bk-lbl" for="${id}">${esc(f.label)}${f.required ? '' : ` <small>${esc(T.optional)}</small>`}</label>`;
    if (f.type === 'textarea') return `<div class="bk-f bk-wide">${lab}<textarea class="bk-in" id="${id}" name="${f.id}" rows="3" maxlength="1200" ${req} placeholder="${esc(f.placeholder || '')}"></textarea></div>`;
    if (f.type === 'choice') return `<div class="bk-f bk-wide"><span class="bk-lbl" id="${id}-l">${esc(f.label)}</span><div class="bk-chips" role="radiogroup" aria-labelledby="${id}-l">${f.options.map((o, i) => `
      <label class="bk-chip"><input type="radio" name="${f.id}" value="${esc(o)}" ${i === (f.default || 0) ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('')}</div>
      ${f.emergencyNote ? `<p class="bk-alert" hidden data-emerg>${f.emergencyNote}</p>` : ''}</div>`;
    return `<div class="bk-f ${f.wide ? 'bk-wide' : ''}">${lab}<input class="bk-in" id="${id}" name="${f.id}" type="${f.type || 'text'}" ${req} maxlength="200" autocomplete="${f.autocomplete || 'off'}" ${f.inputmode ? `inputmode="${f.inputmode}"` : ''} placeholder="${esc(f.placeholder || '')}"></div>`;
  }
  function stepDetails() {
    const fields = [
      { id: 'name', label: T.name, required: true, autocomplete: 'name' },
      { id: 'phone', label: T.phone, required: true, type: 'tel', autocomplete: 'tel', inputmode: 'tel' },
      { id: 'email', label: T.email, type: 'email', autocomplete: 'email' },
      ...(D.extraFields || [])
    ];
    return `<form class="bk-form" novalidate><fieldset class="bk-fs"><legend class="bk-h" tabindex="-1">${esc(T.yourDetails)}</legend>
      <p class="bk-sel">${esc(st.svc.name)} · ${esc(fmtDay(st.date, { weekday: 'long', day: 'numeric', month: 'long' }))} · ${esc(slotLabel(st.time))}${st.staff ? ' · ' + esc(st.staff) : ''}</p>
      <div class="bk-grid">${fields.map(field).join('')}</div>
      <div class="bk-hp" aria-hidden="true"><label>Website<input name="site" tabindex="-1" autocomplete="off"></label></div>
      <label class="bk-consent"><input type="checkbox" name="consent" required> <span>${T.consent}</span></label>
      <p class="bk-err" role="alert" hidden></p>
      <button type="submit" class="bk-go">${esc(live ? T.send : T.sendDemo)}</button>
    </fieldset></form>`;
  }
  function gcalLink(b) {
    const s = b.date.replace(/-/g, '') + 'T' + b.time.replace(':', '') + '00';
    const endMin = toMin(b.time) + (b.duration || 30);
    const e = b.date.replace(/-/g, '') + 'T' + toHM(Math.min(endMin, 1439)).replace(':', '') + '00';
    const q = new URLSearchParams({ action: 'TEMPLATE', text: `${b.service} · ${D.name}`, dates: `${s}/${e}`, ctz: TZ, details: `${T.calDetails} ${D.phone || ''}`.trim(), location: D.address || '' });
    return `https://calendar.google.com/calendar/render?${q}`;
  }
  function ics(b) {
    const s = b.date.replace(/-/g, '') + 'T' + b.time.replace(':', '') + '00';
    const e = b.date.replace(/-/g, '') + 'T' + toHM(Math.min(toMin(b.time) + (b.duration || 30), 1439)).replace(':', '') + '00';
    const now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//WATW//Booking//EN', 'BEGIN:VEVENT', `UID:${Date.now()}@weautomatetheworld.com`, `DTSTAMP:${now}`,
      `DTSTART;TZID=${TZ}:${s}`, `DTEND;TZID=${TZ}:${e}`, `SUMMARY:${b.service} · ${D.name}`.replace(/[,;]/g, ' '), `LOCATION:${(D.address || '').replace(/[,;]/g, ' ')}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    return URL.createObjectURL(new Blob([body], { type: 'text/calendar' }));
  }
  function waText(b) {
    return T.waMsg.replace('{service}', b.service).replace('{date}', fmtDay(b.date, { weekday: 'long', day: 'numeric', month: 'long' }))
      .replace('{time}', slotLabel(b.time)).replace('{name}', b.name) + (b.staff ? ` (${b.staff})` : '');
  }
  function stepDone(b, sent) {
    const wa = D.whatsapp ? `https://wa.me/${D.whatsapp}?text=${encodeURIComponent(waText(b))}` : '';
    return `<div class="bk-done"><div class="bk-tick" aria-hidden="true">✓</div>
      <h3 class="bk-h" tabindex="-1">${esc(sent ? T.doneLive : T.doneDemo)}</h3>
      <p class="bk-sel">${esc(b.service)} · ${esc(fmtDay(b.date, { weekday: 'long', day: 'numeric', month: 'long' }))} · ${esc(slotLabel(b.time))}</p>
      <p>${esc(sent ? T.doneLiveP : T.doneDemoP)}</p>
      <div class="bk-actions">
        <a class="bk-ghost" href="${gcalLink(b)}" target="_blank" rel="noopener">${esc(T.addGoogle)}</a>
        <a class="bk-ghost" href="${ics(b)}" download="booking.ics">${esc(T.addIcs)}</a>
        ${sent && wa ? `<a class="bk-ghost bk-wa" href="${wa}" target="_blank" rel="noopener">${esc(T.waConfirm)}</a>` : ''}
      </div>
      ${!sent && D.demoNote ? `<p class="bk-demo">${D.demoNote}</p>` : ''}
      <button type="button" class="bk-link" data-restart>${esc(T.again)}</button></div>`;
  }
  function nav() {
    if (st.done) return '';
    const back = st.step > 0 ? `<button type="button" class="bk-link" data-back>← ${esc(T.back)}</button>` : '<span></span>';
    const next = st.step === 1 ? `<button type="button" class="bk-go" data-next ${st.time ? '' : 'disabled'}>${esc(T.next)}</button>` : '';
    return `<div class="bk-nav">${back}${next}</div>`;
  }
  let lastBooking = null;
  function render(focus) {
    let body = st.done ? stepDone(lastBooking, st.done === 'live') : [stepService, stepTime, stepDetails][st.step]();
    root.innerHTML = (st.done ? '' : head()) + `<div class="bk-body">${body}</div>` + nav();
    if (focus) { const h = root.querySelector('.bk-h'); h && h.focus({ preventScroll: true }); }
    const form = root.querySelector('.bk-form');
    if (form) form.addEventListener('submit', submit);
    const sel = root.querySelector('#bk-staff');
    if (sel) sel.addEventListener('change', () => { st.staff = sel.value; });
  }
  function go(step) { st.step = step; render(true); root.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }
  root.addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.svc) { st.svc = D.services[+t.dataset.svc]; st.time = null; go(1); track('booking_service', st.svc.name); }
    else if (t.dataset.day) { st.date = t.dataset.day; st.time = null; render(); root.querySelector(`[data-day="${st.date}"]`)?.focus(); }
    else if (t.dataset.time) { st.time = t.dataset.time; render(); root.querySelector('[data-next]')?.focus(); }
    else if ('next' in t.dataset) { if (st.time) go(2); }
    else if ('back' in t.dataset) { go(st.step - 1); }
    else if ('restart' in t.dataset) { st.done = false; st.svc = null; st.time = null; go(0); }
  });
  async function submit(e) {
    e.preventDefault();
    const f = e.target, err = f.querySelector('.bk-err');
    const v = Object.fromEntries(new FormData(f).entries());
    const phoneOk = (v.phone || '').replace(/\D/g, '').length >= 8;
    const missing = [...f.querySelectorAll('[required]')].find(i => i.type === 'checkbox' ? !i.checked : !String(i.value).trim());
    if (missing || !phoneOk) {
      err.hidden = false; err.textContent = !phoneOk && !missing ? T.errPhone : T.errMissing;
      (missing || f.querySelector('#bk-phone')).focus(); return;
    }
    if (v.site) return; // honeypot
    const extra = {};
    (D.extraFields || []).forEach(x => { extra[x.label] = v[x.id] || ''; });
    const b = { siteId: B.siteId || D.slug, service: st.svc.name, duration: st.svc.duration || 30, date: st.date, time: st.time, tz: TZ,
      staff: st.staff, name: v.name.trim(), phone: v.phone.trim(), email: (v.email || '').trim(), extra, page: location.href };
    lastBooking = b;
    if (!live) { st.done = 'demo'; render(true); track('booking_demo_done', b.service); return; }
    const btn = f.querySelector('.bk-go'); btn.disabled = true; btn.textContent = T.sending;
    try {
      const r = await fetch(B.endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
      const j = await r.json().catch(() => ({}));
      if (j.ok) { st.done = 'live'; render(true); track('booking_done', b.service); return; }
      if (j.error === 'taken') { (st.busy[b.date] = st.busy[b.date] || []).push([toMin(b.time), toMin(b.time) + b.duration]); st.time = null; go(1); const n = root.querySelector('.bk-body'); n.insertAdjacentHTML('afterbegin', `<p class="bk-err" role="alert">${esc(T.taken)}</p>`); return; }
      throw new Error(j.error || 'fail');
    } catch (x) {
      btn.disabled = false; btn.textContent = T.send;
      err.hidden = false;
      const wa = D.whatsapp ? `https://wa.me/${D.whatsapp}?text=${encodeURIComponent(waText(b) + ' · ' + b.phone)}` : '';
      err.innerHTML = esc(T.errSend) + (wa ? ` <a href="${wa}" target="_blank" rel="noopener">${esc(T.errSendWa)}</a>` : D.phone ? ` <a href="tel:${esc(D.phone)}">${esc(D.phone)}</a>` : '');
    }
  }
  function track(ev, label) { try { window.dispatchEvent(new CustomEvent('watw:track', { detail: { ev, label } })); } catch (e) {} }

  // deep links: any [data-book="Service name"] opens the flow on that service
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-book]');
    if (!a) return;
    const name = a.getAttribute('data-book');
    const s = D.services.find(x => x.name === name);
    if (s) { e.preventDefault(); st.done = false; st.svc = s; st.time = null; go(1); }
  });
  // emergency note toggle (choice fields whose first option is the urgent one)
  root.addEventListener('change', e => {
    const r = e.target; if (r.type !== 'radio') return;
    const box = r.closest('.bk-f'); const al = box && box.querySelector('[data-emerg]');
    if (al) al.hidden = r.value !== box.querySelector('input').value;
  });
  render(false);
  loadBusy();
  // re-check emergency note on first render of details
  new MutationObserver(() => { const al = root.querySelector('[data-emerg]'); if (al) { const first = al.closest('.bk-f').querySelector('input'); al.hidden = !first.checked; } }).observe(root, { childList: true });
})();
