/* NEBU interactions: menu, search, filters, cart, forms */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var KEY = 'nebu.cart.v1';

  var toastEl = $('[data-toast]'), toastTimer;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg; toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 2600);
  }

  /* ---- mobile menu ---- */
  var menuPanel = $('[data-menu-panel]'), burger = $('[data-menu-open]');
  if (burger && menuPanel) burger.addEventListener('click', function () {
    menuPanel.hidden = !menuPanel.hidden;
    burger.setAttribute('aria-expanded', String(!menuPanel.hidden));
  });
  $$('[data-menu-close]').forEach(function (a) {
    a.addEventListener('click', function () { if (menuPanel) menuPanel.hidden = true; });
  });

  /* ---- cart ---- */
  var cart = [];
  try { cart = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { cart = []; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) {} }
  var scrim = $('[data-scrim]'), cartPanel = $('[data-cart-panel]');
  var cartItems = $('[data-cart-items]'), cartEmpty = $('[data-cart-empty]');
  var cartCount = $('[data-cart-count]'), cartTotal = $('[data-cart-total]');
  function money(n) { return 'EGP ' + n.toLocaleString('en-US'); }
  function renderCart() {
    if (!cartCount) return;
    var count = cart.reduce(function (n, i) { return n + i.qty; }, 0);
    var total = cart.reduce(function (n, i) { return n + i.price * i.qty; }, 0);
    cartCount.textContent = String(count);
    if (cartTotal) cartTotal.textContent = money(total);
    if (cartEmpty) cartEmpty.hidden = cart.length > 0;
    if (!cartItems) return;
    cartItems.innerHTML = cart.map(function (i, ix) {
      return '<li><span class="cart__name">' + i.name +
             '<br><span class="cart__qty">' +
             '<button type="button" data-qty="-1" data-ix="' + ix + '" aria-label="Decrease">−</button>' +
             '<b>' + i.qty + '</b>' +
             '<button type="button" data-qty="1" data-ix="' + ix + '" aria-label="Increase">+</button>' +
             '</span></span>' +
             '<span class="cart__price">' + money(i.price * i.qty) + '</span></li>';
    }).join('');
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
    var b = e.target.closest ? e.target.closest('[data-qty]') : null;
    if (!b) return;
    var ix = parseInt(b.getAttribute('data-ix'), 10), d = parseInt(b.getAttribute('data-qty'), 10);
    if (isNaN(ix) || !cart[ix]) return;
    cart[ix].qty += d;
    if (cart[ix].qty < 1) cart.splice(ix, 1);
    save(); renderCart();
  });
  $$('[data-add]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var name = btn.getAttribute('data-name');
      var price = parseInt(btn.getAttribute('data-price').replace(/,/g, ''), 10);
      var line = cart.filter(function (i) { return i.name === name; })[0];
      if (line) line.qty += 1; else cart.push({ name: name, price: price, qty: 1 });
      save(); renderCart(); toast(name + ' added to cart');
    });
  });

  /* ---- search ---- */
  $$('[data-search-form]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = $('[data-search-input]', form).value.trim();
      if (!q) return;
      var here = location.pathname.split('/').pop() || 'index.html';
      if (here === 'shop.html') {
        var box = $('[data-search-input]');
        if (box) { box.value = q; }
        applyShop();
        toast('Showing results for "' + q + '"');
      } else {
        location.href = 'shop.html?q=' + encodeURIComponent(q);
      }
    });
  });

  /* ---- shop filters + sort ---- */
  var grid = $('[data-shop-grid]');
  function applyShop() {
    if (!grid) return;
    var active = $('[data-cat][aria-pressed="true"]');
    var cat = active ? active.getAttribute('data-cat') : 'all';
    var qEl = $('[data-search-input]');
    var q = (qEl && qEl.value ? qEl.value : '').trim().toLowerCase();
    var cards = $$('[data-item]', grid);
    var shown = 0;
    cards.forEach(function (c) {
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
  var sorter = $('[data-sort]');
  if (sorter && grid) sorter.addEventListener('change', function () {
    var v = sorter.value, cards = $$('[data-item]', grid);
    cards.sort(function (a, b) {
      if (v === 'price-asc') return +a.getAttribute('data-price').replace(/,/g, '') - +b.getAttribute('data-price').replace(/,/g, '');
      if (v === 'price-desc') return +b.getAttribute('data-price').replace(/,/g, '') - +a.getAttribute('data-price').replace(/,/g, '');
      if (v === 'name') return a.getAttribute('data-name').localeCompare(b.getAttribute('data-name'));
      return +a.getAttribute('data-order') - +b.getAttribute('data-order');
    });
    cards.forEach(function (c) { grid.appendChild(c); });
  });
  if (grid) {
    var qp = new URLSearchParams(location.search).get('q');
    if (qp) { var si = $('[data-search-input]'); if (si) si.value = qp; }
    applyShop();
  }

  /* ---- newsletter ---- */
  var promoForm = $('[data-subscribe]'), subNote = $('[data-sub-note]');
  if (promoForm) promoForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var input = $('input', promoForm), v = input.value.trim();
    if (!v || v.indexOf('@') < 1) { toast('Enter a valid email address'); input.focus(); return; }
    if (subNote) subNote.hidden = false;
    toast('Welcome to the royal community');
    promoForm.reset();
  });

  /* ---- contact form ---- */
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
    var href = 'mailto:hello@nebu.eg?subject=' + encodeURIComponent('NEBU — ' + topic) +
               '&body=' + encodeURIComponent(body);
    window.location.href = href;
    if (note) note.hidden = false;
    toast('Opening your mail app');
  });

  renderCart();
})();
