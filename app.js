import { CATEGORIES, CATEGORY_MAP, STORAGE_KEYS } from './constants.js';
import {
  formatCurrency,
  formatDateEn,
  formatInteger,
  formatMonthYearEn,
  formatPercent,
  shiftMonthKey,
  toLocalDateKey,
  toMonthKey
} from './formatters.js';
import {
  computeMonthlySummary,
  searchExpenses,
  validateBudgetInput,
  validateExpenseInput
} from './analytics.js';
import {
  buildBackupPayload,
  createExpenseId,
  loadBudgets,
  loadExpenses,
  parseBackupPayload,
  saveBudgets,
  saveExpenses
} from './storage.js';
import { parseExpenseMessage, parsePrefillFromSearch } from './smsParser.js';

const state = {
  expenses: loadExpenses(),
  budgets: loadBudgets(),
  selectedMonth: toMonthKey(),
  searchQuery: '',
  pendingDeleteId: null,
  deferredInstallPrompt: null,
  toastTimer: null
};

const el = {
  offlinePill: document.getElementById('offline-pill'),
  themeToggleBtn: document.getElementById('theme-toggle-btn'),
  themeToggleIcon: document.getElementById('theme-toggle-icon'),
  themeColorMeta: document.querySelector('meta[name="theme-color"]'),
  installBanner: document.getElementById('install-banner'),
  installPromptBtn: document.getElementById('install-prompt-btn'),
  dismissInstallBtn: document.getElementById('dismiss-install-btn'),
  installGuideBtn: document.getElementById('install-guide-btn'),
  headerBackupBtn: document.getElementById('header-backup-btn'),

  prevMonthBtn: document.getElementById('prev-month-btn'),
  nextMonthBtn: document.getElementById('next-month-btn'),
  monthDisplay: document.getElementById('month-display'),
  monthInput: document.getElementById('month-input'),
  currentMonthWrap: document.getElementById('current-month-wrap'),
  jumpCurrentMonthBtn: document.getElementById('jump-current-month-btn'),

  statMonthlyTotal: document.getElementById('stat-monthly-total'),
  statTodayTotal: document.getElementById('stat-today-total'),
  statEntryCount: document.getElementById('stat-entry-count'),
  statDailyAvg: document.getElementById('stat-daily-avg'),

  budgetSubtitle: document.getElementById('budget-subtitle'),
  openBudgetBtn: document.getElementById('open-budget-btn'),
  budgetEmpty: document.getElementById('budget-empty'),
  budgetDetails: document.getElementById('budget-details'),
  budgetProgressbar: document.getElementById('budget-progressbar'),
  budgetProgressFill: document.getElementById('budget-progress-fill'),
  budgetSpent: document.getElementById('budget-spent'),
  budgetPercent: document.getElementById('budget-percent'),
  budgetRemainingLabel: document.getElementById('budget-remaining-label'),
  budgetRemaining: document.getElementById('budget-remaining'),
  budgetAlert: document.getElementById('budget-alert'),

  categoryCountBadge: document.getElementById('category-count-badge'),
  categoryEmpty: document.getElementById('category-empty'),
  categoryList: document.getElementById('category-list'),

  entriesFilterBadge: document.getElementById('entries-filter-badge'),
  searchInput: document.getElementById('search-input'),
  clearSearchBtn: document.getElementById('clear-search-btn'),
  entriesEmpty: document.getElementById('entries-empty'),
  entriesEmptyTitle: document.getElementById('entries-empty-title'),
  entriesEmptyDesc: document.getElementById('entries-empty-desc'),
  expenseList: document.getElementById('expense-list'),

  downloadBackupBtn: document.getElementById('download-backup-btn'),
  restoreBackupInput: document.getElementById('restore-backup-input'),

  openExpenseBtn: document.getElementById('open-expense-btn'),
  expenseModal: document.getElementById('expense-modal'),
  closeExpenseModal: document.getElementById('close-expense-modal'),
  cancelExpenseBtn: document.getElementById('cancel-expense-btn'),
  expenseForm: document.getElementById('expense-form'),
  smsPasteInput: document.getElementById('sms-paste-input'),
  pasteSmsBtn: document.getElementById('paste-sms-btn'),
  smsParseStatus: document.getElementById('sms-parse-status'),
  expenseAmount: document.getElementById('expense-amount'),
  expenseDescription: document.getElementById('expense-description'),
  expenseCategory: document.getElementById('expense-category'),
  categoryPills: document.getElementById('category-pills'),
  expenseDate: document.getElementById('expense-date'),
  errorAmount: document.getElementById('error-amount'),
  errorDescription: document.getElementById('error-description'),
  errorCategory: document.getElementById('error-category'),
  errorDate: document.getElementById('error-date'),

  budgetModal: document.getElementById('budget-modal'),
  closeBudgetModal: document.getElementById('close-budget-modal'),
  budgetForm: document.getElementById('budget-form'),
  budgetModalMonth: document.getElementById('budget-modal-month'),
  budgetAmountInput: document.getElementById('budget-amount'),
  errorBudget: document.getElementById('error-budget'),
  removeBudgetBtn: document.getElementById('remove-budget-btn'),

  confirmModal: document.getElementById('confirm-modal'),
  closeConfirmModal: document.getElementById('close-confirm-modal'),
  cancelConfirmBtn: document.getElementById('cancel-confirm-btn'),
  acceptConfirmBtn: document.getElementById('accept-confirm-btn'),
  confirmMessage: document.getElementById('confirm-message'),

  installGuideModal: document.getElementById('install-guide-modal'),
  closeInstallGuide: document.getElementById('close-install-guide'),
  doneInstallGuide: document.getElementById('done-install-guide'),

  toast: document.getElementById('toast')
};

