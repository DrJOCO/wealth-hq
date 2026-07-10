import { registerShared } from './shared.mjs?v=20260710';
import { registerFeatures } from './features.mjs?v=20260710';
import { registerTax } from './tax.mjs?v=20260710';
import { registerTravel } from './travel.mjs?v=20260710';
import { registerPlanning } from './planning.mjs?v=20260710';
import { registerExport } from './export.mjs?v=20260710';

const app = {};

registerShared(app);
registerFeatures(app);
registerTax(app);
registerTravel(app);
registerPlanning(app);
registerExport(app);

const globalMethods = {};
for(const [key, value] of Object.entries(app)) {
  if(typeof value === 'function') {
    globalMethods[key] = value;
  }
}

Object.assign(window, globalMethods, {
  dashboardApp: app,
  state: app.state,
  nwHistory: app.nwHistory
});

const modal = document.getElementById('modal');
if(modal) {
  modal.addEventListener('click', function handleBackdropClick(event) {
    if(event.target === this) app.closeModal();
  });
  modal.addEventListener('keydown', function handleModalKeydown(event) {
    if(event.key === 'Escape') app.closeModal();
  });
}

app.wireControlLabels();

const formDefaults = app.config.formDefaults || {};
document.getElementById('income1').value = Number(formDefaults.income1) || 0;
document.getElementById('income2').value = Number(formDefaults.income2) || 0;
document.getElementById('scenarioStartYear').value = Number(formDefaults.scenarioStartYear)
  || (new Date().getFullYear() + (Number(formDefaults.scenarioStartYearOffset) || 1));
document.getElementById('cashflowMonth').value = String(formDefaults.cashflowMonth || new Date().toISOString().slice(0, 7));
document.getElementById('cashflowStartingCash').value = Number(formDefaults.cashflowStartingCash) || 0;
document.getElementById('retirementBirthYear').value = Number(formDefaults.retirementBirthYear) || 1990;
document.getElementById('retirementAge').value = Number(formDefaults.retirementAge) || 55;
document.getElementById('retirementTarget').value = Number(formDefaults.retirementTarget) || 5000000;
document.getElementById('retirementReturn').value = Number(formDefaults.retirementReturn) || 7;
document.getElementById('retirementInflation').value = Number(formDefaults.retirementInflation) || 2.5;

app.state.income.additional = app.config.budget.additionalIncome.map((item, index) =>
  app.normalizeIncomeItem(item, index === 0 ? 'Other Income' : `Additional Income ${index + 1}`)
);
app.state.budget.fixed = app.config.budget.fixed.map((item, index) =>
  app.normalizeMoneyItem(item, `Fixed Cost ${index + 1}`)
);
app.state.budget.invest = app.config.budget.invest.map((item, index) =>
  app.normalizeMoneyItem(item, `Investment ${index + 1}`)
);
app.state.budget.savings = app.config.budget.savings.map((item, index) =>
  app.normalizeMoneyItem(item, `Savings Goal ${index + 1}`)
);
app.state.budget.fun = app.config.budget.fun.map((item, index) =>
  app.normalizeMoneyItem(item, `Guilt-Free ${index + 1}`)
);
app.state.goals = app.config.goals.items.map((item, index) =>
  app.normalizeGoalItem(item, `Goal ${index + 1}`)
);
app.state.cashflow.events = app.config.cashflow.events.map((item, index) =>
  app.normalizeCashflowItem(item, `Event ${index + 1}`)
);
app.state.networth.assets = app.config.networth.assets.map((item, index) =>
  app.normalizeNetWorthItem(item, `Asset ${index + 1}`, 'Other')
);
app.state.networth.liabilities = app.config.networth.liabilities.map((item, index) =>
  app.normalizeNetWorthItem(item, `Liability ${index + 1}`, 'Other')
);

const restoredSnapshot = app.loadPersistedSnapshot();
app.refreshDashboardAfterStateLoad();

const appShell = document.getElementById('appShell');
if(appShell) {
  appShell.addEventListener('input', () => app.schedulePersistence());
  appShell.addEventListener('change', () => app.schedulePersistence());
}

if(!restoredSnapshot) {
  app.persistDashboardState('Saved local snapshot');
}

app.initPinGate();
