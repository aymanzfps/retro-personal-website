// Hidden gems: dig, read the distance to the nearest gem, find them all before the oil runs out.
const COLS = 9, ROWS = 10, T = 20;      // row 0 is the surface, one tile is 20 art pixels
const GROUND = 92, HEIGHT = 280;        // art pixels from the top of the picture
const DIRT = 0, ROCK = 1, OPEN = 2, CAN = 3;
const HINT_COST = 2, CAN_OIL = 4;

// slack: how much more oil you get than the built-in solver needs
const CAVES = [
  { name: 'Topsoil',      gem: 'Topaz',    n: 2, rocks: 5,  cans: 0, slack: 1.8,  dirt: ['#74344a', '#5e2440', '#8f4a55'], col: ['#fff6d8', '#ffd97d', '#e59a3c', '#9c5a24'] },
  { name: 'Root cellar',  gem: 'Emerald',  n: 3, rocks: 8,  cans: 1, slack: 1.6,  dirt: ['#6b3f3a', '#54302f', '#86564a'], col: ['#e6ffd8', '#7cdc8a', '#2fa36a', '#1c5f4c'] },
  { name: 'Clay pit',     gem: 'Ruby',     n: 3, rocks: 11, cans: 1, slack: 1.45, dirt: ['#8a3a3a', '#702c34', '#a8524a'], col: ['#ffe3dc', '#ff7a7a', '#d9344f', '#861c40'] },
  { name: 'Flooded shaft', gem: 'Sapphire', n: 4, rocks: 12, cans: 1, slack: 1.35, dirt: ['#2f4f6b', '#243d58', '#416a83'], col: ['#e0f6ff', '#7cc4ff', '#3a78e0', '#26408f'] },
  { name: 'Violet deep',  gem: 'Amethyst', n: 4, rocks: 15, cans: 2, slack: 1.25, dirt: ['#573a78', '#452c63', '#714f92'], col: ['#fbe6ff', '#d79aff', '#9a4fe0', '#562a94'] },
  { name: 'The core',     gem: 'Diamond',  n: 5, rocks: 17, cans: 2, slack: 1.15, dirt: ['#4a3348', '#382538', '#63485f'], col: ['#ffffff', '#d8f6f2', '#8fd3d8', '#4c8a9c'] },
];
const SHAPES = [
  ['....abbc....', '..aabbbccc..', '.aabbbbbccc.', 'aabbbbbbbccd', 'ddddddddddd.', '.dbbbbbbbcd.', '..dbbbbbcd..', '...dbbbcd...', '....dbcd....', '.....dd.....'],
  ['...aabbbc...', '..abbbbbcc..', '.abdddddbcc.', '.abdaabcbcc.', '.abdabbcbcc.', '.abdabbcbcc.', '.abdbbccbcc.', '.dbdddddccd.', '..dbbccccd..', '...dddddd...'],
  ['.aabbbbbcc..', 'aabbabbbccc.', 'abbabbbbbccd', 'dddddddddddd', '.dbabbbbccd.', '..dbabbccd..', '...dbabcd...', '....dbcd....', '.....dd.....', '............'],
];
const GEMS = CAVES.map((c, i) => sprite(SHAPES[[0, 1, 2, 0, 1, 2][i]], { a: c.col[0], b: c.col[1], c: c.col[2], d: c.col[3] }));
const CAN_ART = sprite(['...yyy....', '..y...y...', '...kkk....', '.rrrrrrr.k', '.rRRRRRrk.', '.rwwwwRr..', '.rwyywRr..', '.rwwwwRr..', '.rRRRRRr..', '.rrrrrrr..'], { y: '#ffd97d', k: '#fff3d6', r: '#7d2f35', R: '#e0604a', w: '#fff3d6' });
const DIGITS = ['.###.#...##...##...##...##...#.###.', '..#...##....#....#....#....#...###.', '.###.#...#....#...#...#...#...#####', '####.....#....#.###.....#....#####.', '...#...##..#.#.#..#.#####...#....#.', '######....####.....#....##...#.###.', '.###.#....#....####.#...##...#.###.', '#####....#...#...#....#....#....#..', '.###.#...##...#.###.#...##...#.###.', '.###.#...##...#.####....#....#.###.'];
// Hot to cold, by steps to the nearest gem.
const heat = d => d <= 1 ? '#ff6b57' : d === 2 ? '#ffa14f' : d === 3 ? '#ffd97d' : d <= 5 ? '#b9e08c' : d <= 7 ? '#7fd3d6' : '#8fb0ee';

