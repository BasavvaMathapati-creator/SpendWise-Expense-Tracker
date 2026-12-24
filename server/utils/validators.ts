import { z } from 'zod';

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

export const SUPPORTED_CURRENCIES = [
  'USD',
  'EUR',
  'GBP',
  'INR',
  'CAD',
  'AUD',
  'JPY',
  'SGD',
] as const;

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(80, 'Name must be under 80 characters'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address')
    .max(160, 'Email is too long'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be under 128 characters')
    .regex(/[A-Za-z]/, 'Password must contain at least one letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  currency: z.enum(SUPPORTED_CURRENCIES).optional().default('USD'),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address'),
  password: z.string().min(1, 'Password is required').max(128),
});

export const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(80, 'Name must be under 80 characters')
      .optional(),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Please provide a valid email address')
      .max(160)
      .optional(),
    currentPassword: z.string().max(128).optional(),
    currency: z.enum(SUPPORTED_CURRENCIES).optional(),
    theme: z.enum(['light', 'dark']).optional(),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required').max(128),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(128, 'New password must be under 128 characters')
      .regex(/[A-Za-z]/, 'New password must contain at least one letter')
      .regex(/[0-9]/, 'New password must contain at least one number'),
  })
  .strict();

const isoDateStringSchema = z
  .string()
  .trim()
  .refine((val) => {
    if (!val) return false;
    const match = /^\d{4}-\d{2}-\d{2}/.test(val);
    if (!match) return false;
    const parsed = new Date(val);
    return !Number.isNaN(parsed.getTime());
  }, 'Please enter a valid date (YYYY-MM-DD)');

export const transactionCreateSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Title is required')
      .max(120, 'Title must be under 120 characters'),
    amount: z
      .number({ message: 'Amount must be a valid number' })
      .finite('Amount must be finite')
      .positive('Amount must be greater than zero')
      .max(1_000_000_000, 'Amount exceeds maximum limit'),
    type: z.enum(['income', 'expense']),
    category: z.string().trim().min(1, 'Category is required').max(60),
    date: isoDateStringSchema,
    paymentMethod: z.enum(PAYMENT_METHODS).default('Bank Transfer'),
    description: z.string().trim().max(500).optional().default(''),
  })
  .strict()
  .superRefine((val, ctx) => {
    const valid =
      val.type === 'income'
        ? (INCOME_CATEGORIES as readonly string[]).includes(val.category)
        : (EXPENSE_CATEGORIES as readonly string[]).includes(val.category);
    if (!valid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['category'],
        message: `Select a valid ${val.type} category`,
      });
    }
  });

export const transactionUpdateSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    amount: z.number().finite().positive().max(1_000_000_000).optional(),
    type: z.enum(['income', 'expense']).optional(),
    category: z.string().trim().min(1).max(60).optional(),
    date: isoDateStringSchema.optional(),
    paymentMethod: z.enum(PAYMENT_METHODS).optional(),
    description: z.string().trim().max(500).optional(),
  })
  .strict();

export const budgetCreateSchema = z
  .object({
    category: z.enum(EXPENSE_CATEGORIES, {
      message: 'Please select a valid expense category',
    }),
    amount: z
      .number({ message: 'Budget limit must be a valid number' })
      .finite()
      .positive('Budget limit must be greater than zero')
      .max(1_000_000_000),
    month: z.number().int().min(1).max(12),
    year: z.number().int().min(2000).max(2100),
  })
  .strict();

export const budgetUpdateSchema = z
  .object({
    category: z.enum(EXPENSE_CATEGORIES).optional(),
    amount: z.number().finite().positive().max(1_000_000_000).optional(),
    month: z.number().int().min(1).max(12).optional(),
    year: z.number().int().min(2000).max(2100).optional(),
  })
  .strict();

export const goalCreateSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Goal title is required')
      .max(100, 'Goal title must be under 100 characters'),
    targetAmount: z
      .number({ message: 'Target amount must be a valid number' })
      .finite()
      .positive('Target amount must be greater than zero')
      .max(1_000_000_000),
    currentAmount: z
      .number({ message: 'Current saved amount must be a valid number' })
      .finite()
      .min(0, 'Saved amount cannot be negative')
      .max(1_000_000_000)
      .default(0),
    targetDate: isoDateStringSchema,
    category: z.string().trim().min(1).max(50).optional().default('General'),
    notes: z.string().trim().max(400).optional().default(''),
  })
  .strict();

export const goalUpdateSchema = z
  .object({
    title: z.string().trim().min(1).max(100).optional(),
    targetAmount: z.number().finite().positive().max(1_000_000_000).optional(),
    currentAmount: z.number().finite().min(0).max(1_000_000_000).optional(),
    targetDate: isoDateStringSchema.optional(),
    category: z.string().trim().min(1).max(50).optional(),
    notes: z.string().trim().max(400).optional(),
  })
  .strict();
