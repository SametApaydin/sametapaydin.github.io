(function () {
  'use strict';
  var de = document.documentElement;
  var brand = document.querySelector('.hd.slim .slim-brand'), lock = document.querySelector('[data-hat] .hat-lock');
  if (!brand || !lock || !window.requestAnimationFrame || !window.matchMedia) return;
  var bm = brand.querySelector('.mark'), bn = brand.querySelector('.slim-name'), sm = lock.querySelector('.mark'), su = lock.querySelector('.hat-unit');
  var header = document.querySelector('.hd'), nav = header && header.querySelector('.nav'), hero = document.querySelector('[data-s4]'), stick = document.querySelector('.hat-stick');
  if (!bm || !bn || !sm || !su || !header) return;
  var wide = matchMedia('(min-width: 1100px)'), reduce = matchMedia('(prefers-reduced-motion: reduce)');

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function sstep(a, b, v) { var k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }
  function ease(k) { return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }
  function lerp(a, b, k) { return a + (b - a) * k; }

  var TOP = 1.2;
  var HOP = 280;
  var B = null, gap = 0, k0 = 1, hh = 60, sA = 0, sB = 1, slot = 0, travels = false;
  var hop = 0, hopTo = 0, last = 0, raf = 0;

  function clear() { [bm, bn, sm, su].forEach(function (el) { el.style.transform = ''; el.style.opacity = ''; }); }
  function measure() {
    travels = wide.matches && !reduce.matches;
    de.classList.toggle('lk-fade', !travels);
    clear();
    var b = bm.getBoundingClientRect(), n = bn.getBoundingClientRect(), t = sm.getBoundingClientRect();
    B = { x: b.left, y: b.top, w: b.width, h: b.height, name: n.width > 0 };
    gap = n.left - b.right; slot = su.getBoundingClientRect().left - t.left;
    hh = header.getBoundingClientRect().bottom;
    var free = nav ? nav.getBoundingClientRect().left - n.right : 0;
    k0 = travels && free > (TOP - 1) * (b.width + gap + n.width) + 28 ? TOP : 1;
    var y = scrollY, hr = hero ? hero.getBoundingClientRect() : null, half = hr ? hr.top + y + hr.height / 2 - hh : 0;
    var sr = stick ? stick.getBoundingClientRect() : null, whole = sr ? sr.bottom + y - 24 - innerHeight : 0;
    var max = de.scrollHeight - innerHeight;
    sB = clamp(Math.max(half, whole, t.top + y - innerHeight + 140), 60, Math.max(60, max - 2));
    sA = Math.min(24, sB * .1);
  }

  function place() {
    var T = sm.getBoundingClientRect();
    if (!travels) {
      var there = B.name && T.top + .6 * T.height > hh && T.top < innerHeight * .88;
      bm.style.opacity = there ? 0 : 1; sm.style.opacity = there ? 1 : 0;
      bn.style.transform = there ? 'translateX(' + (-(B.w + gap)).toFixed(1) + 'px)' : '';
      return;
    }
    var k1 = T.height / B.h, u = clamp((scrollY - sA) / (sB - sA), 0, 1), p = lerp(u, sstep(0, 1, u), .6);
    hopTo = T.top + .6 * T.height < hh ? 1 : 0;
    var X, Y, K, nx, nk = 1, away = false, c = ease(hop);
    if (hop > 0) {
      X = lerp(T.left, B.x, c); Y = lerp(T.top, B.y, c); K = lerp(k1, 1, c); nx = lerp(-(B.w + gap), 0, c);
    } else if (p < 1) {
      var out = sstep(0, .14, p) * (1 - sstep(.86, 1, p)), n = sstep(0, .14, p);
      K = lerp(k0, k1, p);
      var lane = Math.min(B.w * (k0 + k1) / 2 + 18, B.x - 10);
      X = lerp(B.x, T.left, p) - out * lane;
      Y = lerp(B.y - (k0 - 1) * B.h / 2, T.top, sstep(.05, 1, p));
      nk = lerp(k0, 1, n); nx = lerp((k0 - 1) * B.w, -(B.w + gap), n);
    } else { away = true; nx = -(B.w + gap); }
    bm.style.opacity = away ? 0 : 1; sm.style.opacity = away ? 1 : 0;
    bm.style.transform = away ? '' : 'translate(' + (X - B.x).toFixed(2) + 'px,' + (Y - B.y).toFixed(2) + 'px) scale(' + K.toFixed(4) + ')';
    bn.style.transform = 'translateX(' + nx.toFixed(2) + 'px) scale(' + nk.toFixed(4) + ')';
    su.style.transform = hop > 0 || p >= 1 ? '' : 'translateX(' + (-slot * (1 - sstep(.72, 1, p))).toFixed(2) + 'px)';
  }

  function tick(now) {
    raf = 0;
    if (travels && hop !== hopTo) {
      var dt = last ? Math.min(64, now - last) : 16;
      hop = hopTo > hop ? Math.min(hopTo, hop + dt / HOP) : Math.max(hopTo, hop - dt / HOP);
    }
    last = now;
    place();
    if (travels && hop !== hopTo) raf = requestAnimationFrame(tick); else last = 0;
  }
  function kick() { if (!raf) raf = requestAnimationFrame(tick); }
  function refit() { measure(); hop = 0; last = 0; place(); kick(); }

  de.classList.add('lk-js');
  addEventListener('scroll', kick, { passive: true });
  var rt = 0;
  addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(refit, 140); });
  [wide, reduce].forEach(function (q) { if (q.addEventListener) q.addEventListener('change', refit); });
  addEventListener('load', refit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refit);
  if (stick && 'ResizeObserver' in window) new ResizeObserver(function () { clearTimeout(rt); rt = setTimeout(refit, 140); }).observe(stick);
  refit();
})();
