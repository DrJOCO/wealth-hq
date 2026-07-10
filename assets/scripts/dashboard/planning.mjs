export function registerPlanning(app) {
  const {
    state,
    escapeAttr,
    escapeHtml,
    estimateAnnualGrossFromNet,
    fmt,
    getBudgetCategoryTotals,
    getCurrentRetirementBalance,
    getDerivedCurrentRetirementContribution,
    getScenarioTaxRate,
    normalizeGoalItem,
    parseOptionalNumber,
    projectRetirementBalance,
    renderOverview,
    schedulePersistence,
    solveRequiredFutureMonthly,
    solveRequiredMonthly,
    summarizeFundingGoal
  } = app;

function calcScenario() {
  const resultsEl = document.getElementById('scenarioResults');
  const rateEl = document.getElementById('scenarioTaxRate');
  if(!resultsEl || !rateEl) return;

  const startYear = parseInt(document.getElementById('scenarioStartYear').value, 10) || (new Date().getFullYear() + 1);
  const myGrossInput = parseOptionalNumber('scenarioMyGross');
  const spouseGrossInput = parseOptionalNumber('scenarioSpouseGross');
  const bonusGrossInput = parseOptionalNumber('scenarioBonusGross');
  const sideGrossInput = parseOptionalNumber('scenarioSideGross');
  const myNetOverride = parseOptionalNumber('scenarioMyNet');
  const spouseNetOverride = parseOptionalNumber('scenarioSpouseNet');
  const fixedDelta = parseFloat(document.getElementById('scenarioFixedDelta').value) || 0;
  const investDelta = parseFloat(document.getElementById('scenarioInvestDelta').value) || 0;
  const savingsDelta = parseFloat(document.getElementById('scenarioSavingsDelta').value) || 0;
  const funDelta = parseFloat(document.getElementById('scenarioFunDelta').value) || 0;
  const retirementBoost = parseFloat(document.getElementById('scenarioRetirementBoost').value) || 0;
  const effectiveRate = getScenarioTaxRate();
  rateEl.textContent = `${(effectiveRate * 100).toFixed(1)}%`;

  const hasScenarioInput = [myGrossInput, spouseGrossInput, bonusGrossInput, sideGrossInput].some(v => v !== null)
    || [fixedDelta, investDelta, savingsDelta, funDelta, retirementBoost].some(v => v !== 0)
    || myNetOverride !== null
    || spouseNetOverride !== null;

  if(!hasScenarioInput) {
    state.scenario.summary = null;
    state.overview.scenario = null;
    renderOverview();
    resultsEl.innerHTML = '<div class="alert alert-info">Enter future income or spending changes above to compare your current plan against a hopeful future plan.</div>';
    calcRetirement();
    return;
  }

  const currentBudget = state.overview.budget || {
    totalIncome: 0,
    baseIncome: (parseFloat(document.getElementById('income1').value) || 0) + (parseFloat(document.getElementById('income2').value) || 0),
    extraIncome: state.income.additional
      .filter((item) => item.cadence !== 'one-time')
      .reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0),
    spent: 0,
    remaining: 0,
    totals: getBudgetCategoryTotals()
  };
  const currentMonthlyNet = currentBudget.totalIncome || 0;
  const currentMyNet = parseFloat(document.getElementById('income1').value) || 0;
  const currentSpouseNet = parseFloat(document.getElementById('income2').value) || 0;
  const currentExtraNet = currentBudget.extraIncome || 0;
  const futureMyNet = myNetOverride !== null
    ? myNetOverride
    : (myGrossInput !== null ? (myGrossInput * (1 - effectiveRate)) / 12 : currentMyNet);
  const futureSpouseNet = spouseNetOverride !== null
    ? spouseNetOverride
    : (spouseGrossInput !== null ? (spouseGrossInput * (1 - effectiveRate)) / 12 : currentSpouseNet);
  const hasOtherGrossOverride = bonusGrossInput !== null || sideGrossInput !== null;
  const futureOtherNetMonthly = hasOtherGrossOverride
    ? (((bonusGrossInput || 0) + (sideGrossInput || 0)) * (1 - effectiveRate)) / 12
    : currentExtraNet;
  const futureMonthlyNet = futureMyNet + futureSpouseNet + futureOtherNetMonthly;
  const futureMyAnnualGross = myGrossInput !== null ? myGrossInput : estimateAnnualGrossFromNet(futureMyNet, effectiveRate);
  const futureSpouseAnnualGross = spouseGrossInput !== null ? spouseGrossInput : estimateAnnualGrossFromNet(futureSpouseNet, effectiveRate);
  const futureOtherAnnualGross = hasOtherGrossOverride
    ? ((bonusGrossInput || 0) + (sideGrossInput || 0))
    : estimateAnnualGrossFromNet(futureOtherNetMonthly, effectiveRate);
  const futureAnnualGross = futureMyAnnualGross + futureSpouseAnnualGross + futureOtherAnnualGross;
  const futureAnnualTax = Math.max(0, futureAnnualGross - futureMonthlyNet * 12);

  const currentTotals = currentBudget.totals || getBudgetCategoryTotals();
  const futureTotals = {
    fixed: Math.max(0, currentTotals.fixed + fixedDelta),
    invest: Math.max(0, currentTotals.invest + investDelta + retirementBoost),
    savings: Math.max(0, currentTotals.savings + savingsDelta),
    fun: Math.max(0, currentTotals.fun + funDelta)
  };
  const futureSpent = Object.values(futureTotals).reduce((sum, val) => sum + val, 0);
  const futureRemaining = futureMonthlyNet - futureSpent;
  const deltaMonthlyNet = futureMonthlyNet - currentMonthlyNet;
  const deltaRemaining = futureRemaining - (currentBudget.remaining || 0);

  const summary = {
    ready: true,
    startYear,
    effectiveRate,
    futureMonthlyNet,
    futureAnnualGross,
    futureAnnualTax,
    futureTotals,
    futureSpent,
    futureRemaining,
    deltaMonthlyNet,
    deltaRemaining,
    retirementBoost
  };
  state.scenario.summary = summary;
  state.overview.scenario = summary;
  renderOverview();

  const categories = [
    ['Fixed Costs', currentTotals.fixed, futureTotals.fixed],
    ['Investments', currentTotals.invest, futureTotals.invest],
    ['Savings', currentTotals.savings, futureTotals.savings],
    ['Guilt-Free', currentTotals.fun, futureTotals.fun]
  ];
  resultsEl.innerHTML = `
    <div class="grid-4" style="margin-bottom:16px">
      <div class="stat"><div class="lbl">Future Net / Month</div><div class="val gold">${fmt(futureMonthlyNet)}</div></div>
      <div class="stat"><div class="lbl">Net Change / Month</div><div class="val ${deltaMonthlyNet >= 0 ? 'pos' : 'neg'}">${deltaMonthlyNet >= 0 ? '+' : '-'}${fmt(Math.abs(deltaMonthlyNet))}</div></div>
      <div class="stat"><div class="lbl">Future Cushion</div><div class="val ${futureRemaining >= 0 ? 'pos' : 'neg'}">${futureRemaining < 0 ? '-' : ''}${fmt(Math.abs(futureRemaining))}</div></div>
      <div class="stat"><div class="lbl">Future Tax Drag / Year</div><div class="val">${fmt(futureAnnualTax)}</div></div>
    </div>
    <div class="grid-2">
      <div class="result-box">
        <div class="result-row total"><span class="key">Income Comparison</span><span class="value">Current vs Future</span></div>
        <div class="result-row"><span class="key">Current Monthly Net</span><span class="value">${fmt(currentMonthlyNet)}</span></div>
        <div class="result-row"><span class="key">Future Monthly Net</span><span class="value">${fmt(futureMonthlyNet)}</span></div>
        <div class="result-row"><span class="key">Delta</span><span class="value" style="color:${deltaMonthlyNet >= 0 ? 'var(--green)' : 'var(--red)'}">${deltaMonthlyNet >= 0 ? '+' : '-'}${fmt(Math.abs(deltaMonthlyNet))}</span></div>
        <div class="result-row"><span class="key">Future Annual Gross</span><span class="value">${fmt(futureAnnualGross)}</span></div>
      </div>
      <div class="result-box">
        <div class="result-row total"><span class="key">Budget Comparison</span><span class="value">Current vs Future</span></div>
        ${categories.map(([label, current, future]) => `
          <div class="result-row"><span class="key">${label}</span><span class="value">${fmt(current)} → ${fmt(future)}</span></div>
        `).join('')}
        <div class="result-row"><span class="key">Current Remaining</span><span class="value">${fmt(currentBudget.remaining || 0)}</span></div>
        <div class="result-row"><span class="key">Future Remaining</span><span class="value" style="color:${futureRemaining >= 0 ? 'var(--green)' : 'var(--red)'}">${futureRemaining < 0 ? '-' : ''}${fmt(Math.abs(futureRemaining))}</span></div>
      </div>
    </div>
    <div class="alert ${futureRemaining >= 0 ? 'alert-success' : 'alert-warn'}" style="margin-top:16px">
      ${futureRemaining >= 0
        ? (deltaRemaining >= 0
          ? `If this scenario starts in ${startYear}, you create ${fmt(Math.abs(deltaRemaining))} more monthly room than today.${retirementBoost > 0 ? ` That includes ${fmt(retirementBoost)} / month explicitly earmarked for retirement.` : ''}`
          : `If this scenario starts in ${startYear}, the plan stays positive but leaves ${fmt(Math.abs(deltaRemaining))} less monthly room than today.`)
        : `This future setup still leaves a monthly shortfall of ${fmt(Math.abs(futureRemaining))}. Raise net income, lower fixed costs, or reduce future spending assumptions.`}
    </div>
  `;

  calcRetirement();
}

