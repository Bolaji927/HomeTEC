/* The film on the home screen: the first 3 seconds sway back and forth in the corner; a click fills the screen with the whole film, from the moment on show. The files are in film/; without them the corner goes away. */
window.HT = window.HT || {};
HT.film = (() => {
  const $ = s => document.querySelector(s), wrap = $('#film'), btn = $('#filmBtn'), pip = btn.querySelector('video'), big = $('#filmBig'), box = $('#filmBox'), vid = box.querySelector('video'), still = box.querySelector('canvas'), shut = $('#filmClose'), note = $('#filmNote'), body = document.body;
  const from = btn.dataset.from, calm = matchMedia('(prefers-reduced-motion: reduce)'), net = navigator.connection || {}, thrifty = () => net.saveData || /2g/.test(net.effectiveType || '');
  let open = false, busy = 0, quiet = 0, ready = false, gone = false;
  const home = () => body.classList.contains('menu-open') && !document.hidden;
  const idle = () => { if (!ready) return; if (home() && !open && !body.classList.contains('pics') && !calm.matches) pip.play().catch(() => {}); else pip.pause(); };
  const start = () => { if (thrifty() || calm.matches) return; pip.src = from + 'film-teaser.mp4'; pip.addEventListener('loadeddata', () => { ready = true; pip.classList.add('ready'); idle(); }, { once: true }); pip.addEventListener('error', () => { if (pip.error && pip.error.code === 4 && !ready) { gone = true; wrap.hidden = true; } }); pip.load(); };   // after the building, so it never slows the page
  if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
  new MutationObserver(idle).observe(body, { attributes: true, attributeFilter: ['class'] }); document.addEventListener('visibilitychange', idle);
  const small = () => { const a = btn.getBoundingClientRect(), b = box.getBoundingClientRect(); return `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width})`; };
  const keep = v => { const c = still.getContext('2d'); try { c.drawImage(v, 0, 0, still.width, still.height); } catch (_) {} };
  const stir = () => { big.classList.remove('quiet'); clearTimeout(quiet); quiet = setTimeout(() => big.classList.add('quiet'), 2600); };   // the Close button leaves the picture when nobody moves
  function show() {
    if (open || gone || !home()) return; open = true; clearTimeout(busy); HT.show.back(); keep(ready ? pip : btn.querySelector('img'));
    const at = ready ? 1.5 * (1 - Math.cos(pip.currentTime * Math.PI / 3)) : 0, wide = Math.max(innerWidth, innerHeight) * (devicePixelRatio || 1);   // film-teaser.mp4 plays seconds 0 to 3 and back along a cosine
    big.hidden = false; body.classList.add('film-open'); idle(); note.hidden = true; stir();
    const src = from + (wide > 1400 && Math.min(screen.width, screen.height) > 500 && !thrifty() && net.effectiveType !== '3g' ? 'film-1080.mp4' : 'film-720.mp4'); vid.classList.remove('ready');
    if (vid.getAttribute('src') !== src || vid.error) vid.src = src;
    const go = () => { vid.currentTime = at; vid.play().catch(() => {}); }; if (vid.readyState) go(); else vid.addEventListener('loadedmetadata', go, { once: true });
    box.style.transition = 'none'; box.style.opacity = ''; box.style.transform = small(); void box.offsetWidth; box.style.transition = ''; box.style.transform = ''; big.classList.add('in'); vid.focus({ preventScroll: true });
    busy = setTimeout(() => { if (open && big.requestFullscreen) big.requestFullscreen().catch(() => {}); }, calm.matches ? 0 : 380);   // it fills the window first, then the whole screen where the browser allows it
  }
  function close() {
    if (!open) return; clearTimeout(busy); if (document.fullscreenElement === big) return void document.exitFullscreen().catch(() => {});   // comes back here once the window is there again
    open = false; if (vid.classList.contains('ready')) keep(vid); vid.pause(); vid.classList.remove('ready'); clearTimeout(quiet);
    box.style.transform = small(); box.style.opacity = 0; big.classList.remove('in'); body.classList.remove('film-open'); idle(); btn.focus({ preventScroll: true });
    busy = setTimeout(() => { big.hidden = true; box.style.transform = box.style.opacity = ''; }, calm.matches ? 0 : 360);
  }
  let full = false; document.addEventListener('fullscreenchange', () => { const now = document.fullscreenElement === big; if (full && !now) { full = false; close(); } else full = now; });   // Esc leaves the full screen and the film together
  for (const e of ['pointermove', 'pointerdown', 'keydown']) big.addEventListener(e, stir);
  const toggle = () => { if (vid.paused) vid.play().catch(() => {}); else vid.pause(); }, skip = s => { const d = vid.duration; if (d) vid.currentTime = (vid.currentTime + s + d) % d; };
  for (const e of ['playing', 'seeked']) vid.addEventListener(e, () => { if (open && vid.readyState > 1) vid.classList.add('ready'); });
  vid.addEventListener('error', () => { if (open && /1080/.test(vid.getAttribute('src'))) { const t = vid.currentTime; vid.src = from + 'film-720.mp4'; vid.addEventListener('loadedmetadata', () => { vid.currentTime = t; if (open) vid.play().catch(() => {}); }, { once: true }); } else if (open) { note.textContent = 'The film could not be played. Close it and try again.'; note.hidden = false; } });
  shut.addEventListener('click', close); big.addEventListener('click', e => { if (e.target === big) close(); });
  addEventListener('keydown', e => {   // the film has the keyboard while it is open
    if (!open) return; e.stopImmediatePropagation(); const k = e.key;
    if (k === 'Escape') { e.preventDefault(); close(); }
    else if (k === ' ' && e.target !== shut) { e.preventDefault(); toggle(); }
    else if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); skip(k === 'ArrowLeft' ? -5 : 5); }
    else if (k === 'Tab') { e.preventDefault(); (document.activeElement === shut ? vid : shut).focus(); }
  }, true);
  return { get gone() { return gone; }, open: show, close, toggle, skip, get isOpen() { return open; } };
})();
