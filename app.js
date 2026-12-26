/* NEBU interactions: menu, search, cart, subscribe */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var toastEl = $('[data-toast]'), toastTimer;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg; toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 2600);
  }

  var menuPanel = $('[data-menu-panel]');
  var burger = $('[data-menu-open]');
  if (burger) burger.addEventListener('click', function () {
    menuPanel.hidden = !menuPanel.hidden;
    burger.setAttribute('aria-expanded', String(!menuPanel.hidden));
  });
  $$('[data-menu-close]').forEach(function (a) {
    a.addEventListener('click', function () { menuPanel.hidden = true; });
  });

  var searchInput = $('[data-search-input]');
  if (searchInput) {
    var form = searchInput.closest('form');
    if (form) form.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = searchInput.value.trim();
      if (q) { toast('Searching for "' + q + '"'); searchInput.blur(); }
    });
  }

  var cart = [];
  var scrim = $('[data-scrim]'), cartPanel = $('[data-cart-panel]');
  var cartItems = $('[data-cart-items]'), cartEmpty = $('[data-cart-empty]');
  var cartCount = $('[data-cart-count]'), cartTotal = $('[data-cart-total]');
  function money(n) { return 'EGP ' + n.toLocaleString('en-US'); }
  function renderCart() {
    var count = cart.reduce(function (n, i) { return n + i.qty; }, 0);
    var total = cart.reduce(function (n, i) { return n + i.price * i.qty; }, 0);
    cartCount.textContent = String(count);
    cartTotal.textContent = money(total);
    cartEmpty.hidden = cart.length > 0;
    cartItems.innerHTML = cart.map(function (i) {
      return '<li><span>' + i.name + '<br><span style="color:#8d7f66">QTY ' + i.qty + '</span></span>' +
             '<span style="color:#e8c07f">' + money(i.price * i.qty) + '</span></li>';
    }).join('');
  }
  function openCart() { cartPanel.hidden = false; scrim.hidden = false; }
  function closeCart() { cartPanel.hidden = true; scrim.hidden = true; }
  $('[data-cart-open]').addEventListener('click', openCart);
  $('[data-cart-close]').addEventListener('click', closeCart);
  scrim.addEventListener('click', closeCart);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeCart(); if (menuPanel) menuPanel.hidden = true; }
  });
  $$('[data-add]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var name = btn.getAttribute('data-name');
      var price = parseInt(btn.getAttribute('data-price').replace(/,/g, ''), 10);
      var line = cart.filter(function (i) { return i.name === name; })[0];
      if (line) line.qty += 1; else cart.push({ name: name, price: price, qty: 1 });
      renderCart(); toast(name + ' added to cart');
    });
  });

  var promoForm = $('[data-subscribe]');
  var subNote = $('[data-sub-note]');
  if (promoForm) promoForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var input = $('input', promoForm), v = input.value.trim();
    if (!v || v.indexOf('@') < 1) { toast('Enter a valid email address'); input.focus(); return; }
    if (subNote) { subNote.hidden = false; }
    toast('Welcome to the royal community');
    promoForm.reset();
  });

  renderCart();
})();