// ============================================================
// GOALS
// ============================================================
const goalPriorityMeta = {
  must: { label: 'Core', className: 'tag-red' },
  important: { label: 'Important', className: 'tag-gold' },
  optional: { label: 'Optional', className: 'tag-blue' }
};

const goalStatusMeta = {
  funded: { label: 'Funded', className: 'tag-green' },
  on_track: { label: 'On Track', className: 'tag-green' },
  behind: { label: 'Behind', className: 'tag-red' },
  not_started: { label: 'Not Started', className: 'tag-gold' },
  past_due: { label: 'Past Due', className: 'tag-red' },
  no_date: { label: 'No Date', className: 'tag-blue' },
  not_configured: { label: 'Add Target', className: 'tag-blue' }
};

function addGoal() {
  state.goals.push(normalizeGoalItem({
    name: `Goal ${state.goals.length + 1}`,
    priority: 'important'
  }, `Goal ${state.goals.length + 1}`));
  renderGoals();
  calcGoals();
}

function renderGoals() {
  const container = document.getElementById('goalsList');
  if(!container) return;

  if(!state.goals.length) {
    container.innerHTML = '<div class="alert alert-info">No goals yet. Add a target and give it a monthly contribution plan.</div>';
    return;
  }

  container.innerHTML = state.goals.map((goal, index) => `
    <div class="goal-item">
      <div class="goal-item-grid">
        <div class="goal-field goal-field-name">
          <label>Goal</label>
          <input type="text" value="${escapeAttr(goal.name)}" placeholder="Emergency fund / house / trip"
            onchange="state.goals[${index}].name=this.value;calcGoals()">
        </div>
        <div class="goal-field">
          <label>Target ($)</label>
          <input type="number" value="${goal.target}" placeholder="15000"
            oninput="state.goals[${index}].target=Math.max(0,parseFloat(this.value)||0);calcGoals()">
        </div>
        <div class="goal-field">
          <label>Saved So Far ($)</label>
          <input type="number" value="${goal.saved}" placeholder="3000"
            oninput="state.goals[${index}].saved=Math.max(0,parseFloat(this.value)||0);calcGoals()">
        </div>
        <div class="goal-field">
          <label>Planned / Month ($)</label>
          <input type="number" value="${goal.monthly}" placeholder="500"
            oninput="state.goals[${index}].monthly=Math.max(0,parseFloat(this.value)||0);calcGoals()">
        </div>
        <div class="goal-field">
          <label>Target Month</label>
          <input type="month" value="${escapeAttr(goal.targetDate || '')}"
            onchange="state.goals[${index}].targetDate=this.value;calcGoals()">
        </div>
        <div class="goal-field">
          <label>Priority</label>
          <select onchange="state.goals[${index}].priority=this.value;calcGoals()">
            <option value="must"${goal.priority === 'must' ? ' selected' : ''}>Core</option>
            <option value="important"${goal.priority === 'important' ? ' selected' : ''}>Important</option>
            <option value="optional"${goal.priority === 'optional' ? ' selected' : ''}>Optional</option>
          </select>
        </div>
        <div class="goal-field goal-actions">
          <label>&nbsp;</label>
          <button class="btn btn-danger btn-sm" onclick="state.goals.splice(${index},1);renderGoals();calcGoals()">✕</button>
        </div>
      </div>
    </div>
  `).join('');
}

