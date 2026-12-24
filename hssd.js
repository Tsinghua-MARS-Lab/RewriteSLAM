(() => {
  'use strict';
  const root = document.querySelector('#simulation');
  const scenes = window.hssdFilms;
  if (!root || !scenes?.length) return;
  const $ = (selector) => root.querySelector(selector);
  const movie = $('#sim-video'),
    player = $('#sim-player'),
    play = $('#sim-toggle');
  const rail = $('#sim-seek'),
    big = $('#rg-big'),
    panel = $('#rg-preview');
  const timeline = $('#rg-events'),
    photos = $('#rg-photos'),
    chapters = $('.sim-layouts');
  const nav = $('.sim-scenes'),
    pairs = $('.rg-pairs');
  const stamp = (sec) => Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0');
  const fmt = (f) => 'F' + String(f).padStart(4, '0');
  const phase = (j) => (j ? 'Revisit ' + j : 'Initial mapping');
  let scene,
    selected = -1,
    pinned = false,
    chapter = -1,
    queued = null,
    input = -1,
    fresh = true,
    af;
  const el = (name, label, cls) => {
    const t = document.createElement(name);
    if (label) t.textContent = label;
    if (cls) t.className = cls;
    return t;
  };
  const picture = (src, alt = '') => {
    const t = el('img');
    t.src = src;
    t.alt = alt;
    t.draggable = false;
    return t;
  };
  const control = (parent, label, onClick) => {
    const t = el('button');
    t.type = 'button';
    t.setAttribute('aria-label', label);
    t.addEventListener('click', onClick);
    parent.append(t);
    return t;
  };
  const highlight = (p, i, key = 'aria-pressed') => {
    Array.from(p.children).forEach((b, k) => {
      if (b.getAttribute(key) !== String(i === k)) b.setAttribute(key, String(i === k));
    });
  };
  const reveal = (b) => {
    if (!b) return;
    const p = b.parentElement,
      r = b.getBoundingClientRect(),
      q = p.getBoundingClientRect();
    if (r.right > q.right + 1 || r.left < q.left - 1)
      p.scrollLeft += r.left - q.left + (r.width - q.width) / 2;
  };
  const hidePreview = () => {
    panel.hidden = true;
  };
  function preview(b, c) {
    if (!matchMedia('(hover:hover) and (min-width:720px)').matches) return;
    const r = b.getBoundingClientRect();
    panel.firstElementChild.src = scene.prefix + c.src;
    panel.lastElementChild.textContent =
      scene.events[selected].rid + '  ·  ' + fmt(c.frame) + '  /  ' + stamp(c.time);
    panel.style.left = Math.min(innerWidth - 250, Math.max(10, r.left + r.width / 2 - 119)) + 'px';
    panel.style.top = (r.top > 221 ? r.top - 216 : r.bottom + 6) + 'px';
    panel.hidden = false;
  }
  function selectEvent(index) {
    if (index === selected) return;
    selected = index;
    hidePreview();
    const ev = scene.events[index];
    highlight(timeline, index);
    reveal(timeline.children[index]);
    photos.replaceChildren();
    photos.scrollLeft = 0;
    $('#rg-focus').textContent = ev.rid;
    $('#rg-count').textContent =
      ev.rid + ' · ' + ev.conditions.length + (ev.conditions.length === 1 ? ' frame' : ' frames');
    ev.conditions.forEach((c, j) => {
      const b = control(photos, 'Show ' + fmt(c.frame) + ' used by ' + ev.rid, () => {
        jump(c.time, index, j);
      });
      b.append(picture(scene.prefix + c.thumb), el('span', fmt(c.frame)));
      b.onpointerenter = () => preview(b, c);
      b.onpointerleave = hidePreview;
      b.onfocus = () => {
        if (b.matches(':focus-visible')) preview(b, c);
      };
      b.onblur = hidePreview;
    });
    $('#rg-prev').title = 'Last input before ' + ev.rid + ' · ' + fmt(ev.frame - 1);
    $('#rg-after').title = 'First updated map at ' + ev.rid + ' · ' + fmt(ev.frame);
  }
  function display(t) {
    const tick = Math.floor(t * scene.fps + 0.002);
    const j = Math.max(
      0,
      scene.visitTicks.findLastIndex((v) => v <= tick),
    );
    if (chapter !== j) {
      chapter = j;
      highlight(chapters, j, 'aria-current');
      highlight(pairs, j, 'aria-current');
      reveal(chapters.children[j]);
    }
    const last = scene.events.findLastIndex((e) => e.tick <= tick);
    if (!pinned) {
      const i =
        last >= 0 && scene.events[last].visit === j ? last : scene.events.findIndex((e) => e.visit >= j);
      selectEvent(i >= 0 ? i : Math.max(last, 0));
    }
    const current = scene.events[selected];
    const before = Math.floor(current.before * scene.fps);
    $('#rg-prev').setAttribute('aria-pressed', String(before === tick && input === -1));
    $('#rg-after').setAttribute('aria-pressed', String(tick === current.tick && input === -1));
    highlight(photos, input);
    const labelCount = current.conditions.length;
    const hint =
      (tick < current.tick && !pinned ? 'Next ' : '') +
      current.rid +
      ' · ' +
      labelCount +
      (labelCount === 1 ? ' frame' : ' frames');
    if ($('#rg-count').textContent !== hint) $('#rg-count').textContent = hint;
    const k = Math.min(scene.ends[j], Math.max(0, tick - scene.offsets[j]));
    const label =
      input >= 0
        ? 'Condition'
        : tick === current.tick
          ? 'After ' + current.rid
          : before === tick
            ? 'Before ' + current.rid
            : phase(j);
    $('#rg-now').textContent = fresh ? 'Preview · Initial mapping' : label + '  ·  ' + fmt(k);
    $('#rg-clock').textContent = stamp(t);
    rail.value = t;
    rail.style.setProperty('--done', (t / scene.duration) * 100 + '%');
    rail.setAttribute('aria-valuetext', stamp(t) + ' of ' + stamp(scene.duration));
  }
  function jump(t, event = -1, source = -1) {
    hidePreview();
    movie.pause();
    big.hidden = true;
    fresh = false;
    pinned = event >= 0;
    input = source;
    if (pinned) selectEvent(event);
    queued = t;
    if (movie.readyState >= 1) {
      movie.currentTime = queued;
      queued = null;
    } else if (movie.networkState === 0) movie.load();
    display(t);
  }
  function toEvent(i) {
    const target = Math.max(0, Math.min(i, scene.events.length - 1));
    jump(scene.events[target].time, target);
  }
  function setScene(i) {
    movie.pause();
    cancelAnimationFrame(af);
    hidePreview();
    selected = -1;
    pinned = false;
    input = -1;
    chapter = -1;
    queued = null;
    fresh = true;
    scene = scenes[i];
    const s = scene;
    $('#rg-err').hidden = true;
    highlight(nav, i);
    root.style.setProperty('--nv', s.visits.length);
    $('#rg-length').textContent = stamp(s.duration);
    rail.max = s.duration;
    $('#rg-vid').href = s.prefix + s.filename;
    $('#rg-rgb').href = s.prefix + 'RGB.mp4';
    $('#rg-full').href = s.prefix + 'comparison.jpg';
    $('#rg-visit-count').textContent = s.visits.length - 1 + ' revisits';
    timeline.replaceChildren();
    timeline.scrollLeft = 0;
    timeline.dataset.many = s.events.length > 10;
    $('.rg-ticks').replaceChildren();
    s.events.forEach((e, n) => {
      const tip = e.rid + ' · ' + phase(e.visit) + ' · ' + stamp(e.time) + ' · ' + fmt(e.frame);
      const b = control(timeline, 'Jump to ' + tip, () => toEvent(n));
      b.title = tip;
      b.textContent = e.rid;
      b.dataset.frame = e.frame;
      const dot = el('i');
      dot.style.left = (e.time / s.duration) * 100 + '%';
      $('.rg-ticks').append(dot);
    });
    chapters.replaceChildren();
    chapters.scrollLeft = 0;
    pairs.replaceChildren();
    pairs.scrollLeft = 0;
    s.visits.forEach((item, j) => {
      const b = control(chapters, phase(j) + ' ' + item.layout, () => jump(s.chapters[j]));
      b.title = phase(j) + ' · ' + stamp(s.chapters[j]);
      const caption = el('span', null, 'rg-visitLabel');
      caption.append(el('strong', phase(j)), ' ', item.layout);
      b.append(picture(s.prefix + 'frames/v' + j + '.jpg'), caption);
      const small = control(pairs, 'Inspect map at end of ' + phase(j), () => {
        jump(s.endpoints[j]);
        if (player.getBoundingClientRect().top < 0) player.scrollIntoView({ block: 'center' });
      });
      small.append(
        picture(s.prefix + 'frames/pair' + j + '.jpg', 'RGB above the map. ' + item.layout),
        el('span', phase(j)),
      );
    });
    const depth = $('.rg-depth'),
      links = $('#rg-depthLinks');
    links.replaceChildren();
    depth.hidden = !s.depth;
    depth.open = false;
    if (s.depth)
      for (const e of s.events) {
        const a = el('a', e.rid);
        a.href = s.prefix + 'depth/' + e.rid + '/memory_depth.mp4';
        a.target = '_blank';
        a.rel = 'noopener';
        a.title = 'Memory depth before and after ' + e.rid;
        links.append(a);
      }
    $('#rg-stats').textContent =
      s.scene +
      ' · ' +
      s.frames.toLocaleString('en-US') +
      ' RGB frames at ' +
      s.fps +
      ' fps · ' +
      s.events.length +
      ' rewrites · ' +
      s.final_memory +
      ' retained views.';
    movie.poster = s.prefix + 'frames/poster.jpg';
    movie.src = s.prefix + s.filename;
    movie.setAttribute('aria-label', s.scene + ' reconstruction and camera tracking');
    movie.load();
    movie.playbackRate = Number($('#sim-rate').value);
    big.hidden = false;
    display(0);
  }
  function toggle() {
    if (movie.paused)
      movie.play().catch((err) => {
        if (err.name !== 'AbortError') $('#rg-err').hidden = false;
      });
    else movie.pause();
  }
  function animate() {
    if (movie.paused) return;
    display(movie.currentTime);
    af = requestAnimationFrame(animate);
  }
  const updatePlay = () => {
    $('.rg-controls').dataset.on = String(!movie.paused);
    play.setAttribute('aria-label', movie.paused ? 'Play' : 'Pause');
  };
  movie.addEventListener('play', () => {
    pinned = false;
    input = -1;
    fresh = false;
    big.hidden = true;
    updatePlay();
    cancelAnimationFrame(af);
    animate();
  });
  movie.addEventListener('pause', () => {
    cancelAnimationFrame(af);
    updatePlay();
  });
  movie.addEventListener('loadedmetadata', () => {
    if (queued !== null) {
      movie.currentTime = queued;
      queued = null;
    }
    movie.playbackRate = Number($('#sim-rate').value);
  });
  movie.addEventListener('seeked', () => {
    if (queued === null) display(movie.currentTime);
  });
  movie.addEventListener('error', () => {
    $('#rg-err').hidden = false;
  });
  play.onclick = big.onclick = movie.onclick = toggle;
  $('#rg-prev').onclick = () => jump(scene.events[selected].before, selected);
  $('#rg-after').onclick = () => toEvent(selected);
  rail.oninput = () => {
    fresh = false;
    pinned = false;
    input = -1;
    big.hidden = true;
    const pos = Number(rail.value);
    if (movie.readyState >= 1) movie.currentTime = pos;
    else queued = pos;
    display(pos);
  };
  $('#sim-rate').onchange = (ev) => (movie.playbackRate = Number(ev.target.value));
  $('#sim-fs').onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (player.requestFullscreen) player.requestFullscreen();
    else if (movie.webkitEnterFullscreen) movie.webkitEnterFullscreen();
  };
  root.addEventListener('keydown', (e) => {
    if (e.target.matches('input,select,a') || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      toEvent(selected + (e.key === 'ArrowLeft' ? -1 : 1));
      if (timeline.contains(e.target)) timeline.children[selected].focus({ preventScroll: true });
    } else if (e.code === 'Space' && e.target === player) {
      e.preventDefault();
      toggle();
    } else if (e.key.toLowerCase() === 'k') toggle();
    else if (e.key.toLowerCase() === 'f') $('#sim-fs').click();
    else if (e.key === 'Escape') hidePreview();
  });
  window.addEventListener('scroll', hidePreview, { passive: true });
  scenes.forEach((s, i) => {
    const b = control(nav, s.scene, () => setScene(i));
    b.append(picture(s.prefix + 'frames/tab.jpg'), el('span', s.scene));
  });
  $('#rg-all').href =
    scenes[0].prefix.substring(0, scenes[0].prefix.length - scenes[0].id.length - 1) + 'overview.jpg';
  movie.controls = false;
  $('.rg-controls').hidden = false;
  const query = new URLSearchParams(location.search);
  const requested = scenes.findIndex((s) => s.id === query.get('scene'));
  setScene(Math.max(requested, 0));
  const target = scene.events.findIndex((e) => e.rid === query.get('rewrite')?.toUpperCase());
  if (target >= 0) toEvent(target);
})();
