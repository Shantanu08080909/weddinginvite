(function () {
  'use strict';

  // text fade-up, one shot per element
  var fades = Array.prototype.slice.call(document.querySelectorAll('.ls-fade-up'));
  function show(el) { el.classList.add('ls-fade-up-visible'); }

  // videos: attach the source and play only while the card is on screen
  var videos = Array.prototype.slice.call(document.querySelectorAll('video.event-video'));
  function playVideo(v) {
    if (!v.getAttribute('src')) {
      var src = v.getAttribute('data-src');
      if (!src) return;
      v.setAttribute('src', src);
    }
    var p = v.play();
    if (p && p.catch) p.catch(function () {});
  }

  if ('IntersectionObserver' in window) {
    var textIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { show(e.target); textIO.unobserve(e.target); }
      });
    }, { threshold: 0.2, rootMargin: '0px 0px -6% 0px' });
    fades.forEach(function (el) { textIO.observe(el); });

    var videoIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) playVideo(e.target);
        else e.target.pause();
      });
    }, { threshold: 0.25 });
    videos.forEach(function (v) { videoIO.observe(v); });

    // nothing may stay hidden if the observer never fires
    setTimeout(function () { fades.forEach(show); }, 2200);
    setTimeout(function () { videos.forEach(playVideo); }, 2600);
  } else {
    fades.forEach(show);
  }

  // hero scroll motion (from the ram-mandir template): as the page scrolls,
  // the names sink behind the temple spire and fade, while the temple and
  // foliage drift a little. hero-layout.css caps the temple/foliage drift.
  var heroScene = document.querySelector('.hero.scene');
  var heroParts = heroScene
    ? Array.prototype.slice.call(heroScene.querySelectorAll('[data-scroll-motion^="hero-"]'))
    : [];
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var heroQueued = false;
  function clamp01(v) { return Math.min(1, Math.max(0, v)); }
  function heroMotion() {
    heroQueued = false;
    var y = window.pageYOffset || document.documentElement.scrollTop || 0;
    var progress = clamp01(y / (heroScene.offsetHeight || 1));
    heroParts.forEach(function (el) {
      var kind = el.getAttribute('data-scroll-motion');
      if (reduceMotion.matches) {
        el.style.setProperty('--motion-y', '0px');
        el.style.setProperty('--motion-opacity', '1');
        el.style.setProperty('--motion-scale', '1');
        el.style.zIndex = '';
        return;
      }
      var speed = kind === 'hero-copy' ? 0.92 : kind === 'hero-temple' ? 0.38 : 0.12;
      el.style.setProperty('--motion-y', (y * speed) + 'px');
      el.style.setProperty('--motion-opacity', kind === 'hero-copy' ? String(clamp01((1 - progress) / 0.14)) : '1');
      el.style.setProperty('--motion-scale', kind === 'hero-temple' ? String(1 + progress * 0.025) : '1');
      if (kind === 'hero-copy') el.style.zIndex = progress > 0.045 ? '1' : '4';
    });
  }
  function queueHeroMotion() {
    if (!heroQueued) { heroQueued = true; requestAnimationFrame(heroMotion); }
  }
  if (heroScene && heroParts.length) {
    window.addEventListener('scroll', queueHeroMotion, { passive: true });
    window.addEventListener('resize', queueHeroMotion);
    heroMotion();
  }

  // couple scene (from the ram-mandir template): as the page scrolls past,
  // the couple glides down towards the temple door.
  var coupleScene = document.querySelector('.couple-scene');
  var coupleQueued = false;
  function coupleMotion() {
    coupleQueued = false;
    if (reduceMotion.matches) { coupleScene.style.setProperty('--couple-y', '0px'); return; }
    var y = window.pageYOffset || document.documentElement.scrollTop || 0;
    var vh = window.innerHeight;
    var top = coupleScene.getBoundingClientRect().top + y;
    var pass = clamp01((y + vh - top) / (coupleScene.offsetHeight + vh));
    var travel = window.innerWidth <= 700 ? 170 : 600;
    coupleScene.style.setProperty('--couple-y', (pass * travel) + 'px');
  }
  function queueCoupleMotion() {
    if (!coupleQueued) { coupleQueued = true; requestAnimationFrame(coupleMotion); }
  }
  if (coupleScene) {
    window.addEventListener('scroll', queueCoupleMotion, { passive: true });
    window.addEventListener('resize', queueCoupleMotion);
    coupleMotion();
  }

  // countdown to the wedding, 22 Feb 2027 8:00 PM IST
  var target = new Date('2027-02-22T20:00:00+05:30').getTime();
  var pad = function (n) { return String(Math.max(0, n)).padStart(2, '0'); };
  function tick() {
    var s = Math.max(0, Math.floor((target - Date.now()) / 1000));
    document.getElementById('cd-d').textContent = pad(Math.floor(s / 86400));
    document.getElementById('cd-h').textContent = pad(Math.floor(s % 86400 / 3600));
    document.getElementById('cd-m').textContent = pad(Math.floor(s % 3600 / 60));
    document.getElementById('cd-s').textContent = pad(s % 60);
  }
  tick();
  setInterval(tick, 1000);

  // story gallery: rotate the framed portraits, tap to advance
  var slides = Array.prototype.slice.call(document.querySelectorAll('.story-photo-slide'));
  var current = 0;
  function nextSlide() {
    slides[current].classList.remove('active');
    current = (current + 1) % slides.length;
    slides[current].classList.add('active');
  }
  if (slides.length > 1) {
    slides.forEach(function (s) { s.addEventListener('click', nextSlide); });
    setInterval(nextSlide, 4500);
  }

  // music player
  // auto-scroll: after the loader, the page glides down on its own. A touch,
  // wheel, key or click pauses it and it carries on after a few quiet seconds;
  // the round button (bottom right) pauses or resumes it for good.
  var autoBtn = document.querySelector('.auto-scroll');
  var docEl = document.documentElement;
  var auto = { on: false, userOff: false, pos: 0, last: 0, raf: 0, idle: 0, began: 0 };
  function maxScroll() {
    return Math.max(0, Math.max(docEl.scrollHeight, document.body.scrollHeight) - window.innerHeight);
  }
  function showAutoState() {
    if (!autoBtn) return;
    if (auto.on) autoBtn.classList.remove('paused'); else autoBtn.classList.add('paused');
    autoBtn.setAttribute('aria-pressed', auto.on ? 'true' : 'false');
    autoBtn.setAttribute('aria-label', auto.on ? 'स्वतः स्क्रॉल रोकें' : 'स्वतः स्क्रॉल चलाएँ');
  }
  function autoStep(now) {
    if (!auto.on) return;
    var dt = auto.last ? Math.min(64, now - auto.last) : 16;
    auto.last = now;
    var current = window.pageYOffset || docEl.scrollTop || 0;
    if (Math.abs(current - auto.pos) > 40) auto.pos = current;   // the guest moved the page
    var ramp = Math.min(1, (now - (auto.began || now)) / 2500);        // ease in over 2.5 s
    ramp = ramp * ramp * (3 - 2 * ramp);
    if (!auto.began) auto.began = now;
    auto.pos += Math.max(54, window.innerHeight * 0.09) * ramp * dt / 1000; // about 75 px a second on a phone
    var end = maxScroll();
    if (auto.pos >= end - 1) { window.scrollTo(0, end); stopAuto(); return; }
    window.scrollTo(0, auto.pos);
    auto.raf = requestAnimationFrame(autoStep);
  }
  function startAuto(byGuest) {
    if (auto.on || auto.userOff) return;
    if (!byGuest && reduceMotion.matches) return;
    if ((window.pageYOffset || 0) >= maxScroll() - 2) return;
    auto.on = true;
    auto.pos = window.pageYOffset || docEl.scrollTop || 0;
    auto.last = 0;
    auto.began = 0;
    docEl.style.scrollBehavior = 'auto';          // the page's smooth scrolling would fight each step
    showAutoState();
    auto.raf = requestAnimationFrame(autoStep);
  }
  function stopAuto() {
    auto.on = false;
    cancelAnimationFrame(auto.raf);
    docEl.style.scrollBehavior = '';
    showAutoState();
  }
  function guestActivity(e) {
    if (e && e.target && e.target.closest && e.target.closest('.auto-scroll, .music-player')) return;
    if (auto.on) stopAuto();
    clearTimeout(auto.idle);
    if (!auto.userOff) auto.idle = setTimeout(function () { startAuto(false); }, 6000);
  }
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (name) {
    window.addEventListener(name, guestActivity, { passive: true });
  });
  if (autoBtn) {
    autoBtn.addEventListener('click', function () {
      clearTimeout(auto.idle);
      if (auto.on) { auto.userOff = true; stopAuto(); return; }
      auto.userOff = false;
      if ((window.pageYOffset || 0) >= maxScroll() - 2) window.scrollTo(0, 0);
      startAuto(true);
    });
  }
  (function waitForLoader() {
    if (docEl.classList.contains('rl-loading') || document.querySelector('.rl-overlay')) {
      setTimeout(waitForLoader, 300);
      return;
    }
    auto.idle = setTimeout(function () { startAuto(false); }, 2500);
  })();

  var player = document.querySelector('.music-player');
  if (player) {
    var audio = player.querySelector('audio');
    var playBtn = player.querySelector('.music-play');
    var guestPaused = false, starting = false;
    var showPlaying = function (on) {
      if (on) player.classList.add('playing'); else player.classList.remove('playing');
      playBtn.setAttribute('aria-label', on ? 'संगीत रोकें' : 'संगीत चलाएँ');
    };
    var startMusic = function (done) {
      if (starting) return;
      starting = true;
      var finish = function (ok) { starting = false; showPlaying(ok); if (done) done(ok); };
      var started;
      try { started = audio.play(); } catch (e) { finish(false); return; }
      if (started && started.then) started.then(function () { finish(true); }, function () { finish(false); });
      else setTimeout(function () { finish(!audio.paused); }, 0);
    };
    playBtn.addEventListener('click', function () {
      if (audio.paused) { guestPaused = false; startMusic(); }
      else { guestPaused = true; audio.pause(); showPlaying(false); }
    });

    // Phones and most browsers only allow sound after the guest taps something,
    // so: try to start the song straight away (works where the browser allows
    // it), and otherwise start it on the first tap anywhere on the page or the
    // loading screen. A guest who pauses it with the button is never overridden.
    var gestures = ['pointerup', 'touchend', 'click', 'keydown'];
    var disarm = function () {
      gestures.forEach(function (name) { document.removeEventListener(name, onFirstTap, true); });
    };
    var onFirstTap = function (e) {
      if (e.target && e.target.closest && e.target.closest('.music-player')) return; // the button handles itself
      if (guestPaused || !audio.paused) { disarm(); return; }
      startMusic(function (ok) { if (ok) disarm(); });   // a scroll's touchend may not count: stay armed until it plays
    };
    gestures.forEach(function (name) { document.addEventListener(name, onFirstTap, true); });
    startMusic(function (ok) { if (ok) disarm(); });
  }
})();
