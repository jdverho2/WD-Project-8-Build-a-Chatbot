const WORKER_URL = 'PASTE_YOUR_CLOUDFLARE_WORKER_URL_HERE';
const STORAGE_KEY = 'loreal-selected-products';
const RTL_KEY = 'loreal-rtl-enabled';

let products = [];
let filteredProducts = [];
let selectedProductIds = new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'));
let conversationHistory = [];

const categoryFilter = document.getElementById('categoryFilter');
const searchInput = document.getElementById('searchInput');
const productGrid = document.getElementById('productGrid');
const selectedProductsEl = document.getElementById('selectedProducts');
const selectionCount = document.getElementById('selectionCount');
const resultsCount = document.getElementById('resultsCount');
const clearSelectionsBtn = document.getElementById('clearSelections');
const generateRoutineBtn = document.getElementById('generateRoutine');
const chatMessages = document.getElementById('chatMessages');
const chatForm = document.getElementById('chatForm');
const chatInput = document.getElementById('chatInput');
const rtlToggle = document.getElementById('rtlToggle');

init();

async function init() {
  applySavedRTL();
  await loadProducts();
  populateCategories();
  applyFilters();
  renderSelectedProducts();
  attachEvents();
}

async function loadProducts() {
  try {
    const response = await fetch('products.json');
    if (!response.ok) throw new Error('Could not load products.json');
    products = await response.json();
  } catch (error) {
    console.error(error);
    addMessage('assistant', 'There was a problem loading the product data. Double-check that products.json is in your repo.');
  }
}

function populateCategories() {
  const categories = [...new Set(products.map(product => product.category))].sort();
  categories.forEach(category => {
    const option = document.createElement('option');
    option.value = category;
    option.textContent = category;
    categoryFilter.appendChild(option);
  });
}

function attachEvents() {
  categoryFilter.addEventListener('change', applyFilters);
  searchInput.addEventListener('input', applyFilters);
  clearSelectionsBtn.addEventListener('click', clearSelections);
  generateRoutineBtn.addEventListener('click', generateRoutine);
  chatForm.addEventListener('submit', handleFollowUp);
  rtlToggle.addEventListener('click', toggleRTL);
}

function applyFilters() {
  const category = categoryFilter.value;
  const query = searchInput.value.trim().toLowerCase();

  filteredProducts = products.filter(product => {
    const matchesCategory = category === 'all' || product.category === category;
    const haystack = `${product.name} ${product.brand} ${product.description} ${product.keywords?.join(' ') || ''}`.toLowerCase();
    const matchesSearch = !query || haystack.includes(query);
    return matchesCategory && matchesSearch;
  });

  resultsCount.textContent = `${filteredProducts.length} result${filteredProducts.length === 1 ? '' : 's'}`;
  renderProducts();
}

function renderProducts() {
  if (!filteredProducts.length) {
    productGrid.innerHTML = '<div class="empty-state">No products match this filter.</div>';
    return;
  }

  productGrid.innerHTML = '';

  filteredProducts.forEach(product => {
    const card = document.createElement('article');
    card.className = `product-card ${selectedProductIds.has(product.id) ? 'selected' : ''}`;
    card.innerHTML = `
      <div class="product-brand">${product.brand}</div>
      <h3 class="product-name">${product.name}</h3>
      <div class="product-category">${product.category}</div>
      <div class="card-actions">
        <button class="small-btn toggle-description" type="button">Details</button>
        <button class="small-btn select-product" type="button">${selectedProductIds.has(product.id) ? 'Unselect' : 'Select'}</button>
      </div>
      <div class="product-description">${product.description}</div>
    `;

    card.querySelector('.toggle-description').addEventListener('click', event => {
      event.stopPropagation();
      card.querySelector('.product-description').classList.toggle('open');
    });

    card.querySelector('.select-product').addEventListener('click', event => {
      event.stopPropagation();
      toggleProductSelection(product.id);
    });

    card.addEventListener('click', () => toggleProductSelection(product.id));
    productGrid.appendChild(card);
  });
}

function toggleProductSelection(productId) {
  if (selectedProductIds.has(productId)) {
    selectedProductIds.delete(productId);
  } else {
    selectedProductIds.add(productId);
  }

  saveSelections();
  renderProducts();
  renderSelectedProducts();
}

