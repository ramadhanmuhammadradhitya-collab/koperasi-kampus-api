const API = new URL('api/index.php', location.href);
let token = localStorage.getItem('kk_token') || '';
let user = null;
let products = [];
let members = [];
let transactions = [];
let cart = new Map();
let activeCategory = 'Semua';
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const listen = (selector, event, handler) => {
  const element = $(selector);
  if (element) element.addEventListener(event, handler);
};

function initializeTheme() {
  const savedTheme = localStorage.getItem('kk_theme');
  document.documentElement.dataset.theme = savedTheme === 'dark' ? 'dark' : 'light';
  const button = $('#theme-toggle');
  if (!button) return;

  const updateButton = () => {
    const isDark = document.documentElement.dataset.theme === 'dark';
    button.setAttribute('aria-label', `Aktifkan tema ${isDark ? 'terang' : 'gelap'}`);
    button.setAttribute('aria-pressed', String(isDark));
    const icon = button.querySelector('[aria-hidden="true"]');
    const label = button.querySelector('.theme-toggle-label');
    if (icon) icon.textContent = isDark ? '☀' : '☾';
    if (label) label.textContent = isDark ? 'Terang' : 'Gelap';
  };

  updateButton();
  button.addEventListener('click', () => {
    const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = nextTheme;
    localStorage.setItem('kk_theme', nextTheme);
    updateButton();
  });
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));
}

function money(value) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency', currency: 'IDR', maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

function notice(element, message, type = '') {
  if (!element) return;
  element.textContent = message;
  element.className = `notice ${type}`;
}

function renderAiMarkdown(value) {
  const inline = text => esc(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/__(.+?)__/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/(^|[^_])_([^_]+)_($|[^_])/g, '$1<em>$2</em>$3')
    .replace(/\*\*/g, '')
    .replace(/__/g, '');
  const lines = String(value || '').replace(/\r/g, '').split('\n');
  const output = [];
  let paragraph = [];
  let listType = '';
  const closeList = () => {
    if (listType) output.push(`</${listType}>`);
    listType = '';
  };
  const flushParagraph = () => {
    if (paragraph.length) output.push(`<p>${paragraph.map(inline).join('<br>')}</p>`);
    paragraph = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      closeList();
      continue;
    }
    const heading = line.match(/^#{1,6}\s+(.+)$/);
    if (heading) {
      flushParagraph();
      closeList();
      output.push(`<h3>${inline(heading[1])}</h3>`);
      continue;
    }
    const listItem = line.match(/^([-*+]|\d+[.)])\s+(.+)$/);
    if (listItem) {
      flushParagraph();
      const nextType = /^\d/.test(listItem[1]) ? 'ol' : 'ul';
      if (listType !== nextType) {
        closeList();
        output.push(`<${nextType}>`);
        listType = nextType;
      }
      output.push(`<li>${inline(listItem[2])}</li>`);
      continue;
    }
    closeList();
    paragraph.push(line);
  }
  flushParagraph();
  closeList();
  return output.join('');
}

async function req(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const [route, query = ''] = path.split('?', 2);
  const url = new URL(API);
  url.searchParams.set('route', route.replace(/^\/+/, ''));
  for (const [key, value] of new URLSearchParams(query)) url.searchParams.append(key, value);

  let response;
  try {
    response = await fetch(url, { ...options, headers });
  } catch {
    throw new Error('Tidak dapat terhubung ke API. Jalankan Apache/PHP lalu buka aplikasi melalui localhost.');
  }
  let data;
  try {
    if (!(response.headers.get('content-type') || '').includes('application/json')) throw new Error();
    data = await response.json();
  } catch {
    throw new Error(`API mengembalikan respons bukan JSON (HTTP ${response.status}). Pastikan PHP berjalan dan alamat API benar.`);
  }
  if (!response.ok || data.success === false) throw new Error(data.message || 'Permintaan gagal');
  return data;
}

