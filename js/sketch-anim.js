/* ZINK · рисунки из скетчбука: покадровая анимация и волна в отзывах */
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var src = function (n) { return 'assets/cut/' + n + '.webp?v=2'; };
  function onScreen(el, cb) {
    if (!('IntersectionObserver' in window)) return cb(true);
    new IntersectionObserver(function (e) { cb(e[0].isIntersecting); }).observe(el);
  }

  // 1. Покадровая анимация: элементы быстро сменяют друг друга на одном месте
  [].forEach.call(document.querySelectorAll('[data-flip]'), function (box) {
    var list = box.dataset.flip.split(' ');
    var fps = +box.dataset.fps || 8;
    var imgs = list.map(function (n, i) {
      var im = new Image(); im.src = src(n); im.alt = ''; im.decoding = 'async';
      im.className = 'flip__f'; if (i === 0) im.classList.add('is-on');
      box.appendChild(im); return im;
    });
    if (reduce) return;
    var i = 0, last = 0, vis = true;
    onScreen(box, function (v) { vis = v; });
    (function tick(t) {
      if (vis && t - last > 1000 / fps) {
        imgs[i].classList.remove('is-on'); i = (i + 1) % imgs.length; imgs[i].classList.add('is-on'); last = t;
      }
      requestAnimationFrame(tick);
    })(0);
  });

  // 2. Волна: элементы плывут по траектории, которая проходит через их места в макете
  // data-wave="имя x y ширина; ..." (x и y в долях ширины и высоты блока)
  [].forEach.call(document.querySelectorAll('[data-wave]'), function (box) {
    var raw = box.dataset.wave.split(';').map(function (t) {
      var a = t.trim().split(/\s+/); return { n: a[0], x: +a[1], y: +a[2], w: +a[3] };
    }).sort(function (a, b) { return a.x - b.x; });
    var layer = document.createElement('div'); layer.className = 'wave'; layer.setAttribute('aria-hidden', 'true');
    box.insertBefore(layer, box.firstChild);

    // траектория: точки макета, продлённые за края блока
    var P = raw.map(function (r) { return [r.x, r.y]; });
    P.unshift([P[0][0] - 0.25, P[0][1] - 0.05]); P.unshift([-0.35, P[1][1] - 0.1]);
    P.push([P[P.length - 1][0] + 0.2, P[P.length - 1][1] - 0.1]); P.push([1.35, P[P.length - 1][1] + 0.05]);
    // сглаживание Катмулла-Рома, потом длина дуги
    var S = [];
    for (var i = 0; i < P.length - 1; i++) {
      var p0 = P[Math.max(i - 1, 0)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(i + 2, P.length - 1)];
      for (var k = 0; k < 24; k++) {
        var t = k / 24, t2 = t * t, t3 = t2 * t;
        S.push([0, 1].map(function (j) {
          return 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3);
        }));
      }
    }
    S.push(P[P.length - 1]);
    var D = [0];
    for (i = 1; i < S.length; i++) D.push(D[i - 1] + Math.hypot((S[i][0] - S[i - 1][0]) * 2, S[i][1] - S[i - 1][1]));
    var LEN = D[D.length - 1];
    function at(s) {
      s = ((s % LEN) + LEN) % LEN;
      var lo = 0, hi = D.length - 1;
      while (hi - lo > 1) { var m = (lo + hi) >> 1; if (D[m] < s) lo = m; else hi = m; }
      var f = (s - D[lo]) / ((D[hi] - D[lo]) || 1);
      return [S[lo][0] + (S[hi][0] - S[lo][0]) * f, S[lo][1] + (S[hi][1] - S[lo][1]) * f];
    }
    function nearest(x, y) {
      var b = 0, bd = 1e9;
      for (var i = 0; i < S.length; i++) { var d = Math.hypot(S[i][0] - x, S[i][1] - y); if (d < bd) { bd = d; b = i; } }
      return D[b];
    }
    var items = raw.map(function (r, i) {
      var im = new Image(); im.src = src(r.n); im.alt = ''; im.className = 'wave__el';
      im.style.setProperty('--w', r.w + 'px');
      layer.appendChild(im);
      return { el: im, s0: nearest(r.x, r.y), rot: ((i * 61) % 24) - 12 };
    });
    var T = 46000, vis = true;
    onScreen(box, function (v) { vis = v; });
    function place(t) {
      var W = box.clientWidth, H = box.clientHeight;
      items.forEach(function (it, i) {
        var p = at(it.s0 + (t / T) * LEN);
        var r = it.rot + Math.sin(t / 1400 + i) * 6;
        it.el.style.transform = 'translate(' + (p[0] * W).toFixed(1) + 'px,' + (p[1] * H).toFixed(1) + 'px) translate(-50%,-50%) rotate(' + r.toFixed(1) + 'deg)';
      });
    }
    place(0);
    if (reduce) return;
    var t0 = null;
    (function tick(t) { if (t0 === null) t0 = t; if (vis) place(t - t0); requestAnimationFrame(tick); })(performance.now());
    window.addEventListener('resize', function () { place(performance.now() - (t0 || 0)); });
  });
})();

/* Рамки шагов: по скролу маленький цветной квадрат растёт в рамку ячейки */
(function () {
  var cells = [].slice.call(document.querySelectorAll('.grid3 .cell'));
  if (!cells.length) return;
  cells.forEach(function (c) { var f = document.createElement('span'); f.className = 'cell__frame'; f.setAttribute('aria-hidden', 'true'); c.insertBefore(f, c.firstChild); });
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { cells.forEach(function (c) { c.style.setProperty('--p', 1); }); return; }
  var ticking = false;
  function upd() {
    ticking = false;
    var vh = window.innerHeight;
    cells.forEach(function (c, i) {
      var r = c.getBoundingClientRect();
      // начинается, когда ячейка входит снизу, заканчивается, когда её центр у середины экрана
      var p = (vh - r.top - i * 40) / (vh * 0.55);
      p = Math.max(0, Math.min(1, p));
      p = 1 - Math.pow(1 - p, 3);
      c.style.setProperty('--p', p.toFixed(3));
    });
  }
  function req() { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }
  window.addEventListener('scroll', req, { passive: true });
  window.addEventListener('resize', req);
  upd();
})();
