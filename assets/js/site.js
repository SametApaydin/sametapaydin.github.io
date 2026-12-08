(function () {
  'use strict';
  var d = document, root = d.documentElement;
  function ls(k, v) { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch (e) { return null; } }

  function applyTheme(t) { root.setAttribute('data-theme', t === 'dark' ? 'dark' : 'light'); }
  applyTheme(ls('trr-theme'));
  d.addEventListener('click', function (e) {
    var b = e.target.closest('[data-theme-toggle]'); if (!b) return;
    var own = d.getElementById('themeToggle') || d.getElementById('theme');
    var cur = root.getAttribute('data-theme') || 'light';
    if (own) { own.click(); if (root.getAttribute('data-theme') !== cur) return; }
    var next = cur === 'dark' ? 'light' : 'dark';
    applyTheme(next); ls('trr-theme', next);
    d.querySelectorAll('[data-theme-toggle]').forEach(function (x) { x.setAttribute('aria-label', x.getAttribute(next === 'dark' ? 'data-l-light' : 'data-l-dark')); });
  });

  var tc = d.querySelector('meta[name="theme-color"]');
  function ground() {
    if (!tc || !d.body) return;
    var c = getComputedStyle(d.body).backgroundColor;
    var none = /^rgba\(.*,\s*0\)$|^transparent$/;
    if (none.test(c)) c = getComputedStyle(root).backgroundColor;
    if (none.test(c)) c = getComputedStyle(root).getPropertyValue('--bg').trim();
    if (c && !none.test(c)) tc.setAttribute('content', c);
  }
  ground();
  if (tc && window.MutationObserver) new MutationObserver(ground).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  d.addEventListener('click', function (e) {
    var a = e.target.closest('[data-lang]'); if (a) ls('trr-lang', a.getAttribute('data-lang'));
  });
  function carry(e) {
    var a = e.target.closest && e.target.closest('.sb [data-lang]'); if (!a) return;
    var s = +root.getAttribute('data-scene');
    a.setAttribute('href', a.getAttribute('href').split(/[?#]/)[0] + location.search + (s >= 2 ? '#s=' + s : location.hash));
  }
  ['pointerdown', 'focusin', 'click'].forEach(function (t) { d.addEventListener(t, carry, true); });

  d.addEventListener('click', function (e) {
    var b = e.target.closest('[data-menu]'); if (!b) return;
    var id = b.getAttribute('aria-controls'), box = id && d.getElementById(id), hd = b.closest('.hd');
    var open = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (hd) hd.classList.toggle('open', open);
    if (box) box.classList.toggle('open', open);
  });
  d.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var more = d.getElementById('sb-more'), hd = d.querySelector('.hd.slim.open'), b;
    if (more && more.classList.contains('open')) { more.classList.remove('open'); b = d.querySelector('.sb [data-menu]'); }
    else if (hd) { hd.classList.remove('open'); b = hd.querySelector('[data-menu]'); }
    if (b) { b.setAttribute('aria-expanded', 'false'); b.focus(); }
  });
  d.addEventListener('click', function (e) {
    var hd = d.querySelector('.hd.slim.open');
    if (!hd || hd.contains(e.target)) return;
    hd.classList.remove('open'); hd.querySelector('[data-menu]').setAttribute('aria-expanded', 'false');
  }, true);
  var note = d.querySelector('[data-note]');
  if (note) {
    note.querySelector('[data-note-close]').addEventListener('click', function () { note.hidden = true; });
    if (!note.closest('.sb-row')) addEventListener('scroll', function () { if (scrollY > 200) note.hidden = true; }, { passive: true });
  }
  d.addEventListener('click', function (e) {
    var more = d.getElementById('sb-more');
    if (!more || !more.classList.contains('open') || e.target.closest('.sb-more,[data-menu]')) return;
    more.classList.remove('open');
    d.querySelector('.sb [data-menu]').setAttribute('aria-expanded', 'false');
  }, true);

  var hd = d.querySelector('[data-hd]');
  if (hd) {
    var seen = function () { hd.classList.toggle('scrolled', scrollY > 4); };
    addEventListener('scroll', seen, { passive: true }); seen();
  }

  var bar = d.querySelector('[data-hide]'), last = 0;
  if (bar) addEventListener('scroll', function () {
    var y = scrollY; bar.classList.toggle('hide', y > last && y > 80); last = y;
  }, { passive: true });

  var panel = d.getElementById('consent');
  if (panel) {
    var KEY = 'mra-consent';
    function stored() { try { var v = JSON.parse(ls(KEY)); return v && v.exp > Date.now() ? v : null; } catch (e) { return null; } }
    function save(analytics) { ls(KEY, JSON.stringify({ necessary: true, analytics: !!analytics, at: new Date().toISOString(), exp: Date.now() + 365 * 864e5 })); }
    function show() { panel.classList.add('show'); panel.querySelector('button').focus(); }
    var opener = null;
    function hide() { panel.classList.remove('show'); panel.classList.remove('prefs-open'); if (opener) { opener.focus(); opener = null; } }
    if (!stored()) show();
    panel.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var act = b.getAttribute('data-act');
      if (act === 'accept') { save(true); hide(); }
      else if (act === 'reject') { save(false); hide(); }
      else if (act === 'prefs') { panel.classList.toggle('prefs-open'); b.setAttribute('aria-expanded', panel.classList.contains('prefs-open')); }
      else if (act === 'save') { save(panel.querySelector('[name=analytics]').checked); hide(); }
    });
    d.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !panel.classList.contains('show') || !stored()) return;
      e.stopImmediatePropagation(); hide();
    }, true);
    d.addEventListener('click', function (e) { if (e.target.closest('[data-consent-open]')) { opener = e.target.closest('[data-consent-open]'); var s = stored(); if (s) panel.querySelector('[name=analytics]').checked = !!s.analytics; show(); panel.classList.add('prefs-open'); } });
  }

  d.querySelectorAll('form[data-proto]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var c = f.querySelector('input[type=checkbox][required]'), err = f.querySelector('.err'), msg = f.querySelector('.msg');
      if (c && !c.checked) { if (err) err.classList.add('show'); c.focus(); return; }
      if (err) err.classList.remove('show');
      if (msg) { msg.classList.add('show'); msg.setAttribute('tabindex', '-1'); msg.focus(); }
      f.reset();
    });
  });
})();