const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const at = (x, y) => y * COLS + x;
const inside = (x, y) => x >= 0 && x < COLS && y >= 0 && y < ROWS;
const DIRS = [[0, 1], [1, 0], [-1, 0], [0, -1]];
const near = i => DIRS.map(([a, b]) => [i % COLS + a, (i / COLS | 0) + b]).filter(p => inside(...p)).map(p => at(...p));
const steps = (a, b) => Math.abs(a % COLS - b % COLS) + Math.abs((a / COLS | 0) - (b / COLS | 0));

function sprite(rows, colours) {
  const c = document.createElement('canvas');
  c.width = Math.max(...rows.map(r => r.length)); c.height = rows.length;
  const g = c.getContext('2d');
  rows.forEach((r, y) => [...r].forEach((k, x) => { if (colours[k]) { g.fillStyle = colours[k]; g.fillRect(x, y, 1, 1); } }));
  return c;
}

/* ---------- Rules ---------- */

const reading = (s, i) => Math.min(...s.gems.filter(g => !g.found).map(g => steps(g.at, i)));

// Breadth first search. pass(i) says which tiles can be crossed; returns the previous tile for each reached tile.
function reach(from, pass) {
  const prev = new Map([[from, -1]]);
  for (const i of prev.keys()) for (const n of near(i)) if (!prev.has(n) && pass(n)) prev.set(n, i);
  return prev;
}
function trail(prev, to) {
  const path = [];
  for (let i = to; prev.get(i) !== -1; i = prev.get(i)) path.unshift(i);
  return path;
}

// Undug tiles that could still hide a gem, going only by the numbers on show.
function possible(s) {
  const seen = s.grid.flatMap((t, i) => t === OPEN && i >= COLS ? [[i, reading(s, i)]] : []);
  return s.grid.flatMap((t, i) => t === DIRT && seen.every(([j, d]) => steps(i, j) >= d) ? [i] : []);
}

function dig(s, i) {
  const can = s.grid[i] === CAN, gem = s.gems.find(g => g.at === i && !g.found);
  s.grid[i] = OPEN;
  s.oil += (can ? CAN_OIL : 0) - 1;
  if (gem) gem.found = true;
  if (s.gems.every(g => g.found)) s.over = 'won';
  else if (s.oil <= 0) s.over = 'lost';
  return { can, gem };
}

// Plays a copy of the cave using only what a player can see, and returns the digs it needed.
function solve(start) {
  const s = structuredClone(start);
  let here = s.hero, digs = 0;
  s.oil = 999;
  while (!s.over && digs < 90) {
    const maybe = possible(s), read = s.grid.flatMap((t, i) => t === OPEN && i >= COLS ? [[i, reading(s, i)]] : []);
    const best = Math.min(...read.map(r => r[1]));
    const hot = read.filter(r => r[1] === best);
    const good = maybe.filter(i => hot.some(([j, d]) => steps(i, j) === d));
    // Cheapest tunnel to a likely tile: walking is free, digging costs one.
    const cost = new Map([[here, 0]]), prev = new Map([[here, -1]]), queue = [here];
    while (queue.length) {
      const i = queue.shift();
      for (const n of near(i)) {
        if (s.grid[n] === ROCK) continue;
        const c = cost.get(i) + (s.grid[n] === OPEN ? 0 : 1);
        if (c < (cost.get(n) ?? 1e9)) { cost.set(n, c); prev.set(n, i); queue.push(n); }
      }
    }
    const pool = read.length ? (good.length ? good : maybe) : maybe.filter(i => i % COLS === 4 && i > COLS * 4);
    const goal = (pool.length ? pool : maybe).sort((a, b) => cost.get(a) - cost.get(b))[0];
    const next = trail(prev, goal).find(i => s.grid[i] !== OPEN);
    dig(s, next); digs++; here = next;
  }
  return digs;
}

