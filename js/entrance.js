/* =====================================================================
   entrance.js — Home hero entrance + ambient embers
   Vanilla JS, no libraries. Exposes window.SITE and window.Entrance.
   ===================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------
     ASSETS — fill in the paths (same origin as the site). "" = fallback.
     ------------------------------------------------------------------ */
  var ASSETS = {
    // Hero background: dark stone courtyard / Dragonstone-style hall, straight-on, no text,
    // warm fire glow in the middle, 1344×752 or larger.   e.g. "assets/hero-plate.jpg"
    // [fallback: dark radial gradient #0E0A0B → #2A1210 with a warm centre glow]
    heroPlate: "",

    // Transparent PNG, same size as the plate: two charcoal rock mounds with an orange rim light,
    // left mound highest at the left edge, right mound highest at the right edge, meeting in a V
    // at the bottom centre. Used twice (left half / right half).   e.g. "assets/mounds.png"
    // [fallback: two dark gradient hills drawn with CSS clip-path]
    mounds: "",

    // Transparent PNG: dragon silhouette, side view, wings open, FACING RIGHT. Used only by the
    // page transition (its pixels are sampled into dots).   e.g. "assets/dragon.png"
    // [fallback: built-in SVG-path dragon drawn in code]
    dragonSilhouette: "",

    // Profile photo shown in the small card on the hero (links to Fanart).
    // [fallback while the file is missing: dark card with a flame glyph]
    cardArt: "assets/img/home-card.jpeg",

    // Fanart gallery images, shown in the 3D ring on the Fanart page.
    // e.g. [{ src: "assets/fanart/01.jpg", alt: "Describe the artwork" }, …]
    // [fallback: empty gold frames]
    fanart: [
      { src: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSaIHIrFzO-oZeCjjfmiA1YMITtHl5Huar-Rx8s1K90aA&s=10", alt: "Fanart artwork 1" },
      { src: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRJmWQLAhCkvViD26QSdhiinhF3SanU0Ucf9hPAbfyyWw&s=10", alt: "Fanart artwork 2" },
      { src: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSBMm9xbhGIVGgmbOT-5sxngcef9Gl2BJLV-rPq6cEXvA&s=10", alt: "Fanart artwork 3" },
      { src: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT93hSIB3NO5w3VOEMhJP_dRZ5KwoMNnrZxxRZnLzOj5g&s=10", alt: "Fanart artwork 4" },
      { src: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRDVhcZYzRIo5GGR2P-oS7THPKejZ9fwVq04djw3escCA&s=10", alt: "Fanart artwork 5" },
      { src: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQiTQyVM8QCPeXwtmP2qaCSDcH9Mo2tAftPpFLZeQVYQQ&s=10", alt: "Fanart artwork 6" },
      { src: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTor6P06eZCBXa3t43c5SxUzpeFPUrPBX7jhgLsagPUNZoDkcdHktLWOlw&s=10", alt: "Fanart artwork 7" },
      {src: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTIM1t6zilBkR0cEauqEziEelsMsADXFPK6Xvnjx-LbWA&s=10", alt: "Fanart artwork 8" }
    ]  
  };

  /* The big word behind the mounds */
  var WORD = "AIAN";

  /* Contact details — the one place to change them */
  var CONTACT = {
    linkedin: "https://www.linkedin.com/in/aian-ajili/",
    github: "https://github.com/ajiliaian/ajiliaian.github.io"
  };

  window.SITE = { ASSETS: ASSETS, WORD: WORD, CONTACT: CONTACT };

  /* ------------------------------------------------------------------ */
  var root = document.documentElement;
  var RM = window.matchMedia('(prefers-reduced-motion: reduce)');
  var QOUT = 'cubic-bezier(.25,1,.5,1)';
  var COUT = 'cubic-bezier(.33,1,.68,1)';
  var TAU = Math.PI * 2;

  applyContact();

  var stage = document.querySelector('.stage');
  if (!stage) {
    root.classList.remove('intro-pre', 'is-locked');
    window.Entrance = { ready: Promise.resolve(), prepare: noop, play: noop, startEmbers: noop, stopEmbers: noop, fitWord: noop, locked: false };
    return;
  }

  function q(sel) { return stage.querySelector(sel); }
  var plateWrap = q('.plate-wrap');
  var plate = q('.plate');
  var fg = q('.fg');
  var word = q('.word');
  var moundL = q('.mound-l');
  var moundR = q('.mound-r');
  var titleIn = q('.title > span');
  var bodyIn = q('.body > span');
  var card = q('.card');
  var glyphs = q('.glyphs');
  var caps = [].slice.call(stage.querySelectorAll('.cap .mi'));
  var navLinks = [].slice.call(document.querySelectorAll('.nav-links a'));
  var menuBtn = document.querySelector('.menu-btn');
  var navSocial = [].slice.call(document.querySelectorAll('.nav-social'));
  var logo = document.querySelector('.nav .logo');
  var letters = [];

  function noop() {}

  /* ---------- contact ---------- */
  function pretty(url) { return String(url).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''); }
  function applyContact() {
    var href = { linkedin: CONTACT.linkedin, github: CONTACT.github };
    var text = { linkedin: pretty(CONTACT.linkedin), github: pretty(CONTACT.github) };
    document.querySelectorAll('[data-contact]').forEach(function (a) {
      var k = a.getAttribute('data-contact');
      if (href[k]) a.setAttribute('href', href[k]);
    });
    document.querySelectorAll('[data-contact-text]').forEach(function (el) {
      var k = el.getAttribute('data-contact-text');
      if (text[k]) el.textContent = text[k];
    });
  }

  /* ---------- the big word ---------- */
  function buildWord() {
    word.textContent = '';
    letters = [];
    Array.from(WORD).forEach(function (ch) {
      var s = document.createElement('span');
      s.className = 'l';
      s.textContent = ch;
      word.appendChild(s);
      letters.push(s);
    });
    // zero-size marker: its position is the text baseline
    baseMark = document.createElement('span');
    baseMark.className = 'bl';
    word.appendChild(baseMark);
  }
  var baseMark = null;

  /* Cap height of the word as a fraction of its font size (canvas metrics). */
  function capRatio() {
    try {
      var c = document.createElement('canvas').getContext('2d');
      c.font = '600 100px Cinzel, "Times New Roman", serif';
      var a = c.measureText(WORD).actualBoundingBoxAscent;
      if (a > 0) return a / 100;
    } catch (e) {}
    return 0.7;
  }

  /* Size the word to ~106% of the viewport width, then make sure the whole
     word fits between the hero UI (title, body, card) and the captions: it
     shrinks if needed and its baseline sits just above the captions. */
  function fitWord() {
    word.style.fontSize = '100px';
    word.style.top = '';
    word.style.left = '';
    var w = word.getBoundingClientRect().width;
    if (!w) return; // hidden: fitted again when Home is shown
    var vw = root.clientWidth || window.innerWidth;
    var fs = 100 * 1.06 * vw / w;

    var fgR = fg.getBoundingClientRect();
    var topLimit = 0;
    ['.title', '.body', '.card'].forEach(function (s) {
      var el = q(s);
      if (el) topLimit = Math.max(topLimit, el.getBoundingClientRect().bottom);
    });
    var capsEl = q('.captions');
    var botLimit = capsEl ? capsEl.getBoundingClientRect().top : window.innerHeight;
    var gapTop = Math.max(14, vw * 0.012), gapBot = Math.max(10, vw * 0.01);
    var avail = Math.max(40, (botLimit - gapBot) - (topLimit + gapTop));
    var cap = capRatio();
    if (cap * fs > avail) fs = avail / cap;

    word.style.fontSize = fs.toFixed(2) + 'px';
    // put the baseline (bottom of the capitals) just above the captions
    var wr = word.getBoundingClientRect();
    var baseFromTop = baseMark.getBoundingClientRect().top - wr.top;
    word.style.top = ((botLimit - gapBot) - fgR.top - baseFromTop).toFixed(1) + 'px';
    // if it had to shrink, centre it instead of bleeding off both edges
    var nw = wr.width;
    if (nw < vw) word.style.left = ((vw - nw) / 2).toFixed(1) + 'px';

    // hills: where the outer letters stand, the hill tops cover HILL_COVER of
    // the capital height; they slope down to the V at the bottom centre
    var baseline = botLimit - gapBot;
    var edge = Math.max(0, (vw - nw) / 2) / vw + 0.04;   // the outer letters' feet
    var need = (fgR.bottom - baseline) + HILL_COVER * cap * fs;
    var mh = Math.min(fgR.height * 0.9, need / hillProfile(edge));
    fg.style.setProperty('--mh', Math.max(0, mh).toFixed(1) + 'px');

    // the sword-in-fire background stands behind the middle of the word
    if (window.Pyre) {
      var navEl = document.querySelector('.nav');
      try {
        // stand the sword in the gap between the 2nd and 3rd letters (I | A)
        var cx = vw / 2;
        if (letters.length >= 3) {
          var r1 = letters[1].getBoundingClientRect(), r2 = letters[2].getBoundingClientRect();
          cx = (r1.right + r2.left) / 2;
        }
        var phone = window.matchMedia('(max-width: 820px), (orientation: portrait)').matches;
        window.Pyre.layout({
          cx: cx,
          base: baseline + 0.04 * cap * fs,
          // phones: start below the title/body/card block so the hilt stays clear of the text
          top: phone ? topLimit + 16 : (navEl ? navEl.getBoundingClientRect().bottom : 0) + 12,
          phone: phone
        });
      } catch (e) { /* the background must never block the entrance */ }
    }
  }
  /* How much of the outer letters the hills hide (0 = none, 1 = all). */
  var HILL_COVER = 0.3;
  /* Height of the fallback hill (fraction of its box) at x (fraction of the
     width from the outer edge); matches the clip-path polygon in style.css. */
  var HILL = [[0, 1], [.08, .97], [.16, .91], [.24, .82], [.32, .70], [.39, .54], [.45, .32], [.5, 0]];
  function hillProfile(x) {
    x = Math.min(.5, Math.max(0, x));
    for (var i = 1; i < HILL.length; i++) {
      if (x <= HILL[i][0]) {
        var a = HILL[i - 1], b = HILL[i], t = (x - a[0]) / (b[0] - a[0]);
        return Math.max(.2, a[1] + (b[1] - a[1]) * t);
      }
    }
    return .2;
  }
  buildWord();

  /* ---------- assets ---------- */
  function load(src, cors) {
    return new Promise(function (res) {
      if (!src) return res(null);
      var im = new Image();
      if (cors) im.crossOrigin = 'anonymous';
      im.onload = function () { res(im); };
      im.onerror = function () { res(null); };
      im.src = src;
    });
  }
  var pPlate = load(ASSETS.heroPlate).then(function (im) {
    if (!im) return;
    plate.src = im.src;
    stage.classList.add('has-plate');
  });
  var pMounds = load(ASSETS.mounds, true).then(function (im) {
    if (!im) return;
    [moundL, moundR].forEach(function (m) {
      var i = m.querySelector('img');
      i.crossOrigin = 'anonymous';
      i.src = im.src;
    });
    stage.classList.add('has-mounds');
  });
  load(ASSETS.cardArt).then(function (im) {
    if (!im || !card) return;
    card.style.backgroundImage = 'url("' + im.src.replace(/"/g, '%22') + '")';
    card.classList.add('has-art');
  });
  var pFonts = Promise.resolve();
  if (document.fonts && document.fonts.load) {
    pFonts = Promise.all([
      document.fonts.load('600 100px Cinzel', WORD),
      document.fonts.load('500 40px Cinzel'),
      document.fonts.load('400 16px Onest')
    ]).catch(noop);
  }

  /* ---------- animation helpers ---------- */
  var heroAnims = [];
  var navAnims = [];
  function A(list, el, kf, delay, dur, easing) {
    if (!el || !el.animate) return;
    list.push(el.animate(kf, { delay: delay, duration: dur, easing: easing, fill: 'both' }));
  }
  function cancelHero() {
    heroAnims.forEach(function (a) { a.cancel(); });
    heroAnims = [];
  }

  /* The hero sequence. full = first load (adds plate zoom, nav, menu icon). */
  function heroSeq(full) {
    cancelHero();
    var H = heroAnims;
    if (full) A(H, plateWrap, [{ transform: 'scale(1.3)' }, { transform: 'none' }], 0, 1350, QOUT);

    A(H, moundR, [{ transform: 'translateX(45%)' }, { transform: 'none' }], 0, 1700, QOUT);
    A(H, moundL, [{ transform: 'translateX(-45%)' }, { transform: 'none' }], 40, 1700, QOUT);

    if (full) {
      A(navAnims, logo, [{ opacity: 0 }, { opacity: 1 }], 100, 400, 'linear');
      navLinks.forEach(function (a, i) {
        A(navAnims, a, [{ transform: 'translateY(-110%)' }, { transform: 'none' }], 100 + i * 100, 300, COUT);
      });
      A(navAnims, menuBtn, [{ opacity: 0 }, { opacity: 1 }], 530, 200, 'linear');
      navSocial.forEach(function (a) { A(navAnims, a, [{ opacity: 0 }, { opacity: 1 }], 530, 200, 'linear'); });
    }

    A(H, titleIn, [{ transform: 'translateY(-100%)' }, { transform: 'none' }], 390, 950, COUT);
    A(H, bodyIn, [{ transform: 'translateY(100%)' }, { transform: 'none' }], 450, 900, COUT);
    A(H, card, [{ opacity: 0 }, { opacity: 1 }], 570, 260, 'linear');
    A(H, glyphs, [{ opacity: 0, transform: 'translateX(10px)' }, { opacity: 1, transform: 'none' }], 600, 400, COUT);

    var off = [0, 100, 240, 180];
    letters.forEach(function (l, i) {
      A(H, l, [
        { opacity: 0, transform: 'translateY(.06em)', textShadow: '0 0 0 rgba(243,160,74,0)' },
        { textShadow: '0 0 .18em rgba(243,160,74,1)', offset: 0.5 },
        { opacity: 1, transform: 'none', textShadow: '0 0 0 rgba(243,160,74,0)' }
      ], 630 + (off[i] != null ? off[i] : 240 + i * 60), 450, COUT);
    });

    var cd = [730, 870, 970, 1000];
    caps.forEach(function (c, i) {
      A(H, c, [{ transform: 'translateY(100%)' }, { transform: 'none' }], cd[i] != null ? cd[i] : 1000 + i * 60, 220, COUT);
    });
  }

  /* ---------- boot ---------- */
  var started = false;
  var resolveReady;
  var ready = new Promise(function (r) { resolveReady = r; });

  function begin() {
    if (started) return;
    started = true;
    requestAnimationFrame(function () { requestAnimationFrame(run); });
  }

  function unlock() {
    root.classList.remove('is-locked');
    root.classList.add('intro-done');
  }

  function run() {
    fitWord();
    if (window.Pyre) window.Pyre.start();
    if (RM.matches) {
      stage.classList.remove('pre');
      root.classList.remove('intro-pre');
      unlock();
      resolveReady();
      return;
    }
    heroSeq(true); // create first, so the "from" states apply in the same frame
    stage.classList.remove('pre');
    root.classList.remove('intro-pre');
    resolveReady();
    setTimeout(function () {
      unlock();
      startEmbers();
    }, 1450);
  }

  Promise.all([pFonts, pPlate, pMounds]).then(begin);
  setTimeout(begin, 2500); // failsafe

  /* ---------- replay (Home reached through a transition) ---------- */
  function prepare() {
    stopEmbers();
    cancelHero();
    stage.classList.add('pre');
  }
  var emberTimer = 0;
  function play() {
    fitWord();
    if (window.Pyre) window.Pyre.start();
    if (RM.matches) { stage.classList.remove('pre'); return; }
    heroSeq(false);
    stage.classList.remove('pre');
    clearTimeout(emberTimer);
    emberTimer = setTimeout(startEmbers, 1450);
  }

  /* ---------- ambient embers ---------- */
  var ecv = q('.embers');
  var ectx = null;
  try { ectx = ecv.getContext('2d'); } catch (e) { ectx = null; }
  var E = [], eOn = false, eRaf = 0, eLast = 0, ew = 0, eh = 0;

  function eSize() {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    ew = stage.clientWidth; eh = stage.clientHeight;
    ecv.width = Math.round(ew * dpr); ecv.height = Math.round(eh * dpr);
    ectx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function seed(p, initial) {
    p.x = Math.random() * ew;
    p.y = initial ? eh * (0.25 + Math.random() * 0.75) : eh + 6;
    p.r = 0.6 + Math.random() * 1.5;
    p.vy = 10 + Math.random() * 26;          // px / s upward
    p.ph = Math.random() * TAU;
    p.wa = 4 + Math.random() * 12;           // wobble amplitude (px)
    p.wf = 0.6 + Math.random() * 1.2;        // wobble frequency
    p.age = initial ? Math.random() * 4 : 0;
    p.life = 4 + Math.random() * 6;          // s
    p.a = 0.2 + Math.random() * 0.4;
    p.c = Math.random() < 0.6 ? '#F3A04A' : '#FFD27A';
    return p;
  }
  function eLoop(now) {
    if (!eOn) return;
    var dt = Math.min(0.05, (now - (eLast || now)) / 1000);
    eLast = now;
    ectx.clearRect(0, 0, ew, eh);
    for (var i = 0; i < E.length; i++) {
      var p = E[i];
      p.age += dt;
      p.y -= p.vy * dt;
      if (p.age > p.life || p.y < -10) { seed(p, false); continue; }
      var f = p.age / p.life;
      var x = p.x + Math.sin(p.age * p.wf * TAU * 0.25 + p.ph) * p.wa;
      ectx.globalAlpha = p.a * Math.sin(Math.PI * f);
      ectx.fillStyle = p.c;
      ectx.beginPath();
      ectx.arc(x, p.y, p.r, 0, TAU);
      ectx.fill();
    }
    ectx.globalAlpha = 1;
    eRaf = requestAnimationFrame(eLoop);
  }
  function startEmbers() {
    if (!ectx || eOn || RM.matches) return;
    if (!stage.classList.contains('is-active') || root.classList.contains('tx-busy') || document.hidden) return;
    eSize();
    var n = Math.max(40, Math.min(70, Math.round(ew * eh / 22000)));
    E = [];
    for (var i = 0; i < n; i++) E.push(seed({}, true));
    eOn = true; eLast = 0;
    ecv.classList.add('on');
    eRaf = requestAnimationFrame(eLoop);
  }
  function stopEmbers() {
    clearTimeout(emberTimer);
    if (window.Pyre) window.Pyre.stop();
    eOn = false;
    cancelAnimationFrame(eRaf);
    ecv.classList.remove('on');
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (eOn) { stopEmbers(); stage._emberPaused = true; } }
    else if (stage._emberPaused) { stage._emberPaused = false; startEmbers(); }
  });

  /* ---------- resize ---------- */
  var rz = 0;
  window.addEventListener('resize', function () {
    cancelAnimationFrame(rz);
    rz = requestAnimationFrame(function () {
      fitWord();
      if (eOn) eSize();
    });
  });

  window.Entrance = {
    ready: ready,
    prepare: prepare,
    play: play,
    startEmbers: startEmbers,
    stopEmbers: stopEmbers,
    fitWord: fitWord,
    get locked() { return root.classList.contains('is-locked'); }
  };
})();