function init() {
  initTheme();
  renderCategoryPills();
  bindEvents();
  updateOnlineStatus();
  registerServiceWorker();
  renderAll();
  handleLaunchPrefill();
}

function bindEvents() {
  el.prevMonthBtn.addEventListener('click', () => {
    state.selectedMonth = shiftMonthKey(state.selectedMonth, -1);
    renderAll();
  });

  el.nextMonthBtn.addEventListener('click', () => {
    state.selectedMonth = shiftMonthKey(state.selectedMonth, 1);
    renderAll();
  });

  el.monthInput.addEventListener('change', () => {
    if (/^\d{4}-\d{2}$/.test(el.monthInput.value)) {
      state.selectedMonth = el.monthInput.value;
      renderAll();
    }
  });

  el.jumpCurrentMonthBtn.addEventListener('click', () => {
    state.selectedMonth = toMonthKey();
    renderAll();
  });

  el.searchInput.addEventListener('input', () => {
    state.searchQuery = el.searchInput.value;
    renderExpensesSection();
  });

  el.clearSearchBtn.addEventListener('click', () => {
    state.searchQuery = '';
    el.searchInput.value = '';
    el.searchInput.focus();
    renderExpensesSection();
  });

  // Add Expense Modal
  el.openExpenseBtn.addEventListener('click', () => openExpenseModal());
  el.closeExpenseModal.addEventListener('click', () => closeModal(el.expenseModal));
  el.cancelExpenseBtn.addEventListener('click', () => closeModal(el.expenseModal));
  el.expenseModal.addEventListener('click', (event) => {
    if (event.target === el.expenseModal) closeModal(el.expenseModal);
  });
  el.expenseForm.addEventListener('submit', handleExpenseSubmit);
  el.smsPasteInput.addEventListener('input', () => applyParsedSmsText(el.smsPasteInput.value));
  el.pasteSmsBtn.addEventListener('click', handlePasteSmsClick);

  // Budget Modal
  el.openBudgetBtn.addEventListener('click', openBudgetModal);
  el.closeBudgetModal.addEventListener('click', () => closeModal(el.budgetModal));
  el.budgetModal.addEventListener('click', (event) => {
    if (event.target === el.budgetModal) closeModal(el.budgetModal);
  });
  el.budgetForm.addEventListener('submit', handleBudgetSubmit);
  el.removeBudgetBtn.addEventListener('click', handleRemoveBudget);

  // Confirm Delete Modal
  el.closeConfirmModal.addEventListener('click', () => closeModal(el.confirmModal));
  el.cancelConfirmBtn.addEventListener('click', () => closeModal(el.confirmModal));
  el.confirmModal.addEventListener('click', (event) => {
    if (event.target === el.confirmModal) closeModal(el.confirmModal);
  });
  el.acceptConfirmBtn.addEventListener('click', confirmDeleteExpense);

  // Backup Export & Restore
  el.downloadBackupBtn.addEventListener('click', exportBackupJson);
  el.headerBackupBtn.addEventListener('click', exportBackupJson);
  el.restoreBackupInput.addEventListener('change', handleRestoreBackup);

  // Theme Toggle
  el.themeToggleBtn.addEventListener('click', toggleTheme);

  // PWA Install & Offline
  el.installGuideBtn.addEventListener('click', () => openModal(el.installGuideModal));
  el.closeInstallGuide.addEventListener('click', () => closeModal(el.installGuideModal));
  el.doneInstallGuide.addEventListener('click', () => closeModal(el.installGuideModal));
  el.installGuideModal.addEventListener('click', (event) => {
    if (event.target === el.installGuideModal) closeModal(el.installGuideModal);
  });

  el.installPromptBtn.addEventListener('click', handleInstallClick);
  el.dismissInstallBtn.addEventListener('click', () => {
    el.installBanner.classList.add('hidden');
  });

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    state.deferredInstallPrompt = event;
    if (!isStandaloneMode()) {
      el.installBanner.classList.remove('hidden');
    }
  });

  window.addEventListener('appinstalled', () => {
    state.deferredInstallPrompt = null;
    el.installBanner.classList.add('hidden');
    showToast('Kharch Vahi installed on your phone!');
  });

  window.addEventListener('online', updateOnlineStatus);
  window.addEventListener('offline', updateOnlineStatus);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeModal(el.expenseModal);
      closeModal(el.budgetModal);
      closeModal(el.confirmModal);
      closeModal(el.installGuideModal);
    }
  });
}

