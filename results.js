'use strict';
(() => {
  const sceneLabels = {
    chair: 'Chair removal',
    stool: 'Stool relocation',
    kitchen: 'Shelf addition and stool relocation',
  };
  let row = 'chair';
  const compare = $('#baseline');
  // These are the five actual Fig. 1 snapshots. No intermediate maps are inferred.
  const officeFrames = [
    [42, 3, 3, 'Three keyframes capture the left side of the desk.'],
    [134, 7, 7, 'Both systems have mapped the two chairs and the desk.'],
    [291, 15, 11, 'A different chair now sits on the right. SLAM-Former still shows the previous high back.'],
    [376, 21, 12, 'The chair on the left is gone. RewriteSLAM reveals the drawers behind it.'],
    [
      592,
      32,
      13,
      'Both chairs have changed position. RewriteSLAM retains 13 keyframes after 592 input frames.',
    ],
  ];
  const replay = $('#run-replay');
  let current = 3,
    interval = 0;
  function stopReplay() {
    clearInterval(interval);
    interval = 0;
    replay.querySelector('span').textContent = 'Replay';
    replay.querySelector('path').setAttribute('d', 'm7 4 12 8-12 8Z');
  }
  function enlarge(img, description) {
    $('#large img').src = img.src;
    $('#large img').alt = img.alt;
    $('#large p').textContent = description;
    $('#large').showModal();
  }
  function showSnapshot(k) {
    current = k;
    const [t, sf, rw, note] = officeFrames[k];
    select('#snap-tabs button', $$('#snap-tabs button')[k]);
    $('#sf-count').textContent = sf + ' keyframes';
    $('#rw-count').textContent = rw + ' keyframes';
    $('#snapshot-story').textContent = note;
    $$('.snapshots .amount div').forEach((bar, i) => (bar.style.width = (100 * (i ? rw : sf)) / 32 + '%'));
    $$('.snapshots img').forEach((img, i) => {
      const label = (i ? 'RewriteSLAM' : 'SLAM-Former') + ' after ' + t + ' input frames';
      img.src = 'assets/comparison/office-' + t + '-' + (i ? 'rewrite' : 'slamformer') + '.webp';
      img.alt = label;
      img.parentElement.setAttribute('aria-label', 'Enlarge ' + label);
      img.parentElement.onclick = () => {
        stopReplay();
        enlarge(img, label);
      };
    });
  }
  officeFrames.forEach(([t], k) => {
    const btn = document.createElement('button');
    btn.textContent = t;
    btn.onclick = () => {
      stopReplay();
      showSnapshot(k);
    };
    $('#snap-tabs').append(btn);
  });
  replay.onclick = () => {
    if (interval) {
      stopReplay();
      return;
    }
    showSnapshot(0);
    replay.querySelector('span').textContent = 'Pause';
    replay.querySelector('path').setAttribute('d', 'M8 5v14m8-14v14');
    interval = setInterval(() => {
      showSnapshot(current + 1);
      if (current === officeFrames.length - 1) stopReplay();
    }, 2100);
  };
  new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) stopReplay();
  }).observe($('#replay'));
  function showOffice(btn) {
    stopReplay();
    const maps = btn.dataset.office === 'maps';
    select('[data-office]', btn);
    $('#history').hidden = maps;
    $('#replay').hidden = !maps;
    $('#hg-note').hidden = !maps;
    if (maps) {
      // Jump only to the exact historical snapshot, if it is available.
      const match = officeFrames.findIndex(([frame]) => frame === Number($('#hg-slider').value));
      showSnapshot(match >= 0 ? match : current);
    }
  }
  $$('[data-office]').forEach((btn) => (btn.onclick = () => showOffice(btn)));
  showSnapshot(current);

  // The four columns are renders from a common camera, so one normalized
  // rectangle is sufficient for every map, including the reference.
  const grid = $('.comparison');
  const initialPositions = { chair: [0.46, 0.57], stool: [0.34, 0.62], kitchen: [0.5, 0.48] };
  let zoom = 2,
    center = initialPositions[row];
  function detail() {
    const [u, v] = center;
    const width = 1 / zoom,
      height = (width * 2) / 3;
    const x = Math.max(0, Math.min(1 - width, u - width / 2)),
      y = Math.max(0, Math.min(1 - height, v - height / 2));
    const css = grid.style;
    css.setProperty('--left', 100 * x + '%');
    css.setProperty('--top', 100 * y + '%');
    css.setProperty('--width', 100 * width + '%');
    css.setProperty('--height', 100 * height + '%');
    css.setProperty('--mag', zoom * 100 + '%');
    css.setProperty('--px', zoom > 1 ? (100 * x) / (1 - width) + '%' : '0%');
    css.setProperty('--py', (100 * y) / (1 - height) + '%');
    grid.classList.toggle('is-zoomed', zoom > 1);
    $('.inspect-guide').hidden = zoom === 1;
  }
  function recenter() {
    center = initialPositions[row];
    detail();
  }
  $('#inspect-reset').onclick = recenter;
  $$('[data-zoom]').forEach(
    (btn) =>
      (btn.onclick = () => {
        select('[data-zoom]', btn);
        zoom = +btn.dataset.zoom;
        detail();
        updateRow();
      }),
  );
  $$('.comparison figure').forEach((figure) => {
    const button = figure.querySelector('button');
    const image = button.querySelector('img');
    const crop = document.createElement('button');
    crop.className = 'inspect-crop';
    figure.append(crop);
    crop.onclick = () => enlarge(image, image.alt + ' · HSSD');
    function move(e) {
      if (zoom === 1) return;
      const rect = button.getBoundingClientRect();
      center = [(e.clientX - rect.x) / rect.width, (e.clientY - rect.y) / rect.height];
      detail();
    }
    // An intentional press sets the box. Passing over a map on the way to the
    // baseline selector leaves the shared detail in place.
    button.onpointermove = (e) => {
      if (button.hasPointerCapture(e.pointerId)) move(e);
    };
    button.onpointerdown = (e) => {
      if (zoom === 1 || !e.isPrimary || e.button !== 0) return;
      button.setPointerCapture(e.pointerId);
      move(e);
    };
    button.onclick = (e) => {
      if (e.detail === 0 || zoom === 1) enlarge(image, image.alt + ' · HSSD');
    };
    image.draggable = false;
    button.onkeydown = (e) => {
      if (zoom === 1 || !e.key.startsWith('Arrow')) return;
      e.preventDefault();
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      center = center.map((v, i) => {
        const r = (i === 0 ? 0.5 : 1 / 3) / zoom;
        return Math.min(1 - r, Math.max(r, v + d[i] * 0.04));
      });
      detail();
    };
  });
  function updateRow() {
    const base = compare.value,
      method = compare.selectedOptions[0].textContent;
    const cols = ['initial', base, 'ours', 'target'];
    const labels = ['Initial scene', method, 'RewriteSLAM', 'Current scene'];
    $$('.comparison img').forEach((img, k) => {
      const filename = 'assets/comparison/' + row + '-' + cols[k] + '.webp';
      img.src = filename;
      img.alt = labels[k] + ' · ' + sceneLabels[row];
      img.parentNode.setAttribute(
        'aria-label',
        zoom > 1
          ? labels[k] + ' · Arrow keys move the detail box, Enter opens the full map'
          : 'Enlarge ' + labels[k],
      );
      const crop = img.parentNode.nextElementSibling;
      crop.style.backgroundImage = 'url("' + filename + '")';
      crop.setAttribute('aria-label', 'Open full map · ' + labels[k]);
    });
  }
  $('#large').onclick = (e) => {
    if (e.target === $('#large')) e.target.close();
  };
  compare.onchange = updateRow;
  $$('[data-case]').forEach(
    (btn) =>
      (btn.onclick = () => {
        row = btn.dataset.case;
        select('[data-case]', btn);
        recenter();
        updateRow();
      }),
  );
  recenter();
  updateRow();
  const tests = {
    sparse: {
      text: 'With 11 historical views and one new observation, RewriteSLAM recovers 74.23% of the newly exposed background on MultiScan.',
      columns: ['Method', 'Input views', 'Exposed background ↑', 'New foreground ↑', '3D map F-score ↑'],
      rows: [
        ['CUT3R', '48 + 9', '45.26%', '53.47%', '76.99%'],
        ['SLAM-Former · native', '11 + 1', '21.01%', '34.40%', '93.19%'],
        ['SLAM-Former · all points', '11 + 1', '0.86%', '79.47%', '96.37%'],
        ['MASt3R-SLAM', '11 + 1', '0.63%', '60.78%', '96.44%'],
        ['VGGT-SLAM 2 · native', '11 + 1', '15.05%', '18.02%', '83.52%'],
        ['VGGT-SLAM 2 · all points', '11 + 1', '0.20%', '77.19%', '92.51%'],
        ['RewriteSLAM', '11 + 1', '74.23%', '78.06%', '95.37%'],
      ],
      caption:
        'MultiScan · 30 cases in 12 rooms. Depth accuracy and map F-score use a 10 cm tolerance. Background and foreground are scored in 12 and 25 eligible cases, respectively.',
      table: 'Table I',
    },
    continuous: {
      text: 'On HSSD, RewriteSLAM retains 29.65 views on average, about 64% fewer than SLAM-Former’s 81.75, and achieves a mean changed-region F-score of 81.20%.',
      columns: ['Method', 'After change ↑', 'After restoration ↑', 'Mean F-score ↑', 'Online ATE ↓'],
      rows: [
        ['SLAM-Former', '73.83%', '82.05%', '77.94%', '8.70 cm'],
        ['MASt3R-SLAM', '62.65%', '66.90%', '64.78%', '4.86 cm'],
        ['VGGT-SLAM 2', '72.06%', '75.30%', '73.68%', '—'],
        ['SLAM-Former + GaME', '58.15%', '67.76%', '62.95%', '8.70 cm'],
        ['FILT3R', '19.52%', '24.63%', '22.08%', '26.15 cm'],
        ['RewriteSLAM', '80.19%', '82.21%', '81.20%', '7.74 cm'],
      ],
      caption:
        'HSSD · 20 sequences of 1,800 frames. F-scores measure changed regions at 5 cm. Online absolute trajectory error (ATE) measures camera-center RMSE.',
      table: 'Table II',
    },
    revisits: {
      text: 'Across six office revisits, RewriteSLAM retains 81 of 224 keyframes. Median recovery takes 9.07 seconds, compared with 14.18 seconds for SLAM-Former.',
      columns: [
        'Method',
        'Retained / processed',
        'Visible-map Chamfer ↓',
        'Median recovery ↓',
        'Per-visit ATE ↓',
      ],
      rows: [
        ['SLAM-Former', '224 / 224', '12.83 cm', '14.18 s', '39.49 cm'],
        ['MASt3R-SLAM', '94 / 94', '28.65 cm', '17.58 s', '18.05 cm*'],
        ['VGGT-SLAM 2', '272 / 272', '19.93 cm', '—', '—'],
        ['FILT3R', '—', '98.19 cm', '∞', '87.97 cm'],
        ['RewriteSLAM', '81 / 224', '9.51 cm', '9.07 s', '45.79 cm'],
      ],
      caption:
        'OpenLORIS · Keyframes include initial mapping. *MASt3R-SLAM reports poses on five of six revisits. VGGT-SLAM 2 provides delayed poses. FILT3R never recovers within tolerance.',
      table: 'Table III',
    },
  };
  const metric = $('#metric');
  function renderMetric() {
    const which = Number(metric.value) + 1;
    $$('table tr').forEach((tr) =>
      [...tr.children].forEach((cell, j) => {
        cell.classList.toggle('selected-metric', j === which);
      }),
    );
  }
  metric.onchange = renderMetric;
  function table(button) {
    const test = tests[button.dataset.test];
    select('[data-test]', button);
    $('#finding').textContent = test.text;
    metric.replaceChildren(...test.columns.slice(1).map((label, k) => new Option(label, k)));
    metric.value = button.dataset.test === 'continuous' ? '2' : '1';
    const rowNode = (cells, isHead = false) => {
      const tr = document.createElement('tr');
      cells.forEach((text, i) => {
        const cell = document.createElement(isHead || !i ? 'th' : 'td');
        if (isHead || !i) cell.scope = isHead ? 'col' : 'row';
        cell.textContent = text;
        tr.appendChild(cell);
      });
      return tr;
    };
    $('thead').replaceChildren(rowNode(test.columns, true));
    $('tbody').replaceChildren(...test.rows.map((row) => rowNode(row)));
    renderMetric();
    $('.table-wrap').scrollLeft = 0;
    $('#definition').textContent = test.caption + ' (' + test.table + ')';
  }
  $$('[data-test]').forEach((btn) => (btn.onclick = () => table(btn)));
  table($('[data-test="continuous"]'));
})();
