import {
  CATEGORIES,
  CATEGORY_MAP,
  MAX_DESCRIPTION_LENGTH,
  MAX_EXPENSE_AMOUNT
} from './constants.js';
import {
  formatInteger,
  normalizeDigits,
  parseAmountInput,
  parseLocalDate,
  toLocalDateKey,
  toMonthKey
} from './formatters.js';

/**
 * Validates expense form inputs and returns field errors if invalid.
 * @param {{ amount: string|number, description: string, category: string, date: string }} input
 * @returns {{ valid: boolean, errors: Record<string, string>, value?: { amount: number, description: string, category: string, date: string } }}
 */
export function validateExpenseInput(input) {
  const errors = {};

  const amount = typeof input.amount === 'number'
    ? (Number.isFinite(input.amount) ? Math.round(input.amount * 100) / 100 : Number.NaN)
    : parseAmountInput(input.amount);

  if (!Number.isFinite(amount) || amount <= 0) {
    errors.amount = 'Please enter a valid amount greater than 0.';
  } else if (amount > MAX_EXPENSE_AMOUNT) {
    errors.amount = 'Amount exceeds the maximum allowed limit.';
  }

  const description = String(input.description ?? '').trim().replace(/\s+/g, ' ');
  if (!description) {
    errors.description = 'Please enter an expense description.';
  } else if (description.length > MAX_DESCRIPTION_LENGTH) {
    errors.description = `Keep the description under ${formatInteger(MAX_DESCRIPTION_LENGTH)} characters.`;
  }

  const category = String(input.category ?? '').trim();
  if (!CATEGORY_MAP[category]) {
    errors.category = 'Please choose a valid category.';
  }

  const date = String(input.date ?? '').trim();
  if (!parseLocalDate(date)) {
    errors.date = 'Please select a valid date.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    value: { amount, description, category, date }
  };
}

/**
 * Validates a monthly budget amount input.
 * @param {string|number} rawAmount
 * @returns {{ valid: boolean, error?: string, amount?: number }}
 */
export function validateBudgetInput(rawAmount) {
  const amount = typeof rawAmount === 'number'
    ? (Number.isFinite(rawAmount) ? Math.round(rawAmount * 100) / 100 : Number.NaN)
    : parseAmountInput(rawAmount);

  if (!Number.isFinite(amount) || amount <= 0) {
    return { valid: false, error: 'Please enter a valid budget amount greater than 0.' };
  }
  if (amount > MAX_EXPENSE_AMOUNT * 10) {
    return { valid: false, error: 'Budget amount is too large.' };
  }
  return { valid: true, amount };
}

/**
 * Returns the number of days elapsed (for current month) or total days (for past/future months).
 * Always at least 1 to avoid division by zero.
 * @param {string} monthKey
 * @param {Date} [now]
 * @returns {number}
 */
export function getActiveDaysInMonth(monthKey, now = new Date()) {
  const [y, m] = monthKey.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const currentMonthKey = toMonthKey(now);

  if (monthKey === currentMonthKey) {
    return Math.max(1, now.getDate());
  }
  return Math.max(1, daysInMonth);
}

/**
 * Filters expenses belonging to a YYYY-MM month and sorts newest first.
 * @param {Array} expenses
 * @param {string} monthKey
 * @returns {Array}
 */
export function getMonthExpenses(expenses, monthKey) {
  return expenses
    .filter((item) => typeof item.date === 'string' && item.date.startsWith(`${monthKey}-`))
    .slice()
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return (b.createdAt ?? 0) - (a.createdAt ?? 0);
    });
}

/**
 * Filters expenses by search query matching description or category name.
 * @param {Array} expenses
 * @param {string} query
 * @returns {Array}
 */
export function searchExpenses(expenses, query) {
  const normalizedQuery = normalizeDigits(query).trim().toLowerCase();
  if (!normalizedQuery) return expenses;

  return expenses.filter((item) => {
    const desc = normalizeDigits(item.description ?? '').toLowerCase();
    const catLabel = (CATEGORY_MAP[item.category]?.label ?? '').toLowerCase();
    return desc.includes(normalizedQuery) || catLabel.includes(normalizedQuery);
  });
}

/**
 * Computes monthly summary metrics, budget progress, and category breakdown.
 * @param {Array} allExpenses
 * @param {string} monthKey
 * @param {number|null} budgetAmount
 * @param {Date} [now]
 */
export function computeMonthlySummary(allExpenses, monthKey, budgetAmount, now = new Date()) {
  const monthExpenses = getMonthExpenses(allExpenses, monthKey);
  const todayKey = toLocalDateKey(now);

  let monthlyTotal = 0;
  let todayTotal = 0;
  const categoryMap = new Map();

  for (const cat of CATEGORIES) {
    categoryMap.set(cat.id, {
      ...cat,
      total: 0,
      count: 0,
      percent: 0
    });
  }

  for (const item of monthExpenses) {
    const amount = Number(item.amount) || 0;
    monthlyTotal += amount;
    if (item.date === todayKey) {
      todayTotal += amount;
    }
    const bucket = categoryMap.get(item.category) ?? categoryMap.get('other');
    bucket.total += amount;
    bucket.count += 1;
  }

  monthlyTotal = Math.round(monthlyTotal * 100) / 100;
  todayTotal = Math.round(todayTotal * 100) / 100;

  const entryCount = monthExpenses.length;
  const activeDays = getActiveDaysInMonth(monthKey, now);
  const dailyAverage = entryCount > 0 ? Math.round((monthlyTotal / activeDays) * 100) / 100 : 0;

  const categoryTotals = Array.from(categoryMap.values())
    .filter((cat) => cat.total > 0)
    .map((cat) => ({
      ...cat,
      total: Math.round(cat.total * 100) / 100,
      percent: monthlyTotal > 0 ? Math.round((cat.total / monthlyTotal) * 1000) / 10 : 0
    }))
    .sort((a, b) => b.total - a.total);

  let budget = null;
  if (Number.isFinite(budgetAmount) && budgetAmount > 0) {
    const rawPercent = (monthlyTotal / budgetAmount) * 100;
    const percentUsed = Math.round(rawPercent * 10) / 10;
    const remaining = Math.round((budgetAmount - monthlyTotal) * 100) / 100;
    budget = {
      limit: budgetAmount,
      spent: monthlyTotal,
      remaining,
      isOver: remaining < 0,
      overAmount: remaining < 0 ? Math.abs(remaining) : 0,
      percentUsed,
      barPercent: Math.min(100, Math.max(0, percentUsed))
    };
  }

  return {
    monthKey,
    monthExpenses,
    monthlyTotal,
    todayTotal,
    entryCount,
    activeDays,
    dailyAverage,
    categoryTotals,
    budget
  };
}
