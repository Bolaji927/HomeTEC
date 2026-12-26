/* The film on the home screen: a small silent loop in the corner that grows into the full film, from the same moment, and shrinks back. The files are in film/; without them the corner goes away. */
window.HT = window.HT || {};
HT.film = (() => {
  const $ = s => document.querySelector(s), wrap = $('#film'), btn = $('#filmBtn'), pip = btn.querySelector('video'), big = $('#filmBig'), box = $('#filmBox'), vid = box.querySelector('video'), still = box.querySelector('canvas'), shut = $('#filmClose'), note = $('#filmNote');
  const from = btn.dataset.from, calm = matchMedia('(prefers-reduced-motion: reduce)'), net = navigator.connection || {}, thrifty = () => net.saveData || /2g/.test(net.effectiveType || '');
  let open = false, busy = 0, ready = false, gone = false;
  const home = () => document.body.classList.contains('menu-open') && !document.hidden;
  const idle = () => { if (!ready) return; if (home() && !open && !calm.matches) pip.play().catch(() => {}); else pip.pause(); };
  const start = () => { if (thrifty() || calm.matches) return; pip.src = from + 'film-small.mp4'; pip.addEventListener('loadeddata', () => { ready = true; pip.classList.add('ready'); idle(); }, { once: true }); pip.addEventListener('error', () => { if (pip.error && pip.error.code === 4 && !ready) { gone = true; wrap.hidden = true; } }); pip.load(); };   // after the building, so it never slows the page
  if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
  new MutationObserver(idle).observe(document.body, { attributes: true, attributeFilter: ['class'] }); document.addEventListener('visibilitychange', idle);
  const small = () => { const a = btn.getBoundingClientRect(), b = box.getBoundingClientRect(); return `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width})`; };
  const keep = v => { const c = still.getContext('2d'); try { c.drawImage(v, 0, 0, still.width, still.height); } catch (_) {} };
  function show() {
    if (open || gone || !home()) return; open = true; clearTimeout(busy); keep(ready ? pip : btn.querySelector('img'));
    const at = ready ? pip.currentTime : 0, wide = Math.max(innerWidth, innerHeight) * (devicePixelRatio || 1);
    big.hidden = false; document.body.classList.add('film-open'); idle(); note.hidden = true;
    const src = from + (wide > 1400 && Math.min(screen.width, screen.height) > 500 && !thrifty() && net.effectiveType !== '3g' ? 'film-1080.mp4' : 'film-720.mp4'); vid.classList.remove('ready');
    if (vid.getAttribute('src') !== src || vid.error) vid.src = src;
    const go = () => { vid.currentTime = at; vid.play().catch(() => {}); }; if (vid.readyState) go(); else vid.addEventListener('loadedmetadata', go, { once: true });
    box.style.transition = 'none'; box.style.transform = small(); void box.offsetWidth; box.style.transition = ''; box.style.transform = ''; big.classList.add('in'); vid.focus({ preventScroll: true });
  }
  function close() {
    if (!open) return; open = false; if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (vid.classList.contains('ready')) { keep(vid); if (ready) pip.currentTime = vid.currentTime; } vid.pause(); vid.classList.remove('ready');
    box.style.transform = small(); big.classList.remove('in');
    busy = setTimeout(() => { big.hidden = true; box.style.transform = ''; document.body.classList.remove('film-open'); idle(); btn.focus({ preventScroll: true }); }, calm.matches ? 0 : 340);
  }
  const toggle = () => { if (vid.paused) vid.play().catch(() => {}); else vid.pause(); }, skip = s => { const d = vid.duration; if (d) vid.currentTime = (vid.currentTime + s + d) % d; };
  for (const e of ['playing', 'seeked']) vid.addEventListener(e, () => { if (open && vid.readyState > 1) vid.classList.add('ready'); });
  vid.addEventListener('error', () => { if (open && /1080/.test(vid.getAttribute('src'))) { const t = vid.currentTime; vid.src = from + 'film-720.mp4'; vid.addEventListener('loadedmetadata', () => { vid.currentTime = t; if (open) vid.play().catch(() => {}); }, { once: true }); } else if (open) { note.textContent = 'The film could not be played. Close it and try again.'; note.hidden = false; } });
  shut.addEventListener('click', close); big.addEventListener('click', e => { if (e.target === big) close(); });
  addEventListener('keydown', e => {   // the film has the keyboard while it is open
    if (!open) return; e.stopImmediatePropagation(); const k = e.key;
    if (k === 'Escape') { e.preventDefault(); close(); }
    else if (k === ' ' && e.target !== shut) { e.preventDefault(); toggle(); }
    else if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); skip(k === 'ArrowLeft' ? -5 : 5); }
    else if (k === 'f' || k === 'F') { e.preventDefault(); if (document.fullscreenElement) document.exitFullscreen(); else if (vid.requestFullscreen) vid.requestFullscreen().catch(() => {}); }
    else if (k === 'Tab') { e.preventDefault(); (document.activeElement === shut ? vid : shut).focus(); }
  }, true);
  return { get gone() { return gone; }, open: show, close, toggle, skip, get isOpen() { return open; } };
})();
