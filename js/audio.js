/* audio.js — page-switch sounds.
   Click Home / About / Projects / Fanart  -> the SAME sound (assets/audio/nav.mp3)
   Click Contact                           -> a DIFFERENT sound (assets/audio/contact.mp3)
   If a file is missing, a short synthesized sound is used instead, so it never stays silent. */
(function () {
  "use strict";

  var SOUNDS = {
    nav:     "assets/audio/nav.mp3",      // Home, About, Projects, Fanart
    contact: "assets/audio/contact.mp3"   // Contact only
  };
  var VOLUME = 0.6;
  var KEY = "site-sound-muted";

  var muted = false;
  try { muted = localStorage.getItem(KEY) === "1"; } catch (e) {}

  var cache = {};
  var ctx = null;

  function getCtx() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  /* Fallback: two short synthesized sounds (a low "whoosh" and a bright two-note chime). */
  function synth(kind) {
    var ac = getCtx();
    if (!ac) return;
    var t = ac.currentTime;
    var notes = kind === "contact" ? [660, 880] : [180, 120];
    notes.forEach(function (f, i) {
      var o = ac.createOscillator();
      var g = ac.createGain();
      o.type = kind === "contact" ? "sine" : "sawtooth";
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
    if (cache[kind]) return cache[kind];
    var a = new Audio(SOUNDS[kind]);
    a.preload = "auto";
    a.volume = VOLUME;
    a._failed = false;
    a.addEventListener("error", function () { a._failed = true; });
    cache[kind] = a;
    return a;
  }

  function play(kind) {
    if (muted) return;
    var a = load(kind);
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
    play(link.getAttribute("data-page") === "contact" ? "contact" : "nav");
  }, true); /* true = capture phase: runs before the router's own click handler */

  /* Start loading the files after the first interaction so they are ready instantly. */
  window.addEventListener("pointerdown", function once() {
    load("nav"); load("contact");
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

  window.SiteAudio = { play: play };
  console.log("[audio.js] loaded");
})();