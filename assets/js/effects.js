/* Decorative effects only: no content depends on this file. */
(() => {
  'use strict';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const main = document.querySelector('.page__content');

  /* --- Mosaic band: tiles light up near the pointer, a click sends a wave --- */
  const band = document.querySelector('.mosaic');
  if (band) {
    const canvas = band.firstElementChild;
    const ctx = canvas.getContext('2d');
    const SIZE = 20;
    let cols = 0, rows = 0, heat = [], base = [], waves = [], pointer = null, running = false;

    // Fixed pseudo-random value per tile, so the pattern is the same on every visit.
    const noise = (x, y) => {
      const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
      return v - Math.floor(v);
    };

    const draw = () => {
      ctx.clearRect(0, 0, cols * SIZE, rows * SIZE);
      for (let i = 0; i < heat.length; i++) {
        const a = Math.min(1, base[i] + heat[i]);
        if (a < 0.02) continue;
        ctx.fillStyle = `rgba(166, 40, 15, ${a})`;
        ctx.fillRect((i % cols) * SIZE, Math.floor(i / cols) * SIZE, SIZE - 1, SIZE - 1);
      }
    };

    const frame = (now) => {
      let busy = false;
      waves = waves.filter((w) => now - w.t < 1400);
      for (let i = 0; i < heat.length; i++) {
        const x = (i % cols + 0.5) * SIZE, y = (Math.floor(i / cols) + 0.5) * SIZE;
        let target = 0;
        if (pointer) target = Math.max(0, 1 - Math.hypot(x - pointer.x, y - pointer.y) / 110) * 0.8;
        for (const w of waves) {
          const age = (now - w.t) / 1400;
          const off = Math.abs(Math.hypot(x - w.x, y - w.y) - age * 700);
          target = Math.max(target, (1 - off / 45) * (1 - age));
        }
        heat[i] += (target - heat[i]) * (target > heat[i] ? 0.35 : 0.07);
        if (heat[i] < 0.004 && target <= 0) heat[i] = 0;
        if (Math.abs(target - heat[i]) > 0.004) busy = true;
      }
      draw();
      running = busy || waves.length > 0;
      if (running) requestAnimationFrame(frame);
    };
    const wake = () => {
      if (!running && !calm.matches) { running = true; requestAnimationFrame(frame); }
    };

    const resize = () => {
      const w = band.clientWidth, h = band.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(w / SIZE);
      rows = Math.ceil(h / SIZE);
      heat = new Array(cols * rows).fill(0);
      // Denser towards the right and the bottom edge, quiet behind the title.
      base = heat.map((_, i) => {
        const x = i % cols, y = Math.floor(i / cols);
        const density = 0.1 + 0.45 * (x / cols) ** 2 + 0.3 * (y / rows) ** 3;
        return noise(x, y) < density ? 0.15 + 0.6 * noise(y + 9, x + 4) : 0;
      });
      draw();
    };
    new ResizeObserver(resize).observe(band);

    const locate = (e) => {
      const r = band.getBoundingClientRect();
      return e.clientY > r.top && e.clientY < r.bottom ? { x: e.clientX - r.left, y: e.clientY - r.top } : null;
    };
    addEventListener('pointermove', (e) => {
      const next = e.pointerType === 'mouse' ? locate(e) : null;
      if (next || pointer) { pointer = next; wake(); }
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { pointer = null; wake(); });
    addEventListener('pointerdown', (e) => {
      if (e.target.closest('.masthead, .sidebar')) return;
      const p = locate(e);
      if (p && !calm.matches) { waves.push({ ...p, t: performance.now() }); wake(); }
    }, { passive: true });
  }

  /* --- Portrait: click pixelates it, click again restores it --- */
  const img = document.querySelector('.author__avatar');
  if (img) {
    const button = document.createElement('button');
    const canvas = document.createElement('canvas');
    const small = document.createElement('canvas');
    const steps = [0, 62, 40, 26, 17, 11];   // tiles across; 0 = original photo
    let level = 0, goal = 0, timer = 0;
    button.type = 'button';
    button.className = 'avatar';
    button.setAttribute('aria-label', document.documentElement.lang === 'de' ? 'Porträt verpixeln' : 'Pixelate portrait');
    button.setAttribute('aria-pressed', 'false');
    canvas.width = canvas.height = 372;
    img.replaceWith(button);
    button.append(img, canvas);

    const paint = () => {
      const n = steps[level];
      canvas.classList.toggle('on', n > 0);
      if (!n) return;
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      small.width = small.height = n;
      const s = small.getContext('2d');
      s.imageSmoothingQuality = 'high';
      s.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, n, n);
      const c = canvas.getContext('2d');
      c.imageSmoothingEnabled = false;
      c.drawImage(small, 0, 0, canvas.width, canvas.height);
    };
    const step = () => {
      clearTimeout(timer);
      if (level === goal) return;
      level = calm.matches ? goal : level + Math.sign(goal - level);
      paint();
      timer = setTimeout(step, 65);
    };
    button.addEventListener('click', () => {
      if (!img.naturalWidth) return;
      goal = goal ? 0 : steps.length - 1;
      button.setAttribute('aria-pressed', String(goal > 0));
      step();
    });
  }

  /* --- Publications page: group heading, authors and links into one card --- */
  document.querySelectorAll('.page--publications .page__content > h4').forEach((h) => {
    const card = document.createElement('div');
    card.className = 'pub-card';
    h.before(card);
    let next = h.nextElementSibling;
    card.append(h);
    while (next && next.matches('p, .pub-links')) {
      const el = next;
      next = el.nextElementSibling;
      card.append(el);
    }
  });

  /* --- Cards: light follows the pointer --- */
  const cards = document.querySelectorAll('.pub-card, .page--about #selected-publications + ul > li');
  cards.forEach((c) => c.classList.add('glow'));
  main?.addEventListener('pointermove', (e) => {
    const c = e.target.closest('.glow');
    if (!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty('--x', `${e.clientX - r.left}px`);
    c.style.setProperty('--y', `${e.clientY - r.top}px`);
  }, { passive: true });

  /* --- Click ripple on buttons, navigation and clickable cards --- */
  document.addEventListener('pointerdown', (e) => {
    if (calm.matches || e.button !== 0) return;
    const host = e.target.closest('.pub-link, .site-nav a, .lang-switch a, .page--about #selected-publications + ul > li');
    if (!host) return;
    const r = host.getBoundingClientRect();
    const dot = document.createElement('span');
    dot.className = 'ripple';
    dot.style.left = `${e.clientX - r.left}px`;
    dot.style.top = `${e.clientY - r.top}px`;
    dot.addEventListener('animationend', () => dot.remove());
    host.append(dot);
  }, { passive: true });
})();