function getCurrentTheme() {
  if (document.documentElement.dataset.theme === 'dark') return 'dark';
  if (document.documentElement.dataset.theme === 'light') return 'light';
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.THEME);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage access failures
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(theme) {
  const isDark = theme === 'dark';
  document.documentElement.dataset.theme = theme;
  el.themeToggleIcon.textContent = isDark ? '☀️' : '🌙';
  el.themeToggleBtn.setAttribute('aria-pressed', String(isDark));
  el.themeToggleBtn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
  el.themeToggleBtn.title = isDark ? 'Light mode' : 'Dark mode';
  if (el.themeColorMeta) {
    el.themeColorMeta.setAttribute('content', isDark ? '#151210' : '#C84B31');
  }
}

function initTheme() {
  applyTheme(getCurrentTheme());
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', (event) => {
    try {
      if (localStorage.getItem(STORAGE_KEYS.THEME)) return;
    } catch {
      // Ignore
    }
    applyTheme(event.matches ? 'dark' : 'light');
  });
}

function toggleTheme() {
  const next = getCurrentTheme() === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem(STORAGE_KEYS.THEME, next);
  } catch {
    // Ignore
  }
  applyTheme(next);
}

function isStandaloneMode() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function updateOnlineStatus() {
  if (navigator.onLine) {
    el.offlinePill.classList.add('hidden');
  } else {
    el.offlinePill.classList.remove('hidden');
  }
}

async function handleInstallClick() {
  if (!state.deferredInstallPrompt) {
    openModal(el.installGuideModal);
    return;
  }
  state.deferredInstallPrompt.prompt();
  const choice = await state.deferredInstallPrompt.userChoice;
  state.deferredInstallPrompt = null;
  if (choice.outcome === 'accepted') {
    el.installBanner.classList.add('hidden');
  }
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Service worker registration skipped if unsupported
    });
  });
}

function renderAll() {
  const now = new Date();
  const currentMonth = toMonthKey(now);
  const budgetLimit = state.budgets[state.selectedMonth] ?? null;
  const summary = computeMonthlySummary(state.expenses, state.selectedMonth, budgetLimit, now);

  // Month bar
  el.monthDisplay.textContent = formatMonthYearEn(state.selectedMonth);
  el.monthInput.value = state.selectedMonth;
  el.currentMonthWrap.classList.toggle('hidden', state.selectedMonth === currentMonth);

  // Stats
  el.statMonthlyTotal.textContent = formatCurrency(summary.monthlyTotal);
  el.statTodayTotal.textContent = formatCurrency(summary.todayTotal);
  el.statEntryCount.textContent = formatInteger(summary.entryCount);
  el.statDailyAvg.textContent = formatCurrency(summary.dailyAverage);

  renderBudgetSection(summary);
  renderCategorySection(summary);
  renderExpensesSection(summary);
}

