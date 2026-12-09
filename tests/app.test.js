import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  formatCurrency,
  formatDateEn,
  formatMonthYearEn,
  normalizeDigits,
  parseAmountInput,
  shiftMonthKey
} from '../src/formatters.js';
import {
  computeMonthlySummary,
  searchExpenses,
  validateBudgetInput,
  validateExpenseInput
} from '../src/analytics.js';
import {
  buildBackupPayload,
  loadBudgets,
  loadExpenses,
  parseBackupPayload,
  saveBudgets,
  saveExpenses
} from '../src/storage.js';
import { parseExpenseMessage, parsePrefillFromSearch } from '../src/smsParser.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, val) => store.set(key, String(val))
  };
}

test('formatters: parses ASCII/Devanagari amounts and formats INR in en-IN', () => {
  assert.equal(normalizeDigits('१२५.५०'), '125.50');
  assert.equal(parseAmountInput('250'), 250);
  assert.equal(parseAmountInput('1,250.75'), 1250.75);
  assert.ok(Number.isNaN(parseAmountInput('-50')));
  assert.ok(Number.isNaN(parseAmountInput('abc')));

  assert.equal(formatCurrency(500), '₹500');
  assert.equal(formatCurrency(12345.5), '₹12,345.50');
  assert.match(formatDateEn('2026-12-09'), /2026/);
  assert.equal(formatMonthYearEn('2026-12'), 'December 2026');
  assert.equal(shiftMonthKey('2026-01', -1), '2025-12');
  assert.equal(shiftMonthKey('2026-12', 1), '2027-01');
});

