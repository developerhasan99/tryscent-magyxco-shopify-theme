/*
  <mgx-bundle-picks>: fills each bundle sub-line (snippets/mgx-bundle-picks.liquid) with the real variant's
  product title and image, read from the variant id in data-variant-id via the Storefront API (tokenless,
  in the shopper's market and language). Runs again whenever the cart drawer or /cart re-renders, because
  the element connects again. Ids that do not resolve, or a failed request, keep the server "Bottle n" text.
*/
(function () {
  if (!window.customElements || customElements.get('mgx-bundle-picks')) return;

  var API = '/api/2025-10/graphql.json';
  var S = window.Shopify || {};
  var country = /^[A-Z]{2}$/.test(S.country || '') ? S.country : '';
  var language = String(S.locale || document.documentElement.lang || '').replace('-', '_').toUpperCase();
  if (!/^[A-Z]{2}(_[A-Z]{2,4})?$/.test(language)) language = '';
  var storeKey = 'mgx-bundle-picks:' + country + ':' + language;

  var cache = {};
  try { cache = JSON.parse(sessionStorage.getItem(storeKey) || '{}') || {}; } catch (e) { cache = {}; }

  var waiting = [];
  var timer = null;

  function save() {
    try { sessionStorage.setItem(storeKey, JSON.stringify(cache)); } catch (e) {}
  }

  function fetchMissing(ids) {
    var ctx = [];
    if (country) ctx.push('country: ' + country);
    if (language) ctx.push('language: ' + language);
    var query =
      'query Picks($ids: [ID!]!)' + (ctx.length ? ' @inContext(' + ctx.join(', ') + ')' : '') +
      ' { nodes(ids: $ids) { ... on ProductVariant { id title image { url } product { title featuredImage { url } } } } }';
    return fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        query: query,
        variables: { ids: ids.map(function (id) { return 'gid://shopify/ProductVariant/' + id; }) }
      })
    })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (json) {
        var nodes = (json && json.data && json.data.nodes) || [];
        ids.forEach(function (id, i) {
          var n = nodes[i];
          if (!n || !n.product) return; // unresolved: leave the "Bottle n" text, do not cache
          var img = (n.image && n.image.url) || (n.product.featuredImage && n.product.featuredImage.url) || '';
          var title = n.product.title;
          if (n.title && n.title !== 'Default Title') title += ' - ' + n.title;
          cache[id] = { t: title, i: img };
        });
        save();
      })
      .catch(function () {});
  }

  function flush() {
    timer = null;
    var els = waiting;
    waiting = [];
    var missing = [];
    els.forEach(function (el) {
      el.ids().forEach(function (id) {
        if (!cache[id] && missing.indexOf(id) < 0) missing.push(id);
      });
    });
    var done = missing.length ? fetchMissing(missing.slice(0, 250)) : Promise.resolve();
    done.then(function () { els.forEach(function (el) { el.paint(); }); });
  }

  class MgxBundlePicks extends HTMLElement {
    connectedCallback() {
      this.paint();
      if (this.ids().some(function (id) { return !cache[id]; })) {
        waiting.push(this);
        if (!timer) timer = setTimeout(flush, 0);
      }
    }

    ids() {
      return Array.prototype.map
        .call(this.querySelectorAll('[data-variant-id]'), function (li) { return li.getAttribute('data-variant-id'); })
        .filter(function (id) { return /^\d+$/.test(id); });
    }

    paint() {
      if (!this.isConnected) return;
      this.querySelectorAll('[data-variant-id]').forEach(function (li) {
        var data = cache[li.getAttribute('data-variant-id')];
        if (!data || li.hasAttribute('data-painted')) return;
        var title = li.querySelector('.mgx-bundle-picks__title');
        var media = li.querySelector('.mgx-bundle-picks__media');
        if (title) title.textContent = data.t;
        if (media && data.i) {
          var img = document.createElement('img');
          img.src = data.i + (data.i.indexOf('?') < 0 ? '?' : '&') + 'width=96';
          img.alt = '';
          img.width = 48;
          img.height = 48;
          img.loading = 'lazy';
          media.appendChild(img);
        }
        li.hidden = false;
        li.setAttribute('data-painted', '');
      });
    }
  }

  customElements.define('mgx-bundle-picks', MgxBundlePicks);
})();