function renderBudgetSection(summary) {
  const { budget } = summary;
  if (!budget) {
    el.budgetSubtitle.textContent = formatMonthYearEn(state.selectedMonth);
    el.openBudgetBtn.textContent = 'Set Budget';
    el.budgetEmpty.classList.remove('hidden');
    el.budgetDetails.classList.add('hidden');
    return;
  }

  el.budgetSubtitle.textContent = `Target budget: ${formatCurrency(budget.limit)}`;
  el.openBudgetBtn.textContent = 'Change Budget';
  el.budgetEmpty.classList.add('hidden');
  el.budgetDetails.classList.remove('hidden');

  el.budgetSpent.textContent = formatCurrency(budget.spent);
  el.budgetPercent.textContent = formatPercent(budget.percentUsed);

  el.budgetProgressbar.setAttribute('aria-valuenow', String(Math.round(budget.barPercent)));
  el.budgetProgressFill.style.width = `${budget.barPercent}%`;
  el.budgetProgressFill.classList.remove('is-warn', 'is-over');
  el.budgetRemaining.classList.remove('is-ok', 'is-over');
  el.budgetAlert.classList.add('hidden');
  el.budgetAlert.classList.remove('is-warn', 'is-over');

  if (budget.isOver) {
    el.budgetProgressFill.classList.add('is-over');
    el.budgetRemainingLabel.textContent = 'Over Budget';
    el.budgetRemaining.textContent = formatCurrency(budget.overAmount);
    el.budgetRemaining.classList.add('is-over');
    el.budgetAlert.textContent = `Heads up: You exceeded your budget by ${formatCurrency(budget.overAmount)}.`;
    el.budgetAlert.classList.add('is-over');
    el.budgetAlert.classList.remove('hidden');
  } else {
    el.budgetRemainingLabel.textContent = 'Remaining';
    el.budgetRemaining.textContent = formatCurrency(budget.remaining);
    el.budgetRemaining.classList.add('is-ok');

    if (budget.percentUsed >= 80) {
      el.budgetProgressFill.classList.add('is-warn');
      el.budgetAlert.textContent = `Notice: You have used ${formatPercent(budget.percentUsed)} of this month’s budget.`;
      el.budgetAlert.classList.add('is-warn');
      el.budgetAlert.classList.remove('hidden');
    }
  }
}

function renderCategorySection(summary) {
  const { categoryTotals } = summary;
  el.categoryList.innerHTML = '';

  if (categoryTotals.length === 0) {
    el.categoryCountBadge.textContent = '';
    el.categoryEmpty.classList.remove('hidden');
    return;
  }

  el.categoryEmpty.classList.add('hidden');
  el.categoryCountBadge.textContent = `${formatInteger(categoryTotals.length)} ${categoryTotals.length === 1 ? 'category' : 'categories'}`;

  const fragment = document.createDocumentFragment();
  for (const cat of categoryTotals) {
    const li = document.createElement('li');
    li.className = 'category-item';

    const topRow = document.createElement('div');
    topRow.className = 'category-row-top';

    const nameWrap = document.createElement('div');
    nameWrap.className = 'category-name-wrap';

    const iconBox = document.createElement('span');
    iconBox.className = 'category-icon-box';
    iconBox.setAttribute('aria-hidden', 'true');
    iconBox.textContent = cat.icon;

    const textCol = document.createElement('div');
    const nameEl = document.createElement('div');
    nameEl.className = 'category-name';
    nameEl.textContent = cat.label;

    const metaEl = document.createElement('div');
    metaEl.className = 'category-meta';
    metaEl.textContent = `${formatInteger(cat.count)} ${cat.count === 1 ? 'entry' : 'entries'}`;

    textCol.append(nameEl, metaEl);
    nameWrap.append(iconBox, textCol);

    const amountWrap = document.createElement('div');
    amountWrap.className = 'category-amount-wrap';

    const amountEl = document.createElement('span');
    amountEl.className = 'category-amount';
    amountEl.textContent = formatCurrency(cat.total);

    const percentEl = document.createElement('span');
    percentEl.className = 'category-percent';
    percentEl.textContent = formatPercent(cat.percent);

    amountWrap.append(amountEl, percentEl);
    topRow.append(nameWrap, amountWrap);

    const barTrack = document.createElement('div');
    barTrack.className = 'category-bar-track';

    const barFill = document.createElement('div');
    barFill.className = 'category-bar-fill';
    barFill.style.width = `${Math.max(4, Math.min(100, cat.percent))}%`;
    barFill.style.backgroundColor = cat.color;

    barTrack.append(barFill);
    li.append(topRow, barTrack);
    fragment.append(li);
  }

  el.categoryList.append(fragment);
}

