const DEVANAGARI_DIGITS = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9'
};

const currencyWholeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0
});

const currencyDecimalFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const integerFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0
});

const percentFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 1
});

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric'
});

const shortDateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short'
});

const monthYearFormatter = new Intl.DateTimeFormat('en-IN', {
  month: 'long',
  year: 'numeric'
});

/**
 * Converts Devanagari numerals (०-९) in user input into ASCII digits (0-9).
 * @param {string} value
 * @returns {string}
 */
export function normalizeDigits(value) {
  return String(value ?? '').replace(/[०-९]/g, (digit) => DEVANAGARI_DIGITS[digit] ?? digit);
}

/**
 * Parses a positive currency input string (supporting ASCII or Devanagari numerals).
 * Returns NaN when invalid.
 * @param {string|number} raw
 * @returns {number}
 */
export function parseAmountInput(raw) {
  const cleaned = normalizeDigits(raw).trim().replace(/,/g, '');
  if (!cleaned || !/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    return Number.NaN;
  }
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) / 100 : Number.NaN;
}

/**
 * Formats an INR amount in Indian English (en-IN) locale.
 * Whole numbers omit .00 to keep mobile cards clean; paise are shown to 2 decimals.
 * @param {number} amount
 * @returns {string}
 */
export function formatCurrency(amount) {
  const safe = Number.isFinite(amount) ? amount : 0;
  const rounded = Math.round(safe * 100) / 100;
  if (Math.abs(rounded - Math.round(rounded)) < 0.001) {
    return currencyWholeFormatter.format(Math.round(rounded));
  }
  return currencyDecimalFormatter.format(rounded);
}

/**
 * Formats a whole integer in Indian (en-IN) locale.
 * @param {number} value
 * @returns {string}
 */
export function formatInteger(value) {
  return integerFormatter.format(Math.round(Number.isFinite(value) ? value : 0));
}

/**
 * Formats a percentage in Indian (en-IN) locale.
 * @param {number} value
 * @returns {string}
 */
export function formatPercent(value) {
  const safe = Number.isFinite(value) ? value : 0;
  return `${percentFormatter.format(safe)}%`;
}

/**
 * Parses a YYYY-MM-DD local date string safely without timezone shifts.
 * @param {string} isoDate
 * @returns {Date|null}
 */
export function parseLocalDate(isoDate) {
  if (typeof isoDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return null;
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  if (
    date.getFullYear() !== y ||
    date.getMonth() !== m - 1 ||
    date.getDate() !== d
  ) {
    return null;
  }
  return date;
}

/**
 * Formats a YYYY-MM-DD date string for India (en-IN).
 * @param {string} isoDate
 * @returns {string}
 */
export function formatDateEn(isoDate) {
  const date = parseLocalDate(isoDate);
  if (!date) return isoDate || '';
  return dateFormatter.format(date);
}

/**
 * Formats a YYYY-MM-DD date string as day + short month in India (en-IN).
 * @param {string} isoDate
 * @returns {string}
 */
export function formatShortDateEn(isoDate) {
  const date = parseLocalDate(isoDate);
  if (!date) return isoDate || '';
  return shortDateFormatter.format(date);
}

/**
 * Formats a YYYY-MM month key as month & year (e.g., "December 2026").
 * @param {string} monthKey
 * @returns {string}
 */
export function formatMonthYearEn(monthKey) {
  if (typeof monthKey !== 'string' || !/^\d{4}-\d{2}$/.test(monthKey)) {
    return monthKey || '';
  }
  const [y, m] = monthKey.split('-').map(Number);
  const date = new Date(y, m - 1, 1);
  return monthYearFormatter.format(date);
}

/**
 * Returns local today's date in YYYY-MM-DD format.
 * @param {Date} [now]
 * @returns {string}
 */
export function toLocalDateKey(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns local month key in YYYY-MM format.
 * @param {Date} [now]
 * @returns {string}
 */
export function toMonthKey(now = new Date()) {
  return toLocalDateKey(now).slice(0, 7);
}

/**
 * Shifts a YYYY-MM month key by delta months.
 * @param {string} monthKey
 * @param {number} delta
 * @returns {string}
 */
export function shiftMonthKey(monthKey, delta) {
  const [y, m] = monthKey.split('-').map(Number);
  const shifted = new Date(y, m - 1 + delta, 1);
  return toMonthKey(shifted);
}
