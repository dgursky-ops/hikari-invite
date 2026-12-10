(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const scene = $('.scene'), stage = $('.stage'), name = $('.ef-name');
  const flapWrap = $('.e-flapwrap'), seal = $('.e-seal'), stepBtn = $('.step-btn');

  // Fit the two name lines to the envelope's width, same size for both.
  function fitName() {
    const lines = $$('.ln-in', name);
    name.style.fontSize = '';
    const max = parseFloat(getComputedStyle(name).fontSize);
    const avail = name.parentElement.clientWidth - parseFloat(getComputedStyle(name.parentElement).paddingLeft) * 2;
    const widest = Math.max(...lines.map(l => l.scrollWidth));
    if (widest > avail) name.style.fontSize = `${Math.floor(max * avail / widest)}px`;
  }

  // The scene is drawn from the scroll position; each part of the opening owns a slice of it.
  const span = (p, a, b) => { const t = Math.min(1, Math.max(0, (p - a) / (b - a))); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;

  // It rests at four stops: the address, the sealed envelope, the letter drawn out, the letter as the page.
  const STOPS = [0, .28, .62, 1];
  const NEXT = { 1: 'Break the seal', 2: 'Unfold the letter' };
  const run = () => scene.offsetHeight - innerHeight;
  const stopY = i => scene.offsetTop + run() * STOPS[i];
  const stops = () => STOPS.map((_, i) => stopY(i));
  let animating = false;

  function frame() {
    const vh = innerHeight, vw = innerWidth;
    // envelope size on screen (always landscape), and the letter's size folded inside it
    const envW = vw < 760 ? vw * .92 : Math.min(vw * .6, vh * .95), envH = envW / (vw < 760 ? 1.3 : 1.55);
    const E = envW / vw, L0 = Math.min(.86 * envW / vw, .86 * envH / vh);
    const p = Math.min(1, Math.max(0, -scene.getBoundingClientRect().top / run()));
    const shrink = span(p, 0, .14), flipOut = span(p, .14, .21), flipIn = span(p, .21, .28);
    const sealOff = span(p, .29, .37), open = span(p, .32, .44), slide = span(p, .44, .62);
    const drop = span(p, .62, .76), grow = span(p, .76, .97);

    const ey = lerp(0, .2 * vh, slide) + lerp(0, .95 * vh, drop);
    const s = stage.style;
    s.setProperty('--ew', `${envW.toFixed(1)}px`);
    s.setProperty('--eh', `${envH.toFixed(1)}px`);
    s.setProperty('--es', lerp(1, E, shrink).toFixed(4));
    s.setProperty('--ey', `${ey.toFixed(1)}px`);
    s.setProperty('--ff', (1 - flipOut).toFixed(4));
    s.setProperty('--fb', flipIn.toFixed(4));
    s.setProperty('--flap', `${(open * 180).toFixed(1)}deg`);
    s.setProperty('--so', (1 - sealOff).toFixed(3));
    s.setProperty('--ss', lerp(1, 1.7, sealOff).toFixed(3));
    s.setProperty('--sy', `${(-60 * sealOff).toFixed(1)}px`);
    s.setProperty('--sr', `${(-25 * sealOff).toFixed(1)}deg`);
    flapWrap.classList.toggle('open', open > .5);

    const ly = lerp(lerp(0, .2 * vh - .6 * envH, slide), 0, drop);
    s.setProperty('--ly', `${ly.toFixed(1)}px`);
    s.setProperty('--ls', lerp(L0, 1, grow).toFixed(4));
    // the letterhead and greeting show as the paper comes out; the rest appears as the envelope falls away
    s.setProperty('--lv', p > .25 ? 'visible' : 'hidden');
    s.setProperty('--lh', slide.toFixed(3));
    s.setProperty('--lt', drop.toFixed(3));
    s.setProperty('--lg', grow.toFixed(3));

    // at rest on a stop, name the next step
    const at = STOPS.findIndex(v => Math.abs(v - p) < .004), label = !animating && NEXT[at];
    const live = flipIn > .9 && sealOff < .1;
    seal.classList.toggle('live', live);
    seal.classList.toggle('rest', live && at === 1 && !animating);
    seal.tabIndex = live ? 0 : -1;
    seal.setAttribute('aria-hidden', String(!live));
    stepBtn.classList.toggle('show', !!label);
    stepBtn.tabIndex = label ? 0 : -1;
    stepBtn.setAttribute('aria-hidden', String(!label));
    if (label && stepBtn.textContent !== label) stepBtn.textContent = label;
  }

  // Play from here to a stop over a fixed time; the reader can take over at any moment.
  let raf = 0, animEnd = 0;
  const dur = (a, b) => Math.min(3600, Math.max(450, 3000 * Math.abs(b - a) / run()));
  function animateTo(y1, ms) {
    cancelAnimationFrame(raf);
    const y0 = scrollY, t0 = performance.now();
    let expected = y0;
    animating = true;
    const step = now => {
      if (Math.abs(scrollY - expected) > 3) { animating = false; frame(); return; }
      const t = Math.min(1, (now - t0) / ms);
      scrollTo(0, y0 + (y1 - y0) * t);
      expected = scrollY;
      if (t < 1) raf = requestAnimationFrame(step);
      else { animating = false; animEnd = now; }
      frame();
    };
    raf = requestAnimationFrame(step);
  }

  // One step forward or back, to the next stop in that direction.
  function go(dir) {
    if (animating) return false;
    const y = scrollY, ys = stops();
    const to = dir > 0 ? ys.find(v => v > y + 4) : ys.slice().reverse().find(v => v < y - 4);
    if (to === undefined) return false;
    animateTo(to, dur(y, to));
    return true;
  }

  // Inside the opening a gesture plays a step instead of scrolling. At the open letter, scrolling on
  // goes into the page, except the tail of the gesture that just unfolded it; scrolling back steps back.
  function captures(dir, same) {
    const y = scrollY, end = stopY(3);
    if (y < end - 2) return true;
    if (y > end + 2) return false;
    return dir < 0 || same;
  }

  // A trackpad swipe sends a long stream of wheel events; it counts as one gesture. A gesture plays a step
  // only if it travels 24px within its first 300 ms, so the fading tail of a swipe never starts one by itself.
  let gesture = 0, used = -1, startY = 0, startT = 0, travel = 0, lastWheel = -1e9, recent = [];
  function wheelGesture(e) {
    const t = e.timeStamp, d = Math.abs(e.deltaY) * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1);
    const gap = t - lastWheel;
    const avg = recent.length ? recent.reduce((a, b) => a + b) / recent.length : 0;
    lastWheel = t; recent.push(d); if (recent.length > 5) recent.shift();
    const flick = !animating && t - startT > 450 && d > 12 && d > avg * 2.2; // a new swipe over a fading one
    if (gap > 180 || flick) { gesture++; startY = scrollY; startT = t; travel = 0; }
    travel += d;
  }
  const strong = () => travel >= 24 && lastWheel - startT <= 300;
  // a gesture that began below the opening (scrolling back up through the page) never steps
  const canStep = () => !animating && gesture !== used && startY <= stopY(3) + 2;

  addEventListener('wheel', e => {
    if (e.ctrlKey || !e.deltaY) return;
    wheelGesture(e);
    const dir = Math.sign(e.deltaY);
    if (!captures(dir, gesture === used || performance.now() - animEnd < 500)) return;
    e.preventDefault();
    if (canStep() && strong() && go(dir)) used = gesture;
  }, { passive: false });

  let touch = null;
  addEventListener('touchstart', e => {
    gesture++; startY = scrollY; startT = performance.now();
    touch = { y: e.touches[0].clientY, g: gesture };
  }, { passive: true });
  addEventListener('touchmove', e => {
    if (!touch || e.touches.length > 1) return;
    const dy = touch.y - e.touches[0].clientY, dir = dy >= 0 ? 1 : -1;
    if (!captures(dir, touch.g === used)) return;
    if (e.cancelable) e.preventDefault();
    if (Math.abs(dy) > 24 && canStep() && go(dir)) used = gesture;
  }, { passive: false });
  addEventListener('touchend', () => { touch = null; }, { passive: true });

  addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key, onControl = document.activeElement && document.activeElement.closest('a, button, input, textarea, select');
    if (onControl && (k === ' ' || k === 'Enter')) return;
    const dir = (k === 'ArrowDown' || k === 'PageDown' || (k === ' ' && !e.shiftKey)) ? 1
      : (k === 'ArrowUp' || k === 'PageUp' || (k === ' ' && e.shiftKey)) ? -1 : 0;
    if (!dir || !captures(dir, false)) return;
    e.preventDefault();
    go(dir);
  });

  // Anything that leaves the opening between two stops (the scrollbar, a resize, a reload) settles on the nearest one.
  function settle() {
    if (animating) return;
    const y = scrollY, ys = stops();
    if (y >= ys[3] - 2) return;
    const to = ys.reduce((a, b) => Math.abs(b - y) < Math.abs(a - y) ? b : a);
    if (Math.abs(to - y) > 3) animateTo(to, dur(y, to));
  }
  let ticking = false, idle = 0;
  const tick = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; frame(); }); } };
  addEventListener('scroll', () => {
    if (animating) return;
    tick(); clearTimeout(idle); idle = setTimeout(settle, 160);
  }, { passive: true });
  addEventListener('resize', () => { fitName(); tick(); clearTimeout(idle); idle = setTimeout(settle, 200); });
  addEventListener('load', () => setTimeout(settle, 250));

  scene.classList.add('is-live');
  fitName(); frame();
  document.fonts && document.fonts.ready.then(() => { fitName(); frame(); });

  // "Open the invitation" plays the whole opening; the seal and the step button play the next step.
  $('[data-open]').addEventListener('click', () => animateTo(stopY(3), dur(scrollY, stopY(3))));
  $$('[data-next]').forEach(b => b.addEventListener('click', () => go(1)));

  // The rest of the letter arrives as it is reached; the signature writes itself.
  $$('.signature path').forEach(p => p.style.setProperty('--len', Math.ceil(p.getTotalLength())));
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: .2 });
  $$('[data-reveal]').forEach(el => [...el.children].forEach((c, i) => c.style.setProperty('--i', i)));
  $$('.lb-cols, .sign, [data-reveal]').forEach(el => io.observe(el));
})();
