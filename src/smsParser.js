import { CATEGORY_MAP } from './constants.js';
import { normalizeDigits, parseLocalDate, toLocalDateKey } from './formatters.js';

const CATEGORY_KEYWORDS = [
  {
    id: 'groceries',
    patterns: ['dmart', 'bigbasket', 'blinkit', 'zepto', 'instamart', 'jiomart', 'kirana', 'dairy', 'milk', 'vegetable', 'veggie', 'fruit', 'supermarket', 'reliance fresh', 'more retail', 'nature basket', 'grocer']
  },
  {
    id: 'food',
    patterns: ['swiggy', 'zomato', 'chai', 'tea', 'coffee', 'cafe', 'restaurant', 'hotel', 'dhaba', 'bakery', 'pizza', 'burger', 'kfc', 'mcdonald', 'domino', 'biryani', 'snack', 'tiffin', 'canteen', 'eats']
  },
  {
    id: 'travel',
    patterns: ['uber', 'ola', 'rapido', 'petrol', 'diesel', 'fuel', 'hpcl', 'bpcl', 'iocl', 'indian oil', 'bharat petroleum', 'shell', 'metro', 'irctc', 'rail', 'bus', 'auto', 'rickshaw', 'fastag', 'toll', 'makemytrip', 'redbus', 'indigo', 'airindia']
  },
  {
    id: 'bills',
    patterns: ['jio', 'airtel', 'vi ', 'vodafone', 'bsnl', 'recharge', 'electricity', 'mseb', 'mahavitaran', 'bescom', 'tata power', 'adani', 'gas', 'mahanagar', 'indane', 'hp gas', 'bharat gas', 'broadband', 'wifi', 'fiber', 'bill', 'dth', 'tata play']
  },
  {
    id: 'health',
    patterns: ['pharmacy', 'medical', 'pharma', 'apollo', 'medplus', '1mg', 'pharmeasy', 'netmeds', 'hospital', 'clinic', 'doctor', 'lab', 'diagnostic', 'pathology', 'medicine', 'chemist']
  },
  {
    id: 'shopping',
    patterns: ['amazon', 'flipkart', 'myntra', 'ajio', 'nykaa', 'meesho', 'tatacliq', 'westside', 'zudio', 'pantaloons', 'decathlon', 'croma', 'vijay sales', 'reliance digital', 'mall']
  },
  {
    id: 'education',
    patterns: ['school', 'college', 'tuition', 'fees', 'udemy', 'coursera', 'book', 'stationery', 'exam', 'coaching']
  },
  {
    id: 'entertainment',
    patterns: ['bookmyshow', 'pvr', 'inox', 'cinema', 'movie', 'netflix', 'prime video', 'hotstar', 'spotify', 'youtube', 'game', 'playstore', 'google play']
  },
  {
    id: 'home',
    patterns: ['rent', 'society', 'maintenance', 'maid', 'cook', 'plumber', 'electrician', 'urban company', 'furniture', 'ikea', 'hardware']
  }
];

const MONTHS_MAP = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12
};

/**
 * Extracts expense fields (amount, description, category, date) from an Indian bank or UPI SMS/notification.
 * @param {string} rawText
 * @param {Date} [now]
 * @returns {{ found: boolean, amount?: number, description?: string, category?: string, date?: string, looksLikeCredit?: boolean }}
 */
export function parseExpenseMessage(rawText, now = new Date()) {
  const text = normalizeDigits(String(rawText ?? '')).replace(/\s+/g, ' ').trim();
  if (!text) return { found: false };

  const amount = extractAmount(text);
  const date = extractDate(text, now) || toLocalDateKey(now);
  const description = extractMerchant(text);
  const category = inferCategory(description || text, text);
  const looksLikeCredit = /\b(credited|received|refund|cashback|deposited)\b/i.test(text) &&
    !/\b(debited|spent|paid|sent|withdrawn|purchase)\b/i.test(text);

  if (!amount && !description) {
    return { found: false };
  }

  return {
    found: true,
    amount: amount ?? undefined,
    description: description || undefined,
    category,
    date,
    looksLikeCredit
  };
}

/**
 * Parses URL search parameters from Android Share Target or automation links (MacroDroid/Tasker).
 * @param {string} searchString
 * @param {Date} [now]
 */