function newCave(level) {
  const c = CAVES[level], pick = n => Math.random() * n | 0;
  for (;;) {
    const s = { level, grid: Array(COLS * ROWS).fill(DIRT).fill(OPEN, 0, COLS), gems: [], hero: at(4, 0), ruled: [], over: '', oil: 0, max: 0 };
    const put = (kind, n, top) => { while (n) { const i = at(pick(COLS), top + pick(ROWS - top)); if (s.grid[i] === DIRT) { s.grid[i] = kind; n--; } } };
    put(ROCK, c.rocks, 2); put(CAN, c.cans, 3);
    const open = reach(s.hero, i => s.grid[i] !== ROCK);
    if (s.grid.some((t, i) => t !== ROCK && !open.has(i))) continue;
    for (let tries = 0; s.gems.length < c.n && tries < 200; tries++) {
      const i = at(pick(COLS), 3 + pick(ROWS - 3));
      if (s.grid[i] === DIRT && s.gems.every(g => steps(g.at, i) >= 4)) s.gems.push({ at: i, found: false });
    }
    if (s.gems.length < c.n) continue;
    s.oil = s.max = Math.ceil(solve(s) * c.slack) + 2;
    if (s.oil > 48) continue;
    return s;
  }
}

/* ---------- Saved game ---------- */

const KEY = 'hidden-gems-1';
let save = { best: {}, sound: true, cave: null }, S;
function keep() { save.cave = S; try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} }

/* ---------- Sound ---------- */

let audio;
function beep(freq, wait = 0, long = .09, type = 'square', loud = .04) {
  if (!save.sound) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    const o = audio.createOscillator(), v = audio.createGain(), t = audio.currentTime + wait;
    o.type = type; o.frequency.value = freq;
    v.gain.setValueAtTime(loud, t); v.gain.exponentialRampToValueAtTime(.0001, t + long);
    o.connect(v).connect(audio.destination); o.start(t); o.stop(t + long);
  } catch {}
}
const tune = (notes, gap) => notes.forEach((n, i) => beep(n, i * gap, gap * 1.6));

/* ---------- Playing ---------- */

let route = [], move = null, facing = 1, hover = -1, bits = [], shake = 0, buffered = null, cardAt = 0;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const say = t => { $('say').textContent = t; };

function start(level) {
  S = newCave(level); route = []; move = null; bits = []; buffered = null;
  say(level ? `${CAVES[level].name}: ${plural(CAVES[level].n, 'gem')} hidden down here. Dig in.` : 'Two gems are hidden under your feet. Tap the ground below you to start digging.');
  $('card').hidden = true;
  keep(); hud();
}

function go(i) {
  if (S.over || i === S.hero || i < 0) return;
  if (S.grid[i] === ROCK) { bump('Solid rock. Dig around it.'); return; }
  const walk = reach(S.hero, n => S.grid[n] === OPEN || n === i);
  if (!walk.has(i)) { bump('Too far. Dig a tile that touches your tunnel.'); return; }
  // Walk through tunnels only; the target itself may be undug and is always the last step.
  route = trail(walk, i);
}
function bump(text) { say(text); shake = calm.matches ? 0 : 6; beep(90, 0, .12); }

function arrive(i) {
  S.hero = i;
  if (S.grid[i] === OPEN) { keep(); return; }
  const { can, gem } = dig(S, i), left = S.gems.filter(g => !g.found).length;
  burst(i, gem ? CAVES[S.level].col : CAVES[S.level].dirt, gem ? 26 : 9);
  if (gem) {
    tune([660, 880, 1320], .08);
    bits.push({ gem: S.level, x: i % COLS * T + 4, y: (i / COLS | 0) * T, vx: 0, vy: -.5, life: 50 });
    say(left ? `You found a gem! ${left} still hidden. The numbers now point to the next one.` : 'That was the last one!');
  } else {
    const d = reading(S, i);
    beep(1100 / (1 + d * .28), 0, .1);
    if (d <= 2) beep(1100 / (1 + d * .28), .12, .1);
    say((can ? `Oil can! ${CAN_OIL} more digs. ` : '') + (d === 1 ? 'Red hot. A gem is right next to this tile.' : `The nearest gem is ${d} steps away.`));
  }
  if (S.over) finish();
  keep(); hud();
}

