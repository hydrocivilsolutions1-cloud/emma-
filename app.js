const SUPABASE_URL = 'https://vnqkkhjftoayfwqilaxg.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZucWtraGpmdG9heWZ3cWlsYXhnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc0NTI4NDMsImV4cCI6MjA5MzAyODg0M30.Md7lo_-WMr_XWddtJJcqgMqRFBqqjNvO8jWHjmBnWvs';
const PAYCHANGU_KEY = 'pub-live-Bw2q0aHRVXfhpyLcbQkivbI0tmouqbiJ';
const PAYCHANGU_SCRIPT = 'https://in.paychangu.com/js/popup.js';
const DOMAIN = 'https://bookhive-malawi.vercel.app';

let supabase = null;
let currentUser = null;
let currentRole = null;

const DOM = {};

function initSupabase() {
  if (!supabase) {
    supabase = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  }
  return supabase;
}

function initPayChangu() {
  if (!document.querySelector('script[src="' + PAYCHANGU_SCRIPT + '"]')) {
    const script = document.createElement('script');
    script.src = PAYCHANGU_SCRIPT;
    script.async = true;
    document.head.appendChild(script);
  }
}

async function checkAuth() {
  const client = initSupabase();
  const { data: { user } } = await client.auth.getUser();
  if (user) {
    currentUser = user;
    const { data: userData } = await client.from('users').select('role').eq('id', user.id).single();
    currentRole = userData?.role || 'buyer';
  }
  return { authenticated: !!user, user: currentUser, role: currentRole };
}

function getDOM(selector) {
  if (!DOM[selector]) {
    DOM[selector] = document.querySelector(selector);
  }
  return DOM[selector];
}

function getDOMAll(selector) {
  return document.querySelectorAll(selector);
}

function showLoading(button) {
  if (button) {
    button.disabled = true;
    button.innerHTML = '<span class="spinner"></span> Processing...';
  }
}

function hideLoading(button, originalText) {
  if (button) {
    button.disabled = false;
    button.textContent = originalText;
  }
}

function formatCurrency(amount) {
  return 'MK' + parseFloat(amount).toLocaleString();
}

function showMessage(elementId, message, type = 'error') {
  const el = getDOM(`#${elementId}`);
  if (el) {
    el.textContent = message;
    el.className = `message ${type}`;
    el.classList.remove('hidden');
  }
}

function hideMessage(elementId) {
  const el = getDOM(`#${elementId}`);
  if (el) {
    el.classList.add('hidden');
  }
}

async function loadCategories() {
  const client = initSupabase();
  const { data: categories } = await client.from('categories').select('*').eq('visible', true);
  return categories || [];
}

async function loadSettings() {
  const client = initSupabase();
  const { data: settings } = await client.from('settings').select('*').eq('id', '1').single();
  return settings;
}

function setupMobileNav() {
  const toggle = getDOM('#navToggle');
  const nav = getDOM('#navMenu');
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      nav.classList.toggle('active');
    });
  }
}

function setupAuthForm() {
  const passwordToggles = getDOMAll('.password-toggle');
  passwordToggles.forEach(toggle => {
    toggle.addEventListener('click', (e) => {
      const input = e.target.previousElementSibling || e.target.nextElementSibling;
      if (input && input.type === 'password') {
        input.type = 'text';
        e.target.innerHTML = '<i class="ti ti-eye"></i>';
      } else if (input) {
        input.type = 'password';
        e.target.innerHTML = '<i class="ti ti-eye-off"></i>';
      }
    });
  });
}

async function handleLogin() {
  const client = initSupabase();
  const email = getDOM('#email')?.value;
  const password = getDOM('#password')?.value;
  const button = getDOM('#loginBtn');
  const errorMsg = getDOM('#loginError');

  if (!email || !password) {
    showMessage('loginError', 'Please fill in all fields');
    return;
  }

  showLoading(button);
  hideMessage('loginError');

  const { data, error } = await client.auth.signInWithPassword({ email, password });

  hideLoading(button, 'Login');

  if (error) {
    showMessage('loginError', error.message);
    return;
  }

  if (data.user) {
    const { data: userData } = await client.from('users').select('role').eq('id', data.user.id).single();
    const role = userData?.role || 'buyer';
    redirectByRole(role);
  }
}