export function parsePrefillFromSearch(searchString, now = new Date()) {
  const params = new URLSearchParams(searchString);
  const sharedText = [params.get('title'), params.get('text'), params.get('sms')]
    .filter(Boolean)
    .join(' ')
    .trim();

  const rawAmount = params.get('amount');
  const rawDesc = params.get('desc') || params.get('description');
  const rawCategory = params.get('category');
  const rawDate = params.get('date');

  if (!sharedText && !rawAmount && !rawDesc) {
    return null;
  }

  const parsedText = sharedText ? parseExpenseMessage(sharedText, now) : { found: false };
  const amountNum = rawAmount ? Number(normalizeDigits(rawAmount).replace(/,/g, '')) : parsedText.amount;
  const description = (rawDesc || parsedText.description || sharedText.slice(0, 60)).trim();
  const category = (rawCategory && CATEGORY_MAP[rawCategory])
    ? rawCategory
    : (parsedText.category || inferCategory(description, sharedText));
  const date = (rawDate && parseLocalDate(rawDate)) ? rawDate : (parsedText.date || toLocalDateKey(now));

  return {
    amount: Number.isFinite(amountNum) && amountNum > 0 ? Math.round(amountNum * 100) / 100 : undefined,
    description,
    category,
    date,
    rawSharedText: sharedText || undefined
  };
}

function extractAmount(text) {
  const patterns = [
    /(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i,
    /([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:rs\.?|inr|₹)/i,
    /(?:debited(?:\s+by)?|spent|paid|sent|amt(?:ount)?(?:\s*[:=])?)\s*(?:rs\.?|inr|₹)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i
  ];

  for (const regex of patterns) {
    const match = text.match(regex);
    if (match?.[1]) {
      const value = Number(match[1].replace(/,/g, ''));
      if (Number.isFinite(value) && value > 0) {
        return Math.round(value * 100) / 100;
      }
    }
  }
  return null;
}

function extractDate(text, now) {
  // YYYY-MM-DD
  const iso = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) {
    const candidate = `${iso[1]}-${iso[2]}-${iso[3]}`;
    if (parseLocalDate(candidate)) return candidate;
  }

  // DD-MM-YYYY or DD/MM/YYYY or DD-MM-YY
  const dmy = text.match(/\b(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})\b/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    let year = Number(dmy[3]);
    if (year < 100) year += 2000;
    const candidate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    if (parseLocalDate(candidate)) return candidate;
  }

  // DD Mon YYYY or DD Mon YY or DD Mon
  const dMon = text.match(/\b(\d{1,2})[\s-]+([A-Za-z]{3,9})(?:[\s,-]+(\d{2,4}))?\b/);
  if (dMon) {
    const day = Number(dMon[1]);
    const month = MONTHS_MAP[dMon[2].toLowerCase()];
    if (month) {
      let year = dMon[3] ? Number(dMon[3]) : now.getFullYear();
      if (year < 100) year += 2000;
      const candidate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      if (parseLocalDate(candidate)) return candidate;
    }
  }

  return null;
}

function extractMerchant(text) {
  const merchantPatterns = [
    /(?:to\s+vpa|vpa)\s+([a-z0-9._-]+@[a-z0-9._-]+)/i,
    /\b(?:to|at|towards|for|merchant)\s+([A-Za-z0-9][A-Za-z0-9 &.'_-]{1,40}?)(?=\s+(?:on|via|from|ref|upi|avl|bal|using|at|\d{2}[-/]|$)|[.,;]|$)/i,
    /\bvia\s+(google pay|gpay|phonepe|paytm|bhim|amazon pay)\b/i
  ];

  for (const regex of merchantPatterns) {
    const match = text.match(regex);
    if (match?.[1]) {
      let candidate = match[1].trim();
      if (candidate.includes('@')) {
        candidate = candidate.split('@')[0];
      }
      candidate = candidate.replace(/^vpa\s+/i, '').replace(/[-_.]+/g, ' ').trim();
      if (candidate && !/^(a\/c|acct|account|rs|inr|upi)$/i.test(candidate)) {
        return candidate.slice(0, 80);
      }
    }
  }
  return '';
}

function inferCategory(description, fullText) {
  const haystack = `${description} ${fullText}`.toLowerCase();
  for (const rule of CATEGORY_KEYWORDS) {
    if (rule.patterns.some((kw) => haystack.includes(kw))) {
      return rule.id;
    }
  }
  return 'other';
}
