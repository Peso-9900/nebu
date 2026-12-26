/* NEBU — interactions: menu, search, cart, subscribe */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ---------- mobile menu ---------- */
  var menuPanel = $('[data-menu-panel]');
  var searchPanel = $('[data-search-panel]');

  $('[data-menu-open]').addEventListener('click', function () {
    menuPanel.hidden = !menuPanel.hidden;
    if (!menuPanel.hidden) searchPanel.hidden = true;
  });
  $$('[data-menu-close]').forEach(function (a) {
    a.addEventListener('click', function () { menuPanel.hidden = true; });
  });

  /* ---------- search ---------- */
  var searchToggle = $('[data-search-open]');
  searchToggle.addEventListener('click', function () {
    searchPanel.hidden = !searchPanel.hidden;
    if (!searchPanel.hidden) {
      menuPanel.hidden = true;
      $('[data-search-input]').focus();
    }
  });
  searchPanel.addEventListener('submit', function (e) {
    e.preventDefault();
    var q = $('[data-search-input]').value.trim();
    if (!q) return;
    toast('Searching for "' + q + '"');
    searchPanel.hidden = true;
  });

  /* ---------- toast ---------- */
  var toastEl = $('[data-toast]');
  var toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 2600);
  }

  /* ---------- cart ---------- */
  var cart = [];
  var scrim = $('[data-scrim]');
  var cartPanel = $('[data-cart-panel]');
  var cartItems = $('[data-cart-items]');
  var cartEmpty = $('[data-cart-empty]');
  var cartCount = $('[data-cart-count]');
  var cartTotal = $('[data-cart-total]');

  function money(n) { return 'EGP ' + n.toLocaleString('en-US'); }

  function renderCart() {
    var count = cart.reduce(function (n, i) { return n + i.qty; }, 0);
    var total = cart.reduce(function (n, i) { return n + i.price * i.qty; }, 0);
    cartCount.textContent = String(count);
    cartTotal.textContent = money(total);
    cartEmpty.hidden = cart.length > 0;
    cartItems.innerHTML = cart.map(function (i) {
      return '<li><span class="ci-name">' + i.name +
        '<br><span class="ci-qty">QTY ' + i.qty + '</span></span>' +
        '<span class="ci-price">' + money(i.price * i.qty) + '</span></li>';
    }).join('');
  }

  function openCart() {
    cartPanel.hidden = false;
    scrim.hidden = false;
  }
  function closeCart() {
    cartPanel.hidden = true;
    scrim.hidden = true;
  }

  $('[data-cart-open]').addEventListener('click', openCart);
  $('[data-cart-close]').addEventListener('click', closeCart);
  scrim.addEventListener('click', closeCart);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeCart(); menuPanel.hidden = true; searchPanel.hidden = true; }
  });

  $$('[data-add]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var name = btn.getAttribute('data-name');
      var price = parseInt(btn.getAttribute('data-price').replace(/,/g, ''), 10);
      var line = cart.filter(function (i) { return i.name === name; })[0];
      if (line) line.qty += 1;
      else cart.push({ name: name, price: price, qty: 1 });
      renderCart();
      toast(name + ' added to cart');
    });
  });

  /* ---------- subscribe ---------- */
  var promoForm = $('[data-subscribe]');
  var promoBtn = $('[data-subscribe-btn]');

  function submitEmail() {
    var input = $('input', promoForm);
    var value = input.value.trim();
    if (!value || value.indexOf('@') < 1) {
      toast('Enter a valid email address');
      input.focus();
      return;
    }
    toast('Welcome to the royal community');
    promoForm.reset();
  }

  promoForm.addEventListener('submit', function (e) { e.preventDefault(); submitEmail(); });
  promoBtn.addEventListener('click', function (e) { e.preventDefault(); submitEmail(); });

  renderCart();
})();
