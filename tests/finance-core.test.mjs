import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function loadCore() {
  const source = readFileSync(new URL('../assets/scripts/finance-core.js', import.meta.url), 'utf8');
  const context = {
    console,
    globalThis: null
  };
  context.globalThis = context;
  context.window = context;
  vm.createContext(context);
  vm.runInContext(source, context);
  return context.WealthHQCore;
}

const core = loadCore();

test('clamp bounds values', () => {
  assert.equal(core.clamp(5, 0, 10), 5);
  assert.equal(core.clamp(-1, 0, 10), 0);
  assert.equal(core.clamp(12, 0, 10), 10);
});

test('calcBracketTax computes progressive tax', () => {
  const tax = core.calcBracketTax(15000, [
    [10000, 0.10],
    [20000, 0.20],
    [Infinity, 0.30]
  ]);
  assert.equal(tax, 2000);
});

test('getMarginalRate returns the active bracket rate', () => {
  const rate = core.getMarginalRate(15000, [
    [10000, 0.10],
    [20000, 0.20],
    [Infinity, 0.30]
  ]);
  assert.equal(rate, 0.20);
});

test('estimateAnnualGrossFromNet reverses an effective tax rate', () => {
  assert.equal(core.estimateAnnualGrossFromNet(10000, 0.25), 160000);
});

test('monthsUntilTargetMonth counts the current and target month inclusively', () => {
  const fakeNow = {
    getFullYear: () => 2026,
    getMonth: () => 2
  };
  assert.equal(core.monthsUntilTargetMonth('2026-03', fakeNow), 1);
  assert.equal(core.monthsUntilTargetMonth('2026-05', fakeNow), 3);
  assert.equal(core.monthsUntilTargetMonth('2026-02', fakeNow), 0);
  assert.equal(core.monthsUntilTargetMonth('invalid', fakeNow), null);
});

test('summarizeFundingGoal reports remaining contribution needs', () => {
  const fakeNow = {
    getFullYear: () => 2026,
    getMonth: () => 2
  };
  const summary = core.summarizeFundingGoal({
    target: 12000,
    saved: 3000,
    monthly: 500,
    targetDate: '2026-12'
  }, fakeNow);
  assert.equal(summary.monthsLeft, 10);
  assert.equal(summary.remaining, 9000);
  assert.equal(Math.round(summary.requiredMonthly), 900);
  assert.equal(Math.round(summary.shortfallAtTarget), 4000);
  assert.equal(summary.status, 'behind');
});

test('summarizeFundingGoal marks a goal as funded once the target is met', () => {
  const summary = core.summarizeFundingGoal({
    target: 5000,
    saved: 5200,
    monthly: 0,
    targetDate: '2026-06'
  }, {
    getFullYear: () => 2026,
    getMonth: () => 2
  });
  assert.equal(summary.remaining, 0);
  assert.equal(summary.shortfallAtTarget, 0);
  assert.equal(summary.status, 'funded');
});

test('summarizeFundingGoal does not mark a zero-dollar placeholder as funded', () => {
  const summary = core.summarizeFundingGoal({
    target: 0,
    saved: 0,
    monthly: 0,
    targetDate: ''
  });
  assert.equal(summary.status, 'not_configured');
});

test('eventOccursInMonth handles monthly, quarterly, annual, and one-time events', () => {
  assert.equal(core.eventOccursInMonth({ cadence: 'monthly' }, '2026-03'), true);
  assert.equal(core.eventOccursInMonth({ cadence: 'quarterly', anchorMonth: '2026-01' }, '2026-04'), true);
  assert.equal(core.eventOccursInMonth({ cadence: 'quarterly', anchorMonth: '2026-01' }, '2026-05'), false);
  assert.equal(core.eventOccursInMonth({ cadence: 'annual', anchorMonth: '2024-09' }, '2026-09'), true);
  assert.equal(core.eventOccursInMonth({ cadence: 'one-time', anchorMonth: '2026-07' }, '2026-07'), true);
  assert.equal(core.eventOccursInMonth({ cadence: 'one-time', anchorMonth: '2026-07' }, '2026-08'), false);
});

test('summarizeCashflowMonth sorts recurring events and tracks the low point', () => {
  const summary = core.summarizeCashflowMonth([
    { name: 'Rent', flow: 'outflow', amount: 2000, day: 1, cadence: 'monthly' },
    { name: 'Payroll', flow: 'inflow', amount: 3000, day: 1, cadence: 'monthly' },
    { name: 'Insurance', flow: 'outflow', amount: 600, day: 15, cadence: 'quarterly', anchorMonth: '2026-03' }
  ], '2026-03', 500);

  assert.equal(summary.totalInflows, 3000);
  assert.equal(summary.totalOutflows, 2600);
  assert.equal(summary.netFlow, 400);
  assert.equal(summary.rows[0].name, 'Payroll');
  assert.equal(summary.rows[1].name, 'Rent');
  assert.equal(summary.endingCash, 900);
  assert.equal(summary.lowPointDay, null);
  assert.equal(summary.lowPoint, 500);
});

test('estimateMarginalTaxEffect returns savings for deductions and cost for income', () => {
  const deduction = core.estimateMarginalTaxEffect(1000, 0.24, 0.093, 'deduction');
  const income = core.estimateMarginalTaxEffect(5000, 0.24, 0.093, 'income');
  assert.equal(Math.round(deduction.taxChange), -333);
  assert.equal(Math.round(income.taxChange), 1665);
});

test('splitBalancePerPaycheck prorates a balance across incomes and remaining pay periods', () => {
  const adjustments = core.splitBalancePerPaycheck(1200, [80000, 40000], [8, 4]);
  assert.deepEqual(Array.from(adjustments), [100, 100]);
});

test('projectRetirementBalance records annual checkpoints', () => {
  const result = core.projectRetirementBalance(1000, 100, 200, 14, 6, 0, 2026);
  assert.equal(result.balance, 1000 + (6 * 100) + (8 * 200));
  assert.deepEqual(Array.from(result.timeline, entry => entry.year), [2027, 2028]);
});

test('solveRequiredMonthly returns zero when target is already met', () => {
  assert.equal(core.solveRequiredMonthly(100000, 50000, 120, 0.005, 2026), 0);
});

test('solveRequiredFutureMonthly finds a contribution that reaches the target', () => {
  const contribution = core.solveRequiredFutureMonthly(0, 1200, 50, 12, 6, 0, 2026);
  const finalBalance = core.projectRetirementBalance(0, 50, contribution, 12, 6, 0, 2026).balance;
  assert.ok(finalBalance >= 1200);
  assert.ok(contribution > 0);
});