function renderExpensesSection(existingSummary) {
  const summary = existingSummary ?? computeMonthlySummary(
    state.expenses,
    state.selectedMonth,
    state.budgets[state.selectedMonth] ?? null
  );

  const hasQuery = state.searchQuery.trim().length > 0;
  el.clearSearchBtn.classList.toggle('hidden', !hasQuery);

  const filtered = searchExpenses(summary.monthExpenses, state.searchQuery);
  const filteredTotal = filtered.reduce((sum, item) => sum + item.amount, 0);
  const countLabel = `${formatInteger(filtered.length)} ${filtered.length === 1 ? 'entry' : 'entries'}`;

  if (summary.monthExpenses.length === 0) {
    el.entriesFilterBadge.textContent = '';
  } else if (hasQuery) {
    el.entriesFilterBadge.textContent = `${countLabel} • ${formatCurrency(filteredTotal)}`;
  } else {
    el.entriesFilterBadge.textContent = countLabel;
  }

  el.expenseList.innerHTML = '';

  if (filtered.length === 0) {
    el.entriesEmpty.classList.remove('hidden');
    if (hasQuery && summary.monthExpenses.length > 0) {
      el.entriesEmptyTitle.textContent = 'No matching expenses found';
      el.entriesEmptyDesc.textContent = 'Try searching with a different keyword.';
    } else {
      el.entriesEmptyTitle.textContent = 'No expenses for this month';
      el.entriesEmptyDesc.textContent = 'Tap “+ Add Expense” below to record your first entry.';
    }
    return;
  }

  el.entriesEmpty.classList.add('hidden');
  const fragment = document.createDocumentFragment();

  for (const item of filtered) {
    const category = CATEGORY_MAP[item.category] ?? CATEGORY_MAP.other;

    const li = document.createElement('li');
    li.className = 'expense-item';

    const left = document.createElement('div');
    left.className = 'expense-left';

    const badge = document.createElement('span');
    badge.className = 'expense-cat-badge';
    badge.setAttribute('aria-hidden', 'true');
    badge.textContent = category.icon;

    const info = document.createElement('div');
    info.className = 'expense-info';

    const desc = document.createElement('p');
    desc.className = 'expense-desc';
    desc.textContent = item.description;

    const sub = document.createElement('p');
    sub.className = 'expense-sub';

    const catSpan = document.createElement('span');
    catSpan.textContent = category.label;

    const dotSpan = document.createElement('span');
    dotSpan.setAttribute('aria-hidden', 'true');
    dotSpan.textContent = '•';

    const dateSpan = document.createElement('span');
    dateSpan.textContent = formatDateEn(item.date);

    sub.append(catSpan, dotSpan, dateSpan);
    info.append(desc, sub);
    left.append(badge, info);

    const right = document.createElement('div');
    right.className = 'expense-right';

    const amount = document.createElement('span');
    amount.className = 'expense-amount';
    amount.textContent = formatCurrency(item.amount);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'delete-entry-btn';
    delBtn.setAttribute('aria-label', `Delete ${item.description}`);
    delBtn.title = 'Delete entry';
    delBtn.textContent = '🗑️';
    delBtn.addEventListener('click', () => promptDeleteExpense(item));

    right.append(amount, delBtn);
    li.append(left, right);
    fragment.append(li);
  }

  el.expenseList.append(fragment);
}

function renderCategoryPills() {
  el.categoryPills.innerHTML = '';
  const selectedId = el.expenseCategory.value || CATEGORIES[0].id;

  for (const cat of CATEGORIES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `category-pill${cat.id === selectedId ? ' is-selected' : ''}`;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(cat.id === selectedId));
    btn.dataset.categoryId = cat.id;

    const icon = document.createElement('span');
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = cat.icon;

    const label = document.createElement('span');
    label.textContent = cat.label;

    btn.append(icon, label);
    btn.addEventListener('click', () => selectCategoryPill(cat.id));
    el.categoryPills.append(btn);
  }
}

