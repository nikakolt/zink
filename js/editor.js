// Редактор: заполнение готовых мест шаблона своими фото и текстом
(function () {
  var Z = window.ZINK, D = Z.DATA;
  var LABELS = ['8 · 1 обложка', '2 · 3', '4 · 5', '6 · 7'];
  var TITLES = { photo: 'Фото', text: 'Текст', decor: 'Деталь', page: 'Страница', free: 'Своё' };
  var state = Z.load();
  var CUR = Z.CUR || {}, OWN = Z.T === 'c' && !CUR.m;   // OWN: свой зин из сборки (а не сохранённый)
  document.getElementById('tplName').textContent = CUR.name ? CUR.name : (D.name || ('шаблон ' + Z.T)).toLowerCase();
  if (OWN) {   // свой зин: шаг «01» ведёт обратно в сборку
    var st1 = document.querySelector('.steps a[href="templates.html"]'); if (st1) st1.href = 'builder.html';
  }
  state.textColors = state.textColors || {};
  state.free = state.free || {};
  state.textPos = state.textPos || {};
  // Свои элементы страницы: очищена ли она от шаблона и что на неё добавлено
  function freeOf(pg) { return state.free[pg] || (state.free[pg] = { cleared: false, items: [] }); }
  function isClear(pg) { return !!(state.free[pg] && state.free[pg].cleared); }
  function uid() { return 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  var ui = { crop: null, sp: 0, page: 1, sel: null, pen: false, erase: false, ink: Z.INKS[0].c, editing: null, sheet: null, penW: 1 };
  var MQ = window.matchMedia('(max-width: 760px)');
  function M() { return MQ.matches; }   // телефон: одна страница, шторка снизу
  function defPage(sp) { return sp === 0 ? 1 : Z.SPREADS[sp][0]; }   // первый разворот: обложка, остальные: левая страница
  var $ = function (id) { return document.getElementById(id); };
  var fit = 1;

  function pageName(pg) { pg = Number(pg); return pg === 1 ? 'обложка' : (pg === 8 ? 'задник' : 'стр. ' + pg); }
  function isSel(kind, id) { return ui.sel && ui.sel.kind === kind && String(ui.sel.id) === String(id); }
  function filledPhoto(id) { return !!(state.photos[id] && state.photos[id].user); }
  function filledText(t) { return state.texts[t.id] !== undefined && state.texts[t.id] !== t.text; }
  function persist() { var ok = Z.save(state); $('saveWarn').hidden = ok; queueThumb(ui.sp); }

  // Живые миниатюры: перерисовываем разворот после правок (с небольшой задержкой)
  var thumbSrc = [], thumbDirty = {}, thumbTimer = null;
  function queueThumb(i) {
    thumbDirty[i] = true; clearTimeout(thumbTimer);
    thumbTimer = setTimeout(drawThumbs, 250);
  }
  function drawThumbs() {
    var list = Object.keys(thumbDirty).map(Number); thumbDirty = {};
    list.reduce(function (p, i) {
      return p.then(function () {
        var c = document.createElement('canvas'); c.width = 560; c.height = Math.round(560 * Z.PAGE_H / (Z.PAGE_W * 2));
        return Z.renderSpread(c, i, state).then(function () {
          try { thumbSrc[i] = c.toDataURL('image/jpeg', 0.85); } catch (e) { return; }
          var img = document.querySelector('.thumb[data-i="' + i + '"] img'); if (img) img.src = thumbSrc[i];
          Z.SPREADS[i].forEach(function (pg) { var m = document.querySelector('.mthumb[data-pg="' + pg + '"]'); if (m) m.style.background = thumbBg(pg); });
        });
      });
    }, Promise.resolve());
  }
  function item() {
    if (!ui.sel) return null;
    var P = D.pages[ui.sel.page], k = ui.sel.kind;
    if (k === 'photo') return P.photos.find(function (x) { return x.id === ui.sel.id; });
    if (k === 'text') return P.texts.find(function (x) { return x.id === ui.sel.id; });
    if (k === 'decor') return P.decor.find(function (x) { return x.id === ui.sel.id; });
    if (k === 'free') return freeOf(ui.sel.page).items.find(function (x) { return x.id === ui.sel.id; });
    return P;
  }
  // Курсор в текст шаблона: туда, куда нажали, иначе в конец
  function focusTplText(pt) {
    var ed = document.querySelector('.tpl-edit'); if (!ed) return;
    ed.focus();
    var r = null;
    if (pt && document.caretRangeFromPoint) r = document.caretRangeFromPoint(pt.x, pt.y);
    else if (pt && document.caretPositionFromPoint) { var cp = document.caretPositionFromPoint(pt.x, pt.y); if (cp) { r = document.createRange(); r.setStart(cp.offsetNode, cp.offset); } }
    if (!r || !ed.contains(r.startContainer)) { r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); }
    var sl = getSelection(); sl.removeAllRanges(); sl.addRange(r);
  }
  function select(kind, id, page) {
    if (ui.editing && !(kind === 'free' && id === ui.editing)) ui.editing = null;
    ui.sel = kind ? { kind: kind, id: id, page: page } : null;
    if (page) ui.page = Number(page);
    if (M()) {
      // телефон: нажатие на фон снимает выделение, на элемент открывает шторку с его настройками
      if (kind === 'page') ui.sel = null;
      ui.sheet = ui.sel ? 'sel' : (ui.sheet === 'sel' ? null : ui.sheet);
    } else if (kind === 'page') $('accBg').open = true;   // клик по фону страницы: сразу к цветам фона
    render();
    if (M() && ui.sel) revealSel();
  }

  // ---------- разворот ----------
  function el(tag, cls, css) { var e = document.createElement(tag); if (cls) e.className = cls; if (css) e.style.cssText = css; return e; }
  function fontCss(F) { return 'font-family:' + F.family + ';font-weight:' + F.weight + ';font-size:' + F.size + 'px;line-height:' + F.lh + 'px;letter-spacing:' + F.ls + 'em;'; }

  function renderSpread() {
    var root = $('layers'); root.innerHTML = '';
    Z.SPREADS[ui.sp].forEach(function (pg, side) {
      var P0 = D.pages[pg], ox = side * Z.PAGE_W, clear = isClear(pg);
      var P = clear ? { bg: '#FFFFFF', photos: [], decor: [], texts: [] } : P0;
      var bg = el('div', 'lay' + (isSel('page', pg) ? ' on' : ''), 'left:' + ox + 'px;top:0;width:' + Z.PAGE_W + 'px;height:' + Z.PAGE_H + 'px;z-index:1;cursor:pointer;background:' + (state.bgs[pg] || (P.bgImg ? 'url(' + P.bgImg + ') 0 0/100% 100% no-repeat ' + P.bg : P.bg)));
      bg.setAttribute('aria-label', 'Страница ' + pg + ', фон');
      // на телефоне по клику, а не по касанию: иначе свайп по странице сбрасывался бы перерисовкой
      bg.addEventListener('pointerdown', function () { if (!ui.pen && !M()) select('page', pg, pg); });
      bg.addEventListener('click', function () { if (!ui.pen && M() && (ui.sel || ui.sheet)) select('page', pg, pg); });
      root.appendChild(bg);

      P.photos.forEach(function (ph0) {
        var st = state.photos[ph0.id] || {}, ph = Z.photoGeom(ph0, st), b = Z.photoBox(ph, Z.photoSt(ph0, st)), on = isSel('photo', ph0.id);
        var crop = on && ui.crop === ph0.id;
        var box = el('div', 'lay hit' + (on ? ' on' : (filledPhoto(ph0.id) ? '' : ' todo')),
          'left:' + (ox + ph.x) + 'px;top:' + ph.y + 'px;width:' + ph.w + 'px;height:' + ph.h + 'px;z-index:10;overflow:hidden;touch-action:' + (on ? 'none' : 'auto') + ';cursor:' + (crop ? 'grab' : on ? 'move' : 'pointer') + (ph.rot ? ';transform:rotate(' + ph.rot + 'deg)' : ''));
        box.setAttribute('role', 'button'); box.setAttribute('aria-label', 'Фото, ' + pageName(pg));
        var img = el('div', '', 'width:100%;height:100%;background:url(' + (st.src || ph0.src) + ') no-repeat;background-size:' + b.bw.toFixed(1) + 'px ' + b.bh.toFixed(1) + 'px;background-position:' + b.x.toFixed(1) + 'px ' + b.y.toFixed(1) + 'px');
        box.appendChild(img);
        box.addEventListener('pointerdown', function (e) {
          if (ui.pen) return; e.stopPropagation();
          if (!on) { if (M()) return; ui.crop = null; select('photo', ph0.id, pg); return; }
          if (M()) { touchPhoto(e, ph0); return; }   // телефон: палец двигает фото в рамке, два пальца меняют масштаб
          if (crop) startDrag(e, ph, b); else startFrameMove(e, ph0);   // как в Фигме: тянуть, двигать рамку с фото
        });
        box.addEventListener('dblclick', function () { ui.crop = ui.crop === ph0.id ? null : ph0.id; render(); });
        // телефон: выбор по клику, чтобы свайп по странице не выделял фото
        box.addEventListener('click', function () { if (M() && !ui.pen && !on) { ui.crop = null; select('photo', ph0.id, pg); } });   // двойной клик, кадрировать
        if (on) {
          // колесо или щипок на тачпаде: масштаб фото внутри рамки
          box.addEventListener('wheel', function (e) {
            e.preventDefault();
            var cur = state.photos[ph.id] || {}, k = cur.k || 1;
            setZoom(ph.id, k * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025)));
          }, { passive: false });
        }
        root.appendChild(box);
        if (on) {
          // рамка с ручками: углы меняют размер фото вместе с рамкой, пропорционально
          var fr = el('div', 'lay frame' + (crop ? ' is-crop' : ''), 'left:' + (ox + ph.x) + 'px;top:' + ph.y + 'px;width:' + ph.w + 'px;height:' + ph.h + 'px;z-index:56;pointer-events:none' + (ph.rot ? ';transform:rotate(' + ph.rot + 'deg)' : ''));
          ['nw', 'ne', 'sw', 'se'].forEach(function (hd) {
            var h = el('div', 'hdl hdl--' + hd, 'pointer-events:auto');
            h.addEventListener('pointerdown', function (e) { e.stopPropagation(); e.preventDefault(); if (crop) startZoomDrag(e, ph); else startFrameResize(e, ph0, hd); });
            fr.appendChild(h);
          });
          var bd = el('div', 'badge'); bd.textContent = crop ? 'кадр · ' + Math.round((st.k || 1) * 100) + '%' : Math.round(ph.w) + ' × ' + Math.round(ph.h); fr.appendChild(bd);
          var zb = el('div', 'zbar', 'pointer-events:auto');
          [['−', 1 / 1.15], ['+', 1.15]].forEach(function (z) {
            var bt = el('button'); bt.type = 'button'; bt.textContent = z[0]; bt.setAttribute('aria-label', z[0] === '+' ? 'Увеличить фото' : 'Уменьшить фото');
            bt.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
            bt.addEventListener('click', function () { var k = (state.photos[ph.id] || {}).k || 1; setZoom(ph.id, k * z[1]); persist(); });
            zb.appendChild(bt);
          });
          var zv = el('span'); zv.textContent = Math.round((st.k || 1) * 100) + '%'; zb.insertBefore(zv, zb.lastChild);
          var cb = el('button', 'zbar__crop'); cb.type = 'button'; cb.textContent = crop ? 'готово' : 'кадр';
          cb.setAttribute('aria-pressed', crop ? 'true' : 'false');
          cb.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
          cb.addEventListener('click', function () { ui.crop = crop ? null : ph0.id; render(); });
          zb.appendChild(cb);
          fr.appendChild(zb);
          root.appendChild(fr);
        }
      });

      P.decor.forEach(function (d) {
        var st = state.decor[d.id] || {}, on = isSel('decor', d.id);
        if (st.hidden) return;   // скрытая деталь убирается полностью и не мешает нажимать на фото под ней
        var m = el('div', 'lay hit' + (on ? ' on' : ''),
          'left:' + (ox + d.x) + 'px;top:' + d.y + 'px;width:' + d.w + 'px;height:' + d.h + 'px;z-index:20;background-color:' + (st.color || d.color) +
          ';-webkit-mask:url(' + d.mask + ') 0 0/100% 100% no-repeat;mask:url(' + d.mask + ') 0 0/100% 100% no-repeat');
        m.setAttribute('role', 'button'); m.setAttribute('aria-label', 'Деталь, ' + pageName(pg));
        m.addEventListener('pointerdown', function (e) { if (ui.pen || M()) return; e.stopPropagation(); select('decor', d.id, pg); });
        m.addEventListener('click', function (e) { if (!M() || ui.pen) return; e.stopPropagation(); select('decor', d.id, pg); });
        root.appendChild(m);
      });

      P.texts.forEach(function (t0) {
        var t = Z.textGeom(t0, state), F = Z.FONTS[t.style], on = isSel('text', t.id);
        var val = state.texts[t.id] !== undefined ? state.texts[t.id] : t.text;
        var tx = el('div', 'lay hit txt' + (on ? ' on' : (filledText(t) ? '' : ' todo')),
          'left:' + (ox + t.x) + 'px;top:' + t.y + 'px;width:' + t.w + 'px;z-index:30;padding:4px 6px;text-align:' + t.align + ';color:' + (state.textColors[t.id] || t.color) + ';white-space:pre;' + fontCss(F) + (t.rot ? 'transform-origin:0 0;transform:rotate(' + t.rot + 'deg);' : ''));
        // Те же строки и кегль, что уйдут в PDF
        var fit = Z.fitText(t, val);
        tx.style.fontSize = fit.size + 'px'; tx.style.lineHeight = fit.lh + 'px';
        if (on && !M()) {
          // выбранный текст шаблона правится прямо на развороте
          tx.classList.add('tpl-edit'); tx.style.whiteSpace = 'pre-wrap'; tx.style.cursor = 'text';
          tx.contentEditable = 'plaintext-only'; if (tx.contentEditable !== 'plaintext-only') tx.contentEditable = 'true';
          tx.spellcheck = false; tx.textContent = val;
          tx.addEventListener('input', function () {
            var v = tx.innerText.replace(/\n$/, '');
            state.texts[t.id] = v; persist(); renderThumbsAndProgress();
            var f = Z.fitText(t, v); tx.style.fontSize = f.size + 'px'; tx.style.lineHeight = f.lh + 'px';
            textFitHint(t);
          });
          tx.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); tx.blur(); select(null); } e.stopPropagation(); });
          tx.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
        } else {
          tx.textContent = fit.lines.join('\n');
          tx.setAttribute('role', 'button');
          tx.style.cursor = 'move';
          // как в Фигме: потянул, и текст едет; просто нажал, и можно печатать
          if (M() && !on) tx.addEventListener('click', function (e) { if (ui.pen) return; e.stopPropagation(); select('text', t.id, pg); focusSheetText(!filledText(t)); });
          tx.addEventListener('pointerdown', function (e) {
            if (ui.pen || (M() && !on)) return; e.stopPropagation(); e.preventDefault();
            var pt = { x: e.clientX, y: e.clientY };
            startTextMove(e, t, pg, on ? (M() ? function () { focusSheetText(); } : null) : function () { select('text', t.id, pg); if (M()) focusSheetText(); else focusTplText(pt); });
          });
        }
        tx.setAttribute('aria-label', 'Текст, ' + pageName(pg));
        root.appendChild(tx);
        if (on) {
          // ручка, за которую выбранный текст можно передвинуть
          var grip = el('div', 'tgrip', 'left:' + (ox + t.x) + 'px;top:' + (t.y - 30) + 'px');
          grip.textContent = '✥ двигать'; grip.title = 'Потяни, чтобы передвинуть текст';
          grip.addEventListener('pointerdown', function (e) { e.stopPropagation(); e.preventDefault(); startTextMove(e, t, pg, null); });
          root.appendChild(grip);
          // рамка с ручками: углы меняют размер текста, бока меняют ширину рамки
          var th = tx.offsetHeight || (fit.lines.length * fit.lh + 8);
          var tf = el('div', 'lay frame', 'left:' + (ox + t.x) + 'px;top:' + t.y + 'px;width:' + t.w + 'px;height:' + th + 'px;z-index:57;pointer-events:none' + (t.rot ? ';transform-origin:0 0;transform:rotate(' + t.rot + 'deg)' : ''));
          ['nw', 'ne', 'sw', 'se', 'w', 'e'].forEach(function (hd) {
            var h = el('div', 'hdl hdl--' + hd, 'pointer-events:auto');
            h.addEventListener('pointerdown', function (e) { e.stopPropagation(); e.preventDefault(); startTextResize(e, t, hd, th); });
            tf.appendChild(h);
          });
          var tb = el('div', 'badge'); tb.textContent = Math.round(fit.size) + ' px'; tf.appendChild(tb);
          root.appendChild(tf);
        }
      });

      // безопасная зона у края листа: ближе печать без полей может срезать
      Z.SHEET_EDGES[pg].forEach(function (e) {
        var S = Z.SAFE, css = e === 'b' ? 'left:' + ox + 'px;top:' + (Z.PAGE_H - S) + 'px;width:' + Z.PAGE_W + 'px;height:0;border-top-width:1.5px'
          : e === 'l' ? 'left:' + (ox + S) + 'px;top:0;width:0;height:' + Z.PAGE_H + 'px;border-left-width:1.5px'
          : 'left:' + (ox + Z.PAGE_W - S) + 'px;top:0;width:0;height:' + Z.PAGE_H + 'px;border-left-width:1.5px';
        root.appendChild(el('div', 'lay safe', css));
        if (e === 'b') { var lb = el('div', 'lay safe__label', 'left:' + (ox + 10) + 'px;top:' + (Z.PAGE_H - S + 6) + 'px'); lb.textContent = 'край листа · 5 мм'; root.appendChild(lb); }
      });

      // свои тексты и фото: поверх шаблона. Что за краем страницы: не печатается (как содержимое фрейма в Фигме)
      var clip = el('div', 'lay', 'left:' + ox + 'px;top:0;width:' + Z.PAGE_W + 'px;height:' + Z.PAGE_H + 'px;z-index:40;overflow:hidden;pointer-events:none');
      freeOf(pg).items.forEach(function (it) {
        if (ui.editing === it.id) return;   // редактируемый текст рисуется в рамке сверху
        var box = el('div', 'lay hit free', 'left:' + it.x + 'px;top:' + it.y + 'px;width:' + it.w + 'px;pointer-events:auto;cursor:default;touch-action:none');
        if (it.type === 'img') {
          box.style.height = it.h + 'px';
          box.style.background = 'url(' + it.src + ') 0 0/100% 100% no-repeat';
          box.setAttribute('aria-label', 'Своё фото, ' + pageName(pg));
        } else {
          var L = Z.freeLayout(it);
          box.style.cssText += ';height:' + L.h + 'px;white-space:pre;font-family:' + L.F.family + ';font-weight:' + L.F.weight + ';font-size:' + L.size + 'px;line-height:' + L.lh + 'px;color:' + it.color + ';text-align:' + it.align;
          box.textContent = L.lines.join('\n');
          box.setAttribute('aria-label', 'Свой текст, ' + pageName(pg));
        }
        box.setAttribute('role', 'button');
        box.addEventListener('pointerdown', function (e) {
          if (ui.pen || (M() && !isSel('free', it.id))) return; e.stopPropagation(); e.preventDefault();
          if (!isSel('free', it.id)) select('free', it.id, pg);
          startMove(e, it, pg);
        });
        box.addEventListener('click', function (e) { if (!M() || ui.pen || isSel('free', it.id)) return; e.stopPropagation(); select('free', it.id, pg); });
        box.addEventListener('dblclick', function () { if (it.type === 'text' && !M()) startEdit(it, pg); });
        clip.appendChild(box);
      });
      root.appendChild(clip);

      // рамка выделения поверх всего и без обрезки: видно, где элемент целиком, даже если он ушёл за край
      freeOf(pg).items.forEach(function (it) {
        if (!isSel('free', it.id)) return;
        var hgt = it.type === 'img' ? it.h : Z.freeLayout(it).h;
        var fr = el('div', 'lay frame', 'left:' + (ox + it.x) + 'px;top:' + it.y + 'px;width:' + it.w + 'px;height:' + hgt + 'px;z-index:58');
        if (ui.editing === it.id) {
          fr.classList.add('is-edit');
          var ed = el('div', 'edit', 'font-family:' + Z.FREE_FONTS[it.font].family + ';font-weight:' + Z.FREE_FONTS[it.font].weight + ';font-size:' + it.size + 'px;line-height:' + (it.size * 1.2) + 'px;color:' + it.color + ';text-align:' + it.align);
          ed.contentEditable = 'plaintext-only'; if (ed.contentEditable !== 'plaintext-only') ed.contentEditable = 'true';
          ed.textContent = it.text; ed.spellcheck = false;
          ed.addEventListener('input', function () { it.text = ed.innerText.replace(/\n$/, ''); $('ftxt').value = it.text; persist(); fr.style.height = ed.offsetHeight + 'px'; overflowHint(it); });
          ed.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); stopEdit(); } e.stopPropagation(); });
          ed.addEventListener('blur', function () { setTimeout(function () { if (ui.editing === it.id) stopEdit(); }, 0); });
          ed.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
          fr.style.height = 'auto'; fr.appendChild(ed);
          setTimeout(function () { ed.focus(); var r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); var sl = getSelection(); sl.removeAllRanges(); sl.addRange(r); }, 0);
        } else {
          fr.addEventListener('pointerdown', function (e) { if (ui.pen) return; e.stopPropagation(); e.preventDefault(); startMove(e, it, pg); });
          fr.addEventListener('dblclick', function () { if (it.type === 'text') startEdit(it, pg); });
          (it.type === 'img' ? ['nw', 'ne', 'sw', 'se'] : ['nw', 'ne', 'sw', 'se', 'w', 'e']).forEach(function (hd) {
            var h = el('div', 'hdl hdl--' + hd); h.setAttribute('aria-hidden', 'true');
            h.addEventListener('pointerdown', function (e) { e.stopPropagation(); e.preventDefault(); startResize(e, it, hd); });
            fr.appendChild(h);
          });
          var badge = el('div', 'badge'); badge.textContent = Math.round(it.w) + ' × ' + Math.round(hgt);
          fr.appendChild(badge);
        }
        root.appendChild(fr);
      });
    });
    renderStrokes();
  }

  // Перетаскивание кадра внутри рамки
  // Масштаб фото в рамке: от 30% до 300%
  var zoomSave = null;
  function setZoom(id, k) {
    k = Math.max(0.3, Math.min(3, k));
    var cur = state.photos[id] || {};
    state.photos[id] = Object.assign({}, cur, { k: k });
    renderSpread(); queueThumb(ui.sp);
    $('zoom').value = Math.round(k * 100); $('zoomVal').textContent = Math.round(k * 100) + '%';
    clearTimeout(zoomSave); zoomSave = setTimeout(persist, 300);
  }
  function startZoomDrag(e, ph) {
    var c = $('layers').getBoundingClientRect(), side = Z.SPREADS[ui.sp].indexOf(Number(ui.sel.page));
    var cx = c.left + (side * Z.PAGE_W + ph.x + ph.w / 2) * fit, cy = c.top + (ph.y + ph.h / 2) * fit;
    var d0 = Math.max(10, Math.hypot(e.clientX - cx, e.clientY - cy)), k0 = (state.photos[ph.id] || {}).k || 1;
    function mv(ev) { setZoom(ph.id, k0 * Math.hypot(ev.clientX - cx, ev.clientY - cy) / d0); }
    function up() { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); persist(); }
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  }
  // Размер текста шаблона: углы масштабируют кегль и рамку вместе, бока меняют только ширину
  function startTextResize(e, t, hd, h0) {
    var d = { x: e.clientX, y: e.clientY }, west = hd.indexOf('w') >= 0, north = hd.indexOf('n') >= 0, corner = hd.length === 2;
    var s0 = t.scale || 1, w0 = t.w, x0 = t.x, y0 = t.y;
    function mv(ev) {
      var dx = (ev.clientX - d.x) / fit, dy = (ev.clientY - d.y) / fit, p = {};
      if (corner) {
        var kx = (w0 + (west ? -dx : dx)) / w0, ky = (h0 + (north ? -dy : dy)) / h0;
        var k = Math.max(0.3, Math.min(4, Math.abs(kx - 1) > Math.abs(ky - 1) ? kx : ky));
        k = Math.max(0.3 / s0, Math.min(3 / s0, k));
        p.s = Math.round(s0 * k * 100) / 100; p.w = Math.round(w0 * k);
        p.x = Math.round(west ? x0 + w0 - p.w : x0); p.y = Math.round(north ? y0 + h0 - h0 * k : y0);
      } else {
        p.w = Math.max(40, Math.round(w0 + (west ? -dx : dx))); p.x = Math.round(west ? x0 + w0 - p.w : x0); p.y = y0;
      }
      // рамка текста не выходит за свою страницу
      var maxR = Z.PAGE_W, minL = 0;
      if (p.x < minL || p.x + p.w > maxR) {
        var room = west ? (x0 + w0 - minL) : (maxR - x0), lim = Math.min(p.w, room);
        if (corner) { p.s = Math.round(p.s * lim / p.w * 100) / 100; }
        p.w = lim; p.x = west ? x0 + w0 - lim : x0;
      }
      state.textPos[t.id] = Object.assign({}, state.textPos[t.id] || {}, p);
      renderSpread(); syncTextSize();
    }
    function up() { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); persist(); renderThumbsAndProgress(); }
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  }
  function syncTextSize() {
    if (!ui.sel || ui.sel.kind !== 'text') return;
    var s = Math.round(((state.textPos[ui.sel.id] || {}).s || 1) * 100);
    $('tsize').value = s; $('tsizeVal').textContent = s + '%';
  }
  // Перемещение текста шаблона, с притяжением к центру страницы и к безопасной зоне
  function startTextMove(e, t, pg, onClick) {
    var d = { x: e.clientX, y: e.clientY, ix: t.x, iy: t.y }, moved = false;
    var ox = Z.SPREADS[ui.sp].indexOf(Number(pg)) * Z.PAGE_W;
    function mv(ev) {
      var dx = (ev.clientX - d.x) / fit, dy = (ev.clientY - d.y) / fit;
      if (!moved && Math.abs(dx) + Math.abs(dy) < (M() ? 10 / fit : 3)) return; moved = true;
      var x = d.ix + dx, y = d.iy + dy, gl = [], tol = SNAP / fit, cx = Z.PAGE_W / 2;
      if (!ev.altKey) {
        if (Math.abs(x + t.w / 2 - cx) < tol) { x = cx - t.w / 2; gl.push('left:' + (ox + cx) + 'px;top:0;width:1px;height:' + Z.PAGE_H + 'px'); }
        else if (Math.abs(x + 6 - Z.SAFE) < tol) { x = Z.SAFE - 6; gl.push('left:' + (ox + Z.SAFE) + 'px;top:0;width:1px;height:' + Z.PAGE_H + 'px'); }
        else if (Math.abs(x + t.w - 6 - (Z.PAGE_W - Z.SAFE)) < tol) { x = Z.PAGE_W - Z.SAFE - t.w + 6; gl.push('left:' + (ox + Z.PAGE_W - Z.SAFE) + 'px;top:0;width:1px;height:' + Z.PAGE_H + 'px'); }
      }
      state.textPos[t.id] = Object.assign({}, state.textPos[t.id] || {}, { x: Math.round(x), y: Math.round(y) });
      renderSpread(); guides(gl);
    }
    function up() {
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); guides([]);
      if (moved) persist(); else if (onClick) onClick();
    }
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  }
  // Рамка фото как в Фигме: двигается вместе с фото, по углам меняет размер пропорционально
  function startFrameMove(e, ph0) {
    var st0 = state.photos[ph0.id] || {}, g = Z.photoGeom(ph0, st0), d = { x: e.clientX, y: e.clientY }, moved = false;
    var side = Z.SPREADS[ui.sp].indexOf(Number(ui.sel.page)), ox = side * Z.PAGE_W;
    function mv(ev) {
      var dx = (ev.clientX - d.x) / fit, dy = (ev.clientY - d.y) / fit;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 2) return; moved = true;
      var x = g.x + dx, y = g.y + dy, gl = [], tol = SNAP / fit, cx = Z.PAGE_W / 2;
      if (!ev.altKey) {
        if (Math.abs(x + g.w / 2 - cx) < tol) { x = cx - g.w / 2; gl.push('left:' + (ox + cx) + 'px;top:0;width:1px;height:' + Z.PAGE_H + 'px'); }
        else if (Math.abs(x - Z.SAFE) < tol) { x = Z.SAFE; gl.push('left:' + (ox + Z.SAFE) + 'px;top:0;width:1px;height:' + Z.PAGE_H + 'px'); }
        else if (Math.abs(x + g.w - (Z.PAGE_W - Z.SAFE)) < tol) { x = Z.PAGE_W - Z.SAFE - g.w; gl.push('left:' + (ox + Z.PAGE_W - Z.SAFE) + 'px;top:0;width:1px;height:' + Z.PAGE_H + 'px'); }
        if (Math.abs(y + g.h - (Z.PAGE_H - Z.SAFE)) < tol) { y = Z.PAGE_H - Z.SAFE - g.h; gl.push('left:' + ox + 'px;top:' + (Z.PAGE_H - Z.SAFE) + 'px;width:' + Z.PAGE_W + 'px;height:1px'); }
      }
      state.photos[ph0.id] = Object.assign({}, state.photos[ph0.id] || {}, { fx: Math.round(x), fy: Math.round(y), fw: g.w, fh: g.h });
      renderSpread(); guides(gl);
    }
    function up() { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); guides([]); if (moved) persist(); }
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  }
  function startFrameResize(e, ph0, hd) {
    var st0 = state.photos[ph0.id] || {}, g = Z.photoGeom(ph0, st0), d = { x: e.clientX, y: e.clientY };
    var west = hd.indexOf('w') >= 0, north = hd.indexOf('n') >= 0, ox0 = st0.ox || 0, oy0 = st0.oy || 0;
    function mv(ev) {
      var dx = (ev.clientX - d.x) / fit, dy = (ev.clientY - d.y) / fit;
      var kx = (g.w + (west ? -dx : dx)) / g.w, ky = (g.h + (north ? -dy : dy)) / g.h;
      var k = Math.max(40 / Math.min(g.w, g.h), Math.abs(kx - 1) > Math.abs(ky - 1) ? kx : ky);
      var w = g.w * k, h = g.h * k;
      state.photos[ph0.id] = Object.assign({}, state.photos[ph0.id] || {}, {
        fw: Math.round(w), fh: Math.round(h), fx: Math.round(west ? g.x + g.w - w : g.x), fy: Math.round(north ? g.y + g.h - h : g.y),
        ox: ox0 * k, oy: oy0 * k });
      renderSpread();
    }
    function up() { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); persist(); }
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  }
  function startDrag(e, ph, b) {
    var r = e.currentTarget.getBoundingClientRect();
    var d = { x: e.clientX, y: e.clientY, ox: b.ox, oy: b.oy, f: ph.w / r.width };
    function mv(ev) {
      var cur = state.photos[ph.id] || {};
      state.photos[ph.id] = Object.assign({}, cur, { ox: d.ox + (ev.clientX - d.x) * d.f, oy: d.oy + (ev.clientY - d.y) * d.f });
      renderSpread();
    }
    function up() { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); persist(); }
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  }

  // Свой элемент: как в Фигме: тянуть, чтобы двигать (с притяжением к центру и краям страницы),
  // ручки по углам: размер (текст масштабируется вместе с кеглем), по бокам: ширина текста
  var SNAP = 6;
  function guides(list) {
    Array.prototype.forEach.call(document.querySelectorAll('.guide'), function (g) { g.remove(); });
    list.forEach(function (g) { $('layers').appendChild(el('div', 'lay guide', g)); });
  }
  function startMove(e, it, pg) {
    var d = { x: e.clientX, y: e.clientY, ix: it.x, iy: it.y }, moved = false, ox = Z.SPREADS[ui.sp].indexOf(Number(pg)) * Z.PAGE_W;
    function mv(ev) {
      var dx = (ev.clientX - d.x) / fit, dy = (ev.clientY - d.y) / fit;
      if (!moved && Math.abs(dx) + Math.abs(dy) < (M() ? 10 / fit : 2)) return; moved = true;
      var w = it.w, h = it.type === 'img' ? it.h : Z.freeLayout(it).h, x = d.ix + dx, y = d.iy + dy, g = [];
      if (!ev.altKey) {
        var tol = SNAP / fit, cx = Z.PAGE_W / 2, cy = Z.PAGE_H / 2;
        if (Math.abs(x + w / 2 - cx) < tol) { x = cx - w / 2; g.push('left:' + (ox + cx) + 'px;top:0;width:1px;height:' + Z.PAGE_H + 'px'); }
        else if (Math.abs(x - Z.SAFE) < tol) { x = Z.SAFE; g.push('left:' + (ox + Z.SAFE) + 'px;top:0;width:1px;height:' + Z.PAGE_H + 'px'); }
        else if (Math.abs(x + w - (Z.PAGE_W - Z.SAFE)) < tol) { x = Z.PAGE_W - Z.SAFE - w; g.push('left:' + (ox + Z.PAGE_W - Z.SAFE) + 'px;top:0;width:1px;height:' + Z.PAGE_H + 'px'); }
        if (Math.abs(y + h / 2 - cy) < tol) { y = cy - h / 2; g.push('left:' + ox + 'px;top:' + cy + 'px;width:' + Z.PAGE_W + 'px;height:1px'); }
        else if (Math.abs(y + h - (Z.PAGE_H - Z.SAFE)) < tol) { y = Z.PAGE_H - Z.SAFE - h; g.push('left:' + ox + 'px;top:' + (Z.PAGE_H - Z.SAFE) + 'px;width:' + Z.PAGE_W + 'px;height:1px'); }
      }
      it.x = Math.round(x); it.y = Math.round(y);
      renderSpread(); guides(g); overflowHint(it);
    }
    function up() { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); guides([]); if (moved) { persist(); renderPanel(); } }
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  }
  function startResize(e, it, hd) {
    var h0 = it.type === 'img' ? it.h : Z.freeLayout(it).h;
    var d = { x: e.clientX, y: e.clientY, x0: it.x, y0: it.y, w0: it.w, h0: h0, s0: it.size };
    var west = hd.indexOf('w') >= 0, north = hd.indexOf('n') >= 0, corner = hd.length === 2;
    function mv(ev) {
      var dx = (ev.clientX - d.x) / fit, dy = (ev.clientY - d.y) / fit;
      if (corner) {
        // пропорционально, противоположный угол стоит на месте
        var kx = (d.w0 + (west ? -dx : dx)) / d.w0, ky = (d.h0 + (north ? -dy : dy)) / d.h0;
        var k = Math.max(0.05, Math.abs(kx - 1) > Math.abs(ky - 1) ? kx : ky);
        it.w = Math.max(20, Math.round(d.w0 * k));
        if (it.type === 'img') it.h = Math.round(d.h0 * it.w / d.w0);
        else it.size = Math.max(6, Math.round(d.s0 * k * 10) / 10);
        var nh = it.type === 'img' ? it.h : Z.freeLayout(it).h;
        it.x = Math.round(west ? d.x0 + d.w0 - it.w : d.x0);
        it.y = Math.round(north ? d.y0 + d.h0 - nh : d.y0);
      } else {
        // бок: только ширина текста, высота подстраивается сама
        var w = Math.max(30, Math.round(d.w0 + (west ? -dx : dx)));
        it.w = w; if (west) it.x = Math.round(d.x0 + d.w0 - w);
      }
      renderSpread(); overflowHint(it);
    }
    function up() { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); persist(); renderPanel(); }
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  }
  function startEdit(it, pg) { ui.sel = { kind: 'free', id: it.id, page: pg }; ui.editing = it.id; renderSpread(); renderPanel(); }
  function stopEdit() { ui.editing = null; persist(); renderSpread(); renderPanel(); }
  // Честная подсказка: что за краем страницы, в печать не попадёт
  function overflowHint(it) {
    var h = it.type === 'img' ? it.h : Z.freeLayout(it).h;
    var out = it.x < -1 || it.y < -1 || it.x + it.w > Z.PAGE_W + 1 || it.y + h > Z.PAGE_H + 1;
    var n = $(it.type === 'img' ? 'iOut' : 'fOut'); if (n) n.hidden = !out;
  }
  function readImage(file, done) {
    var rd = new FileReader();
    rd.onload = function () {
      var img = new Image();
      img.onload = function () {
        var s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        done(c.toDataURL('image/jpeg', 0.86), c.width, c.height);
      };
      img.src = rd.result;
    };
    rd.readAsDataURL(file);
  }
  function darkBg(pg) {
    var c = state.bgs[pg] || (isClear(pg) ? '#FFFFFF' : D.pages[pg].bg);
    var m = /^#?([0-9a-f]{6})$/i.exec(c); if (!m) return false;
    var n = parseInt(m[1], 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) < 110;
  }
  function addText(pg) {
    var it = { id: uid(), type: 'text', x: 60, y: 380, w: 475, text: 'твой текст', size: 40, font: 'sans', align: 'left', color: darkBg(pg) ? '#FFFFFF' : '#000000' };
    freeOf(pg).items.push(it); persist(); select('free', it.id, pg);
    if (M()) { focusSheetText(true); return; }   // телефон: печатать в шторке, она над клавиатурой
    startEdit(it, pg);   // сразу печатать прямо на странице
    setTimeout(function () { var ed = document.querySelector('.edit'); if (ed) { var r = document.createRange(); r.selectNodeContents(ed); var sl = getSelection(); sl.removeAllRanges(); sl.addRange(r); } }, 10);
  }
  var addTo = null;
  $('addImg').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0], pg = addTo; e.target.value = ''; if (!f || !pg) return;
    readImage(f, function (src, iw, ih) {
      var w = 300, h = Math.round(w * ih / iw); if (h > 640) { h = 640; w = Math.round(h * iw / ih); }
      var it = { id: uid(), type: 'img', x: Math.round((Z.PAGE_W - w) / 2), y: Math.round((Z.PAGE_H - h) / 2), w: w, h: h, src: src };
      freeOf(pg).items.push(it); persist(); select('free', it.id, pg);
    });
  });

  // ---------- карандаш ----------
  var live = null;
  function strokesKey() { return 's' + ui.sp; }
  function renderStrokes() {
    var list = (state.strokes[strokesKey()] || []).concat(live ? [live] : []);
    $('strokes').innerHTML = list.map(Z.pencilSvg).join('');
  }
  function penPos(e) { var r = $('pen').getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 1190, (e.clientY - r.top) / r.height * 842]; }
  // История для «отменить»: и нарисованное, и стёртое
  var hist = {};
  function remember() { var k = strokesKey(); (hist[k] = hist[k] || []).push((state.strokes[k] || []).slice()); if (hist[k].length > 50) hist[k].shift(); }

  // Ластик: проводишь по линии: она исчезает целиком, любая, не только последняя
  var erasing = false, erasedAny = false;
  function distSeg(p, a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
    var t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0;
    var x = a[0] + t * dx - p[0], y = a[1] + t * dy - p[1]; return Math.sqrt(x * x + y * y);
  }
  function eraseAt(p) {
    var k = strokesKey(), list = state.strokes[k] || [], R = 12;
    var keep = list.filter(function (st) {
      for (var i = 0; i < st.pts.length; i++) if (distSeg(p, st.pts[i], st.pts[Math.min(i + 1, st.pts.length - 1)]) < R) return false;
      return true;
    });
    if (keep.length !== list.length) {
      if (!erasedAny) { remember(); erasedAny = true; }   // одна запись в истории на всё движение ластиком
      state.strokes[k] = keep; renderStrokes();
    }
  }
  function moveCursor(e) {
    var c = $('eraserDot'); if (!ui.erase) { c.hidden = true; return; }
    var r = $('pen').getBoundingClientRect(), s = r.width / 1190;
    c.hidden = false; c.style.width = c.style.height = '24px';   // слой внутри масштабированного разворота: координаты в его единицах
    c.style.left = ((e.clientX - r.left) / s) + 'px'; c.style.top = ((e.clientY - r.top) / s) + 'px';
  }

  $('pen').addEventListener('pointerdown', function (e) {
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (er) {}
    if (ui.erase) { erasing = true; erasedAny = false; eraseAt(penPos(e)); return; }
    live = { pts: [penPos(e)], c: ui.ink, s: ui.penW }; renderStrokes();
  });
  $('pen').addEventListener('pointermove', function (e) {
    moveCursor(e);
    if (ui.erase) { if (erasing) eraseAt(penPos(e)); return; }
    if (!live) return; var p = penPos(e), l = live.pts[live.pts.length - 1];
    if (Math.abs(p[0] - l[0]) + Math.abs(p[1] - l[1]) < 3) return; live.pts.push(p); renderStrokes();
  });
  $('pen').addEventListener('pointerleave', function () { $('eraserDot').hidden = true; });
  function endStroke() {
    if (erasing) { erasing = false; if (erasedAny) { persist(); renderThumbsAndProgress(); } return; }
    if (!live) return;
    if (live.pts.length === 1) live.pts.push([live.pts[0][0] + 0.5, live.pts[0][1] + 0.5]);
    remember();
    var k = strokesKey(); state.strokes[k] = (state.strokes[k] || []).concat([live]); live = null; renderStrokes(); persist(); renderThumbsAndProgress();
  }
  $('pen').addEventListener('pointerup', endStroke);
  $('pen').addEventListener('pointercancel', endStroke);
  $('penBtn').addEventListener('click', function () { ui.pen = M() ? true : !(ui.pen && !ui.erase); ui.erase = false; ui.sel = null; render(); });
  $('eraseBtn').addEventListener('click', function () { ui.erase = !ui.erase; ui.pen = M() ? true : ui.erase; ui.sel = null; render(); });
  $('undo').addEventListener('click', function () {
    var k = strokesKey(), h = hist[k];
    if (h && h.length) state.strokes[k] = h.pop();                       // шаг назад: вернёт и стёртое
    else state.strokes[k] = (state.strokes[k] || []).slice(0, -1);       // истории нет (после перезагрузки): убрать последнюю линию
    persist(); renderStrokes(); renderThumbsAndProgress();
  });

  // ---------- миниатюры и прогресс ----------
  function renderThumbsAndProgress() {
    var pr = Z.progress(state);
    $('progressText').textContent = 'Заполнено ' + pr.done + ' из ' + pr.total;
    $('progressBar').style.width = (pr.total ? pr.done / pr.total * 100 : 0) + '%';
    renderMobile(pr);
    var box = $('thumbs'); box.innerHTML = '';
    Z.SPREADS.forEach(function (p, i) {
      var n = (pr.left[p[0]] || 0) + (pr.left[p[1]] || 0);
      var b = el('button', 'thumb'); b.type = 'button'; b.dataset.i = i; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', i === ui.sp ? 'true' : 'false');
      b.innerHTML = '<img src="' + (thumbSrc[i] || D.spreads[i]) + '" alt="">' +
        '<span class="thumb__meta mono"><span>' + LABELS[i] + '</span><span style="color:' + (n ? '#8A8A86' : '#1E6B2E') + '">' + (n ? 'ещё ' + n : '✓') + '</span></span>';
      b.addEventListener('click', function () { ui.sp = i; ui.sel = null; ui.page = defPage(i); render(); });
      box.appendChild(b);
    });
  }

  // ---------- телефон: лента страниц, навигация, шторка ----------
  var ORDER = [1, 2, 3, 4, 5, 6, 7, 8];
  function spOf(pg) { for (var i = 0; i < Z.SPREADS.length; i++) if (Z.SPREADS[i].indexOf(pg) >= 0) return i; return 0; }
  function goPage(pg) {
    pg = Number(pg); ui.sp = spOf(pg); ui.page = pg; ui.crop = null; ui.editing = null;
    if (ui.sel && ui.sel.page !== pg) { ui.sel = null; if (ui.sheet === 'sel') ui.sheet = null; }
    render(); window.scrollTo(0, 0);
  }
  function stepPage(d) { var i = ORDER.indexOf(ui.page) + d; if (i >= 0 && i < ORDER.length) goPage(ORDER[i]); }
  function thumbBg(pg) {
    var sp = spOf(pg), side = Z.SPREADS[sp].indexOf(pg);
    return 'url(' + (thumbSrc[sp] || D.spreads[sp]) + ') ' + (side ? '100%' : '0') + ' 0 / 200% 100% no-repeat';
  }
  function renderMobile(pr) {
    $('mProg').textContent = 'Заполнено ' + pr.done + ' из ' + pr.total;
    $('mBar').style.width = (pr.total ? pr.done / pr.total * 100 : 0) + '%';
    $('mNextTodo').textContent = pr.done >= pr.total ? 'К печати →' : 'Дальше →';
    $('mLabel').textContent = pageName(ui.page) + ' · ' + (ORDER.indexOf(ui.page) + 1) + ' из 8';
    $('mPrev').disabled = ui.page === ORDER[0]; $('mNext').disabled = ui.page === ORDER[ORDER.length - 1];
    var box = $('mStrip'); box.innerHTML = '';
    ORDER.forEach(function (pg) {
      var n = pr.left[pg] || 0;
      var b = el('button', 'mthumb'); b.type = 'button'; b.dataset.pg = pg; b.setAttribute('role', 'tab');
      b.setAttribute('aria-label', pageName(pg)); b.setAttribute('aria-current', pg === ui.page ? 'true' : 'false');
      b.style.background = thumbBg(pg);
      var i = el('i', n ? '' : 'ok'); i.textContent = n ? n : '✓'; b.appendChild(i);
      b.addEventListener('click', function () { goPage(pg); });
      box.appendChild(b);
    });
    var cur = box.querySelector('[aria-current="true"]');
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  // «Дальше»: следующее незаполненное место, начиная с текущей страницы
  function nextTodo() {
    var start = ORDER.indexOf(ui.page);
    for (var k = 0; k < ORDER.length; k++) {
      var pg = ORDER[(start + k) % ORDER.length];
      if (isClear(pg)) continue;
      var P = D.pages[pg];
      var ph = P.photos.find(function (x) { return !filledPhoto(x.id) && !(k === 0 && isSel('photo', x.id)); });
      if (ph) { goPage(pg); select('photo', ph.id, pg); return; }
      var tx = P.texts.find(function (x) { return !filledText(x) && !(k === 0 && isSel('text', x.id)); });
      if (tx) { goPage(pg); select('text', tx.id, pg); return; }
    }
    location.href = $('toPrint').getAttribute('href');
  }
  var SHEETS = { bg: 'Фон страницы', pen: 'Карандаш', add: 'Добавить своё', page: 'Страница' };
  function openSheet(name) {
    ui.sel = null; ui.editing = null; ui.crop = null;
    ui.sheet = name;
    if (name === 'pen') { ui.pen = true; ui.erase = false; }
    render();
  }
  function closeSheet() {
    if (ui.sheet === 'pen') { ui.pen = false; ui.erase = false; }
    var a = document.activeElement; if (a && a.blur) a.blur();
    ui.sheet = null; ui.sel = null; ui.editing = null; render();
  }
  function renderSheet() {
    if (ui.sheet === 'sel' && !ui.sel) ui.sheet = null;
    var pnl = $('panel'), open = M() && !!ui.sheet;
    pnl.dataset.show = ui.sheet || '';
    if (M()) { if (ui.sheet === 'bg') $('accBg').open = true; if (ui.sheet === 'pen') $('accPen').open = true; if (ui.sheet === 'add') $('accAdd').open = true; }
    pnl.classList.toggle('is-open', open);
    document.body.classList.toggle('sheet-open', open);
    document.body.classList.toggle('pen-mode', M() && ui.pen);
    var it = item();
    $('sheetTitle').textContent = ui.sheet === 'sel' && ui.sel
      ? pageName(ui.sel.page) + ' · ' + (ui.sel.kind === 'free' ? (it && it.type === 'img' ? 'своё фото' : 'свой текст') : TITLES[ui.sel.kind].toLowerCase())
      : (SHEETS[ui.sheet] || '');
  }
  function focusSheetText(selectAll) {
    var t = ui.sel && ui.sel.kind === 'text' ? $('tTxt') : $('ftxt');
    try { t.focus({ preventScroll: true }); if (selectAll) t.select(); } catch (er) {}
  }
  // выбранный элемент не должен прятаться под шторкой
  function revealSel() {
    setTimeout(function () {
      var on = document.querySelector('#layers .on, #layers .frame'); if (!on) return;
      var r = on.getBoundingClientRect(), sh = $('panel').getBoundingClientRect().top;
      if (r.bottom > sh - 12) window.scrollBy({ top: Math.min(r.top - 80, r.bottom - sh + 24), behavior: 'smooth' });
      else if (r.top < 0) window.scrollBy({ top: r.top - 80, behavior: 'smooth' });
    }, 240);
  }
  // фото пальцами: один палец двигает кадр, два меняют масштаб
  var touch = null;
  function boxOf(ph0) { var st = state.photos[ph0.id] || {}; return Z.photoBox(Z.photoGeom(ph0, st), Z.photoSt(ph0, st)); }
  function touchBase() {
    var ids = Object.keys(touch.pts), p = touch.pts;
    if (ids.length >= 2) {
      var a = p[ids[0]], b = p[ids[1]];
      touch.d0 = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)); touch.k0 = (state.photos[touch.ph.id] || {}).k || 1;
    } else if (ids.length === 1) {
      var bx = boxOf(touch.ph); touch.x0 = p[ids[0]].x; touch.y0 = p[ids[0]].y; touch.ox0 = bx.ox; touch.oy0 = bx.oy;
    }
  }
  function touchPhoto(e, ph0) {
    e.preventDefault();
    if (!touch || touch.ph.id !== ph0.id) {
      touch = { ph: ph0, pts: {} };
      window.addEventListener('pointermove', tMove); window.addEventListener('pointerup', tUp); window.addEventListener('pointercancel', tUp);
    }
    touch.pts[e.pointerId] = { x: e.clientX, y: e.clientY }; touchBase();
  }
  function tMove(e) {
    if (!touch || !touch.pts[e.pointerId]) return;
    touch.pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(touch.pts), p = touch.pts, id = touch.ph.id;
    if (ids.length >= 2) {
      var a = p[ids[0]], b = p[ids[1]];
      setZoom(id, touch.k0 * Math.hypot(a.x - b.x, a.y - b.y) / touch.d0);
    } else {
      var q = p[ids[0]];
      state.photos[id] = Object.assign({}, state.photos[id] || {}, { ox: touch.ox0 + (q.x - touch.x0) / fit, oy: touch.oy0 + (q.y - touch.y0) / fit });
      renderSpread();
    }
  }
  function tUp(e) {
    if (!touch) return;
    delete touch.pts[e.pointerId];
    if (Object.keys(touch.pts).length) { touchBase(); return; }
    window.removeEventListener('pointermove', tMove); window.removeEventListener('pointerup', tUp); window.removeEventListener('pointercancel', tUp);
    touch = null; persist(); renderPanel();
  }
  // свайп по странице: соседняя страница
  (function () {
    var s0 = null;
    $('stage').addEventListener('touchstart', function (e) {
      s0 = null;
      if (!M() || ui.pen || e.touches.length !== 1) return;
      var t = e.target;
      if (t.closest && t.closest('.on, .frame, .hdl, .tgrip, .mnav')) return;
      s0 = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
    }, { passive: true });
    $('stage').addEventListener('touchend', function (e) {
      if (!s0) return; var c = e.changedTouches[0], dx = c.clientX - s0.x, dy = c.clientY - s0.y; s0 = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) stepPage(dx < 0 ? 1 : -1);
    }, { passive: true });
  })();
  $('mPrev').addEventListener('click', function () { stepPage(-1); });
  $('mNext').addEventListener('click', function () { stepPage(1); });
  $('mNextTodo').addEventListener('click', nextTodo);
  $('sheetClose').addEventListener('click', closeSheet);
  Array.prototype.forEach.call(document.querySelectorAll('[data-sheet]'), function (b) {
    b.addEventListener('click', function () { openSheet(b.dataset.sheet); });
  });
  $('tTxt').addEventListener('input', function (e) {
    if (!ui.sel || ui.sel.kind !== 'text') return;
    var t = item(); state.texts[t.id] = e.target.value; persist(); renderSpread(); renderThumbsAndProgress(); textFitHint(t);
  });
  // шторка над клавиатурой телефона
  if (window.visualViewport) {
    var vvFix = function () {
      var vv = window.visualViewport, kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      $('panel').style.bottom = M() ? kb + 'px' : '';
    };
    window.visualViewport.addEventListener('resize', vvFix); window.visualViewport.addEventListener('scroll', vvFix);
  }
  if (window.ResizeObserver) {
    new ResizeObserver(function () { document.body.style.setProperty('--sheeth', $('panel').offsetHeight + 'px'); }).observe($('panel'));
    new ResizeObserver(function () { document.body.style.setProperty('--dockh', $('mdock').offsetHeight + 'px'); if (M()) layout(); }).observe($('mdock'));
    window.addEventListener('resize', function () { if (M()) layout(); });
  }

  // ---------- панель ----------
  function swatch(list, current, onPick, label) {
    return list.map(function (c) {
      var b = el('button', 'sw', 'background:' + c.c + ';border:1px solid ' + (c.c === '#FFFFFF' ? '#BDBDB8' : c.c));
      b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', c.name); b.setAttribute('aria-checked', current === c.c ? 'true' : 'false');
      b.addEventListener('click', function () { onPick(c.c); });
      return b;
    });
  }
  // Свой цвет: палитра браузера в квадратике с радугой
  function anyColor(current, onLive, onDone, list) {
    var l = el('label', 'sw sw--any'); l.title = 'Свой цвет';
    var inp = document.createElement('input'); inp.type = 'color'; inp.setAttribute('aria-label', 'Свой цвет');
    inp.value = /^#[0-9a-f]{6}$/i.test(current) ? current : '#ffffff';
    var inPal = (list || Z.PAL).some(function (c) { return c.c.toLowerCase() === String(current).toLowerCase(); });
    if (current && !inPal) { l.setAttribute('aria-checked', 'true'); l.style.background = current; }   // свой цвет выбран: квадратик им и закрашен
    inp.addEventListener('input', function () { l.style.background = inp.value; onLive(inp.value); });
    inp.addEventListener('change', function () { onDone(inp.value); });
    l.appendChild(inp); return l;
  }
  function setBg(pg, c, done) {
    state.bgs[pg] = c;
    if (done) { persist(); render(); } else { renderSpread(); queueThumb(ui.sp); }
  }
  function setTextColor(id, c, done) {
    state.textColors[id] = c;
    if (done) { persist(); render(); } else { renderSpread(); queueThumb(ui.sp); }
  }
  function bgNodes(pg) {
    var cur = state.bgs[pg] || (isClear(pg) ? '#FFFFFF' : D.pages[pg].bg);
    return swatch(Z.PAL, cur, function (c) { setBg(pg, c, true); })
      .concat([anyColor(cur, function (c) { setBg(pg, c, false); }, function (c) { setBg(pg, c, true); })]);
  }
  function fill(id, nodes) { var e = $(id); e.innerHTML = ''; nodes.forEach(function (n) { e.appendChild(n); }); }

  function renderPanel() {
    var sel = ui.sel, it = item(), pg = ui.page, clear = isClear(pg);

    // ---- верх: страница разворота и очистка
    fill('pageTabs', Z.SPREADS[ui.sp].map(function (p) {
      var b = el('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.textContent = pageName(p);
      b.setAttribute('aria-selected', p === pg ? 'true' : 'false');
      b.addEventListener('click', function () { ui.page = p; if (ui.sel && ui.sel.page !== p) ui.sel = null; render(); });
      return b;
    }));
    $('clearBtn').textContent = clear ? 'Вернуть шаблон на страницу' : 'Очистить страницу от шаблона';
    $('swapPage').hidden = !OWN; if (OWN) $('swapPage').href = 'builder.html?slot=' + pg;

    // ---- выбранный элемент
    var card = sel && sel.kind !== 'page' && it;
    $('selCard').hidden = !card;
    ['pPhoto', 'pText', 'pDecor', 'pFreeText', 'pFreeImg'].forEach(function (id) { $(id).hidden = true; });
    if (card) {
      $('kicker').textContent = pageName(sel.page);
      $('panelTitle').textContent = sel.kind === 'free' ? (it.type === 'img' ? 'Своё фото' : 'Свой текст') : TITLES[sel.kind];
      if (sel.kind === 'photo') {
        $('pPhoto').hidden = false;
        var k = Math.round(((state.photos[sel.id] || {}).k || 1) * 100);
        $('zoom').value = k; $('zoomVal').textContent = k + '%';
      } else if (sel.kind === 'text') {
        $('pText').hidden = false;
        var tc = state.textColors[sel.id] || it.color;
        fill('txtSw', swatch(Z.PAL, tc, function (c) { setTextColor(sel.id, c, true); })
          .concat([anyColor(tc, function (c) { setTextColor(sel.id, c, false); }, function (c) { setTextColor(sel.id, c, true); })]));
        var ta = $('tTxt'); if (document.activeElement !== ta) ta.value = state.texts[sel.id] !== undefined ? state.texts[sel.id] : it.text;
        textFitHint(it); syncTextSize();
      } else if (sel.kind === 'free' && it.type === 'text') {
        $('pFreeText').hidden = false;
        var fa = $('ftxt'); if (document.activeElement !== fa) fa.value = it.text;
        $('fSize').value = Math.min(140, it.size); $('fSizeVal').textContent = Math.round(it.size) + ' px';
        overflowHint(it);
        fill('fFont', Object.keys(Z.FREE_FONTS).map(function (k) {
          var F = Z.FREE_FONTS[k], b = el('button', 'seg__b', 'font-family:' + F.family + ';font-weight:' + F.weight);
          b.type = 'button'; b.textContent = F.name; b.setAttribute('aria-pressed', it.font === k ? 'true' : 'false');
          b.addEventListener('click', function () { it.font = k; persist(); render(); }); return b;
        }));
        fill('fAlign', [['left', 'слева'], ['center', 'центр'], ['right', 'справа']].map(function (a) {
          var b = el('button', 'seg__b'); b.type = 'button'; b.textContent = a[1]; b.setAttribute('aria-pressed', it.align === a[0] ? 'true' : 'false');
          b.addEventListener('click', function () { it.align = a[0]; persist(); render(); }); return b;
        }));
        fill('fColor', swatch(Z.PAL, it.color, function (c) { it.color = c; persist(); render(); })
          .concat([anyColor(it.color, function (c) { it.color = c; renderSpread(); queueThumb(ui.sp); }, function (c) { it.color = c; persist(); render(); })]));
      } else if (sel.kind === 'free') {
        $('pFreeImg').hidden = false; overflowHint(it);
      } else if (sel.kind === 'decor') {
        $('pDecor').hidden = false;
        var cur = state.decor[sel.id] || {};
        fill('decorSw', swatch(Z.PAL, cur.color || it.color, function (c) { state.decor[sel.id] = Object.assign({}, cur, { color: c }); persist(); render(); }));
      }
    }

    // ---- скрытые детали страницы можно вернуть
    var nHid = 0;
    if (!clear) D.pages[pg].decor.forEach(function (d) { if ((state.decor[d.id] || {}).hidden) nHid++; });
    $('showDecor').hidden = !nHid; $('showDecor').textContent = 'Вернуть скрытые детали (' + nHid + ')';

    // ---- фон
    fill('bgSw', bgNodes(pg));

    // ---- карандаш: полная палитра
    var drawing = ui.pen && !ui.erase;
    $('penBtn').textContent = drawing ? 'Рисую' : 'Рисовать';
    $('penBtn').setAttribute('aria-pressed', drawing ? 'true' : 'false');
    $('eraseBtn').textContent = ui.erase ? 'Стираю' : 'Ластик';
    $('eraseBtn').setAttribute('aria-pressed', ui.erase ? 'true' : 'false');
    $('pen').classList.toggle('is-on', ui.pen);
    $('pen').classList.toggle('is-erase', ui.erase);

    fill('penW', [[0.6, 'тонкий'], [1, 'средний'], [1.8, 'толстый']].map(function (w) {
      var b = el('button', 'seg__b'); b.type = 'button'; b.textContent = w[1]; b.setAttribute('aria-pressed', ui.penW === w[0] ? 'true' : 'false');
      b.addEventListener('click', function () { ui.penW = w[0]; ui.pen = true; ui.erase = false; render(); }); return b;
    }));
    var inks = [], seen = {};
    Z.INKS.concat(Z.PAL).forEach(function (c) { var k = c.c.toUpperCase(); if (!seen[k]) { seen[k] = 1; inks.push(c); } });
    function pickInk(c, done) { ui.ink = c; ui.pen = true; ui.erase = false; ui.sel = null; ui.editing = null; if (done) render(); else { $('pen').classList.add('is-on'); } }
    fill('inkSw', swatch(inks, ui.erase ? null : ui.ink, function (c) { pickInk(c, true); })
      .concat([anyColor(ui.erase ? null : ui.ink, function (c) { pickInk(c, false); }, function (c) { pickInk(c, true); }, inks)]));
  }
  function addTodo(ul, name, ok, pick) {
    var li = el('li'), b = el('button'); b.type = 'button';
    b.innerHTML = '<span>' + name + '</span><span class="mono" style="color:' + (ok ? '#1E6B2E' : '#8A8A86') + '">' + (ok ? '✓ своё' : 'шаблон') + '</span>';
    b.addEventListener('click', pick); li.appendChild(b); ul.appendChild(li);
  }

  // Загрузка своего фото: уменьшаем до 1600 px, чтобы оно поместилось в память браузера
  $('upload').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0]; if (!f || !ui.sel) return;
    var id = ui.sel.id, rd = new FileReader();
    rd.onload = function () {
      var img = new Image();
      img.onload = function () {
        var s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        state.photos[id] = { src: c.toDataURL('image/jpeg', 0.86), iw: c.width, ih: c.height, k: 1, ox: 0, oy: 0, user: true };
        persist(); render();
      };
      img.src = rd.result;
    };
    rd.readAsDataURL(f); e.target.value = '';
  });
  $('zoom').addEventListener('input', function (e) {
    if (!ui.sel) return; var cur = state.photos[ui.sel.id] || {};
    state.photos[ui.sel.id] = Object.assign({}, cur, { k: Number(e.target.value) / 100 });
    $('zoomVal').textContent = e.target.value + '%'; renderSpread(); queueThumb(ui.sp);
  });
  $('zoom').addEventListener('change', persist);
  // Подсказка, если текст в месте шаблона пришлось уменьшить или обрезать
  function textFitHint(t) {
    var val = state.texts[t.id] !== undefined ? state.texts[t.id] : t.text, f = Z.fitText(t, val);
    $('txtFit').hidden = !(f.small || f.cut);
    $('txtFit').textContent = f.cut ? 'Текст не помещается в это место, конец обрезан. Сократи его или очисти страницу и добавь свой текст.' : 'Текст длиннее, чем в шаблоне, поэтому он стал мельче, чтобы поместиться.';
  }
  $('hideDecor').addEventListener('click', function () { if (!ui.sel) return; var cur = state.decor[ui.sel.id] || {}; state.decor[ui.sel.id] = Object.assign({}, cur, { hidden: true }); ui.sel = null; persist(); render(); });
  $('showDecor').addEventListener('click', function () {
    Z.SPREADS[ui.sp].forEach(function (pg) { D.pages[pg].decor.forEach(function (d) { if (state.decor[d.id]) delete state.decor[d.id].hidden; }); });
    persist(); render();
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-reset]'), function (b) {
    b.addEventListener('click', function () {
      if (!ui.sel) return;
      if (ui.sel.kind === 'photo') delete state.photos[ui.sel.id];
      if (ui.sel.kind === 'text') { delete state.texts[ui.sel.id]; delete state.textColors[ui.sel.id]; delete state.textPos[ui.sel.id]; }
      persist(); render();
    });
  });
  // ---------- верх панели и «добавить» ----------
  $('clearBtn').addEventListener('click', function () {
    var F = freeOf(ui.page); F.cleared = !F.cleared;
    if (ui.sel && ui.sel.page === ui.page && ui.sel.kind !== 'free' && ui.sel.kind !== 'page') ui.sel = null;
    if (F.cleared) $('accAdd').open = true;
    persist(); render();
  });
  $('selClose').addEventListener('click', function () { select(null); });
  $('addTextBtn').addEventListener('click', function () { addText(ui.page); });
  $('addImgBtn').addEventListener('click', function () { addTo = ui.page; $('addImg').click(); });

  $('tsize').addEventListener('input', function (e) {
    if (!ui.sel || ui.sel.kind !== 'text') return;
    var id = ui.sel.id, cur = state.textPos[id] || {}, it = item(), tg = Z.textGeom(it, state);
    var s0 = cur.s || 1, s = Number(e.target.value) / 100;
    state.textPos[id] = Object.assign({}, cur, { s: s, w: Math.round(tg.w * s / s0) });
    $('tsizeVal').textContent = e.target.value + '%'; renderSpread(); queueThumb(ui.sp);
  });
  $('tsize').addEventListener('change', persist);

  // ---------- свои элементы: панель ----------
  function curFree() { return ui.sel && ui.sel.kind === 'free' ? item() : null; }
  $('ftxt').addEventListener('input', function (e) { var it = curFree(); if (!it) return; it.text = e.target.value; persist(); renderSpread(); overflowHint(it); });
  $('fSize').addEventListener('input', function (e) { var it = curFree(); if (!it) return; it.size = Number(e.target.value); $('fSizeVal').textContent = it.size + ' px'; renderSpread(); queueThumb(ui.sp); overflowHint(it); });
  $('fSize').addEventListener('change', persist);
  $('fReplace').addEventListener('change', function (e) {
    var it = curFree(), f = e.target.files && e.target.files[0]; e.target.value = ''; if (!it || !f) return;
    readImage(f, function (src, iw, ih) { it.src = src; it.h = Math.round(it.w * ih / iw); persist(); render(); });
  });
  function delFree() {
    var it = curFree(); if (!it) return;
    var F = freeOf(ui.sel.page); F.items = F.items.filter(function (x) { return x !== it; }); ui.sel = null; persist(); render();
  }
  function layer(dir) {
    var it = curFree(); if (!it) return;
    var a = freeOf(ui.sel.page).items, i = a.indexOf(it), j = i + dir; if (j < 0 || j >= a.length) return;
    a[i] = a[j]; a[j] = it; persist(); render();
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-del]'), function (b) { b.addEventListener('click', delFree); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-up]'), function (b) { b.addEventListener('click', function () { layer(1); }); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-down]'), function (b) { b.addEventListener('click', function () { layer(-1); }); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && ui.sel) select(null);
    var typing = /^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName || '');
    var it = curFree(); if (!it || typing || ui.editing) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); delFree(); return; }
    if (e.key === 'Enter' && it.type === 'text') { e.preventDefault(); startEdit(it, ui.sel.page); return; }
    var step = e.shiftKey ? 10 : 1, mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (mv) { e.preventDefault(); it.x += mv[0]; it.y += mv[1]; persist(); renderSpread(); overflowHint(it); return; }
    if ((e.metaKey || e.ctrlKey) && (e.key === 'd' || e.key === 'в')) {   // дублировать
      e.preventDefault(); var c = JSON.parse(JSON.stringify(it)); c.id = uid(); c.x += 16; c.y += 16;
      freeOf(ui.sel.page).items.push(c); persist(); select('free', c.id, ui.sel.page);
    }
  });

  // ---------- масштаб разворота под окно ----------
  function layout() {
    var st = $('stage'), cs = getComputedStyle(st);
    var w = st.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var h = st.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (M()) {
      // телефон: одна страница во всю ширину, в режиме карандаша целиком на экране
      // страница целиком между верхом и нижней панелью, ничего не перекрывается
      var room = ui.pen ? h : window.innerHeight - ($('fit').getBoundingClientRect().top + window.scrollY) - $('mdock').offsetHeight - 12;
      fit = Math.max(0.2, Math.min(1.2, w / Z.PAGE_W, Math.max(120, room) / Z.PAGE_H));
      var side = Math.max(0, Z.SPREADS[ui.sp].indexOf(ui.page));
      $('fit').style.width = (Z.PAGE_W * fit) + 'px'; $('fit').style.height = (Z.PAGE_H * fit) + 'px';
      $('spread').style.transform = 'translateX(' + (-side * Z.PAGE_W * fit) + 'px) scale(' + fit + ')';
    } else {
      fit = Math.max(0.2, Math.min(1, w / 1190, h / 842));
      $('fit').style.width = (1190 * fit) + 'px'; $('fit').style.height = (842 * fit) + 'px';
      $('spread').style.transform = 'scale(' + fit + ')';
    }
    $('spread').style.setProperty('--inv', (1 / fit).toFixed(3));
  }
  if (MQ.addEventListener) MQ.addEventListener('change', function () { ui.sheet = null; ui.pen = false; render(); });
  if (window.ResizeObserver) new ResizeObserver(layout).observe($('stage')); else window.addEventListener('resize', layout);

  function render() { renderThumbsAndProgress(); renderSheet(); layout(); renderSpread(); renderPanel(); }
  layout(); render();
  [0, 1, 2, 3].forEach(queueThumb);
  if (document.fonts) document.fonts.ready.then(renderSpread);
})();
