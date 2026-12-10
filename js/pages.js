/* =====================================================================
   pages.js — menu overlay, Fanart 3D gallery, Contact page helpers
   Exposes window.Fanart (prepare / enter / pause / resume).
   ===================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  var RM = window.matchMedia('(prefers-reduced-motion: reduce)');
  var COUT = 'cubic-bezier(.33,1,.68,1)';
  var SITE = window.SITE || { ASSETS: {}, CONTACT: {} };

  /* ---------------- menu overlay ---------------- */
  var btn = document.querySelector('.menu-btn');
  var mm = document.getElementById('mmenu');
  function openMenu() {
    mm.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    btn.setAttribute('aria-label', 'Close menu');
    var cur = mm.querySelector('a[aria-current="page"]') || mm.querySelector('a');
    if (cur) cur.focus();
  }
  function closeMenu(returnFocus) {
    if (mm.hidden) return;
    mm.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', 'Menu');
    if (returnFocus) btn.focus();
  }
  if (btn && mm) {
    btn.addEventListener('click', function () { mm.hidden ? openMenu() : closeMenu(false); });
    mm.addEventListener('click', function (e) {
      if (e.target === mm) closeMenu(true);
      else if (e.target.closest('a')) closeMenu(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !mm.hidden) closeMenu(true);
    });
  }
  window.SiteMenu = { open: openMenu, close: closeMenu };

  /* ---------------- contact: copy email + flame dots ---------------- */
  function copyText(v) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(v);
    return new Promise(function (res, rej) {
      var ta = document.createElement('textarea');
      ta.value = v; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? res() : rej(); } catch (e) { rej(e); }
      document.body.removeChild(ta);
    });
  }
  document.querySelectorAll('[data-copy]').forEach(function (b) {
    var label = b.textContent;
    b.addEventListener('click', function () {
      var v = SITE.CONTACT[b.getAttribute('data-copy')];
      if (!v) return;
      copyText(v).then(function () {
        b.textContent = 'COPIED';
        clearTimeout(b._t);
        b._t = setTimeout(function () { b.textContent = label; }, 1500);
      }, function () {});
    });
  });
  if (!RM.matches) {
    document.querySelectorAll('.c-ico').forEach(function (ico) {
      for (var i = 0; i < 8; i++) {                       // max 12 dots per row
        var s = document.createElement('i');
        s.className = 'sp' + (i % 3 === 0 ? ' hot' : '');
        s.style.setProperty('--x', Math.round((Math.random() - 0.5) * 26) + 'px');
        s.style.setProperty('--d', (i * 0.12).toFixed(2) + 's');
        ico.appendChild(s);
      }
    });
  }

  /* ---------------- Projects: click-to-play YouTube ----------------
     The player is only created when someone presses play. YouTube refuses to
     play embeds on pages opened straight from disk (file://, no referrer:
     "Error 153 – video player configuration error"), so there we open the
     video on YouTube in a new tab instead. */
  document.querySelectorAll('.yt[data-yt]').forEach(function (b) {
    b.addEventListener('click', function () {
      var id = b.getAttribute('data-yt');
      if (!/^https?:$/.test(location.protocol)) {
        window.open('https://www.youtube.com/watch?v=' + encodeURIComponent(id), '_blank', 'noopener');
        return;
      }
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) +
        '?autoplay=1&rel=0&playsinline=1&enablejsapi=1&origin=' + encodeURIComponent(location.origin);
      f.title = b.getAttribute('aria-label').replace(/^Play /, '');
      f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      f.referrerPolicy = 'strict-origin-when-cross-origin';
      f.allowFullscreen = true;
      b.replaceWith(f);
      f.focus();
    });
  });

  /* ---------------- About cards: tap to ignite on touch screens ---------------- */
  document.querySelectorAll('.fire-card').forEach(function (c) {
    c.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse') return;          // mouse uses :hover
      document.querySelectorAll('.fire-card.lit').forEach(function (o) { if (o !== c) o.classList.remove('lit'); });
      c.classList.add('lit');
      clearTimeout(c._t);
      c._t = setTimeout(function () { c.classList.remove('lit'); }, 1600);
    });
  });

  /* ---------------- Fanart 3D gallery ---------------- */
  var gal = document.querySelector('.gallery');
  var noop = function () {};
  if (!gal) { window.Fanart = { prepare: noop, enter: noop, pause: noop, resume: noop }; return; }

  var ring = gal.querySelector('.ring');
  var wrap = gal.querySelector('.ring-wrap');
  var veil = gal.querySelector('.veil');
  var art = (SITE.ASSETS.fanart || []).filter(function (f) { return f && f.src; });
  var N = Math.max(8, art.length);
  var ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  var FLAME = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3c1.2 3.6 6 6 6 11a6 6 0 0 1-12 0c0-2.5 1.2-4.3 2.4-5.4 0 1.8.8 3 2 3.6C9.6 9 10.3 6 12 3z"/></svg>';
  var frames = [];
  for (var i = 0; i < N; i++) {
    var f = document.createElement('figure');
    f.className = 'frame';
    if (art[i]) {
      var im = document.createElement('img');
      im.src = art[i].src;
      im.alt = art[i].alt || '';
      im.loading = 'lazy';
      im.draggable = false;
      f.appendChild(im);
    } else {
      f.setAttribute('aria-hidden', 'true');
      f.innerHTML = '<span class="ph">' + FLAME + (ROMAN[i] || i + 1) + '</span>';
    }
    ring.appendChild(f);
    frames.push(f);
  }

  var angle = 0, target = 0, R = 0, running = false, raf = 0, last = 0, dragging = false;
  var AUTO = RM.matches ? 0 : -0.006;   // deg per ms
  var STEP = 360 / N;

  function layout() {
    var fw = frames[0].offsetWidth;
    if (!fw) return;
    R = Math.round(fw / 2 / Math.tan(Math.PI / N) + fw * 0.22);
    frames.forEach(function (fr, k) { fr.style.transform = 'rotateY(' + (k * STEP) + 'deg) translateZ(' + R + 'px)'; });
    apply();
  }
  function apply() { ring.style.transform = 'translateZ(' + (-R) + 'px) rotateY(' + angle.toFixed(3) + 'deg)'; }
  function tick(now) {
    if (!running) return;
    var dt = Math.min(50, now - (last || now));
    last = now;
    if (!dragging) target += AUTO * dt;
    angle += (target - angle) * Math.min(1, dt * 0.008);
    apply();
    raf = requestAnimationFrame(tick);
  }
  function resume() {
    if (running) return;
    running = true; last = 0;
    layout();
    raf = requestAnimationFrame(tick);
  }
  function pause() { running = false; cancelAnimationFrame(raf); }
  function turn(d) {
    target = Math.round((target + d * STEP) / STEP) * STEP;
    if (RM.matches) { angle = target; apply(); }
  }

  gal.addEventListener('pointerdown', function (e) {
    dragging = true;
    var x0 = e.clientX, t0 = target;
    gal.setPointerCapture(e.pointerId);
    function mv(ev) { target = t0 + (ev.clientX - x0) * 0.3; if (RM.matches) { angle = target; apply(); } }
    function up() {
      dragging = false;
      gal.removeEventListener('pointermove', mv);
      gal.removeEventListener('pointerup', up);
      gal.removeEventListener('pointercancel', up);
    }
    gal.addEventListener('pointermove', mv);
    gal.addEventListener('pointerup', up);
    gal.addEventListener('pointercancel', up);
  });
  gal.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { turn(1); e.preventDefault(); }
    if (e.key === 'ArrowRight') { turn(-1); e.preventDefault(); }
  });
  document.querySelectorAll('.g-btn').forEach(function (b) {
    b.addEventListener('click', function () { turn(-Number(b.getAttribute('data-dir'))); });
  });
  window.addEventListener('resize', function () { if (running) layout(); });

  var veilAnims = [];
  function prepare() {
    veilAnims.forEach(function (a) { a.cancel(); });
    veilAnims = [];
  }
  function enter() {
    prepare();
    resume();
    if (RM.matches || !veil.animate) return;
    // the page's own veil lifts, then the ring rises out of the dark
    veilAnims.push(veil.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(0)' }],
      { duration: 1100, delay: 150, easing: COUT, fill: 'both' }));
    veilAnims.push(wrap.animate([{ opacity: 0, transform: 'translateY(40px)' }, { opacity: 1, transform: 'none' }],
      { duration: 900, delay: 350, easing: COUT, fill: 'both' }));
  }

  window.Fanart = { prepare: prepare, enter: enter, pause: pause, resume: resume };
})();