async function handleRegister() {
  const client = initSupabase();
  const email = getDOM('#registerEmail')?.value;
  const password = getDOM('#registerPassword')?.value;
  const confirmPassword = getDOM('#confirmPassword')?.value;
  const name = getDOM('#registerName')?.value;
  const isSeller = getDOM('#isSeller')?.checked;
  const button = getDOM('#registerBtn');
  const errorMsg = getDOM('#registerError');

  if (!email || !password || !name || !confirmPassword) {
    showMessage('registerError', 'Please fill in all fields');
    return;
  }

  if (password !== confirmPassword) {
    showMessage('registerError', 'Passwords do not match');
    return;
  }

  showLoading(button);
  hideMessage('registerError');

  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: name }
    }
  });

  hideLoading(button, 'Create Account');

  if (error) {
    showMessage('registerError', error.message);
    return;
  }

  if (data.user) {
    const role = isSeller ? 'seller' : 'buyer';
    await client.from('users').update({ role }).eq('id', data.user.id);
    if (isSeller) {
      await client.from('seller_profiles').insert({ user_id: data.user.id });
    }
    alert('Registration successful! Please login.');
    window.location.href = 'auth.html';
  }
}

function redirectByRole(role) {
  if (role === 'admin') {
    window.location.href = 'admin/index.html';
  } else if (role === 'seller') {
    window.location.href = 'seller/dashboard.html';
  } else {
    window.location.href = 'dashboard.html';
  }
}

async function addToCart(bookId) {
  let cart = JSON.parse(localStorage.getItem('cart') || '[]');
  if (!cart.find(item => item.id === bookId)) {
    cart.push({ id: bookId, quantity: 1 });
    localStorage.setItem('cart', JSON.stringify(cart));
    updateCartBadge();
  }
}

function removeFromCart(bookId) {
  let cart = JSON.parse(localStorage.getItem('cart') || '[]');
  cart = cart.filter(item => item.id !== bookId);
  localStorage.setItem('cart', JSON.stringify(cart));
  updateCartBadge();
  loadCartItems();
}

function updateCartBadge() {
  const cart = JSON.parse(localStorage.getItem('cart') || '[]');
  const badge = getDOM('#cartBadge');
  if (badge) {
    badge.textContent = cart.length;
    badge.classList.toggle('hidden', cart.length === 0);
  }
}

async function loadCartItems() {
  const client = initSupabase();
  const cart = JSON.parse(localStorage.getItem('cart') || '[]');
  const container = getDOM('#cartItems');
  const totalEl = getDOM('#cartTotal');

  if (!container) return;

  if (cart.length === 0) {
    container.innerHTML = '<p class="text-center">Your cart is empty</p>';
    if (totalEl) totalEl.textContent = 'MK0';
    return;
  }

  const { data: books } = await client.from('books').select('id, title, author, price, cover_url').in('id', cart.map(c => c.id));

  let html = '';
  let total = 0;

  books.forEach(book => {
    const item = cart.find(c => c.id === book.id);
    total += book.price * item.quantity;
    html += `
      <div class="cart-item" style="display:flex;gap:1rem;align-items:center;margin-bottom:1rem;padding:1rem;background:var(--soft-blue-grey);border-radius:16px;">
        <img src="${book.cover_url}" alt="${book.title}" style="width:80px;height:80px;object-fit:cover;border-radius:12px;">
        <div style="flex:1;">
          <h4 style="font-size:1rem;margin-bottom:0.25rem;">${book.title}</h4>
          <p style="color:var(--text-muted);font-size:0.875rem;margin-bottom:0.25rem;">${book.author}</p>
          <p style="font-weight:700;color:var(--sky-blue);">${formatCurrency(book.price)}</p>
        </div>
        <button onclick="removeFromCart('${book.id}')" style="background:none;border:none;color:var(--sky-blue);cursor:pointer;">Remove</button>
      </div>
    `;
  });

  container.innerHTML = html;
  if (totalEl) totalEl.textContent = formatCurrency(total);
}

async function checkout() {
  const client = initSupabase();
  const cart = JSON.parse(localStorage.getItem('cart') || '[]');

  if (cart.length === 0) return;

  const donationAmount = parseFloat(getDOM('#donationAmount')?.value || 0);
  
  const { data: cartBooks } = await client.from('books').select('id, title, price, seller_id').in('id', cart.map(c => c.id));
  
  const totalCart = cartBooks.reduce((sum, book) => sum + (book.price || 0), 0);
  const totalAmount = totalCart + donationAmount;
  const platformFee = Math.round(totalAmount * 0.1);

  const { data: order, error } = await client.from('orders').insert({
    buyer_id: currentUser?.id,
    total_amount: totalAmount,
    platform_fee: platformFee,
    status: 'pending'
  }).select().single();

  if (error || !order) {
    alert('Order creation failed');
    return;
  }

  for (const book of cartBooks) {
    const item = cart.find(c => c.id === book.id);
    const commissionAmount = (book.price || 0) * 0.1;
    await client.from('order_items').insert({
      order_id: order.id,
      book_id: book.id,
      seller_id: book.seller_id,
      price: book.price,
      commission_amount: commissionAmount
    });
  }

  initPayChangu();
  const paychangu = new PayChangu({
    publicKey: PAYCHANGU_KEY,
    amount: totalAmount,
    transactionId: 'ORDER_' + order.id,
    orderId: order.id,
    callbackUrl: `${DOMAIN}/success.html`,
    returnUrl: `${DOMAIN}/success.html`,
    successUrl: `${DOMAIN}/success.html`,
    cancelUrl: `${DOMAIN}/cart.html`
  });

  paychangu.checkout();
}

