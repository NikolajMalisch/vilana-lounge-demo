/* VILANA · static demo. Keep the forms local and independent of motion support. */
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const $ = (selector, root = document) => root.querySelector(selector);
for (const form of all('[data-demo-form]')) form.addEventListener('submit', event => event.preventDefault());

function navigation() {
  const header = $('[data-header]:not([data-solid])');
  const top = $('[data-sentinel]');
  if (top && header && 'IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => header.classList.toggle('is-compact', !entry.isIntersecting)).observe(top);
  }
  const menu = $('[data-menu]');
  if (!menu) return;
  all('nav a', menu).forEach((a,i) => a.style.setProperty('--i',i));
  $('[data-menu-open]')?.addEventListener('click', () => menu.showModal());
  menu.addEventListener('click', event => {
    if (event.target.closest('a, [data-close]')) menu.close();
  });
  matchMedia('(min-width:80rem)').addEventListener('change', event => {
    if (event.matches && menu.open) menu.close();
  });
}

function swipe(area, step) {
  let start;
  area.addEventListener('pointerdown', event => {
    start = null;
    if (!event.isPrimary || event.target.closest('a, button') ||
        (area.matches('.hero') && event.pointerType === 'mouse')) return;
    start = {id:event.pointerId, x:event.clientX, y:event.clientY};
  });
  area.addEventListener('pointercancel', () => { start = null });
  area.addEventListener('pointerup', event => {
    if (!start || event.pointerId !== start.id) return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    start = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)*1.5) step(dx < 0 ? 1 : -1);
  });
}

function scenes(hero) {
  if (!hero) return;
  const anchor = $('.scroll-hint',hero);
  const pictures = [$('picture',hero), ...['lounge','nightlife'].map(name =>
    $('main img[src*="/'+name+'."]')?.closest('picture'))];
  if (!anchor || !pictures.every(Boolean)) return;
  const labels = ['Bar','Lounge','Nightlife'];
  const controls = document.createElement('div');
  controls.className = 'scenes';
  controls.setAttribute('role','group');
  controls.setAttribute('aria-label','Impressionen');
  controls.innerHTML = '<span class="scene-title" aria-live="polite" aria-atomic="true"><b>01</b><i aria-hidden="true"></i><span>Bar</span></span>';
  anchor.after(controls);
  const name = $('.scene-title span',controls);
  let current = pictures[0], index = 0, target = 0, busy = false, fade, caption;

  // Keep the previous frame fully opaque until the new one has decoded and faded in.
  // Rapid input changes only the destination, never the number of composited layers.
  async function render() {
    if (busy) return;
    busy = true;
    try {
      while (index !== target) {
        const id = target;
        const next = pictures[id].cloneNode(true);
        next.dataset.pending = '';
        next.setAttribute('aria-hidden','true');
        next.style.opacity = '0';
        const img = $('img',next);
        img.alt = '';
        img.loading = 'eager';
        all('source,img',next).forEach(el => { el.sizes = '(max-aspect-ratio: 1/1) 145vh, 100vw' });
        current.after(next);
        try { await img.decode() }
        catch {
          next.remove();
          if (id === target) target = index;
          continue;
        }
        if (target !== id) { next.remove(); continue }
        index = id;
        delete next.dataset.pending;
        next.dataset.scene = labels[id];
        next.style.removeProperty('opacity');
        controls.style.setProperty('--scene-offset', (id * 100) + '%');
        $('b',controls).textContent = '0'+(id + 1);
        name.textContent = labels[id];
        if (!reduced.matches && next.animate) {
          caption = name.animate([{opacity:0,transform:'translateY(4px)'},{opacity:1,transform:'none'}],
            { duration:410,easing:'ease-out' });
          fade = next.animate([{opacity:0},{opacity:1}], { duration:820,easing:'cubic-bezier(.38,0,.2,1)' });
          await fade.finished.catch(() => {});
        }
        current.remove();
        current = next;
      }
    } finally { busy = false }
  }
  const change = step => {
    target = (target + step + labels.length) % labels.length;
    render();
  };
  for (const step of [-1,1]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label',step < 0 ? 'Vorheriges Bild' : 'Nächstes Bild');
    button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>';
    button.addEventListener('click', () => change(step));
    controls.append(button);
  }
  controls.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      change(event.key === 'ArrowRight' ? 1 : -1);
    }
  });
  reduced.addEventListener('change', () => { fade?.finish(); caption?.finish() });
  swipe(hero,change);
}