function finish() {
  route = []; buffered = null;
  if (S.over === 'won') {
    save.best[S.level] = Math.max(save.best[S.level] ?? 0, S.oil);
    tune([523, 659, 784, 1047], .11);
  } else { tune([330, 262, 196], .16); say('Your lamp went out. The gems you missed are showing now.'); }
  cardAt = performance.now() + (S.over === 'won' ? 1100 : 2400);
}
function showCard() {
  cardAt = 0;
  const c = CAVES[S.level], won = S.over === 'won', last = S.level === CAVES.length - 1;
  const left = S.gems.filter(g => !g.found).length;
  $('cardtitle').textContent = !won ? 'Out of oil' : last ? 'You found every gem!' : `${c.name} cleared`;
  $('cardtext').textContent = !won ? `${left === 1 ? 'One gem is' : left + ' gems are'} still down there. A new dig hides them somewhere else.`
    : last ? 'All six caves are empty. Pick any cave in your collection to beat your best.'
    : `${c.gem} added to your collection, with ${S.oil} oil to spare.`;
  $('cardgo').textContent = !won ? 'Try again' : last ? 'Start over' : `Go to ${CAVES[S.level + 1].name}`;
  paintGem($('cardgem'), S.level, won);
  $('card').hidden = false;
  $('cardgo').focus({ preventScroll: true });
}

function hint() {
  if (S.over || route.length || move) return;
  if (S.oil <= HINT_COST) { bump('Not enough oil left for a hint.'); return; }
  const maybe = new Set(possible(S));
  const out = S.grid.flatMap((t, i) => t === DIRT && !maybe.has(i) ? [i] : []);
  if (out.length <= S.ruled.filter(i => S.grid[i] === DIRT).length) { say('Nothing new to cross off yet. Dig another tile first.'); return; }
  S.ruled = out; S.oil -= HINT_COST;
  say('Crossed off every tile that can\'t hold a gem.');
  tune([392, 494], .09); keep(); hud();
}

function burst(i, colours, n) {
  if (calm.matches) return;
  for (; n; n--) bits.push({ x: i % COLS * T + 10, y: (i / COLS | 0) * T + 10, vx: (Math.random() - .5) * 2.6, vy: -Math.random() * 2, c: colours[n % colours.length], life: 18 + Math.random() * 16 });
}

/* ---------- Panels ---------- */

function paintGem(canvas, level, lit) {
  const g = canvas.getContext('2d');
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, 14, 12); g.drawImage(GEMS[level], 1, 1);
  if (!lit) { g.globalCompositeOperation = 'source-in'; g.fillStyle = '#5b3550'; g.fillRect(0, 0, 14, 12); }
}
function gemCanvas(level, lit) {
  const c = document.createElement('canvas'); c.width = 14; c.height = 12; paintGem(c, level, lit); return c;
}
function hud() {
  $('cave').textContent = CAVES[S.level].name;
  const found = S.gems.filter(g => g.found).length;
  $('gems').replaceChildren(...S.gems.map((_, i) => gemCanvas(S.level, i < found)));
  $('gems').setAttribute('role', 'img');
  $('gems').setAttribute('aria-label', `${found} of ${S.gems.length} gems found`);
  $('oiltext').textContent = `Oil ${S.oil}`;
  $('oilbar').style.width = Math.min(100, S.oil / S.max * 100) + '%';
  $('oilbar').closest('.oil').classList.toggle('low', S.oil <= 5);
  $('hint').disabled = !!S.over;
  $('sound').textContent = save.sound ? 'Sound on' : 'Sound off';
  $('sound').setAttribute('aria-pressed', save.sound);
  $('slots').replaceChildren(...CAVES.map((c, i) => {
    const b = document.createElement('button'), done = i in save.best, open = i === 0 || i - 1 in save.best;
    b.append(gemCanvas(i, done), done ? `${c.gem}, best ${save.best[i]}` : open ? c.name : 'Locked');
    b.disabled = !open; b.classList.toggle('now', i === S.level);
    b.title = done ? `Dig ${c.name} again. Best is the most oil you had left.` : '';
    b.onclick = () => { start(i); scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); };
    return b;
  }));
}