function selectCategoryPill(categoryId) {
  el.expenseCategory.value = categoryId;
  const buttons = el.categoryPills.querySelectorAll('.category-pill');
  buttons.forEach((btn) => {
    const isMatch = btn.dataset.categoryId === categoryId;
    btn.classList.toggle('is-selected', isMatch);
    btn.setAttribute('aria-checked', String(isMatch));
  });
  hideFieldError(el.errorCategory);
}

function defaultDateForSelectedMonth() {
  const today = toLocalDateKey();
  if (today.startsWith(`${state.selectedMonth}-`)) {
    return today;
  }
  return `${state.selectedMonth}-01`;
}

function openExpenseModal(prefill = null) {
  el.expenseForm.reset();
  clearExpenseErrors();
  hideSmsStatus();
  selectCategoryPill(CATEGORIES[0].id);
  el.expenseDate.value = defaultDateForSelectedMonth();

  if (prefill && typeof prefill === 'object') {
    if (prefill.rawSharedText) el.smsPasteInput.value = prefill.rawSharedText;
    if (prefill.amount) el.expenseAmount.value = String(prefill.amount);
    if (prefill.description) el.expenseDescription.value = prefill.description;
    if (prefill.category && CATEGORY_MAP[prefill.category]) selectCategoryPill(prefill.category);
    if (prefill.date) el.expenseDate.value = prefill.date;
    if (prefill.amount || prefill.description) {
      showSmsStatus('Auto-filled from shared message. Review and tap Save.');
    }
  }

  openModal(el.expenseModal);
  if (prefill?.amount) {
    el.expenseDescription.focus();
  } else {
    el.expenseAmount.focus();
  }
}

function handleLaunchPrefill() {
  if (!window.location.search) return;
  const prefill = parsePrefillFromSearch(window.location.search);
  if (!prefill) return;
  window.history.replaceState({}, '', window.location.pathname);
  openExpenseModal(prefill);
}

async function handlePasteSmsClick() {
  if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
    el.smsPasteInput.focus();
    showSmsStatus('Paste your SMS directly into the box below.', true);
    return;
  }
  try {
    const clipText = await navigator.clipboard.readText();
    if (!clipText.trim()) {
      showSmsStatus('Clipboard is empty. Copy a bank or UPI SMS first.', true);
      return;
    }
    el.smsPasteInput.value = clipText;
    applyParsedSmsText(clipText);
  } catch {
    el.smsPasteInput.focus();
    showSmsStatus('Clipboard access blocked — long-press the box and tap Paste.', true);
  }
}

function applyParsedSmsText(text) {
  const trimmed = String(text ?? '').trim();
  if (!trimmed) {
    hideSmsStatus();
    return;
  }
  const parsed = parseExpenseMessage(trimmed);
  if (!parsed.found) {
    showSmsStatus('Could not detect amount or merchant — please enter manually.', true);
    return;
  }
  if (parsed.amount) el.expenseAmount.value = String(parsed.amount);
  if (parsed.description) el.expenseDescription.value = parsed.description;
  if (parsed.category && CATEGORY_MAP[parsed.category]) selectCategoryPill(parsed.category);
  if (parsed.date) el.expenseDate.value = parsed.date;
  clearExpenseErrors();

  if (parsed.looksLikeCredit) {
    showSmsStatus('Note: This looks like a credit/refund message. Check before saving.', true);
    return;
  }
  const catLabel = CATEGORY_MAP[parsed.category]?.label ?? 'Other';
  const amountLabel = parsed.amount ? formatCurrency(parsed.amount) : 'Amount';
  showSmsStatus(`Auto-filled ${amountLabel} • ${catLabel}`);
}

function showSmsStatus(message, isWarn = false) {
  el.smsParseStatus.textContent = message;
  el.smsParseStatus.classList.toggle('is-warn', isWarn);
  el.smsParseStatus.classList.remove('hidden');
}

function hideSmsStatus() {
  el.smsParseStatus.textContent = '';
  el.smsParseStatus.classList.remove('is-warn');
  el.smsParseStatus.classList.add('hidden');
}

