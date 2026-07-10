import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const html = readFileSync(new URL('../finance-dashboard.html', import.meta.url), 'utf8');
const travelSource = readFileSync(new URL('../assets/scripts/dashboard/travel.mjs', import.meta.url), 'utf8');

test('dashboard HTML ids are unique', () => {
  const ids = Array.from(html.matchAll(/\bid="([^"]+)"/g), (match) => match[1]);
  const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
  assert.deepEqual(duplicates, []);
});

test('correctness-critical controls and modules are wired into the page', () => {
  for(const id of [
    'cdccMfsException',
    'iraDeductibleConfirmed',
    'netInvestmentIncome',
    'retirementTargetBasis'
  ]) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.match(html, /assets\/scripts\/tax-engine\.js/);
  assert.match(html, /assets\/scripts\/travel-core\.js/);
});

test('travel UI contains no hardcoded welcome offers or annual fees', () => {
  assert.doesNotMatch(travelSource, /annualFee|bonus:\s*\d|sign-up bonus/i);
  assert.match(travelSource, /Official|issuer link/i);
});

test('HTML templates do not repeat style attributes on one element', () => {
  for(const source of [html, travelSource]) {
    assert.doesNotMatch(source, /<[^>]+\bstyle="[^"]*"[^>]+\bstyle="/i);
  }
});