function calcGoals() {
  const summaryEl = document.getElementById('goalsSummary');
  const resultsEl = document.getElementById('goalsResults');
  if(!summaryEl || !resultsEl) return;

  if(!state.goals.length) {
    state.overview.goals = null;
    summaryEl.innerHTML = '<div class="alert alert-info">Add at least one goal to see monthly funding targets and pacing.</div>';
    resultsEl.innerHTML = '<div class="alert alert-info">Goal funding details will appear here after you enter at least one target.</div>';
    renderOverview();
    schedulePersistence();
    return;
  }

  const configuredGoals = state.goals.filter((goal) => Number(goal.target) > 0);
  if(!configuredGoals.length) {
    state.overview.goals = null;
    summaryEl.innerHTML = '<div class="alert alert-info">Enter a target greater than zero to activate a goal. Placeholder rows are not counted as funded.</div>';
    resultsEl.innerHTML = '<div class="alert alert-info">Configured goal funding details will appear here.</div>';
    renderOverview();
    schedulePersistence();
    return;
  }

  const budget = state.overview.budget;
  const savingsLane = budget ? budget.totals.savings : getBudgetCategoryTotals().savings;
  const freeCash = budget ? budget.remaining : null;
  const enrichedGoals = configuredGoals.map((goal) => {
    const summary = summarizeFundingGoal(goal);
    return {
      ...goal,
      summary,
      priorityMeta: goalPriorityMeta[goal.priority] || goalPriorityMeta.important,
      statusMeta: goalStatusMeta[summary.status] || goalStatusMeta.no_date
    };
  });

  const totalTarget = enrichedGoals.reduce((sum, goal) => sum + goal.target, 0);
  const totalSaved = enrichedGoals.reduce((sum, goal) => sum + goal.saved, 0);
  const totalRemaining = enrichedGoals.reduce((sum, goal) => sum + goal.summary.remaining, 0);
  const totalPlannedMonthly = enrichedGoals.reduce((sum, goal) => sum + goal.monthly, 0);
  const datedGoals = enrichedGoals.filter((goal) => goal.summary.monthsLeft !== null);
  const totalPlannedMonthlyDated = datedGoals.reduce((sum, goal) => sum + goal.monthly, 0);
  const totalRequiredMonthly = datedGoals.reduce((sum, goal) => sum + goal.summary.requiredMonthly, 0);
  const totalMonthlyGap = Math.max(0, totalRequiredMonthly - totalPlannedMonthlyDated);
  const onTrackCount = enrichedGoals.filter((goal) => ['funded', 'on_track'].includes(goal.summary.status)).length;
  const nextDueGoal = datedGoals
    .filter((goal) => goal.summary.remaining > 0)
    .sort((left, right) => left.summary.monthsLeft - right.summary.monthsLeft)[0] || null;
  const nextDueLabel = nextDueGoal
    ? `${nextDueGoal.name} · ${nextDueGoal.targetDate}`
    : datedGoals.length
    ? 'All dated goals are funded'
    : 'Set target months';
  const budgetCoverageGap = budget ? Math.max(0, totalPlannedMonthly - savingsLane) : 0;

  state.overview.goals = {
    ready: true,
    totalGoals: enrichedGoals.length,
    onTrackCount,
    totalTarget,
    totalSaved,
    totalRemaining,
    totalPlannedMonthly,
    totalPlannedMonthlyDated,
    totalRequiredMonthly,
    totalMonthlyGap,
    savingsLane,
    freeCash,
    nextDueLabel
  };
  renderOverview();

  summaryEl.innerHTML = `
    <div class="grid-4" style="margin-bottom:16px">
      <div class="stat"><div class="lbl">Tracked Goals</div><div class="val gold">${enrichedGoals.length}</div></div>
      <div class="stat"><div class="lbl">Planned / Month</div><div class="val">${fmt(totalPlannedMonthly)}</div></div>
      <div class="stat"><div class="lbl">Needed / Month</div><div class="val ${totalMonthlyGap <= 0 ? 'pos' : 'neg'}">${fmt(totalRequiredMonthly)}</div></div>
      <div class="stat"><div class="lbl">Still Needed</div><div class="val">${fmt(totalRemaining)}</div></div>
    </div>
    <div class="result-box">
      <div class="result-row"><span class="key">Goals On Track</span><span class="value">${onTrackCount} / ${enrichedGoals.length}</span></div>
      <div class="result-row"><span class="key">Savings Lane in Budget</span><span class="value">${budget ? fmt(savingsLane) : 'Budget not set'}</span></div>
      <div class="result-row"><span class="key">Free Cash / Month</span><span class="value" style="color:${freeCash === null ? 'var(--muted)' : (freeCash >= 0 ? 'var(--green)' : 'var(--red)')}">${freeCash === null ? 'Budget not set' : `${freeCash >= 0 ? '+' : '-'}${fmt(Math.abs(freeCash))}`}</span></div>
      <div class="result-row"><span class="key">Next Due</span><span class="value">${escapeHtml(nextDueLabel)}</span></div>
    </div>
    <div class="alert ${totalMonthlyGap <= 0 ? 'alert-success' : 'alert-warn'}" style="margin-top:16px">
      ${totalMonthlyGap <= 0
        ? `Your current goal contributions cover the dated plan. ${totalRemaining > 0 ? `${fmt(totalRemaining)} remains across all tracked goals.` : 'All tracked goals are fully funded.'}`
        : `Dated goals need about ${fmt(totalMonthlyGap)} more per month to stay on schedule.`}
    </div>
    ${budgetCoverageGap > 0 ? `<div class="alert alert-warn">Current goal contributions exceed the Budget savings lane by ${fmt(budgetCoverageGap)} / month. Either widen the savings bucket or lower some goal contributions.</div>` : ''}
    ${datedGoals.length !== enrichedGoals.length ? '<div class="alert alert-info">Some goals do not have a target month yet, so they are excluded from the required monthly pace total.</div>' : ''}
  `;

  resultsEl.innerHTML = `
    <div style="overflow-x:auto">
      <table>
        <thead>
          <tr>
            <th>Goal</th>
            <th>Target Month</th>
            <th>Status</th>
            <th style="text-align:right">Remaining</th>
            <th style="text-align:right">Planned / Mo</th>
            <th style="text-align:right">Needed / Mo</th>
            <th style="text-align:right">At Target</th>
          </tr>
        </thead>
        <tbody>
          ${enrichedGoals.map((goal) => `
            <tr>
              <td>
                <div style="font-weight:700">${escapeHtml(goal.name)}</div>
                <div style="margin-top:6px"><span class="tag ${goal.priorityMeta.className}">${goal.priorityMeta.label}</span></div>
              </td>
              <td>${goal.targetDate ? escapeHtml(goal.targetDate) : '<span style="color:var(--muted)">Open</span>'}</td>
              <td><span class="tag ${goal.statusMeta.className}">${goal.statusMeta.label}</span></td>
              <td class="mono" style="text-align:right">${fmt(goal.summary.remaining)}</td>
              <td class="mono" style="text-align:right">${fmt(goal.monthly)}</td>
              <td class="mono" style="text-align:right">${goal.summary.monthsLeft === null ? '—' : fmt(goal.summary.requiredMonthly)}</td>
              <td class="mono" style="text-align:right;color:${goal.summary.shortfallAtTarget === 0 ? 'var(--green)' : 'var(--red)'}">
                ${goal.summary.monthsLeft === null
                  ? 'Set date'
                  : goal.summary.shortfallAtTarget === 0
                  ? 'On pace'
                  : fmt(goal.summary.shortfallAtTarget)}
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;

  schedulePersistence();
}

