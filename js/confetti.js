/* ZINK · вырезки из скетчбука, разбросанные как конфетти */
(function () {
  var hosts = [].slice.call(document.querySelectorAll('[data-cf]'));
  if (!hosts.length) return;
  var mq = window.matchMedia('(max-width: 760px)');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var items = [];

  hosts.forEach(function (host, hi) {
    var layer = document.createElement('div');
    layer.className = 'cf-layer';
    layer.setAttribute('aria-hidden', 'true');
    host.dataset.cf.split(';').forEach(function (t, i) {
      var a = t.trim().split(/\s+/); if (a.length < 4) return;
      var img = new Image();
      img.src = 'assets/cut/' + a[0] + '.webp?v=2';
      img.alt = ''; img.decoding = 'async'; img.loading = hi < 2 ? 'eager' : 'lazy';
      img.className = 'cf' + (a[5] === 'd' ? ' cf--d' : '');
      img.style.left = a[1] + '%';
      img.style.top = a[2] + '%';
      img.style.setProperty('--w', a[3] + 'px');
      img.style.setProperty('--r', (a[4] || 0) + 'deg');
      img.style.setProperty('--i', i);
      layer.appendChild(img);
      // у каждой вырезки своя скорость, так слой кажется объёмным
      items.push({ el: img, host: host, k: (((i * 37 + hi * 11) % 9) - 4) * 0.018 });
    });
    host.insertBefore(layer, host.firstChild);
  });

  // появляются, когда блок попадает в экран
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('cf-on'); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    hosts.forEach(function (h) { io.observe(h); });
  } else hosts.forEach(function (h) { h.classList.add('cf-on'); });

  if (reduce) return;
  var ticking = false;
  function move() {
    ticking = false;
    var vh = window.innerHeight, small = mq.matches;
    for (var i = 0; i < items.length; i++) {
      var it = items[i], r = it.host.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) continue;
      var d = (r.top + r.height / 2 - vh / 2) * it.k * (small ? .5 : 1);
      it.el.style.setProperty('--py', d.toFixed(1) + 'px');
    }
  }
  function req() { if (!ticking) { ticking = true; requestAnimationFrame(move); } }
  window.addEventListener('scroll', req, { passive: true });
  window.addEventListener('resize', req);
  move();
})();