function clearExpenseErrors() {
  hideFieldError(el.errorAmount);
  hideFieldError(el.errorDescription);
  hideFieldError(el.errorCategory);
  hideFieldError(el.errorDate);
}

function showFieldError(node, message) {
  if (!message) {
    hideFieldError(node);
    return;
  }
  node.textContent = message;
  node.classList.remove('hidden');
}

function hideFieldError(node) {
  node.textContent = '';
  node.classList.add('hidden');
}

function handleExpenseSubmit(event) {
  event.preventDefault();
  clearExpenseErrors();

  const result = validateExpenseInput({
    amount: el.expenseAmount.value,
    description: el.expenseDescription.value,
    category: el.expenseCategory.value,
    date: el.expenseDate.value
  });

  if (!result.valid) {
    showFieldError(el.errorAmount, result.errors.amount);
    showFieldError(el.errorDescription, result.errors.description);
    showFieldError(el.errorCategory, result.errors.category);
    showFieldError(el.errorDate, result.errors.date);
    return;
  }

  const entry = {
    id: createExpenseId(),
    ...result.value,
    createdAt: Date.now()
  };

  state.expenses.push(entry);
  saveExpenses(state.expenses);

  // Switch view to the expense's month so user sees what they just added
  state.selectedMonth = entry.date.slice(0, 7);
  closeModal(el.expenseModal);
  renderAll();
  showToast('Expense saved!');
}

function openBudgetModal() {
  hideFieldError(el.errorBudget);
  el.budgetModalMonth.textContent = `Budget for ${formatMonthYearEn(state.selectedMonth)}`;
  const existing = state.budgets[state.selectedMonth];
  el.budgetAmountInput.value = Number.isFinite(existing) ? String(existing) : '';
  el.removeBudgetBtn.classList.toggle('hidden', !Number.isFinite(existing));
  openModal(el.budgetModal);
  el.budgetAmountInput.focus();
}

function handleBudgetSubmit(event) {
  event.preventDefault();
  hideFieldError(el.errorBudget);

  const check = validateBudgetInput(el.budgetAmountInput.value);
  if (!check.valid) {
    showFieldError(el.errorBudget, check.error);
    return;
  }

  state.budgets[state.selectedMonth] = check.amount;
  saveBudgets(state.budgets);
  closeModal(el.budgetModal);
  renderAll();
  showToast('Monthly budget saved!');
}

function handleRemoveBudget() {
  delete state.budgets[state.selectedMonth];
  saveBudgets(state.budgets);
  closeModal(el.budgetModal);
  renderAll();
  showToast('Monthly budget removed.');
}

function promptDeleteExpense(item) {
  state.pendingDeleteId = item.id;
  el.confirmMessage.textContent = `Permanently delete “${item.description}” (${formatCurrency(item.amount)})?`;
  openModal(el.confirmModal);
}

function confirmDeleteExpense() {
  if (!state.pendingDeleteId) {
    closeModal(el.confirmModal);
    return;
  }
  state.expenses = state.expenses.filter((item) => item.id !== state.pendingDeleteId);
  state.pendingDeleteId = null;
  saveExpenses(state.expenses);
  closeModal(el.confirmModal);
  renderAll();
  showToast('Expense deleted.');
}

function exportBackupJson() {
  const payload = buildBackupPayload(state.expenses, state.budgets);
  const jsonString = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = `kharch-vahi-backup-${toLocalDateKey()}.json`;
  document.body.append(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('JSON backup downloaded!');
}

async function handleRestoreBackup(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;

  try {
    const text = await file.text();
    const parsed = parseBackupPayload(text);
    if (!parsed.valid) {
      showToast(parsed.error);
      return;
    }

    state.expenses = parsed.expenses;
    state.budgets = parsed.budgets;
    saveExpenses(state.expenses);
    saveBudgets(state.budgets);
    renderAll();
    showToast(`Restored ${formatInteger(parsed.expenses.length)} entries!`);
  } catch {
    showToast('Could not read the selected file.');
  }
}

function openModal(modal) {
  modal.classList.remove('hidden');
}

function closeModal(modal) {
  modal.classList.add('hidden');
}

function showToast(message) {
  el.toast.textContent = message;
  el.toast.classList.remove('hidden');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    el.toast.classList.add('hidden');
  }, 2800);
}

init();