/* ---------- Drawing ---------- */

const view = $('view'), art = view.getContext('2d');
const dark = document.createElement('canvas'), shade = dark.getContext('2d');
dark.width = COLS * T; dark.height = ROWS * T;
const load = src => { const i = new Image(); i.src = src; return i; };
const scene = load('img/scene.png'), walker = load('img/hero_walk.png'), soil = load('img/soil.png');
let scale = 2, left = 0;
const top0 = GROUND - T;                // art y of row 0

const tiles = CAVES.map((c, level) => [0, 1, 2, 3].map(v => {
  const t = document.createElement('canvas'); t.width = t.height = T;
  const g = t.getContext('2d');
  let n = level * 97 + v * 31 + 7;
  const r = m => (n = n * 16807 % 2147483647) % m;
  g.fillStyle = c.dirt[0]; g.fillRect(0, 0, T, T);
  for (let k = 0; k < 9; k++) { g.fillStyle = c.dirt[k % 3 ? 1 : 2]; g.fillRect(r(17), r(19), 2 + r(3), 1 + r(2)); }
  g.fillStyle = c.dirt[2]; g.fillRect(0, 0, T, 1); g.fillRect(0, 0, 1, T);
  g.fillStyle = c.dirt[1]; g.fillRect(0, T - 1, T, 1); g.fillRect(T - 1, 0, 1, T);
  return t;
}));

function layout() {
  const w = document.documentElement.clientWidth, dpr = devicePixelRatio || 1;
  const fit = Math.min(w / (COLS * T), Math.max(2, (innerHeight - (w < 1040 ? 50 : 0)) / HEIGHT), 4);
  scale = Math.floor(fit * dpr) / dpr;
  view.width = Math.ceil(w / scale); view.height = HEIGHT;
  view.style.width = view.width * scale + 'px'; view.style.height = HEIGHT * scale + 'px';
  $('stage').style.height = HEIGHT * scale + 'px';
  left = Math.round((view.width - COLS * T) / 2);
  const side = (Math.min(w, 1360) - COLS * T * scale) / 2 - 56;
  const wide = side >= 230 && HEIGHT * scale > 660;
  document.body.classList.toggle('wide', wide);
  document.body.style.setProperty('--top', (GROUND + 4) * scale + 'px');
  document.body.style.setProperty('--side', side + 'px');
  document.querySelector('header').style.width = Math.min(w, Math.max(COLS * T * scale, 480)) + 'px';
  document.body.style.setProperty('--tile', 64 * scale + 'px');
  document.body.style.setProperty('--deep', HEIGHT * scale + 'px');
}

const box = (c, x, y, w, h) => { art.fillStyle = c; art.fillRect(x, y, w, h); };
function number(n, cx, cy, colour) {
  const text = String(n); let x = cx - (text.length * 6 - 1 >> 1);
  art.fillStyle = colour;
  for (const d of text) { [...DIGITS[d]].forEach((p, i) => { if (p === '#') art.fillRect(x + i % 5, cy - 3 + (i / 5 | 0), 1, 1); }); x += 6; }
}

