import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function loadTaxEngine() {
  const source = readFileSync(new URL('../assets/scripts/tax-engine.js', import.meta.url), 'utf8');
  const context = { console, globalThis: null };
  context.globalThis = context;
  context.window = context;
  vm.createContext(context);
  vm.runInContext(source, context);
  return context.WealthHQTaxEngine;
}

const engine = loadTaxEngine();

test('dependent-care percentage follows the IRS AGI table', () => {
  assert.equal(engine.getChildDependentCareRate(15000), 0.35);
  assert.ok(Math.abs(engine.getChildDependentCareRate(15001) - 0.34) < 1e-9);
  assert.ok(Math.abs(engine.getChildDependentCareRate(33000) - 0.26) < 1e-9);
  assert.equal(engine.getChildDependentCareRate(43001), 0.20);
});

test('MFS dependent-care credit is blocked unless the living-apart exception is confirmed', () => {
  const blocked = engine.calculateChildDependentCareCredit({
    agi: 50000,
    expenses: 3000,
    qualifyingPeople: 1,
    status: 'mfs'
  });
  const allowed = engine.calculateChildDependentCareCredit({
    agi: 50000,
    expenses: 3000,
    qualifyingPeople: 1,
    status: 'mfs',
    mfsLivingApartException: true
  });
  assert.equal(blocked, 0);
  assert.equal(allowed, 600);
});

test('student-loan interest is unavailable for MFS and capped otherwise', () => {
  assert.equal(engine.calculateStudentLoanInterestDeduction({ status: 'mfs', eligibleInterest: 2500 }), 0);
  assert.equal(engine.calculateStudentLoanInterestDeduction({ status: 'single', eligibleInterest: 4000 }), 2500);
});

test('capital-loss income adjustment uses filing-status limits', () => {
  assert.equal(engine.calculateCapitalLossDeduction({ status: 'mfs', netCapitalLoss: 5000 }), 1500);
  assert.equal(engine.calculateCapitalLossDeduction({ status: 'mfj', netCapitalLoss: 5000 }), 3000);
});

test('additional Medicare tax uses filing-status thresholds', () => {
  assert.equal(engine.calculateAdditionalMedicareTax({ status: 'mfs', myWages: 200000, spouseWages: 100000 }).totalTax, 675);
  assert.ok(Math.abs(engine.calculateAdditionalMedicareTax({ status: 'mfj', myWages: 200000, spouseWages: 100000 }).totalTax - 450) < 1e-9);
  assert.equal(engine.calculateAdditionalMedicareTax({ status: 'single', myWages: 200000 }).totalTax, 0);
});

test('IRA contributions receive no modeled deduction until eligibility is confirmed', () => {
  assert.equal(engine.calculateDeductibleIraContribution({ contribution: 7000 }), 0);
  assert.equal(engine.calculateDeductibleIraContribution({ contribution: 7000, confirmedDeductible: true }), 7000);
});

test('California credits include personal and dependent exemption credits', () => {
  const credits = engine.calculateCaliforniaExemptionCredits({
    status: 'mfs',
    personalCreditSingle: 153,
    personalCreditJoint: 306,
    dependentCredit: 475,
    dependents: 1,
    dependentClaimant: 'me'
  });
  assert.deepEqual({ ...credits }, { myCredit: 628, spouseCredit: 153 });
});
