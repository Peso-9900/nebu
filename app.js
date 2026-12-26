// ---------- cart ----------
const cart = [];
const drawer = document.getElementById('cartDrawer');
const overlay = document.getElementById('overlay');
const cartBody = document.getElementById('cartBody');
const cartCount = document.getElementById('cartCount');
const cartTotal = document.getElementById('cartTotal');
const toastEl = document.getElementById('toast');
let toastTimer;

const money = n => 'EGP ' + n.toLocaleString('en-US');

function openCart(){ drawer.classList.add('open'); overlay.classList.add('on'); drawer.setAttribute('aria-hidden','false'); }
function closeCart(){ drawer.classList.remove('open'); overlay.classList.remove('on'); drawer.setAttribute('aria-hidden','true'); }
function toast(msg){
  toastEl.textContent = msg; toastEl.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(()=>toastEl.classList.remove('on'), 2200);
}
function renderCart(){
  const total = cart.reduce((s,i)=>s+i.price,0);
  cartCount.textContent = cart.length;
  cartTotal.textContent = money(total);
  if(!cart.length){ cartBody.innerHTML = '<p class="cart-empty">Your cart is empty.</p>'; return; }
  cartBody.innerHTML = cart.map(i=>`
    <div class="cart-row">
      <img src="${i.img}" alt="">
      <span class="n">${i.name}</span>
      <span class="p">${money(i.price)}</span>
    </div>`).join('');
}
document.querySelectorAll('[data-add]').forEach(btn=>{
  btn.addEventListener('click', ()=>{
    const card = btn.closest('.card');
    cart.push({name:btn.dataset.add, price:+btn.dataset.price, img:card.querySelector('img').getAttribute('src')});
    renderCart(); toast(btn.dataset.add.toUpperCase() + ' ADDED TO CART');
  });
});
document.getElementById('cartBtn').addEventListener('click', openCart);
document.getElementById('cartClose').addEventListener('click', closeCart);
overlay.addEventListener('click', closeCart);
document.addEventListener('keydown', e=>{ if(e.key==='Escape') closeCart(); });
document.getElementById('checkoutBtn').addEventListener('click', ()=>{
  toast(cart.length ? 'CHECKOUT OPENS SOON — WE WILL CONTACT YOU' : 'YOUR CART IS EMPTY');
});

// ---------- newsletter ----------
const subForm = document.getElementById('subForm');
subForm.addEventListener('submit', e=>{
  e.preventDefault();
  const input = subForm.querySelector('input');
  if(!input.value || !input.checkValidity()){ input.focus(); return; }
  toast('WELCOME TO THE ROYAL COMMUNITY — YOUR 10% CODE IS ON ITS WAY');
  input.value = '';
});

// ---------- search ----------
const searchInput = document.getElementById('searchInput');
searchInput.addEventListener('input', ()=>{
  const q = searchInput.value.trim().toLowerCase();
  document.querySelectorAll('.card').forEach(card=>{
    const name = card.dataset.name || '';
    card.style.display = (!q || name.includes(q)) ? '' : 'none';
  });
});

// ---------- smooth anchors ----------
document.querySelectorAll('a[href^="#"]').forEach(a=>{
  a.addEventListener('click', e=>{
    const el = document.querySelector(a.getAttribute('href'));
    if(el){ e.preventDefault(); el.scrollIntoView({behavior:'smooth', block:'start'}); }
  });
});
renderCart();
