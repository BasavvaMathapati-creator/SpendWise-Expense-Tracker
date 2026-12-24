import { getCurrentMonthYear, getMonthKeyOffset } from './analyticsService';
import { store } from './store';

function dateInMonth(year: number, month: number, day: number): string {
  const maxDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const safeDay = Math.min(Math.max(1, day), maxDay);
  return `${year}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

export async function seedSampleDataForUser(userId: string) {
  const existingTx = await store.listAllTransactions(userId);
  if (existingTx.length > 0) {
    const err = new Error(
      'Your account already has transactions. Sample data can only be loaded into an empty workspace.'
    ) as Error & { statusCode?: number };
    err.statusCode = 409;
    throw err;
  }

  const { year, month } = getCurrentMonthYear();
  const txs: {
    title: string;
    amount: number;
    type: 'income' | 'expense';
    category: string;
    date: string;
    paymentMethod: string;
    description: string;
  }[] = [];

  const monthOffsets = [-5, -4, -3, -2, -1, 0];
  monthOffsets.forEach((offset, idx) => {
    const info = getMonthKeyOffset(year, month, offset);
    const y = info.year;
    const m = info.month;

    // Income records
    txs.push({
      title: 'Monthly Salary Deposit',
      amount: 5400,
      type: 'income',
      category: 'Salary',
      date: dateInMonth(y, m, 1),
      paymentMethod: 'Bank Transfer',
      description: 'Primary employment payroll deposit',
    });

    if (idx % 2 === 1) {
      txs.push({
        title: 'UI Consulting Sprint',
        amount: 950 + idx * 110,
        type: 'income',
        category: 'Freelance',
        date: dateInMonth(y, m, 14),
        paymentMethod: 'Bank Transfer',
        description: 'Client design engineering advisory',
      });
    }

    if (idx === 2 || idx === 5) {
      txs.push({
        title: 'Index Fund Dividend',
        amount: idx === 5 ? 310 : 240,
        type: 'income',
        category: 'Investments',
        date: dateInMonth(y, m, 18),
        paymentMethod: 'Bank Transfer',
        description: 'Quarterly ETF distribution',
      });
    }

    // Core recurring expenses
    txs.push(
      {
        title: 'Apartment Rent',
        amount: 1650,
        type: 'expense',
        category: 'Housing',
        date: dateInMonth(y, m, 2),
        paymentMethod: 'Bank Transfer',
        description: 'Monthly lease payment',
      },
      {
        title: 'Electricity & Fiber Internet',
        amount: 168 + (idx % 3) * 14,
        type: 'expense',
        category: 'Bills',
        date: dateInMonth(y, m, 6),
        paymentMethod: 'Debit Card',
        description: 'Monthly utility and broadband bill',
      },
      {
        title: 'Fresh Market Groceries',
        amount: 420 + (idx % 4) * 28,
        type: 'expense',
        category: 'Food',
        date: dateInMonth(y, m, 9),
        paymentMethod: 'Credit Card',
        description: 'Household weekly groceries',
      },
      {
        title: 'Neighborhood Dining',
        amount: 145 + (offset === 0 ? 115 : idx * 12),
        type: 'expense',
        category: 'Food',
        date: dateInMonth(y, m, 16),
        paymentMethod: 'Credit Card',
        description: 'Restaurants and coffee shops',
      },
      {
        title: 'Metro Pass & Rideshare',
        amount: 118 + (idx % 3) * 22,
        type: 'expense',
        category: 'Transportation',
        date: dateInMonth(y, m, 11),
        paymentMethod: 'Digital Wallet',
        description: 'Transit pass and local travel',
      },
      {
        title: 'Streaming & Cloud Tools',
        amount: 54,
        type: 'expense',
        category: 'Entertainment',
        date: dateInMonth(y, m, 12),
        paymentMethod: 'Credit Card',
        description: 'Monthly media subscriptions',
      },
      {
        title: 'Pharmacy & Wellness Check',
        amount: idx === 3 ? 210 : 65,
        type: 'expense',
        category: 'Healthcare',
        date: dateInMonth(y, m, 19),
        paymentMethod: 'Debit Card',
        description: 'Routine healthcare expenses',
      }
    );

    if (idx === 1 || idx === 4) {
      txs.push({
        title: 'Online Engineering Course',
        amount: 185,
        type: 'expense',
        category: 'Education',
        date: dateInMonth(y, m, 15),
        paymentMethod: 'Credit Card',
        description: 'Professional skill development',
      });
    }

    if (offset === 0) {
      txs.push({
        title: 'Autumn Jacket & Desk Lamp',
        amount: 340,
        type: 'expense',
        category: 'Shopping',
        date: dateInMonth(y, m, 15),
        paymentMethod: 'Credit Card',
        description: 'Seasonal apparel and workspace upgrade',
      });
    } else if (idx % 2 === 0) {
      txs.push({
        title: 'Household Supplies',
        amount: 120 + idx * 15,
        type: 'expense',
        category: 'Shopping',
        date: dateInMonth(y, m, 20),
        paymentMethod: 'Credit Card',
        description: 'Home essentials',
      });
    }
  });

  const createdTx = await store.createTransactionsBulk(userId, txs);

  // Create current month category budgets so warnings and tracking display immediately
  const budgetDefs = [
    { category: 'Housing', amount: 1700 },
    { category: 'Food', amount: 650 },
    { category: 'Bills', amount: 220 },
    { category: 'Transportation', amount: 180 },
    { category: 'Shopping', amount: 300 }, // Intentionally exceeded by $40 for alert demo
    { category: 'Entertainment', amount: 100 },
    { category: 'Healthcare', amount: 150 },
  ];

  const existingBudgets = await store.listBudgets(userId, { month, year });
  const existingCats = new Set(existingBudgets.map((b) => b.category));
  let budgetsCreated = 0;
  for (const def of budgetDefs) {
    if (!existingCats.has(def.category)) {
      await store.createBudget(userId, {
        category: def.category,
        amount: def.amount,
        month,
        year,
      });
      budgetsCreated += 1;
    }
  }

  // Create 3 savings goals
  const existingGoals = await store.listGoals(userId);
  let goalsCreated = 0;
  if (existingGoals.length === 0) {
    const goalDefs = [
      {
        title: 'Emergency Reserve',
        targetAmount: 15000,
        currentAmount: 9450,
        targetDate: dateInMonth(year + 1, month, 1),
        category: 'Safety Net',
        notes: 'Six months of core living expenses held in high-yield savings.',
      },
      {
        title: 'Japan Autumn Trip',
        targetAmount: 4200,
        currentAmount: 2850,
        targetDate: dateInMonth(year + (month >= 9 ? 1 : 0), 10, 15),
        category: 'Travel',
        notes: 'Flights, rail pass, and boutique stays for two weeks.',
      },
      {
        title: 'Workstation Refresh',
        targetAmount: 2600,
        currentAmount: 2150,
        targetDate: dateInMonth(year + (month >= 11 ? 1 : 0), ((month + 2) % 12) + 1, 20),
        category: 'Equipment',
        notes: 'Laptop and ergonomic monitor upgrade.',
      },
    ];
    for (const g of goalDefs) {
      await store.createGoal(userId, g);
      goalsCreated += 1;
    }
  }

  return {
    transactionsCreated: createdTx.length,
    budgetsCreated,
    goalsCreated,
  };
}
