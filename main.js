{
  const all = (s) => [...document.querySelectorAll(s)];
  const $ = (id) => document.getElementById(id);

  // ---- Gems, blocks and projects (these also work with a plain click) ----
  let gems = 0;
  function pop(from, src) {
    const box = from.getBoundingClientRect();
    const img = new Image();
    img.src = src;
    img.alt = '';
    img.className = 'pop';
    img.style.left = box.left + box.width / 2 - 22 + scrollX + 'px';
    img.style.top = box.top + scrollY + 'px';
    document.body.append(img);
    setTimeout(() => img.remove(), 900);
  }
  function foundGem(from) {
    gems += 1;
    $('count').textContent = gems;
    $('done').textContent = gems === 4 ? 'You found all four gems. Thanks for exploring.' : `Gems found so far: ${gems} of 4.`;
    pop(from, 'img/gem.png');
  }
  function pick(b) {
    if (b.classList.contains('got')) return;
    foundGem(b);
    b.classList.add('got');
  }
  function bump(b) {
    b.classList.add('hit');
    setTimeout(() => b.classList.remove('hit'), 260);
    if (b.dataset.x && !b.dataset.used) {
      b.dataset.used = 'yes';
      b.firstElementChild.src = 'img/usedblock.png';
      foundGem(b);
    }
  }
  function openProject(article) {
    const chest = article.querySelector('.chest img');
    if (chest) { chest.src = 'img/chest_open.png'; chest.height = 14; }
    release();
    $(article.querySelector('[data-open]').dataset.open).showModal();
  }
  for (const b of all('.find')) b.onclick = () => pick(b);
  for (const b of all('button.block')) b.onclick = () => bump(b);
  for (const b of all('[data-open]')) b.onclick = () => openProject(b.closest('article'));
  for (const d of all('dialog')) d.onclick = (e) => {
    const r = d.getBoundingClientRect();
    const outside = e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
    if (outside || e.target.closest('[data-close]')) d.close();
  };
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(document.querySelector('footer .btn').textContent);
      $('copy').textContent = 'Copied';
    } catch { $('copy').textContent = 'Select the address to copy it'; }
    setTimeout(() => { $('copy').textContent = 'Copy address'; }, 2000);
  };

  // ---- The world is measured from the page, so it fits any screen width ----
  const W = 48, H = 72, FEET = 12;           // player size, and how far the feet sit inside its sides
  const SPEED = 300, JUMP = 640, GRAVITY = 1450, CLIMB = 260;
  const hero = $('hero'), rope = document.querySelector('.rope');
  let ledges = [], blocks = [], cards = [], ropeX = 0, ropeTop = 0, ropeEnd = 0, lake = 0, wide = 0, floor = 0;

  const rect = (el) => {
    const r = el.getBoundingClientRect();
    return { el, l: r.left + scrollX, r: r.right + scrollX, t: r.top + scrollY, b: r.bottom + scrollY };
  };
  function measure() {
    wide = document.documentElement.clientWidth;
    const s = rect(document.querySelector('.stage')), px = (s.r - s.l) / 400;
    const top = s.t + 144 * px;
    lake = rect($('contact')).t;
    floor = rect($('contact')).b - 32;
    rope.style.top = top - rect(document.querySelector('main')).t + 'px';
    const cave = rect(document.querySelector('.edge')).t + 28;
    const ground = (y, l = -99, r = wide + 99) => ({ l, r, t: y, dig: true });
    blocks = all('.block').map(rect);
    cards = all('article').map(rect);
    ledges = [
      ground(top, -99, s.l + 188 * px), ground(top, s.l + 215 * px),   // the gap is the pool, you can fall in
      ground(cave), ground(lake),
      { l: -99, r: wide + 99, t: floor, solid: true },
      ...blocks,
      ...all('.plank, .bag span, article').map(rect),
      ...all('.room').map(rect).map((r) => ({ l: r.l, r: r.r, t: r.b - 12 })),
    ];
    const rp = rect(rope);
    ropeX = (rp.l + rp.r) / 2; ropeTop = top; ropeEnd = lake;
    return { x: s.l + 262 * px - W / 2, y: top - H };
  }

  // ---- Controls ----
  const held = {};
  const NAMES = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', Space: 'up', ArrowDown: 'down', KeyS: 'down' };
  let follow = false, near = null;
  function release() { for (const k of ['left', 'right', 'up', 'down']) held[k] = false; }
  function press(k) {
    if (!held[k]) {
      if (k === 'up') p.wantJump = true;
      if (k === 'down') p.wantDown = true;
    }
    held[k] = true;
    follow = true;
  }
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
    const onControl = e.target.closest?.('a, button');
    if (onControl && (e.code === 'Space' || e.code === 'Enter')) return;
    if ((e.code === 'KeyE' || e.code === 'Enter') && near) { e.preventDefault(); openProject(near); return; }
    const k = NAMES[e.code];
    if (!k) return;
    e.preventDefault();
    if (!e.repeat) press(k);
  });
  addEventListener('keyup', (e) => { if (NAMES[e.code]) held[NAMES[e.code]] = false; });
  addEventListener('blur', release);
  // Scrolling by hand takes the camera back until the next move
  for (const type of ['wheel', 'touchmove']) addEventListener(type, () => { follow = false; }, { passive: true });
  for (const b of all('#pad button')) {
    const k = b.dataset.key;
    const off = () => { held[k] = false; b.classList.remove('on'); };
    b.onpointerdown = (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); press(k); };
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = off;
    b.oncontextmenu = (e) => e.preventDefault();
  }
  $('open').onclick = () => near && openProject(near);
  // Menu links bring the player along
  for (const a of all('a[href^="#"]')) a.addEventListener('click', () => {
    follow = false;
    const id = a.getAttribute('href').slice(1);
    if (id === 'top') Object.assign(p, start);
    else p.y = rect($(id)).t + (id === 'contact' ? 20 : -H);
    Object.assign(p, { vx: 0, vy: 0, on: null, skip: null, rope: false });
  });

  // ---- Player ----
  let start = measure();
  const p = { x: start.x, y: start.y, vx: 0, vy: 0, on: null, skip: null, jumps: 0, rope: false, wantJump: false, wantDown: false };

  function dirt() {
    for (let i = 0; i < 8; i++) {
      const d = document.createElement('div');
      d.className = 'dirt';
      d.style.left = p.x + W / 2 - 4 + 'px';
      d.style.top = p.y + H - 4 + 'px';
      d.style.setProperty('--dx', (i - 3.5) * 14 + 'px');
      d.style.setProperty('--dy', -20 - (i % 3) * 16 + 'px');
      document.body.append(d);
      setTimeout(() => d.remove(), 520);
    }
  }

  function step(dt) {
    const dir = (held.right ? 1 : 0) - (held.left ? 1 : 0);
    const mid = p.x + W / 2, wet = p.y + H > lake + 24;
    const atRope = Math.abs(mid - ropeX) < 26 && p.y + H > ropeTop - 2 && p.y < ropeEnd;

    if (!p.rope && atRope && ((held.up && p.y + H > ropeTop + 6) || (held.down && !(p.on?.solid)))) {
      p.rope = true; p.on = null; p.skip = null; p.jumps = 0;
    }
    if (p.rope) {
      p.wantJump = p.wantDown = false;
      p.x += (ropeX - W / 2 - p.x) * Math.min(1, dt * 18);
      p.y += ((held.down ? 1 : 0) - (held.up ? 1 : 0)) * CLIMB * dt;
      p.vy = 0;
      if (p.y + H <= ropeTop) { p.y = ropeTop - H; p.rope = false; held.up = false; }
      else if (p.y + H >= ropeEnd && held.down) { p.rope = false; p.y = ropeEnd - H; held.down = false; }
      else if (dir) { p.rope = false; p.vy = -260; p.vx = dir * SPEED; p.jumps = 1; }
      return;
    }

    p.vx += (dir * SPEED - p.vx) * Math.min(1, dt * 14);
    p.x = Math.max(0, Math.min(wide - W, p.x + p.vx * dt));

    if (wet) p.jumps = 0;   // keep jumping to swim
    if (p.wantJump && p.jumps < 2) { p.vy = -JUMP * (wet ? .75 : 1); p.jumps += 1; p.on = null; }
    if (p.wantDown && p.on && !p.on.solid) { if (p.on.dig) dirt(); p.skip = p.on; p.on = null; p.vy = 120; }
    p.wantJump = p.wantDown = false;

    const oldHead = p.y, oldFeet = p.y + H;
    p.vy = Math.min(p.vy + GRAVITY * (wet ? .35 : 1) * dt, wet ? 190 : 760);
    p.y += p.vy * dt;
    const l = p.x + FEET, r = p.x + W - FEET;

    if (p.vy < 0) {
      for (const b of blocks) if (r > b.l && l < b.r && oldHead >= b.b - 2 && p.y < b.b) { p.y = b.b; p.vy = 40; bump(b.el); break; }
    }
    const wasOn = p.on;
    p.on = null;
    if (p.vy >= 0) {
      let best = null;
      for (const g of ledges) {
        if (g === p.skip || r <= g.l || l >= g.r) continue;
        if (oldFeet <= g.t + 2 && p.y + H >= g.t && (!best || g.t < best.t)) best = g;
      }
      if (best) { p.y = best.t - H; p.vy = 0; p.on = best; p.jumps = 0; }
      else if (wasOn) p.jumps = Math.max(p.jumps, 1);
    }
    if (p.skip && p.y > p.skip.t) p.skip = null;
    if (p.y + H > floor + 4) { p.y = floor - H; p.vy = 0; }
  }

  function touch() {
    const box = { l: p.x + 6, r: p.x + W - 6, t: p.y + 6, b: p.y + H };
    const hits = (r) => box.r > r.l && box.l < r.r && box.b > r.t && box.t < r.b;
    for (const g of all('.find:not(.got)')) if (hits(rect(g))) pick(g);
    for (const c of all('.coin:not(.got)')) if (hits(rect(c))) { pop(c, 'img/coin.png'); c.classList.add('got'); }
    near = p.rope ? null : cards.find(hits)?.el ?? null;
    const open = $('open');
    open.hidden = !near;
    if (near) {
      const label = matchMedia('(pointer: coarse)').matches ? 'Open project' : 'Press E to open';
      if (open.textContent !== label) open.textContent = label;
      const x = Math.max(8, Math.min(wide - open.offsetWidth - 8, p.x + W / 2 - open.offsetWidth / 2));
      open.style.transform = `translate(${Math.round(x)}px, ${Math.round(p.y - 54)}px)`;
    }
  }

  function draw() {
    const dir = (held.right ? 1 : 0) - (held.left ? 1 : 0);
    if (dir) p.face = dir;
    const swing = p.rope && Math.floor(p.y / 26) % 2 ? -1 : 1;
    hero.className = p.rope ? 'climb' : !p.on ? 'air' : dir ? 'walk' : '';
    hero.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) scaleX(${p.rope ? swing : p.face === -1 ? -1 : 1})`;
  }

  let last = 0;
  function frame(now) {
    let dt = Math.min(.05, (now - last) / 1000 || 0);
    last = now;
    if (!document.querySelector('dialog[open]')) {
      while (dt > 0) { step(Math.min(dt, 1 / 120)); dt -= 1 / 120; }
      touch();
      draw();
      if (follow) {
        const want = Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight, p.y + H / 2 - innerHeight * .5));
        const gap = want - scrollY;
        if (Math.abs(gap) > 1) scrollTo({ top: scrollY + (Math.abs(gap) < 8 ? gap : gap * .14), behavior: 'instant' });
      }
    }
    requestAnimationFrame(frame);
  }

  // Keep the player on the same ledge when the layout changes
  function relayout() {
    const i = p.on ? ledges.indexOf(p.on) : -1;
    const share = p.x / Math.max(1, wide - W);
    const oldWide = wide;
    start = measure();
    if (oldWide !== wide) p.x = share * (wide - W);
    if (i >= 0 && ledges[i]) { p.on = ledges[i]; p.y = p.on.t - H; }
  }
  new ResizeObserver(relayout).observe(document.body);
  document.fonts?.ready.then(relayout);
  addEventListener('load', relayout);
  requestAnimationFrame(frame);
}
