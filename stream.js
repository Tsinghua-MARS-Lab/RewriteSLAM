'use strict';
(() => {
  const film = document.getElementById('stream');
  const player = document.getElementById('player');
  const side = document.getElementById('side-views');
  const byId = (id) => document.getElementById(id);
  const seek = byId('seek');
  const toggle = byId('toggle');
  const chapters = [...player.querySelectorAll('[data-start]')];
  const button = byId('cinema');
  const duration = +seek.max;
  // At 30 fps, the last two rewrites share one release and one seek point.
  const rewrites = [
    2788, 2845, 2956, 3097, 3184, 3187, 3406, 3529, 3612, 3729, 3828, 3978,
    4041, 4110, 4284, 4533, 4592, 4802, 4850, 4973, 5087, 5285, 5408, 5486,
  ].map((n) => n / 30);
  const areas = [
    [0, 'Lounge'],
    [723, 'Print area'],
    [1308, 'Office aisle'],
    [2133, 'Lab'],
    [2635, 'Lounge'],
    [3127, 'Print area'],
    [3531, 'Office aisle'],
    [4113, 'Lounge'],
    [4535, 'Lounge'],
    [5090, 'Office aisle'],
    [5429, 'Lab'],
  ];
  const time = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s) % 60).padStart(2, '0');
  // Keep the full rewrite order for previews and manual seeks. The film numbers start at 1.
  const highlights = [1, 2, 9, 10, 15, 17, 19, 20, 22].map((n) => n - 1);
  const fs = () => document.fullscreenElement === player || film.webkitDisplayingFullscreen;
  const rail = player.querySelector('.rail');
  const timeDisplay = byId('elapsed');
  const next = byId('next-rewrite');
  const speed = byId('rate');
  let auto = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let wasAutoPaused = false;
  let scrub = false;
  let wasPlaying = false;
  let cue = -1;
  let chapter = -1;
  function reflect() {
    player.classList.toggle('playing', !film.paused);
    toggle.setAttribute('aria-label', film.paused ? 'Play film' : 'Pause film');
    toggle.title = (film.paused ? 'Play' : 'Pause') + ' (Space)';
  }
  function update(t = film.currentTime) {
    const percent = (100 * t) / duration + '%';
    rail.style.setProperty('--progress', percent);
    if (!scrub) seek.value = t;
    const current = time(t);
    if (current !== timeDisplay.textContent) {
      timeDisplay.textContent = current;
      seek.setAttribute('aria-valuetext', current + ' of ' + time(Math.round(duration)));
    }
    const i = chapters.filter((b) => +b.dataset.start <= t + 0.02).length - 1;
    if (i !== chapter) {
      chapters.forEach((b, k) => b.setAttribute('aria-current', String(i === k)));
      chapter = i;
    }
    if (cue >= 0 && t >= rewrites[cue] + 0.12) cue = -1;
  }
  function play() {
    film.play().catch(() => {
      reflect();
    });
  }
  function user() {
    auto = false;
    wasAutoPaused = false;
  }
  function flip() {
    user();
    if (film.paused) play();
    else film.pause();
  }
  function jump(t) {
    user();
    film.currentTime = t;
    update(t);
    play();
  }
  function expand() {
    if (document.fullscreenElement === player) document.exitFullscreen();
    else if (player.requestFullscreen && document.fullscreenEnabled)
      player.requestFullscreen().catch(() => {
        film.webkitEnterFullscreen?.();
      });
    else film.webkitEnterFullscreen?.();
  }
  function marker(at, type) {
    const node = document.createElement('i');
    node.className = type;
    node.style.left = (at * 100) / duration + '%';
    rail.append(node);
  }
  for (const c of chapters) {
    const at = +c.dataset.start;
    if (at) marker(at, 'divider');
    c.title = 'Play ' + c.textContent + ' from ' + time(Math.round(at));
    c.onclick = () => {
      cue = -1;
      jump(at);
    };
  }
  rewrites.forEach((t, i) => marker(t, highlights.includes(i) ? 'dot' : 'dot minor'));
  next.onclick = () => {
    // Repeated clicks during the lead-in should advance past the selected rewrite.
    const after = cue >= 0 ? rewrites[cue] : film.currentTime + 0.05;
    const i = highlights.find((index) => rewrites[index] > after) ?? highlights[0];
    cue = i;
    jump(rewrites[i] - 1.5);
  };
  speed.onchange = () => {
    film.playbackRate = Number(speed.value);
  };
  toggle.onclick = flip;
  player.querySelector('.screen').onclick = flip;
  button.onclick = expand;
  if ((!player.requestFullscreen || !document.fullscreenEnabled) && !film.webkitEnterFullscreen)
    button.hidden = true;
  document.addEventListener('fullscreenchange', () => {
    const text = fs() ? 'Exit fullscreen' : 'Fullscreen film';
    button.title = text + ' (F)';
    button.setAttribute('aria-label', text);
    arrange();
  });
  const preview = byId('peek');
  const caption = preview.querySelector('span');
  const thumb = preview.querySelector('div');
  let previousTile = -1;
  let pressedX = 0,
    dragging = false;
  function sample(e) {
    const box = rail.getBoundingClientRect();
    const x = Math.min(box.width, Math.max(0, e.clientX - box.left));
    const t = (x / box.width) * duration;
    const k = rewrites.reduce((a, b) => (Math.abs(t - a) < Math.abs(t - b) ? a : b));
    const hit = (Math.abs(t - k) * box.width) / duration < (e.pointerType === 'touch' ? 7 : 5);
    const stamp = hit && !dragging ? k : t;
    const tile =
      hit && !dragging
        ? Math.ceil(duration) + rewrites.indexOf(k)
        : Math.min(Math.floor(stamp), Math.ceil(duration) - 1);
    const area = areas.filter(([frame]) => frame <= stamp * 30).at(-1)[1];
    preview.hidden = false;
    const edge = preview.offsetWidth / 2;
    preview.style.left = Math.min(box.width - edge, Math.max(edge, x)) + rail.offsetLeft + 'px';
    preview.classList.toggle('hit', hit && !dragging);
    const hint = (hit && !dragging ? 'Rewrite' : area) + ' · ' + time(stamp);
    if (previousTile !== tile || caption.textContent !== hint) {
      previousTile = tile;
      thumb.style.backgroundPosition =
        ((tile % 14) * 100) / 13 + '% ' + (Math.floor(tile / 14) * 100) / 14 + '%';
      caption.textContent = hint;
    }
    return hit ? k : null;
  }
  seek.onpointermove = (e) => {
    if (scrub && Math.abs(pressedX - e.clientX) > 4) dragging = true;
    if (e.pointerType === 'mouse' || scrub) sample(e);
  };
  seek.onpointerleave = () => {
    preview.hidden = true;
  };
  seek.onpointerdown = (e) => {
    user();
    scrub = true;
    cue = -1;
    dragging = false;
    pressedX = e.clientX;
    sample(e);
    wasPlaying = !film.paused;
    if (wasPlaying) film.pause();
    if (film.readyState === 0) film.preload = 'auto';
  };
  function finishScrub(e) {
    if (!scrub) return;
    const hit = !dragging && e.type === 'pointerup' && e.target === seek ? sample(e) : null;
    scrub = false;
    dragging = false;
    preview.hidden = true;
    if (hit !== null) {
      cue = rewrites.indexOf(hit);
      jump(hit - 1.5);
    } else if (wasPlaying) play();
  }
  window.addEventListener('pointerup', finishScrub);
  window.addEventListener('pointercancel', finishScrub);
  seek.oninput = () => {
    user();
    cue = -1;
    film.currentTime = +seek.value;
    update(+seek.value);
  };
  player.addEventListener('keydown', (e) => {
    if (e.target === speed || e.target === seek || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      cue = -1;
      user();
      film.currentTime = Math.max(
        0,
        Math.min(duration - 0.05, film.currentTime + (e.key === 'ArrowRight' ? 5 : -5)),
      );
    } else if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      expand();
    } else if (e.key === 'k' || e.key === 'K') {
      e.preventDefault();
      flip();
    }
  });
  // On phones, rearrange the two inset views below the main camera.
  // They use the same decoded frame as the main view, never a second player.
  const narrow = matchMedia('(max-width: 660px)');
  const context = side.getContext('2d', { alpha: false });
  let stacked = false;
  const poster = new Image();
  function drawSides() {
    if (!stacked) return;
    const f = film.readyState >= 2 ? film : poster;
    if (f === poster && !poster.naturalWidth) return;
    context.fillStyle = '#fff';
    context.fillRect(0, 0, side.width, side.height);
    context.drawImage(f, 1328, 0, 592, 448, 0, 0, 592, 448);
    context.drawImage(f, 1328, 456, 592, 336, 600, 0, 790, 448);
  }
  function arrange() {
    stacked = Boolean(narrow.matches && context && !fs());
    player.classList.toggle('stacked', stacked);
    drawSides();
  }
  poster.onload = arrange;
  poster.src = film.poster;
  narrow.addEventListener('change', arrange);
  const frames = Boolean(film.requestVideoFrameCallback);
  function paint(_, meta) {
    drawSides();
    update(meta.mediaTime);
    film.requestVideoFrameCallback(paint);
  }
  if (frames) film.requestVideoFrameCallback(paint);
  film.addEventListener('timeupdate', () => {
    if (!frames || film.paused) {
      drawSides();
      update();
    }
  });
  film.addEventListener('seeked', () => {
    drawSides();
    update();
  });
  film.addEventListener('pause', reflect);
  film.addEventListener('play', reflect);
  let inView = false;
  function visibility() {
    if (fs() || document.pictureInPictureElement === film) return;
    if (!inView || document.hidden) {
      if (!film.paused) {
        wasAutoPaused = true;
        film.pause();
      }
    } else if (auto || wasAutoPaused) {
      auto = false;
      wasAutoPaused = false;
      play();
    }
  }
  document.addEventListener('visibilitychange', visibility);
  new IntersectionObserver(
    ([entry]) => {
      // Resume automatic playback only if the visitor had not paused.
      inView = entry.intersectionRatio > (inView ? 0.04 : 0.35);
      visibility();
    },
    { threshold: [0, 0.04, 0.36] },
  ).observe(film);
  film.controls = false;
  player.querySelector('.player-controls').hidden = false;
  arrange();
  reflect();
  update();
})();