async function loadBooks(filters = {}) {
  const client = initSupabase();
  let query = client.from('books').select('*, categories(name), profiles:user_id(full_name)');
  query = query.eq('status', 'approved');

  if (filters.category) {
    query = query.eq('category_id', filters.category);
  }
  if (filters.search) {
    query = query.ilike('title', `%${filters.search}%`);
  }
  if (filters.minPrice) {
    query = query.gte('price', filters.minPrice);
  }
  if (filters.maxPrice) {
    query = query.lte('price', filters.maxPrice);
  }

  const { data: books } = await query;
  return books || [];
}

function renderBooks(books, containerId) {
  const container = getDOM(`#${containerId}`);
  if (!container) return;

  let html = '';
  books.forEach(book => {
    html += `
      <a href="book.html?id=${book.id}" class="book-card" style="display:block;text-decoration:none;color:inherit;">
        <img src="${book.cover_url}" alt="${book.title}" class="book-cover">
        <span class="format-badge">${book.format}</span>
        <span class="price-pill">${formatCurrency(book.price)}</span>
        <div class="card-body">
          <h3 class="book-title">${book.title}</h3>
          <p class="book-author">${book.author}</p>
          <div class="book-meta">
            <span style="font-size:0.875rem;color:var(--text-muted);">${book.categories?.name || ''}</span>
            <div class="rating">
              ${renderStars(book.average_rating)}
            </div>
          </div>
          <div class="book-actions" style="margin-top:1rem;">
            <button onclick="addToCart('${book.id}');event.preventDefault();" class="btn btn-primary btn-sm" style="width:100%;">Add to Cart</button>
          </div>
        </div>
      </a>
    `;
  });

  container.innerHTML = html;
}

function renderStars(rating) {
  const fullStars = Math.round(rating || 0);
  let html = '';
  for (let i = 1; i <= 5; i++) {
    html += `<span class="star ${i <= fullStars ? 'filled' : ''}">★</span>`;
  }
  return html;
}

async function loadStats() {
  const client = initSupabase();
  const stats = await Promise.all([
    client.from('books').select('id', { count: 'exact' }).eq('status', 'approved'),
    client.from('users').select('id', { count: 'exact' }).eq('role', 'seller'),
    client.from('orders').select('id', { count: 'exact' }),
    client.from('orders').select('total_amount').eq('status', 'completed')
  ]);

  const totalSales = stats[3].data?.reduce((sum, o) => sum + (o.total_amount || 0), 0) || 0;

  return {
    books: stats[0].count || 0,
    sellers: stats[1].count || 0,
    orders: stats[2].count || 0,
    sales: formatCurrency(totalSales)
  };
}

function renderStats(stats) {
  const container = getDOM('#statsContainer');
  if (!container) return;

  container.innerHTML = `
    <div class="stat-pill">
      <span class="number">${stats.books}+</span>
      <span class="label">Books</span>
    </div>
    <div class="stat-pill">
      <span class="number">${stats.sellers}+</span>
      <span class="label">Sellers</span>
    </div>
    <div class="stat-pill">
      <span class="number">${stats.orders}+</span>
      <span class="label">Orders</span>
    </div>
    <div class="stat-pill">
      <span class="number">${stats.sales}</span>
      <span class="label">Revenue</span>
    </div>
  `;
}

async function initPage() {
  initSupabase();
  initPayChangu();
  setupMobileNav();
  updateCartBadge();

  const page = window.location.pathname.split('/').pop();

  if (page === 'index.html' || page === '') {
    loadHomepage();
  } else if (page === 'shop.html') {
    loadShop();
  } else if (page === 'cart.html') {
    loadCartItems();
  } else if (page === 'auth.html') {
    setupAuthForm();
  }
}

async function loadHomepage() {
  const categories = await loadCategories();
  const featuredBooks = await loadBooks();
  const stats = await loadStats();

  renderCategories(categories);
  renderStats(stats);
}

function renderCategories(categories) {
  const container = getDOM('#categoryGrid');
  if (!container) return;

  let html = '';
  categories.slice(0, 8).forEach(cat => {
    html += `
      <a href="shop.html?category=${cat.slug}" class="category-tile">
        <div class="category-icon">
          <i class="ti ${cat.icon || 'ti-book'}"></i>
        </div>
        <span class="category-label">${cat.name}</span>
      </a>
    `;
  });
  container.innerHTML = html;
}

async function loadShop() {
  const urlParams = new URLSearchParams(window.location.search);
  const category = urlParams.get('category');

  const books = await loadBooks({ category });
  renderBooks(books, 'bookGrid');
}

document.addEventListener('DOMContentLoaded', initPage);