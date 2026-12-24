'use strict';
(() => {
  const { reading, office } = window.rewriteTraces;
  const base = 'assets/insight/';
  const frame = (k) => 'F' + String(k).padStart(4, '0');
  const count = (n) => n.toLocaleString('en-US');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function insideRewrite() {
    // Default stored frame and initial position of the depth divider.
    const examples = {
      'office-R01': [64, 55],
      'office-R04': [64, 55],
      'gym-R01': [52, 38],
      'reading-R02': [68, 54],
      'reading-R04': [91, 42],
      'reading-R06': [77, 6],
    };
    const sources = { ...window.rewriteTraces.captures, reading };
    const views = $('#im-views');
    const split = $('#im-split');
    const shots = $('#im-conditions');
    const guide = $('#im-link');
    const readingIndex = window.hssdFilms.findIndex((scene) => scene.id === 'reading');
    const room = window.hssdFilms[readingIndex];
    let activeScene, rid, ev, ids, prefix, slot, pickedFrame;
    function position() {
      const p = +split.value;
      $('#im-reveal').style.setProperty('--cut', p + '%');
      $('#im-reveal .im-tag').hidden = p < 22;
      $('#im-reveal .im-right').hidden = p > 78;
      split.setAttribute('aria-valuetext', p + '% before, ' + (100 - p) + '% after');
    }
    split.oninput = position;

    function view(index, manual = true) {
      slot = (index + ids.length) % ids.length;
      const k = ids[slot];
      if (manual) pickedFrame = k;
      const label = 'View ' + String(slot + 1).padStart(2, '0');
      select('#im-views button', views.children[slot]);
      const key = prefix + rid + '-' + String(slot).padStart(2, '0');
      $('#im-before').src = key + '-before.webp';
      $('#im-after').src = key + '-after.webp';
      $('#im-delta').src = key + '-shift.webp';
      $('#im-depth-id').textContent = label;
      $('#im-shift-id').textContent = label;
      $('#im-selection').textContent = label + ' of ' + ids.length + ' · ' + frame(k);
      revealView();
    }
    function revealView() {
      const b = views.children[slot];
      if (!b) return;
      if (
        b.offsetLeft < views.scrollLeft ||
        b.offsetLeft + b.offsetWidth > views.scrollLeft + views.clientWidth
      ) {
        views.scrollLeft = b.offsetLeft - (views.clientWidth - b.offsetWidth) / 2;
      }
    }
    function storedViews() {
      views.replaceChildren();
      views.style.setProperty('--view-count', ids.length);
      views.scrollLeft = 0;
      ids.forEach((k, i) => {
        const b = document.createElement('button');
        const im = new Image();
        im.alt = '';
        im.src = prefix + 'capture-' + k + '.webp';
        im.draggable = false;
        b.append(im, String(i + 1).padStart(2, '0'));
        b.title = 'View ' + String(i + 1).padStart(2, '0') + ' · ' + frame(k);
        b.setAttribute('aria-label', b.title);
        b.onclick = () => view(i);
        b.onkeydown = (e) => {
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
          e.preventDefault();
          view(i + (e.key === 'ArrowRight' ? 1 : -1));
          views.children[slot].focus({ preventScroll: true });
        };
        views.append(b);
      });
    }
    new ResizeObserver(revealView).observe(views);
    $('#im-prev').onclick = () => view(slot - 1);
    $('#im-next').onclick = () => view(slot + 1);

    // Changing the displayed RGB input never changes the results of the joint rewrite.
    function condition(n) {
      const f = frame(ev.conditions[n]);
      $('#im-condition').src = activeScene === 'reading'
        ? room.prefix + 'conditions/' + f + '.jpg'
        : prefix + f + '.png';
      $('#im-condition').alt = $('#im-' + activeScene).textContent + ', conditioning frame ' + f + ' for ' + rid;
      $('#im-frame').textContent = f;
      select('#im-conditions button', shots.querySelectorAll('button')[n]);
    }
    function scene(btn) {
      const key = btn.dataset.update;
      const [name, round] = key.split('-');
      const [focus, cut] = examples[key];
      const data = sources[name];
      const simulated = name === 'reading';
      if (activeScene !== name) pickedFrame = undefined;
      activeScene = name;
      rid = round;
      ev = data.events[rid];
      ids = ev.views || data.views;
      prefix = simulated ? base : base + name + '/';
      select('#im-examples button', btn);
      guide.hidden = !simulated;
      $('#im-source').hidden = simulated;
      if (simulated) {
        guide.textContent = 'View ' + rid + ' in simulation ↑';
        guide.href = '?scene=reading&rewrite=' + rid + '#simulation';
      } else {
        guide.removeAttribute('href');
        $('#im-source').textContent = 'Real scene · ' + rid;
      }

      shots.replaceChildren();
      const multi = ev.conditions.length > 1;
      const caption = document.createElement('span');
      caption.textContent = multi ? 'Condition RGB' : 'Single RGB input';
      shots.append(caption);
      if (multi)
        ev.conditions.forEach((k, i) => {
          const b = document.createElement('button');
          b.textContent = i + 1;
          b.title = frame(k);
          b.ariaLabel = 'Inspect condition ' + (i + 1) + ', ' + frame(k);
          b.onclick = () => condition(i);
          shots.append(b);
        });
      condition(ev.conditions.indexOf(ev.featured ?? ev.conditions[0]));
      split.value = cut;
      position();
      storedViews();
      // A later update can have new memory entries. Keep the selected source frame if it exists.
      view(ids.indexOf(ids.includes(pickedFrame) ? pickedFrame : focus), false);
      const range = data.depthScale.map((v) => v.toFixed(2)).join('–');
      $('#im-note').textContent =
        'All views and rewrites in this scene share a depth scale of ' + range +
        ' model units. Depth change is the prediction after rewriting minus the prediction before, shown from −' +
        data.changeLimit + ' to +' + data.changeLimit + '.';
    }
    guide.onclick = (e) => {
      if (activeScene !== 'reading' || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      const target = $('.sim-scenes').children[readingIndex];
      if (target.getAttribute('aria-pressed') !== 'true') target.click();
      $('#rg-events [data-frame="' + ev.at + '"]').click();
      $('#simulation').scrollIntoView({ block: 'start' });
      $('#rg-events [aria-pressed="true"]').focus({ preventScroll: true });
    };
    $('#im-info').onclick = (e) => {
      const n = $('#im-note');
      n.hidden = !n.hidden;
      e.currentTarget.setAttribute('aria-expanded', String(!n.hidden));
    };
    $$('#im-examples button').forEach((b) => (b.onclick = () => scene(b)));
    scene($('#im-examples [aria-pressed=true]'));
  }

  function historyPlot() {
    const graph = $('#hg-svg'),
      panel = $('#hg-plot'),
      slider = $('#hg-slider');
    const { frames, all, kept, rewrites } = office;
    const [sf, rw] = ['#406396', '#007e72'];
    const tileMap = new Map();
    const preview = document.createElement('div');
    preview.id = 'hg-peek';
    preview.hidden = true;
    preview.setAttribute('aria-hidden', 'true');
    const thumb = document.createElement('div'),
      caption = document.createElement('span');
    preview.append(thumb, caption);
    $('.hg-wall').append(preview);
    let last = null;
    function hide() {
      if (last !== null) tileMap.get(last).forEach((el) => el.classList.remove('marked'));
      preview.hidden = true;
      last = null;
    }
    function tile(target, t, index) {
      const cell = document.createElement('i');
      cell.dataset.frame = t;
      const pos = ((index % 20) * 100) / 19 + '% ' + Math.floor(index / 20) * 10 + '%';
      cell.style.backgroundPosition = pos;
      if (!tileMap.has(t)) tileMap.set(t, []);
      tileMap.get(t).push(cell);
      function see() {
        if (last === t) return;
        hide();
        last = t;
        const pair = tileMap.get(t);
        pair.forEach((el) => el.classList.add('marked'));
        caption.textContent = 'Frame ' + count(t) + (pair.length > 1 ? ' · Both' : ' · SLAM-Former');
        thumb.style.backgroundPosition = pos;
        const wall = $('.hg-wall').getBoundingClientRect(),
          box = cell.getBoundingClientRect();
        preview.hidden = false;
        const x = box.left + box.width / 2 - wall.left;
        const y = box.top - wall.top;
        preview.style.left = clamp(x - preview.offsetWidth / 2, 0, wall.width - preview.offsetWidth) + 'px';
        preview.style.top =
          (y > preview.offsetHeight + 8 ? y - preview.offsetHeight - 7 : y + box.height + 7) + 'px';
      }
      cell.onpointerenter = (e) => {
        if (e.pointerType === 'mouse') see();
      };
      cell.onpointerdown = see;

      target.append(cell);
    }
    const former = $('#hg-former'),
      ours = $('#hg-ours');
    all.forEach((t, index) => {
      tile(former, t, index);
      if (kept.includes(t)) tile(ours, t, index);
    });
    $('.hg-wall').onpointerleave = (e) => {
      if (e.pointerType !== 'touch') hide();
    };
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') hide();
    });
    document.addEventListener('pointerdown', (e) => {
      if (!e.target.closest('.hg-tiles')) hide();
    });
    const total = (xs, v) => {
      let k = 0;
      while (k < xs.length && xs[k] <= v) ++k;
      return k;
    };
    let x, y, bar, shade, markers, trackRight;
    function update() {
      const at = +slider.value;
      hide();
      const a = total(all, at),
        b = total(kept, at),
        n = total(rewrites, at);
      $('#hg-input').textContent = count(at) + (at === 1 ? ' RGB frame' : ' RGB frames');
      $('#hg-count').textContent = n + (n === 1 ? ' rewrite' : ' rewrites');
      $('#hg-all').textContent = a + (a === 1 ? ' view' : ' views');
      $('#hg-kept').textContent = b + (b === 1 ? ' view' : ' views');
      slider.setAttribute(
        'aria-valuetext',
        count(at) +
          ' inputs, ' +
          a +
          ' SLAM-Former views and ' +
          b +
          ' RewriteSLAM views, ' +
          n +
          ' rewrites',
      );
      $$('#hg-milestones button').forEach((btn) => btn.setAttribute('aria-pressed', +btn.dataset.at === at));
      [former, ours].forEach((p, i) => {
        const cut = i ? b : a;
        for (let k = 0; k < p.children.length; k++) {
          p.children[k].classList.toggle('empty', k >= cut);
        }
      });
      if (!bar) return;
      const cx = x(at);
      bar.setAttribute('x1', cx);
      bar.setAttribute('x2', cx);
      shade.setAttribute('x', cx);
      shade.setAttribute('width', trackRight - cx);
      markers.forEach((c, i) => {
        c.setAttribute('cx', cx);
        c.setAttribute('cy', y(i ? b : a));
      });
    }
    function draw() {
      const w = panel.clientWidth,
        h = panel.clientHeight;
      if (!w || !h) return;
      const add = (kind, attrs, s) => {
        const node = document.createElementNS('http://www.w3.org/2000/svg', kind);
        for (const [key, v] of Object.entries(attrs)) node.setAttribute(key, v);
        if (s != null) node.textContent = s;
        graph.append(node);
        return node;
      };
      const left = 35,
        top = 17,
        bottom = h - 44;
      trackRight = w - 23;
      graph.replaceChildren();
      graph.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      x = (v) => left + ((trackRight - left) * v) / frames;
      y = (v) => bottom - ((bottom - top) * v) / all.length;
      for (const tick of [0, 50, 100, 150, 200, 220]) {
        add('line', { x1: left, x2: trackRight, y1: y(tick), y2: y(tick), stroke: '#dfe7e9' });
        add('text', { x: left - 9, y: y(tick) + 4, 'text-anchor': 'end' }, tick);
      }
      for (const tick of [0, 1000, 2000, 3000, frames]) {
        add('text', { x: x(tick), y: bottom + 21, 'text-anchor': 'middle' }, count(tick));
      }
      add(
        'text',
        { x: (left + trackRight) / 2, y: h - 4, 'text-anchor': 'middle', 'font-weight': 560 },
        'Input frames',
      );
      const path = (data, color) => {
        const d =
          'M' +
          left +
          ' ' +
          bottom +
          data.map((v, i) => 'H' + x(v).toFixed(2) + 'V' + y(i + 1).toFixed(2)).join('') +
          'H' +
          trackRight;
        add('path', { d, stroke: color, 'stroke-width': 2.5, fill: 'none' });
      };
      path(all, sf);
      path(kept, rw);
      shade = add('rect', { y: top - 6, height: bottom - top + 9, fill: '#fff', opacity: 0.7 });
      bar = add('line', {
        y1: top - 5,
        y2: bottom + 4,
        stroke: '#2d4854',
        'stroke-width': 1.4,
        'stroke-dasharray': '3 4',
      });
      add('text', { x: left + 8, y: y(175) + 4, 'font-weight': 560 }, 'Retained views');
      markers = [sf, rw].map((c) => add('circle', { r: 5, fill: c, stroke: '#fff', 'stroke-width': 2 }));
      update();
    }
    slider.oninput = update;
    $$('#hg-milestones button').forEach(
      (b) =>
        (b.onclick = () => {
          slider.value = b.dataset.at;
          update();
        }),
    );
    new ResizeObserver(draw).observe(panel);
    draw();
  }
  insideRewrite();
  historyPlot();
})();