function renderSelectedProducts() {
  const selectedProducts = getSelectedProducts();
  selectionCount.textContent = `${selectedProducts.length} product${selectedProducts.length === 1 ? '' : 's'} selected`;

  if (!selectedProducts.length) {
    selectedProductsEl.className = 'selected-products empty-state';
    selectedProductsEl.textContent = 'Select products to build your routine.';
    return;
  }

  selectedProductsEl.className = 'selected-products';
  selectedProductsEl.innerHTML = '';

  selectedProducts.forEach(product => {
    const item = document.createElement('div');
    item.className = 'selected-item';
    item.innerHTML = `
      <div>
        <strong>${product.name}</strong>
        <span>${product.brand} · ${product.category}</span>
      </div>
      <button class="remove-btn" type="button">Remove</button>
    `;

    item.querySelector('.remove-btn').addEventListener('click', () => {
      selectedProductIds.delete(product.id);
      saveSelections();
      renderProducts();
      renderSelectedProducts();
    });

    selectedProductsEl.appendChild(item);
  });
}

function getSelectedProducts() {
  return products.filter(product => selectedProductIds.has(product.id));
}

function clearSelections() {
  selectedProductIds.clear();
  saveSelections();
  renderProducts();
  renderSelectedProducts();
}

function saveSelections() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...selectedProductIds]));
}

async function generateRoutine() {
  const selectedProducts = getSelectedProducts();

  if (!selectedProducts.length) {
    addMessage('assistant', 'Pick at least one product first so I can build a routine around it.');
    return;
  }

  const userPrompt = `Build a beauty routine using only these selected products: ${JSON.stringify(selectedProducts)}. Give a clear order of use, explain what each product does, and keep it practical.`;
  addMessage('user', 'Generate a personalized routine with my selected products.');

  conversationHistory = [
    {
      role: 'system',
      content: 'You are a helpful L\'Oréal beauty advisor. Stay focused on the selected routine, skincare, haircare, makeup, fragrance, and related beauty topics. Do not recommend products that were not selected unless the user explicitly asks for alternatives. Be clear, practical, and friendly.'
    },
    {
      role: 'user',
      content: userPrompt
    }
  ];

  const reply = await requestAI(conversationHistory, selectedProducts);
  addMessage('assistant', reply);
  conversationHistory.push({ role: 'assistant', content: reply });
}

async function handleFollowUp(event) {
  event.preventDefault();
  const message = chatInput.value.trim();
  if (!message) return;

  if (!conversationHistory.length) {
    addMessage('assistant', 'Generate a routine first, then I can answer follow-up questions about it.');
    chatInput.value = '';
    return;
  }

  addMessage('user', message);
  conversationHistory.push({ role: 'user', content: message });
  chatInput.value = '';

  const reply = await requestAI(conversationHistory, getSelectedProducts());
  addMessage('assistant', reply);
  conversationHistory.push({ role: 'assistant', content: reply });
}

async function requestAI(messages, selectedProducts) {
  if (WORKER_URL.includes('PASTE_YOUR_CLOUDFLARE_WORKER_URL_HERE')) {
    return fallbackResponse(selectedProducts, messages[messages.length - 1].content);
  }

  try {
    const response = await fetch(WORKER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, selectedProducts })
    });

    if (!response.ok) {
      throw new Error(`Worker request failed: ${response.status}`);
    }

    const data = await response.json();
    return data.reply || 'I got a response back, but it did not include the expected reply field.';
  } catch (error) {
    console.error(error);
    return fallbackResponse(selectedProducts, messages[messages.length - 1].content);
  }
}

function fallbackResponse(selectedProducts, latestMessage) {
  const productNames = selectedProducts.map(product => product.name).join(', ');
  return `Demo mode is active because your Cloudflare Worker URL has not been added yet. Based on your selected products (${productNames || 'none'}), I would suggest using cleanser products first, then treatment products, then moisturizer, and SPF in the morning. Your follow-up was: "${latestMessage}". Once you paste your Worker URL into script.js, the real AI routine and chat responses will work.`;
}

function addMessage(role, content) {
  const messageEl = document.createElement('div');
  messageEl.className = `message ${role}`;
  messageEl.innerHTML = `<p>${escapeHtml(content).replace(/\n/g, '<br>')}</p>`;
  chatMessages.appendChild(messageEl);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function toggleRTL() {
  const enabled = document.body.classList.toggle('rtl');
  localStorage.setItem(RTL_KEY, JSON.stringify(enabled));
  rtlToggle.setAttribute('aria-pressed', String(enabled));
}

function applySavedRTL() {
  const enabled = JSON.parse(localStorage.getItem(RTL_KEY) || 'false');
  document.body.classList.toggle('rtl', enabled);
  rtlToggle.setAttribute('aria-pressed', String(enabled));
}