function draw(now) {
  const W = view.width, moved = move ? Math.min(1, (now - move.t) / move.ms) : 1;
  const from = move ? move.from : S.hero, to = move ? move.to : S.hero;
  const mix = f => { const a = f(from), b = f(to); return Math.round((a + (b - a) * moved) * T); };
  const hx = mix(i => i % COLS), hy = mix(i => i / COLS | 0);

  // Sky and hills, mirrored outward so any screen width is covered.
  if (scene.complete) {
    const x0 = Math.round(W / 2) - 201;
    for (let k = Math.floor(-x0 / 400); x0 + k * 400 < W; k++) {
      art.save();
      if (k % 2) { art.translate(x0 + k * 400 + 400, 0); art.scale(-1, 1); } else art.translate(x0 + k * 400, 0);
      art.drawImage(scene, 0, GROUND - 144); art.restore();
    }
  }
  const dirt = CAVES[S.level].dirt;
  box('#4a1a35', 0, GROUND + 4, W, HEIGHT);
  if (soil.complete) for (let y = HEIGHT - 192; y < HEIGHT; y += 64) for (let x = 0; x < W; x += 64) {
    const cut = Math.max(0, GROUND + 4 - y);
    art.drawImage(soil, 0, cut, 64, 64 - cut, x, y + cut, 64, 64 - cut);
  }

  art.save();
  art.translate(left + (shake ? (shake-- % 2 ? 1 : -1) : 0), top0);
  box('#1d0a20', -3, T, COLS * T + 6, (ROWS - 1) * T + 3);
  for (let i = COLS; i < S.grid.length; i++) {
    const x = i % COLS * T, y = (i / COLS | 0) * T, t = S.grid[i];
    if (t === OPEN) {
      box('#1d0a20', x, y, T, T);
      for (const [dx, dy] of DIRS) {
        if (!inside(i % COLS + dx, (i / COLS | 0) + dy) || S.grid[i + dx + dy * COLS] === OPEN) continue;
        for (let k = 0; k < T; k += 4) {
          const d = 1 + (k / 4 + i) % 3 % 2;
          if (dx) box(dirt[1], dx > 0 ? x + T - d : x, y + k, d, 4); else box(dirt[1], x + k, dy > 0 ? y + T - d : y, 4, d);
        }
      }
      continue;
    }
    art.drawImage(tiles[S.level][(i * 7 + (i / COLS | 0)) % 4], x, y);
    if (t === ROCK) {
      box('#1d0a20', x + 2, y + 3, 16, 15); box('#1d0a20', x + 1, y + 5, 18, 11);
      box('#8d8193', x + 3, y + 4, 14, 12); box('#8d8193', x + 2, y + 6, 16, 9);
      box('#bdb1bd', x + 4, y + 4, 8, 3); box('#bdb1bd', x + 3, y + 6, 3, 4);
      box('#5f5468', x + 5, y + 14, 12, 2); box('#5f5468', x + 15, y + 8, 3, 6); box('#5f5468', x + 9, y + 9, 1, 4); box('#5f5468', x + 10, y + 12, 3, 1);
    }
    if (t === CAN) art.drawImage(CAN_ART, x + 5, y + 5);
  }

  // Lamp light around the digger.
  shade.globalCompositeOperation = 'source-over'; shade.clearRect(0, 0, dark.width, dark.height);
  shade.fillStyle = S.over ? 'rgba(18,4,22,.25)' : 'rgba(18,4,22,.5)'; shade.fillRect(0, T, dark.width, dark.height);
  shade.globalCompositeOperation = 'destination-out'; shade.fillStyle = 'rgba(0,0,0,.42)';
  const flick = calm.matches ? 0 : Math.sin(now / 260) * 1.2;
  for (const r of [96, 68, 42]) { shade.beginPath(); shade.arc(hx + 10, hy + 10, r + flick, 0, 7); shade.fill(); }
  art.drawImage(dark, 0, 0);

  // Grass along the top edge, except where the ground is dug.
  for (let x = 0; x < COLS * T; x++) if (S.grid[COLS + (x / T | 0)] !== OPEN) {
    box('#2f7f6a', x, T, 1, 3 + [0, 1, 2, 2, 1, 0, 1, 0][x % 8]); box('#7cc47a', x, T, 1, 2);
    if (x % 5 === 0) box('#7cc47a', x, T - 1, 1, 1);
  }
  for (const i of S.ruled) if (S.grid[i] === DIRT) {
    const x = i % COLS * T + 7, y = (i / COLS | 0) * T + 7;
    for (let k = 0; k < 6; k++) { box('#1d0a20', x + k, y + k, 2, 1); box('#1d0a20', x + 6 - k, y + k, 2, 1); }
  }
  const alive = S.gems.some(g => !g.found);
  for (let i = COLS; i < S.grid.length; i++) if (S.grid[i] === OPEN && alive) {
    const d = reading(S, i);
    number(d, i % COLS * T + 10, (i / COLS | 0) * T + 10, heat(d));
  }
  if (S.over === 'lost') for (const g of S.gems) if (!g.found) art.drawImage(GEMS[S.level], g.at % COLS * T + 4, (g.at / COLS | 0) * T + 5);

  if (hover >= COLS && !S.over && (S.grid[hover] === DIRT || S.grid[hover] === CAN) && near(hover).some(n => S.grid[n] === OPEN)) {
    art.strokeStyle = '#fff6d8'; art.lineWidth = 1;
    art.strokeRect(hover % COLS * T + .5, (hover / COLS | 0) * T + .5, T - 1, T - 1);
  }

  // The digger, with the latest reading in a bubble.
  if (walker.complete) {
    art.save(); art.translate(hx + 10, hy - 4);
    if (facing < 0) art.scale(-1, 1);
    art.drawImage(walker, move && (now / 110 | 0) % 2 ? 16 : 0, 0, 16, 24, -8, 0, 16, 24);
    art.restore();
  }
  if (!move && S.hero >= COLS && alive) {
    const d = reading(S, S.hero), bx = hx + (hx > (COLS - 2) * T ? -11 : 15), by = Math.max(hy - 12, 2);
    box('#1d0a20', bx - 1, by - 1, 18, 15); box('#fff3d6', bx, by, 16, 13);
    number(d, bx + 8, by + 6, '#3a1730');
    box(heat(d), bx, by + 11, 16, 2);
  }

  bits = bits.filter(b => b.life-- > 0);
  for (const b of bits) {
    b.x += b.vx; b.y += b.vy;
    if (b.gem === undefined) { b.vy += .13; box(b.c, Math.round(b.x), Math.round(b.y), 2, 2); }
    else art.drawImage(GEMS[b.gem], Math.round(b.x), Math.round(b.y));
  }
  art.restore();
}

