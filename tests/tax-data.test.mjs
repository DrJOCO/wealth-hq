import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function loadTaxData() {
  const source = readFileSync(new URL('../assets/scripts/tax-data.js', import.meta.url), 'utf8');
  const context = {
    console,
    globalThis: null
  };
  context.globalThis = context;
  context.window = context;
  vm.createContext(context);
  vm.runInContext(source, context);
  return context.WealthHQTaxData;
}

const taxData = loadTaxData();

test('federal 2025 data reflects post-OBBB standard deduction and corrected single bracket', () => {
  assert.equal(taxData.FEDERAL_TAX_DATA[2025].mfj.standardDeduction, 31500);
  assert.equal(taxData.FEDERAL_TAX_DATA[2025].single.federal[5][0], 626350);
  assert.equal(taxData.FEDERAL_TAX_DATA[2025].childTaxCredit, 2200);
});

test('federal 2026 data exposes updated brackets, SALT cap, and contribution limits', () => {
  assert.equal(taxData.FEDERAL_TAX_DATA[2026].single.standardDeduction, 16100);
  assert.equal(taxData.FEDERAL_TAX_DATA[2026].mfs.federal[0][0], 12400);
  assert.equal(taxData.FEDERAL_TAX_DATA[2026].salt.defaultCap, 40400);
  assert.equal(taxData.FEDERAL_TAX_DATA[2026].contributionLimits.workplacePlan, 24500);
});

test('california data includes 2024 and 2025 official schedules only', () => {
  assert.equal(taxData.CALIFORNIA_TAX_DATA[2024].brackets.mfj[0][0], 21512);
  assert.equal(taxData.CALIFORNIA_TAX_DATA[2025].standardDeduction.mfs, 5706);
  assert.equal(taxData.CALIFORNIA_TAX_DATA[2025].dependentExemptionCredit, 475);
  assert.equal(taxData.CALIFORNIA_TAX_DATA[2025].personalExemptionCredit.mfs, 153);
  assert.equal(taxData.CALIFORNIA_TAX_DATA[2026], undefined);
});
