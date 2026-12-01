/* MAGYX price compare v4 (1 Dec 2026): lazy data, never blocks search, same-size savings
   Shows designer retailer prices next to the matching MAGYX scent:
   1) on /search as a panel under the search header
   2) inside the header predictive-search dropdown as a "Compare price" card
   Data: window.MGX_PC_DATA or the JSON at data-src on this script tag. */
(function () {
  'use strict';
  if (window.__mgxPc) return; window.__mgxPc = true;

  var script = document.currentScript;
  var S = window.Shopify || {};
  var root = (S.routes && S.routes.root) || '/';
  var country = (S.country || 'US').toUpperCase();
  var active = (S.currency && S.currency.active) || 'USD';
  var DATA = null, MKT = null, magCache = {}, magDone = {}, loading = null;

  var css = '' +
    '.mgx-pc{max-width:var(--page-width,120rem);margin:0 auto 2.4rem;padding:0 1.5rem;font-family:inherit}' +
    '@media(min-width:750px){.mgx-pc{padding:0 5rem}}' +
    '.mgx-pc__box{border:1px solid rgba(16,15,13,.14);border-radius:12px;padding:1.6rem;background:#fff;color:#10100d}' +
    '.mgx-pc__top{display:flex;justify-content:space-between;align-items:baseline;gap:1rem;flex-wrap:wrap;margin-bottom:1.2rem}' +
    '.mgx-pc__eyebrow{font-size:1.1rem;letter-spacing:.12em;text-transform:uppercase;opacity:.65}' +
    '.mgx-pc__title{font-size:2rem;margin:.2rem 0 0;line-height:1.2}' +
    '.mgx-pc__rows{display:grid;gap:.8rem}' +
    '.mgx-pc__row{display:grid;grid-template-columns:1fr auto;gap:.2rem 1.6rem;align-items:center;border:1px solid rgba(16,15,13,.1);border-radius:10px;padding:1.1rem 1.4rem}' +
    '.mgx-pc__who{font-weight:600;font-size:1.4rem}' +
    '.mgx-pc__what{font-size:1.25rem;opacity:.7}' +
    '.mgx-pc__price{text-align:right;font-size:1.8rem;font-variant-numeric:tabular-nums}' +
    '.mgx-pc__per{text-align:right;font-size:1.15rem;opacity:.65;font-variant-numeric:tabular-nums}' +
    '.mgx-pc__row--us{border:2px solid #1f7a4d;background:#eef7f1}' +
    '.mgx-pc__badge{display:inline-block;font-size:1rem;letter-spacing:.08em;text-transform:uppercase;background:#1f7a4d;color:#fff;border-radius:99px;padding:.2rem .7rem;margin-left:.6rem;vertical-align:.2rem}' +
    '.mgx-pc__mk{font-size:.95rem;letter-spacing:.08em;text-transform:uppercase;border:1px solid rgba(16,15,13,.2);border-radius:99px;padding:.1rem .6rem;margin-left:.6rem;font-weight:500;opacity:.75}' +
    '.mgx-pc__save{grid-column:1/-1;display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;border-top:1px dashed rgba(31,122,77,.45);margin-top:.8rem;padding-top:.9rem;font-size:1.35rem}' +
    '.mgx-pc__save strong{color:#1f7a4d}' +
    '.mgx-pc__atc{font:inherit;font-size:1.35rem;background:#10100d;color:#fff;border:0;border-radius:99px;padding:.9rem 1.8rem;cursor:pointer}' +
    '.mgx-pc__more{margin-top:.8rem;background:none;border:0;font:inherit;font-size:1.3rem;text-decoration:underline;cursor:pointer;padding:0;color:inherit}' +
    '.mgx-pc__rating{display:flex;align-items:center;gap:.15rem;font-size:1.3rem;margin:.3rem 0 .2rem}' +
    '.mgx-pc__rating strong{margin-left:.4rem}' +
    '.mgx-pc__star{color:rgba(16,15,13,.2);font-size:1.5rem;line-height:1}' +
    '.mgx-pc__star.is-on{color:#00b67a}' +
    '.mgx-pc__star.is-half{background:linear-gradient(90deg,#00b67a 50%,rgba(16,15,13,.2) 50%);-webkit-background-clip:text;background-clip:text;color:transparent}' +
    '.mgx-pc__fine{margin-top:1.2rem;font-size:1.1rem;opacity:.65;line-height:1.5}' +
    '.mgx-pc-card{display:flex;justify-content:space-between;align-items:center;gap:1rem;padding:1.1rem 1.6rem;margin:.8rem;border:2px solid #1f7a4d;border-radius:10px;background:#eef7f1;color:#10100d;text-decoration:none;font-size:1.35rem}' +
    '.mgx-pc-card strong{color:#1f7a4d}' +
    '.mgx-pc-card__go{white-space:nowrap;text-decoration:underline}' +
    '@media(max-width:520px){.mgx-pc__box{padding:1.2rem}.mgx-pc__row{padding:1rem 1.2rem}.mgx-pc__row--us{grid-template-columns:1fr}.mgx-pc__row--us .mgx-pc__price,.mgx-pc__row--us .mgx-pc__per{text-align:left}.mgx-pc-card{flex-direction:column;align-items:flex-start;gap:.4rem;padding:1rem 1.2rem;font-size:1.3rem}}';

  function addCss() { var s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function money(v, cur) {
    try { return new Intl.NumberFormat('en', { style: 'currency', currency: cur, minimumFractionDigits: 2 }).format(v); }
    catch (e) { return cur + ' ' + v.toFixed(2); }
  }
  function toActive(v, cur) { // retailer currency -> store active currency (via USD)
    if (cur === active) return v;
    var fx = DATA.fx_to_usd; if (!fx[cur] || !fx[active]) return null;
    return v * fx[cur] / fx[active];
  }
  function norm(q) { return (q || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function dl(a, b) { // Damerau-Levenshtein (optimal string alignment)
    var m = a.length, n = b.length, d = [], i, j;
    if (Math.abs(m - n) > 2) return 99;
    for (i = 0; i <= m; i++) { d[i] = [i]; }
    for (j = 0; j <= n; j++) d[0][j] = j;
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) {
      var c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[m][n];
  }
  function match(q) {
    q = norm(q); if (q.length < 3) return null;
    var best = null, score = 0;
    DATA.scents.forEach(function (s) {
      s.keys.forEach(function (k) {
        k = norm(k);
        var sc = 0;
        if (q === k) sc = 100; else if (k.length >= 4 && (' ' + q + ' ').indexOf(' ' + k + ' ') > -1) sc = 50 + k.length; // whole words only: 'olympea' must not hit a 1-letter key else if (k.indexOf(q) === 0) sc = 50 + q.length; // 'born in roma uom' -> Uomo, not the shorter 'born in roma'
        else if (q.length >= 4) { // typos and partial names: "bron in roma", "baccara", "tobaco vanille"
          var tol = q.length >= 9 ? 2 : 1, d1 = dl(q, k), d2 = q.length < k.length ? dl(q, k.slice(0, q.length)) : 99;
          if (d1 <= tol) sc = 45 - d1; else if (d2 <= tol) sc = 25 - d2;
        }
        if (sc > score) { score = sc; best = s; }
      });
    });
    return best;
  }
  function oilOf(t) { var m = (t || '').match(/(\d{2})\s*%/); return m ? +m[1] : 21; }
  function magyx(s) { // live MAGYX price in the shopper's market currency
    if (magCache[s.handle]) return magCache[s.handle];
    var P = window.MGX_PC_PRICES && window.MGX_PC_PRICES[s.handle];
    if (P && P.variant) { // rendered by Liquid on the search page: no network call, no layout jump
      var ml0 = parseInt(((P.title || '').match(/(\d+)\s*ml/i) || [0, 50])[1], 10);
      magDone[s.handle] = { price: P.price / 100, ml: ml0, oil: oilOf(P.title), variant: P.variant, url: root + 'products/' + s.handle, title: '' };
      return (magCache[s.handle] = Promise.resolve(magDone[s.handle]));
    }
    magCache[s.handle] = fetch(root + 'products/' + s.handle + '.js').then(function (r) { return r.json(); }).then(function (p) {
      var v = p.variants.filter(function (x) { return x.available; })[0] || p.variants[0];
      var ml = parseInt((v.title.match(/(\d+)\s*ml/i) || [0, 50])[1], 10);
      var o = { price: v.price / 100, ml: ml, oil: oilOf(v.title), variant: v.id, url: root + 'products/' + s.handle, title: p.title };
      magDone[s.handle] = o; return o;
    });
    return magCache[s.handle];
  }
  function fromActive(v, cur) { // store checkout currency -> market display currency
    if (cur === active) return v;
    var fx = DATA.fx_to_usd; if (!fx[cur] || !fx[active]) return null;
    return v * fx[active] / fx[cur];
  }
  function ref(list, ml) { // store row to compare against: cheapest same-size bottle, else cheapest per ml
    var same = list.filter(function (x) { return x.ml === ml; }).sort(function (a, b) { return a.p - b.p; })[0];
    if (same) return { row: same, same: true };
    return { row: list.slice().sort(function (a, b) { return a.p / a.ml - b.p / b.ml; })[0], same: false };
  }
  function rows(s) {
    return (s[MKT] || []).map(function (r) {
      var a = toActive(r.p, DATA.markets[MKT].cur);
      return { r: r.r, p: r.p, ml: r.ml, m: r.m, act: a, perAct: a == null ? null : a / r.ml * 100 };
    }).filter(function (x) { return x.act != null; }).sort(function (a, b) { return a.act - b.act; });
  }

  function beat(list, m) { // runtime guard: never show a retailer at or below MAGYX, total or per ml, in the live checkout currency
    var per = m.price / m.ml * 100;
    return list.filter(function (x) { return x.act > m.price && x.perAct > per; });
  }

  function stars() { // store rating, set in the data file (Trustpilot 4.3 as of 1 Dec 2026)
    var r = DATA.rating; if (!r || !r.value) return '';
    var full = Math.round(r.value * 2) / 2, h = '';
    for (var i = 1; i <= 5; i++) h += '<span class="mgx-pc__star' + (i <= full ? ' is-on' : (i - 0.5 === full ? ' is-half' : '')) + '">★</span>';
    return '<div class="mgx-pc__rating" aria-label="Rated ' + r.value + ' out of 5 on ' + esc(r.source) + '">' + h +
      ' <strong>' + r.value.toFixed(1) + '/5</strong> on ' + esc(r.source) + '</div>';
  }
  function panelHtml(s, m, list, open) {
    var cur = DATA.markets[MKT].cur;
    var mp = fromActive(m.price, cur); if (mp == null) { mp = m.price; cur = active; }
    var rf = ref(list, m.ml), magPer = mp / m.ml * 100, refPer = rf.row.p / rf.row.ml * 100;
    var save = refPer * m.ml / 100 - mp, pct = Math.round((1 - magPer / refPer) * 100);
    var vs = 'vs the same ' + m.ml + ' ml at ' + esc(rf.row.r) + (rf.same ? '' : '\'s per-ml price');
    var billed = cur !== active ? ' · charged as ' + money(m.price, active) + ' at checkout' : '';
    var shown = open ? list : list.slice(0, 4);
    var h = '<div class="mgx-pc__box" id="mgx-price-compare"><div class="mgx-pc__top"><div><div class="mgx-pc__eyebrow">Price compare · ' + esc(s.house) + '</div>' +
      '<h2 class="mgx-pc__title">' + esc(s.name) + ': designer price vs MAGYX</h2></div></div><div class="mgx-pc__rows">' +
      '<div class="mgx-pc__row mgx-pc__row--us"><div><div class="mgx-pc__who">MAGYX No. ' + esc(s.no) + '<span class="mgx-pc__badge">Best price</span></div>' +
      stars() + '<div class="mgx-pc__what">Inspired by ' + esc(s.house + ' ' + s.name) + ' · Eau de Parfum · ' + (m.oil || 21) + '% oil · ' + m.ml + ' ml</div></div>' +
      '<div><div class="mgx-pc__price">' + (cur !== active ? '≈ ' : '') + money(mp, cur) + '</div><div class="mgx-pc__per">' + money(magPer, cur) + ' / 100 ml' + billed + '</div></div>' +
      '<div class="mgx-pc__save"><span>Save <strong>' + (cur !== active ? '≈ ' : '') + money(save, cur) + '</strong> ' + vs + ', <strong>' + pct + '% less</strong> per ml.</span>' +
      '<button class="mgx-pc__atc" type="button" data-variant="' + m.variant + '">Add to cart</button></div></div>';
    shown.forEach(function (x) {
      h += '<div class="mgx-pc__row"><div><div class="mgx-pc__who">' + esc(x.r) + (x.m ? ' <span class="mgx-pc__mk">Marketplace</span>' : '') + '</div>' +
        '<div class="mgx-pc__what">' + esc(s.house + ' ' + s.name) + ' · ' + x.ml + ' ml</div></div>' +
        '<div><div class="mgx-pc__price">' + money(x.p, cur) + '</div><div class="mgx-pc__per">' + money(x.p / x.ml * 100, cur) + ' / 100 ml</div></div></div>';
    });
    h += '</div>';
    if (!open && list.length > 4) h += '<button class="mgx-pc__more" type="button">Show all ' + list.length + ' stores</button>';
    h += '<p class="mgx-pc__fine">Store prices are the listed price of the original designer fragrance, checked ' + esc(DATA.captured) +
      (cur !== active ? '. MAGYX is charged in ' + active + ' at checkout; the ' + cur + ' figure uses the ' + esc(DATA.fx_date) + ' mid-market rate, so your card may show a slightly different amount' : '') +
      '. Prices change, so check the store for today\'s price. MAGYX is not affiliated with, endorsed by or sponsored by any brand or store named here. Names are used only to describe the scent that inspired ours.</p></div>';
    return h;
  }

  function refreshBubble() { // Dawn cart icon count
    fetch(root + '?sections=cart-icon-bubble').then(function (r) { return r.json(); }).then(function (j) {
      var el = document.getElementById('cart-icon-bubble'); if (!el || !j['cart-icon-bubble']) return;
      var t = document.createElement('div'); t.innerHTML = j['cart-icon-bubble'];
      var n = t.querySelector('.shopify-section') || t; el.innerHTML = n.innerHTML;
    }).catch(function () {});
  }
  function bind(el, s, m, list) {
    el.addEventListener('click', function (e) {
      var b = e.target.closest('.mgx-pc__atc');
      if (b) {
        b.disabled = true; b.textContent = 'Adding…';
        fetch(root + 'cart/add.js', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: [{ id: +b.dataset.variant, quantity: 1 }] }) })
          .then(function (r) { if (!r.ok) throw 0; b.textContent = 'Added ✓'; document.dispatchEvent(new CustomEvent('cart:refresh')); refreshBubble(); })
          .catch(function () { b.disabled = false; b.textContent = 'Add to cart'; });
      }
      if (e.target.closest('.mgx-pc__more')) { el.innerHTML = panelHtml(s, m, list, true); }
    });
  }

  function searchPage() {
    if (!/\/search\/?$/.test(location.pathname)) return;
    var q = new URLSearchParams(location.search).get('q');
    var s = match(q); if (!s) return;
    var list = rows(s); if (!list.length) return;
    var put = function (m) {
      list = beat(list, m); if (!list.length) return;
      var el = document.createElement('div'); el.className = 'mgx-pc';
      el.innerHTML = panelHtml(s, m, list, false); bind(el, s, m, list);
      var anchor = document.querySelector('.template-search__header') || document.querySelector('main h1');
      if (anchor) anchor.insertAdjacentElement('afterend', el);
    };
    magyx(s); if (magDone[s.handle]) put(magDone[s.handle]); else magyx(s).then(put);
  }

  function predictive() {
    document.querySelectorAll('predictive-search').forEach(function (ps) {
      if (ps.__mgx) return; ps.__mgx = true;
      var input = ps.querySelector('input[name="q"]'); if (!input) return;
      var draw = function (box, s, list, m) {
        var cur = DATA.markets[MKT].cur, mp = fromActive(m.price, cur);
        var low = ref(list, m.ml).row; var a = document.createElement('a');
        a.className = 'mgx-pc-card'; a.dataset.no = s.no;
        a.href = root + 'search?q=' + encodeURIComponent(s.house + ' ' + s.name) + '#mgx-price-compare';
        a.innerHTML = '<span>' + esc(s.name) + ' ' + low.ml + ' ml: <strong>' + money(low.p, cur) + '</strong> at ' + esc(low.r) + ' · MAGYX No. ' + esc(s.no) + ' ' + m.ml + ' ml: <strong>' + (mp == null ? money(m.price, active) : (cur !== active ? '≈ ' : '') + money(mp, cur)) + '</strong></span><span class="mgx-pc-card__go">Compare prices →</span>';
        var o = box.querySelector('.mgx-pc-card'); if (o) o.remove();
        box.insertBefore(a, box.firstChild);
      };
      var render = function () {
        try {
          var box = ps.querySelector('[id^="predictive-search-results"]'); // only once Dawn has drawn its results
          if (!box || !(ps.hasAttribute('open') || ps.hasAttribute('results'))) { var o2 = ps.querySelector('.mgx-pc-card'); if (o2) o2.remove(); return; }
          var old = box.querySelector('.mgx-pc-card'); var s = match(input.value);
          if (!s) { if (old) old.remove(); return; }
          var list = rows(s); if (!list.length) { if (old) old.remove(); return; }
          if (old && old.dataset.no === s.no) return;
          if (magDone[s.handle]) { list = beat(list, magDone[s.handle]); if (!list.length) { if (old) old.remove(); return; } return draw(box, s, list, magDone[s.handle]); } // same frame as Dawn's results when prefetched
          magyx(s).then(function () { render(); });
        } catch (e) {}
      };
      var queue = function () { if (ps.__mgxF) return; ps.__mgxF = requestAnimationFrame(function () { ps.__mgxF = 0; render(); }); };
      new MutationObserver(queue).observe(ps, { childList: true, subtree: true });
      input.addEventListener('input', function () { // prefetch MAGYX price while Dawn is still fetching its results
        try { var s = match(input.value); if (s && rows(s).length) magyx(s); } catch (e) {}
        queue();
      });
      queue();
    });
  }

  function start(d) {
    DATA = d;
    MKT = country === 'US' ? 'US' : (country === 'GB' ? 'GB' : (DATA.markets[country] ? country : null));
    if (!MKT) return; // markets without retailer data show nothing
    addCss();
    try { searchPage(); } catch (e) {}
    try { predictive(); } catch (e) {}
  }
  function load() { // data is fetched only when someone is about to search
    if (loading || DATA) return loading;
    loading = (window.MGX_PC_DATA ? Promise.resolve(window.MGX_PC_DATA)
      : (script && script.dataset.src ? fetch(script.dataset.src).then(function (r) { return r.json(); }) : Promise.reject()))
      .then(start).catch(function () {});
    return loading;
  }
  var onSearch = /\/search\/?$/.test(location.pathname) && new URLSearchParams(location.search).get('q');
  if (onSearch && window.MGX_PC_DATA) start(window.MGX_PC_DATA); // inlined on /search: draws before first paint
  else if (onSearch) load();
  var arm = function (e) {
    var t = e.target; if (!t || !t.closest) return;
    if (!t.closest('predictive-search, details-modal, .header__search, .search-modal, input[name="q"]')) return;
    document.removeEventListener('focusin', arm, true); document.removeEventListener('pointerdown', arm, true);
    load();
  };
  document.addEventListener('focusin', arm, true); document.addEventListener('pointerdown', arm, true);
})();
