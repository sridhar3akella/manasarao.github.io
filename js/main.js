(function () {
  'use strict';

  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- smooth, weighted scrolling ---------- */
  var lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new window.Lenis({
      lerp: 0.1,
      wheelMultiplier: 0.95,
      smoothWheel: true,
      anchors: { offset: -72 },
      autoRaf: true
    });
  }

  /* ---------- split headings into characters ---------- */
  function splitText(el, text) {
    el.textContent = '';
    Array.prototype.forEach.call(text, function (c, i) {
      var s = document.createElement('span');
      s.className = 'ch';
      s.setAttribute('aria-hidden', 'true');
      s.style.setProperty('--i', i);
      s.textContent = c === ' ' ? ' ' : c;
      el.appendChild(s);
    });
  }
  document.querySelectorAll('.split').forEach(function (el) { splitText(el, el.textContent); });
  // stagger lines within a heading; give screen readers the plain text
  document.querySelectorAll('.hero__title, .h2, .contact__title').forEach(function (h) {
    h.setAttribute('aria-label', h.textContent.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim());
    h.querySelectorAll('.split').forEach(function (s, i) { s.style.setProperty('--d', (i * 140) + 'ms'); });
  });

  /* ---------- scroll-scrub statement into words ---------- */
  var scrub = document.querySelector('.scrub');
  if (scrub) {
    var walk = function (node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            var w = document.createElement('span'); w.className = 'w'; w.textContent = part; frag.appendChild(w);
          });
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1) { walk(n); }
      });
    };
    walk(scrub);
  }
  var words = scrub ? scrub.querySelectorAll('.w') : [];

  /* ---------- intro + hero ---------- */
  var heroTitle = document.querySelector('.hero__title');
  var hero = document.querySelector('.hero');
  var arch = document.querySelector('.illo');

  function start() {
    root.classList.add('is-loaded');
    document.body.classList.add('is-loaded');
    // the hero starts while the curtain is still lifting, so it feels like one motion
    setTimeout(function () {
      if (heroTitle) heroTitle.classList.add('is-in');
      if (hero) hero.classList.add('is-in');
      document.querySelectorAll('.hero .reveal-up').forEach(function (el, i) {
        el.style.setProperty('--d', (380 + i * 110) + 'ms');
        el.classList.add('is-in');
      });
    }, reduce ? 0 : 200);
  }
  // The curtain holds just long enough to read the name: 0.3s from when it was first painted.
  // It never waits for the illustration, which fades in by itself when it arrives.
  var started = false;
  function go() {
    if (started) return;
    started = true;
    var paint = window.performance.getEntriesByName('first-contentful-paint')[0];
    var shown = paint ? paint.startTime : performance.now();
    setTimeout(start, reduce ? 0 : Math.max(0, shown + 300 - performance.now()));
  }
  if (document.fonts) document.fonts.ready.then(go);
  else go();
  setTimeout(go, Math.max(0, 500 - performance.now())); // slow fonts: don't wait for them

  if (arch && arch.decode && !arch.complete) {
    arch.classList.add('is-waiting');
    var show = function () { arch.classList.remove('is-waiting'); };
    arch.decode().then(show, show);
  }

  /* ---------- reveal on scroll ---------- */
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      io.unobserve(e.target);
    });
  }, { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });

  document.querySelectorAll('.reveal-up, .reveal-clip, .h2, .contact__title').forEach(function (el) {
    if (el.closest('.hero')) return;
    io.observe(el);
  });
  // stagger siblings in grids
  ['.cards', '.edu', '.extras', '.contact__actions'].forEach(function (sel) {
    document.querySelectorAll(sel).forEach(function (wrap) {
      Array.prototype.forEach.call(wrap.children, function (c, i) { c.style.setProperty('--d', (i * 90) + 'ms'); });
    });
  });

  /* ---------- rotating word ---------- */
  var rot = document.querySelectorAll('.rotator__word');
  // the words are stacked: a screen reader should hear only the one on show
  rot.forEach(function (w, i) { w.setAttribute('aria-hidden', i ? 'true' : 'false'); });
  if (rot.length && !reduce) {
    var ri = 0;
    setInterval(function () {
      var cur = rot[ri];
      cur.classList.remove('is-on'); cur.classList.add('is-out');
      setTimeout(function () { cur.classList.remove('is-out'); }, 700);
      ri = (ri + 1) % rot.length;
      rot[ri].classList.add('is-on');
      cur.setAttribute('aria-hidden', 'true'); rot[ri].setAttribute('aria-hidden', 'false');
    }, 2400);
  }

  /* ---------- scroll-driven bits ---------- */
  var nav = document.querySelector('.nav');
  var rail = document.querySelector('.timeline__rail');
  var timeline = document.querySelector('.timeline');
  var lastY = window.scrollY, ticking = false, lastN = 0, navScrolled = null, navHidden = null;

  function onScroll() {
    var y = window.scrollY, vh = window.innerHeight;

    var sc = y > 40, hid = y > lastY + 2 && y > 500 ? true : (y < lastY - 2 ? false : navHidden);
    var r = words.length ? scrub.getBoundingClientRect() : null;           /* read layout first… */
    var tr = (timeline && rail) ? timeline.getBoundingClientRect() : null;
    if (sc !== navScrolled) { nav.classList.toggle('is-scrolled', sc); navScrolled = sc; }  /* …then write */
    if (hid !== navHidden) { nav.classList.toggle('is-hidden', !!hid); navHidden = hid; }
    lastY = y;

    if (words.length) {
      var p = (vh * 0.9 - r.top) / (vh * 0.45);   /* all lit by mid-screen, not at the top edge */
      p = Math.max(0, Math.min(1, p));
      var n = Math.round(p * words.length);
      if (n !== lastN) {
        for (var i = Math.min(n, lastN); i < Math.max(n, lastN); i++) words[i].classList.toggle('on', i < n);
        lastN = n;
      }
    }

    if (timeline && rail) {
      var tp = (vh * 0.6 - tr.top) / tr.height;
      if (tr.top < vh && tr.bottom > 0) rail.style.setProperty('--p', Math.max(0, Math.min(1, tp)).toFixed(3));
    }
    ticking = false;
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { requestAnimationFrame(onScroll); ticking = true; }
  }, { passive: true });
  onScroll();

  /* pause looping animations while they are off-screen */
  if ('IntersectionObserver' in window) {
    var offIO = new IntersectionObserver(function (es) {
      es.forEach(function (e) { e.target.classList.toggle('is-off', !e.isIntersecting); });
    });
    document.querySelectorAll('.hero, .marquee').forEach(function (el) { offIO.observe(el); });
  }

  /* active nav link */
  var links = document.querySelectorAll('.nav__links a');
  var secIO = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      links.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('href') === '#' + e.target.id); });
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  document.querySelectorAll('section[id]').forEach(function (s) { secIO.observe(s); });

  /* ---------- pointer effects (desktop only) ---------- */
  if (fine && !reduce) {
    var cursor = document.querySelector('.cursor');
    var glow = document.querySelector('.glow');
    var cx = -100, cy = -100, tx = -100, ty = -100, pcx = 0, pcy = 0, ptx = 0, pty = 0;

    var glowX = -1, glowY = -1, running = false;
    function loop() {
      cx += (tx - cx) * 0.22; cy += (ty - cy) * 0.22;
      cursor.style.transform = 'translate(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px)';
      var moving = Math.abs(tx - cx) > 0.3 || Math.abs(ty - cy) > 0.3;
      if (arch) {
        pcx += (ptx - pcx) * 0.05; pcy += (pty - pcy) * 0.05;
        arch.style.setProperty('--px', pcx.toFixed(2) + 'px');
        arch.style.setProperty('--py', pcy.toFixed(2) + 'px');
        if (Math.abs(ptx - pcx) > 0.02 || Math.abs(pty - pcy) > 0.02) moving = true;
      }
      if (moving) requestAnimationFrame(loop); else running = false; /* idle when the mouse rests */
    }
    function wake() { if (!running) { running = true; requestAnimationFrame(loop); } }
    window.addEventListener('mousemove', function (e) {
      tx = e.clientX; ty = e.clientY;
      if (Math.abs(tx - glowX) + Math.abs(ty - glowY) > 6) { /* glow eases via CSS; no need to update every pixel */
        glowX = tx; glowY = ty;
        glow.style.transform = 'translate(-50%, -50%) translate(' + tx + 'px,' + ty + 'px)';
      }
      ptx = (e.clientX / window.innerWidth - 0.5) * -16;
      pty = (e.clientY / window.innerHeight - 0.5) * -10;
      wake();
    }, { passive: true });
    document.addEventListener('mouseleave', function () { cursor.classList.add('is-hidden'); });
    document.addEventListener('mouseenter', function () { cursor.classList.remove('is-hidden'); });

    document.querySelectorAll('a, button:not(.nose)').forEach(function (el) {
      el.addEventListener('mouseenter', function () { cursor.classList.add('is-hover'); });
      el.addEventListener('mouseleave', function () { cursor.classList.remove('is-hover'); });
    });

    // magnetic buttons
    document.querySelectorAll('.magnetic').forEach(function (el) {
      el.addEventListener('mousemove', function (e) {
        var r = el.getBoundingClientRect();
        var x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
        el.style.transform = 'translate(' + x * 0.25 + 'px,' + y * 0.35 + 'px)';
        Array.prototype.forEach.call(el.children, function (c) {
          c.style.transform = 'translate(' + x * 0.12 + 'px,' + y * 0.12 + 'px)';
        });
      });
      el.addEventListener('mouseleave', function () {
        el.style.transform = '';
        Array.prototype.forEach.call(el.children, function (c) { c.style.transform = ''; });
      });
    });

    // card spotlight + tilt
    document.querySelectorAll('.card').forEach(function (card) {
      var r = null;
      card.addEventListener('mouseenter', function () { r = card.getBoundingClientRect(); });
      window.addEventListener('scroll', function () { r = null; }, { passive: true });
      card.addEventListener('mousemove', function (e) {
        if (!r) r = card.getBoundingClientRect();
        var x = e.clientX - r.left, y = e.clientY - r.top;
        card.style.setProperty('--mx', x + 'px');
        card.style.setProperty('--my', y + 'px');
        var rx = ((y / r.height) - 0.5) * -6, ry = ((x / r.width) - 0.5) * 8;
        card.style.transform = 'perspective(900px) rotateX(' + rx + 'deg) rotateY(' + ry + 'deg) translateY(-4px)';
      });
      card.addEventListener('mouseleave', function () { card.style.transform = ''; });
    });
  }

  /* ---------- theme toggle ---------- */
  var themeBtn = document.querySelector('.theme');
  var meta = document.querySelector('meta[name="theme-color"]');
  function label(t) { themeBtn.setAttribute('aria-label', 'Switch to ' + (t === 'light' ? 'dark' : 'light') + ' theme'); themeBtn.title = themeBtn.getAttribute('aria-label'); }
  label(root.getAttribute('data-theme'));
  function applyTheme(t) {
    label(t);
    root.setAttribute('data-theme', t);
    if (meta) meta.setAttribute('content', t === 'light' ? '#f7f2ea' : '#0e0d0c');
    try { localStorage.setItem('mr-theme', t); } catch (e) {}
  }
  themeBtn.addEventListener('click', function (e) {
    var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    if (document.startViewTransition && !reduce) {
      var x = e.clientX || window.innerWidth - 60, y = e.clientY || 40;
      var r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      var vt = document.startViewTransition(function () { applyTheme(next); });
      vt.ready.then(function () {
        root.animate(
          { clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + r + 'px at ' + x + 'px ' + y + 'px)'] },
          { duration: 750, easing: 'cubic-bezier(.76,0,.24,1)', pseudoElement: '::view-transition-new(root)' }
        );
      }).catch(function () {});
    } else {
      applyTheme(next);
    }
  });

  /* ---------- a gold leaf settles on the full stop of "memorable." ---------- */
  var perch = document.querySelector('.perch');
  if (perch) {
    var place = function () {
      var title = perch.parentElement, chars = title.querySelectorAll('.ch');
      var dot = chars[chars.length - 1];
      if (!dot) return;
      var t = title.getBoundingClientRect();
      // measure without the reveal transform
      var line = dot.closest('.line').getBoundingClientRect();
      var r = dot.getBoundingClientRect();
      var cx = r.left + r.width / 2 - t.left;
      var top = line.bottom - t.top - line.height * 0.3;
      perch.style.setProperty('--perch-x', cx + 'px');
      perch.style.setProperty('--perch-y', top + 'px');
    };
    place();
    window.addEventListener('resize', place);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
  }

  /* ---------- sparkle burst ---------- */
  // pale colours vanish on the cream page, so the light theme has deeper ones
  var CANDY = {
    dark:  ['#ff6fae', '#ffb347', '#ffe066', '#6ee7b7', '#7cc4ff', '#c49bff', '#ff8a80'],
    light: ['#e0458a', '#e88a1a', '#d1a400', '#1fae7a', '#2f8fe0', '#8a5ae0', '#e5574b']
  };
  var GOLD = {
    dark:  ['#e3b766', '#f3e2c2', '#fff4d6'],
    light: ['#9c6a1f', '#c08a2e', '#d9a441']
  };
  function theme() { return root.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; }
  function sparkle(rect, count, colors) {
    if (reduce) return;
    var layer = document.createElement('div');
    layer.className = 'sparkles';
    document.body.appendChild(layer);
    for (var i = 0; i < count; i++) {
      var s = document.createElement('span');
      s.className = 'spark';
      s.textContent = Math.random() > 0.35 ? '✦' : '•';
      var x = rect.left + Math.random() * rect.width, y = rect.top + Math.random() * rect.height;
      var ang = Math.random() * Math.PI * 2, dist = 30 + Math.random() * 70;
      s.style.left = x + 'px'; s.style.top = y + 'px';
      s.style.setProperty('--dx', (Math.cos(ang) * dist).toFixed(0) + 'px');
      s.style.setProperty('--dy', (Math.sin(ang) * dist).toFixed(0) + 'px');
      s.style.setProperty('--rot', (Math.random() * 240 - 120).toFixed(0) + 'deg');
      s.style.setProperty('--sz', (10 + Math.random() * 16).toFixed(0) + 'px');
      s.style.setProperty('--dl', (Math.random() * 220).toFixed(0) + 'ms');
      s.style.color = colors[(Math.random() * colors.length) | 0];
      layer.appendChild(s);
    }
    setTimeout(function () { layer.remove(); }, 1500);
  }

  /* ---------- boop the dog's nose: Manasa Rao <-> Natasha ---------- */
  var nose = document.querySelector('.nose');
  if (nose && heroTitle) {
    var lines = heroTitle.querySelectorAll('.line');
    var NAMES = {
      real: { first: 'Manasa', last: 'Rao.', full: 'Manasa Rao' },
      alt:  { first: 'Natasha', last: '', full: 'Natasha' }
    };
    var current = 'real';
    var busy = false;
    var alts = [].slice.call(document.querySelectorAll('img[alt*="Manasa"]'));
    alts.forEach(function (im) { im.dataset.alt = im.alt; });

    nose.addEventListener('click', function () {
      // a double click or double tap is one boop: a second one mid-swap would undo the first unseen
      if (busy) return;
      busy = true;
      setTimeout(function () { busy = false; }, 1500);
      current = current === 'real' ? 'alt' : 'real';
      var n = NAMES[current], natasha = current === 'alt';
      var burst = natasha ? CANDY : GOLD;

      // a little "boop!" where the nose is
      var b = document.createElement('span');
      b.className = 'boop'; b.textContent = 'boop!';
      b.style.left = nose.offsetLeft + 'px'; b.style.top = nose.offsetTop + 'px';
      nose.parentNode.appendChild(b);
      sparkle(nose.getBoundingClientRect(), 12, burst[theme()]);
      setTimeout(function () { b.remove(); }, 950);

      // letters drop out, the new name rises in
      heroTitle.classList.add('swapping');
      heroTitle.classList.remove('is-in');
      setTimeout(function () {
        splitText(lines[0].querySelector('.split'), n.first);
        // blend each letter along pink -> coral -> gold (light theme gets deeper tones)
        if (natasha) {
          var chs = lines[0].querySelectorAll('.ch');
          var blend = function (stops, t) {
            var h = t < .5 ? 0 : 1, u = t * 2 - h;
            return 'rgb(' + stops[h].map(function (v, q) { return Math.round(v + (stops[h + 1][q] - v) * u); }).join(',') + ')';
          };
          chs.forEach(function (ch, k) {
            var t = chs.length > 1 ? k / (chs.length - 1) : 0;
            ch.style.setProperty('--nc-dark', blend([[255, 92, 138], [255, 138, 91], [242, 193, 78]], t));
            ch.style.setProperty('--nc-light', blend([[214, 51, 108], [226, 98, 52], [196, 140, 20]], t));
          });
        }
        if (n.last) { lines[1].classList.remove('gone'); splitText(lines[1].querySelector('.split'), n.last); }
        else { lines[1].classList.add('gone'); }
        heroTitle.setAttribute('aria-label', n.full + '.');
        root.classList.toggle('natasha', natasha);
        requestAnimationFrame(function () { requestAnimationFrame(function () {
          heroTitle.classList.add('is-in');
          setTimeout(function () {
            sparkle(heroTitle.getBoundingClientRect(), natasha ? 34 : 18, burst[theme()]);
            var lg = document.querySelector('.nav__logo');
            if (lg) sparkle(lg.getBoundingClientRect(), 10, burst[theme()]);
          }, 250);
        }); });
        setTimeout(function () { heroTitle.classList.remove('swapping'); }, 900);
      }, reduce ? 0 : 420);

      document.querySelectorAll('[data-n="first"]').forEach(function (el) { el.textContent = n.first; });
      document.querySelectorAll('[data-n="last"]').forEach(function (el) { el.textContent = n.last || '.'; el.classList.toggle('tight', !n.last); });
      document.querySelectorAll('[data-n="full"]').forEach(function (el) { el.textContent = n.full; });
      document.querySelectorAll('.intro__word span').forEach(function (el) { el.textContent = n.first; });
      document.querySelector('.nav__logo').setAttribute('aria-label', n.full + ', home');
      alts.forEach(function (im) { im.alt = im.dataset.alt.replace(/Manasa Rao|Manasa/g, n.full); });
      document.title = n.full + ' — Marketing & Brand';
      if (perch) setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 500);
    });
  }

  /* ---------- footer bits ---------- */
  var yr = document.getElementById('yr');
  if (yr) yr.textContent = new Date().getFullYear();
  var clock = document.getElementById('clock');
  function tick() {
    try {
      clock.textContent = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' });
    } catch (e) { clock.textContent = ''; }
  }
  if (clock) { tick(); setInterval(tick, 30000); }
})();
