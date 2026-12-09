export const APP_VERSION = 1;

export const STORAGE_KEYS = {
  EXPENSES: 'kharch_vahi_expenses_v1',
  BUDGETS: 'kharch_vahi_budgets_v1',
  THEME: 'kharch_vahi_theme_v1'
};

export const MAX_EXPENSE_AMOUNT = 10000000; // ₹1 Crore
export const MAX_DESCRIPTION_LENGTH = 80;

export const CATEGORIES = [
  { id: 'groceries', label: 'Groceries & Veggies', icon: '🛒', color: '#2D7A4F' },
  { id: 'food', label: 'Food, Tea & Snacks', icon: '🍛', color: '#D96B27' },
  { id: 'travel', label: 'Travel & Fuel', icon: '🚌', color: '#2A6F97' },
  { id: 'bills', label: 'Bills & Recharge', icon: '⚡', color: '#8C4A9E' },
  { id: 'home', label: 'Rent & Household', icon: '🏠', color: '#B55D4C' },
  { id: 'health', label: 'Health & Medicine', icon: '💊', color: '#C0392B' },
  { id: 'shopping', label: 'Shopping & Clothes', icon: '🛍️', color: '#C84B31' },
  { id: 'education', label: 'Education', icon: '📚', color: '#3B6978' },
  { id: 'entertainment', label: 'Entertainment', icon: '🎬', color: '#B07D2B' },
  { id: 'other', label: 'Other', icon: '📌', color: '#6D6158' }
];

export const CATEGORY_MAP = Object.fromEntries(
  CATEGORIES.map((category) => [category.id, category])
);
