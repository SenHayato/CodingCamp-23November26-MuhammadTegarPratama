/* ═══════════════════════════════════════════
   State & Storage
═══════════════════════════════════════════ */
const STORAGE_KEY = 'ebv_transactions';

function loadTransactions() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveTransactions(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

let transactions = loadTransactions();

/* ═══════════════════════════════════════════
   DOM refs
═══════════════════════════════════════════ */
const totalEl     = document.getElementById('total-balance');
const countEl     = document.getElementById('tx-count');
const listEl      = document.getElementById('tx-list');
const addBtn      = document.getElementById('add-btn');
const nameInput   = document.getElementById('item-name');
const amountInput = document.getElementById('amount');
const catInput    = document.getElementById('category');
const errName     = document.getElementById('err-name');
const errAmount   = document.getElementById('err-amount');
const errCat      = document.getElementById('err-category');
const toastEl     = document.getElementById('toast');
const chartEmpty  = document.getElementById('chart-empty');
const chartVis    = document.getElementById('chart-visible');

/* ═══════════════════════════════════════════
   Chart setup
═══════════════════════════════════════════ */
const CATEGORY_COLORS = {
  Food:      '#f97316',
  Transport: '#3b82f6',
  Fun:       '#a855f7',
};
const CATEGORY_ICONS = {
  Food:      '🍔',
  Transport: '🚌',
  Fun:       '🎉',
};

let pieChart = null;

function initChart() {
  const ctx = document.getElementById('spending-chart').getContext('2d');
  pieChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: [],
      datasets: [{
        data: [],
        backgroundColor: [],
        borderWidth: 2,
        borderColor: '#fff',
        hoverOffset: 8,
      }],
    },
    options: {
      responsive: true,
      cutout: '62%',
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const val = ctx.parsed;
              const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
              const pct = total > 0 ? ((val / total) * 100).toFixed(1) : 0;
              return ` Rp ${formatNumber(val)} (${pct}%)`;
            },
          },
        },
      },
    },
  });
}

function updateChart() {
  const totals = { Food: 0, Transport: 0, Fun: 0 };
  transactions.forEach(t => {
    totals[t.category] = (totals[t.category] || 0) + t.amount;
  });

  const activeCategories = Object.keys(totals).filter(k => totals[k] > 0);

  if (activeCategories.length === 0) {
    chartEmpty.style.display = '';
    chartVis.style.display = 'none';
    return;
  }

  chartEmpty.style.display = 'none';
  chartVis.style.display = '';

  const labels = activeCategories;
  const data   = activeCategories.map(k => totals[k]);
  const colors = activeCategories.map(k => CATEGORY_COLORS[k]);

  pieChart.data.labels = labels;
  pieChart.data.datasets[0].data = data;
  pieChart.data.datasets[0].backgroundColor = colors;
  pieChart.update();

  // Legend
  const legendEl = document.getElementById('chart-legend');
  const grandTotal = data.reduce((a, b) => a + b, 0);
  legendEl.innerHTML = labels.map((label, i) => {
    const pct = grandTotal > 0 ? ((data[i] / grandTotal) * 100).toFixed(1) : 0;
    return `
      <div class="legend-item">
        <div class="legend-dot" style="background:${colors[i]}"></div>
        <span>${CATEGORY_ICONS[label]} ${label}</span>
        <strong>${pct}%</strong>
      </div>`;
  }).join('');
}

/* ═══════════════════════════════════════════
   Formatting helpers
═══════════════════════════════════════════ */
function formatNumber(n) {
  return n.toLocaleString('id-ID');
}

function escHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ═══════════════════════════════════════════
   Render list
