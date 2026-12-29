(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;

  // Fade in sections as they scroll into view
  var items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.12 });
    items.forEach(function (el, i) { el.style.transitionDelay = (i % 3) * 80 + 'ms'; io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('in'); });
  }
  // App screen on the 3D phone: show each app in turn
  var slides = document.querySelectorAll('.slide'), si = 0;
  if (slides.length > 1 && !reduce) setInterval(function () {
    slides[si].classList.remove('on'); si = (si + 1) % slides.length; slides[si].classList.add('on');
  }, 2200);
  var stg = document.querySelector('.stage');
  if (stg) setTimeout(function () { if (!stg.classList.contains('live')) stg.classList.add('nogl'); }, 5000);
  if (reduce) return;

  // 3D hero: objects follow the mouse, or drift slowly on phones
  var hero = document.querySelector('.hero');
  if (hero) {
    if (fine) {
      hero.addEventListener('pointermove', function (e) {
        var r = hero.getBoundingClientRect();
        hero.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
        hero.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
      });
      hero.addEventListener('pointerleave', function () {
        hero.style.setProperty('--mx', 0); hero.style.setProperty('--my', 0);
      });
    } else {
      var t0 = performance.now();
      (function loop(t) {
        var s = (t - t0) / 1000;
        hero.style.setProperty('--mx', (Math.sin(s * 0.5) * 0.35).toFixed(3));
        hero.style.setProperty('--my', (Math.cos(s * 0.4) * 0.25).toFixed(3));
        if (window.scrollY < window.innerHeight) requestAnimationFrame(loop); else setTimeout(function () { requestAnimationFrame(loop); }, 400);
      })(t0);
    }
  }

  // 3D tilt cards with a soft light that follows the finger or mouse
  document.querySelectorAll('.tilt').forEach(function (el) {
    function move(x, y) {
      var r = el.getBoundingClientRect();
      var px = (x - r.left) / r.width, py = (y - r.top) / r.height;
      el.style.setProperty('--ry', ((px - 0.5) * 12).toFixed(2) + 'deg');
      el.style.setProperty('--rx', ((0.5 - py) * 10).toFixed(2) + 'deg');
      el.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
      el.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
    }
    function reset() { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); }
    el.addEventListener('pointermove', function (e) { move(e.clientX, e.clientY); });
    el.addEventListener('pointerleave', reset);
    el.addEventListener('touchend', reset, { passive: true });
  });
})();
