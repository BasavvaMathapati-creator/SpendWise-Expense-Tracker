export const INCOME_CATEGORIES = [
  'Salary',
  'Business',
  'Freelance',
  'Investments',
  'Other income',
] as const;

export const EXPENSE_CATEGORIES = [
  'Food',
  'Transportation',
  'Education',
  'Shopping',
  'Entertainment',
  'Healthcare',
  'Bills',
  'Housing',
  'Other expenses',
] as const;

export const ALL_CATEGORIES = [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES] as const;

export const PAYMENT_METHODS = [
  'Bank Transfer',
  'Credit Card',
  'Debit Card',
  'Cash',
  'UPI',
  'Digital Wallet',
  'Other',
] as const;

export const CURRENCIES = [
  { code: 'USD', label: 'US Dollar ($)', symbol: '$' },
  { code: 'EUR', label: 'Euro (€)', symbol: '€' },
  { code: 'GBP', label: 'British Pound (£)', symbol: '£' },
  { code: 'INR', label: 'Indian Rupee (₹)', symbol: '₹' },
  { code: 'CAD', label: 'Canadian Dollar (CA$)', symbol: 'CA$' },
  { code: 'AUD', label: 'Australian Dollar (A$)', symbol: 'A$' },
  { code: 'JPY', label: 'Japanese Yen (¥)', symbol: '¥' },
  { code: 'SGD', label: 'Singapore Dollar (S$)', symbol: 'S$' },
] as const;

export const GOAL_CATEGORIES = [
  'Safety Net',
  'Travel',
  'Home',
  'Education',
  'Equipment',
  'Retirement',
  'Vehicle',
  'General',
] as const;

// Restrained indigo/violet/slate/semantic palette for charts
export const CATEGORY_COLORS: Record<string, string> = {
  Housing: '#3730A3',
  Food: '#6366F1',
  Bills: '#7C3AED',
  Transportation: '#0D9488',
  Shopping: '#E11D48',
  Healthcare: '#D97706',
  Education: '#2563EB',
  Entertainment: '#9333EA',
  'Other expenses': '#64748B',
  Salary: '#059669',
  Business: '#047857',
  Freelance: '#10B981',
  Investments: '#34D399',
  'Other income': '#6EE7B7',
};

export function getCategoryColor(category: string, index = 0): string {
  if (CATEGORY_COLORS[category]) return CATEGORY_COLORS[category];
  const palette = [
    '#3730A3',
    '#6366F1',
    '#7C3AED',
    '#0D9488',
    '#D97706',
    '#E11D48',
    '#64748B',
  ];
  return palette[index % palette.length];
}
