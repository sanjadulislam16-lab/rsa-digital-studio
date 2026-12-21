import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCompanyFinancials,
  calculatePercentagesFromAmounts,
  calculateProjectDistribution,
  getExpensesForOrder,
  getPaidIncomeForOrder,
  hasOrderFinancialBasisChanged,
  parseLocalizedNumber,
  sanitizeNumericInput,
  validateDistributionPercentages,
} from './finance';

test('prompt benchmark: 50,000 received revenue minus 10,000 expenses distributes 40,000 net profit across 40/30/20/10', () => {
  const result = calculateProjectDistribution({
    orderId: 101,
    agreedAmount: 50000,
    receivedRevenue: 50000,
    applicableExpenses: 10000,
    shares: [
      { memberId: 1, memberName: 'Member 1', percentage: 40 },
      { memberId: 2, memberName: 'Member 2', percentage: 30 },
      { memberId: 3, memberName: 'Member 3', percentage: 20 },
      { memberId: 4, memberName: 'Member 4', percentage: 10 },
    ],
  });

  assert.equal(result.netProfit, 40000);
  assert.equal(result.status, 'Finalized');
  assert.equal(result.unallocatedProfit, 0);
  assert.deepEqual(
    result.memberAllocations.map((m) => m.earnedAmount),
    [16000, 12000, 8000, 4000]
  );
});

test('partial client payment creates Provisional distribution and excludes unpaid balance', () => {
  const paidIncome = getPaidIncomeForOrder(1, [
    { orderId: 1, amount: 30000, paymentStatus: 'Paid' },
    { orderId: 1, amount: 20000, paymentStatus: 'Pending' }, // Unpaid must not count
  ]);
  const expenses = getExpensesForOrder(1, [
    { orderId: 1, amount: 5000 },
  ]);

  assert.equal(paidIncome, 30000);
  assert.equal(expenses, 5000);

  const dist = calculateProjectDistribution({
    orderId: 1,
    agreedAmount: 50000,
    receivedRevenue: paidIncome,
    applicableExpenses: expenses,
    shares: [
      { memberId: 1, percentage: 50 },
      { memberId: 2, percentage: 20 },
      { memberId: 3, percentage: 20 },
      { memberId: 4, percentage: 10 },
    ],
  });

  assert.equal(dist.status, 'Provisional');
  assert.equal(dist.netProfit, 25000);
  assert.deepEqual(
    dist.memberAllocations.map((m) => m.earnedAmount),
    [12500, 5000, 5000, 2500]
  );
});

test('percentage validator rejects allocations exceeding 100% or negative shares', () => {
  const over = validateDistributionPercentages([
    { memberId: 1, percentage: 50 },
    { memberId: 2, percentage: 30 },
    { memberId: 3, percentage: 25 },
  ]);
  assert.equal(over.valid, false);
  assert.match(over.error || '', /exceed 100%/i);

  const negative = validateDistributionPercentages([
    { memberId: 1, percentage: -10 },
    { memberId: 2, percentage: 50 },
  ]);
  assert.equal(negative.valid, false);
});

test('unallocated profit remains visible when shares sum to less than 100%', () => {
  const result = calculateProjectDistribution({
    orderId: 2,
    agreedAmount: 100000,
    receivedRevenue: 100000,
    applicableExpenses: 20000,
    shares: [
      { memberId: 1, percentage: 40 },
      { memberId: 2, percentage: 30 },
      { memberId: 3, percentage: 15 },
      { memberId: 4, percentage: 0 },
    ],
  });

  assert.equal(result.netProfit, 80000);
  assert.equal(result.totalAllocatedPercentage, 85);
  assert.equal(result.unallocatedPercentage, 15);
  assert.equal(result.unallocatedProfit, 12000);
});

test('negative net profit produces zero distributable member payout while surfacing actual loss', () => {
  const result = calculateProjectDistribution({
    orderId: 3,
    agreedAmount: 20000,
    receivedRevenue: 10000,
    applicableExpenses: 15000,
    shares: [
      { memberId: 1, percentage: 40 },
      { memberId: 2, percentage: 30 },
      { memberId: 3, percentage: 20 },
      { memberId: 4, percentage: 10 },
    ],
  });

  assert.equal(result.netProfit, -5000);
  assert.equal(result.distributableProfit, 0);
  assert.deepEqual(
    result.memberAllocations.map((m) => m.earnedAmount),
    [0, 0, 0, 0]
  );
});

