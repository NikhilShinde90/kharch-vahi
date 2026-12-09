import { APP_VERSION, CATEGORY_MAP, STORAGE_KEYS } from './constants.js';
import { validateBudgetInput, validateExpenseInput } from './analytics.js';

function getDefaultStorage() {
  if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
    return globalThis.localStorage;
  }
  return null;
}

/**
 * Generates a unique id for an expense record.
 * @returns {string}
 */
export function createExpenseId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `exp_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Loads sanitized expenses from device storage.
 * @param {Storage|null} [storage]
 * @returns {Array}
 */
export function loadExpenses(storage = getDefaultStorage()) {
  if (!storage) return [];
  try {
    const raw = storage.getItem(STORAGE_KEYS.EXPENSES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return sanitizeExpenses(parsed);
  } catch {
    return [];
  }
}

/**
 * Saves expenses array to device storage.
 * @param {Array} expenses
 * @param {Storage|null} [storage]
 */
export function saveExpenses(expenses, storage = getDefaultStorage()) {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses));
    return true;
  } catch {
    return false;
  }
}

/**
 * Loads per-month budgets map (`{ "YYYY-MM": number }`) from device storage.
 * @param {Storage|null} [storage]
 * @returns {Record<string, number>}
 */
export function loadBudgets(storage = getDefaultStorage()) {
  if (!storage) return {};
  try {
    const raw = storage.getItem(STORAGE_KEYS.BUDGETS);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return sanitizeBudgets(parsed);
  } catch {
    return {};
  }
}

/**
 * Saves per-month budgets map to device storage.
 * @param {Record<string, number>} budgets
 * @param {Storage|null} [storage]
 */
export function saveBudgets(budgets, storage = getDefaultStorage()) {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEYS.BUDGETS, JSON.stringify(budgets));
    return true;
  } catch {
    return false;
  }
}

/**
 * Builds a serializable JSON backup payload.
 * @param {Array} expenses
 * @param {Record<string, number>} budgets
 * @param {Date} [now]
 */
export function buildBackupPayload(expenses, budgets, now = new Date()) {
  return {
    app: 'Kharch Vahi',
    version: APP_VERSION,
    currency: 'INR',
    locale: 'en-IN',
    exportedAt: now.toISOString(),
    expenses: sanitizeExpenses(expenses),
    budgets: sanitizeBudgets(budgets)
  };
}

/**
 * Parses and validates an imported JSON backup file string.
 * @param {string} jsonText
 * @returns {{ valid: boolean, error?: string, expenses?: Array, budgets?: Record<string, number> }}
 */
export function parseBackupPayload(jsonText) {
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, error: 'Invalid backup file format.' };
    }
    if (!Array.isArray(parsed.expenses)) {
      return { valid: false, error: 'No expenses list found in backup file.' };
    }

    const expenses = sanitizeExpenses(parsed.expenses);
    const budgets = parsed.budgets && typeof parsed.budgets === 'object' && !Array.isArray(parsed.budgets)
      ? sanitizeBudgets(parsed.budgets)
      : {};

    return { valid: true, expenses, budgets };
  } catch {
    return { valid: false, error: 'Please select a valid JSON backup file.' };
  }
}

function sanitizeExpenses(items) {
  const valid = [];
  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    const category = CATEGORY_MAP[item.category] ? item.category : 'other';
    const check = validateExpenseInput({
      amount: item.amount,
      description: item.description,
      category,
      date: item.date
    });
    if (!check.valid) continue;

    valid.push({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : createExpenseId(),
      amount: check.value.amount,
      description: check.value.description,
      category: check.value.category,
      date: check.value.date,
      createdAt: Number.isFinite(item.createdAt) ? item.createdAt : Date.now()
    });
  }
  return valid;
}

function sanitizeBudgets(rawBudgets) {
  const clean = {};
  for (const [monthKey, value] of Object.entries(rawBudgets)) {
    if (!/^\d{4}-\d{2}$/.test(monthKey)) continue;
    const check = validateBudgetInput(value);
    if (check.valid) {
      clean[monthKey] = check.amount;
    }
  }
  return clean;
}
