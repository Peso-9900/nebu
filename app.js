/* NEBU v7 — cart, wishlist, shop filters, product page, checkout, order */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var PRODUCTS = window.NEBU_PRODUCTS || [];
  var CART_KEY = 'nebu.cart.v2', WISH_KEY = 'nebu.wish.v1', ORDER_KEY = 'nebu.order.v1';
  var FREE_SHIP = 2500;
  var SHIP = { standard: 60, express: 90, pickup: 0 };
  var SIZES = ['S', 'M', 'L', 'XL', 'XXL'];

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
    set('[data-sum-sub]', money(sub));
    set('[data-sum-ship]', ship === 0 ? 'Free' : money(ship));
    set('[data-sum-total]', money(sub + ship));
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
        applyShop();
        toast('Showing results for "' + q + '"');
      } else {
        location.href = 'shop.html?q=' + encodeURIComponent(q);
      }
    });
  });

  /* ---------------- shop filters ---------------- */
  var grid = $('[data-shop-grid]');
  function applyShop() {
    if (!grid) return;
    var active = $('[data-cat][aria-pressed="true"]');
    var cat = active ? active.getAttribute('data-cat') : 'all';
    var qEl = $('[data-search-input]');
    var q = (qEl && qEl.value ? qEl.value : '').trim().toLowerCase();
    var shown = 0;
    $$('[data-item]', grid).forEach(function (c) {
      var okCat = cat === 'all' || c.getAttribute('data-cat') === cat;
      var okQ = !q || (c.getAttribute('data-name') + ' ' + c.getAttribute('data-tags')).toLowerCase().indexOf(q) > -1;
      var show = okCat && okQ;
      c.style.display = show ? '' : 'none';
      if (show) shown++;
    });
    var empty = $('[data-empty]');
    if (empty) empty.hidden = shown > 0;
    var cnt = $('[data-count]');
    if (cnt) cnt.textContent = shown + (shown === 1 ? ' PIECE' : ' PIECES');
  }
  $$('[data-cat]').forEach(function (chip) {
    chip.addEventListener('click', function () {
      $$('[data-cat]').forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
      chip.setAttribute('aria-pressed', 'true');
      applyShop();
    });
  });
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
  var sorter = $('[data-sort]');
  if (sorter) sorter.addEventListener('change', function () { sortCards(sorter.value); });
  if (grid) {
    var params = new URLSearchParams(location.search);
    var qp = params.get('q'), sp = params.get('sort'), cp = params.get('cat');
    var si = $('[data-search-input]');
    if (qp && si) si.value = qp;
    if (cp) {
      $$('[data-cat]').forEach(function (c) {
        c.setAttribute('aria-pressed', String(c.getAttribute('data-cat') === cp));
      });
    }
    if (sp) { if (sorter) sorter.value = sp; sortCards(sp); }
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
    $$('[data-size]').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('[data-size]').forEach(function (o) { o.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true');
        size = b.getAttribute('data-size');
        var err = $('[data-size-err]'); if (err) err.hidden = true;
      });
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
        var set = function (sel, val) { var el = $(sel); if (el) el.textContent = val; };
        set('[data-co-sub]', money(sub));
        set('[data-co-ship]', fee === 0 ? 'Free' : money(fee));
        set('[data-co-total]', money(sub + fee));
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
          shipping: shipFee(),
          total: sub + shipFee(),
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
      set2('[data-o-ship]', o.shipping === 0 ? 'Free' : money(o.shipping));
      set2('[data-o-total]', money(o.total));
      var payNames = { cod: 'Cash on delivery', instapay: 'InstaPay transfer', card: 'Card on delivery' };
      set2('[data-o-pay]', payNames[o.payment] || 'Cash on delivery');
      var delNames = { standard: 'Standard delivery, 2–5 working days', express: 'Cairo & Giza express, next day', pickup: 'Studio pickup, Cairo' };
      set2('[data-o-delivery]', delNames[o.delivery] || delNames.standard);
      set2('[data-o-addr]', o.customer.address + (o.customer.city ? ', ' + o.customer.city : '') + ', ' + o.customer.gov);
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

  /* ---------------- render ---------------- */
  function renderAll() { renderDrawer(); renderCartPage(); }
  renderAll();
  paintWish();
  renderWishPage();
})();
