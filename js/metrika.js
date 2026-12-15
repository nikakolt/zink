// ZINK · Яндекс Метрика и цели.
// Чтобы включить: впиши номер счётчика вместо 0 и загрузи файл на GitHub.
(function () {
  var ID = 114964578;

  // цель: zinkGoal('pdf_download') или zinkGoal('make_zine', { place: 'меню' })
  window.zinkGoal = function (name, params) {
    if (ID && window.ym) window.ym(ID, 'reachGoal', name, params || {});
  };
  if (!ID) return;

  // стандартный код счётчика Метрики
  (function (m, e, t, r, i, k, a) {
    m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); };
    m[i].l = 1 * new Date();
    for (var j = 0; j < document.scripts.length; j++) { if (document.scripts[j].src === r) return; }
    k = e.createElement(t); a = e.getElementsByTagName(t)[0]; k.async = 1; k.src = r; a.parentNode.insertBefore(k, a);
  })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js?id=' + ID, 'ym');
  window.ym(ID, 'init', { ssr: true, webvisor: true, clickmap: true, trackLinks: true, accurateTrackBounce: true });

  var page = location.pathname.split('/').pop() || 'index.html';

  // где нажали «Сделать зин»
  function place(a) {
    if (a.closest('.bar')) return 'меню';
    if (a.closest('.hero')) return 'первый экран';
    if (a.closest('.big')) return 'низ страницы';
    if (a.closest('.contact')) return 'после формы';
    return 'другое';
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (a && /templates\.html/.test(a.getAttribute('href')) && /^(index\.html)?$/.test(page)) window.zinkGoal('make_zine', { place: place(a) });
    if (a && page === 'templates.html' && /editor\.html|builder\.html/.test(a.getAttribute('href'))) window.zinkGoal('pick_template', { template: a.getAttribute('href') });
    var b = e.target.closest && e.target.closest('#pdf');
    if (b) window.zinkGoal('pdf_download');
  }, true);

  // открыли чек-лист «Печать без полей» на странице печати
  document.addEventListener('toggle', function (e) {
    var d = e.target;
    if (d && d.matches && d.matches('details.bl') && d.open) window.zinkGoal('print_checklist');
  }, true);

  if (page === 'editor.html') window.zinkGoal('open_editor');
  if (page === 'builder.html') window.zinkGoal('open_builder');
  if (page === 'print.html') window.zinkGoal('open_print');
})();
