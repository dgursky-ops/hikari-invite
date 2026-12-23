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

  // The scene is drawn from the scroll position; each part of the opening owns a slice of it, and the slices overlap.
  const at = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
  const inOut = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  const out = t => 1 - (1 - t) ** 3.4;
  const fall = t => t * t * (1.6 * t - .6);              // gathers itself, then drops
  const swing = t => { const c = 1.25; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; }; // overshoots a little and settles
  const bump = t => Math.sin(Math.PI * t);
  const lerp = (a, b, t) => a + (b - a) * t;

  // It rests at four stops: the address, the sealed envelope, the letter drawn out, the letter as the page.
  const STOPS = [0, .28, .62, 1];
  const NEXT = { 1: 'Break the seal', 2: 'Unfold the letter' };
  const run = () => scene.offsetHeight - innerHeight;
  const stopY = i => scene.offsetTop + run() * STOPS[i];
  const stops = () => STOPS.map((_, i) => stopY(i));
  let animating = false, tiltX = 0, tiltY = 0;

  function frame() {
    const vh = stage.clientHeight, vw = stage.clientWidth, phone = vw < 760;
    // envelope size on screen (always landscape), and the folded letter's size inside it
    const envW = phone ? vw * .92 : Math.min(vw * .6, vh * .95), envH = envW / (phone ? 1.3 : 1.55);
    const E = envW / vw, L0 = Math.min(.86 * envW / vw, .84 * envH / (vh / 2)), fold = vh / 2 * L0; // height of the folded letter
    const p = Math.min(1, Math.max(0, -scene.getBoundingClientRect().top / run()));

    const shrink = inOut(at(p, 0, .19)), turn = inOut(at(p, .06, .28));
    const crack = at(p, .285, .40), open = inOut(at(p, .335, .48)), slide = out(at(p, .43, .62));
    const drop = fall(at(p, .635, .87)), unfold = swing(at(p, .70, .92)), grow = inOut(at(p, .64, .985));

    const s = stage.style, set = (k, v) => s.setProperty(k, v);
    set('--ew', `${envW.toFixed(1)}px`); set('--eh', `${envH.toFixed(1)}px`);

    // the envelope: shrinks away from the screen, turns over like a card in the hand, later falls out of view
    const a = turn * 180, lift = bump(at(p, .06, .28)), calm = p > .2 && p < .63 ? 1 : 0;
    const ey = lerp(0, vh * (phone ? .13 : .16), slide) + drop * vh * 1.15, roll = lift * -5 - drop * 9;
    const pose = `rotateX(${(lift * 7 + tiltX * calm).toFixed(2)}deg) rotateZ(${roll.toFixed(2)}deg)`;
    set('--front', `translateY(${ey.toFixed(1)}px) scale(${(lerp(1, E, shrink) * (1 + lift * .07)).toFixed(4)}) perspective(${(2200 / E).toFixed(0)}px) ${pose} rotateY(${(-a).toFixed(2)}deg)`);
    set('--back', `translateY(${ey.toFixed(1)}px) scale(${(1 + lift * .07).toFixed(4)}) perspective(2200px) ${pose} rotateY(${(180 - a + tiltY * calm).toFixed(2)}deg)`);
    set('--fv', a < 90 ? 'visible' : 'hidden'); set('--bv', a >= 90 && drop < 1 ? 1 : 0);
    set('--dim', (Math.sin(a * Math.PI / 180) * .5).toFixed(3));

    // the seal breaks in two and the halves fall away
    const c = out(crack), g = crack * crack;
    set('--wl', `translate(${(-46 * c).toFixed(1)}%, ${(130 * g - 16 * c).toFixed(1)}%) rotate(${(-38 * c).toFixed(1)}deg)`);
    set('--wr', `translate(${(52 * c).toFixed(1)}%, ${(150 * g - 10 * c).toFixed(1)}%) rotate(${(46 * c).toFixed(1)}deg)`);
    set('--so', (1 - at(crack, .55, 1)).toFixed(3));

    set('--flap', `${(open * 180).toFixed(1)}deg`);
    set('--fdim', (open < .5 ? open * .9 : (1 - open) * .9).toFixed(3));
    flapWrap.classList.toggle('open', open > .5);

    // the letter: tucked in, drawn out of the pocket, then opened along its fold while it comes towards you
    const inside = -envH / 2 + envH * .07, drawn = vh * (phone ? .13 : .16) - envH / 2 + envH * (phone ? .2 : .07) - fold; // the top edge of the folded letter
    const ls = lerp(L0, 1, grow);
    const ly = lerp(lerp(inside, drawn, slide) + fold, 0, grow);
    set('--letter', `translateY(${(ly - bump(at(p, .62, .82)) * vh * .025).toFixed(1)}px) scale(${ls.toFixed(4)}) rotate(${(-2.2 * slide * (1 - grow)).toFixed(2)}deg)`);
    set('--fold', `${(-180 * (1 - unfold)).toFixed(1)}deg`);
    set('--ldim', (unfold < .5 ? .2 : Math.max(0, 1 - unfold) * .3).toFixed(3));
    set('--lv', p > .3 ? 1 : 0);
    set('--lt', at(p, .84, .97).toFixed(3));
    set('--lg', grow.toFixed(3));

    // at rest on a stop, name the next step
    const stop = STOPS.findIndex(v => Math.abs(v - p) < .004), label = !animating && NEXT[stop];
    const live = turn > .95 && crack < .02;
    seal.classList.toggle('live', live);
    seal.classList.toggle('rest', live && stop === 1 && !animating);
    seal.tabIndex = live ? 0 : -1;
    seal.setAttribute('aria-hidden', String(!live));
    stepBtn.classList.toggle('show', !!label);
    stepBtn.tabIndex = label ? 0 : -1;
    stepBtn.setAttribute('aria-hidden', String(!label));
    if (label && stepBtn.textContent !== label) stepBtn.textContent = label;
  }

  // Play from here to a stop over a fixed time; the reader can take over at any moment.
  let raf = 0, animEnd = 0;
  const dur = (a, b) => Math.min(4200, Math.max(450, 3700 * Math.abs(b - a) / run()));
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

  const onWheel = e => {
    if (e.ctrlKey || !e.deltaY) return;
    wheelGesture(e);
    const dir = Math.sign(e.deltaY);
    if (!captures(dir, gesture === used || performance.now() - animEnd < 500)) return;
    e.preventDefault();
    if (canStep() && strong() && go(dir)) used = gesture;
  };

  let touch = null;
  addEventListener('touchstart', e => {
    gesture++; startY = scrollY; startT = performance.now();
    touch = { y: e.touches[0].clientY, g: gesture };
  }, { passive: true });
  const onTouch = e => {
    if (!touch || e.touches.length > 1) return;
    const dy = touch.y - e.touches[0].clientY, dir = dy >= 0 ? 1 : -1;
    if (!captures(dir, touch.g === used)) return;
    if (e.cancelable) e.preventDefault();
    if (Math.abs(dy) > 24 && canStep() && go(dir)) used = gesture;
  };
  // A listener that may cancel scrolling makes the browser wait for it on every scroll, so these two exist only
  // near the opening. Further down the page scrolls freely, and the envelope is taken off the screen's to-do list.
  let near = null;
  function guard() {
    const now = scrollY <= stopY(3) + innerHeight * .6;
    if (now === near) return;
    near = now;
    const f = near ? addEventListener : removeEventListener;
    f('wheel', onWheel, { passive: false }); f('touchmove', onTouch, { passive: false });
    stage.classList.toggle('away', !near);
  }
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
  const tick = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; guard(); if (near) frame(); }); } };
  addEventListener('scroll', () => {
    if (animating) return;
    tick(); clearTimeout(idle); idle = setTimeout(settle, 160);
  }, { passive: true });
  addEventListener('resize', () => { fitName(); tick(); clearTimeout(idle); idle = setTimeout(settle, 200); });
  addEventListener('load', () => setTimeout(settle, 250));

  scene.classList.add('is-live');
  guard(); fitName(); frame();
  document.fonts && document.fonts.ready.then(() => { fitName(); frame(); });

  // "Open the invitation" plays the whole opening; the seal and the step button play the next step.
  $('[data-open]').addEventListener('click', () => animateTo(stopY(3), dur(scrollY, stopY(3))));
  $$('[data-next]').forEach(b => b.addEventListener('click', () => go(1)));

  // The rest of the letter arrives as it is reached; the signature writes itself.
  $$('.signature path').forEach(p => p.style.setProperty('--len', Math.ceil(p.getTotalLength())));
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: .08 });
  $$('.lb-cols, .sign, [data-reveal]').forEach(el => io.observe(el));

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The waiting envelope leans towards the pointer, as if held.
  if (!still && matchMedia('(pointer: fine)').matches) {
    let tx = 0, ty = 0, on = 0;
    const lean = () => { tiltX += (tx - tiltX) * .1; tiltY += (ty - tiltY) * .1; if (!animating && near) frame(); on = Math.abs(tx - tiltX) + Math.abs(ty - tiltY) > .03 && scrollY < stopY(3) ? requestAnimationFrame(lean) : 0; };
    stage.addEventListener('pointermove', e => { tx = (.5 - e.clientY / innerHeight) * 14; ty = (e.clientX / innerWidth - .5) * 18; if (!on) on = requestAnimationFrame(lean); });
  }
  // While the envelope is being opened, the photographs further down are fetched and decoded, ready before they are reached.
  addEventListener('load', () => (window.requestIdleCallback || (f => setTimeout(f, 600)))(() =>
    $$('main img').forEach(i => { i.loading = 'eager'; i.decode().catch(() => {}); })));
})();
