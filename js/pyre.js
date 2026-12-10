/* =====================================================================
   pyre.js — Home background: a sword planted upright in a living bonfire,
   drawn behind the big word. Canvas 2D, additive soft particles.
   Exposes window.Pyre { layout(geom), start(), stop() }.
   entrance.js calls layout() whenever it places the word.
   ===================================================================== */
(function () {
  'use strict';

  var RM = window.matchMedia('(prefers-reduced-motion: reduce)');
  var stage = document.querySelector('.stage');
  var cv = stage && stage.querySelector('.pyre');
  var ctx = null;
  try { ctx = cv && cv.getContext('2d'); } catch (e) { ctx = null; }
  var noop = function () {};
  if (!ctx) { window.Pyre = { layout: noop, start: noop, stop: noop }; return; }

  var TAU = Math.PI * 2;
  var W = 0, H = 0, dpr = 1;
  var L = { x: 0, base: 0, height: 300, width: 300, sword: 280 };
  var running = false, raf = 0, last = 0, clock = 0, carry = 0;

  /* soft round sprites, hottest to coolest */
  function sprite(rgb) {
    var c = document.createElement('canvas');
    c.width = c.height = 64;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(' + rgb + ',1)');
    gr.addColorStop(0.35, 'rgba(' + rgb + ',.55)');
    gr.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return c;
  }
  var SPR = [sprite('255,236,190'), sprite('255,200,110'), sprite('243,140,60'), sprite('200,55,45'), sprite('122,20,20')];

  /* particles (typed arrays) */
  var CAP = 900;
  var px = new Float32Array(CAP), py = new Float32Array(CAP), vx = new Float32Array(CAP), vy = new Float32Array(CAP);
  var age = new Float32Array(CAP), life = new Float32Array(CAP), size = new Float32Array(CAP), seed = new Float32Array(CAP);
  var front = new Uint8Array(CAP);
  var n = 0;

  function spawn() {
    if (n >= CAP) return;
    var u = (Math.random() + Math.random() + Math.random()) / 1.5 - 1;   // -1…1, centre-weighted
    var h = Math.pow(1 - Math.abs(u), 0.5);                              // centre burns tallest
    var isFront = Math.random() < 0.22;
    var i = n++;
    var lf = 650 + 950 * h * (0.7 + Math.random() * 0.5);
    var reach = L.height * h * (0.75 + Math.random() * 0.45) * (isFront ? 0.35 : 1);
    px[i] = L.x + u * L.width * 0.5;
    py[i] = L.base - Math.random() * L.height * 0.04;
    vx[i] = -u * L.width * 0.00012 * (0.5 + Math.random());              // lean inwards as it rises
    vy[i] = -reach / lf;
    age[i] = 0;
    life[i] = lf;
    size[i] = Math.min(L.height, L.width * 1.1) * (0.045 + Math.random() * 0.045) * (0.55 + 0.45 * h);
    seed[i] = Math.random() * 1000;
    front[i] = isFront ? 1 : 0;
  }

  function step(dt) {
    clock += dt;
    carry += dt * Math.min(0.62, (L.width / 300) * 0.3);                 // spawn rate scales with fire width (capped)
    while (carry >= 1) { spawn(); carry -= 1; }
    var i = 0;
    while (i < n) {
      age[i] += dt;
      if (age[i] >= life[i]) {
        var l = --n;
        px[i] = px[l]; py[i] = py[l]; vx[i] = vx[l]; vy[i] = vy[l];
        age[i] = age[l]; life[i] = life[l]; size[i] = size[l]; seed[i] = seed[l]; front[i] = front[l];
        continue;
      }
      var f = age[i] / life[i];
      var sway = Math.sin(clock * 0.0042 + seed[i] + py[i] * 0.012) * 0.05 + Math.sin(clock * 0.0011 + seed[i] * 0.3) * 0.02;
      px[i] += (vx[i] + sway * f) * dt;
      py[i] += vy[i] * dt * (1 - f * 0.25);
      i++;
    }
  }

  function drawParticles(wantFront) {
    for (var i = 0; i < n; i++) {
      if (front[i] !== wantFront) continue;
      var f = age[i] / life[i];
      var k = f < 0.06 ? 0 : f < 0.2 ? 1 : f < 0.42 ? 2 : f < 0.7 ? 3 : 4;
      var a = Math.pow(1 - f, 0.9) * 0.34 * (f < 0.08 ? f / 0.08 : 1);
      var r = size[i] * (1 - f * 0.6);
      ctx.globalAlpha = a;
      ctx.drawImage(SPR[k], px[i] - r, py[i] - r, r * 2, r * 2);
    }
  }

  function drawGlow() {
    var flick = 0.85 + 0.15 * Math.sin(clock * 0.009) * Math.sin(clock * 0.0037 + 1);
    var cy = L.base - L.height * 0.3;
    var g = ctx.createRadialGradient(L.x, cy, 0, L.x, cy, L.height * 0.95);
    g.addColorStop(0, 'rgba(243,140,60,' + (0.2 * flick).toFixed(3) + ')');
    g.addColorStop(0.45, 'rgba(200,55,45,' + (0.1 * flick).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(122,20,20,0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  /* the sword: pommel, grip, slightly drooping crossguard, blade sunk in the fire */
  function swordPath() {
    var x = L.x, b = L.base, S = L.sword;
    var bw = Math.max(5, S * 0.03);
    var guardY = b - S * 0.76;
    var gw = S * 0.2, gh = Math.max(3, S * 0.02);
    var gripTop = guardY - S * 0.15;
    var pr = Math.max(4, S * 0.026);
    var p = new Path2D();
    // blade (tapers slightly, runs below the base into the embers)
    p.moveTo(x - bw / 2, guardY);
    p.lineTo(x + bw / 2, guardY);
    p.lineTo(x + bw * 0.42, b + S * 0.05);
    p.lineTo(x - bw * 0.42, b + S * 0.05);
    p.closePath();
    // crossguard with drooping, rounded ends
    p.moveTo(x - gw / 2, guardY + gh * 0.9);
    p.quadraticCurveTo(x - gw * 0.25, guardY - gh * 0.6, x, guardY - gh * 0.5);
    p.quadraticCurveTo(x + gw * 0.25, guardY - gh * 0.6, x + gw / 2, guardY + gh * 0.9);
    p.quadraticCurveTo(x + gw * 0.25, guardY + gh * 0.4, x, guardY + gh * 0.6);
    p.quadraticCurveTo(x - gw * 0.25, guardY + gh * 0.4, x - gw / 2, guardY + gh * 0.9);
    p.closePath();
    // grip
    p.rect(x - bw * 0.36, gripTop, bw * 0.72, guardY - gripTop);
    // pommel + cap
    p.ellipse(x, gripTop - pr * 0.7, pr * 1.15, pr * 1.25, 0, 0, TAU);
    p.ellipse(x, gripTop - pr * 1.9, pr * 0.55, pr * 0.45, 0, 0, TAU);
    return p;
  }
  var swordCache = null, swordKey = '';
  function drawSword() {
    var key = L.x + '|' + L.base + '|' + L.sword;
    if (key !== swordKey) { swordCache = swordPath(); swordKey = key; }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#0b0708';
    ctx.fill(swordCache);
    ctx.strokeStyle = 'rgba(243,160,74,.32)';   // back-light rim
    ctx.lineWidth = 1.2;
    ctx.stroke(swordCache);
  }

  function render() {
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);
    drawGlow();
    ctx.globalCompositeOperation = 'lighter';
    drawParticles(0);
    drawSword();
    ctx.globalCompositeOperation = 'lighter';
    drawParticles(1);                            // a few flames lick over the blade
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  function loop(now) {
    if (!running) return;
    var dt = Math.min(48, now - (last || now));
    last = now;
    step(dt);
    render();
    raf = requestAnimationFrame(loop);
  }

  function resizeCanvas() {
    dpr = Math.min(1.5, window.devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function prewarm() { for (var k = 0; k < 90; k++) step(16); }

  /* geom: { cx, base, top, phone } in viewport px */
  function layout(g) {
    if (!g) return;
    resizeCanvas();
    var avail = Math.max(120, g.base - g.top);
    L.x = g.cx;
    L.base = g.base;
    L.height = avail * 1.02;
    L.sword = avail * 0.9;
    L.width = g.phone ? Math.min(W * 0.95, avail * 0.9) : Math.min(W * 0.6, avail * 1.35);
    if (!running) { n = 0; prewarm(); render(); }
  }

  function start() {
    if (running || !stage.classList.contains('is-active') || document.hidden) return;
    if (RM.matches) { if (!n) prewarm(); render(); return; }   // one still frame
    if (!n) prewarm();
    running = true; last = 0;
    raf = requestAnimationFrame(loop);
  }
  function stop() { running = false; cancelAnimationFrame(raf); }

  var pausedHidden = false;
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (running) { stop(); pausedHidden = true; } }
    else if (pausedHidden) { pausedHidden = false; start(); }
  });

  window.Pyre = { layout: layout, start: start, stop: stop };
})();
