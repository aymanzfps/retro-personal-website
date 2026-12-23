{
  const all = (s) => [...document.querySelectorAll(s)];
  const $ = (id) => document.getElementById(id);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  // Gems
  let gems = 0;
  function foundGem(from) {
    gems += 1;
    $('count').textContent = gems;
    $('done').textContent = gems === 4 ? 'You found all four gems. Thanks for exploring.' : `Gems found so far: ${gems} of 4.`;
    const box = from.getBoundingClientRect();
    const img = new Image();
    img.src = 'img/gem.png';
    img.alt = '';
    img.className = 'pop';
    img.style.left = box.left + box.width / 2 - 22 + scrollX + 'px';
    img.style.top = box.top + scrollY + 'px';
    document.body.append(img);
    setTimeout(() => img.remove(), 900);
  }
  for (const b of all('.find')) b.onclick = () => {
    if (b.classList.contains('got')) return;
    foundGem(b);
    b.classList.add('got');
  };

  // The hero walks under a block, jumps and bumps it
  const hero = $('hero');
  let at = 262, busy = false;
  for (const b of all('button.block')) b.onclick = async () => {
    if (busy) return;
    busy = true;
    const to = Number(b.dataset.x) + 7;
    if (to !== at && !still.matches) {
      const secs = Math.abs(to - at) / 45;
      hero.classList.toggle('left', to < at);
      hero.classList.add('walk');
      hero.style.setProperty('--t', secs + 's');
      hero.style.setProperty('--x', to);
      await wait(secs * 1000);
      hero.classList.remove('walk');
    }
    hero.style.setProperty('--x', to);
    at = to;
    hero.classList.add('jump');
    await wait(still.matches ? 0 : 200);
    b.classList.add('hit');
    if (!b.dataset.used) {
      b.dataset.used = 'yes';
      b.firstElementChild.src = 'img/usedblock.png';
      foundGem(b);
    }
    await wait(320);
    b.classList.remove('hit');
    hero.classList.remove('jump');
    busy = false;
  };

  // Projects
  for (const b of all('[data-open]')) b.onclick = () => {
    const chest = b.closest('article').querySelector('.chest img');
    if (chest) { chest.src = 'img/chest_open.png'; chest.height = 14; }
    $(b.dataset.open).showModal();
  };
  for (const d of all('dialog')) d.onclick = (e) => {
    const r = d.getBoundingClientRect();
    const outside = e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
    if (outside || e.target.closest('[data-close]')) d.close();
  };

  // Climber swings hands as you scroll
  addEventListener('scroll', () => {
    $('climber').style.transform = Math.floor(scrollY / 60) % 2 ? 'scaleX(-1)' : '';
  }, { passive: true });

  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(document.querySelector('footer .btn').textContent);
      $('copy').textContent = 'Copied';
    } catch { $('copy').textContent = 'Select the address to copy it'; }
    setTimeout(() => { $('copy').textContent = 'Copy address'; }, 2000);
  };
}