function entrances() {
  if (!('IntersectionObserver' in window)) return;
  const hero = $('.hero');
  if (hero) new IntersectionObserver(([entry]) => hero.classList.toggle('is-offstage', !entry.isIntersecting)).observe(hero);
  const observer = new IntersectionObserver(entries => {
    let count = 0;
    for (const {target, isIntersecting, boundingClientRect} of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      // Avoid replaying an entrance when following an anchor or restoring scroll position.
      if (reduced.matches || boundingClientRect.top < innerHeight*.38) continue;
      if (target.closest('[data-reveal="cascade"]')) {
        target.style.setProperty('--delay',Math.min(3,count++)*62+'ms');
      }
      target.classList.add('vl-in');
      const clear = () => {
        target.classList.remove('vl-in');
        target.style.removeProperty('--delay');
        target.removeEventListener('animationend',clear);
        target.removeEventListener('animationcancel',clear);
      };
      target.addEventListener('animationend',clear);
      target.addEventListener('animationcancel',clear);
    }
  },{threshold:0});
  all('main [data-split], main [data-reveal="rule"], main [data-reveal="list"], main .frame:not(.show-media), main .bleed')
    .forEach(el => observer.observe(el));
}

function gallery(box) {
  if (!box) return;
  const shots = all('[data-shot]'), figures = all('[data-track] figure',box);
  const track = $('[data-track]',box);
  if (!track || !shots.length || shots.length !== figures.length) return;
  let index = 0;
  function show(next) {
    index = (next + figures.length) % figures.length;
    figures.forEach((fig,i) => {
      fig.classList.toggle('is-active', i === index);
      fig.toggleAttribute('inert', i !== index);
    });
    $('[data-count]',box).textContent = (index+1)+' / '+figures.length;
    $('[data-live]',box).textContent = 'Bild '+(index+1)+' von '+figures.length+': '+$('figcaption',figures[index]).textContent;
  }
  shots.forEach((button,id) => button.addEventListener('click', () => {
    show(id);
    box.showModal();
  }));
  $('[data-close]',box).addEventListener('click', () => box.close());
  all('[data-step]',box).forEach(button => button.addEventListener('click', () => show(index+Number(button.dataset.step))));
  box.addEventListener('keydown', event => {
    const positions = {ArrowLeft:index-1, ArrowRight:index+1, Home:0, End:figures.length-1};
    if (Object.hasOwn(positions,event.key)) {
      event.preventDefault();
      show(positions[event.key]);
    }
  });
  box.addEventListener('close', () => shots[index].focus());
  track.addEventListener('dragstart', e => e.preventDefault());
  swipe(track, step => show(index+step));
}

function programme(filter) {
  const list = document.getElementById(filter.dataset.filter);
  if (!list) return;
  const articles = all('[data-category]',list);
  const nav = $('[data-rail-nav="'+list.id+'"]');
  const [prev,next] = nav ? all('button',nav) : [];
  let visible = articles, frame, selected = 0, fade;
  function update() {
    if (!nav) return;
    const left = list.getBoundingClientRect().left;
    const atEnd = list.scrollLeft + list.clientWidth >= list.scrollWidth - 4;
    let distance = Infinity;
    visible.forEach((item,i) => {
      const delta = Math.abs(item.getBoundingClientRect().left-left);
      if (delta < distance) { distance = delta; selected = i }
    });
    if (atEnd && list.scrollLeft > 4) selected = visible.length-1;
    $('[data-count]',nav).textContent = (selected+1)+' / '+visible.length;
    prev.disabled = list.scrollLeft < 4;
    next.disabled = atEnd;
  }
  if (nav) {
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    list.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('resize',schedule,{passive:true});
    [prev,next].forEach((button,i) => button.addEventListener('click', () => {
      const item = visible[selected+(i ? 1 : -1)];
      if (item) list.scrollTo({left:item.offsetLeft-visible[0].offsetLeft,behavior:reduced.matches?'instant':'smooth'});
    }));
    update();
  }
  filter.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.getAttribute('aria-pressed') === 'true') return;
    all('button',filter).forEach(b => b.setAttribute('aria-pressed',String(b===button)));
    articles.forEach(a => { a.hidden = !!button.dataset.value && a.dataset.category !== button.dataset.value });
    visible = articles.filter(a => !a.hidden);
    list.scrollLeft = 0;
    update();
    fade?.cancel();
    if (!reduced.matches && list.animate) {
      fade = list.animate([{opacity:.42},{opacity:1}],{duration:320,easing:'ease-out'});
    }
  });
  reduced.addEventListener('change', () => fade?.cancel());
}

navigation();
all('[data-filter]').forEach(programme);
gallery($('[data-lightbox]'));
scenes($('.is-home .hero'));
entrances();
