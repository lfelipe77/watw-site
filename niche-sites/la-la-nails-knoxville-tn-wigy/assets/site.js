/* Shared page behaviour: scroll reveal, open-now badge, sticky bar, year. */
(() => {
  const D = JSON.parse(document.getElementById('site-data').textContent);
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' }) : null;
  document.querySelectorAll('.reveal').forEach(el => io ? io.observe(el) : el.classList.add('in'));

  // open / closed status in the business time zone, computed from the real opening hours
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: D.tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
  const now = (+p.hour % 24) * 60 + +p.minute;
  const m = hm => { const [h, mi] = hm.split(':').map(Number); return h * 60 + mi; };
  const fmt = hm => { const [h, mi] = hm.split(':').map(Number); return new Date(Date.UTC(2000, 0, 1, h, mi)).toLocaleTimeString(D.locale, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }); };
  const dayName = i => new Date(Date.UTC(2023, 0, 1 + i)).toLocaleDateString(D.locale, { weekday: 'long', timeZone: 'UTC' });
  let txt = '', open = false;
  const today = (D.hours[wd] || []);
  const cur = today.find(([o, c]) => now >= m(o) && now < (m(c) || 1440));
  if (cur) { open = true; txt = (cur[0] === '00:00' && cur[1] === '24:00') ? D.t2.open24 : D.t2.openUntil.replace('{t}', fmt(cur[1])); }
  else {
    const later = today.find(([o]) => m(o) > now);
    if (later) txt = D.t2.opensAt.replace('{t}', fmt(later[0]));
    else for (let i = 1; i <= 7; i++) { const d = (wd + i) % 7; const r = D.hours[d] || []; if (r.length) { txt = D.t2.opensDay.replace('{d}', dayName(d)).replace('{t}', fmt(r[0][0])); break; } }
  }
  document.querySelectorAll('[data-open]').forEach(el => { el.textContent = txt; el.closest('[data-open-wrap]')?.classList.toggle('is-open', open); });
  document.querySelectorAll('[data-today]').forEach(el => { if (+el.dataset.today === wd) el.classList.add('today'); });

  // hide the sticky bar while the booking widget is on screen
  const bar = document.querySelector('.mbar'), bk = document.getElementById('book');
  if (bar && bk && io) new IntersectionObserver(es => es.forEach(e => bar.style.transform = e.isIntersecting ? 'translateY(110%)' : ''), { threshold: .15 }).observe(bk);
  if (bar) bar.style.transition = 'transform .3s ease';
  document.querySelectorAll('[data-year]').forEach(el => el.textContent = new Date().getFullYear());
})();
