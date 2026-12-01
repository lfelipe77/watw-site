(() => {
  const d = document, $$ = (q, el = d) => [...el.querySelectorAll(q)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function type(p) {
    if (p.dataset.done) return; p.dataset.done = 1;
    const full = p.textContent; if (reduce) return;
    p.textContent = ''; p.classList.add('typing-on'); let i = 0;
    const tick = () => { p.textContent = full.slice(0, ++i); if (i < full.length) setTimeout(tick, 22); else p.classList.remove('typing-on'); };
    setTimeout(tick, 500);
  }
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('shown'); const p = e.target.querySelector('[data-type]'); if (p) type(p); io.unobserve(e.target); } }), { threshold: .35 });
  $$('.mod').forEach(m => io.observe(m));
  $$('[data-pick-wrap]').forEach(w => w.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('button', w).forEach(x => x.classList.toggle('on', x === b)); }));
})();
