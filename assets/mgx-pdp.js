/* MAGYX product page (sections/mgx-pdp.liquid). Adds to cart through the theme's own cart drawer. */
(function () {
  var root;
  var ICON = {
    pause: '<svg viewBox="0 0 14 14" aria-hidden="true"><rect x="2.5" y="2" width="3" height="10" rx="1"/><rect x="8.5" y="2" width="3" height="10" rx="1"/></svg>',
    play: '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3.500 2v10l8-5z"/></svg>'
  };
  var reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;

  function init() {
    root = document.getElementById('MgxPdp');
    if (!root || root.dataset.started) return;
    root.dataset.started = '1';

    var D = JSON.parse(root.querySelector('[data-pdp]').textContent);
    var S = { k: D.start, n: 1, qty: 1, picks: { std: [D.scent], int: [D.scent] }, filter: 'all', busy: false };
    var scents = null, lastFocus = null;
    var $ = function (s) { return root.querySelector(s); };
    var $$ = function (s) { return Array.prototype.slice.call(root.querySelectorAll(s)); };
    var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

    /* Shopify's own output for 1234.56 in the shopper's currency gives the format */
    var f = D.money.match(/^(.*?)1(\D?)234(?:(\D)56)?(.*)$/);
    function money(c) {
      c = Math.round(c);
      if (!f) return D.money.replace(/[\d.,]+/, (c / 100).toFixed(2));
      if (!f[3]) return f[1] + String(Math.round(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, f[2]) + f[4];
      return f[1] + String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, f[2]) + f[3] + String(c % 100).padStart(2, '0') + f[4];
    }
    var unit = function (s) { return (s[S.k] || s.std).price; };
    /* Shopify rounds the discount down to a whole cent on every bottle */
    var sale = function (c) { return c - Math.floor(c * D.pct / 100); };
    var picks = function () { return S.picks[S.k].slice(0, S.n); };
    /* unfilled places count at this scent's price */
    function setTotal(n, full) {
      var l = S.picks[S.k].slice(0, n), sum = 0;
      for (var i = 0; i < n; i++) { var c = unit(l[i] || D.scent); sum += full ? c : sale(c); }
      return sum;
    }
    function text(key, v) { $$('[data-t="' + key + '"]').forEach(function (e) { if (e.textContent !== String(v)) e.textContent = v; }); }

    function draw() {
      var int = S.k === 'int', one = unit(D.scent), left = S.n - picks().length;
      text('intense', int ? ' Intense' : '');
      text('oil', int ? 30 : 20);
      text('strength', (int ? 'Intense' : 'Standard') + ', 50 mL');
      text('oilrow', (int ? 30 : 20) + '% perfume oil, sourced from France');
      text('p1', money(one));
      text('sub1', int ? 'Intense' : 'Standard');
      if (D.orig > one) {
        var less = 100 - Math.ceil(one * 100 / D.orig), buys = Math.floor(D.orig / one);
        text('less', less);
        text('lesspct', D.t ? (less + D.t.less) : (less + '% less'));
        text('buys', buys + (D.t ? (buys > 1 ? D.t.bn : D.t.b1) : (buys > 1 ? ' bottles' : ' bottle')));
      }
      [3, 5].forEach(function (n) {
        var full = setTotal(n, true), now = setTotal(n);
        text('p' + n, money(now));
        text('each' + n, money(Math.floor(now / n)));
        text('save' + n, money(full - now));
        text('sub' + n, int ? (D.t ? D.t.anyi : 'Any Intense scents') : (D.t ? D.t.any : 'Any scents'));
      });
      $$('.mp-csw button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.k === S.k); });
      $$('[data-gal]').forEach(function (g) { g.hidden = g.dataset.gal !== S.k && !!$('[data-gal="' + S.k + '"]'); });
      $$('.mp-ogrp').forEach(function (g) {
        var on = +g.dataset.n === S.n;
        g.classList.toggle('mp-on', on);
        var b = g.querySelector('.mp-orow');
        b.classList.toggle('mp-on', on);
        b.setAttribute('aria-checked', on);
        g.querySelector('[data-slots]').innerHTML = on && S.n > 1 ? slots() : '';
      });
      var opt = $('.mp-opt'); if (opt) opt.classList.toggle('mp-dim', S.n > 1);
      var row = $('#mp-buyrow');
      if (row) {
        row.classList.toggle('mp-set', S.n > 1);
        row.querySelector('.mp-qty').hidden = S.n > 1;
        root.querySelector('#mgx-pdp-form [name=id]').value = D.scent[S.k].id;
      }
      text('qty', S.qty);
      text('cta', S.n === 1 ? (D.t ? D.t.atc : 'Add to cart') : left ? 'Choose ' + left + ' more scent' + (left > 1 ? 's' : '') : 'Add ' + S.n + ' to cart');
      text('total', money(S.n === 1 ? (S.qty > 1 ? sale(one) : one) * S.qty : setTotal(S.n)));
      stick();
    }

    function slots() {
      var l = picks(), h = '';
      for (var i = 0; i < S.n; i++) {
        var s = l[i];
        h += '<li class="mp-ps-i"><div class="mp-ps-r">' + (s ? '<img src="' + esc(img(s)) + '" alt="">' : '<span class="mp-ps-plus" aria-hidden="true">+</span>') +
          '<span class="mp-ps-t"><small>Bottle ' + (i + 1) + '</small><b>' + (s ? 'No. ' + esc(s.no) : 'Not chosen yet') + '</b>' + (s && s.orig ? '<small>Inspired by ' + esc(s.orig) + '</small>' : '') + '</span>' +
          '<button type="button" class="mp-pslot mp-btn-s' + (s ? ' mp-on' : '') + '" data-act="open" aria-label="Bottle ' + (i + 1) + ' of ' + S.n + ': ' + (s ? 'No. ' + esc(s.no) + ', change scents' : 'empty, choose scents') + '">' + (s ? 'Change' : 'Choose') + '</button></div></li>';
      }
      return '<div class="mp-pslots" id="mp-pslots"><button type="button" class="mp-btn mp-ghost mp-bpbtn" data-act="open"><span>' + (l.length ? 'Change scents' : 'Choose scents') + '</span><span>' + l.length + ' of ' + S.n + '</span></button><ul class="mp-ps-l">' + h + '</ul><p class="mp-fine" role="status">' + l.length + ' of ' + S.n + ' scents chosen. Repeats are allowed.</p></div>';
    }
    function img(s) { return S.k === 'int' && s.int && s.int.img ? s.int.img : s.img; }

    /* ---------- scent list ---------- */
    function load() {
      if (scents) return Promise.resolve(scents);
      return fetch(D.list).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }).then(function (t) {
        var all = JSON.parse(new DOMParser().parseFromString(t, 'text/html').querySelector('[data-scents]').textContent);
        scents = [D.scent].concat(all.filter(function (s) { return s.std.id !== D.scent.std.id; }));
        return scents;
      });
    }
    function openList() {
      open('#mp-pcd');
      $('#mp-pcd-b').innerHTML = '<p class="mp-pc-n">Loading scents…</p>';
      load().then(list, function () { $('#mp-pcd-b').innerHTML = '<p class="mp-pc-n">The scent list did not load. Close this and try again.</p>'; });
    }
    function list() {
      var rows = scents.filter(function (s) {
        if (S.k === 'int' && !s.int) return false;
        return S.filter === 'all' || (S.filter === 'Uni' ? s.g !== 'Men' && s.g !== 'Women' : s.g === S.filter);
      });
      var chips = [['all', 'All'], ['Men', 'For him'], ['Women', 'For her'], ['Uni', 'Unisex']].map(function (c) {
        return '<button type="button" class="mp-chip" data-act="filter" data-v="' + c[0] + '" aria-pressed="' + (S.filter === c[0]) + '">' + c[1] + '</button>';
      }).join('');
      $('#mp-pcd-b').innerHTML = '<div class="mp-bp"><div class="mp-bp-top"><b>' + S.n + ' bottles · <span data-l="p"></span></b><button type="button" class="mp-link" data-act="clear">Clear all</button></div>' +
        '<p class="mp-bp-st" role="status" aria-live="polite"><b data-l="c"></b> · <span data-l="r"></span></p>' +
        '<div class="mp-rfilters" role="group" aria-label="Filter scents">' + chips + '</div>' +
        '<p class="mp-pc-n">' + (S.k === 'int' ? 'Intense, 30% perfume oil.' : 'Standard 50 ml. Use + and − to mix scents or repeat one.') + '</p><ul class="mp-bp-l">' +
        rows.map(function (s) {
          return '<li class="mp-bp-r" data-id="' + s.std.id + '"><img src="' + esc(img(s)) + '" alt="" loading="lazy" width="80" height="80"><span class="mp-bp-n"><b>No. ' + esc(s.no) + '</b><small>' + esc(s.orig) + '</small></span><div class="mp-bp-q" role="group" aria-label="Quantity of No. ' + esc(s.no) + '"><button type="button" class="mp-bp-b" data-act="pick" data-v="-1" aria-label="Remove one No. ' + esc(s.no) + '">−</button><output class="mp-bp-c"></output><button type="button" class="mp-bp-b" data-act="pick" data-v="1" aria-label="Add one No. ' + esc(s.no) + '">+</button></div></li>';
        }).join('') + '</ul><div class="mp-bp-f"><button type="button" class="mp-btn" data-act="close"><span data-l="d"></span><span data-l="p"></span></button></div></div>';
      count();
    }
    function count() {
      var l = picks(), rem = S.n - l.length, p = money(setTotal(S.n));
      var put = function (k, v) { $$('#mp-pcd [data-l="' + k + '"]').forEach(function (e) { e.textContent = v; }); };
      put('p', p); put('c', l.length + ' of ' + S.n + ' chosen'); put('r', rem ? rem + ' remaining' : 'set complete');
      put('d', rem ? 'Done · ' + rem + ' more to choose' : 'Done · ' + S.n + ' chosen');
      $$('.mp-bp-r').forEach(function (li) {
        var c = l.filter(function (s) { return String(s.std.id) === li.dataset.id; }).length, b = li.querySelectorAll('.mp-bp-b');
        li.classList.toggle('mp-on', c > 0);
        li.querySelector('.mp-bp-c').textContent = c;
        b[0].setAttribute('aria-disabled', !c); b[1].setAttribute('aria-disabled', !rem);
      });
    }

    /* ---------- layers ---------- */
    function open(sel) { lastFocus = document.activeElement; $('.mp-scrim').classList.add('mp-on'); var e = $(sel); e.classList.add('mp-on'); document.documentElement.classList.add('mp-lock'); e.querySelector('[data-act=close]').focus({ preventScroll: true }); }
    function close() {
      if (!$('.mp-scrim.mp-on')) return;
      $$('.mp-scrim,.mp-drawer,.mp-vmodal').forEach(function (e) { e.classList.remove('mp-on'); });
      document.documentElement.classList.remove('mp-lock');
      $('#mp-vm-body').innerHTML = '';
      draw();
      var back = lastFocus && lastFocus.isConnected ? lastFocus : $('[data-cta]');
      if (back) back.focus({ preventScroll: true });
    }

    /* ---------- cart ---------- */
    function add(items) {
      if (S.busy) return;
      S.busy = true;
      var cart = document.querySelector('cart-drawer') || document.querySelector('cart-notification'), err = $('[data-err]');
      var body = { items: items };
      if (cart) { body.sections = cart.getSectionsToRender().map(function (s) { return s.id; }).join(','); body.sections_url = location.pathname; cart.setActiveElement(document.activeElement); }
      err && (err.hidden = true);
      $$('[data-cta],.mp-stick .mp-btn').forEach(function (b) { b.setAttribute('aria-busy', 'true'); });
      fetch(window.routes.cart_add_url + '.js', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) })
        .then(function (r) { return r.json(); })
        .then(function (r) {
          if (r.status) throw new Error(r.description || r.message);
          if (!cart) { location.href = window.routes.cart_url; return; }
          if (window.publish && window.PUB_SUB_EVENTS) publish(PUB_SUB_EVENTS.cartUpdate, { source: 'product-form', productVariantId: items[0].id, cartData: r });
          cart.classList.remove('is-empty');
          cart.renderContents(r);
        })
        .catch(function (e) { if (err) { err.textContent = e.message || 'This could not be added to your cart. Please try again.'; err.hidden = false; } })
        .then(function () { S.busy = false; $$('[aria-busy]').forEach(function (b) { b.removeAttribute('aria-busy'); }); });
    }
    function cta() {
      if (S.n === 1) return add([{ id: D.scent[S.k].id, quantity: S.qty }]);
      var l = picks();
      if (l.length < S.n) return openList();
      var q = {}, order = [];
      l.forEach(function (s) { var id = s[S.k].id; if (!q[id]) { q[id] = 0; order.push(id); } q[id]++; });
      add(order.map(function (id) { return { id: id, quantity: q[id] }; }));
    }

    /* ---------- gallery ---------- */
    var gal = function () { return $$('[data-gal]').filter(function (g) { return !g.hidden; })[0]; };
    function galMark(g, i) {
      g.querySelectorAll('.mp-thumbs button').forEach(function (b, k) { b.setAttribute('aria-pressed', k === i); });
      var c = g.querySelector('.mp-gcount'); if (c) c.textContent = (i + 1) + ' / ' + g.querySelector('.mp-gtrack').children.length;
    }
    function galTo(i) {
      var g = gal(), t = g.querySelector('.mp-gtrack'), n = t.children.length;
      i = (i + n) % n; t.scrollTo({ left: i * t.clientWidth, behavior: reduce ? 'auto' : 'smooth' }); galMark(g, i);
    }
    var galAt = function () { var t = gal().querySelector('.mp-gtrack'); return Math.round(t.scrollLeft / t.clientWidth); };
    $$('[data-gal]').forEach(function (g) {
      var t = g.querySelector('.mp-gtrack'), tick, x0 = null;
      t.addEventListener('scroll', function () { clearTimeout(tick); tick = setTimeout(function () { if (t.clientWidth) galMark(g, Math.round(t.scrollLeft / t.clientWidth)); }, 60); });
      t.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); galTo(galAt() + (e.key === 'ArrowRight' ? 1 : -1)); } });
      t.addEventListener('pointerdown', function (e) { x0 = e.pointerType === 'mouse' ? e.clientX : null; });
      window.addEventListener('pointerup', function (e) { if (x0 === null) return; var d = e.clientX - x0; x0 = null; if (Math.abs(d) > 50) galTo(galAt() + (d < 0 ? 1 : -1)); });
    });

    /* ---------- slow rows: videos and Trustpilot ---------- */
    var paused = {};
    function rail(row, btn, key) {
      if (!row) return;
      paused[key] = reduce;
      var hold = false, seen = false;
      function sync() { btn.innerHTML = paused[key] ? ICON.play : ICON.pause; btn.setAttribute('aria-pressed', paused[key]); btn.setAttribute('aria-label', paused[key] ? 'Play the moving row' : 'Pause the moving row'); row.style.scrollSnapType = paused[key] ? '' : 'none'; }
      btn.addEventListener('click', function () { paused[key] = !paused[key]; sync(); });
      ['pointerdown', 'focusin', 'mouseenter', 'touchstart'].forEach(function (e) { row.addEventListener(e, function () { hold = true; }, { passive: true }); });
      ['mouseleave', 'focusout', 'touchend'].forEach(function (e) { row.addEventListener(e, function () { hold = false; }); });
      new IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; }).observe(row);
      sync();
      var timer = setInterval(function () {
        if (!row.isConnected) return clearInterval(timer);
        if (paused[key] || hold || !seen || $('.mp-vmodal.mp-on') || row.scrollWidth <= row.clientWidth) return;
        row.scrollLeft += 1;
        if (row.scrollLeft + row.clientWidth >= row.scrollWidth - 2) row.scrollLeft = 0;
      }, 30);
    }
    rail($('.mp-ugc-row'), $('.mp-rail-p'), 'v');
    rail($('.mp-tsm-r'), $('.mp-tsm-c [data-v=pause]'), 't');
    function slide(row, v) { if (row) row.scrollBy({ left: v * Math.round(row.clientWidth * 0.8), behavior: reduce ? 'auto' : 'smooth' }); }

    /* ---------- reviews ---------- */
    var shown = 1, stars = 'all';
    function reviews() {
      var uls = $$('.mp-rwall');
      uls.forEach(function (u, i) {
        u.hidden = stars === 'all' && i >= shown;
        u.querySelectorAll('.mp-rv').forEach(function (li) { li.hidden = stars !== 'all' && li.dataset.s !== stars; });
        if (stars !== 'all' && !u.querySelector('.mp-rv:not([hidden])')) u.hidden = true;
      });
      var b = $('[data-act=rmore]'); if (b) b.hidden = stars !== 'all' || shown >= uls.length;
      $$('[data-act=rfilter]').forEach(function (c) { c.setAttribute('aria-pressed', c.dataset.v === stars); });
    }

    /* ---------- sticky button ---------- */
    function stick() {
      var s = $('#mp-stick'), row = $('#mp-buyrow'), a = $('.mp-opt') || $('#mp-pdp-offer');
      if (!s || !row || !a) return;
      var b = row.getBoundingClientRect(), inView = b.top < innerHeight - 8 && b.bottom > 8;
      s.classList.toggle('mp-vis', a.getBoundingClientRect().top < innerHeight - 160 && !inView && root.getBoundingClientRect().bottom > innerHeight / 2);
    }
    addEventListener('scroll', stick, { passive: true });
    addEventListener('resize', stick);

    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-act]'); if (!t) return;
      var v = t.dataset.v, a = t.dataset.act;
      if (t.getAttribute('aria-disabled') === 'true') return;
      if (a === 'var') { S.k = t.dataset.k; draw(); }
      else if (a === 'popt') { S.n = +v; draw(); if (S.n > 1) load().catch(function () {}); }
      else if (a === 'qty') { S.qty = Math.min(10, Math.max(1, S.qty + +v)); draw(); }
      else if (a === 'cta') cta();
      else if (a === 'open') openList();
      else if (a === 'close') close();
      else if (a === 'filter') { S.filter = v; list(); $('#mp-pcd [data-act=filter][data-v="' + v + '"]').focus(); }
      else if (a === 'clear') { S.picks[S.k] = []; count(); }
      else if (a === 'pick') {
        var id = t.closest('.mp-bp-r').dataset.id, l = picks();
        if (+v > 0) l.push(scents.filter(function (s) { return String(s.std.id) === id; })[0]);
        else l.splice(l.map(function (s) { return String(s.std.id); }).lastIndexOf(id), 1);
        S.picks[S.k] = l; count();
      }
      else if (a === 'gal') galTo(+v);
      else if (a === 'gnav') galTo(galAt() + +v);
      else if (a === 'add') add([{ id: +t.dataset.id, quantity: 1 }]);
      else if (a === 'video') {
        open('#mp-vm');
        $('#mp-vm-body').innerHTML = '<video controls playsinline autoplay src="' + esc(t.dataset.src) + '"></video>';
      }
      else if (a === 'rail' && v !== 'pause') slide($('.mp-ugc-row'), +v);
      else if (a === 'tsm' && v !== 'pause') slide($('.mp-tsm-r'), +v);
      else if (a === 'wsc') slide($('.mp-wst-r'), +v);
      else if (a === 'rfilter') { stars = v; reviews(); }
      else if (a === 'rmore') { shown++; reviews(); }
      else if (a === 'jump') {
        var el = document.getElementById(v); if (!el) return;
        el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true });
      }
    });
    /* capture: the theme must not submit this form a second time. getAttribute, because form.id is the hidden "id" field */
    root.addEventListener('submit', function (e) { if (e.target.getAttribute('id') === 'mgx-pdp-form') { e.preventDefault(); e.stopPropagation(); cta(); } }, true);
    document.addEventListener('keydown', function (e) {
      if (!$('.mp-scrim.mp-on')) return;
      if (e.key === 'Escape') return close();
      if (e.key !== 'Tab') return;
      var box = $('.mp-drawer.mp-on,.mp-vmodal.mp-on'), els = box.querySelectorAll('button,video,a[href]'), first = els[0], last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    reviews();
    draw();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  document.addEventListener('shopify:section:load', init);
})();
