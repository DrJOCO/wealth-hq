export function registerShared(app) {
  let previouslyFocusedElement = null;
  let generatedLabelId = 0;

  function wireControlLabels(root = document) {
    root.querySelectorAll('label:not([for])').forEach((label) => {
      const container = label.parentElement;
      const control = container?.querySelector('input[id], select[id], textarea[id]');
      if(control) label.htmlFor = control.id;
      else if(!label.id) label.id = `dashboard-label-${++generatedLabelId}`;
    });
  }

  function cloneSeedValue(value) {
    if(value === undefined) return undefined;
    if(typeof structuredClone === 'function') return structuredClone(value);
    return JSON.parse(JSON.stringify(value));
  }

  function mergeSeedObjects(defaultValue, localValue) {
    return {
      ...(cloneSeedValue(defaultValue) || {}),
      ...(cloneSeedValue(localValue) || {})
    };
  }

  function pickSeedArray(section, key) {
    const localArray = window.WEALTH_HQ_LOCAL_DATA?.[section]?.[key];
    const defaultArray = window.WEALTH_HQ_DEFAULTS?.[section]?.[key];
    return cloneSeedValue(Array.isArray(localArray) ? localArray : Array.isArray(defaultArray) ? defaultArray : []);
  }

  function normalizeSeedHistory(entry) {
    const assets = Number(entry?.assets) || 0;
    const liabilities = Number(entry?.liabilities) || 0;
    return {
      year: String(entry?.year || new Date().getFullYear()),
      assets,
      liabilities,
      nw: Number.isFinite(Number(entry?.nw)) ? Number(entry.nw) : assets - liabilities
    };
  }

  const config = {
    pin: typeof (window.WEALTH_HQ_LOCAL_DATA?.pin ?? window.WEALTH_HQ_DEFAULTS?.pin) === 'string'
      ? (window.WEALTH_HQ_LOCAL_DATA?.pin ?? window.WEALTH_HQ_DEFAULTS?.pin).trim()
      : '',
    formDefaults: mergeSeedObjects(window.WEALTH_HQ_DEFAULTS?.formDefaults, window.WEALTH_HQ_LOCAL_DATA?.formDefaults),
    budget: {
      additionalIncome: pickSeedArray('budget', 'additionalIncome'),
      fixed: pickSeedArray('budget', 'fixed'),
      invest: pickSeedArray('budget', 'invest'),
      savings: pickSeedArray('budget', 'savings'),
      fun: pickSeedArray('budget', 'fun')
    },
    goals: {
      items: pickSeedArray('goals', 'items')
    },
    cashflow: {
      events: pickSeedArray('cashflow', 'events')
    },
    networth: {
      history: pickSeedArray('networth', 'history').map(normalizeSeedHistory),
      assets: pickSeedArray('networth', 'assets'),
      liabilities: pickSeedArray('networth', 'liabilities')
    }
  };

  const state = {
    income: { additional: [] },
    budget: { fixed: [], invest: [], savings: [], fun: [] },
    goals: [],
    cashflow: { events: [], summary: null },
    networth: { assets: [], liabilities: [] },
    points: [],
    scenario: { summary: null },
    retirement: { summary: null },
    overview: {
      budget: null,
      cashflow: null,
      goals: null,
      networth: null,
      tax: null,
      vacation: null,
      scenario: null,
      retirement: null
    }
  };

  const core = window.WealthHQCore;
  if(!core) {
    throw new Error('WealthHQCore failed to load.');
  }

  const taxCatalog = window.WealthHQTaxData;
  if(!taxCatalog) {
    throw new Error('WealthHQTaxData failed to load.');
  }

  const taxEngine = window.WealthHQTaxEngine;
  if(!taxEngine) {
    throw new Error('WealthHQTaxEngine failed to load.');
  }

  const travelCore = window.WealthHQTravelCore;
  if(!travelCore) {
    throw new Error('WealthHQTravelCore failed to load.');
  }

  const {
    clamp,
    calcBracketTax,
    estimateMarginalTaxEffect,
    eventOccursInMonth,
    getMarginalRate,
    estimateAnnualGrossFromNet,
    monthsUntilTargetMonth,
    projectRetirementBalance,
    splitBalancePerPaycheck,
    summarizeCashflowMonth,
    summarizeFundingGoal,
    solveRequiredMonthly,
    solveRequiredFutureMonthly
  } = core;

  const TAX_DATA = taxCatalog.FEDERAL_TAX_DATA;
  const CA_TAX_DATA = taxCatalog.CALIFORNIA_TAX_DATA;
  const DEFAULT_TAX_YEAR = 2025;
  const APP_PIN = config.pin;
  const PIN_STORAGE_KEY = 'wealthhq-pin-verified';
  const DASHBOARD_STORAGE_KEY = 'wealthhq-dashboard-state-v1';
  const MAX_SNAPSHOT_FILE_BYTES = 2 * 1024 * 1024;
  const MAX_SNAPSHOT_ITEMS = 500;
  let persistTimer = null;

  const fmt = (n) => '$' + Math.abs(n).toLocaleString('en-US', {minimumFractionDigits:0, maximumFractionDigits:0});
  const fmtPts = (n) => n.toLocaleString('en-US') + ' pts';
  const pct = (a, b) => b ? Math.round((a/b)*100) : 0;
  const chartFontSans = getComputedStyle(document.documentElement).getPropertyValue('--font-sans').trim() || 'sans-serif';
  const chartFontMono = getComputedStyle(document.documentElement).getPropertyValue('--font-mono').trim() || 'monospace';

  function signedMoney(n) {
    return (n < 0 ? '-' : '+') + fmt(Math.abs(n));
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeAttr(value) {
    return escapeHtml(value);
  }

  function parseOptionalNumber(id) {
    const el = document.getElementById(id);
    if(!el) return null;
    const raw = String(el.value || '').trim();
    if(raw === '') return null;
    const parsed = parseFloat(raw);
    return Number.isFinite(parsed) ? parsed : null;
  }

  function getFederalYearData(year) {
    return TAX_DATA[year] || TAX_DATA[DEFAULT_TAX_YEAR];
  }

  function getCaliforniaYearData(year) {
    return CA_TAX_DATA[year] || null;
  }

  function getSaltCapLimit(status, modifiedAgi, year) {
    const salt = getFederalYearData(year).salt;
    const cap = status === 'mfs' ? salt.mfsCap : salt.defaultCap;
    const floor = status === 'mfs' ? salt.mfsFloor : salt.defaultFloor;
    const phaseoutStart = status === 'mfs' ? salt.mfsPhaseoutStart : salt.defaultPhaseoutStart;
    if(!salt.phaseoutRate || phaseoutStart === null || modifiedAgi <= phaseoutStart) {
      return cap;
    }
    return Math.max(floor, Math.round(cap - ((modifiedAgi - phaseoutStart) * salt.phaseoutRate)));
  }

  function updateTaxYearUi() {
    const year = parseInt(document.getElementById('taxYear')?.value, 10) || DEFAULT_TAX_YEAR;
    const stateCode = document.getElementById('stateSelect')?.value || 'CA';
    const federalYearData = getFederalYearData(year);
    const limits = federalYearData.contributionLimits;
    const salt = federalYearData.salt;
    const hasSaltPhaseout = salt.phaseoutRate > 0;

    const workplaceLabel = document.getElementById('workplacePlanLimitLabel');
    if(workplaceLabel) workplaceLabel.textContent = `${year} max: ${fmt(limits.workplacePlan)} each`;

    const hsaLabel = document.getElementById('hsaLimitLabel');
    if(hsaLabel) hsaLabel.textContent = `${year} family max: ${fmt(limits.hsaFamily)}`;

    const iraLabel = document.getElementById('iraLimitLabel');
    if(iraLabel) iraLabel.textContent = `${year} max: ${fmt(limits.ira)} each`;

    const my401kInput = document.getElementById('my401k');
    if(my401kInput) my401kInput.placeholder = String(limits.workplacePlan);

    const spouse401kInput = document.getElementById('spouse401k');
    if(spouse401kInput) spouse401kInput.placeholder = String(limits.workplacePlan);

    const hsaInput = document.getElementById('myHSA');
    if(hsaInput) hsaInput.placeholder = String(limits.hsaFamily);

    const iraInput = document.getElementById('iraContrib');
    if(iraInput) iraInput.placeholder = String(limits.ira);

    const saltCapHint = document.getElementById('saltCapHint');
    if(saltCapHint) {
      saltCapHint.textContent = hasSaltPhaseout
        ? `SALT cap: up to ${fmt(salt.mfsCap)} MFS / ${fmt(salt.defaultCap)} others`
        : `SALT cap: ${fmt(salt.mfsCap)} MFS / ${fmt(salt.defaultCap)} others`;
    }

    const stateNote = document.getElementById('taxYearStateNote');
    if(!stateNote) return;
    if(stateCode === 'CA' && !getCaliforniaYearData(year)) {
      stateNote.style.display = 'block';
      stateNote.textContent = `California ${year} brackets and deductions are not loaded yet. Federal ${year} estimates still run, but the California state estimate is unavailable.`;
      return;
    }
    stateNote.style.display = 'none';
    stateNote.textContent = '';
  }

  function getBudgetCategoryTotals() {
    return {
      fixed: state.budget.fixed.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0),
      invest: state.budget.invest.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0),
      savings: state.budget.savings.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0),
      fun: state.budget.fun.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0)
    };
  }

  function getScenarioTaxRate() {
    const tax = state.overview.tax;
    if(tax && tax.ready && typeof tax.effectiveRate === 'number') {
      return clamp(tax.effectiveRate / 100, 0.1, 0.6);
    }
    const currentGross = (parseFloat(document.getElementById('myGross').value) || 0) + (parseFloat(document.getElementById('spouseGross').value) || 0);
    const budget = state.overview.budget;
    if(currentGross > 0 && budget && budget.totalIncome > 0) {
      return clamp(1 - ((budget.totalIncome * 12) / currentGross), 0.1, 0.6);
    }
    return 0.30;
  }

  function getCurrentRetirementBalance(includeTaxable) {
    let total = state.networth.assets
      .filter(item => item.cat === 'Retirement (401k/IRA)')
      .reduce((sum, item) => sum + item.val, 0);
    if(includeTaxable) {
      total += state.networth.assets
        .filter(item => item.cat === 'Investment Account')
        .reduce((sum, item) => sum + item.val, 0);
    }
    return total;
  }

  function getDerivedCurrentRetirementContribution() {
    const annualPretax = (parseFloat(document.getElementById('my401k').value) || 0)
      + (parseFloat(document.getElementById('spouse401k').value) || 0)
      + (parseFloat(document.getElementById('iraContrib').value) || 0);
    const budgetRetirement = state.budget.invest.reduce((sum, item) => {
      const name = String(item.name || '').toLowerCase();
      const isRetirement = ['retirement', '401', '403', '457', 'ira', 'roth', 'tsp', 'sep', 'simple'].some(token => name.includes(token));
      return sum + (isRetirement ? (parseFloat(item.amount) || 0) : 0);
    }, 0);
    return (annualPretax / 12) + budgetRetirement;
  }

  function showSection(id, btn) {
    document.querySelectorAll('.section').forEach(section => section.classList.remove('active'));
    document.querySelectorAll('nav button').forEach(button => button.classList.remove('active'));
    document.getElementById(id).classList.add('active');
    const targetBtn = btn || document.querySelector(`nav button[data-section="${id}"]`);
    if(targetBtn) targetBtn.classList.add('active');
    if(id === 'overview' && typeof app.renderOverview === 'function') app.renderOverview();
    if(id === 'cashflow' && typeof app.calcCashflow === 'function') app.calcCashflow();
    if(id === 'goals' && typeof app.calcGoals === 'function') app.calcGoals();
    if(id === 'taxes' && typeof app.calcTaxes === 'function') app.calcTaxes();
    if(id === 'scenario' && typeof app.calcScenario === 'function') app.calcScenario();
    if(id === 'retirement' && typeof app.calcRetirement === 'function') app.calcRetirement();
  }

  function openSection(id) {
    showSection(id, document.querySelector(`nav button[data-section="${id}"]`));
  }

  function setLockState(isLocked) {
    const gate = document.getElementById('pinGate');
    const shell = document.getElementById('appShell');
    document.body.classList.toggle('locked', isLocked);
    if(gate) {
      gate.classList.toggle('active', isLocked);
      gate.setAttribute('aria-hidden', isLocked ? 'false' : 'true');
    }
    if(shell) shell.classList.toggle('locked', isLocked);
  }

  function unlockWithPin() {
    const input = document.getElementById('pinInput');
    const error = document.getElementById('pinError');
    if(!input || !error) return;
    if(!APP_PIN) {
      sessionStorage.removeItem(PIN_STORAGE_KEY);
      error.textContent = '';
      input.value = '';
      setLockState(false);
      return;
    }
    if(input.value === APP_PIN) {
      sessionStorage.setItem(PIN_STORAGE_KEY, 'ok');
      error.textContent = '';
      input.value = '';
      setLockState(false);
      return;
    }
    error.textContent = 'Incorrect PIN.';
    input.select();
  }

  function initPinGate() {
    const input = document.getElementById('pinInput');
    if(!APP_PIN) {
      setLockState(false);
      if(input) input.value = '';
      return;
    }
    const isUnlocked = sessionStorage.getItem(PIN_STORAGE_KEY) === 'ok';
    setLockState(!isUnlocked);
    if(input) {
      input.addEventListener('keydown', (event) => {
        if(event.key === 'Enter') unlockWithPin();
      });
      if(!isUnlocked) setTimeout(() => input.focus(), 0);
    }
  }

  function captureFormState() {
    const values = {};
    document.querySelectorAll('#appShell input[id], #appShell select[id]').forEach((el) => {
      values[el.id] = el.value;
    });
    return values;
  }

  function applyFormState(values) {
    Object.entries(values || {}).forEach(([id, value]) => {
      const el = document.getElementById(id);
      if(el) el.value = value;
    });
  }

  function buildDashboardSnapshot() {
    return {
      version: 2,
      savedAt: new Date().toISOString(),
      forms: captureFormState(),
      state: {
        income: cloneSeedValue(state.income),
        budget: cloneSeedValue(state.budget),
        goals: cloneSeedValue(state.goals),
        cashflow: cloneSeedValue(state.cashflow),
        networth: cloneSeedValue(state.networth),
        points: cloneSeedValue(state.points)
      },
      nwHistory: cloneSeedValue(app.nwHistory),
      deductionMode: app.deductionMode ?? 'itemized'
    };
  }

  function renderSnapshotStatus(message, cls = 'alert-info') {
    const el = document.getElementById('snapshotStatus');
    if(!el) return;
    el.className = `alert ${cls}`;
    el.textContent = message;
  }

  function persistDashboardState(label = 'Saved local snapshot') {
    const snapshot = buildDashboardSnapshot();
    try {
      localStorage.setItem(DASHBOARD_STORAGE_KEY, JSON.stringify(snapshot));
      renderSnapshotStatus(`${label} at ${new Date(snapshot.savedAt).toLocaleString()}.`, 'alert-success');
    } catch (error) {
      renderSnapshotStatus('The browser could not save this snapshot. Export a JSON copy before closing the page.', 'alert-warn');
    }
  }

  function schedulePersistence(label = 'Saved local snapshot') {
    clearTimeout(persistTimer);
    persistTimer = setTimeout(() => persistDashboardState(label), 120);
  }

  function normalizeMoneyItem(item, fallbackName) {
    return {
      name: String(item?.name || fallbackName),
      amount: Number(item?.amount) || 0
    };
  }

  function normalizeIncomeItem(item, fallbackName) {
    return {
      name: String(item?.name || fallbackName),
      amount: Number(item?.amount) || 0,
      cadence: item?.cadence === 'one-time' ? 'one-time' : 'monthly'
    };
  }

  function normalizeGoalDate(value) {
    return /^\d{4}-\d{2}$/.test(String(value || '').trim()) ? String(value).trim() : '';
  }

  function normalizeGoalItem(item, fallbackName) {
    return {
      name: String(item?.name || fallbackName),
      target: Math.max(0, Number(item?.target) || 0),
      saved: Math.max(0, Number(item?.saved) || 0),
      monthly: Math.max(0, Number(item?.monthly) || 0),
      targetDate: normalizeGoalDate(item?.targetDate),
      priority: ['must', 'important', 'optional'].includes(item?.priority) ? item.priority : 'important'
    };
  }

  function normalizeCashflowItem(item, fallbackName) {
    return {
      name: String(item?.name || fallbackName),
      amount: Math.max(0, Number(item?.amount) || 0),
      day: clamp(Math.round(Number(item?.day) || 1), 1, 31),
      flow: item?.flow === 'inflow' ? 'inflow' : 'outflow',
      cadence: ['monthly', 'quarterly', 'annual', 'one-time'].includes(item?.cadence) ? item.cadence : 'monthly',
      anchorMonth: normalizeGoalDate(item?.anchorMonth)
    };
  }

  function normalizeNetWorthItem(item, fallbackName, fallbackCategory) {
    return {
      name: String(item?.name || fallbackName),
      cat: String(item?.cat || fallbackCategory),
      val: Number(item?.val) || 0
    };
  }

  function applyDashboardSnapshot(snapshot) {
    if(!snapshot || typeof snapshot !== 'object') return false;

    applyFormState(snapshot.forms);

    if(Array.isArray(snapshot.state?.income?.additional)) {
      state.income.additional = snapshot.state.income.additional.slice(0, MAX_SNAPSHOT_ITEMS).map((item, index) =>
        normalizeIncomeItem(item, index === 0 ? 'Other Income' : `Additional Income ${index + 1}`)
      );
    }

    if(Array.isArray(snapshot.state?.budget?.fixed)) {
      state.budget.fixed = snapshot.state.budget.fixed.slice(0, MAX_SNAPSHOT_ITEMS).map((item, index) =>
        normalizeMoneyItem(item, `Fixed Cost ${index + 1}`)
      );
    }

    if(Array.isArray(snapshot.state?.budget?.invest)) {
      state.budget.invest = snapshot.state.budget.invest.slice(0, MAX_SNAPSHOT_ITEMS).map((item, index) =>
        normalizeMoneyItem(item, `Investment ${index + 1}`)
      );
    }

    if(Array.isArray(snapshot.state?.budget?.savings)) {
      state.budget.savings = snapshot.state.budget.savings.slice(0, MAX_SNAPSHOT_ITEMS).map((item, index) =>
        normalizeMoneyItem(item, `Savings Goal ${index + 1}`)
      );
    }

    if(Array.isArray(snapshot.state?.budget?.fun)) {
      state.budget.fun = snapshot.state.budget.fun.slice(0, MAX_SNAPSHOT_ITEMS).map((item, index) =>
        normalizeMoneyItem(item, `Guilt-Free ${index + 1}`)
      );
    }

    if(Array.isArray(snapshot.state?.goals)) {
      state.goals = snapshot.state.goals.slice(0, MAX_SNAPSHOT_ITEMS).map((item, index) =>
        normalizeGoalItem(item, `Goal ${index + 1}`)
      );
    }

    if(Array.isArray(snapshot.state?.cashflow?.events)) {
      state.cashflow.events = snapshot.state.cashflow.events.slice(0, MAX_SNAPSHOT_ITEMS).map((item, index) =>
        normalizeCashflowItem(item, `Event ${index + 1}`)
      );
    }

    if(Array.isArray(snapshot.state?.networth?.assets)) {
      state.networth.assets = snapshot.state.networth.assets.slice(0, MAX_SNAPSHOT_ITEMS).map((item, index) =>
        normalizeNetWorthItem(item, `Asset ${index + 1}`, 'Other')
      );
    }

    if(Array.isArray(snapshot.state?.networth?.liabilities)) {
      state.networth.liabilities = snapshot.state.networth.liabilities.slice(0, MAX_SNAPSHOT_ITEMS).map((item, index) =>
        normalizeNetWorthItem(item, `Liability ${index + 1}`, 'Other')
      );
    }

    if(Array.isArray(snapshot.state?.points)) {
      state.points = snapshot.state.points.slice(0, MAX_SNAPSHOT_ITEMS).map((item, index) =>
        travelCore.normalizePointsItem(item, `Program ${index + 1}`)
      );
    }

    if(Array.isArray(snapshot.nwHistory) && Array.isArray(app.nwHistory)) {
      app.nwHistory.splice(0, app.nwHistory.length, ...snapshot.nwHistory.slice(0, MAX_SNAPSHOT_ITEMS).map(normalizeSeedHistory));
    }

    if(['itemized', 'standard', 'both'].includes(snapshot.deductionMode)) {
      app.deductionMode = snapshot.deductionMode;
    }

    return true;
  }

  function refreshDashboardAfterStateLoad() {
    ['fixed', 'invest', 'savings', 'fun'].forEach(app.renderBudgetCategory);
    app.renderAdditionalIncome();
    app.renderCashflowEvents();
    app.renderGoals();
    app.renderPoints();
    app.renderNW();
    app.calcBudget();
    app.calcCashflow();
    app.calcGoals();
    app.setDeductionMode(app.deductionMode ?? 'itemized');
    app.calcScenario();
    app.calcRetirement();
    app.updateVacation();
    app.renderOverview();
  }

  function loadPersistedSnapshot() {
    const raw = localStorage.getItem(DASHBOARD_STORAGE_KEY);
    if(!raw) {
      renderSnapshotStatus('Local auto-save is enabled for this browser. No saved snapshot yet.', 'alert-info');
      return false;
    }

    try {
      const snapshot = JSON.parse(raw);
      if(!applyDashboardSnapshot(snapshot)) {
        throw new Error('Invalid snapshot');
      }
      renderSnapshotStatus(`Restored saved dashboard from ${new Date(snapshot.savedAt || Date.now()).toLocaleString()}.`, 'alert-success');
      return true;
    } catch (error) {
      renderSnapshotStatus('Saved dashboard data could not be restored. Starting from local defaults.', 'alert-warn');
      return false;
    }
  }

  function downloadJsonSnapshot() {
    const snapshot = buildDashboardSnapshot();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `wealth-hq-snapshot-${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    renderSnapshotStatus(`Downloaded JSON snapshot at ${new Date(snapshot.savedAt).toLocaleString()}.`, 'alert-success');
  }

  function triggerSnapshotImport() {
    const input = document.getElementById('snapshotImportInput');
    if(input) input.click();
  }

  function importJsonSnapshot(event) {
    const input = event.target;
    const file = input.files && input.files[0];
    if(!file) return;
    if(file.size > MAX_SNAPSHOT_FILE_BYTES) {
      renderSnapshotStatus(`Could not import ${file.name}: snapshots must be smaller than 2 MB.`, 'alert-danger');
      input.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = function handleLoad() {
      try {
        const snapshot = JSON.parse(String(reader.result || '{}'));
        if(!applyDashboardSnapshot(snapshot)) {
          throw new Error('Invalid snapshot');
        }
        app.refreshDashboardAfterStateLoad();
        persistDashboardState(`Imported snapshot from ${file.name}`);
      } catch (error) {
        renderSnapshotStatus(`Could not import ${file.name}.`, 'alert-danger');
      } finally {
        input.value = '';
      }
    };
    reader.readAsText(file);
  }

  function clearSavedSnapshot() {
    if(!confirm('Clear the saved dashboard state for this browser and reload your local defaults?')) {
      return;
    }
    localStorage.removeItem(DASHBOARD_STORAGE_KEY);
    window.location.reload();
  }

  function showModal(html) {
    const content = document.getElementById('modalContent');
    const modal = document.getElementById('modal');
    previouslyFocusedElement = document.activeElement;
    content.innerHTML = html;
    wireControlLabels(content);
    modal.style.display = 'flex';
    modal.setAttribute('aria-hidden', 'false');
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    const heading = content.querySelector('h1, h2, h3');
    if(heading) {
      heading.id ||= 'modalTitle';
      modal.setAttribute('aria-labelledby', heading.id);
    }
    const focusTarget = content.querySelector('input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])');
    if(focusTarget) setTimeout(() => focusTarget.focus(), 0);
  }

  function closeModal() {
    const modal = document.getElementById('modal');
    modal.style.display = 'none';
    modal.setAttribute('aria-hidden', 'true');
    modal.removeAttribute('aria-labelledby');
    if(previouslyFocusedElement?.isConnected) previouslyFocusedElement.focus();
    previouslyFocusedElement = null;
  }

  Object.assign(app, {
    APP_PIN,
    CA_TAX_DATA,
    DASHBOARD_STORAGE_KEY,
    DEFAULT_TAX_YEAR,
    PIN_STORAGE_KEY,
    TAX_DATA,
    applyDashboardSnapshot,
    applyFormState,
    buildDashboardSnapshot,
    calcBracketTax,
    captureFormState,
    chartFontMono,
    chartFontSans,
    clamp,
    clearSavedSnapshot,
    cloneSeedValue,
    closeModal,
    config,
    core,
    downloadJsonSnapshot,
    estimateMarginalTaxEffect,
    escapeAttr,
    escapeHtml,
    estimateAnnualGrossFromNet,
    fmt,
    fmtPts,
    getBudgetCategoryTotals,
    getCaliforniaYearData,
    getCurrentRetirementBalance,
    getDerivedCurrentRetirementContribution,
    getFederalYearData,
    getMarginalRate,
    getSaltCapLimit,
    getScenarioTaxRate,
    importJsonSnapshot,
    initPinGate,
    loadPersistedSnapshot,
    mergeSeedObjects,
    monthsUntilTargetMonth,
    normalizeCashflowItem,
    normalizeIncomeItem,
    normalizeMoneyItem,
    normalizeGoalDate,
    normalizeGoalItem,
    normalizeNetWorthItem,
    normalizeSeedHistory,
    openSection,
    parseOptionalNumber,
    pct,
    persistDashboardState,
    pickSeedArray,
    projectRetirementBalance,
    refreshDashboardAfterStateLoad,
    renderSnapshotStatus,
    schedulePersistence,
    setLockState,
    showModal,
    showSection,
    signedMoney,
    splitBalancePerPaycheck,
    solveRequiredFutureMonthly,
    solveRequiredMonthly,
    state,
    summarizeCashflowMonth,
    summarizeFundingGoal,
    taxCatalog,
    taxEngine,
    travelCore,
    triggerSnapshotImport,
    unlockWithPin,
    updateTaxYearUi,
    wireControlLabels
  });
}