test('company financials exclude cancelled orders and unpaid transactions from received revenue', () => {
  const summary = calculateCompanyFinancials(
    [
      { id: 1, agreedAmount: 100000, status: 'In Progress' },
      { id: 2, agreedAmount: 50000, status: 'Cancelled' },
    ],
    [
      { orderId: 1, amount: 60000, paymentStatus: 'Paid' },
      { orderId: 1, amount: 40000, paymentStatus: 'Pending' },
    ],
    [
      { category: 'Marketing Expenses', amount: 8000 },
      { category: 'Domain & Hosting', amount: 2000 },
    ]
  );

  assert.equal(summary.totalProjectValue, 100000);
  assert.equal(summary.totalReceivedRevenue, 60000);
  assert.equal(summary.outstandingPayments, 40000);
  assert.equal(summary.totalBusinessExpenses, 10000);
  assert.equal(summary.totalMarketingExpenses, 8000);
  assert.equal(summary.netBusinessProfit, 50000);
});

test('flags distribution for review when underlying net profit basis changes', () => {
  assert.equal(hasOrderFinancialBasisChanged(40000, 40000), false);
  assert.equal(hasOrderFinancialBasisChanged(40000, 38500), true);
});

test('calculatePercentagesFromAmounts converts member amounts against a fixed profit pool', () => {
  const res = calculatePercentagesFromAmounts(
    [
      { memberId: 1, amount: 10000 },
      { memberId: 2, amount: 15000 },
      { memberId: 3, amount: 5000 },
      { memberId: 4, amount: 0 },
    ],
    40000
  );

  assert.equal(res.exceedsBasis, false);
  assert.equal(res.totalEnteredAmount, 30000);
  assert.equal(res.totalPercentage, 75);
  assert.equal(res.unallocatedAmount, 10000);
  assert.equal(res.unallocatedPercentage, 25);
  assert.deepEqual(
    res.shares.map((s) => s.percentage),
    [25, 37.5, 12.5, 0]
  );
});

test('calculatePercentagesFromAmounts normalizes proportionally when no fixed pool is provided', () => {
  const res = calculatePercentagesFromAmounts(
    [
      { memberId: 1, amount: 4000 },
      { memberId: 2, amount: 3000 },
      { memberId: 3, amount: 2000 },
      { memberId: 4, amount: 1000 },
    ],
    0
  );

  assert.equal(res.exceedsBasis, false);
  assert.equal(res.basisAmount, 10000);
  assert.equal(res.totalPercentage, 100);
  assert.deepEqual(
    res.shares.map((s) => s.percentage),
    [40, 30, 20, 10]
  );
});

test('calculatePercentagesFromAmounts handles repeating thirds cleanly without exceeding 100%', () => {
  const res = calculatePercentagesFromAmounts(
    [
      { memberId: 1, amount: 1000 },
      { memberId: 2, amount: 1000 },
      { memberId: 3, amount: 1000 },
    ],
    0
  );

  assert.equal(res.exceedsBasis, false);
  assert.equal(res.totalPercentage, 100);
  assert.equal(
    validateDistributionPercentages(res.shares.map(({ memberId, percentage }) => ({ memberId, percentage }))).valid,
    true
  );
});

test('calculatePercentagesFromAmounts flags amounts exceeding a fixed profit pool', () => {
  const res = calculatePercentagesFromAmounts(
    [
      { memberId: 1, amount: 30000 },
      { memberId: 2, amount: 20000 },
    ],
    40000
  );

  assert.equal(res.exceedsBasis, true);
  assert.equal(res.totalPercentage, 125);
});

test('sanitizeNumericInput and parseLocalizedNumber handle Bengali digits, commas, and decimals', () => {
  assert.equal(sanitizeNumericInput('৳১২,৫০০.৫০'), '12500.50');
  assert.equal(sanitizeNumericInput('25.'), '25.');
  assert.equal(sanitizeNumericInput('12.3.4'), '12.34');
  assert.equal(parseLocalizedNumber('২৫০০০'), 25000);
  assert.equal(parseLocalizedNumber(''), 0);
  assert.equal(parseLocalizedNumber('.'), 0);
});