function calcRetirement() {
  const resultsEl = document.getElementById('retirementResults');
  if(!resultsEl) return;

  const currentYear = new Date().getFullYear();
  const birthYear = parseInt(document.getElementById('retirementBirthYear').value, 10) || 1990;
  const targetAge = parseInt(document.getElementById('retirementAge').value, 10) || 55;
  const enteredTarget = parseFloat(document.getElementById('retirementTarget').value) || 5000000;
  const targetBasis = document.getElementById('retirementTargetBasis').value;
  const annualReturnInput = parseFloat(document.getElementById('retirementReturn').value);
  const inflationInput = parseFloat(document.getElementById('retirementInflation').value);
  const annualReturn = Math.max(-0.99, (Number.isFinite(annualReturnInput) ? annualReturnInput : 7) / 100);
  const inflation = Math.max(-0.99, (Number.isFinite(inflationInput) ? inflationInput : 2.5) / 100);
  const includeTaxable = document.getElementById('retirementIncludeTaxable').value === 'yes';
  const targetYear = birthYear + targetAge;
  const yearsLeft = Math.max(0, targetYear - currentYear);
  const monthsUntilRetirement = yearsLeft * 12;
  const target = targetBasis === 'today' ? enteredTarget * Math.pow(1 + inflation, yearsLeft) : enteredTarget;
  const scenarioStartYear = state.scenario.summary ? state.scenario.summary.startYear : (parseInt(document.getElementById('scenarioStartYear').value, 10) || (currentYear + 1));
  const monthsUntilScenario = Math.min(monthsUntilRetirement, Math.max(0, (scenarioStartYear - currentYear) * 12));
  const currentBalance = getCurrentRetirementBalance(includeTaxable);
  const derivedCurrentMonthly = getDerivedCurrentRetirementContribution();
  const derivedFutureMonthly = Math.max(0, derivedCurrentMonthly + (state.scenario.summary ? (state.scenario.summary.retirementBoost || 0) : 0));
  const currentContribution = parseOptionalNumber('retirementCurrentContribution');
  const futureContribution = parseOptionalNumber('retirementFutureContribution');
  const activeCurrentMonthly = currentContribution !== null ? currentContribution : derivedCurrentMonthly;
  const activeFutureMonthly = futureContribution !== null ? futureContribution : derivedFutureMonthly;
  const monthlyRate = Math.pow(1 + annualReturn, 1 / 12) - 1;

  document.getElementById('retirementScenarioStart').textContent = String(scenarioStartYear);
  document.getElementById('retirementDerivedCurrent').textContent = fmt(derivedCurrentMonthly);
  document.getElementById('retirementDerivedFuture').textContent = fmt(activeFutureMonthly);

  if(monthsUntilRetirement === 0) {
    resultsEl.innerHTML = '<div class="alert alert-warn">Retirement age is this year or earlier. Increase the target age to generate a forward projection.</div>';
    state.retirement.summary = null;
    state.overview.retirement = null;
    renderOverview();
    return;
  }

  const currentPlan = projectRetirementBalance(currentBalance, activeCurrentMonthly, activeCurrentMonthly, monthsUntilRetirement, monthsUntilRetirement + 1, monthlyRate, currentYear);
  const futurePlan = projectRetirementBalance(currentBalance, activeCurrentMonthly, activeFutureMonthly, monthsUntilRetirement, monthsUntilScenario, monthlyRate, currentYear);
  const requiredMonthly = solveRequiredMonthly(currentBalance, target, monthsUntilRetirement, monthlyRate);
  const requiredFutureMonthly = solveRequiredFutureMonthly(currentBalance, target, activeCurrentMonthly, monthsUntilRetirement, monthsUntilScenario, monthlyRate);
  const inflationAdjustedTarget = target / Math.pow(1 + inflation, yearsLeft);
  const futureGap = Math.max(0, target - futurePlan.balance);
  const currentGap = Math.max(0, target - currentPlan.balance);
  const timelineRows = futurePlan.timeline
    .filter((point, index, arr) => index === arr.length - 1 || point.year % 5 === 0)
    .map(point => {
      const currentMatch = currentPlan.timeline.find(entry => entry.year === point.year) || currentPlan.timeline[currentPlan.timeline.length - 1];
      return `
        <tr>
          <td>${point.year}</td>
          <td class="mono" style="text-align:right">${fmt(currentMatch.balance)}</td>
          <td class="mono" style="text-align:right">${fmt(point.balance)}</td>
        </tr>
      `;
    }).join('');

  const summary = {
    ready: true,
    currentBalance,
    target,
    enteredTarget,
    targetBasis,
    targetYear,
    yearsLeft,
    currentProjection: currentPlan.balance,
    futureProjection: futurePlan.balance,
    currentGap,
    futureGap,
    requiredMonthly,
    requiredFutureMonthly,
    scenarioStartYear,
    currentContribution: activeCurrentMonthly,
    futureContribution: activeFutureMonthly,
    inflationAdjustedTarget
  };
  state.retirement.summary = summary;
  state.overview.retirement = summary;
  renderOverview();

  resultsEl.innerHTML = `
    <div class="grid-4" style="margin-bottom:16px">
      <div class="stat"><div class="lbl">Target Year</div><div class="val gold">${targetYear}</div></div>
      <div class="stat"><div class="lbl">Years Left</div><div class="val">${yearsLeft}</div></div>
      <div class="stat"><div class="lbl">Current Balance Base</div><div class="val">${fmt(currentBalance)}</div></div>
      <div class="stat"><div class="lbl">Required / Month</div><div class="val ${requiredMonthly <= activeFutureMonthly ? 'pos' : 'neg'}">${fmt(requiredMonthly)}</div></div>
    </div>
    <div class="grid-2">
      <div class="result-box">
        <div class="result-row total"><span class="key">Current Plan</span><span class="value">Stay the Course</span></div>
        <div class="result-row"><span class="key">Monthly Contribution</span><span class="value">${fmt(activeCurrentMonthly)}</span></div>
        <div class="result-row"><span class="key">Projected at ${targetYear}</span><span class="value">${fmt(currentPlan.balance)}</span></div>
        <div class="result-row"><span class="key">Gap to ${fmt(target)}</span><span class="value" style="color:${currentGap === 0 ? 'var(--green)' : 'var(--red)'}">${currentGap === 0 ? 'On Track' : fmt(currentGap)}</span></div>
      </div>
      <div class="result-box">
        <div class="result-row total"><span class="key">Future Plan</span><span class="value">Switch in ${scenarioStartYear}</span></div>
        <div class="result-row"><span class="key">Current Monthly Until ${scenarioStartYear}</span><span class="value">${fmt(activeCurrentMonthly)}</span></div>
        <div class="result-row"><span class="key">Future Monthly After ${scenarioStartYear}</span><span class="value">${fmt(activeFutureMonthly)}</span></div>
        <div class="result-row"><span class="key">Projected at ${targetYear}</span><span class="value">${fmt(futurePlan.balance)}</span></div>
        <div class="result-row"><span class="key">Gap to ${fmt(target)}</span><span class="value" style="color:${futureGap === 0 ? 'var(--green)' : 'var(--red)'}">${futureGap === 0 ? 'On Track' : fmt(futureGap)}</span></div>
      </div>
    </div>
    <div class="grid-2" style="margin-top:16px">
      <div class="alert ${futureGap === 0 ? 'alert-success' : 'alert-warn'}">
        ${futureGap === 0
          ? `Future plan reaches the ${fmt(target)} target by ${targetYear}. In today's dollars, that target is about ${fmt(inflationAdjustedTarget)}.`
          : `To hit ${fmt(target)} by ${targetYear}, you need about ${fmt(requiredFutureMonthly)} / month after ${scenarioStartYear}. Current future-plan assumption is ${fmt(activeFutureMonthly)} / month.`}
      </div>
      <div class="alert alert-info">
        Current plan requires about ${fmt(requiredMonthly)} / month from now through ${targetYear}. Inflation-adjusted target in today's dollars: ${fmt(inflationAdjustedTarget)}.
      </div>
    </div>
    <div class="card" style="margin-top:16px;padding:0;border:none;background:transparent">
      <h3 style="margin-bottom:12px">Projection Checkpoints</h3>
      <div style="overflow-x:auto">
        <table>
          <thead><tr><th>Year</th><th style="text-align:right">Current Plan</th><th style="text-align:right">Future Plan</th></tr></thead>
          <tbody>${timelineRows}</tbody>
        </table>
      </div>
    </div>
  `;
}

  Object.assign(app, {
    addGoal,
    calcGoals,
    calcRetirement,
    calcScenario,
    renderGoals
  });
}