test('validation: validates expense and budget inputs with English errors', () => {
  const invalid = validateExpenseInput({
    amount: '0',
    description: '   ',
    category: 'unknown',
    date: '2026-02-30'
  });
  assert.equal(invalid.valid, false);
  assert.match(invalid.errors.amount, /greater than 0/);
  assert.match(invalid.errors.description, /description/);
  assert.match(invalid.errors.category, /category/);
  assert.match(invalid.errors.date, /date/);

  const valid = validateExpenseInput({
    amount: '350.50',
    description: '  Vegetables & fruits  ',
    category: 'groceries',
    date: '2026-12-09'
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.value, {
    amount: 350.5,
    description: 'Vegetables & fruits',
    category: 'groceries',
    date: '2026-12-09'
  });

  assert.equal(validateBudgetInput('0').valid, false);
  assert.deepEqual(validateBudgetInput('15000'), { valid: true, amount: 15000 });
});

test('analytics: computes monthly totals, today total, daily avg, budget, and categories', () => {
  const now = new Date(2026, 11, 9, 12, 0, 0); // 2026-12-09
  const expenses = [
    { id: '1', amount: 450, description: 'Vegetables', category: 'groceries', date: '2026-12-09', createdAt: 2 },
    { id: '2', amount: 150, description: 'Tea & snacks', category: 'food', date: '2026-12-09', createdAt: 1 },
    { id: '3', amount: 1200, description: 'Monthly rations', category: 'groceries', date: '2026-12-05', createdAt: 1 },
    { id: '4', amount: 900, description: 'Petrol', category: 'travel', date: '2026-11-20', createdAt: 1 }
  ];

  const decSummary = computeMonthlySummary(expenses, '2026-12', 2000, now);
  assert.equal(decSummary.monthlyTotal, 1800);
  assert.equal(decSummary.todayTotal, 600);
  assert.equal(decSummary.entryCount, 3);
  assert.equal(decSummary.activeDays, 9);
  assert.equal(decSummary.dailyAverage, 200);
  assert.equal(decSummary.budget.spent, 1800);
  assert.equal(decSummary.budget.remaining, 200);
  assert.equal(decSummary.budget.percentUsed, 90);
  assert.equal(decSummary.budget.isOver, false);
  assert.equal(decSummary.categoryTotals[0].id, 'groceries');
  assert.equal(decSummary.categoryTotals[0].total, 1650);

  // Over-budget check
  const overBudget = computeMonthlySummary(expenses, '2026-12', 1500, now);
  assert.equal(overBudget.budget.isOver, true);
  assert.equal(overBudget.budget.overAmount, 300);

  // Past month daily average divides by full month days (30 days in Nov)
  const novSummary = computeMonthlySummary(expenses, '2026-11', null, now);
  assert.equal(novSummary.monthlyTotal, 900);
  assert.equal(novSummary.activeDays, 30);
  assert.equal(novSummary.dailyAverage, 30);
  assert.equal(novSummary.budget, null);

  // Search by description or category
  assert.equal(searchExpenses(decSummary.monthExpenses, 'groceries').length, 2);
  assert.equal(searchExpenses(decSummary.monthExpenses, 'tea').length, 1);
});

test('storage: saves, loads, exports, and restores JSON backup', () => {
  const storage = createMemoryStorage();
  const sampleExpenses = [
    { id: 'a1', amount: 250, description: 'Milk', category: 'groceries', date: '2026-12-09', createdAt: 100 }
  ];
  const sampleBudgets = { '2026-12': 10000 };

  saveExpenses(sampleExpenses, storage);
  saveBudgets(sampleBudgets, storage);

  assert.equal(loadExpenses(storage).length, 1);
  assert.deepEqual(loadBudgets(storage), { '2026-12': 10000 });

  const backup = buildBackupPayload(sampleExpenses, sampleBudgets, new Date('2026-12-09T06:00:00Z'));
  const json = JSON.stringify(backup);
  const restored = parseBackupPayload(json);

  assert.equal(restored.valid, true);
  assert.equal(restored.expenses.length, 1);
  assert.equal(restored.expenses[0].description, 'Milk');
  assert.deepEqual(restored.budgets, { '2026-12': 10000 });

  assert.equal(parseBackupPayload('{bad').valid, false);
  assert.equal(parseBackupPayload('{"budgets":{}}').valid, false);
});

test('PWA: manifest and service worker assets exist and are valid', async () => {
  const manifestRaw = await fs.readFile(path.join(ROOT_DIR, 'manifest.webmanifest'), 'utf8');
  const manifest = JSON.parse(manifestRaw);

  assert.equal(manifest.lang, 'en-IN');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.short_name, 'Kharch Vahi');
  assert.equal(manifest.share_target.action, './');
  assert.ok(manifest.icons.length >= 3);

  for (const icon of manifest.icons) {
    const iconPath = path.join(ROOT_DIR, icon.src.replace('./', ''));
    const data = await fs.readFile(iconPath);
    if (icon.type === 'image/png') {
      assert.deepEqual(data.subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    }
  }

  const swRaw = await fs.readFile(path.join(ROOT_DIR, 'sw.js'), 'utf8');
  const matches = [...swRaw.matchAll(/'(\.\/[^']*)'/g)].map((m) => m[1]);
  assert.ok(matches.length >= 10);

  for (const asset of matches) {
    const rel = asset === './' ? 'index.html' : asset.replace('./', '');
    const stat = await fs.stat(path.join(ROOT_DIR, rel));
    assert.ok(stat.isFile(), `Missing cached asset: ${asset}`);
  }
});

test('smsParser: extracts amount, merchant, category, and date from bank/UPI SMS', () => {
  const now = new Date(2026, 11, 9, 12, 0, 0);

  const upi = parseExpenseMessage(
    'Rs.250.00 debited from A/c **1234 on 09-12-26 to VPA swiggy@icici (UPI Ref 123456).',
    now
  );
  assert.equal(upi.found, true);
  assert.equal(upi.amount, 250);
  assert.equal(upi.description, 'swiggy');
  assert.equal(upi.category, 'food');
  assert.equal(upi.date, '2026-12-09');
  assert.equal(upi.looksLikeCredit, false);

  const card = parseExpenseMessage(
    'INR 1,249.50 spent on HDFC Bank Card XX4321 at DMART on 09 Dec 2026.',
    now
  );
  assert.equal(card.amount, 1249.5);
  assert.equal(card.description, 'DMART');
  assert.equal(card.category, 'groceries');
  assert.equal(card.date, '2026-12-09');

  const credit = parseExpenseMessage('Your A/c is credited by Rs. 500.00 from refund.', now);
  assert.equal(credit.looksLikeCredit, true);

  const prefill = parsePrefillFromSearch('?text=Paid+%E2%82%B9420+to+UBER+INDIA+via+Google+Pay', now);
  assert.equal(prefill.amount, 420);
  assert.equal(prefill.description, 'UBER INDIA');
  assert.equal(prefill.category, 'travel');
});
