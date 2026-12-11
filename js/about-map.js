/* =====================================================================
   about-map.js — About page: a gamified, chronological quest map.
   Milestones are read from the <ol class="q-list"> in index.html (so the
   content stays readable without JavaScript), drawn as beacons on a
   winding road, and discovered one by one as the token travels.
   Exposes window.QuestMap (layout / reset).
   ===================================================================== */
(function () {
  'use strict';

  var root = document.querySelector('[data-quest]');
  if (!root) return;

  var NS = 'http://www.w3.org/2000/svg';
  var RM = window.matchMedia('(prefers-reduced-motion: reduce)');

  var mapEl = root.querySelector('.q-map');
  var svg = root.querySelector('.q-svg');
  var scroller = root.querySelector('.q-scroll');
  var toast = root.querySelector('.q-toast');
  var card = root.querySelector('.q-card');
  var $ = function (k) { return root.querySelector('[data-q-' + k + ']'); };

  /* ---------- data ---------- */
  var M = [].slice.call(root.querySelectorAll('.q-list > li')).map(function (li) {
    var ps = li.querySelectorAll('p');
    return {
      type: li.getAttribute('data-type'),
      year: li.getAttribute('data-year'),
      when: li.getAttribute('data-when'),
      short: li.getAttribute('data-short'),
      title: li.querySelector('h4').textContent,
      org: ps[0].textContent.slice(0, ps[0].textContent.lastIndexOf(' · ')),
      desc: ps[ps.length - 1].textContent
    };
  });
  var N = M.length;
  if (!N) return;

  var TYPE_LABEL = { edu: 'Education', cert: 'Certificate', code: 'Program', volunteer: 'Volunteering', envoy: 'Diplomacy', work: 'Work' };
  var BADGE_OF = { edu: 'scholar', cert: 'scholar', code: 'builder', volunteer: 'volunteer', envoy: 'diplomat', work: 'pro' };
  var BADGE_NAME = { scholar: 'Scholar', builder: 'Builder', volunteer: 'Volunteer', diplomat: 'Diplomat', pro: 'Professional' };
  var RANKS = ['Squire', 'Squire', 'Squire', 'Sworn Sword', 'Sworn Sword', 'Sworn Sword', 'Knight', 'Knight', 'Knight',
               'Lord Commander', 'Lord Commander', 'Lord Commander', 'Dragonrider', 'Dragonrider', 'Dragonlord'];

  /* 24×24 line icons, one per milestone type */
  var ICON = {
    edu: '<path d="M2 9.5 12 4.5l10 5-10 5z"/><path d="M6 11.5v4.8c3.4 2.3 8.6 2.3 12 0v-4.8"/>',
    cert: '<path d="m12 3 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.3 6.8 19l1-5.8-4.2-4.1 5.8-.8z"/>',
    code: '<path d="M8 7 3 12l5 5M16 7l5 5-5 5M13.5 4.5l-3 15"/>',
    volunteer: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.1 4.1 0 0 1 12 7.4a4.1 4.1 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20z"/>',
    envoy: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c3.2 3.2 3.2 13.8 0 17M12 3.5c-3.2 3.2-3.2 13.8 0 17"/>',
    work: '<rect x="3" y="7.5" width="18" height="12" rx="2"/><path d="M9 7.5V5h6v2.5M3 12.5h18"/>'
  };
  var FLAME = 'M12 5.2c1 3 5 5 5 9.1a5 5 0 0 1-10 0c0-2.1 1-3.6 2-4.5 0 1.5.7 2.5 1.7 3-.7-2.6-.1-5.1 1.3-7.6z';

  /* badge icons in the HUD */
  [].forEach.call(root.querySelectorAll('.q-badge'), function (b) {
    var k = b.getAttribute('data-badge');
    var t = { scholar: 'edu', builder: 'code', volunteer: 'volunteer', diplomat: 'envoy', pro: 'work' }[k];
    b.querySelector('.q-b-ico').innerHTML = '<svg viewBox="0 0 24 24">' + ICON[t] + '</svg>';
  });

  /* ---------- state ---------- */
  var found = 1;          // milestones discovered (0…found-1)
  var at = 0;             // index the token stands on (or last passed)
  var dest = 0;           // index the token is travelling to
  var pos = 0;            // token position along the road, in px
  var lens = [];          // road length at each node
  var pts = [];           // node positions
  var nodes = [];
  var road, trail, token, raf = 0, toastT = 0, badges = {}, strip = false;

  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  /* ---------- layout: a serpentine road, left→right then right→left ---------- */
  function layout() {
    var vw = scroller.clientWidth;
    if (!vw) return;
    // narrow screens: one long road that scrolls sideways, so the card stays in view
    strip = vw < 520;
    var cols = strip ? N : vw >= 760 ? 5 : 4;
    var W = strip ? 52 * 2 + (N - 1) * 104 : vw;
    var rows = Math.ceil(N / cols);
    var mx = strip ? 52 : Math.max(44, W * 0.08);
    var sx = (W - 2 * mx) / (cols - 1);
    var sy = W >= 760 ? 150 : 128;
    var top = 64, H = top + (rows - 1) * sy + 74;
    svg.style.width = strip ? W + 'px' : '';

    pts = [];
    for (var i = 0; i < N; i++) {
      var r = Math.floor(i / cols), c = i % cols;
      if (r % 2) c = cols - 1 - c;
      pts.push({ x: mx + c * sx, y: top + r * sy });
    }

    // road: gentle waves along a row, wide U-turns between rows
    var d = 'M' + pts[0].x + ' ' + pts[0].y, segs = [];
    for (i = 1; i < N; i++) {
      var a = pts[i - 1], b = pts[i], s;
      if (a.y === b.y) {
        var wob = (i % 2 ? -1 : 1) * 14;
        s = ' Q' + ((a.x + b.x) / 2) + ' ' + (a.y + wob) + ' ' + b.x + ' ' + b.y;
      } else {
        var dx = (a.x > W / 2 ? 1 : -1) * mx * 0.85;
        s = ' C' + (a.x + dx) + ' ' + a.y + ' ' + (b.x + dx) + ' ' + b.y + ' ' + b.x + ' ' + b.y;
      }
      segs.push('M' + a.x + ' ' + a.y + s);
      d += s;
    }

    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    svg.innerHTML = '';

    // decoration: frame + compass rose
    el('rect', { class: 'q-frame', x: 6, y: 6, width: W - 12, height: H - 12, rx: 4 }, svg);
    // compass rose sits in an empty slot of the last row (or the top-right corner)
    var lastRow = rows - 1, empty = rows * cols > N;
    var rose = el('g', { class: 'q-rose', transform: empty
      ? 'translate(' + (lastRow % 2 ? mx : W - mx) + ' ' + (top + lastRow * sy) + ')'
      : 'translate(' + (W - 24) + ' ' + (H - 24) + ') scale(.65)' }, svg);
    el('path', { d: 'M0 -18 4 -4 18 0 4 4 0 18 -4 4 -18 0 -4 -4z' }, rose);
    var nTxt = el('text', { x: 0, y: -22, 'text-anchor': 'middle' }, rose); nTxt.textContent = 'N';

    road = el('path', { class: 'q-road', d: d }, svg);
    trail = el('path', { class: 'q-trail', d: d }, svg);

    var tmp = el('path', {}, svg);
    lens = [0];
    segs.forEach(function (sd) { tmp.setAttribute('d', sd); lens.push(lens[lens.length - 1] + tmp.getTotalLength()); });
    svg.removeChild(tmp);
    var total = road.getTotalLength();
    lens = lens.map(function (l) { return l * total / lens[lens.length - 1]; });   // match the full path
    trail.style.strokeDasharray = total + ' ' + total;

    nodes = M.map(function (m, i) {
      var g = el('g', { class: 'q-node q-' + m.type, transform: 'translate(' + pts[i].x + ' ' + pts[i].y + ')', 'data-i': i }, svg);
      el('circle', { class: 'q-halo', r: 27 }, g);
      el('circle', { class: 'q-ring', r: 17 }, g);
      var ico = el('g', { class: 'q-ico', transform: 'translate(-9 -9) scale(.75)' }, g);
      ico.innerHTML = ICON[m.type] || ICON.cert;
      var q = el('text', { class: 'q-fog', y: 5, 'text-anchor': 'middle' }, g); q.textContent = '?';
      var flg = el('g', { transform: 'translate(-7 -40) scale(.58)' }, g);   // CSS animates the inner path
      var fl = el('path', { class: 'q-flame', d: FLAME }, flg);
      fl.style.animationDelay = (-i * 0.23).toFixed(2) + 's';
      var y1 = el('text', { class: 'q-yr', y: 38, 'text-anchor': 'middle' }, g); y1.textContent = m.year;
      el('text', { class: 'q-lb', y: 54, 'text-anchor': 'middle' }, g);
      el('circle', { class: 'q-hit', r: 30 }, g);
      return g;
    });

    token = el('g', { class: 'q-token' }, svg);
    el('path', { class: 'q-pin', d: 'M0 0C-8-9-12-14-12-21a12 12 0 0 1 24 0c0 7-4 12-12 21z' }, token);
    el('path', { class: 'q-pin-fl', d: FLAME, transform: 'translate(-7.2 -29) scale(.6)' }, token);

    pos = lens[at];
    paint();
  }

  /* ---------- drawing ---------- */
  function pointAt(l) {
    var p = road.getPointAtLength(Math.max(0, l));
    return p;
  }
  function paint() {
    if (!road) return;
    var total = road.getTotalLength();
    trail.style.strokeDashoffset = total - lens[Math.min(found, N) - 1];
    var p = pointAt(pos);
    token.setAttribute('transform', 'translate(' + p.x + ' ' + (p.y - 17) + ')');
    if (strip) scroller.scrollLeft = p.x - scroller.clientWidth / 2;   // follow the token
    nodes.forEach(function (g, i) {
      var seen = i < found;
      g.classList.toggle('is-found', seen);
      g.classList.toggle('is-here', i === at);
      g.querySelector('.q-lb').textContent = seen ? M[i].short : '???';
    });
  }

  function hud() {
    $('level').textContent = found;
    $('rank').textContent = RANKS[Math.min(found, RANKS.length) - 1];
    $('found').textContent = found;
    $('xp').textContent = found * 100;
    $('bar').style.width = (found / N * 100) + '%';
    root.querySelector('.q-xp').setAttribute('aria-valuenow', found);
    var m = M[at];
    $('date').textContent = m.when;
    $('type').textContent = TYPE_LABEL[m.type] || '';
    $('title').textContent = m.title;
    $('org').textContent = m.org;
    $('desc').textContent = m.desc;
    $('step').textContent = 'Milestone ' + (at + 1) + ' of ' + N + (at === N - 1 ? ' · the quest continues' : '');
    root.querySelector('[data-q="prev"]').disabled = at === 0;
    root.querySelector('[data-q="next"]').disabled = at === N - 1;
    root.querySelector('[data-q="end"]').disabled = at === N - 1;
  }

  function say(msg) {
    toast.textContent = msg;
    toast.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(function () { toast.classList.remove('on'); }, 2600);
  }

  function ignite() {
    card.classList.add('lit');
    clearTimeout(card._q);
    card._q = setTimeout(function () { card.classList.remove('lit'); }, 1300);
  }

  /* a node is reached: discover it, award XP and badges */
  function discover(i, quiet) {
    if (i < found) return;
    found = i + 1;
    var msgs = [];
    var b = BADGE_OF[M[i].type];
    if (b && !badges[b]) {
      badges[b] = true;
      var li = root.querySelector('.q-badge[data-badge="' + b + '"]');
      if (li) li.classList.add('on');
      msgs.push('Badge earned: ' + BADGE_NAME[b]);
    }
    if (found > 1 && RANKS[found - 1] !== RANKS[found - 2]) msgs.push('Rank up: ' + RANKS[found - 1]);
    if (quiet) return;
    if (found === N) msgs.push('Map complete. All ' + N + ' milestones found');
    if (msgs.length) say(msgs.join(' · '));
  }

  /* ---------- travel ---------- */
  function travel(to) {
    to = Math.max(0, Math.min(N - 1, to));
    dest = to;
    if (!road) { at = to; for (var k = 0; k <= to; k++) discover(k); hud(); return; }
    cancelAnimationFrame(raf);
    var from = pos, goal = lens[to];
    var hops = Math.abs(goal - from) / ((lens[N - 1] / (N - 1)) || 1) || 1;
    var dur = RM.matches ? 0 : Math.min(2400, 380 + hops * 260);
    var t0 = performance.now();
    var dir = goal >= from ? 1 : -1;
    function step(now) {
      var t = dur ? Math.min(1, (now - t0) / dur) : 1;
      var e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;    // ease in-out
      pos = from + (goal - from) * e;
      if (dir > 0) for (var i = 0; i < N; i++) if (lens[i] <= pos + .5) discover(i);
      at = nearest(pos);
      paint();
      if (t < 1) raf = requestAnimationFrame(step);
      else { at = to; pos = goal; paint(); hud(); ignite(); }
    }
    raf = requestAnimationFrame(step);
  }
  function nearest(l) {
    var best = 0;
    for (var i = 0; i < N; i++) if (Math.abs(lens[i] - l) < Math.abs(lens[best] - l)) best = i;
    return best;
  }

  function reset() {
    cancelAnimationFrame(raf);
    found = 0; at = 0; dest = 0; badges = {};
    [].forEach.call(root.querySelectorAll('.q-badge'), function (b) { b.classList.remove('on'); });
    discover(0, true);
    toast.classList.remove('on');
    if (road) pos = 0;
    paint(); hud();
  }

  /* ---------- input ---------- */
  svg.addEventListener('click', function (e) {
    var g = e.target.closest && e.target.closest('.q-node');
    if (g) travel(+g.getAttribute('data-i'));
  });
  mapEl.addEventListener('keydown', function (e) {
    var k = e.key, to = null;
    if (k === 'ArrowRight' || k === 'ArrowDown') to = dest + 1;
    else if (k === 'ArrowLeft' || k === 'ArrowUp') to = dest - 1;
    else if (k === 'Home') to = 0;
    else if (k === 'End') to = N - 1;
    if (to === null) return;
    e.preventDefault();
    travel(to);
  });
  root.querySelector('.q-ctrl').addEventListener('click', function (e) {
    var b = e.target.closest('[data-q]');
    if (!b) return;
    var a = b.getAttribute('data-q');
    if (a === 'prev') travel(dest - 1);
    else if (a === 'next') travel(dest + 1);
    else if (a === 'end') travel(N - 1);
    else if (a === 'reset') reset();
  });

  /* lay out whenever the map gets (or changes) width, e.g. when About opens */
  var lastW = 0;
  function onSize() {
    var w = scroller.clientWidth;
    if (w && w !== lastW) { lastW = w; layout(); }
  }
  if (window.ResizeObserver) new ResizeObserver(onSize).observe(scroller);
  else window.addEventListener('resize', onSize);

  reset();
  onSize();
  window.QuestMap = { layout: layout, reset: reset };
})();
