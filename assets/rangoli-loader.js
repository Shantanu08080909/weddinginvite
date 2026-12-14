/*!
 * Rangoli Loader v1.0
 * A full-screen loading animation: a rangoli made of coloured powder grains
 * fills in as the page loads, slowly turning, then bursts outward like thrown
 * gulal to reveal the page. Plain JavaScript, no dependencies.
 *
 * USAGE - make it the first script inside <head>:
 *
 *   <script src="rangoli-loader.js"
 *           data-names="Raj &amp; Simran"
 *           data-blessing="Shubh Vivah"
 *           data-tagline="Preparing your invitation"></script>
 *
 * OPTIONS (all optional, as data- attributes on the script tag)
 *   data-names      couple names shown under the rangoli. Use | to split
 *                   into lines; with three parts the middle one is shown
 *                   smaller, as the joining word:  "Name One|संग|Name Two"
 *   data-blessing   small line above the names          (default "Shubh Vivah")
 *   data-tagline    small line under the names          (default "Preparing your invitation")
 *   data-fold       8 or 12 - symmetry of the pattern   (default 8)
 *   data-seed       any number - reshuffles the grains  (default 22)
 *   data-bg         CSS background of the overlay
 *   data-base       solid colour shown for the first few ms (match data-bg)
 *   data-text       text colour                         (default #fbf1dc)
 *   data-font       font stack for the text
 *   data-font-css   stylesheet loaded when the text has Hindi (Devanagari);
 *                   defaults to Noto Serif Devanagari from jsDelivr.
 *                   Set to "" if your page already loads a Hindi font.
 *   data-min-time   minimum time on screen, ms          (default 1800)
 *   data-max-time   stop waiting after this long, ms    (default 9000)
 *   data-manual     "true" = you drive progress yourself with the API below
 *   data-autostart  "false" = don't show on page load
 *
 * OR set the same options in JS before the script (use camelCase names) -
 * handy for site builders or frameworks that drop data- attributes:
 *
 *   <script>window.RangoliLoaderConfig = { names: "Raj|&|Simran", maxTime: 7000 };</script>
 *   <script src="rangoli-loader.js"></script>
 *
 * JS API
 *   RangoliLoader.setProgress(0-100)   only needed with data-manual="true"
 *   RangoliLoader.finish()             complete now and play the exit
 *   RangoliLoader.replay(ms)           show it again with simulated progress
 *
 * In auto mode, progress follows the real page load: every non-lazy <img>
 * and <video> (including ones a framework adds later), web fonts, and the
 * window load event.
 */
