import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function loadTravelCore() {
  const source = readFileSync(new URL('../assets/scripts/travel-core.js', import.meta.url), 'utf8');
  const context = { console, globalThis: null };
  context.globalThis = context;
  context.window = context;
  vm.createContext(context);
  vm.runInContext(source, context);
  return context.WealthHQTravelCore;
}

const travel = loadTravelCore();

test('portfolio summary values each currency independently', () => {
  const summary = travel.summarizePortfolio([
    { name: 'Chase Ultimate Rewards', bal: 10000, valuePerPoint: 0.015 },
    { name: 'Hilton Honors', bal: 10000, valuePerPoint: 0.005 }
  ]);
  assert.equal(summary.programCount, 2);
  assert.equal(summary.totalValue, 200);
  assert.equal(summary.byType.transferable, 150);
  assert.equal(summary.byType.hotel, 50);
});

test('cash-cost comparison reports a value ratio instead of a combined points balance', () => {
  const comparison = travel.comparePortfolioToCashCost([
    { name: 'Custom Currency', bal: 50000, valuePerPoint: 0.01 }
  ], 2000);
  assert.equal(comparison.coverageRatio, 0.25);
  assert.equal(comparison.valueGap, 1500);
});

test('cash-cost comparison stays unready without a cash baseline', () => {
  const comparison = travel.comparePortfolioToCashCost([], 0);
  assert.equal(comparison.ready, false);
  assert.equal(comparison.coverageRatio, null);
});
