/* audio.js — page-switch sounds. Every page has its OWN sound:
   Home -> home.mp4, About -> about.mpeg, Projects -> projects.mp4,
   Fanart -> fanart.mp3, Contact -> contact.mp3   (all in assets/audio/)
   If a file is missing, a short synthesized beep is used instead. */
(function () {
  "use strict";

  var SOUNDS = {
    home:     "assets/audio/home.mp4",
    about:    "assets/audio/about.mpeg",
    projects: "assets/audio/projects.mp4",
    fanart:   "assets/audio/fanart.mp3",
    contact:  "assets/audio/contact.mp3"
  };
  var BEEPS = { home: [220, 330], about: [262, 392], projects: [294, 440], fanart: [330, 494], contact: [660, 880] };
  var VOLUME = 0.6;
  var KEY = "site-sound-muted";

  var muted = false;
  try { muted = localStorage.getItem(KEY) === "1"; } catch (e) {}

  var cache = {};
  var ctx = null;
  var started = false;   // true once any page sound has been played
  var current = null;    // the page whose song is playing now

  function getCtx() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  /* Fallback: short synthesized two-note beep, different pitch for each page. */
  function synth(kind) {
    var ac = getCtx();
    if (!ac) return;
    var t = ac.currentTime;
    var notes = BEEPS[kind] || [440, 550];
    notes.forEach(function (f, i) {
      var o = ac.createOscillator();
      var g = ac.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(f, t + i * 0.12);
      g.gain.setValueAtTime(0.0001, t + i * 0.12);
      g.gain.exponentialRampToValueAtTime(0.18 * VOLUME, t + i * 0.12 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.12 + 0.45);
      o.connect(g); g.connect(ac.destination);
      o.start(t + i * 0.12);
      o.stop(t + i * 0.12 + 0.5);
    });
  }

  function load(kind) {
    if (!SOUNDS[kind]) return null;
    if (cache[kind]) return cache[kind];
    var a = new Audio(SOUNDS[kind]);
    a.preload = "auto";
    a.volume = VOLUME;
    a._failed = false;
    a.addEventListener("error", function () { a._failed = true; });
    cache[kind] = a;
    return a;
  }

  /* Stop whatever is playing, so the old page's song never keeps going. */
  function stopAll() {
    Object.keys(cache).forEach(function (k) {
      cache[k].pause();
      try { cache[k].currentTime = 0; } catch (e) {}
    });
  }

  function play(kind) {
    started = true;
    current = kind;
    stopAll();
    if (muted) return;
    var a = load(kind);
    if (!a) return;
    if (a._failed) { synth(kind); return; }
    try {
      a.currentTime = 0;
      var p = a.play();
      if (p && p.catch) p.catch(function () { synth(kind); });
    } catch (e) { synth(kind); }
  }

  /* One listener for every nav link: desktop bar, logo and the phone menu. */
  document.addEventListener("click", function (e) {
    var link = e.target.closest && e.target.closest(".nav a[data-page], .mmenu a[data-page]");
    if (!link) return;
    play(link.getAttribute("data-page"));
  }, true); /* true = capture phase: runs before the router's own click handler */

  /* Also follow the page itself (back/forward buttons, logo, links inside pages):
     whenever the page changes, stop the old song and play the new page's song. */
  window.addEventListener("hashchange", function () {
    var page = (location.hash || "").replace("#", "");
    if (SOUNDS[page] && page !== current) play(page);
  });

  /* Start loading the files after the first interaction so they are ready instantly. */
  window.addEventListener("pointerdown", function once() {
    Object.keys(SOUNDS).forEach(load);
    window.removeEventListener("pointerdown", once);
  }, { once: true });

  /* Small mute button, bottom-left. */
  var btn = document.createElement("button");
  btn.type = "button";
  btn.className = "snd-btn";
  function paint() {
    btn.setAttribute("aria-pressed", muted ? "true" : "false");
    btn.setAttribute("aria-label", muted ? "Turn page sounds on" : "Turn page sounds off");
    btn.textContent = muted ? "🔇" : "🔊";
  }
  btn.addEventListener("click", function () {
    muted = !muted;
    try { localStorage.setItem(KEY, muted ? "1" : "0"); } catch (e) {}
    paint();
  });
  paint();
  document.body.appendChild(btn);

  /* Play the page's song as soon as the site opens.
     Browsers block sound until the visitor interacts, so if autoplay is refused
     the song starts on the very first click, tap or key press. */
  function firstPage() {
    var h = (location.hash || "").replace("#", "");
    return SOUNDS[h] ? h : "home";
  }
  function startOnFirstTouch() {
    function go() {
      document.removeEventListener("click", go, true);
      document.removeEventListener("keydown", go, true);
      if (!started) play(firstPage());   // a nav click has already played its own song
    }
    document.addEventListener("click", go, true);
    document.addEventListener("keydown", go, true);
  }
  (function autoStart() {
    if (muted) return;
    var a = load(firstPage());
    if (!a) return;
    var p;
    try { p = a.play(); } catch (e) { startOnFirstTouch(); return; }
    if (p && p.then) {
      p.then(function () { started = true; current = firstPage(); }).catch(startOnFirstTouch);
    } else {
      started = true; current = firstPage();
    }
  })();

  window.SiteAudio = { play: play };
  console.log("[audio.js] loaded");
})();