(function () {
  'use strict';
  var de = document.documentElement, root = document.querySelector('[data-hat]');
  function shown() { de.classList.remove('hat-early'); }
  if (!root || !window.requestAnimationFrame || !window.matchMedia) { shown(); return; }

  var stick = root.querySelector('.hat-stick'), inner = root.querySelector('.hat-in'), top = root.querySelector('.hat-top'), fig = root.querySelector('.hat-fig');
  var qEl = root.querySelector('.hat-q'), endEl = root.querySelector('.hat-end'), btn = document.querySelector('[data-s4] .s4-pause');
  var rows = [].slice.call(root.querySelectorAll('.hat-st'));
  var tEv = root.querySelector('.hat-ev .hat-txt'), disc = root.querySelector('.hat-disc'), names = [].slice.call(disc.children);
  var capFr = root.querySelector('.hat-fr .hat-txt p'), tMk = root.querySelector('.hat-mk .hat-txt'), tDm = root.querySelector('.hat-dm .hat-txt');
  var mkH = tMk.querySelector('h3'), mkP = tMk.querySelector('p');
  var hero = document.querySelector('[data-s4]'), header = document.querySelector('.hd'), consent = document.getElementById('consent');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)'), wide = matchMedia('(min-width: 900px)'), heroWide = matchMedia('(min-width: 1100px)');

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function sm(a, b, v) { var k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }
  function ease(k) { return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }
  function easeOut(k) { return 1 - Math.pow(1 - k, 3); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function gauss(u, c, s) { var d = (u - c) / s; return Math.exp(-.5 * d * d); }

  var col = {}, probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  function rgb(v, fallback) {
    probe.clearRect(0, 0, 1, 1); probe.fillStyle = fallback; probe.fillStyle = v.trim() || fallback; probe.fillRect(0, 0, 1, 1);
    var d = probe.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]];
  }
  function tokens() {
    var s = getComputedStyle(root), ink = rgb(s.getPropertyValue('--ink'), '#0b0b0b'), bg = rgb(s.getPropertyValue('--bg'), '#ffffff');
    function mix(k) { return 'rgb(' + [0, 1, 2].map(function (i) { return Math.round(ink[i] * k + bg[i] * (1 - k)); }).join(',') + ')'; }
    col.ink = 'rgb(' + ink.join(',') + ')'; col.bg = 'rgb(' + bg.join(',') + ')';
    col.red = 'rgb(' + rgb(s.getPropertyValue('--s4-red'), '#e31a31').join(',') + ')';
    col.strand = [mix(.96), mix(.58), mix(.34)];
  }

  var SEQ = [
    [1100, -.85, 0, 0, 0],
    [2000, 0, .7, 0, 0], [500, .7, .7, 0, 0],
    [1700, 1, 1.62, 0, 0], [1500, 1.62, 1.62, 0, 0],
    [2700, 2, 2.76, 0, 0], [2700, 2.76, 2.76, 0, 0],
    [2300, 3, 3.78, 0, 0], [4200, 3.78, 3.78, 0, 0],
    [2200, 4, 4, 0, 1]
  ];
  var TOTAL = SEQ.reduce(function (a, s) { return a + s[0]; }, 0);
  function at(ms) {
    for (var i = 0; i < SEQ.length; i++) { var s = SEQ[i]; if (ms < s[0]) { var k = ms / s[0]; return [lerp(s[1], s[2], k), lerp(s[3], s[4], k)]; } ms -= s[0]; }
    return [SEQ[0][1], 0];
  }

  var mode = null;
  var cv = null, x = null, dpr = 1, G = null;
  var clock = 0, last = 0, raf = 0, drawn = '';
  var armed = false, seen = !('IntersectionObserver' in window), paused = false;
  function plays() { return mode === 'wide' || mode === 'rail'; }
  function pick() {
    var calm = reduce.matches || innerHeight < 520;
    if (wide.matches) return calm ? 'flat' : 'wide';
    return calm ? 'still' : 'rail';
  }
  function unstyle(el) { el.style.transform = ''; el.style.opacity = ''; el.style.maxWidth = ''; }
  function setMode(m) {
    if (m === mode) return;
    root.classList.remove('hat-wide', 'hat-live');
    [tEv, disc, capFr, tMk, tDm, mkH, mkP, qEl, endEl].concat(names).forEach(unstyle);
    disc.style.removeProperty('--hat-bar'); root.style.removeProperty('--hat-h'); root.style.removeProperty('--hat-k');
    if (cv) { cv.remove(); cv = null; x = null; }
    stop(); G = null; drawn = '';
    mode = m;
    if (m !== 'still') {
      if (m !== 'rail') root.classList.add('hat-wide');
      if (plays()) root.classList.add('hat-live');
      cv = document.createElement('canvas'); cv.className = 'hat-cv'; cv.setAttribute('aria-hidden', 'true');
      if (m === 'rail') inner.insertBefore(cv, fig); else stick.insertBefore(cv, stick.firstChild);
      x = cv.getContext('2d');
      tokens(); layout();
    }
    if (btn && plays()) btn.hidden = false;
    shown(); arm(); run();
  }

  function size(w, h) {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px';
  }
  function layout() {
    if (!cv) return;
    if (mode === 'rail') layoutRail(); else layoutWide();
    drawn = ''; frame();
  }
  function layoutWide() {
    var hh = header ? header.getBoundingClientRect().height : 60, W = fig.clientWidth, g = { W: W, L: W, hh: hh, vertical: false };
    g.sp = Math.max(52, .06 * W); g.spS = clamp(.0076 * W, 6.5, 9);
    g.rs = .16 * W; g.re = .575 * W;
    g.sc = .69 * W; g.ss = .044 * W; g.se = g.sc + 2.35 * g.ss;
    g.bead = .82 * W;
    g.A = clamp(W / 108, 8, 11.5); g.wave = 4.2 * g.A; g.taper = 4.2 * g.A; g.lane = 1.4 * g.A;
    g.xDm = g.bead - 7; g.rc = (g.rs + g.re) / 2;
    function placeWords() {
      tEv.style.maxWidth = (g.rs - 40) + 'px'; tDm.style.maxWidth = (W - g.xDm) + 'px';
      tMk.style.maxWidth = (2 * Math.min(g.sc - g.re, g.xDm - 40 - g.sc)) + 'px';
      var mw = tMk.offsetWidth;
      g.xMk = clamp(g.sc - mw / 2, g.re, g.xDm - 40 - mw);
      g.lo = tEv.offsetWidth + 40; g.hi = g.xMk - 40;
      capFr.style.maxWidth = (g.hi - g.lo) + 'px';
    }
    names.forEach(function (li) { li.style.transform = ''; });
    root.style.setProperty('--hat-k', '1');
    placeWords();
    var k = clamp((g.hi - g.lo) / disc.getBoundingClientRect().width, .8, 1);
    if (k < 1) { root.style.setProperty('--hat-k', k.toFixed(3)); placeWords(); }
    g.row = disc.getBoundingClientRect().height;
    var dw = disc.getBoundingClientRect().width, cw = capFr.offsetWidth;
    g.xN = clamp(g.rc - dw / 2, g.lo, g.hi - dw); g.xFr = clamp(g.rc - cw / 2, g.lo, g.hi - cw);
    g.nc = names.map(function (li) { return g.xN + li.offsetLeft + li.offsetWidth / 2; });
    var under = Math.max(tEv.offsetHeight, g.row + capFr.offsetHeight, tMk.offsetHeight, tDm.offsetHeight), gap = 24;
    var sr = stick.getBoundingClientRect(), topB = top.getBoundingClientRect().bottom - sr.top, V = innerHeight - hh;
    var room = hero && heroWide.matches ? V - hero.getBoundingClientRect().height / 2 : V * .75;
    var lead = clamp(.045 * innerHeight, 28, 44);
    g.hS = clamp(room - (topB + lead + gap + under + 16), 76, 200); g.hW = .64 * g.hS;
    g.base = topB + lead + g.hS; g.yl = g.base + gap;
    g.yN = g.yl; g.yFr = g.yl + g.row;
    g.foot = g.yl + under;
    g.H = Math.ceil(g.foot + 36);
    root.style.setProperty('--hat-h', g.H + 'px');
    sr = stick.getBoundingClientRect();
    g.ox = fig.getBoundingClientRect().left - sr.left; g.oy = 0; g.cw = sr.width;
    g.ax = (heroWide.matches ? .63 : .5) * sr.width - g.ox;
    size(g.cw, g.H); G = g;
  }
  function layoutRail() {
    var fr = fig.getBoundingClientRect(), tp = rows.map(function (li) { return li.getBoundingClientRect().top - fr.top; });
    var ph = rows.map(function (li) { return li.querySelector('svg').getBoundingClientRect().height; });
    var g = { vertical: true, base: 26, ox: 0, oy: 0, cw: 96, hS: 44, hW: 36, spS: 7, A: 9, wave: 40, taper: 32, lane: 11 };
    g.sp = tp[0] + ph[0] * .476; g.rs = tp[1]; g.re = tp[1] + ph[1]; g.sc = tp[2] + ph[2] / 2; g.ss = ph[2] / 5; g.se = g.sc + 2.35 * g.ss;
    g.bead = tp[3] + ph[3] * .3; g.L = tp[3] + ph[3] - 2; g.H = Math.ceil(g.L + 6);
    cv.style.left = fig.offsetLeft + 'px'; cv.style.top = fig.offsetTop + 'px';
    size(g.cw, g.H); G = g;
  }

  var STEP = .5, PITCH = 8;
  function draw(t, r) {
    if (!x || !G) return;
    var g = G, L = g.L, i, k, v = g.vertical;
    function X(u, off) { return v ? g.base + off : u; }
    function Y(u, off) { return v ? u : g.base - off; }
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, g.cw, g.H);
    x.save(); x.translate(g.ox, g.oy); x.lineJoin = 'round';
    var away = 1 - sm(0, .3, r), unread = sm(.25, .65, r), low = 1 - sm(.4, 1, r);

    var kS = easeOut(clamp(t / .14, 0, 1)) * low, e = ease(clamp((t - .12) / .48, 0, 1)), on = sm(.12, .2, t);
    var bc = lerp(g.sp, g.sc, e), bs = lerp(g.spS * 1.6, g.ss, e), bh = g.hW * (.4 + .6 * e) * on * low;
    function f(u) { return g.hS * kS * gauss(u, g.sp, g.spS) + bh * gauss(u, bc, bs); }
    var n = Math.floor(L / STEP) + 1, fs = new Float32Array(n), S = new Float32Array(n);
    for (i = 0; i < n; i++) { fs[i] = f(i * STEP); if (i) S[i] = S[i - 1] + Math.sqrt(STEP * STEP + (fs[i] - fs[i - 1]) * (fs[i] - fs[i - 1])); }
    function stretch(u0, u1, solid, alpha) {
      var a = Math.max(0, Math.round(u0 / STEP)), b = Math.min(n - 1, Math.round(u1 / STEP)), j;
      if (b <= a || alpha <= .004) return;
      x.beginPath(); x.moveTo(X(a * STEP, fs[a]), Y(a * STEP, fs[a]));
      for (j = a + 1; j <= b; j++) x.lineTo(X(j * STEP, fs[j]), Y(j * STEP, fs[j]));
      if (solid) { x.setLineDash([]); x.lineWidth = 1.9; x.globalAlpha = alpha; }
      else { x.setLineDash([.01, PITCH]); x.lineDashOffset = S[a] % PITCH; x.lineWidth = 2.3; x.globalAlpha = .62 * alpha; }
      x.lineCap = 'round'; x.strokeStyle = col.ink; x.stroke(); x.setLineDash([]); x.globalAlpha = 1;
    }
    function inked(u0, u1, done) {
      var m = u0 + (u1 - u0) * done;
      if (done > 0) { stretch(u0, m, true, 1 - unread); stretch(u0, m, false, unread); }
      stretch(m, u1, false, 1);
    }

    var head = sm(-.8, -.06, t), arcA = (1 - sm(-.04, .1, t)) * sm(-.95, -.8, t);
    function arcAt(q) { var p1x = lerp(g.sp, g.ax, .72), p1y = g.base * .93, m = 1 - q; return [m * m * g.ax + 2 * m * q * p1x + q * q * g.sp, m * m * -14 + 2 * m * q * p1y + q * q * g.base]; }
    if (!v && arcA > 0 && head > 0) {
      var prev = arcAt(0), acc = PITCH, p;
      x.fillStyle = col.ink; x.globalAlpha = .5 * arcA;
      for (i = 1; i <= 240; i++) {
        p = arcAt(head * i / 240); acc += Math.sqrt((p[0] - prev[0]) * (p[0] - prev[0]) + (p[1] - prev[1]) * (p[1] - prev[1])); prev = p;
        if (acc >= PITCH) { acc = 0; x.beginPath(); x.arc(p[0], p[1], 1.15, 0, 6.2832); x.fill(); }
      }
      x.globalAlpha = 1;
    }

    var bx = t > 3 ? lerp(0, g.bead, ease(clamp((t - 3) / .6, 0, 1))) : -1;
    var readTo = Math.max(g.se, Math.min(bx, g.bead));
    var ra = sm(2, 2.08, t) * (1 - unread);
    inked(0, g.rs, sm(2, 2.2, t));
    stretch(g.rs, g.re, false, 1 - ra);
    inked(g.re, g.se, sm(1.05, 1.5, t));
    inked(g.se, L, (readTo - g.se) / (L - g.se));

    var mt = (t - 1) / .45;
    if (mt > 0 && away > 0) {
      x.beginPath(); x.lineCap = 'butt'; x.lineWidth = 1; x.strokeStyle = col.ink; x.globalAlpha = .55 * away;
      var stepM = g.ss * .214, mc = Math.round(g.sc) + .5;
      for (k = -9; k <= 9; k++) {
        if (v && Math.abs(k) * 12 > g.ss * 2.3) continue;
        var up = clamp((mt - (k + 9) / 19) / .12, 0, 1); if (up <= 0) continue;
        var mu = Math.round(g.sc + k * (v ? 12 : stepM)) + .5, len = (k % 5 === 0 ? 9 : 5) * up;
        x.moveTo(X(mu, -5), Y(mu, -5)); x.lineTo(X(mu, -5 - len), Y(mu, -5 - len));
      }
      var cg = sm(1.3, 1.55, t);
      if (cg > 0) { x.moveTo(X(mc - 6, 4.5), Y(mc - 6, 4.5)); x.lineTo(X(mc + 6, 4.5), Y(mc + 6, 4.5)); x.moveTo(X(mc, 4.5), Y(mc, 4.5)); var ct = lerp(4.5, g.hW - 8, cg); x.lineTo(X(mc, ct), Y(mc, ct)); }
      x.stroke(); x.globalAlpha = 1;
    }

    var open = sm(2, 2.2, t), front = lerp(g.rs - 70, g.re + 80, ease(clamp((t - 2.2) / .42, 0, 1))), slack = 1 - sm(.1, .6, r);
    if (ra > 0) {
      var m = Math.floor((g.re - g.rs) / 2) + 1, P = [], F = [], s, j, u;
      for (s = 0; s < 3; s++) {
        var po = new Float32Array(m), pf = new Uint8Array(m), ph = s * 2.0944;
        for (j = 0; j < m; j++) {
          u = g.rs + j * 2;
          var kk = sm(0, g.taper, u - g.rs) * sm(0, g.taper, g.re - u), w = sm(0, 1, (front - u) / 70), th = 6.2832 * (u - g.rs) / g.wave + ph;
          po[j] = -kk * slack * ((1 - w) * (s - 1) * g.lane * open + w * g.A * Math.sin(th));
          pf[j] = Math.cos(th) > 0 && w > .4 && kk > .3 && slack > .5 ? 1 : 0;
        }
        P.push(po); F.push(pf);
      }
      var whole = function (s) { x.beginPath(); for (j = 0; j < m; j++) x[j ? 'lineTo' : 'moveTo'](X(g.rs + j * 2, P[s][j]), Y(g.rs + j * 2, P[s][j])); };
      var fronts = function (s) { x.beginPath(); var pen = false; for (j = 0; j < m; j++) { if (F[s][j]) { x[pen ? 'lineTo' : 'moveTo'](X(g.rs + j * 2, P[s][j]), Y(g.rs + j * 2, P[s][j])); pen = true; } else pen = false; } };
      x.globalAlpha = ra; x.lineWidth = 1.9; x.lineCap = 'round';
      for (s = 2; s >= 0; s--) { whole(s); x.strokeStyle = col.strand[s]; x.stroke(); }
      x.lineCap = 'butt'; x.lineWidth = 5.3; x.strokeStyle = col.bg;
      for (s = 0; s < 3; s++) { fronts(s); x.stroke(); }
      x.lineCap = 'round'; x.lineWidth = 1.9;
      for (s = 0; s < 3; s++) { fronts(s); x.strokeStyle = col.strand[s]; x.stroke(); }
      x.globalAlpha = 1;
    }

    var ru, ro, gone = 1 - sm(.05, .35, r);
    if (t > -.8 && gone > 0) {
      x.beginPath();
      if (t < -.06 && !v) { var hp = arcAt(head); x.arc(hp[0], hp[1], 4.6, 0, 6.2832); }
      else {
        if (t < -.06) { ru = g.sp * head; ro = 0; } else if (t < .14) { ru = g.sp; ro = f(g.sp); } else { ru = bc; ro = f(bc); }
        x.arc(X(ru, ro), Y(ru, ro), 4.6 * gone, 0, 6.2832);
      }
      x.fillStyle = col.red; x.fill();
    }
    if (bx >= 0 && away > 0) { x.beginPath(); x.arc(X(bx, f(bx)), Y(bx, f(bx)), 6.2 * sm(3, 3.06, t) * away, 0, 6.2832); x.fillStyle = col.ink; x.fill(); }
    x.restore();

    function word(el, a, px, py) {
      el.style.opacity = a.toFixed(3);
      el.style.transform = v ? 'translateY(' + ((1 - a) * 8).toFixed(1) + 'px)' : 'translate(' + Math.round(px) + 'px,' + (Math.round(py) + (1 - a) * 8).toFixed(1) + 'px)';
    }
    word(tEv, sm(.1, .26, t) * away, 0, g.yl);
    word(capFr, sm(2.55, 2.72, t) * away, g.xFr, g.yFr);
    word(tDm, sm(3.5, 3.7, t) * away, g.xDm, g.yl);
    if (!v) tMk.style.transform = 'translate(' + Math.round(g.xMk) + 'px,' + Math.round(g.yl) + 'px)';
    mkH.style.opacity = (sm(.5, .66, t) * away).toFixed(3); mkP.style.opacity = (sm(1.4, 1.6, t) * away).toFixed(3);
    if (!v) disc.style.transform = 'translate(' + Math.round(g.xN) + 'px,' + Math.round(g.yN) + 'px)';
    disc.style.setProperty('--hat-bar', (sm(2.56, 2.72, t) * away).toFixed(3));
    names.forEach(function (li, s) {
      var a = sm(2.04 + s * .07, 2.2 + s * .07, t) * away;
      li.style.opacity = a.toFixed(3);
      li.style.transform = v ? 'translateY(' + ((1 - a) * 6).toFixed(1) + 'px)' : 'translateY(' + (8 * (1 - sm(g.nc[s] - 40, g.nc[s] + 50, front))).toFixed(1) + 'px)';
    });
    qEl.style.opacity = (sm(.05, .3, t) * (1 - sm(3.42, 3.58, t))).toFixed(3);
    endEl.style.opacity = (sm(3.56, 3.76, t) * away).toFixed(3);
  }
  function frame() {
    var s = plays() ? at(clock) : [4, 0], key = s[0].toFixed(4) + '/' + s[1].toFixed(4);
    if (key !== drawn) { drawn = key; draw(s[0], s[1]); }
  }

  function tick(now) {
    raf = 0;
    if (last) clock = (clock + Math.min(100, now - last)) % TOTAL;
    last = now; frame();
    raf = requestAnimationFrame(tick);
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; }
  function run() {
    var on = plays() && G && armed && seen && !paused && !document.hidden;
    if (on && !raf) raf = requestAnimationFrame(tick); else if (!on) stop();
  }
  function arm() {
    if (armed || !plays() || !G) return;
    var r = stick.getBoundingClientRect(), hh = header ? header.getBoundingClientRect().bottom : 0;
    var foot = innerHeight - (consent && consent.classList.contains('show') ? consent.getBoundingClientRect().height : 0);
    var hr = hero ? hero.getBoundingClientRect() : null, half = !hr || hr.top + hr.height / 2 <= hh + 1;
    var low = mode === 'wide' ? r.top + G.foot : fig.getBoundingClientRect().bottom;
    var whole = low + 12 <= foot, atEnd = scrollY + innerHeight >= de.scrollHeight - 2;
    if ((half && (whole || r.top <= hh + 4)) || (atEnd && r.top < foot)) armed = true;
  }

  addEventListener('scroll', function () { if (!armed && plays()) { arm(); run(); } }, { passive: true });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
    var en = es[es.length - 1]; seen = en.isIntersecting && (en.intersectionRatio >= .2 || en.intersectionRect.height >= innerHeight * .3); run();
  }, { threshold: [0, .1, .2, .3, .5] }).observe(stick);
  document.addEventListener('visibilitychange', run);
  function bindPause(b) {
    if (b.hasAttribute('data-bound')) return;
    b.setAttribute('data-bound', '');
    b.addEventListener('click', function () {
      var p = !b.classList.contains('is-paused');
      b.classList.toggle('is-paused', p);
      b.querySelector('span').textContent = b.getAttribute(p ? 'data-play' : 'data-pause');
      document.dispatchEvent(new CustomEvent('mra:pause', { detail: p }));
    });
  }
  if (btn) { bindPause(btn); paused = btn.classList.contains('is-paused'); }
  document.addEventListener('mra:pause', function (e) { paused = e.detail; run(); });
  function refit() { var m = pick(); if (m !== mode) setMode(m); else { layout(); arm(); run(); } }
  var rt = 0;
  addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(refit, 120); });
  [reduce, wide, heroWide].forEach(function (q) { if (q.addEventListener) q.addEventListener('change', refit); });
  function recolour() { if (x) { tokens(); drawn = ''; frame(); } }
  new MutationObserver(recolour).observe(de, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recolour);
  if (consent) new MutationObserver(function () { arm(); run(); }).observe(consent, { attributes: true, attributeFilter: ['class'] });

  setMode(pick());
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refit);
  addEventListener('load', refit);
})();
