const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const fine = matchMedia('(hover: hover) and (pointer: fine)');

function scenes(hero) {
  const sources = ['hero.', 'lounge.', 'nightlife.'].map(name =>
    document.querySelector('main picture img[src*="/' + name + '"]')?.closest('picture'));
  if (!sources.every(Boolean)) return;
  const labels = ['Bar', 'Lounge', 'Nightlife'];
  const controls = document.createElement('div');
  controls.className = 'scenes';
  controls.setAttribute('role','group');
  controls.setAttribute('aria-label','Impressionen');
  controls.innerHTML = '<span class="scene-title" aria-live="polite" aria-atomic="true"><b>01</b><i></i><span>Bar</span></span>';
  hero.querySelector('.scroll-hint').after(controls);
  let current = sources[0], index = 0, request = 0, active;
  async function change(step) {
    const id = ++request;
    const target = (index + step + labels.length) % labels.length;
    const next = sources[target].cloneNode(true);
    next.className = 'scene-layer';
    next.setAttribute('aria-hidden','true');
    const img = next.querySelector('img');
    img.loading = 'eager';
    img.alt = '';
    next.querySelectorAll('source,img').forEach(el => el.sizes = '100vw');
    next.style.opacity = '0';
    hero.insertBefore(next,hero.querySelector('.hero-light'));
    try { await img.decode(); } catch { next.remove(); return; }
    if (request !== id) { next.remove(); return; }
    active?.finish();
    const previous = current;
    current = next;
    index = target;
    next.style.opacity = '1';
    next.style.zIndex = '-2';
    controls.style.setProperty('--scene-offset', index*100 + '%');
    controls.querySelector('b').textContent = '0' + (index+1);
    controls.querySelector('.scene-title span').textContent = labels[index];
    active = next.animate([{opacity:0,scale:1.09},{opacity:1,scale:1}],
      {duration:reduced.matches ? 0 : 1050,easing:'cubic-bezier(.22,.67,.15,1)'});
    active.onfinish = () => previous.remove();
  }
  reduced.addEventListener('change', () => active?.finish());
  for (const step of [-1,1]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label',step < 0 ? 'Vorheriges Bild' : 'Nächstes Bild');
    button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>';
    if (step < 0) button.firstChild.style.rotate = '180deg';
    button.onclick = () => change(step);
    controls.append(button);
  }
}
const hero = document.querySelector('.hero');
if (hero) scenes(hero);

for (const el of document.querySelectorAll('.show-media,[data-closeup],a.btn')) {
  const button = el.matches('a.btn');
  let frame;
  function reset() {
    cancelAnimationFrame(frame);
    el.style.removeProperty('rotate');
    el.style.removeProperty('translate');
  }
  el.addEventListener('pointermove', e => {
    if (!fine.matches || reduced.matches || e.pointerType === 'touch') return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX-r.left)/r.width-.5, y = (e.clientY-r.top)/r.height-.5;
      if (button) el.style.translate = x*9+'px '+y*6+'px';
      else {
        el.style.rotate = -y+' '+x+' 0 '+Math.hypot(x,y)*5+'deg';
        el.style.setProperty('--x',(x+.5)*100+'%');
        el.style.setProperty('--y',(y+.5)*100+'%');
      }
    });
  });
  el.addEventListener('pointerleave',reset);
  el.addEventListener('pointercancel',reset);
  reduced.addEventListener('change',reset);
  fine.addEventListener('change',reset);
}
