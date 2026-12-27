/* Home screen: Blender pictures of the building, one after another behind the starting menu. The arrow buttons, the dots and the left and right keys step through them; the menu and the film then step aside until the pictures have been left alone for 7 seconds. */
window.HT = window.HT || {};
HT.show = (() => {
  const $ = s => document.querySelector(s), pics = [...document.querySelectorAll('#show img')], dots = $('#showDots'), name = $('#showName'), HOLD = 4100, REST = 7000;   // about 3 seconds clear, plus the fade
  let resting = 0; const clear = () => document.body.classList.contains('pics');
  const back = () => { clearTimeout(resting); document.body.classList.remove('pics'); };
  const browse = i => { if (!open()) return; document.body.classList.add('pics'); clearTimeout(resting); resting = setTimeout(back, REST); go(i); };
  let at = 0, timer = 0, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches, turn = 0;
  const icon = () => { pause.innerHTML = playing ? '<svg viewBox="0 0 12 12"><path d="M2 1h3v10H2zM7 1h3v10H7z"/></svg>' : '<svg viewBox="0 0 12 12"><path d="M2 1l9 5-9 5z"/></svg>'; pause.title = playing ? 'Pause the pictures' : 'Play the pictures'; pause.setAttribute('aria-label', pause.title); };
  const btns = pics.map((p, i) => { const b = document.createElement('button'); b.type = 'button'; b.title = p.alt; b.setAttribute('aria-label', p.alt); b.innerHTML = '<i></i>'; b.addEventListener('click', () => { b.blur(); browse(i); }); dots.append(b); return b; });
  const pause = document.createElement('button'); pause.type = 'button'; pause.id = 'showPause'; pause.addEventListener('click', () => { pause.blur(); playing = !playing; icon(); queue(); if (clear()) { clearTimeout(resting); resting = setTimeout(back, REST); } }); dots.append(pause); icon();
  const open = () => document.body.classList.contains('menu-open') && !document.body.classList.contains('film-open') && !document.hidden;
  const queue = () => { clearTimeout(timer); if (playing) timer = setTimeout(() => open() ? go(at + 1) : queue(), HOLD); };
  async function go(i) {
    i = (i + pics.length) % pics.length; clearTimeout(timer); if (i === at) return queue(); const mine = ++turn, next = pics[i];
    next.classList.add('near'); await Promise.race([next.decode().catch(() => {}), new Promise(r => setTimeout(r, 1500))]); if (mine !== turn) return;   // fade only once the picture is ready
    void next.offsetWidth; pics.forEach(p => { if (p !== next) p.classList.remove('on'); }); next.classList.remove('go'); void next.offsetWidth; next.classList.add('on', 'go'); mark(i);
    setTimeout(() => pics.forEach((p, k) => { if (k !== at) p.classList.remove('near', 'go'); }), 1200);   // only the picture on screen stays in graphics memory
    queue();
  }
  const mark = i => { at = i; btns.forEach((b, k) => b.classList.toggle('on', k === i)); name.textContent = pics[i].alt; };
  mark(0); pics[0].classList.add('near', 'go');
  addEventListener('keydown', e => { if (!open()) return; if (e.key === 'ArrowRight') browse(at + 1); else if (e.key === 'ArrowLeft') browse(at - 1); });
  addEventListener('keydown', e => { if (open() && clear() && ['Escape', 'Enter', ' ', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); back(); } }, true);   // the menu comes back before it takes a key
  for (const [id, d] of [['#showPrev', -1], ['#showNext', 1]]) $(id).addEventListener('click', e => { e.currentTarget.blur(); browse(at + d); });
  $('#show').addEventListener('click', back);
  return { start: queue, go, back, get clear() { return clear(); }, step: d => browse(at + d), get at() { return at; } };
})();
