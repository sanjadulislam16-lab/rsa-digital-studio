import type {
  DistributionShare,
  ExpenseRecord,
  IncomeTransaction,
  OrderRecord,
} from '../types/studio';

export interface PercentageValidationResult {
  valid: boolean;
  totalPercentage: number;
  unallocatedPercentage: number;
  error?: string;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

const BENGALI_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

/**
 * Normalizes user-typed numeric strings from English or Bengali keyboards,
 * stripping commas, spaces, and currency symbols while keeping a single decimal point.
 */
export function sanitizeNumericInput(raw: string): string {
  const ascii = Array.from(String(raw ?? ''))
    .map((ch) => BENGALI_DIGITS[ch] ?? ch)
    .join('');
  const stripped = ascii.replace(/[^\d.]/g, '');
  const dotIdx = stripped.indexOf('.');
  if (dotIdx === -1) return stripped;
  return stripped.slice(0, dotIdx + 1) + stripped.slice(dotIdx + 1).replace(/\./g, '');
}

export function parseLocalizedNumber(raw: string): number {
  const cleaned = sanitizeNumericInput(raw);
  if (!cleaned || cleaned === '.') return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

export function validateDistributionPercentages(
  shares: DistributionShare[],
  maxMembers = 50
): PercentageValidationResult {
  if (!Array.isArray(shares) || shares.length === 0) {
    return {
      valid: false,
      totalPercentage: 0,
      unallocatedPercentage: 100,
      error: 'At least one team member percentage rule is required.',
    };
  }

  if (shares.length > maxMembers) {
    return {
      valid: false,
      totalPercentage: 0,
      unallocatedPercentage: 100,
      error: `Cannot configure more than ${maxMembers} team members.`,
    };
  }

  const seenMembers = new Set<number>();
  let total = 0;

  for (const share of shares) {
    if (!Number.isFinite(share.percentage) || share.percentage < 0 || share.percentage > 100) {
      return {
        valid: false,
        totalPercentage: roundMoney(total),
        unallocatedPercentage: roundMoney(Math.max(0, 100 - total)),
        error: 'Each member percentage must be between 0% and 100%.',
      };
    }
    if (seenMembers.has(share.memberId)) {
      return {
        valid: false,
        totalPercentage: roundMoney(total),
        unallocatedPercentage: roundMoney(Math.max(0, 100 - total)),
        error: 'Duplicate member allocation detected.',
      };
    }
    seenMembers.add(share.memberId);
    total += share.percentage;
  }

  const roundedTotal = roundMoney(total);
  if (roundedTotal > 100) {
    return {
      valid: false,
      totalPercentage: roundedTotal,
      unallocatedPercentage: 0,
      error: `Total percentage (${roundedTotal}%) cannot exceed 100%.`,
    };
  }

  return {
    valid: true,
    totalPercentage: roundedTotal,
    unallocatedPercentage: roundMoney(100 - roundedTotal),
  };
}

export interface AmountToPercentageResult {
  basisAmount: number;
  totalEnteredAmount: number;
  shares: { memberId: number; amount: number; percentage: number }[];
  totalPercentage: number;
  unallocatedAmount: number;
  unallocatedPercentage: number;
  exceedsBasis: boolean;
}

/**
 * Converts per-member monetary amounts (৳) into share percentages automatically.
 * - When `targetPool > 0`, percentages are calculated against that fixed pool (`amount / targetPool * 100`).
 * - When `targetPool <= 0`, percentages normalize proportionally against the sum of all entered amounts.
 */
export function calculatePercentagesFromAmounts(
  entries: { memberId: number; amount: number }[],
  targetPool: number
): AmountToPercentageResult {
  const sanitized = entries.map((e) => ({
    memberId: e.memberId,
    amount: roundMoney(Math.max(0, Number.isFinite(e.amount) ? e.amount : 0)),
  }));
  const totalEnteredAmount = roundMoney(
    sanitized.reduce((sum, e) => sum + e.amount, 0)
  );
  const cleanPool = roundMoney(Math.max(0, Number.isFinite(targetPool) ? targetPool : 0));
  const usePool = cleanPool > 0;
  const basisAmount = usePool ? cleanPool : totalEnteredAmount;
  const exceedsBasis = usePool && totalEnteredAmount > cleanPool + 0.01;

  if (basisAmount <= 0) {
    return {
      basisAmount: 0,
      totalEnteredAmount: 0,
      shares: sanitized.map((e) => ({ ...e, percentage: 0 })),
      totalPercentage: 0,
      unallocatedAmount: 0,
      unallocatedPercentage: 100,
      exceedsBasis: false,
    };
  }

  const shares = sanitized.map((e) => ({
    ...e,
    percentage: roundMoney((e.amount / basisAmount) * 100),
  }));

  if (!exceedsBasis) {
    const sumPct = roundMoney(shares.reduce((s, r) => s + r.percentage, 0));
    if (sumPct > 100 && sumPct <= 100.05) {
      const largestIdx = shares.reduce(
        (best, row, idx) => (row.percentage > shares[best].percentage ? idx : best),
        0
      );
      shares[largestIdx] = {
        ...shares[largestIdx],
        percentage: roundMoney(shares[largestIdx].percentage - (sumPct - 100)),
      };
    } else if (!usePool && totalEnteredAmount > 0 && sumPct !== 100 && Math.abs(100 - sumPct) <= 0.05) {
      const largestIdx = shares.reduce(
        (best, row, idx) => (row.percentage > shares[best].percentage ? idx : best),
        0
      );
      shares[largestIdx] = {
        ...shares[largestIdx],
        percentage: roundMoney(shares[largestIdx].percentage + (100 - sumPct)),
      };
    }
  }

  const totalPercentage = roundMoney(shares.reduce((s, r) => s + r.percentage, 0));
  const unallocatedAmount = roundMoney(Math.max(0, basisAmount - totalEnteredAmount));
  const unallocatedPercentage = roundMoney(Math.max(0, 100 - totalPercentage));

  return {
    basisAmount,
    totalEnteredAmount,
    shares,
    totalPercentage,
    unallocatedAmount,
    unallocatedPercentage,
    exceedsBasis,
  };
}

export interface ProjectDistributionCalculationInput {
  orderId: number;
  agreedAmount: number;
  receivedRevenue: number;
  applicableExpenses: number;
  shares: DistributionShare[];
}

export interface MemberDistributionLine {
  memberId: number;
  memberName?: string;
  percentage: number;
  earnedAmount: number;
}

export interface ProjectDistributionCalculationResult {
  orderId: number;
  agreedAmount: number;
  receivedRevenue: number;
  applicableExpenses: number;
  netProfit: number;
  distributableProfit: number;
  status: 'Provisional' | 'Finalized';
  totalAllocatedPercentage: number;
  unallocatedPercentage: number;
  unallocatedProfit: number;
  memberAllocations: MemberDistributionLine[];
}

/**
 * Mandatory basis: Member Earnings are ALWAYS calculated from Net Profit After Expenses.
 * Project Net Profit = Project Received Revenue - Applicable Project Expenses.
 * Unpaid amounts are never included in receivedRevenue.
 */
export function calculateProjectDistribution(
  input: ProjectDistributionCalculationInput
): ProjectDistributionCalculationResult {
  const validation = validateDistributionPercentages(input.shares);
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid percentage allocation.');
  }

  const receivedRevenue = roundMoney(Math.max(0, input.receivedRevenue));
  const applicableExpenses = roundMoney(Math.max(0, input.applicableExpenses));
  const netProfit = roundMoney(receivedRevenue - applicableExpenses);
  const distributableProfit = netProfit > 0 ? netProfit : 0;

  const isFinalized =
    input.agreedAmount > 0 &&
    receivedRevenue >= roundMoney(input.agreedAmount) &&
    receivedRevenue > 0;

  const memberAllocations: MemberDistributionLine[] = input.shares.map((share) => ({
    memberId: share.memberId,
    memberName: share.memberName,
    percentage: roundMoney(share.percentage),
    earnedAmount: roundMoney((distributableProfit * share.percentage) / 100),
  }));

  const allocatedAmount = roundMoney(
    memberAllocations.reduce((sum, line) => sum + line.earnedAmount, 0)
  );
  const unallocatedProfit = roundMoney(Math.max(0, distributableProfit - allocatedAmount));

  return {
    orderId: input.orderId,
    agreedAmount: roundMoney(input.agreedAmount),
    receivedRevenue,
    applicableExpenses,
    netProfit,
    distributableProfit,
    status: isFinalized ? 'Finalized' : 'Provisional',
    totalAllocatedPercentage: validation.totalPercentage,
    unallocatedPercentage: validation.unallocatedPercentage,
    unallocatedProfit,
    memberAllocations,
  };
}

export function getPaidIncomeForOrder(
  orderId: number,
  transactions: Pick<IncomeTransaction, 'orderId' | 'amount' | 'paymentStatus'>[]
): number {
  const total = transactions
    .filter((tx) => tx.orderId === orderId && tx.paymentStatus === 'Paid')
    .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
  return roundMoney(total);
}

export function getExpensesForOrder(
  orderId: number,
  expenses: Pick<ExpenseRecord, 'orderId' | 'amount'>[]
): number {
  const total = expenses
    .filter((exp) => exp.orderId === orderId)
    .reduce((sum, exp) => sum + Number(exp.amount || 0), 0);
  return roundMoney(total);
}

export interface CompanyFinancialSummary {
  totalProjectValue: number;
  totalReceivedRevenue: number;
  outstandingPayments: number;
  totalBusinessExpenses: number;
  totalMarketingExpenses: number;
  netBusinessProfit: number;
}

export function calculateCompanyFinancials(
  orders: Pick<OrderRecord, 'id' | 'agreedAmount' | 'status'>[],
  incomeTransactions: Pick<IncomeTransaction, 'orderId' | 'amount' | 'paymentStatus'>[],
  expenses: Pick<ExpenseRecord, 'category' | 'amount'>[]
): CompanyFinancialSummary {
  const activeOrders = orders.filter((o) => o.status !== 'Cancelled');
  const totalProjectValue = roundMoney(
    activeOrders.reduce((sum, o) => sum + Number(o.agreedAmount || 0), 0)
  );

  // Only Paid transactions count as received revenue
  const totalReceivedRevenue = roundMoney(
    incomeTransactions
      .filter((tx) => tx.paymentStatus === 'Paid')
      .reduce((sum, tx) => sum + Number(tx.amount || 0), 0)
  );

  const outstandingPayments = roundMoney(
    activeOrders.reduce((sum, o) => {
      const paidForOrder = getPaidIncomeForOrder(o.id, incomeTransactions);
      return sum + Math.max(0, Number(o.agreedAmount || 0) - paidForOrder);
    }, 0)
  );

  const totalBusinessExpenses = roundMoney(
    expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0)
  );

  const totalMarketingExpenses = roundMoney(
    expenses
      .filter(
        (e) =>
          e.category === 'Marketing Expenses' || e.category === 'Advertising Expenses'
      )
      .reduce((sum, e) => sum + Number(e.amount || 0), 0)
  );

  const netBusinessProfit = roundMoney(totalReceivedRevenue - totalBusinessExpenses);

  return {
    totalProjectValue,
    totalReceivedRevenue,
    outstandingPayments,
    totalBusinessExpenses,
    totalMarketingExpenses,
    netBusinessProfit,
  };
}

export function hasOrderFinancialBasisChanged(
  recordedNetProfitBasis: number,
  currentNetProfit: number
): boolean {
  return Math.abs(roundMoney(recordedNetProfitBasis) - roundMoney(currentNetProfit)) > 0.01;
}
