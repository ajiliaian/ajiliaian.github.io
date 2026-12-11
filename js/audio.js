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
  var playbackRequest = 0; // invalidates an autoplay request when another page is selected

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
    var request = ++playbackRequest;
    started = true;
    current = kind;
    paint();
    stopAll();
    if (muted) return;
    var a = load(kind);
    if (!a) return;
    if (a._failed) { synth(kind); return; }
    try {
      a.currentTime = 0;
      var p = a.play();
      if (p && p.catch) p.catch(function () {
        if (request !== playbackRequest) return;
        synth(kind);
      });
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
    btn.setAttribute("aria-label", muted ? "Turn page sounds on" : (started ? "Turn page sounds off" : "Start page sounds"));
    btn.textContent = muted ? "🔇" : (started ? "🔊" : "▶");
  }
  btn.addEventListener("click", function () {
    if (muted) {
      muted = false;
      try { localStorage.setItem(KEY, "0"); } catch (e) {}
      play(current || firstPage());
    } else if (!started) {
      play(current || firstPage());
    } else {
      muted = true;
      try { localStorage.setItem(KEY, "1"); } catch (e) {}
      playbackRequest++;
      stopAll();
      paint();
    }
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
    function go(e) {
      document.removeEventListener("click", go, true);
      document.removeEventListener("keydown", go, true);
      var onSoundButton = e.target && e.target.closest && e.target.closest(".snd-btn");
      if (!started && !onSoundButton) play(firstPage());   // the button starts playback in its own handler
    }
    document.addEventListener("click", go, true);
    document.addEventListener("keydown", go, true);
  }
  (function autoStart() {
    if (muted) return;
    var kind = firstPage();
    var request = playbackRequest;
    var a = load(kind);
    if (!a) return;
    var p;
    try { p = a.play(); } catch (e) { startOnFirstTouch(); return; }
    if (p && p.then) {
      p.then(function () {
        if (request !== playbackRequest) {
          if (current !== kind || muted) {
            a.pause();
            try { a.currentTime = 0; } catch (e) {}
          }
          return;
        }
        started = true;
        current = kind;
        paint();
      }).catch(function () {
        if (request === playbackRequest) startOnFirstTouch();
      });
    } else {
      if (request === playbackRequest) {
        started = true; current = kind; paint();
      }
    }
  })();

  window.SiteAudio = { play: play };
  console.log("[audio.js] loaded");
})();
