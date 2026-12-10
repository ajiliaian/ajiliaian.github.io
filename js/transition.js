/* =====================================================================
   transition.js — hash router + dot-dragon page transition
   Exposes window.goTo(pageId, { direction: 'forward' | 'backward' })

   Routing choice: the site is ONE html file with one <section class="page"
   data-page="…"> per page. Navigation is hash based (#about, #projects …),
   so the canvas and the transition always survive a page change and the
   links still work without JS. Adding a page = a new section with a
   data-page plus a nav link with the same data-page.
   ===================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  var RM = window.matchMedia('(prefers-reduced-motion: reduce)');
  var PHONE = window.matchMedia('(max-width: 820px), (orientation: portrait)');
  var COUT = 'cubic-bezier(.33,1,.68,1)';
  var TAU = Math.PI * 2;
  var DEG25 = 25 * Math.PI / 180;

  /* If you supply ASSETS.dragonSilhouette, tune these (fractions of the image box). */
  var DRAGON_PNG = { mouth: [0.78, 0.38], eye: [0.72, 0.33], tail: [0.03, 0.6], axis: 0.6 };

  /* Built-in dragon (viewBox 570 × 300, facing right). */
  var DRAGON_SVG = {
    w: 570, h: 300,
    mouth: [552 / 570, 144 / 300], eye: [512 / 570, 127 / 300], tail: [12 / 570, 268 / 300], axis: 200 / 300,
    body: 'M10 250C60 236 110 216 170 206C200 200 232 192 262 189C300 186 332 179 360 167C388 154 410 140 430 128C446 119 460 115 476 117L493 99L503 116C520 117 536 121 549 127L562 135L546 140L554 149L531 151C511 153 491 151 472 151C456 161 441 176 421 191C401 210 381 225 352 233L347 256L337 268L352 273L330 276L322 259C301 249 271 251 241 249L233 271L223 285L239 289L214 291L208 266C190 256 171 251 151 251C111 256 71 263 31 269L2 281L19 262Z',
    wings: [
      'M318 184L298 98L340 28L398 2Q322 32 268 60Q250 86 216 112Q214 150 206 194Z',
      'M300 188L268 112L212 62L146 42Q172 86 150 112Q162 136 140 162Q188 172 232 202Z'
    ]
  };

  /* Colours: flame ramp (hot → cold) + dragon palette */
  var RAMP = ['#FFD27A', '#F3A04A', '#C8372D', '#7A1414', '#1B0D0D'];
  var COVER = RAMP[4];
  var NB = 24;                       // ramp buckets
  var C_BODY = NB, C_BODY2 = NB + 1, C_GOLD = NB + 2, C_FIRE = NB + 3, C_EYE = NB + 4;
  var NCOL = NB + 5;
  var COLORS = buildColors();

  function hexRgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function buildColors() {
    var stops = RAMP.map(hexRgb), out = [];
    for (var b = 0; b < NB; b++) {
      var c = b / (NB - 1) * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(c)), f = c - k;
      var a = stops[k], z = stops[k + 1];
      out.push('rgb(' + Math.round(a[0] + (z[0] - a[0]) * f) + ',' + Math.round(a[1] + (z[1] - a[1]) * f) + ',' + Math.round(a[2] + (z[2] - a[2]) * f) + ')');
    }
    return out.concat(['#3A0F12', '#4A1518', '#B8893E', '#F3A04A', '#FFD27A']);
  }

  /* ---------- value noise (-1 … 1) ---------- */
  var PERM = new Uint8Array(512), NV = new Float32Array(256);
  (function () {
    var p = [], s = 1337;
    function rnd() { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }
    for (var i = 0; i < 256; i++) p[i] = i;
    for (i = 255; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = p[i]; p[i] = p[j]; p[j] = t; }
    for (i = 0; i < 512; i++) PERM[i] = p[i & 255];
    for (i = 0; i < 256; i++) NV[i] = rnd() * 2 - 1;
  })();
  function noise(x, y) {
    var xf = Math.floor(x), yf = Math.floor(y), tx = x - xf, ty = y - yf;
    var xi = xf & 255, yi = yf & 255;
    var u = tx * tx * (3 - 2 * tx), v = ty * ty * (3 - 2 * ty);
    var p0 = PERM[xi], p1 = PERM[xi + 1];
    var n00 = NV[PERM[p0 + yi]], n01 = NV[PERM[p0 + yi + 1]];
    var n10 = NV[PERM[p1 + yi]], n11 = NV[PERM[p1 + yi + 1]];
    var a = n00 + (n10 - n00) * u, b = n01 + (n11 - n01) * u;
    return a + (b - a) * v;
  }
  function easeInOutSine(x) { return 0.5 - 0.5 * Math.cos(Math.PI * x); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }

  /* ---------- pages ---------- */
  var sections = [].slice.call(document.querySelectorAll('section.page[data-page]'));
  if (!sections.length) return;
  var order = [];
  document.querySelectorAll('.nav-links a[data-page]').forEach(function (a) {
    var id = a.getAttribute('data-page');
    if (order.indexOf(id) < 0) order.push(id);
  });
  sections.forEach(function (s) { if (order.indexOf(s.dataset.page) < 0) order.push(s.dataset.page); });

  function pageEl(id) {
    for (var i = 0; i < sections.length; i++) if (sections[i].dataset.page === id) return sections[i];
    return null;
  }
  function pageName(id) { var s = pageEl(id); return (s && s.dataset.title) || id; }
  function titleFor(id) { return 'Aian Ajili — ' + pageName(id); }
  function fromHash() {
    var h = '';
    try { h = decodeURIComponent(location.hash.slice(1)); } catch (e) { h = ''; }
    return pageEl(h) ? h : null;
  }
  function setNav(id) {
    root.setAttribute('data-page', id);   // lets CSS vary shared chrome per page
    document.querySelectorAll('a[data-page]').forEach(function (a) {
      if (a.classList.contains('logo') || a.classList.contains('card')) return;
      if (a.getAttribute('data-page') === id) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }

  var announcer = document.getElementById('announcer');
  function announce(text) {
    if (!announcer) return;
    announcer.textContent = '';
    setTimeout(function () { announcer.textContent = text; }, 60);
  }

  /* ---------- state ---------- */
  var current = fromHash() || 'home';
  var busy = false;
  var pending = null;
  var slowDevice = false;

  sections.forEach(function (s) {
    var on = s.dataset.page === current;
    s.classList.toggle('is-active', on);
    s.hidden = !on;
  });
  setNav(current);
  document.title = titleFor(current);

  var Ent = window.Entrance;
  var ready = (Ent && Ent.ready) || Promise.resolve();
  if (current !== 'home') ready.then(function () { playEntrance(pageEl(current)); });

  /* ---------- page entrances ---------- */
  function cancelAnims(el) {
    (el._anims || []).forEach(function (a) { a.cancel(); });
    el._anims = [];
  }
  function prepareEntrance(el) {
    var id = el.dataset.page;
    if (id === 'home') { if (Ent) Ent.prepare(); return; }
    cancelAnims(el);
    el.classList.add('pre');
    if (id === 'fanart' && window.Fanart) window.Fanart.prepare();
  }
  function playEntrance(el) {
    var id = el.dataset.page;
    if (id === 'home') { if (Ent) Ent.play(); return; }
    cancelAnims(el);
    if (!RM.matches && el.animate) {
      var list = el._anims;
      el.querySelectorAll('.m > span').forEach(function (s, i) {
        list.push(s.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }],
          { duration: 900, easing: COUT, delay: i * 80, fill: 'both' }));
      });
      el.querySelectorAll('.fx').forEach(function (c, i) {
        list.push(c.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }],
          { duration: 500, easing: COUT, delay: 200 + i * 100, fill: 'both' }));
      });
    }
    el.classList.remove('pre');
    if (id === 'fanart' && window.Fanart) window.Fanart.enter();
  }

  /* ---------- swap (runs while the screen is covered) ---------- */
  function swap(job) {
    var from = pageEl(job.from), to = pageEl(job.id);
    prepareEntrance(to);
    from.classList.remove('is-active');
    from.hidden = true;
    to.hidden = false;
    to.classList.add('is-active');
    to.scrollTop = 0;
    current = job.id;
    setNav(current);
    if (job.push) {
      try { history.pushState({ page: current }, '', '#' + current); } catch (e) { location.hash = current; }
    }
    document.title = titleFor(current);
    var h = to.querySelector('h1, h2');
    if (h) {
      if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
      try { h.focus({ preventScroll: true }); } catch (e) { h.focus(); }
    }
    announce(pageName(current) + ' page');
    if (current === 'fanart' && window.Fanart) window.Fanart.resume();
  }

  function beforeLeave(from, to) {
    if (from === 'home' && Ent) Ent.stopEmbers();
    // stop any playing YouTube video on the page being left
    pageEl(from).querySelectorAll('iframe[src*="enablejsapi=1"]').forEach(function (f) {
      try { f.contentWindow.postMessage('{"event":"command","func":"pauseVideo","args":""}', '*'); } catch (e) {}
    });
    if ((from === 'fanart' || to === 'fanart') && window.Fanart) window.Fanart.pause();
  }

  function done() {
    busy = false;
    root.classList.remove('tx-busy');
    var want = pending || fromHash();
    pending = null;
    if (want && want !== current) goTo(want, { fromHistory: true });
  }

  /* ---------- public: goTo ---------- */
  function goTo(id, opts) {
    opts = opts || {};
    if (!pageEl(id) || id === current) return false;
    if (busy || root.classList.contains('is-locked')) {
      if (opts.fromHistory) pending = id;
      return false;
    }
    var d = opts.direction;
    var dir = (d === 'backward' || d === -1) ? -1
      : (d === 'forward' || d === 1) ? 1
      : (order.indexOf(id) >= order.indexOf(current) ? 1 : -1);

    busy = true;
    root.classList.add('tx-busy');
    var job = { id: id, from: current, dir: dir, push: !opts.fromHistory };
    beforeLeave(job.from, id);

    if (RM.matches) runFade(job, 200);
    else if (!ctx || slowDevice) runFade(job, 400);
    else runDragon(job);
    return true;
  }
  window.goTo = goTo;

  /* links + history */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-page]');
    if (!a) return;
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    goTo(a.getAttribute('data-page'));
  });
  window.addEventListener('popstate', function () {
    var id = fromHash() || 'home';
    if (id !== current) goTo(id, { fromHistory: true });
  });

  /* =====================================================================
     Fallback: fade through --deep with a thin ember line
     (reduced motion: 200 ms; no canvas / slow device: 400 ms)
     ===================================================================== */
  var fadeEl = document.querySelector('.tx-fade');
  function runFade(job, dur) {
    if (!fadeEl || !fadeEl.animate) { swap(job); playEntrance(pageEl(job.id)); done(); return; }
    var half = dur / 2;
    fadeEl.hidden = false;
    fadeEl.firstElementChild.animate([{ transform: 'translateX(-100%)' }, { transform: 'translateX(100%)' }],
      { duration: dur, easing: 'ease-in-out' });
    var a = fadeEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: half, easing: 'ease-in', fill: 'forwards' });
    a.onfinish = function () {
      swap(job);
      playEntrance(pageEl(job.id));
      var b = fadeEl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: half, easing: 'ease-out', fill: 'forwards' });
      b.onfinish = function () {
        fadeEl.hidden = true;
        a.cancel(); b.cancel();
        done();
      };
    };
  }

  /* =====================================================================
     The dragon transition (Canvas 2D)
     ===================================================================== */
  var cv = document.getElementById('tx');
  var ctx = null;
  try { ctx = cv && cv.getContext('2d'); } catch (e) { ctx = null; }
  var W = 0, H = 0, dpr = 1;
  var st = null;        // running transition state
  var raf = 0;

  function sizeCanvas() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = root.clientWidth || window.innerWidth;
    H = window.innerHeight;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /* ---------- grid ---------- */
  var G = { cell: 14, cols: 0, rows: 0, cx: null, cy: null, xs: null };
  function buildGrid(cell, dir) {
    G.cell = cell;
    G.cols = Math.ceil(W / cell);
    G.rows = Math.ceil(H / cell);
    G.cx = new Float32Array(G.cols);
    G.xs = new Float32Array(G.cols);
    G.cy = new Float32Array(G.rows);
    for (var i = 0; i < G.cols; i++) {
      G.cx[i] = i * cell + cell / 2;
      G.xs[i] = dir > 0 ? G.cx[i] : W - G.cx[i];   // x measured from the side the dragon came from
    }
    for (var j = 0; j < G.rows; j++) G.cy[j] = j * cell + cell / 2;
    ensureScratch(G.cols * G.rows + PCAP + (dragon ? dragon.n : 0) + 64);
  }

  /* ---------- scratch buffers for one batched draw per frame ---------- */
  var DX, DY, DR, DB, ORD, CNT = new Uint32Array(NCOL), OFF = new Uint32Array(NCOL), cap = 0, nd = 0;
  function ensureScratch(n) {
    if (n <= cap) return;
    cap = n;
    DX = new Float32Array(n); DY = new Float32Array(n); DR = new Float32Array(n);
    DB = new Uint8Array(n); ORD = new Uint32Array(n);
  }
  function dot(x, y, r, b) {
    if (r < 0.35 || nd >= cap) return;
    DX[nd] = x; DY[nd] = y; DR[nd] = r; DB[nd] = b; nd++;
  }
  function flush() {
    var b, k;
    CNT.fill(0);
    for (k = 0; k < nd; k++) CNT[DB[k]]++;
    var o = 0;
    for (b = 0; b < NCOL; b++) { OFF[b] = o; o += CNT[b]; }
    for (k = 0; k < nd; k++) ORD[OFF[DB[k]]++] = k;
    o = 0;
    for (b = 0; b < NCOL; b++) {
      var c = CNT[b];
      if (!c) continue;
      ctx.fillStyle = COLORS[b];
      ctx.beginPath();
      for (var e = o + c; o < e; o++) {
        k = ORD[o];
        var x = DX[k], y = DY[k], r = DR[k];
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, TAU);
      }
      ctx.fill();
    }
  }

  /* ---------- particles (flame trail + reveal sparks) ---------- */
  var PCAP = 1100, FCAP = 800, SCAP = 300;
  var P = {
    x: new Float32Array(PCAP), y: new Float32Array(PCAP), vx: new Float32Array(PCAP), vy: new Float32Array(PCAP),
    age: new Float32Array(PCAP), life: new Float32Array(PCAP), size: new Float32Array(PCAP), seed: new Float32Array(PCAP),
    kind: new Uint8Array(PCAP), n: 0, nf: 0, ns: 0
  };
  function spawn(kind, x, y, vx, vy, life, size) {
    if (P.n >= PCAP) return;
    if (kind === 0 ? P.nf >= FCAP : P.ns >= SCAP) return;
    var i = P.n++;
    P.x[i] = x; P.y[i] = y; P.vx[i] = vx; P.vy[i] = vy;
    P.age[i] = 0; P.life[i] = life; P.size[i] = size; P.seed[i] = Math.random() * 100; P.kind[i] = kind;
    if (kind === 0) P.nf++; else P.ns++;
  }
  function stepParticles(dt) {
    var i = 0;
    while (i < P.n) {
      P.age[i] += dt;
      var f = P.age[i] / P.life[i];
      if (f >= 1) {
        if (P.kind[i] === 0) P.nf--; else P.ns--;
        var l = --P.n;
        P.x[i] = P.x[l]; P.y[i] = P.y[l]; P.vx[i] = P.vx[l]; P.vy[i] = P.vy[l];
        P.age[i] = P.age[l]; P.life[i] = P.life[l]; P.size[i] = P.size[l]; P.seed[i] = P.seed[l]; P.kind[i] = P.kind[l];
        continue;
      }
      var drag = 1 - 0.0016 * dt;
      P.vx[i] = P.vx[i] * drag + Math.sin(P.age[i] * 0.012 + P.seed[i]) * 0.0022 * dt;
      P.vy[i] = P.vy[i] * drag - 0.00032 * dt;            // rise
      P.x[i] += P.vx[i] * dt;
      P.y[i] += P.vy[i] * dt;
      var cold = P.kind[i] === 0 ? f * 0.9 : 0.05 + f * 0.45;
      dot(P.x[i], P.y[i], P.size[i] * (1 - f * 0.85), (cold * (NB - 1) + 0.5) | 0);
      i++;
    }
  }

  /* ---------- dragon (sampled into dots) ---------- */
  var dragonImg = null, dragon = null, dragonKey = '';
  (function () {
    var src = window.SITE && window.SITE.ASSETS && window.SITE.ASSETS.dragonSilhouette;
    if (!src) return;
    var im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = function () { dragonImg = im; dragonKey = ''; };
    im.src = src;
  })();

  function buildDragon(phone, cell) {
    var dw = Math.round((phone ? 0.85 : 0.55) * W);
    var step = Math.max(3, cell / 2);
    var key = dw + '|' + step + '|' + (dragonImg ? 'img' : 'svg');
    if (key === dragonKey && dragon) return dragon;
    var d = null;
    if (dragonImg) {
      try { d = sampleDragon(dw, step, dragonImg); } catch (e) { d = null; } // tainted / broken → built-in
    }
    if (!d) d = sampleDragon(dw, step, null);
    dragon = d; dragonKey = key;
    return d;
  }

  function sampleDragon(dw, step, img) {
    var cfg = img ? DRAGON_PNG : DRAGON_SVG;
    var aspect = img ? img.naturalHeight / img.naturalWidth : DRAGON_SVG.h / DRAGON_SVG.w;
    var dh = Math.round(dw * aspect);
    var oc = document.createElement('canvas');
    oc.width = dw; oc.height = dh;
    var o = oc.getContext('2d');
    var wingData = null;
    if (img) {
      o.drawImage(img, 0, 0, dw, dh);
    } else {
      o.scale(dw / DRAGON_SVG.w, dh / DRAGON_SVG.h);
      o.fillStyle = '#000';
      o.fill(new Path2D(DRAGON_SVG.body));
      DRAGON_SVG.wings.forEach(function (p) { o.fill(new Path2D(p)); });
      var wc = document.createElement('canvas');
      wc.width = dw; wc.height = dh;
      var w2 = wc.getContext('2d');
      w2.scale(dw / DRAGON_SVG.w, dh / DRAGON_SVG.h);
      DRAGON_SVG.wings.forEach(function (p) { w2.fill(new Path2D(p)); });
      wingData = w2.getImageData(0, 0, dw, dh).data;
    }
    var data = o.getImageData(0, 0, dw, dh).data; // throws if tainted

    var sc = Math.floor(dw / step), sr = Math.floor(dh / step);
    var mask = new Uint8Array(sc * sr);
    function alphaAt(x, y) { return data[((y | 0) * dw + (x | 0)) * 4 + 3]; }
    for (var r = 0; r < sr; r++) for (var c = 0; c < sc; c++) {
      mask[r * sc + c] = alphaAt(c * step + step / 2, r * step + step / 2) > 110 ? 1 : 0;
    }
    var axisY = cfg.axis * dh, thr = 0.18 * dh;
    var lx = [], ly = [], wd = [], col = [];
    var ex = cfg.eye[0] * dw, ey = cfg.eye[1] * dh, best = -1, bestD = 1e9;
    for (r = 0; r < sr; r++) for (c = 0; c < sc; c++) {
      if (!mask[r * sc + c]) continue;
      var x = c * step + step / 2, y = r * step + step / 2;
      var up = r > 0 ? mask[(r - 1) * sc + c] : 0;
      var dn = r < sr - 1 ? mask[(r + 1) * sc + c] : 0;
      var lf = c > 0 ? mask[r * sc + c - 1] : 0;
      var rt = c < sc - 1 ? mask[r * sc + c + 1] : 0;
      var edge = !(up && dn && lf && rt);
      var dist = Math.abs(y - axisY);
      var isWing = dist > thr && (!wingData || wingData[((y | 0) * dw + (x | 0)) * 4 + 3] > 110);
      var h = (c * 73856093 ^ r * 19349663) >>> 0;
      var cc = edge ? (!up ? C_GOLD : (h % 3 === 0 ? C_GOLD : C_FIRE)) : (h % 5 === 0 ? C_BODY2 : C_BODY);
      lx.push(x - dw / 2); ly.push(y - dh / 2);
      wd.push(isWing ? (dist - thr) / (dh * 0.5) : 0);
      col.push(cc);
      var dd = (x - ex) * (x - ex) + (y - ey) * (y - ey);
      if (dd < bestD) { bestD = dd; best = lx.length - 1; }
    }
    if (best >= 0) col[best] = C_EYE;
    return {
      n: lx.length, w: dw, h: dh, step: step,
      lx: Float32Array.from(lx), ly: Float32Array.from(ly), wd: Float32Array.from(wd), col: Uint8Array.from(col),
      mouth: [(cfg.mouth[0] - 0.5) * dw, (cfg.mouth[1] - 0.5) * dh],
      tail: [(cfg.tail[0] - 0.5) * dw, (cfg.tail[1] - 0.5) * dh]
    };
  }

  /* dragon pose on its quadratic Bézier flight path */
  function pose(S, t) {
    var half = (S.dr ? S.dr.w : 0.55 * W) / 2;
    // endpoints pushed out by half the dragon's width so it enters and leaves fully off-screen
    var x0 = -0.2 * W - half, x1 = 1.2 * W + half, xc = 0.5 * W;
    var y0 = 0.78 * H, y1 = 0.12 * H, yc = S.ctrlY * H;
    var s = clamp(t / S.T.fly, 0, 1);
    var e = easeInOutSine(s), m = 1 - e;
    var ux = m * m * x0 + 2 * m * e * xc + e * e * x1;
    var y = m * m * y0 + 2 * m * e * yc + e * e * y1;
    var dx = 2 * m * (xc - x0) + 2 * e * (x1 - xc);
    var dy = 2 * m * (yc - y0) + 2 * e * (y1 - yc);
    var a = clamp(Math.atan2(dy, dx), -DEG25, DEG25);
    var fx = S.job.dir;
    var rot = fx > 0 ? a : -a;
    return {
      ux: ux, x: fx > 0 ? ux : W - ux, y: y, fx: fx,
      cos: Math.cos(rot), sin: Math.sin(rot),
      scale: 0.8 + 0.25 * Math.sin(Math.PI * e),
      on: s < 1
    };
  }
  function toWorld(p, lx, ly) {
    var X = p.fx * lx * p.scale, Y = ly * p.scale;
    return [p.x + X * p.cos - Y * p.sin, p.y + X * p.sin + Y * p.cos];
  }

  function drawDragon(S, p, ts) {
    var d = S.dr;
    if (!d || !p.on) return;
    var flap = Math.sin(ts * TAU * 2.2) * 0.05 * H;
    var r = d.step * 0.46 * p.scale;
    var fxs = p.fx * p.scale, sc = p.scale, c = p.cos, s = p.sin, ox = p.x, oy = p.y;
    for (var k = 0; k < d.n; k++) {
      var X = d.lx[k] * fxs;
      var Y = (d.ly[k] + flap * d.wd[k]) * sc;
      dot(ox + X * c - Y * s, oy + X * s + Y * c, r, d.col[k]);
    }
  }

  /* ---------- grid passes ---------- */
  function gridBurn(ff, ts) {
    var cols = G.cols, rows = G.rows, cell = G.cell, half = cell / 2, invW = 1 / W, NB1 = NB - 1;
    var any = false;
    ctx.beginPath();
    for (var j = 0; j < rows; j++) {
      var yt = 0.10 * j / rows, ny = j * 0.2 + ts * 4, y = G.cy[j], run = -1;
      for (var i = 0; i < cols; i++) {
        var w = (ff - G.xs[i]) * invW + 0.16 * noise(i * 0.2, ny) - yt;
        if (w > 0.45) { if (run < 0) run = i; continue; }
        if (run >= 0) { ctx.rect(run * cell, j * cell, (i - run) * cell, cell); run = -1; any = true; }
        if (w > 0) {
          var cold = w * 2.2; if (cold > 1) cold = 1;
          dot(G.cx[i], y, half * Math.min(w * 4, 1.1), (cold * NB1 + 0.5) | 0);
        }
      }
      if (run >= 0) { ctx.rect(run * cell, j * cell, (cols - run) * cell, cell); any = true; }
    }
    if (any) { ctx.fillStyle = COVER; ctx.fill(); }
  }

  function gridReveal(rf, ts) {
    var cols = G.cols, rows = G.rows, cell = G.cell, half = cell / 2, invW = 1 / W, NB1 = NB - 1;
    var any = false;
    ctx.beginPath();
    for (var j = 0; j < rows; j++) {
      var yt = 0.08 * j / rows, ny = j * 0.2 - ts * 3, y = G.cy[j], run = -1;
      for (var i = 0; i < cols; i++) {
        var r = (rf - G.xs[i]) * invW + 0.16 * noise(i * 0.2 + 7, ny) + yt;
        if (r <= 0) { if (run < 0) run = i; continue; }
        if (run >= 0) { ctx.rect(run * cell, j * cell, (i - run) * cell, cell); run = -1; any = true; }
        var h = r * 3;
        if (h < 1) dot(G.cx[i], y, half * (1 - h), ((1 - 0.5 * h) * NB1 + 0.5) | 0);
      }
      if (run >= 0) { ctx.rect(run * cell, j * cell, (cols - run) * cell, cell); any = true; }
    }
    if (any) { ctx.fillStyle = COVER; ctx.fill(); }
  }

  /* ---------- run ---------- */
  function runDragon(job) {
    try { sizeCanvas(); } catch (e) { ctx = null; runFade(job, 400); return; }
    var phone = PHONE.matches;
    var k = phone ? 1500 / 1900 : 1;
    var T = { fly: 1100 * k, burn: 1050 * k, reveal: 850 * k };
    T.total = T.burn + T.reveal;
    var u = Math.min(W / 1440, H / 810);
    var cell = phone ? 16 : Math.max(10, Math.round(14 * u));
    var dr = null;
    try { dr = buildDragon(phone, cell); } catch (e) { dr = null; }
    buildGrid(cell, job.dir);
    P.n = P.nf = P.ns = 0;
    st = {
      job: job, T: T, dr: dr, ctrlY: phone ? -0.02 : -0.08,
      t0: 0, last: 0, frames: 0, slowAcc: 0, doubled: false, swapped: false, entered: false
    };
    cv.classList.add('on');
    raf = requestAnimationFrame(frame);
  }

  function stopCanvas() {
    cancelAnimationFrame(raf);
    ctx.clearRect(0, 0, W, H);
    cv.classList.remove('on');
    st = null;
  }

  function frame(now) {
    var S = st;
    if (!S) return;
    if (!S.t0) { S.t0 = now; S.last = now; }
    var t = now - S.t0, fdt = now - S.last;
    S.last = now;
    S.frames++;

    // very slow device: bail out to the crossfade (only before the swap)
    if (S.frames >= 2 && S.frames <= 4) {
      S.slowAcc += fdt;
      if (S.frames === 4 && S.slowAcc / 3 > 40 && !S.swapped) {
        slowDevice = true;
        var j = S.job;
        stopCanvas();
        runFade(j, 400);
        return;
      }
    }
    // a slow frame: double the cell size for the rest of this transition
    if (S.frames > 4 && fdt > 24 && !S.doubled) {
      S.doubled = true;
      buildGrid(G.cell * 2, S.job.dir);
    }

    var dt = Math.min(fdt, 48);
    var ts = t / 1000;
    nd = 0;
    ctx.clearRect(0, 0, W, H);
    var p = pose(S, t);

    if (t < S.T.burn) {
      /* ---- Phase 1: burn (cover) ---- */
      var pr = t / S.T.burn;
      ctx.fillStyle = 'rgba(14,10,11,' + (0.35 * pr).toFixed(3) + ')';   // old page darkens
      ctx.fillRect(0, 0, W, H);
      var ff = p.ux - 0.10 * W + Math.pow(pr, 4) * 0.75 * W;            // flames trail the dragon
      gridBurn(ff, ts);
      if (p.on && S.dr) {
        var m = toWorld(p, S.dr.mouth[0], S.dr.mouth[1]);
        var tl = toWorld(p, S.dr.tail[0], S.dr.tail[1]);
        var hx = p.fx * p.cos, hy = p.fx * p.sin;                       // heading
        var cell = G.cell, n = 6 + ((Math.random() * 5) | 0);
        for (var q = 0; q < n; q++) {
          if (q < n - 2) {
            var sp = 0.3 + Math.random() * 0.3;
            spawn(0, m[0], m[1],
              hx * sp + (Math.random() - 0.5) * 0.12, hy * sp + 0.06 + (Math.random() - 0.5) * 0.12,
              500 + Math.random() * 400, cell * (0.32 + Math.random() * 0.3));
          } else {
            spawn(0, tl[0], tl[1], (Math.random() - 0.5) * 0.08, -0.03 - Math.random() * 0.05,
              500 + Math.random() * 400, cell * (0.2 + Math.random() * 0.2));
          }
        }
      }
    } else {
      /* ---- swap, then Phase 2: burn away (reveal) ---- */
      if (!S.swapped) { S.swapped = true; swap(S.job); }
      var t2 = t - S.T.burn;
      var pr2 = Math.min(1, t2 / S.T.reveal);
      var rf = (-0.25 + 1.85 * easeInOutSine(pr2)) * W;
      gridReveal(rf, ts);
      if (!S.entered && t2 >= 150) { S.entered = true; playEntrance(pageEl(S.job.id)); }
      var left = S.T.reveal - t2;
      if (left > 160) {
        var ns = 4 + ((Math.random() * 3) | 0);
        for (var z = 0; z < ns; z++) {
          var jr = Math.random();
          var xe = rf + (0.08 * jr - 1 / 6) * W;                         // middle of the dissolving edge
          var sx = S.job.dir > 0 ? xe : W - xe;
          if (sx < -10 || sx > W + 10) continue;
          spawn(1, sx, jr * H, (Math.random() - 0.5) * 0.06, -0.08 - Math.random() * 0.1,
            Math.min(400 + Math.random() * 300, left), G.cell * (0.14 + Math.random() * 0.14));
        }
      }
    }

    stepParticles(dt);
    drawDragon(S, p, ts);
    flush();

    if (t >= S.T.total) {
      if (!S.entered) playEntrance(pageEl(S.job.id));
      stopCanvas();
      done();
      return;
    }
    raf = requestAnimationFrame(frame);
  }

  window.addEventListener('resize', function () {
    if (!st || !ctx) return;
    sizeCanvas();
    buildGrid(G.cell, st.job.dir);
  });
})();