function frame(now) {
  if (move && now - move.t >= move.ms) { const i = move.to; move = null; arrive(i); }
  if (!move && !route.length && buffered !== null) { const k = buffered; buffered = null; step(k); }
  if (!move && route.length) {
    const to = route.shift();
    if (to % COLS !== S.hero % COLS) facing = to % COLS > S.hero % COLS ? 1 : -1;
    move = { from: S.hero, to, t: now, ms: calm.matches ? 0 : S.grid[to] === OPEN ? 75 : 130 };
    if (S.grid[to] !== OPEN) beep(140, 0, .06, 'triangle', .12);
  }
  if (cardAt && now > cardAt) showCard();
  draw(now);
  requestAnimationFrame(frame);
}

/* ---------- Input ---------- */

function step([dx, dy]) {
  const x = S.hero % COLS + dx, y = (S.hero / COLS | 0) + dy;
  if (inside(x, y)) go(at(x, y));
}
const KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = KEYS[e.key] ?? KEYS[e.key.toLowerCase()];
  if (k && !S.over) { e.preventDefault(); if (move || route.length) buffered = k; else step(k); }
  else if (e.key.toLowerCase() === 'h') hint();
});
function tileAt(e) {
  const r = view.getBoundingClientRect();
  const x = Math.floor(((e.clientX - r.left) / scale - left) / T), y = Math.floor(((e.clientY - r.top) / scale - top0) / T);
  return inside(x, y) ? at(x, y) : -1;
}
view.addEventListener('pointermove', e => { hover = e.pointerType === 'mouse' ? tileAt(e) : -1; });
view.addEventListener('pointerleave', () => { hover = -1; });
view.addEventListener('click', e => { if (!move && !route.length) go(tileAt(e)); });
$('hint').onclick = hint;
$('again').onclick = () => start(S.level);
$('sound').onclick = () => { save.sound = !save.sound; keep(); hud(); beep(660); };
$('cardgo').onclick = () => start(S.over === 'won' ? (S.level + 1) % CAVES.length : S.level);
addEventListener('resize', layout);

function boot(kept) {
  try { kept = kept?.best ? kept : JSON.parse(localStorage.getItem(KEY)); } catch { kept = null; }
  if (kept?.best) save = kept;
  if (save.cave?.grid?.length === COLS * ROWS && !save.cave.over) {
    S = save.cave; hud();
    say(S.oil === S.max ? 'Tap the ground below you to start digging.' : 'Welcome back. Your dig is just as you left it.');
  } else start(save.cave?.over === 'won' ? (save.cave.level + 1) % CAVES.length : save.cave?.level ?? 0);
  layout();
  requestAnimationFrame(frame);
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ ...save, cave: S }));
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