═══════════════════════════════════════════ */
function renderList() {
  if (transactions.length === 0) {
    listEl.innerHTML = `
      <div class="empty-state">
        <span class="emoji">🧾</span>
        No transactions yet. Add one above!
      </div>`;
    return;
  }

  listEl.innerHTML = [...transactions].reverse().map(t => `
    <div class="tx-item" data-category="${t.category}">
      <div class="tx-icon">${CATEGORY_ICONS[t.category]}</div>
      <div class="tx-info">
        <div class="tx-name" title="${escHtml(t.name)}">${escHtml(t.name)}</div>
        <div class="tx-category">${t.category} · ${new Date(t.id).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
      </div>
      <div class="tx-amount">−Rp ${formatNumber(t.amount)}</div>
      <button class="tx-delete" data-id="${t.id}" aria-label="Delete ${escHtml(t.name)}">🗑</button>
    </div>
  `).join('');
}

/* ═══════════════════════════════════════════
   Update balance
═══════════════════════════════════════════ */
function updateBalance() {
  const total = transactions.reduce((sum, t) => sum + t.amount, 0);
  totalEl.textContent = `Rp ${formatNumber(total)}`;
  const n = transactions.length;
  countEl.textContent = n === 0
    ? 'No transactions yet'
    : `${n} transaction${n > 1 ? 's' : ''}`;
}

/* ═══════════════════════════════════════════
   Full re-render
═══════════════════════════════════════════ */
function render() {
  updateBalance();
  renderList();
  updateChart();
  saveTransactions(transactions);
}

/* ═══════════════════════════════════════════
   Validation
═══════════════════════════════════════════ */
function clearErrors() {
  [errName, errAmount, errCat].forEach(el => (el.textContent = ''));
  [nameInput, amountInput, catInput].forEach(el => el.classList.remove('error'));
}

function validate() {
  let valid = true;
  const name   = nameInput.value.trim();
  const amount = parseFloat(amountInput.value);
  const cat    = catInput.value;

  if (!name) {
    errName.textContent = 'Item name is required.';
    nameInput.classList.add('error');
    valid = false;
  }
  if (!amountInput.value || isNaN(amount) || amount <= 0) {
    errAmount.textContent = 'Enter a valid amount greater than 0.';
    amountInput.classList.add('error');
    valid = false;
  }
  if (!cat) {
    errCat.textContent = 'Please select a category.';
    catInput.classList.add('error');
    valid = false;
  }
  return valid;
}

/* ═══════════════════════════════════════════
   Toast
═══════════════════════════════════════════ */
let toastTimer;
function showToast(msg) {
  clearTimeout(toastTimer);
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

/* ═══════════════════════════════════════════
   Add transaction
═══════════════════════════════════════════ */
addBtn.addEventListener('click', () => {
  clearErrors();
  if (!validate()) return;

  const tx = {
    id:       Date.now(),
    name:     nameInput.value.trim(),
    amount:   parseFloat(amountInput.value),
    category: catInput.value,
  };

  transactions.push(tx);
  render();
  showToast(`✅ "${tx.name}" added`);

  // Reset form
  nameInput.value   = '';
  amountInput.value = '';
  catInput.value    = '';
  nameInput.focus();
});

/* Submit on Enter from any field */
[nameInput, amountInput, catInput].forEach(el => {
  el.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); addBtn.click(); }
  });
});

/* Clear individual field error on input */
nameInput.addEventListener('input',  () => { errName.textContent   = ''; nameInput.classList.remove('error'); });
amountInput.addEventListener('input',() => { errAmount.textContent = ''; amountInput.classList.remove('error'); });
catInput.addEventListener('change',  () => { errCat.textContent    = ''; catInput.classList.remove('error'); });

/* ═══════════════════════════════════════════
   Delete transaction (event delegation)
═══════════════════════════════════════════ */
listEl.addEventListener('click', e => {
  const btn = e.target.closest('.tx-delete');
  if (!btn) return;
  const id = Number(btn.dataset.id);
  const tx = transactions.find(t => t.id === id);
  transactions = transactions.filter(t => t.id !== id);
  render();
  if (tx) showToast(`🗑 "${tx.name}" removed`);
});

/* ═══════════════════════════════════════════
   Init
═══════════════════════════════════════════ */
initChart();
render();
