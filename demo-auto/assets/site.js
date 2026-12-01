// Auto shop template interactions. Vanilla JS, ~6 KB, no libraries.
(() => {
  const d = document, root = d.documentElement;
  root.classList.add('js');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $ = (q, el = d) => el.querySelector(q);
  const $$ = (q, el = d) => [...el.querySelectorAll(q)];
  const data = JSON.parse($('#shop-data')?.textContent || '{}');
  const sdSupported = CSS.supports('animation-timeline: view()');

  /* ---- open now pill + today's hours ---- */
  try {
    const now = new Date(new Date().toLocaleString('en-US', { timeZone: data.tz }));
    const day = now.getDay(), mins = now.getHours() * 60 + now.getMinutes();
    const toM = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
    const today = data.hours.find(h => h.days.includes(day));
    const open = today && mins >= toM(today.open) && mins < toM(today.close);
    const pill = $('[data-open-pill]');
    if (pill) {
      pill.hidden = false;
      pill.classList.toggle('is-open', !!open);
      const fmt = t => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}${m ? ':' + String(m).padStart(2, '0') : ''}${h < 12 ? 'am' : 'pm'}`; };
      $('b', pill).innerHTML = open ? `Open now<span class="until"> · until ${fmt(today.close)}</span>` : 'Closed now';
    }
    $(`[data-hours] li[data-day="${day}"]`)?.classList.add('today');
  } catch (e) { /* hours are optional */ }

  /* ---- nav: shrink, hide on scroll down, call bar ---- */
  const nav = $('[data-nav]'), bar = $('.callbar'), progress = $('.progress');
  let lastY = 0, ticking = false;
  const onScroll = () => {
    const y = scrollY;
    nav.classList.toggle('scrolled', y > 40);
    nav.classList.toggle('hide', y > 500 && y > lastY + 4);
    if (y < lastY - 4) nav.classList.remove('hide');
    bar?.classList.toggle('show', y > innerHeight * 0.6);
    if (!sdSupported && progress) progress.style.setProperty('--p', y / (root.scrollHeight - innerHeight));
    // tachometer: revs with scroll through the first screen
    const hero = $('[data-hero]');
    if (hero) hero.style.setProperty('--rev', Math.min(1, 0.12 + y / (innerHeight * 0.9)).toFixed(3));
    hscroll();
    megaFill();
    lastY = y; ticking = false;
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });

  /* ---- hero: tachometer sweep on load ---- */
  const heroEl = $('[data-hero]');
  if (heroEl && !reduce) {
    let t0;
    const sweep = ts => {
      t0 ??= ts;
      const k = Math.min(1, (ts - t0) / 1400);
      const v = k < .5 ? 0.92 * (k / .5) ** 2 : 0.92 - (0.92 - 0.12) * ((k - .5) / .5) ** 0.6;
      if (scrollY < 10) heroEl.style.setProperty('--rev', v.toFixed(3));
      if (k < 1) requestAnimationFrame(sweep);
    };
    setTimeout(() => requestAnimationFrame(sweep), 700);
  } else heroEl?.style.setProperty('--rev', .12);

  /* ---- hero: flashlight follows the pointer (auto-roams on touch) ---- */
  const lit = $('.hero-lit');
  if (lit && !reduce) {
    let tx = 65, ty = 40, cx = 65, cy = 40, active = false, raf = 0;
    const loop = () => {
      if (!active) {
        const t = performance.now() / 2600;
        tx = 58 + Math.cos(t) * 22; ty = 42 + Math.sin(t * 1.3) * 16;
      }
      cx += (tx - cx) * 0.09; cy += (ty - cy) * 0.09;
      lit.style.setProperty('--mx', cx + '%'); lit.style.setProperty('--my', cy + '%');
      raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => { cancelAnimationFrame(raf); if (e.isIntersecting) raf = requestAnimationFrame(loop); });
    io.observe(heroEl);
    if (finePointer) {
      heroEl.addEventListener('pointermove', e => { const r = heroEl.getBoundingClientRect(); active = true; tx = (e.clientX - r.left) / r.width * 100; ty = (e.clientY - r.top) / r.height * 100; });
      heroEl.addEventListener('pointerleave', () => { active = false; });
    }
  }

  /* ---- reveal fallback (browsers without scroll-driven animations) ---- */
  if (!sdSupported) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
    $$('.reveal').forEach(el => io.observe(el));
  }

  /* ---- animated counters ---- */
  const cio = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    cio.unobserve(e.target);
    const el = e.target, end = +el.dataset.count, dec = +el.dataset.decimals, suf = el.dataset.suffix;
    const fmt = v => v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;
    if (reduce) return (el.textContent = fmt(end));
    const t0 = performance.now(), dur = 1800;
    const step = t => { const k = Math.min(1, (t - t0) / dur), ease = 1 - (1 - k) ** 4; el.textContent = fmt(end * ease); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }), { threshold: .6 });
  $$('[data-count]').forEach(el => cio.observe(el));

  /* ---- 3D tilt + glare on cards, magnetic buttons (mouse only) ---- */
  if (finePointer && !reduce) {
    $$('.tilt').forEach(card => {
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        card.style.setProperty('--ry', ((x - .5) * 10).toFixed(2) + 'deg');
        card.style.setProperty('--rx', ((.5 - y) * 10).toFixed(2) + 'deg');
        card.style.setProperty('--gx', x * 100 + '%'); card.style.setProperty('--gy', y * 100 + '%');
      });
      card.addEventListener('pointerleave', () => { card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); });
    });
    $$('.magnetic').forEach(b => {
      b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .25}px, ${(e.clientY - r.top - r.height / 2) * .35}px)`; });
      b.addEventListener('pointerleave', () => { b.style.transition = 'transform .5s cubic-bezier(.2,.8,.2,1)'; b.style.transform = ''; setTimeout(() => (b.style.transition = ''), 500); });
    });
  }

  /* ---- compare slider ---- */
  $$('[data-compare]').forEach(c => {
    const input = $('input', c);
    const set = v => c.style.setProperty('--pos', v + '%');
    input.addEventListener('input', () => set(input.value));
    // gentle hint animation the first time it scrolls into view
    if (!reduce) {
      const io = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return; io.disconnect();
        const t0 = performance.now();
        const a = t => { const k = Math.min(1, (t - t0) / 1600), v = 50 + Math.sin(k * Math.PI * 2) * 22 * (1 - k); set(v); input.value = v; if (k < 1) requestAnimationFrame(a); };
        requestAnimationFrame(a);
      }, { threshold: .6 });
      io.observe(c);
    }
  });

  /* ---- pinned horizontal process ---- */
  const hs = $('[data-hscroll]'), track = hs && $('.process-track', hs);
  function hscroll() {
    if (!hs || reduce || innerWidth <= 760) return;
    const r = hs.getBoundingClientRect(), total = hs.offsetHeight - innerHeight;
    const p = Math.min(1, Math.max(0, -r.top / total));
    hs.style.setProperty('--hp', p.toFixed(4));
  }
  const measure = () => { if (track) hs.style.setProperty('--hdist', Math.max(0, track.scrollWidth - innerWidth + 48) + 'px'); };
  addEventListener('resize', () => { measure(); hscroll(); });
  measure();

  /* ---- big CALL NOW fills as you scroll to it ---- */
  const mega = $('.mega');
  function megaFill() {
    if (!mega || reduce) return;
    const r = mega.getBoundingClientRect();
    mega.style.setProperty('--fill', Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight * 0.55))).toFixed(3));
  }

  /* ---- gallery lightbox with View Transitions ---- */
  const lb = $('[data-lightbox]'), lbImg = lb && $('img', lb);
  $$('.g-item').forEach(btn => btn.addEventListener('click', () => {
    const thumb = $('img', btn);
    const open = () => { lbImg.src = btn.dataset.full; lbImg.alt = thumb.alt; thumb.style.viewTransitionName = ''; lb.showModal(); };
    if (d.startViewTransition && !reduce) { thumb.style.viewTransitionName = 'zoomed'; lbImg.style.viewTransitionName = ''; const t = d.startViewTransition(() => { thumb.style.viewTransitionName = ''; lbImg.style.viewTransitionName = 'zoomed'; open(); }); t.finished.finally(() => (lbImg.style.viewTransitionName = '')); }
    else open();
  }));
  lb?.addEventListener('click', e => { if (e.target === lb || e.target.tagName === 'BUTTON') lb.close(); });

  /* ---- map: load the iframe only when asked (keeps the page fast) ---- */
  $$('[data-map]').forEach(m => $('.map-load', m)?.addEventListener('click', () => {
    m.innerHTML = `<iframe src="${m.dataset.map}" title="Map to ${data.name || 'the shop'}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>`;
  }));

  /* ---- quote form: 3 steps ---- */
  const form = $('[data-form]');
  if (form) {
    const steps = $$('.qstep', form), dots = $$('.qsteps i', form);
    let cur = 0;
    const go = n => { steps[cur].classList.remove('on'); cur = n; steps[cur].classList.add('on'); dots.forEach((dt, i) => dt.classList.toggle('on', i <= cur)); $('input, textarea, select', steps[cur])?.focus({ preventScroll: true }); };
    form.addEventListener('click', e => {
      if (e.target.closest('[data-next]')) go(Math.min(cur + 1, steps.length - 1));
      if (e.target.closest('[data-prev]')) go(Math.max(cur - 1, 0));
    });
    $$('[data-pick]').forEach(a => a.addEventListener('click', () => {
      const box = $$('input[name="service"]', form).find(i => i.value === a.dataset.pick);
      if (box) box.checked = true;
    }));
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const fd = new FormData(form);
      let ok = true;
      ['name', 'phone'].forEach(n => { const el = form.elements[n]; const bad = !el.value.trim(); el.setAttribute('aria-invalid', bad); if (bad) ok = false; });
      if (!ok) return form.querySelector('[aria-invalid="true"]').focus();
      const services = fd.getAll('service').join(', ') || 'Not sure yet';
      const msg = `Quote request from ${fd.get('name')} (${fd.get('phone')}): ${services}. Vehicle: ${[fd.get('year'), fd.get('make'), fd.get('model')].filter(Boolean).join(' ') || 'n/a'}. When: ${fd.get('when')}. Notes: ${fd.get('notes') || '-'}`;
      const done = () => { steps.forEach(s => s.classList.remove('on')); $('.qsteps', form).hidden = true; $('.qdone', form).hidden = false; };
      const endpoint = form.dataset.endpoint;
      if (endpoint) {
        try {
          const r = await fetch(endpoint, { method: 'POST', headers: { Accept: 'application/json' }, body: fd });
          if (!r.ok) throw 0;
          return done();
        } catch { /* fall through to SMS */ }
      }
      // No backend configured: open a pre-filled text message to the shop.
      $('[data-done-msg]', form).textContent = 'Your messages app is opening with your request filled in. Just hit send!';
      done();
      location.href = `sms:${form.dataset.sms}?&body=${encodeURIComponent(msg)}`;
    });
  }

  /* ---- v2: custom cursor (mouse only) ---- */
  const cur = $('.cursor');
  if (cur && finePointer && !reduce) {
    root.classList.add('has-cursor');
    let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y;
    const label = $('b', cur);
    addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; cur.classList.remove('hide'); }, { passive: true });
    d.addEventListener('pointerleave', () => cur.classList.add('hide'));
    addEventListener('pointerdown', () => cur.classList.add('down'));
    addEventListener('pointerup', () => cur.classList.remove('down'));
    d.addEventListener('pointerover', e => {
      const lab = e.target.closest('[data-cursor]'), hov = e.target.closest('a, button, summary, label, input, select, textarea');
      cur.classList.toggle('label', !!lab); label.textContent = lab ? lab.dataset.cursor : '';
      cur.classList.toggle('hover', !lab && !!hov);
    });
    const loop = () => { rx += (x - rx) * 0.18; ry += (y - ry) * 0.18; cur.style.cssText = `--x:${x}px;--y:${y}px;--rx2:${rx}px;--ry2:${ry}px`; requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    $$('.tile').forEach(t => t.addEventListener('pointermove', e => { const r = t.getBoundingClientRect(); t.style.setProperty('--gx', (e.clientX - r.left) + 'px'); t.style.setProperty('--gy', (e.clientY - r.top) + 'px'); }));
  }

  /* ---- v2: one-shot "seen" animations (warranty ring, phone chat) ---- */
  const sio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('seen'); sio.unobserve(e.target); } }), { threshold: .45 });
  $$('.t-warranty, .t-phone').forEach(el => sio.observe(el));

  /* ---- v2: today tile ---- */
  try {
    const big = $('[data-open-big]'), pill = $('[data-open-pill]');
    if (big && pill) {
      const isOpen = pill.classList.contains('is-open');
      big.textContent = isOpen ? 'Open now' : 'Closed';
      big.classList.toggle('closed', !isOpen);
      const li = $('[data-hours] li.today');
      if (li) $('[data-today-hours]').textContent = 'Today: ' + li.lastElementChild.textContent;
    }
  } catch (e) { /* optional */ }

  /* ---- v2: manifesto fallback + marquee skew from scroll speed ---- */
  const words = $$('[data-lit] .w'), marquee = $('.marquee');
  let prevY = scrollY, skew = 0;
  const v2scroll = () => {
    if (!sdSupported && words.length) { const lim = innerHeight * 0.62; words.forEach(w => w.classList.toggle('on', w.getBoundingClientRect().top < lim)); }
    if (marquee && !reduce) { const v = scrollY - prevY; prevY = scrollY; skew += (Math.max(-12, Math.min(12, v * 0.35)) - skew) * 0.3; marquee.style.setProperty('--skew', skew.toFixed(2) + 'deg'); }
  };
  addEventListener('scroll', () => requestAnimationFrame(v2scroll), { passive: true });
  setInterval(() => { if (marquee && Math.abs(skew) > .05) { skew *= .6; marquee.style.setProperty('--skew', skew.toFixed(2) + 'deg'); } }, 120);
  if (reduce) words.forEach(w => w.classList.add('on'));

  onScroll();
})();