function setSession() {
  const signedIn = Boolean(token && user?.role === 'admin');
  const label = $('#user-label');
  const loginLink = $('#login-link');
  const logout = $('#logout');
  if (label) {
    label.textContent = signedIn ? user.username : 'Belum login';
    if (label.tagName === 'A') label.href = 'login.html';
    label.setAttribute('aria-label', signedIn ? `Login sebagai ${user.username}` : 'Belum login');
  }
  const initial = $('#profile-initial');
  if (initial) initial.textContent = signedIn ? user.username.slice(0, 1).toUpperCase() : 'P';
  if (loginLink) loginLink.hidden = signedIn;
  if (logout) logout.hidden = !signedIn;
  $$('.admin-only').forEach(element => { element.hidden = !signedIn; });
  const transactionPanel = $('#transaction-panel');
  if (transactionPanel) transactionPanel.hidden = !signedIn;
  const memberSelect = $('#member-select-wrap');
  if (memberSelect) memberSelect.hidden = !signedIn;
}

function updateDate() {
  const element = $('#today-label');
  if (!element) return;
  const value = new Date().toLocaleDateString('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
  element.textContent = value.charAt(0).toUpperCase() + value.slice(1);
}

function transactionTable(items) {
  if (!items.length) return '<p class="empty-state">Belum ada transaksi.</p>';
  return `<div class="table-wrap"><table><thead><tr><th>Invoice</th><th>Pembeli</th><th>Tanggal</th><th>Total</th><th>Status</th></tr></thead><tbody>${items.map(item => `<tr><td>${esc(item.invoice_no)}</td><td>${esc(item.member_name || 'Pembeli umum')}</td><td>${formatDateTime(item.created_at)}</td><td>${money(item.total)}</td><td><span class="transaction-status ${transactionStatusClass(item.status)}">${esc(transactionStatus(item.status))}</span></td></tr>`).join('')}</tbody></table></div>`;
}

function memberTable(items) {
  if (!items.length) return '<p class="empty-state">Belum ada data anggota.</p>';
  return `<div class="table-wrap"><table><thead><tr><th>Kode</th><th>Nama</th><th>Email</th><th>Telepon</th></tr></thead><tbody>${items.map(member => `<tr><td>${esc(member.member_code)}</td><td>${esc(member.full_name)}</td><td>${esc(member.email || '-')}</td><td>${esc(member.phone || '-')}</td></tr>`).join('')}</tbody></table></div>`;
}

function formatDateTime(value) {
  const date = new Date(String(value || '').replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return esc(value || '-');
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function transactionStatus(status) {
  return ({
    completed: 'Selesai',
    pending: 'Menunggu',
    cancelled: 'Dibatalkan',
  })[status] || status;
}

function transactionStatusClass(status) {
  return ({
    completed: 'completed',
    pending: 'pending',
    cancelled: 'cancelled',
  })[status] || 'unknown';
}

async function loadChatHistory() {
  const box = $('#chat-history');
  if (!box) return;
  try {
    const result = await req('/ai/history');
    const entries = result.data.slice().reverse();
    if (!entries.length) return;
    const greeting = box.firstElementChild?.outerHTML || '';
    const history = entries.map(entry => `
      <div class="chat-history-time">${esc(entry.created_at)}</div>
      <div class="user-bubble">${esc(entry.question)}</div>
      <div class="assistant-bubble response">${renderAiMarkdown(entry.answer)}</div>
    `).join('');
    box.innerHTML = greeting + history;
    box.scrollTop = box.scrollHeight;
  } catch (error) {
    notice($('#ai-message'), error.message, 'error');
  }
}

function stockState(product) {
  const stock = Number(product.stock);
  const minimum = Number(product.min_stock || 0);
  if (stock <= 0) return { label: 'Habis', className: 'out' };
  if (stock <= minimum) return { label: 'Hampir Habis', className: 'low' };
  return { label: 'Aman', className: 'safe' };
}

function filteredDashboardProducts() {
  const query = ($('#product-search')?.value || '').trim().toLocaleLowerCase('id-ID');
  const stockFilter = $('#stock-filter')?.value || 'all';
  return products.filter(product => {
    const category = product.category || 'Lainnya';
    const stock = Number(product.stock);
    const minimum = Number(product.min_stock || 0);
    const matchesText = !query || [product.name, product.sku, category].some(value => String(value || '').toLocaleLowerCase('id-ID').includes(query));
    const matchesCategory = activeCategory === 'Semua' || category === activeCategory;
    const matchesStock = stockFilter === 'all'
      || (stockFilter === 'out' && stock <= 0)
      || (stockFilter === 'risk' && stock <= minimum)
      || (stockFilter === 'low' && stock > 0 && stock <= minimum)
      || (stockFilter === 'safe' && stock > minimum);
    return matchesText && matchesCategory && matchesStock;
  });
}

function renderCategoryFilters() {
  const box = $('#category-filters');
  if (!box) return;
  const categories = ['Semua', ...new Set(products.map(product => product.category || 'Lainnya'))];
  if (!categories.includes(activeCategory)) activeCategory = 'Semua';
  box.innerHTML = categories.map(category => `<button type="button" class="category-chip ${category === activeCategory ? 'active' : ''}" data-category="${esc(category)}">${esc(category)}</button>`).join('');
}

function renderDashboardInventory() {
  const tableBox = $('#inventory-table');
  if (!tableBox) return;
  const shown = filteredDashboardProducts();
  if (!shown.length) {
    tableBox.innerHTML = '<p class="empty-state">Tidak ada barang yang cocok dengan filter.</p>';
    return;
  }
  tableBox.innerHTML = `<div class="table-wrap"><table class="inventory-data"><thead><tr><th>Barang</th><th>Kategori</th><th>Harga</th><th>Stok / Min</th><th>Status</th><th>Aksi</th></tr></thead><tbody>${shown.map(product => {
    const state = stockState(product);
    const stock = Number(product.stock);
    const minimum = Number(product.min_stock || 0);
    const meter = minimum > 0 ? Math.min(100, Math.round(stock / minimum * 100)) : (stock > 0 ? 100 : 0);
    return `<tr class="inventory-row ${state.className}"><td><strong>${esc(product.name)}</strong><small>${esc(product.sku)}</small></td><td><span class="category-tag">${esc(product.category || 'Lainnya')}</span></td><td>${money(product.price)}</td><td><strong>${stock}</strong><small class="stock-min">/ min ${minimum}</small><span class="stock-meter"><i style="width:${meter}%"></i></span></td><td><span class="stock-badge ${state.className}">${state.label}</span></td><td><div class="row-actions"><button type="button" class="small-primary" data-sell="${product.id}">Jual</button><button type="button" class="small-outline" data-edit="${product.id}">Edit</button><a class="small-link" href="transactions.html">Riwayat</a></div></td></tr>`;
  }).join('')}</tbody></table></div>`;
}

function renderLowStock() {
  const box = $('#low-stock-list');
  if (!box) return;
  const atRisk = products.filter(product => Number(product.stock) <= Number(product.min_stock || 0))
    .sort((a, b) => Number(a.stock) - Number(b.stock));
  const count = $('#low-stock-count');
  if (count) count.textContent = atRisk.length;
  if (!atRisk.length) {
    box.innerHTML = '<p class="empty-state">Semua stok barang dalam kondisi aman.</p>';
    return;
  }
  box.innerHTML = atRisk.slice(0, 4).map(product => {
    const state = stockState(product);
    return `<article class="low-stock-card ${state.className}"><div><strong>${esc(product.name)}</strong><small>Stok ${Number(product.stock)} / min ${Number(product.min_stock || 0)} · ${esc(product.category || 'Lainnya')}</small></div><span class="stock-badge ${state.className}">${state.label}</span><button type="button" class="small-outline" data-restock="${product.id}">Restock</button></article>`;
  }).join('');
}

function renderStats() {
  const total = $('#stat-products');
  const safe = $('#stat-stock-safe');
  const risk = $('#stat-stock-risk');
  const breakdown = $('#stat-stock-breakdown');
  const value = $('#stat-stock-value');
  const categories = $('#stat-categories');
  if (!total) return;
  const safeProducts = products.filter(product => Number(product.stock) > Number(product.min_stock || 0)).length;
  const lowProducts = products.filter(product => Number(product.stock) > 0 && Number(product.stock) <= Number(product.min_stock || 0)).length;
  const outProducts = products.filter(product => Number(product.stock) <= 0).length;
  const totalValue = products.reduce((sum, product) => sum + Number(product.price) * Number(product.stock), 0);
  total.textContent = products.length;
  if (safe) safe.textContent = safeProducts;
  if (risk) risk.textContent = lowProducts + outProducts;
  if (breakdown) breakdown.textContent = `${lowProducts} menipis · ${outProducts} habis`;
  if (value) value.textContent = money(totalValue);
  if (categories) categories.textContent = `${new Set(products.map(product => product.category || 'Lainnya')).size} kategori aktif`;
}

function renderProducts() {
  const cards = $('#products');
  if (cards) {
    if (!products.length) {
      cards.innerHTML = '<p class="empty-state">Belum ada produk.</p>';
    } else {
      cards.innerHTML = products.map(product => `<article class="product"><h3>${esc(product.name)}</h3><p>${esc(product.description || product.category || 'Produk koperasi')}</p><div class="price">${money(product.price)}</div><div class="stock">SKU ${esc(product.sku)} · Stok ${Number(product.stock)} / min ${Number(product.min_stock || 0)}</div>${user?.role === 'admin' ? `<button class="secondary edit" data-edit="${product.id}">Edit</button> <button class="secondary" data-delete="${product.id}">Nonaktifkan</button>` : ''}</article>`).join('');
    }
  }
  renderStats();
  renderCategoryFilters();
  renderLowStock();
  renderDashboardInventory();
  renderSaleOptions();
}

function renderSaleOptions() {
  const available = products.filter(product => Number(product.stock) > 0);
  const options = available.map(product => `<option value="${product.id}">${esc(product.name)} — ${money(product.price)} (stok ${Number(product.stock)})</option>`).join('');
  const emptyOption = '<option value="">Tidak ada stok tersedia</option>';
  const saleSelect = $('#sale-product');
  if (saleSelect) saleSelect.innerHTML = options || emptyOption;
  const transactionSelect = $('#transaction-product');
  if (transactionSelect) {
    transactionSelect.innerHTML = options || emptyOption;
    transactionSelect.disabled = !available.length;
  }
  const addButton = $('#add-sale-item');
  if (addButton) addButton.disabled = !available.length;
}

function renderCart() {
  const box = $('#sale-cart');
  if (!box) return;
  const items = [...cart.entries()].map(([id, quantity]) => ({
    product: products.find(product => Number(product.id) === Number(id)),
    quantity,
  })).filter(item => item.product);
  if (!items.length) {
    box.innerHTML = '<p class="empty-cart">Belum ada barang dipilih.</p>';
  } else {
    box.innerHTML = items.map(({ product, quantity }) => `<div class="cart-row"><div class="cart-product"><strong>${esc(product.name)}</strong><small>${money(product.price)} / item</small></div><div class="quantity-control"><button type="button" data-cart="decrease" data-id="${product.id}" aria-label="Kurangi jumlah">−</button><span>${quantity}</span><button type="button" data-cart="increase" data-id="${product.id}" aria-label="Tambah jumlah">+</button></div><strong class="cart-subtotal">${money(Number(product.price) * quantity)}</strong><button type="button" class="remove-cart-item" data-cart="remove" data-id="${product.id}" aria-label="Hapus barang">×</button></div>`).join('');
  }
  const total = items.reduce((sum, item) => sum + Number(item.product.price) * item.quantity, 0);
  const totalBox = $('#sale-total');
  const submit = $('#save-sale');
  if (totalBox) totalBox.textContent = money(total);
  if (submit) submit.disabled = !items.length;
}

function addToCart(id) {
  const product = products.find(item => Number(item.id) === Number(id));
  if (!product || Number(product.stock) <= 0) {
    notice($('#sale-message'), 'Barang sedang habis.', 'error');
    return;
  }
  const nextQuantity = (cart.get(Number(id)) || 0) + 1;
  if (nextQuantity > Number(product.stock)) {
    notice($('#sale-message'), 'Jumlah melebihi stok yang tersedia.', 'error');
    return;
  }
  cart.set(Number(id), nextQuantity);
  notice($('#sale-message'), '');
  renderCart();
}

async function loadProducts() {
  try {
    const query = $('#products') ? ($('#product-search')?.value.trim() || '') : '';
    products = (await req('/products' + (query ? `?q=${encodeURIComponent(query)}` : ''))).data;
    renderProducts();
  } catch (error) {
    const box = $('#products') || $('#inventory-table');
    if (box) box.textContent = error.message;
    notice($('#api-status'), error.message, 'error');
  }
}

async function loadMembers() {
  const box = $('#members-table');
  try {
    const query = $('#member-search')?.value.trim() || '';
    members = (await req('/members' + (query ? `?q=${encodeURIComponent(query)}` : ''))).data;
    if (box) box.innerHTML = memberTable(members);
    const count = $('#stat-members');
    if (count) count.textContent = members.length;
    const memberSelect = $('#transaction-member');
    if (memberSelect) {
      memberSelect.innerHTML = members.length
        ? members.map(member => `<option value="${member.id}">${esc(member.full_name)} (${esc(member.member_code)})</option>`).join('')
        : '<option value="">Belum ada anggota</option>';
      memberSelect.disabled = !members.length;
    }
  } catch (error) {
    if (box) box.textContent = error.message;
    const memberSelect = $('#transaction-member');
    if (memberSelect) {
      memberSelect.replaceChildren();
      memberSelect.disabled = true;
    }
    if (!box) notice($('#transaction-message'), error.message, 'error');
  }
}

function updateReports() {
  const completed = transactions.filter(item => item.status === 'completed');
  const revenue = completed.reduce((sum, item) => sum + Number(item.total || 0), 0);
  const reportCount = $('#report-count');
  const reportRevenue = $('#report-revenue');
  const average = $('#report-average');
  const reportTable = $('#report-table');
  if (reportCount) reportCount.textContent = transactions.length;
  if (reportRevenue) reportRevenue.textContent = money(revenue);
  if (average) average.textContent = money(completed.length ? revenue / completed.length : 0);
  if (reportTable) reportTable.innerHTML = transactionTable(transactions);
}

async function loadTransactions() {
  try {
    transactions = (await req('/transactions')).data;
    const box = $('#transactions');
    if (box) box.innerHTML = transactionTable(transactions);
    const dashboard = $('#dashboard-transactions');
    if (dashboard) dashboard.innerHTML = transactionTable(transactions.slice(0, 5));
    updateReports();
  } catch (error) {
    const box = $('#transactions') || $('#dashboard-transactions');
    if (box) box.textContent = error.message;
  }
}

async function editProduct(product) {
  if (!product) return;
  const name = prompt('Nama barang:', product.name);
  if (name === null) return;
  const category = prompt('Kategori:', product.category || 'Lainnya');
  if (category === null) return;
  const price = prompt('Harga:', product.price);
  if (price === null) return;
  const stock = prompt('Stok:', product.stock);
  if (stock === null) return;
  const minStock = prompt('Batas minimum stok:', product.min_stock || 0);
  if (minStock === null) return;
  try {
    await req(`/products?id=${product.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        name, category, price: Number(price), stock: Number(stock),
        min_stock: Number(minStock), description: product.description,
      }),
    });
    await loadProducts();
  } catch (error) {
    alert(error.message);
  }
}

listen('#login-form', 'submit', async event => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const button = event.currentTarget.querySelector('button[type="submit"],button:not([type])');
  if (button) button.disabled = true;
  try {
    const result = await req('/login', {
      method: 'POST',
      body: JSON.stringify({ username: form.get('username'), password: form.get('password') }),
    });
    token = result.token;
    user = result.user;
    localStorage.setItem('kk_token', token);
    location.href = 'index.html';
  } catch (error) {
    notice($('#login-message'), error.message, 'error');
  } finally {
    if (button) button.disabled = false;
  }
});

listen('#logout', 'click', () => {
  token = '';
  user = null;
  localStorage.removeItem('kk_token');
  location.href = 'login.html';
});

listen('#product-search', 'input', () => {
  if ($('#inventory-table')) renderDashboardInventory();
  else loadProducts();
});
listen('#stock-filter', 'change', renderDashboardInventory);
listen('#member-search', 'input', loadMembers);

listen('#category-filters', 'click', event => {
  const button = event.target.closest('[data-category]');
  if (!button) return;
  activeCategory = button.dataset.category;
  renderCategoryFilters();
  renderDashboardInventory();
});

listen('#filter-low-stock', 'click', () => {
  const filter = $('#stock-filter');
  if (filter) filter.value = 'risk';
  renderDashboardInventory();
  $('#inventory-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

listen('#inventory-table', 'click', event => {
  const sell = event.target.closest('[data-sell]');
  const edit = event.target.closest('[data-edit]');
  if (sell) addToCart(Number(sell.dataset.sell));
  if (edit) editProduct(products.find(item => Number(item.id) === Number(edit.dataset.edit)));
});

listen('#low-stock-list', 'click', event => {
  const button = event.target.closest('[data-restock]');
  if (button) editProduct(products.find(item => Number(item.id) === Number(button.dataset.restock)));
});

listen('#products', 'click', async event => {
  const edit = event.target.closest('[data-edit]');
  const remove = event.target.closest('[data-delete]');
  if (edit) await editProduct(products.find(item => Number(item.id) === Number(edit.dataset.edit)));
  if (remove) {
    const product = products.find(item => Number(item.id) === Number(remove.dataset.delete));
    if (product && confirm(`Nonaktifkan ${product.name}?`)) {
      try {
        await req(`/products?id=${product.id}`, { method: 'DELETE' });
        await loadProducts();
      } catch (error) {
        alert(error.message);
      }
    }
  }
});

listen('#open-product-dialog', 'click', () => $('#product-dialog')?.showModal());
listen('#close-product-dialog', 'click', () => $('#product-dialog')?.close());
listen('#cancel-product-dialog', 'click', () => $('#product-dialog')?.close());

listen('#product-form', 'submit', async event => {
  event.preventDefault();
  const formElement = event.currentTarget;
  const form = Object.fromEntries(new FormData(formElement));
  form.price = Number(form.price);
  form.stock = Number(form.stock);
  form.min_stock = Number(form.min_stock || 0);
  const button = formElement.querySelector('button[type="submit"],button:not([type])');
  if (button) button.disabled = true;
  try {
    await req('/products', { method: 'POST', body: JSON.stringify(form) });
    notice($('#product-message'), 'Barang berhasil ditambahkan.', 'success');
    formElement.reset();
    $('#product-dialog')?.close();
    await loadProducts();
  } catch (error) {
    notice($('#product-message'), error.message, 'error');
  } finally {
    if (button) button.disabled = false;
  }
});

listen('#add-sale-item', 'click', () => {
  const select = $('#sale-product');
  if (select?.value) addToCart(Number(select.value));
});

listen('#sale-cart', 'click', event => {
  const button = event.target.closest('[data-cart]');
  if (!button) return;
  const id = Number(button.dataset.id);
  const quantity = cart.get(id) || 0;
  if (button.dataset.cart === 'remove' || (button.dataset.cart === 'decrease' && quantity <= 1)) {
    cart.delete(id);
  } else if (button.dataset.cart === 'decrease') {
    cart.set(id, quantity - 1);
  } else if (button.dataset.cart === 'increase') {
    const product = products.find(item => Number(item.id) === id);
    if (product && quantity < Number(product.stock)) cart.set(id, quantity + 1);
    else notice($('#sale-message'), 'Jumlah sudah mencapai stok yang tersedia.', 'error');
  }
  renderCart();
});

listen('#sale-form', 'submit', async event => {
  event.preventDefault();
  if (!cart.size) return;
  const button = $('#save-sale');
  if (button) button.disabled = true;
  try {
    const body = { items: [...cart.entries()].map(([product_id, quantity]) => ({ product_id, quantity })) };
    const result = await req('/transactions', { method: 'POST', body: JSON.stringify(body) });
    cart.clear();
    renderCart();
    notice($('#sale-message'), `Penjualan tersimpan: ${result.data.invoice_no} · ${money(result.data.total)}`, 'success');
    await Promise.all([loadProducts(), loadTransactions()]);
  } catch (error) {
    notice($('#sale-message'), error.message, 'error');
  } finally {
    if (button) button.disabled = cart.size === 0;
  }
});

listen('#transaction-form', 'submit', async event => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const memberId = form.get('member_id');
  const body = { items: [{ product_id: Number(form.get('product_id')), quantity: Number(form.get('quantity')) }] };
  if (memberId) body.member_id = Number(memberId);
  try {
    const result = await req('/transactions', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    notice($('#transaction-message'), `Transaksi berhasil: ${result.data.invoice_no} · ${money(result.data.total)}`, 'success');
    await Promise.all([loadProducts(), loadTransactions()]);
  } catch (error) {
    notice($('#transaction-message'), error.message, 'error');
  }
});

listen('#member-form', 'submit', async event => {
  event.preventDefault();
  const formElement = event.currentTarget;
  const form = Object.fromEntries(new FormData(formElement));
  const button = formElement.querySelector('button[type="submit"],button:not([type])');
  if (button) button.disabled = true;
  try {
    await req('/members', { method: 'POST', body: JSON.stringify(form) });
    notice($('#member-message'), 'Anggota berhasil ditambahkan.', 'success');
    formElement.reset();
    await loadMembers();
  } catch (error) {
    notice($('#member-message'), error.message, 'error');
  } finally {
    if (button) button.disabled = false;
  }
});

listen('#refresh-transactions', 'click', loadTransactions);
listen('#print-report', 'click', () => window.print());

function setChatbotOpen(open) {
  const drawer = $('#chatbot-drawer');
  const overlay = $('#chatbot-overlay');
  const toggle = $('#chatbot-toggle');
  if (!drawer || !toggle) return;
  drawer.hidden = !open;
  drawer.setAttribute('aria-hidden', String(!open));
  if (overlay) overlay.hidden = !open;
  document.body.classList.toggle('chatbot-open', open);
  toggle.setAttribute('aria-expanded', String(open));
  if (open) $('#chat-message')?.focus();
  else toggle.focus();
}

listen('#chatbot-toggle', 'click', () => setChatbotOpen(true));
listen('#chatbot-close', 'click', () => setChatbotOpen(false));
listen('#chatbot-overlay', 'click', () => setChatbotOpen(false));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && $('#chatbot-drawer') && !$('#chatbot-drawer').hidden) {
    setChatbotOpen(false);
  }
});

listen('#ai-form', 'submit', async event => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const submit = event.currentTarget.querySelector('button');
  const message = String(form.get('message') || '').trim();
  const messages = $('#chat-messages') || $('#chat-history');
  let pending;
  if (!message) return;
  if (messages) {
    const userBubble = document.createElement('div');
    userBubble.className = 'user-bubble';
    userBubble.textContent = message;
    messages.append(userBubble);
    pending = document.createElement('div');
    pending.className = 'assistant-bubble response';
    pending.textContent = 'Sedang menyiapkan jawaban...';
    messages.append(pending);
    messages.scrollTop = messages.scrollHeight;
  }
  event.currentTarget.reset();
  const input = $('#chat-message');
  if (input) input.style.height = 'auto';
  notice($('#ai-message'), 'Meminta jawaban AI...');
  if (submit) submit.disabled = true;
  try {
    const result = await req('/ai/chat', {
      method: 'POST', body: JSON.stringify({ message }),
    });
    if (pending) pending.innerHTML = renderAiMarkdown(result.data.answer);
    notice($('#ai-message'), 'Periksa jawaban AI sebelum digunakan.', 'success');
  } catch (error) {
    if (pending) pending.textContent = error.message;
    notice($('#ai-message'), error.message, 'error');
  } finally {
    if (submit) submit.disabled = false;
    if (messages) messages.scrollTop = messages.scrollHeight;
  }
});

listen('#chatbot-suggestions', 'click', event => {
  const button = event.target.closest('[data-chat-prompt]');
  const input = $('#chat-message');
  if (!button || !input) return;
  input.value = button.dataset.chatPrompt;
  input.form?.requestSubmit();
});

listen('#chat-message', 'keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }
});
listen('#chat-message', 'input', event => {
  event.currentTarget.style.height = 'auto';
  event.currentTarget.style.height = `${Math.min(event.currentTarget.scrollHeight, 120)}px`;
});

listen('#recommend-form', 'submit', async event => {
  event.preventDefault();
  const needs = $('#recommend-needs')?.value.trim() || '';
  const budget = Number($('#recommend-budget')?.value || 0);
  const inventory = products.filter(product => Number(product.stock) > 0).map(product =>
    `${product.name} (${product.category || 'Lainnya'}): ${money(product.price)}, stok ${product.stock}`,
  ).join('\n').slice(0, 1200);
  const message = `Sarankan kombinasi barang koperasi yang sesuai kebutuhan pembeli dan tidak melebihi budget.\nKebutuhan: ${needs.slice(0, 500)}\nBudget: ${money(budget)}\nBarang dan stok tersedia:\n${inventory}\nJangan sarankan barang yang stoknya habis. Jelaskan alasan dan total perkiraan harga.`;
  const submit = $('#recommend-submit');
  const answer = $('#recommend-answer');
  notice($('#recommend-message'), 'Meminta rekomendasi...');
  if (answer) answer.hidden = true;
  if (submit) submit.disabled = true;
  try {
    const result = await req('/ai/chat', { method: 'POST', body: JSON.stringify({ message }) });
    if (answer) {
      answer.innerHTML = renderAiMarkdown(result.data.answer);
      answer.hidden = false;
    }
    notice($('#recommend-message'), 'Periksa saran AI sebelum transaksi.', 'success');
  } catch (error) {
    notice($('#recommend-message'), error.message, 'error');
  } finally {
    if (submit) submit.disabled = false;
  }
});

listen('#recommend-form', 'click', event => {
  const preset = event.target.closest('[data-needs]');
  if (!preset) return;
  $('#recommend-needs').value = preset.dataset.needs;
  $('#recommend-budget').value = preset.dataset.budget;
});

async function init() {
  updateDate();
  try {
    const health = await req('/health');
    const status = $('#api-status');
    if (status) status.textContent = `API aktif · ${health.time}`;
  } catch (error) {
    const status = $('#api-status');
    if (status) status.textContent = error.message;
  }

  if (token) {
    try {
      user = (await req('/me')).data;
      if (user.role !== 'admin') throw new Error('Akun tidak memiliki akses pengurus.');
    } catch {
      token = '';
      user = null;
      localStorage.removeItem('kk_token');
    }
  }
  setSession();

  if (document.body.dataset.authRequired === 'admin' && !token) {
    location.replace('login.html');
    return;
  }
  if ($('#login-form') && token) {
    location.replace('index.html');
    return;
  }
  if ($('#chat-history')) await loadChatHistory();
  if ($('#products') || $('#inventory-table') || $('#stat-products') || $('#sale-product') || $('#transaction-product')) await loadProducts();
  renderCart();
  if ($('#members-table') || $('#transaction-member')) await loadMembers();
  if ($('#transactions') || $('#dashboard-transactions') || $('#report-table')) await loadTransactions();
  updateReports();
}

initializeTheme();
init();
