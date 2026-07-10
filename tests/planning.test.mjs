import test from 'node:test';
import assert from 'node:assert/strict';

import { registerPlanning } from '../assets/scripts/dashboard/planning.mjs';

test('zero-target goal placeholders render but are not counted as configured goals', () => {
  const elements = new Map([
    ['goalsList', { innerHTML: '' }],
    ['goalsSummary', { innerHTML: '' }],
    ['goalsResults', { innerHTML: '' }]
  ]);
  const previousDocument = globalThis.document;
  globalThis.document = {
    getElementById(id) {
      return elements.get(id) || null;
    }
  };

  const state = {
    goals: [{ name: 'Placeholder', target: 0, saved: 0, monthly: 0, targetDate: '', priority: 'important' }],
    overview: {}
  };
  const app = {
    state,
    escapeAttr: (value) => String(value),
    escapeHtml: (value) => String(value),
    fmt: (value) => String(value),
    getBudgetCategoryTotals: () => ({ savings: 0 }),
    renderOverview: () => {},
    schedulePersistence: () => {},
    summarizeFundingGoal: () => {
      throw new Error('zero-target placeholders should be filtered before summarization');
    }
  };

  try {
    registerPlanning(app);
    assert.doesNotThrow(() => app.renderGoals());
    assert.match(elements.get('goalsList').innerHTML, /Placeholder/);
    assert.doesNotThrow(() => app.calcGoals());
    assert.match(elements.get('goalsSummary').innerHTML, /target greater than zero/i);
    assert.equal(state.overview.goals, null);
  } finally {
    globalThis.document = previousDocument;
  }
});