(function () {
  'use strict';
  if (window.RangoliLoader) return;

  var script = document.currentScript;
  var ds = {}, key;
  var tagData = (script && script.dataset) || {};
  var cfg = window.RangoliLoaderConfig || {};
  for (key in tagData) ds[key] = tagData[key];
  for (key in cfg) ds[key] = cfg[key];
  function num(v, d) { v = parseFloat(v); return isFinite(v) ? v : d; }

  var DEFAULTS = {
    names: ds.names || '',
    blessing: ds.blessing != null ? ds.blessing : 'Shubh Vivah',
    tagline: ds.tagline != null ? ds.tagline : 'Preparing your invitation',
    fold: num(ds.fold, 8) === 12 ? 12 : 8,
    seed: num(ds.seed, 22),
    bg: ds.bg || 'radial-gradient(circle at 50% var(--rl-cy, 41%), #43205c 0%, #28123c 40%, #13081e 100%)',
    base: ds.base || '#1d0d2b',
    text: ds.text || '#fbf1dc',
    font: ds.font || '"Cormorant Garamond","Playfair Display",Georgia,"Noto Serif Devanagari","Tiro Devanagari Hindi","Kohinoor Devanagari","Nirmala UI",Mangal,serif',
    fontCss: ds.fontCss != null ? ds.fontCss : 'https://cdn.jsdelivr.net/npm/@fontsource/noto-serif-devanagari@5/400.css',
    minTime: num(ds.minTime, 1800),
    maxTime: num(ds.maxTime, 9000),
    manual: ds.manual === 'true' || ds.manual === true
  };

  var DEVANAGARI = /[\u0900-\u097F]/;
  var REDUCED = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var TAU = Math.PI * 2;

  /* ---------- colours ---------- */
  var COLORS = [
    '#fbf1dc', // 0 rice white
    '#f6cd3b', // 1 turmeric
    '#f5a11c', // 2 marigold
    '#e0392b', // 3 vermilion
    '#d42a74', // 4 rani pink
    '#3b3a9c', // 5 indigo
    '#127a8a', // 6 peacock
    '#3f9a46'  // 7 leaf green
  ];
  var SHADES = [0.82, 0.94, 1.06]; // uneven powder
  var STYLES = [];
  COLORS.forEach(function (hex) {
    var r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    SHADES.forEach(function (s) {
      STYLES.push('rgb(' + Math.min(255, Math.round(r * s)) + ',' + Math.min(255, Math.round(g * s)) + ',' + Math.min(255, Math.round(b * s)) + ')');
    });
  });

  /* ---------- seeded random (mulberry32) ---------- */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- pattern ----------
   * Every grain is a point in a unit circle (radius 1 = rangoli edge).
   * Layers are sampled ring by ring; each shape test returns
   * [colourIndex, fraction] or null. The fraction sets the drawing order
   * inside a layer: petals grow outward, rings are traced around.        */
  function petalWidth(t) {
    if (t <= 0 || t >= 1) return 0;
    return Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.9);
  }

  function buildPattern(n, density, seed) {
    var rand = rng(seed);
    var half = Math.PI / n;
    var xs = [], ys = [], cs = [], ss = [], keys = [];
    var layer = 0;

    function traced(th) { return ((th + Math.PI / 2) % TAU + TAU) % TAU / TAU; }

    function ring(r0, r1, test) {
      var count = Math.round(Math.PI * (r1 * r1 - r0 * r0) * density);
      for (var i = 0; i < count; i++) {
        var r = Math.sqrt(r0 * r0 + rand() * (r1 * r1 - r0 * r0));
        var th = rand() * TAU;
        var res = test(r, th);
        if (!res) continue;
        var j = (rand() - 0.5) * 0.003; // tiny scatter
        xs.push(r * Math.cos(th) + j);
        ys.push(r * Math.sin(th) - j);
        cs.push(res[0] * 3 + Math.floor(rand() * 3));
        ss.push(0.75 + rand() * 0.6);
        keys.push(layer + 0.86 * res[1] + 0.14 * rand());
      }
      layer++;
    }

    // local coordinates relative to the nearest petal axis
    function axis(r, th, off) {
      var sec = TAU / n, a = th - off * sec, k = Math.round(a / sec), phi = a - k * sec;
      return { u: r * Math.cos(phi), v: Math.abs(r * Math.sin(phi)), k: k };
    }

    function petals(r0, r1, off, widthFrac, paint) {
      var W = (r0 + 0.42 * (r1 - r0)) * Math.tan(widthFrac * half);
      ring(r0, r1 * 1.03, function (r, th) {
        var p = axis(r, th, off), t = (p.u - r0) / (r1 - r0), w = W * petalWidth(t);
        if (p.v > w) return null;
        return [paint(t, p.v, w, p.u, p.k), t];
      });
    }

    function dots(rIn, rOut, centre, count, offset, size, paint) {
      var step = TAU / count;
      ring(rIn, rOut, function (r, th) {
        var m = Math.round(th / step - offset), a = (m + offset) * step;
        var d = Math.hypot(r * Math.cos(th) - centre * Math.cos(a), r * Math.sin(th) - centre * Math.sin(a));
        if (d > size) return null;
        return [paint(d, m), traced(th)];
      });
    }

    // 1. centre bindu
    ring(0, 0.07, function (r) {
      return [r < 0.012 ? 0 : r < 0.032 ? 1 : r < 0.056 ? 3 : 0, r / 0.07];
    });
    // 2. lotus petals
    petals(0.065, 0.27, 0, 0.62, function (t, v, w) {
      return w - v < 0.009 ? 0 : (v < 0.005 && t > 0.1 && t < 0.8 ? 1 : 4);
    });
    // 3. small marigold petals in between
    petals(0.15, 0.28, 0.5, 0.4, function (t, v, w) {
      return w - v < 0.007 ? 0 : 2;
    });
    // 4. dotted ring
    dots(0.285, 0.316, 0.3, n * 4, 0, 0.0105, function () { return 0; });
    // 5. peacock band with a turmeric wave
    ring(0.325, 0.375, function (r, th) {
      var wave = 0.35 + 0.014 * Math.sin(n * 3 * th);
      var c = (r < 0.33 || r > 0.37) ? 0 : Math.abs(r - wave) < 0.0055 ? 1 : 6;
      return [c, traced(th)];
    });
    // 6. big petals
    var eyeAt = 0.385 + 0.415 * 0.3;
    petals(0.385, 0.8, 0, 0.68, function (t, v, w, u) {
      if (w - v < 0.011) return 0;
      var d = Math.hypot(u - eyeAt, v);
      if (d < 0.017) return 5;
      if (d < 0.025) return 0;
      var inner = 0.52 * w;
      if (v < inner && t > 0.08 && t < 0.86) return inner - v < 0.007 ? 1 : 2;
      return 3;
    });
    // 7. leaves between the big petals
    petals(0.43, 0.7, 0.5, 0.22, function (t, v, w) {
      return w - v < 0.007 ? 0 : (v < 0.004 && t < 0.85 ? 1 : 7);
    });
    // 8. a dot past each leaf tip
    dots(0.72, 0.785, 0.752, n, 0.5, 0.026, function (d) { return d < 0.013 ? 4 : 1; });
    // 9. thin border line
    ring(0.815, 0.826, function (r, th) { return [0, traced(th)]; });
    // 10. scallops
    dots(0.826, 0.92, 0.83, n * 3, 0, 0.085, function (d, m) {
      if (0.085 - d < 0.011) return 1;
      if (d < 0.022) return 0;
      return ((m % 2) + 2) % 2 === 0 ? 6 : 4;
    });
    // 11. dots between scallops
    dots(0.88, 0.91, 0.895, n * 3, 0.5, 0.012, function () { return 2; });
    // 12. outer rim of dots
    dots(0.95, 0.982, 0.966, n * 8, 0, 0.0085, function () { return 0; });

    // sort into drawing order
    var count = xs.length, idx = new Array(count);
    for (var i = 0; i < count; i++) idx[i] = i;
    idx.sort(function (a, b) { return keys[a] - keys[b]; });

    var P = {
      n: count,
      x: new Float32Array(count), y: new Float32Array(count),
      r: new Float32Array(count), a: new Float32Array(count),
      c: new Uint8Array(count), s: new Float32Array(count),
      spread: new Float32Array(count), swirl: new Float32Array(count), fall: new Float32Array(count),
      buckets: STYLES.map(function () { return []; })
    };
    for (var o = 0; o < count; o++) {
      var q = idx[o];
      P.x[o] = xs[q]; P.y[o] = ys[q];
      P.r[o] = Math.hypot(xs[q], ys[q]); P.a[o] = Math.atan2(ys[q], xs[q]);
      P.c[o] = cs[q]; P.s[o] = ss[q];
      P.spread[o] = 0.7 + rand() * 1.9;
      P.swirl[o] = 0.1 + rand() * 0.5;
      P.fall[o] = rand();
      P.buckets[cs[q]].push(o);
    }
    return P;
  }

  /* ---------- styles ---------- */
  function injectStyles(o) {
    if (document.getElementById('rl-style')) return;
    var css =
      'html.rl-loading,html.rl-loading body{overflow:hidden!important}' +
      'html.rl-loading{background:' + o.base + '!important}' +
      'html.rl-loading body>:not(.rl-overlay){visibility:hidden!important}' +
      '.rl-overlay{position:fixed;inset:0;z-index:2147483000;overflow:hidden}' +
      '.rl-overlay .rl-bg{position:absolute;inset:0;transition:opacity .7s ease}' +
      '.rl-overlay canvas{position:absolute;inset:0;width:100%;height:100%;display:block;max-width:none}' +
      '.rl-copy{position:absolute;left:6%;right:6%;top:0;text-align:center;animation:rl-in .9s ease .2s both}' +
      '.rl-blessing{font:600 11px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:.32em;text-transform:uppercase;opacity:.72}' +
      '.rl-blessing.rl-deva{font-family:inherit;font-weight:400;font-size:clamp(16px,2vw,19px);line-height:1.6;letter-spacing:0;text-transform:none;opacity:.85}' +
      '.rl-names{font-size:clamp(26px,5.2vw,44px);line-height:1.15;margin:8px 0 6px;overflow-wrap:anywhere}' +
      '.rl-names.rl-deva{font-size:clamp(24px,4.2vw,40px);line-height:1.5;margin:4px 0;overflow-wrap:break-word}' +
      '.rl-join{font-size:.56em;line-height:1.5;opacity:.8}' +
      '.rl-tagline{font:13px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:.04em;opacity:.65}' +
      '.rl-overlay.rl-leaving{pointer-events:none}' +
      '.rl-overlay.rl-leaving .rl-copy{animation:rl-out .35s ease forwards}' +
      '.rl-overlay.rl-gone .rl-bg{opacity:0}' +
      '@keyframes rl-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}' +
      '@keyframes rl-out{from{opacity:1;transform:none}to{opacity:0;transform:translateY(8px)}}' +
      '@media (prefers-reduced-motion:reduce){.rl-copy{animation:none}.rl-overlay .rl-bg{transition-duration:.3s}}';
    var s = document.createElement('style');
    s.id = 'rl-style';
    s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  }

  /* ---------- the loader ---------- */
  function createLoader(o) {
    var root = document.createElement('div');
    root.className = 'rl-overlay';
    root.setAttribute('role', 'progressbar');
    root.setAttribute('aria-label', 'Opening invitation');
    root.setAttribute('aria-valuemin', '0');
    root.setAttribute('aria-valuemax', '100');
    root.setAttribute('aria-valuenow', '0');
    root.style.color = o.text;

    var bg = document.createElement('div');
    bg.className = 'rl-bg';
    bg.style.background = o.bg;
    var canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    var copy = document.createElement('div');
    copy.className = 'rl-copy';
    copy.style.fontFamily = o.font;
    [['rl-blessing', o.blessing], ['rl-names', o.names], ['rl-tagline', o.tagline]].forEach(function (l) {
      if (!l[1]) return;
      var e = document.createElement('div');
      e.className = l[0] + (DEVANAGARI.test(l[1]) ? ' rl-deva' : '');
      var parts = l[1].split('|');
      if (parts.length === 1) e.textContent = l[1];
      else parts.forEach(function (part, i) {
        var p = document.createElement('div');
        p.className = parts.length === 3 && i === 1 ? 'rl-join' : 'rl-name';
        p.textContent = part.trim();
        e.appendChild(p);
      });
      copy.appendChild(e);
    });
    if (o.fontCss && DEVANAGARI.test(o.blessing + o.names + o.tagline) && !document.getElementById('rl-font')) {
      var link = document.createElement('link');
      link.id = 'rl-font';
      link.rel = 'stylesheet';
      link.href = o.fontCss;
      (document.head || document.documentElement).appendChild(link);
    }
    root.appendChild(bg);
    root.appendChild(canvas);
    root.appendChild(copy);

    var ctx = canvas.getContext('2d');
    var buf = document.createElement('canvas');
    var bctx = buf.getContext('2d');

    var W = 0, H = 0, dpr = 1, R = 0, cx = 0, cy = 0, gs = 2, half = 0, P = null;
    var target = 0, shown = 0, drawn = 0, finishing = false;
    var state = 'build', holdAt = 0, burstAt = 0, t0 = 0, last = 0, raf = 0, rot = 0;
    var BURST = 1150;

    var api = { el: root, onDone: null };

    var copyH = -1, bufDpr = 0, frameNo = 0;

    // Fit the rangoli and the text block on screen together, centred.
    function layout() {
      W = window.innerWidth; H = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      copyH = copy.offsetHeight;
      var gap = Math.max(16, H * 0.03);
      var room = H * 0.9 - copyH - gap;
      var newR = Math.round(Math.max(80, Math.min(W * 0.42, H * 0.32, room / 2, 320)));
      var top = Math.max(H * 0.04, (H - (newR * 2 + gap + copyH)) / 2);
      cx = W / 2;
      cy = top + newR;
      root.style.setProperty('--rl-cy', cy + 'px');
      copy.style.top = (cy + newR + gap) + 'px';
      if (newR === R && bufDpr === dpr && P) return;
      R = newR;
      bufDpr = dpr;
      gs = Math.max(1.5, Math.min(3, R / 105));
      var density = Math.min(60000 / Math.PI, (R / gs) * (R / gs) * 1.6);
      P = buildPattern(o.fold, density, o.seed);
      half = Math.ceil(R * 1.04 + gs * 2);
      buf.width = buf.height = Math.round(half * 2 * dpr);
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bctx.globalAlpha = 0.92;
      drawn = 0;
    }

    function drawGrains(from, to) {
      for (var i = from; i < to; i++) {
        var s = gs * P.s[i];
        bctx.fillStyle = STYLES[P.c[i]];
        bctx.fillRect(half + P.x[i] * R - s / 2, half + P.y[i] * R - s / 2, s, s);
      }
    }

    function paintRangoli() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.drawImage(buf, -half, -half, half * 2, half * 2);
    }

    function paintBurst(now) {
      var T = Math.min(1, (now - burstAt) / BURST);
      var e = 1 - Math.pow(1 - T, 3);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = Math.max(0, 1 - Math.pow(T, 1.5)) * 0.92;
      var grow = 1 + e * 0.5, drop = e * e * R * 0.3;
      for (var b = 0; b < P.buckets.length; b++) {
        var list = P.buckets[b];
        if (!list.length) continue;
        ctx.fillStyle = STYLES[b];
        for (var k = 0; k < list.length; k++) {
          var i = list[k];
          var r = P.r[i] * (1 + e * P.spread[i]) * R;
          var a = P.a[i] + rot + e * P.swirl[i];
          var s = gs * P.s[i] * grow;
          ctx.fillRect(cx + Math.cos(a) * r - s / 2, cy + Math.sin(a) * r + drop * P.fall[i] - s / 2, s, s);
        }
      }
      ctx.globalAlpha = 1;
      return T >= 1;
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (!t0) t0 = now;
      var dt = Math.min(64, now - (last || now));
      last = now;
      if (!REDUCED) rot = (now - t0) * 0.00005; // about 3 degrees a second

      if (state === 'burst') {
        if (paintBurst(now)) cleanup();
        return;
      }

      // text can change height once it is on the page or its font arrives
      if (++frameNo % 12 === 0 && copy.offsetHeight !== copyH) layout();

      if (REDUCED) shown = target;
      else if (finishing) shown = Math.min(100, shown + Math.max((100 - shown) * dt / 260, dt * 0.05));
      else shown += (target - shown) * Math.min(1, dt / 240);

      var upto = Math.min(P.n, Math.floor(P.n * shown / 100));
      if (upto > drawn) { drawGrains(drawn, upto); drawn = upto; }
      paintRangoli();
      root.setAttribute('aria-valuenow', String(Math.round(shown)));

      if (finishing && state === 'build' && drawn >= P.n) { state = 'hold'; holdAt = now; }
      if (state === 'hold' && now - holdAt > (REDUCED ? 150 : 420)) leave(now);
    }

    function leave(now) {
      state = 'burst';
      burstAt = now;
      root.classList.add('rl-leaving');
      document.documentElement.classList.remove('rl-loading');
      if (REDUCED) {
        cancelAnimationFrame(raf);
        root.style.transition = 'opacity .3s ease';
        root.style.opacity = '0';
        setTimeout(cleanup, 320);
        return;
      }
      setTimeout(function () { root.classList.add('rl-gone'); }, 220);
    }

    function cleanup() {
      if (state === 'done') return;
      state = 'done';
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      document.documentElement.classList.remove('rl-loading');
      if (root.parentNode) root.parentNode.removeChild(root);
      buf.width = buf.height = 1;
      if (api.onDone) api.onDone();
    }

    var resizeTimer = 0;
    function onResize() {
      if (state !== 'build') return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(layout, 120);
    }

    api.start = function () {
      layout();
      window.addEventListener('resize', onResize);
      raf = requestAnimationFrame(frame);
      // safety net: never trap the page
      setTimeout(function () { if (state !== 'done') { finishing = true; target = 100; } }, o.maxTime + 1500);
      setTimeout(cleanup, o.maxTime + 6000);
    };
    api.setProgress = function (p) {
      if (finishing) return;
      target = Math.max(target, Math.min(99, +p || 0));
    };
    api.finish = function () { finishing = true; target = 100; };
    return api;
  }

  /* ---------- follow the real page load ---------- */
  function autoTrack(loader, o) {
    var t0 = performance.now(), lastAdd = t0;
    var tracked = [], ready = 0;
    var loaded = document.readyState === 'complete';
    var fonts = !(document.fonts && document.fonts.ready);

    function track(el) {
      if (el.__rlTracked || el.closest('.rl-overlay')) return;
      if (el.tagName === 'IMG' && el.loading === 'lazy') return;
      el.__rlTracked = true;
      tracked.push(el);
      lastAdd = performance.now();
      var done = false;
      function ok() { if (!done) { done = true; ready++; } }
      if (el.tagName === 'IMG') {
        if (el.complete) ok();
        else { el.addEventListener('load', ok); el.addEventListener('error', ok); }
      } else {
        if (el.readyState >= 2 || el.preload === 'none') ok();
        else { el.addEventListener('loadeddata', ok); el.addEventListener('error', ok); }
      }
      setTimeout(ok, 5000);
    }
    function scan(node) {
      if (!node || node.nodeType !== 1) return;
      if (node.tagName === 'IMG' || node.tagName === 'VIDEO') track(node);
      var list = node.querySelectorAll('img,video');
      for (var i = 0; i < list.length; i++) track(list[i]);
    }

    var mo = new MutationObserver(function (recs) {
      for (var i = 0; i < recs.length; i++) {
        var added = recs[i].addedNodes;
        for (var j = 0; j < added.length; j++) scan(added[j]);
      }
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
    scan(document.documentElement);
    window.addEventListener('load', function () { loaded = true; });
    if (!fonts) document.fonts.ready.then(function () { fonts = true; }, function () { fonts = true; });

    var timer = setInterval(function () {
      var now = performance.now(), elapsed = now - t0;
      var total = tracked.length + 2;
      var done = ready + (loaded ? 1 : 0) + (fonts ? 1 : 0);
      var real = 8 + 84 * done / total;
      var creep = 88 * (1 - Math.exp(-elapsed / 2600)); // keeps moving while waiting
      loader.setProgress(Math.max(real * Math.min(1, elapsed / o.minTime), creep));
      var allIn = done >= total && now - lastAdd > 300;
      if ((allIn && elapsed >= o.minTime) || elapsed >= o.maxTime) {
        clearInterval(timer);
        mo.disconnect();
        loader.finish();
      }
    }, 100);
  }

  /* ---------- public API ---------- */
  var current = null;

  function mount(el) {
    if (document.body) { document.body.appendChild(el); return; }
    var mo = new MutationObserver(function () {
      if (document.body) { mo.disconnect(); document.body.appendChild(el); }
    });
    mo.observe(document.documentElement, { childList: true });
  }

  function start(opts) {
    if (current) return current;
    var o = {};
    for (var k in DEFAULTS) o[k] = DEFAULTS[k];
    for (k in (opts || {})) o[k] = opts[k];
    injectStyles(o);
    document.documentElement.classList.add('rl-loading');
    var loader = createLoader(o);
    loader.onDone = function () { current = null; };
    current = loader;
    mount(loader.el);
    loader.start();
    if (!o.manual) autoTrack(loader, o);
    return loader;
  }

  window.RangoliLoader = {
    start: start,
    setProgress: function (p) { if (current) current.setProgress(p); },
    finish: function () { if (current) current.finish(); },
    replay: function (ms) {
      if (current) return current;
      ms = ms || 3200;
      var loader = start({ manual: true });
      var begin = performance.now();
      (function tick() {
        var p = (performance.now() - begin) / ms * 100;
        if (p >= 100) { loader.finish(); return; }
        loader.setProgress(p);
        requestAnimationFrame(tick);
      })();
      return loader;
    }
  };

  if (ds.autostart !== 'false' && ds.autostart !== false) start();
})();
