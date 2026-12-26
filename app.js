/* NEBU v7 — cart, wishlist, shop filters, product page, checkout, order */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var PRODUCTS = window.NEBU_PRODUCTS || [];
  var CART_KEY = 'nebu.cart.v2', WISH_KEY = 'nebu.wish.v1', ORDER_KEY = 'nebu.order.v1';
  var FREE_SHIP = 2500;
  var SHIP = { standard: 60, express: 90, pickup: 0 };
  var COUPON_KEY = 'nebu.coupon.v1';
  var COUPONS = { NEBU10: { pct: 10, label: '10% off' }, FIRST100: { off: 100, label: 'EGP 100 off' } };
  var coupon = read(COUPON_KEY, null);
  function discountOn(sub) {
    if (!coupon || !COUPONS[coupon]) return 0;
    var c = COUPONS[coupon];
    return c.pct ? Math.round(sub * c.pct / 100) : Math.min(c.off, sub);
  }
  function setCoupon(code) {
    code = (code || '').trim().toUpperCase();
    if (!code) { coupon = null; write(COUPON_KEY, null); return { ok: true, msg: 'Code removed.' }; }
    if (!COUPONS[code]) { coupon = null; write(COUPON_KEY, null); return { ok: false, msg: 'That code is not valid.' }; }
    coupon = code; write(COUPON_KEY, code);
    return { ok: true, msg: COUPONS[code].label + ' applied.' };
  }
  function shipProgress() {
    var sub = subtotal();
    return { sub: sub, left: Math.max(0, FREE_SHIP - sub), pct: Math.min(100, Math.round(sub / FREE_SHIP * 100)) };
  }
  var SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
  /* Business WhatsApp number: digits only, country code first. Change it here only. */
  var WA = '201205201537';

  function read(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key)); return v || fallback; } catch (e) { return fallback; }
  }
  function write(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }
  function byId(id) { return PRODUCTS.filter(function (p) { return p.id === id; })[0] || null; }
  function money(n) { return 'EGP ' + Number(n).toLocaleString('en-US'); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }

  /* ---------------- toast ---------------- */
  var toastEl = $('[data-toast]'), toastTimer;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg; toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 2800);
  }

  /* ---------------- mobile menu ---------------- */
  var menuPanel = $('[data-menu-panel]'), burger = $('[data-menu-open]');
  if (burger && menuPanel) burger.addEventListener('click', function () {
    menuPanel.hidden = !menuPanel.hidden;
    burger.setAttribute('aria-expanded', String(!menuPanel.hidden));
  });
  $$('[data-menu-close]').forEach(function (a) {
    a.addEventListener('click', function () { if (menuPanel) menuPanel.hidden = true; });
  });

  /* ---------------- cart ---------------- */
  var cart = read(CART_KEY, []).filter(function (l) { return l && byId(l.id) && l.qty > 0; });
  var scrim = $('[data-scrim]'), cartPanel = $('[data-cart-panel]');
  var drawerItems = $('[data-cart-items]'), drawerEmpty = $('[data-cart-empty]');
  var cartCount = $('[data-cart-count]'), drawerTotal = $('[data-cart-total]');

  function subtotal() { return cart.reduce(function (n, l) { return n + byId(l.id).price * l.qty; }, 0); }
  function count() { return cart.reduce(function (n, l) { return n + l.qty; }, 0); }
  function saveCart() { write(CART_KEY, cart); renderAll(); }

  function addToCart(id, size, qty) {
    var line = cart.filter(function (l) { return l.id === id && l.size === size; })[0];
    if (line) line.qty += qty; else cart.push({ id: id, size: size, qty: qty });
    saveCart();
  }
  function setQty(id, size, qty) {
    cart = cart.map(function (l) {
      if (l.id === id && l.size === size) l.qty = qty;
      return l;
    }).filter(function (l) { return l.qty > 0; });
    saveCart();
  }
  function removeLine(id, size) {
    cart = cart.filter(function (l) { return !(l.id === id && l.size === size); });
    saveCart();
  }

  function lineRow(l, ix) {
    var p = byId(l.id);
    return '<li class="line">' +
      '<a class="line__link" href="' + p.slug + '.html"><img class="line__img" src="' + p.img + '" alt="' + esc(p.name) + '" width="78" height="104" loading="lazy"></a>' +
      '<div><a class="line__name" href="' + p.slug + '.html">' + esc(p.name) + '</a>' +
      '<p class="line__meta">' + esc(p.color) + ' · SIZE ' + esc(l.size) + '</p>' +
      '<div class="line__ctl"><span class="stepper"><button type="button" data-line-qty="-1" data-id="' + p.id + '" data-size="' + esc(l.size) + '" aria-label="Decrease quantity">−</button>' +
      '<span>' + l.qty + '</span>' +
      '<button type="button" data-line-qty="1" data-id="' + p.id + '" data-size="' + esc(l.size) + '" aria-label="Increase quantity">+</button></span>' +
      '<button class="line__rm" type="button" data-line-rm data-id="' + p.id + '" data-size="' + esc(l.size) + '">REMOVE</button>' +
      '</div></div>' +
      '<div class="line__price">' + money(p.price * l.qty) + '</div></li>';
  }

  function renderShipBar() {
    var fill = $('[data-ship-fill]'), note = $('[data-ship-note]');
    var sp = shipProgress();
    if (fill) fill.style.width = sp.pct + '%';
    if (note) {
      note.innerHTML = sp.left === 0
        ? 'Free shipping unlocked.'
        : 'EGP ' + sp.left.toLocaleString('en-US') + ' away from free shipping.';
    }
  }
  function renderDiscount() {
    var sub = subtotal(), disc = discountOn(sub);
    [['[data-cart-disc-row]', '[data-cart-disc]'], ['[data-sum-disc-row]', '[data-sum-disc]'],
     ['[data-co-disc-row]', '[data-co-disc]']].forEach(function (pair) {
      var row = $(pair[0]), val = $(pair[1]);
      if (row) row.hidden = !disc;
      if (val && disc) val.textContent = '\u2212 ' + money(disc);
    });
    $$('[data-coupon-code],[data-sum-disc-code],[data-co-disc-code]').forEach(function (el) {
      el.textContent = coupon || '';
    });
  }

  function renderDrawer() {
    if (cartCount) cartCount.textContent = String(count());
    if (drawerTotal) drawerTotal.textContent = money(subtotal());
    if (drawerEmpty) drawerEmpty.hidden = cart.length > 0;
    if (!drawerItems) return;
    drawerItems.innerHTML = cart.map(function (l) {
      var p = byId(l.id);
      return '<li><span class="cart__name">' + esc(p.name) + ' <em>· ' + esc(l.size) + '</em>' +
        '<br><span class="cart__qty">' +
        '<button type="button" data-line-qty="-1" data-id="' + p.id + '" data-size="' + esc(l.size) + '" aria-label="Decrease">−</button>' +
        '<b>' + l.qty + '</b>' +
        '<button type="button" data-line-qty="1" data-id="' + p.id + '" data-size="' + esc(l.size) + '" aria-label="Increase">+</button>' +
        '</span></span>' +
        '<span class="cart__price">' + money(p.price * l.qty) + '</span></li>';
    }).join('');
  }

  function renderCartPage() {
    var host = $('[data-cart-lines]');
    if (!host) return;
    var empty = $('[data-cart-page-empty]'), full = $('[data-cart-page-full]');
    if (empty) empty.hidden = cart.length > 0;
    if (full) full.hidden = cart.length === 0;
    host.innerHTML = cart.map(lineRow).join('');
    var sub = subtotal();
    var ship = sub >= FREE_SHIP || sub === 0 ? 0 : SHIP.standard;
    var set = function (sel, val) { var el = $(sel); if (el) el.textContent = val; };
    var disc = discountOn(sub);
    set('[data-sum-sub]', money(sub));
    set('[data-sum-ship]', ship === 0 ? 'Free' : money(ship));
    set('[data-sum-total]', money(sub + ship - disc));
    set('[data-sum-count]', count() + (count() === 1 ? ' PIECE' : ' PIECES'));
    var hint = $('[data-sum-hint]');
    if (hint) {
      var left = FREE_SHIP - sub;
      hint.textContent = sub === 0 ? '' : (left > 0 ? 'Add ' + money(left) + ' for free shipping.' : 'Free shipping unlocked.');
    }
  }

  function openCart() { if (cartPanel) { cartPanel.hidden = false; if (scrim) scrim.hidden = false; } }
  function closeCart() { if (cartPanel) { cartPanel.hidden = true; if (scrim) scrim.hidden = true; } }
  var openBtn = $('[data-cart-open]'), closeBtn = $('[data-cart-close]');
  if (openBtn) openBtn.addEventListener('click', openCart);
  if (closeBtn) closeBtn.addEventListener('click', closeCart);
  if (scrim) scrim.addEventListener('click', closeCart);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeCart(); if (menuPanel) menuPanel.hidden = true; }
  });

  document.addEventListener('click', function (e) {
    var q = e.target.closest ? e.target.closest('[data-line-qty]') : null;
    if (q) {
      var id = q.getAttribute('data-id'), size = q.getAttribute('data-size');
      var line = cart.filter(function (l) { return l.id === id && l.size === size; })[0];
      if (line) setQty(id, size, line.qty + parseInt(q.getAttribute('data-line-qty'), 10));
      return;
    }
    var rm = e.target.closest ? e.target.closest('[data-line-rm]') : null;
    if (rm) { removeLine(rm.getAttribute('data-id'), rm.getAttribute('data-size')); toast('Removed from cart'); }
  });

  /* add-to-cart from cards and product page */
  $$('[data-add]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-add');
      var p = byId(id);
      if (!p) return;
      addToCart(id, btn.getAttribute('data-size') || 'M', 1);
      toast(p.name + ' added to cart');
    });
  });

  /* ---------------- wishlist ---------------- */
  var wish = read(WISH_KEY, []);
  function inWish(id) { return wish.indexOf(id) > -1; }
  function paintWish() {
    $$('[data-wish]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(inWish(b.getAttribute('data-wish'))));
    });
    var n = $('[data-wish-count]');
    if (n) n.textContent = String(wish.length);
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-wish]') : null;
    if (!b) return;
    e.preventDefault();
    var id = b.getAttribute('data-wish');
    if (inWish(id)) { wish = wish.filter(function (x) { return x !== id; }); toast('Removed from wishlist'); }
    else { wish.push(id); toast('Saved to wishlist'); }
    write(WISH_KEY, wish); paintWish();
    renderWishPage();
  });
  function renderWishPage() {
    var host = $('[data-wish-grid]');
    if (!host) return;
    var items = wish.map(byId).filter(Boolean);
    var empty = $('[data-wish-empty]');
    if (empty) empty.hidden = items.length > 0;
    host.innerHTML = items.map(function (p) { return cardHTML(p); }).join('');
    paintWish();
  }

  function cardHTML(p) {
    return '<article class="card" data-item data-cat="' + p.cat + '" data-name="' + esc(p.name) + '" data-price="' + p.price + '" data-order="' + p.order + '" data-tags="' + esc(p.tags) + '">' +
      '<a class="card__media" href="' + p.slug + '.html"><img src="' + p.img + '" width="660" height="917" alt="' + esc(p.alt) + '" loading="lazy" decoding="async"></a>' +
      '<button class="card__fav" type="button" data-wish="' + p.id + '" aria-pressed="' + inWish(p.id) + '" aria-label="Save ' + esc(p.name) + ' to wishlist">' +
      '<svg viewBox="0 0 24 24"><use href="#i-heart"/></svg></button>' +
      '<div class="card__bar"><div class="card__meta"><h3><a href="' + p.slug + '.html">' + esc(p.name) + '</a></h3><p>EGP ' + p.price.toLocaleString('en-US') + '</p></div>' +
      '<button class="card__add" type="button" aria-label="Add ' + esc(p.name) + ' to cart" data-add="' + p.id + '"><svg width="17" height="17"><use href="#i-cart"/></svg></button></div></article>';
  }

  /* ---------------- search ---------------- */
  $$('[data-search-form]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = ($('[data-search-input]', form).value || '').trim();
      if (!q) return;
      var here = location.pathname.split('/').pop() || 'index.html';
      if (here === 'shop.html') {
        if (shopSearch) shopSearch.value = q;
        applyShop();
        toast('Showing results for "' + q + '"');
      } else {
        location.href = 'shop.html?q=' + encodeURIComponent(q);
      }
    });
  });

  /* ---------------- shop filters ---------------- */
  var grid = $('[data-shop-grid]');
  var shopSearch = $('[data-shop-search]');

  function pressed(sel, attr) {
    return $$(sel).filter(function (c) { return c.getAttribute('aria-pressed') === 'true'; })
      .map(function (c) { return c.getAttribute(attr); });
  }
  function pickGroup(sel, attr, allValue) {
    var on = pressed(sel, attr);
    var all = $$(sel).filter(function (c) { return c.getAttribute(attr) === allValue; })[0];
    if (!on.length || on.indexOf(allValue) > -1) { if (all) all.setAttribute('aria-pressed', 'true'); return []; }
    if (all) all.setAttribute('aria-pressed', 'false');
    return on;
  }

  function filterState() {
    var q = (shopSearch && shopSearch.value ? shopSearch.value : '').trim().toLowerCase();
    if (!q) {
      var head = $('[data-search-input]');
      var here = (location.pathname.split('/').pop() || 'index.html');
      if (here === 'shop.html' && head && head.value) q = head.value.trim().toLowerCase();
    }
    var priceEl = $('[data-price]');
    return {
      q: q,
      cats: pickGroup('[data-cat]', 'data-cat', 'all'),
      colours: pickGroup('[data-colour]', 'data-colour', 'all'),
      sizes: pressed('[data-size-f]', 'data-size-f'),
      price: priceEl ? priceEl.value : 'all',
      sort: (function () { var s2 = $('[data-sort]'); return s2 ? s2.value : 'featured'; })()
    };
  }

  function matches(card, st) {
    var price = +card.getAttribute('data-price');
    if (st.cats.length && st.cats.indexOf(card.getAttribute('data-cat')) < 0) return false;
    if (st.colours.length && st.colours.indexOf(card.getAttribute('data-colour')) < 0) return false;
    if (st.sizes.length) {
      var sizes = (card.getAttribute('data-sizes') || '').split(' ');
      var okSize = st.sizes.some(function (s3) { return sizes.indexOf(s3) > -1; });
      if (!okSize) return false;
    }
    if (st.price === 'lt2000' && price >= 2000) return false;
    if (st.price === 'gt2000' && price < 2000) return false;
    if (st.q) {
      var hay = (card.getAttribute('data-name') + ' ' + card.getAttribute('data-tags') + ' ' + card.getAttribute('data-colour')).toLowerCase();
      if (hay.indexOf(st.q) < 0) return false;
    }
    return true;
  }

  function applyShop() {
    if (!grid) return;
    var st = filterState();
    var shown = 0;
    $$('[data-item]', grid).forEach(function (c) {
      var show = matches(c, st);
      c.style.display = show ? '' : 'none';
      if (show) shown++;
    });
    var empty = $('[data-empty]');
    if (empty) empty.hidden = shown > 0;
    var cnt = $('[data-count]');
    if (cnt) {
      var bits = [];
      if (st.q) bits.push('FOR "' + st.q.toUpperCase() + '"');
      if (st.colours.length) bits.push(st.colours.join(' / ').toUpperCase());
      if (st.sizes.length) bits.push('SIZE ' + st.sizes.join(' '));
      cnt.textContent = shown + (shown === 1 ? ' PIECE' : ' PIECES') + (bits.length ? ' · ' + bits.join(' · ') : '');
    }
    var clear = $('[data-clear]');
    if (clear) {
      var active = st.q || st.cats.length || st.colours.length || st.sizes.length || st.price !== 'all';
      clear.hidden = !active;
    }
    syncURL(st);
  }

  function syncURL(st) {
    if (!grid || !history.replaceState) return;
    var params = new URLSearchParams();
    if (st.q) params.set('q', st.q);
    if (st.cats.length) params.set('cat', st.cats[0]);
    if (st.colours.length) params.set('colour', st.colours.join(','));
    if (st.sizes.length) params.set('size', st.sizes.join(','));
    if (st.price !== 'all') params.set('price', st.price);
    if (st.sort !== 'featured') params.set('sort', st.sort);
    var qs = params.toString();
    history.replaceState(null, '', location.pathname + (qs ? '?' + qs : ''));
  }

  function sortCards(v) {
    if (!grid) return;
    var cards = $$('[data-item]', grid);
    cards.sort(function (a, b) {
      if (v === 'price-asc') return +a.getAttribute('data-price') - +b.getAttribute('data-price');
      if (v === 'price-desc') return +b.getAttribute('data-price') - +a.getAttribute('data-price');
      if (v === 'name') return a.getAttribute('data-name').localeCompare(b.getAttribute('data-name'));
      if (v === 'new') return +b.getAttribute('data-order') - +a.getAttribute('data-order');
      return +a.getAttribute('data-order') - +b.getAttribute('data-order');
    });
    cards.forEach(function (c) { grid.appendChild(c); });
  }

  function resetFilters() {
    $$('[data-cat]').forEach(function (c) { c.setAttribute('aria-pressed', String(c.getAttribute('data-cat') === 'all')); });
    $$('[data-colour]').forEach(function (c) { c.setAttribute('aria-pressed', String(c.getAttribute('data-colour') === 'all')); });
    $$('[data-size-f]').forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
    var pEl = $('[data-price]'); if (pEl) pEl.value = 'all';
    if (shopSearch) shopSearch.value = '';
    var head = $('[data-search-input]'); if (head) head.value = '';
    applyShop();
  }

  if (grid) {
    $$('[data-cat]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var all = chip.getAttribute('data-cat') === 'all';
        $$('[data-cat]').forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
        chip.setAttribute('aria-pressed', 'true');
        if (!all) { /* single-select motif */ }
        applyShop();
      });
    });
    $$('[data-colour]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var all = chip.getAttribute('data-colour') === 'all';
        if (all) {
          $$('[data-colour]').forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
          chip.setAttribute('aria-pressed', 'true');
        } else {
          var wasOn = chip.getAttribute('aria-pressed') === 'true';
          $$('[data-colour]').forEach(function (c) {
            if (c.getAttribute('data-colour') === 'all') c.setAttribute('aria-pressed', 'false');
          });
          chip.setAttribute('aria-pressed', wasOn ? 'false' : 'true');
          if (!pressed('[data-colour]', 'data-colour').length) {
            $$('[data-colour]').forEach(function (c) {
              if (c.getAttribute('data-colour') === 'all') c.setAttribute('aria-pressed', 'true');
            });
          }
        }
        applyShop();
      });
    });
    $$('[data-size-f]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        chip.setAttribute('aria-pressed', chip.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
        applyShop();
      });
    });
    var priceSel = $('[data-price]');
    if (priceSel) priceSel.addEventListener('change', applyShop);
    var sorter = $('[data-sort]');
    if (sorter) sorter.addEventListener('change', function () { sortCards(sorter.value); applyShop(); });
    if (shopSearch) {
      shopSearch.addEventListener('input', applyShop);
      shopSearch.addEventListener('search', applyShop);
    }
    $$('[data-clear]').forEach(function (b) { b.addEventListener('click', resetFilters); });

    var params = new URLSearchParams(location.search);
    var qp = params.get('q'), sp = params.get('sort'), cp = params.get('cat');
    var colp = params.get('colour'), szp = params.get('size'), prp = params.get('price');
    if (qp && shopSearch) shopSearch.value = qp;
    if (cp) {
      $$('[data-cat]').forEach(function (c) { c.setAttribute('aria-pressed', String(c.getAttribute('data-cat') === cp)); });
    }
    if (colp) {
      var cols = colp.split(',');
      $$('[data-colour]').forEach(function (c) {
        var v = c.getAttribute('data-colour');
        c.setAttribute('aria-pressed', String(v === 'all' ? !cols.length : cols.indexOf(v) > -1));
      });
    }
    if (szp) {
      var szs = szp.split(',');
      $$('[data-size-f]').forEach(function (c) {
        c.setAttribute('aria-pressed', String(szs.indexOf(c.getAttribute('data-size-f')) > -1));
      });
    }
    if (prp && priceSel) priceSel.value = prp;
    if (sp && sorter) { sorter.value = sp; }
    sortCards(sp || 'featured');
    applyShop();
  }

  /* ---------------- product page ---------------- */
  var pdp = $('[data-pdp]');
  if (pdp) {
    var pid = pdp.getAttribute('data-pdp');
    var product = byId(pid);
    var size = null, qty = 1;
    var stage = $('[data-pdp-stage]');
    $$('[data-thumb]').forEach(function (t) {
      t.addEventListener('click', function () {
        $$('[data-thumb]').forEach(function (o) { o.setAttribute('aria-pressed', 'false'); });
        t.setAttribute('aria-pressed', 'true');
        if (stage) { stage.src = t.getAttribute('data-src'); stage.alt = t.getAttribute('data-alt') || stage.alt; }
      });
    });
    var stockHint = $('[data-stock-hint]');
    function paintStock() {
      if (!stockHint || !size) return;
      var b = $$('[data-size]').filter(function (o) { return o.getAttribute('data-size') === size; })[0];
      var n = b ? parseInt(b.getAttribute('data-stock') || '0', 10) : 0;
      if (!n) {
        stockHint.textContent = 'Sold out in ' + size + '. Pick another size.';
        stockHint.className = 'pdp__stock pdp__stock--out';
      } else if (n <= 3) {
        stockHint.textContent = 'Only ' + n + ' left in ' + size + '.';
        stockHint.className = 'pdp__stock pdp__stock--low';
      } else {
        stockHint.textContent = 'In stock in ' + size + '. Ships from Cairo in 24 hours.';
        stockHint.className = 'pdp__stock pdp__stock--ok';
      }
    }
    $$('[data-size]').forEach(function (b) {
      if (b.getAttribute('data-out') === '1') b.setAttribute('aria-disabled', 'true');
      b.addEventListener('click', function () {
        if (b.getAttribute('data-out') === '1') {
          if (stockHint) {
            stockHint.textContent = 'Sold out in ' + b.getAttribute('data-size') + '. Pick another size.';
            stockHint.className = 'pdp__stock pdp__stock--out';
          }
          return;
        }
        $$('[data-size]').forEach(function (o) { o.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true');
        size = b.getAttribute('data-size');
        var err = $('[data-size-err]'); if (err) err.hidden = true;
        paintStock();
      });
    });

    /* zoom */
    var zoomHost = $('[data-zoom]');
    if (zoomHost && stage) {
      zoomHost.addEventListener('mousemove', function (e) {
        var r = zoomHost.getBoundingClientRect();
        var x = ((e.clientX - r.left) / r.width) * 100;
        var y = ((e.clientY - r.top) / r.height) * 100;
        stage.style.transformOrigin = x + '% ' + y + '%';
        stage.style.transform = 'scale(1.85)';
      });
      zoomHost.addEventListener('mouseleave', function () { stage.style.transform = 'none'; });
      zoomHost.addEventListener('click', function () {
        zoomHost.classList.toggle('is-zoomed');
        stage.style.transform = zoomHost.classList.contains('is-zoomed') ? 'scale(2)' : 'none';
        stage.style.transformOrigin = 'center center';
      });
    }

    /* delivery estimate */
    var govSel = $('[data-gov-est]'), estOut = $('[data-est]');
    var EXPRESS = { Cairo: 1, Giza: 1 };
    function addWorkDays(from, days) {
      var d = new Date(from.getTime());
      var added = 0;
      while (added < days) {
        d.setDate(d.getDate() + 1);
        var wd = d.getDay();
        if (wd !== 5 && wd !== 6) added++;
      }
      return d;
    }
    function paintEst() {
      if (!govSel || !estOut) return;
      var gov = govSel.value;
      var fast = EXPRESS[gov] ? 1 : 0;
      var today = new Date();
      var d = addWorkDays(today, fast ? 1 : 3);
      var fmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
      var std = addWorkDays(today, 3);
      if (fast) {
        estOut.innerHTML = 'Express: <b>' + fmt.format(d) + '</b> · Standard: <b>' + fmt.format(std) +
          '</b> to ' + gov + ' · <a href="shipping.html">shipping &amp; fees</a>';
      } else {
        estOut.innerHTML = 'Standard: <b>' + fmt.format(std) + '</b> to ' + gov +
          ' (2–5 working days) · <a href="shipping.html">shipping &amp; fees</a>';
      }
    }
    if (govSel) { govSel.addEventListener('change', paintEst); paintEst(); }

    /* size guide modal with cm / inches */
    var sgBox = $('[data-size-modal-box]');
    function openSg() { if (sgBox) { sgBox.hidden = false; document.body.style.overflow = 'hidden'; } }
    function closeSg() { if (sgBox) { sgBox.hidden = true; document.body.style.overflow = ''; } }
    $$('[data-size-modal]').forEach(function (b) { b.addEventListener('click', openSg); });
    $$('[data-size-close]').forEach(function (b) { b.addEventListener('click', closeSg); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSg(); });
    $$('[data-unit]').forEach(function (b) {
      b.addEventListener('click', function () {
        var unit = b.getAttribute('data-unit');
        $$('[data-unit]').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
        var table = $('[data-size-table]');
        if (!table) return;
        $$('thead th', table).forEach(function (th) {
          th.textContent = th.textContent.replace(/\((cm|in)\)/, unit === 'in' ? '(in)' : '(cm)');
        });
        $$('tbody tr', table).forEach(function (tr) {
          $$('td', tr).forEach(function (td, i) {
            if (!i) return;
            var cm = parseInt(td.getAttribute('data-cm') || td.textContent, 10);
            td.setAttribute('data-cm', cm);
            td.textContent = unit === 'in' ? (Math.round((cm / 2.54) * 10) / 10) : cm;
          });
        });
      });
    });

    /* sticky add-to-cart bar (mobile) */
    var buyRow = $('.buyrow'), buyBar = $('[data-buybar]');
    if (buyRow && buyBar && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { buyBar.classList.toggle('is-on', !en.isIntersecting); });
      }, { threshold: 0 });
      io.observe(buyRow);
    }
    var buyNow = $('[data-buy-now]');
    if (buyNow) buyNow.addEventListener('click', function () {
      if (!size) {
        var err2 = $('[data-size-err]');
        if (err2) { err2.hidden = false; err2.textContent = 'Choose a size first.'; }
        var sizes2 = $('[data-sizes]'); if (sizes2) sizes2.scrollIntoView({ block: 'center', behavior: 'smooth' });
        return;
      }
      addToCart(pid, size, qty);
      location.href = 'checkout.html';
    });

    var barAdd = $('[data-buybar-add]');
    if (barAdd) barAdd.addEventListener('click', function () {
      var sizes = $('[data-sizes]');
      if (!size) {
        if (sizes) sizes.scrollIntoView({ block: 'center', behavior: 'smooth' });
        toast('Pick a size first');
        return;
      }
      addToCart(pid, size, qty);
      toast(qty + ' × ' + product.name + ' (' + size + ') added');
      openCart();
    });
    var qEl = $('[data-qty]');
    $$('[data-qty-btn]').forEach(function (b) {
      b.addEventListener('click', function () {
        qty = Math.max(1, Math.min(9, qty + parseInt(b.getAttribute('data-qty-btn'), 10)));
        if (qEl) qEl.textContent = String(qty);
      });
    });
    var addBtn = $('[data-pdp-add]');
    if (addBtn) addBtn.addEventListener('click', function () {
      if (!size) {
        var err = $('[data-size-err]');
        if (err) { err.hidden = false; err.textContent = 'Choose a size first.'; }
        var sizes = $('[data-sizes]'); if (sizes) sizes.scrollIntoView({ block: 'center', behavior: 'smooth' });
        return;
      }
      addToCart(pid, size, qty);
      toast(qty + ' × ' + product.name + ' (' + size + ') added to cart');
      openCart();
    });
  }

  /* ---------------- checkout ---------------- */
  var co = $('[data-checkout]');
  if (co) {
    if (!cart.length) {
      var blocked = $('[data-co-empty]'), form = $('[data-co-form]');
      if (blocked) blocked.hidden = false;
      if (form) form.hidden = true;
    } else {
      var itemsHost = $('[data-co-items]');
      if (itemsHost) itemsHost.innerHTML = cart.map(function (l) {
        var p = byId(l.id);
        return '<div class="co__item"><img src="' + p.img + '" alt="' + esc(p.name) + '" width="46" height="64" loading="lazy">' +
          '<div><b>' + esc(p.name) + '</b><span>SIZE ' + esc(l.size) + ' · QTY ' + l.qty + '</span></div>' +
          '<div>' + money(p.price * l.qty) + '</div></div>';
      }).join('');
      var sub = subtotal();
      var shipFee = function () {
        var v = ($('input[name="delivery"]:checked') || {}).value || 'standard';
        if (sub >= FREE_SHIP && v !== 'express') return 0;
        if (v === 'pickup') return 0;
        return SHIP[v] || 0;
      };
      var paint = function () {
        var fee = shipFee();
        var disc = discountOn(sub);
        var set = function (sel, val) { var el = $(sel); if (el) el.textContent = val; };
        set('[data-co-sub]', money(sub));
        set('[data-co-ship]', fee === 0 ? 'Free' : money(fee));
        set('[data-co-total]', money(sub + fee - disc));
      };
      $$('input[name="delivery"]').forEach(function (r) { r.addEventListener('change', paint); });
      paint();

      var form2 = $('[data-co-form]');
      if (form2) form2.addEventListener('submit', function (e) {
        e.preventDefault();
        var get = function (n) { var el = form2.querySelector('[name="' + n + '"]'); return el ? el.value.trim() : ''; };
        var need = ['name', 'phone', 'email', 'gov', 'address'];
        var bad = need.filter(function (n) { return !get(n); });
        var email = get('email');
        if (email && email.indexOf('@') < 1) bad.push('email');
        var phone = get('phone').replace(/[^0-9]/g, '');
        if (phone && phone.length < 8) bad.push('phone');
        if (bad.length) {
          var err = $('[data-co-error]');
          if (err) { err.hidden = false; err.textContent = 'Please complete: ' + bad.join(', ').replace('gov', 'governorate'); }
          form2.querySelector('[name="' + bad[0] + '"]').focus();
          return;
        }
        var payEl = form2.querySelector('input[name="payment"]:checked');
        var deliveryEl = form2.querySelector('input[name="delivery"]:checked');
        var order = {
          no: 'NB-' + Date.now().toString(36).slice(-5).toUpperCase() + Math.floor(Math.random() * 90 + 10),
          at: new Date().toISOString(),
          items: cart.map(function (l) {
            var p = byId(l.id);
            return { name: p.name, size: l.size, qty: l.qty, price: p.price, img: p.img, slug: p.slug };
          }),
          subtotal: sub,
          discount: discountOn(sub),
          coupon: coupon || null,
          shipping: shipFee(),
          total: sub + shipFee() - discountOn(sub),
          customer: { name: get('name'), phone: get('phone'), email: get('email'), gov: get('gov'), city: get('city'), address: get('address'), notes: get('notes') },
          delivery: deliveryEl ? deliveryEl.value : 'standard',
          payment: payEl ? payEl.value : 'cod'
        };
        write(ORDER_KEY, order);
        cart = []; write(CART_KEY, cart); renderAll();
        location.href = 'order.html';
      });
    }
  }

  /* ---------------- order confirmation ---------------- */
  var orderHost = $('[data-order]');
  if (orderHost) {
    var o = read(ORDER_KEY, null);
    var none = $('[data-order-empty]'), card = $('[data-order-card]');
    if (!o || !o.items) {
      if (none) none.hidden = false;
      if (card) card.hidden = true;
    } else {
      if (none) none.hidden = true;
      if (card) card.hidden = false;
      var set2 = function (sel, val) { var el = $(sel); if (el) el.textContent = val; };
      set2('[data-o-no]', o.no);
      set2('[data-o-name]', o.customer.name.split(' ')[0]);
      set2('[data-o-phone]', o.customer.phone);
      set2('[data-o-sub]', money(o.subtotal));
      var odRow = $('[data-o-disc-row]');
      if (odRow) {
        odRow.hidden = !o.discount;
        if (o.discount) {
          set2('[data-o-disc]', '− ' + money(o.discount));
          set2('[data-o-disc-code]', o.coupon || '');
        }
      }
      set2('[data-o-ship]', o.shipping === 0 ? 'Free' : money(o.shipping));
      set2('[data-o-total]', money(o.total));
      var payNames = { cod: 'Cash on delivery', instapay: 'InstaPay transfer', card: 'Card on delivery' };
      set2('[data-o-pay]', payNames[o.payment] || 'Cash on delivery');
      var delNames = { standard: 'Standard delivery, 2–5 working days', express: 'Cairo & Giza express, next day', pickup: 'Studio pickup, Cairo' };
      set2('[data-o-delivery]', delNames[o.delivery] || delNames.standard);
      set2('[data-o-addr]', o.customer.address + (o.customer.city ? ', ' + o.customer.city : '') + ', ' + o.customer.gov);
      var waWrap = $('[data-wa-wrap]'), waLink = $('[data-wa-order]');
      if (waWrap && waLink) {
        var lines = ['NEBU order ' + o.no, ''];
        o.items.forEach(function (i) {
          lines.push(i.name + ' · size ' + i.size + ' · qty ' + i.qty + ' — ' + money(i.price * i.qty));
        });
        lines.push('', 'Subtotal: ' + money(o.subtotal));
        lines.push('Shipping: ' + (o.shipping === 0 ? 'Free' : money(o.shipping)));
        lines.push('TOTAL: ' + money(o.total));
        lines.push('Payment: ' + (payNames[o.payment] || 'Cash on delivery'));
        lines.push('Delivery: ' + (delNames[o.delivery] || delNames.standard));
        lines.push('Name: ' + o.customer.name);
        lines.push('Phone: ' + o.customer.phone);
        lines.push('Address: ' + o.customer.address + (o.customer.city ? ', ' + o.customer.city : '') + ', ' + o.customer.gov);
        if (o.customer.notes) lines.push('Notes: ' + o.customer.notes);
        waLink.href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(lines.join('\n'));
        waWrap.hidden = false;
      }
      var host2 = $('[data-o-items]');
      if (host2) host2.innerHTML = o.items.map(function (i) {
        return '<div class="co__item"><img src="' + i.img + '" alt="' + esc(i.name) + '" width="46" height="64" loading="lazy">' +
          '<div><b>' + esc(i.name) + '</b><span>SIZE ' + esc(i.size) + ' · QTY ' + i.qty + '</span></div>' +
          '<div>' + money(i.price * i.qty) + '</div></div>';
      }).join('');
    }
  }

  /* ---------------- newsletter + contact ---------------- */
  var promoForm = $('[data-subscribe]'), subNote = $('[data-sub-note]');
  if (promoForm) promoForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var input = $('input', promoForm), v = input.value.trim();
    if (!v || v.indexOf('@') < 1) { toast('Enter a valid email address'); input.focus(); return; }
    if (subNote) subNote.hidden = false;
    toast('Welcome to the royal community');
    promoForm.reset();
  });

  var contact = $('[data-contact]');
  if (contact) contact.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('#c-name', contact).value.trim();
    var mail = $('#c-email', contact).value.trim();
    var topic = $('#c-topic', contact).value;
    var msg = $('#c-msg', contact).value.trim();
    var note = $('[data-contact-note]');
    if (!name || mail.indexOf('@') < 1 || !msg) {
      toast('Please add your name, a valid email and a message');
      return;
    }
    var body = 'Name: ' + name + '\nEmail: ' + mail + '\nTopic: ' + topic + '\n\n' + msg;
    window.location.href = 'mailto:hello@nebu.eg?subject=' + encodeURIComponent('NEBU — ' + topic) +
      '&body=' + encodeURIComponent(body);
    if (note) note.hidden = false;
    toast('Opening your mail app');
  });

  /* ---------------- coupon ---------------- */
  $$('[data-coupon-form]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var input = $('[data-coupon-input]', form);
      var res = setCoupon(input ? input.value : '');
      var note = $('[data-coupon-note]');
      if (note) { note.hidden = false; note.textContent = res.msg; }
      toast(res.msg);
      if (res.ok && input) input.value = '';
      renderAll();
    });
  });

  /* ---------------- recently viewed ---------------- */
  var SEEN_KEY = 'nebu.seen.v1';
  var seen = read(SEEN_KEY, []);
  var pdpHost = $('[data-pdp]');
  if (pdpHost) {
    var pid = pdpHost.getAttribute('data-pdp');
    seen = [pid].concat(seen.filter(function (x) { return x !== pid; })).slice(0, 8);
    write(SEEN_KEY, seen);
  }
  var seenRail = $('[data-seen-rail]'), seenGrid = $('[data-seen-grid]');
  if (seenRail && seenGrid) {
    var here2 = document.body.getAttribute('data-page') || '';
    var items = seen.map(byId).filter(Boolean).filter(function (q) { return q.slug !== here2; }).slice(0, 4);
    if (items.length) {
      seenGrid.innerHTML = items.map(cardHTML).join('');
      seenRail.hidden = false;
    }
  }

  /* ---------------- instant search suggestions ---------------- */
  var sugBox = $('[data-sug]'), sugInput = $('[data-search-input]');
  function closeSug() { if (sugBox) { sugBox.hidden = true; sugBox.innerHTML = ''; } if (sugInput) sugInput.setAttribute('aria-expanded', 'false'); }
  function renderSug(q) {
    if (!sugBox || !sugInput) return;
    q = (q || '').trim().toLowerCase();
    if (q.length < 2) { closeSug(); return; }
    var hits = PRODUCTS.filter(function (p) {
      var hay = (p.name + ' ' + p.tags + ' ' + p.color + ' ' + p.cat).toLowerCase();
      return hay.indexOf(q) > -1;
    });
    var rows = hits.slice(0, 5).map(function (p) {
      return '<a class="sug__row" role="option" href="' + p.slug + '.html">' +
        '<img src="' + p.img + '" alt="" width="38" height="53" loading="lazy">' +
        '<span class="sug__name">' + esc(p.name) + '</span>' +
        '<span class="sug__price">EGP ' + p.price.toLocaleString('en-US') + '</span></a>';
    }).join('');
    if (!hits.length) {
      rows = '<p class="sug__none">Nothing matches "' + esc(q) + '". Try pharaoh, horus, black, white.</p>';
    } else {
      rows += '<a class="sug__all" href="shop.html?q=' + encodeURIComponent(q) + '">SEE ALL ' + hits.length + (hits.length === 1 ? ' RESULT' : ' RESULTS') + '</a>';
    }
    sugBox.innerHTML = rows;
    sugBox.hidden = false;
    sugInput.setAttribute('aria-expanded', 'true');
  }
  if (sugInput) {
    sugInput.addEventListener('input', function () { renderSug(sugInput.value); });
    sugInput.addEventListener('focus', function () { if (sugInput.value.trim().length > 1) renderSug(sugInput.value); });
    document.addEventListener('click', function (e) {
      if (sugBox && !sugBox.hidden && !sugBox.contains(e.target) && e.target !== sugInput) closeSug();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSug(); });
  }

  /* ---------------- quick view ---------------- */
  var qvModal = $('[data-qv-modal]');
  if (qvModal) {
    var qvImg = $('[data-qv-img]', qvModal), qvName = $('[data-qv-name]', qvModal),
        qvPrice = $('[data-qv-price]', qvModal), qvCat = $('[data-qv-cat]', qvModal),
        qvDesc = $('[data-qv-desc]', qvModal), qvSizes = $('[data-qv-sizes]', qvModal),
        qvLink = $('[data-qv-link]', qvModal), qvErr = $('[data-qv-err]', qvModal),
        qvCurrent = null, qvSize = null;

    function openQv(id) {
      var p = byId(id);
      if (!p) return;
      qvCurrent = p; qvSize = null;
      qvImg.src = p.img; qvImg.alt = p.alt || p.name;
      qvName.textContent = p.name;
      qvPrice.textContent = 'EGP ' + p.price.toLocaleString('en-US');
      qvCat.textContent = (p.cat || '').toUpperCase() + ' · FIRST DROP';
      qvDesc.textContent = p.desc || p.story || '';
      qvLink.href = p.slug + '.html';
      qvSizes.innerHTML = SIZES.map(function (s2) {
        return '<button type="button" data-qv-size="' + s2 + '" aria-pressed="false">' + s2 + '</button>';
      }).join('');
      if (p.sizes_out && p.sizes_out.length) {
        $$('[data-qv-size]', qvModal).forEach(function (b) {
          if (p.sizes_out.indexOf(b.getAttribute('data-qv-size')) > -1) {
            b.setAttribute('data-out', '1');
            b.setAttribute('aria-disabled', 'true');
          }
        });
      }
      if (qvErr) qvErr.hidden = true;
      qvModal.hidden = false;
      document.body.style.overflow = 'hidden';
      $$('[data-qv-size]', qvModal).forEach(function (b) {
        b.addEventListener('click', function () {
          if (b.getAttribute('data-out') === '1') { if (qvErr) { qvErr.hidden = false; qvErr.textContent = 'Sold out in that size.'; } return; }
          $$('[data-qv-size]', qvModal).forEach(function (o) { o.setAttribute('aria-pressed', 'false'); });
          b.setAttribute('aria-pressed', 'true');
          qvSize = b.getAttribute('data-qv-size');
          if (qvErr) qvErr.hidden = true;
        });
      });
    }
    function closeQv() { qvModal.hidden = true; document.body.style.overflow = ''; qvCurrent = null; }
    document.addEventListener('click', function (e) {
      var t2 = e.target.closest('[data-qv]');
      if (t2) { e.preventDefault(); openQv(t2.getAttribute('data-qv')); return; }
      if (e.target.closest('[data-qv-close]')) { closeQv(); return; }
      var addBtn = e.target.closest('[data-qv-add]');
      if (addBtn && qvCurrent) {
        if (!qvSize) { if (qvErr) qvErr.hidden = false; return; }
        addToCart(qvCurrent.id, qvSize, 1);
        closeQv();
        openCart();
        toast(qvCurrent.name + ' added');
      }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !qvModal.hidden) closeQv(); });
  }

  /* ---------------- render ---------------- */
  function renderAll() { renderDrawer(); renderCartPage(); renderShipBar(); renderDiscount(); }
  renderAll();
  paintWish();
  renderWishPage();
})();
