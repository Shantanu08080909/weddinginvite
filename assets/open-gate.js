/* 'निमंत्रण खोलें': the rangoli fills while the page loads, then a gold button
   appears under the names. Tapping it starts the song (phones only allow music
   after a tap) and lets the rangoli burst open; auto-scroll follows.
   Uses the loader's manual mode (data-manual="true"): progress is driven here
   with RangoliLoader.setProgress() and the exit with RangoliLoader.finish(). */
(function () {
  'use strict';
  var L = window.RangoliLoader;
  if (!L) return;
  var MIN = 3000, MAX = 9000;
  var started = Date.now();
  var loaded = document.readyState === 'complete';
  var opened = false, btn = null;
  window.addEventListener('load', function () { loaded = true; });

  // the button is added as soon as the loader's text block exists (still
  // hidden) so the layout does not jump when it appears
  (function addButton() {
    var copy = document.querySelector('.rl-overlay .rl-copy');
    if (!copy) { setTimeout(addButton, 50); return; }
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'rl-open';
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18.5a3 3 0 1 1-2-2.83V5.5l12-2.5v12.5a3 3 0 1 1-2-2.83V7.06L9 8.7z"/></svg>निमंत्रण खोलें';
    btn.addEventListener('click', openInvite);
    copy.appendChild(btn);
  })();

  var timer = setInterval(function () {
    var t = Date.now() - started;
    if ((loaded && t >= MIN) || t >= MAX) {
      clearInterval(timer);
      L.setProgress(99);
      (function showButton() {
        if (!btn) { setTimeout(showButton, 50); return; }
        btn.classList.add('ready');
        try { btn.focus({ preventScroll: true }); } catch (e) { /* older browsers */ }
      })();
      return;
    }
    L.setProgress(92 * (1 - Math.exp(-t / 2200)));
  }, 100);

  function openInvite() {
    if (opened) return;
    opened = true;
    var play = document.querySelector('.music-play');
    var audio = document.querySelector('.music-player audio');
    if (play && audio && audio.paused) play.click();   // still inside the tap, so phones allow it
    L.finish();
  }
})();
