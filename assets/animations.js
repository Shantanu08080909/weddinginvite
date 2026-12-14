/* Animations: golden light behind the temple, shimmer on the names,
   flip countdown and gold sparkles. Plain JavaScript, no dependencies. */
(function () {
  'use strict';
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // golden light: centred a little below the top of the temple spire
  var hero = document.querySelector('.hero.scene');
  var temple = hero && hero.querySelector('.hero-temple');
  if (hero && temple) {
    var rays = document.createElement('div');
    rays.className = 'hero-rays';
    rays.setAttribute('aria-hidden', 'true');
    hero.insertBefore(rays, temple);
    var placeRays = function () {
      if (!temple.offsetWidth) return;
      hero.style.setProperty('--rays-x', (temple.offsetLeft + temple.offsetWidth / 2) + 'px');
      hero.style.setProperty('--rays-y', (temple.offsetTop + temple.offsetHeight * 0.17) + 'px');
    };
    placeRays();
    window.addEventListener('resize', placeRays);
    window.addEventListener('load', placeRays);
    if (!temple.complete) temple.addEventListener('load', placeRays);
  }

  // shimmer: a copy of each name is drawn on top with a moving gold glint
  var names = document.querySelectorAll('.hero-copy h1');
  for (var i = 0; i < names.length; i++) {
    names[i].setAttribute('data-shimmer', names[i].textContent.replace(/\s+/g, ' ').trim());
    names[i].style.setProperty('--shimmer-delay', (1.8 + i * 0.45) + 's');
  }

  // countdown: flip a tile whenever its number changes
  if (!reduce && window.MutationObserver) {
    ['cd-d', 'cd-h', 'cd-m', 'cd-s'].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      var last = el.textContent;
      new MutationObserver(function () {
        if (el.textContent === last) return;
        last = el.textContent;
        el.classList.remove('cd-flip');
        void el.offsetWidth;            // restart the animation
        el.classList.add('cd-flip');
      }).observe(el, { childList: true, characterData: true, subtree: true });
    });
  }

  // gold sparkles: a light canvas layer that only runs while it is on screen
  function sparkles(host, opts) {
    var canvas = document.createElement('canvas');
    canvas.className = 'sparkle-layer';
    canvas.setAttribute('aria-hidden', 'true');
    host.insertBefore(canvas, host.firstChild);
    var ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return;
    var w = 0, h = 0, dpr = 1, parts = [], raf = 0, last = 0, running = false;

    function reset(p, anywhere) {
      p.x = Math.random() * w;
      p.y = anywhere ? Math.random() * h : h + 8;
      p.r = 0.7 + Math.random() * 1.7;
      p.vy = -(5 + Math.random() * 13);
      p.vx = (Math.random() - 0.5) * 7;
      p.tw = Math.random() * 6.283;
      p.ts = 1.4 + Math.random() * 2.6;
      p.star = Math.random() < 0.22;
      return p;
    }
    function size() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = canvas.offsetWidth; h = canvas.offsetHeight;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.round(Math.max(opts.min, Math.min(opts.max, w * h / opts.area)));
      parts = [];
      for (var i = 0; i < n; i++) parts.push(reset({}, true));
    }
    function draw(now) {
      raf = requestAnimationFrame(draw);
      var dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.tw += p.ts * dt;
        if (p.y < -8 || p.x < -8 || p.x > w + 8) reset(p, false);
        var a = 0.25 + 0.75 * Math.max(0, Math.sin(p.tw));
        ctx.globalAlpha = a * 0.32;
        ctx.fillStyle = opts.glow;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3.4, 0, 6.283); ctx.fill();
        ctx.globalAlpha = a;
        ctx.fillStyle = opts.core;
        if (p.star) {
          var s = p.r * 3.2;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - s); ctx.lineTo(p.x + p.r * 0.6, p.y); ctx.lineTo(p.x, p.y + s); ctx.lineTo(p.x - p.r * 0.6, p.y); ctx.closePath();
          ctx.moveTo(p.x - s, p.y); ctx.lineTo(p.x, p.y + p.r * 0.6); ctx.lineTo(p.x + s, p.y); ctx.lineTo(p.x, p.y - p.r * 0.6); ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }
    function start() { if (running) return; running = true; last = 0; raf = requestAnimationFrame(draw); }
    function stop() { running = false; cancelAnimationFrame(raf); }

    size();
    var resizeTimer = 0;
    window.addEventListener('resize', function () { clearTimeout(resizeTimer); resizeTimer = setTimeout(size, 150); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) start(); else stop();
      }, { rootMargin: '80px 0px' }).observe(canvas);
    } else {
      start();
    }
  }
  if (!reduce) {
    var panel = document.querySelector('.ashirwad-panel');
    if (panel) sparkles(panel, { core: '#c88a1c', glow: '#e0b04a', area: 9000, min: 18, max: 60 });
    var countdown = document.querySelector('.countdown.scene');
    if (countdown) sparkles(countdown, { core: '#fff4c8', glow: '#f4c552', area: 7000, min: 14, max: 40 });
  }
})();
