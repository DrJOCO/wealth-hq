export function registerFeatures(app) {
const {
  config,
  state,
  fmt,
  pct,
  signedMoney,
  escapeHtml,
  escapeAttr,
  normalizeCashflowItem,
  summarizeCashflowMonth,
  chartFontSans,
  chartFontMono,
  schedulePersistence,
  showModal,
  closeModal,
  normalizeSeedHistory
} = app;

const nwHistory = app.nwHistory = config.networth.history.map(normalizeSeedHistory);

app.deductionMode = app.deductionMode || 'itemized';
let nwChartInstance = null;

function renderOverview() {
  const heroEl = document.getElementById('overviewHeroStats');
  const briefingEl = document.getElementById('overviewBriefing');
  const actionsEl = document.getElementById('overviewActions');
  const budgetEl = document.getElementById('overviewBudget');
  const goalsEl = document.getElementById('overviewGoals');
  const networthEl = document.getElementById('overviewNetworth');
  const taxEl = document.getElementById('overviewTaxes');
  const vacationEl = document.getElementById('overviewVacation');
  const scenarioEl = document.getElementById('overviewScenario');
  const retirementEl = document.getElementById('overviewRetirement');
  if(!heroEl || !briefingEl || !actionsEl || !budgetEl || !goalsEl || !networthEl || !taxEl || !vacationEl || !scenarioEl || !retirementEl) return;

  const budget = state.overview.budget;
  const cashflow = state.overview.cashflow;
  const goals = state.overview.goals;
  const networth = state.overview.networth;
  const tax = state.overview.tax;
  const vacation = state.overview.vacation;
  const scenario = state.overview.scenario;
  const retirement = state.overview.retirement;
  const budgetReady = Boolean(budget && budget.totalIncome > 0);
  const cashflowReady = Boolean(cashflow && cashflow.ready);
  const goalsReady = Boolean(goals && goals.totalGoals > 0);
  const networthReady = Boolean(networth);
  const taxReady = Boolean(tax && tax.ready);
  const vacationReady = Boolean(vacation && (vacation.programCount > 0 || vacation.destination));
  const scenarioReady = Boolean(scenario && scenario.ready);
  const retirementReady = Boolean(retirement && retirement.ready);
  const displayedTaxBalance = taxReady ? (tax.totalBalance === null ? tax.federalBalance : tax.totalBalance) : null;
  const longRangeLabel = retirementReady
    ? 'Retirement Track'
    : scenarioReady
    ? 'Next-Chapter Delta'
    : goalsReady
    ? 'Goal Funding'
    : 'Long-Range Plan';
  const longRangeValue = retirementReady
    ? (retirement.futureGap <= 0 ? 'On Track' : fmt(retirement.futureGap))
    : scenarioReady
    ? `${scenario.deltaMonthlyNet >= 0 ? '+' : '-'}${fmt(Math.abs(scenario.deltaMonthlyNet))}`
    : goalsReady
    ? (goals.totalMonthlyGap <= 0 ? 'On Pace' : fmt(goals.totalMonthlyGap))
    : '—';
  const longRangeClass = retirementReady
    ? (retirement.futureGap <= 0 ? 'pos' : 'neg')
    : scenarioReady
    ? (scenario.deltaMonthlyNet >= 0 ? 'pos' : 'neg')
    : goalsReady
    ? (goals.totalMonthlyGap <= 0 ? 'pos' : 'neg')
    : '';
  const longRangeSub = retirementReady
    ? (retirement.futureGap <= 0
      ? `${retirement.targetYear} target currently covered`
      : `${fmt(retirement.requiredFutureMonthly)} / month needed after ${retirement.scenarioStartYear}`)
    : scenarioReady
    ? `Starting ${scenario.startYear}, future cushion ${scenario.futureRemaining >= 0 ? 'stays positive' : 'turns negative'}`
    : goalsReady
    ? (goals.totalMonthlyGap <= 0
      ? `${goals.onTrackCount}/${goals.totalGoals} goals are on pace`
      : `Need ${fmt(goals.totalMonthlyGap)} / month more across active goals`)
    : 'Run the Scenario or Retirement planner to model the future.';

  const heroStats = [
    {
      label: 'Income / Month',
      value: budgetReady ? fmt(budget.totalIncome) : '—',
      className: 'gold',
      sub: budgetReady
        ? `${fmt(budget.spent)} currently allocated across your spending plan`
        : 'Add take-home income and core budget allocations.'
    },
    {
      label: 'Free Cash / Month',
      value: budgetReady ? `${budget.remaining >= 0 ? '+' : '-'}${fmt(Math.abs(budget.remaining))}` : '—',
      className: budgetReady ? (budget.remaining >= 0 ? 'pos' : 'neg') : '',
      sub: budgetReady
        ? (budget.remaining >= 0
          ? `${pct(budget.remaining, budget.totalIncome)}% of take-home is still unassigned`
          : `${pct(Math.abs(budget.remaining), budget.totalIncome)}% above the current plan`)
        : 'See how much room is left after planned spending.'
    },
    {
      label: 'Net Worth',
      value: networthReady ? `${networth.netWorth < 0 ? '-' : ''}${fmt(Math.abs(networth.netWorth))}` : '—',
      className: networthReady ? (networth.netWorth >= 0 ? 'pos' : 'neg') : '',
      sub: networthReady
        ? (networth.hasHistory
          ? `${networth.deltaFromHistory < 0 ? '-' : '+'}${fmt(Math.abs(networth.deltaFromHistory))} vs ${networth.lastYear}`
          : 'Add a historical snapshot for trend comparison')
        : 'Add assets and liabilities to build the balance sheet.'
    },
    {
      label: taxReady ? tax.balanceLabel : 'Tax Position',
      value: taxReady ? signedMoney(displayedTaxBalance) : '—',
      className: taxReady ? (displayedTaxBalance <= 0 ? 'pos' : 'neg') : '',
      sub: taxReady
        ? `${tax.statusLabel} · ${tax.stateLabel} · ${tax.deductionLabel}`
        : 'Estimate your federal and state balance before year-end.'
    },
    {
      label: longRangeLabel,
      value: longRangeValue,
      className: longRangeClass,
      sub: longRangeSub
    }
  ];

  heroEl.innerHTML = heroStats.map(stat => `
    <div class="overview-kpi">
      <div class="lbl">${escapeHtml(stat.label)}</div>
      <div class="val ${escapeAttr(stat.className)}">${escapeHtml(stat.value)}</div>
      <div class="sub">${escapeHtml(stat.sub)}</div>
    </div>
  `).join('');

  const briefingItems = [
    {
      label: 'Cash posture',
      value: budgetReady ? `${budget.remaining >= 0 ? '+' : '-'}${fmt(Math.abs(budget.remaining))}` : 'Add budget',
      className: budgetReady ? (budget.remaining >= 0 ? 'pos' : 'neg') : 'gold',
      copy: budgetReady
        ? (budget.remaining >= 0
          ? `The plan leaves ${fmt(budget.remaining)} of monthly room after all current allocations.`
          : `The current plan is over by ${fmt(Math.abs(budget.remaining))} per month and needs a trim.`)
        : 'Set monthly income and allocations to generate a real cash-flow baseline.'
    },
    {
      label: 'Balance sheet',
      value: networthReady ? (networth.hasHistory ? `${networth.deltaFromHistory >= 0 ? '+' : '-'}${fmt(Math.abs(networth.deltaFromHistory))}` : 'No history') : 'Add accounts',
      className: networthReady ? (networth.hasHistory ? (networth.deltaFromHistory >= 0 ? 'pos' : 'neg') : 'gold') : 'gold',
      copy: networthReady
        ? (networth.hasHistory
          ? `${networth.liveLabel} are ${networth.deltaFromHistory >= 0 ? 'ahead of' : 'below'} ${networth.lastYear} by ${fmt(Math.abs(networth.deltaFromHistory))}.`
          : 'Current balances are loaded. Add a historical year to measure momentum.')
        : 'Add assets and liabilities so the dashboard can track net-worth momentum.'
    },
    {
      label: 'Tax posture',
      value: taxReady ? (displayedTaxBalance > 0 ? 'Balance due' : displayedTaxBalance < 0 ? 'Refund' : 'Even') : 'Estimate',
      className: taxReady ? (displayedTaxBalance <= 0 ? 'pos' : 'neg') : 'gold',
      copy: taxReady
        ? tax.summaryMessage
        : 'Use the tax planner to estimate withholding gaps and year-end moves.'
    },
    {
      label: 'Long horizon',
      value: retirementReady
        ? (retirement.futureGap <= 0 ? 'On track' : 'Shortfall')
        : scenarioReady
        ? (scenario.futureRemaining >= 0 ? 'Viable' : 'Tight')
        : goalsReady
        ? (goals.totalMonthlyGap <= 0 ? 'On pace' : 'Needs more')
        : 'Model it',
      className: retirementReady
        ? (retirement.futureGap <= 0 ? 'pos' : 'neg')
        : scenarioReady
        ? (scenario.futureRemaining >= 0 ? 'pos' : 'neg')
        : goalsReady
        ? (goals.totalMonthlyGap <= 0 ? 'pos' : 'neg')
        : 'gold',
      copy: retirementReady
        ? (retirement.futureGap <= 0
          ? `Current future-state plan reaches the ${fmt(retirement.target)} target by ${retirement.targetYear}.`
          : `You still need roughly ${fmt(retirement.requiredFutureMonthly)} per month after ${retirement.scenarioStartYear} to hit the target.`)
        : scenarioReady
        ? `The ${scenario.startYear} scenario changes monthly cash flow by ${scenario.deltaMonthlyNet >= 0 ? '+' : '-'}${fmt(Math.abs(scenario.deltaMonthlyNet))}.`
        : goalsReady
        ? (goals.totalMonthlyGap <= 0
          ? `${goals.onTrackCount} of ${goals.totalGoals} goals are currently on pace for their target month.`
          : `Active goals need ${fmt(goals.totalMonthlyGap)} more per month than the current contribution plan.`)
        : 'Model the next chapter to see whether the future plan improves or compresses cash flow.'
    }
  ];

  briefingEl.innerHTML = briefingItems.map(item => `
    <div class="overview-brief">
      <div class="overview-brief-label">${escapeHtml(item.label)}</div>
      <div class="overview-brief-value ${escapeAttr(item.className)}">${escapeHtml(item.value)}</div>
      <div class="overview-brief-copy">${escapeHtml(item.copy)}</div>
    </div>
  `).join('');

  const actions = [];
  if(!budgetReady) {
    actions.push({
      priority: 100,
      tone: 'info',
      title: 'Set the household baseline',
      copy: 'Enter monthly take-home pay and your key spending categories first. Everything else becomes more useful once cash flow is grounded.',
      ctaLabel: 'Open Budget',
      section: 'budget'
    });
  } else if(budget.remaining < 0) {
    actions.push({
      priority: 98,
      tone: 'danger',
      title: 'Close the monthly budget gap',
      copy: `The plan is running over by ${fmt(Math.abs(budget.remaining))} per month. Start with fixed costs and guilt-free spending before adding new goals.`,
      ctaLabel: 'Fix Budget',
      section: 'budget'
    });
  } else if(budget.remaining < budget.totalIncome * 0.05) {
    actions.push({
      priority: 82,
      tone: 'warn',
      title: 'Create a slightly bigger buffer',
      copy: `Only ${fmt(budget.remaining)} is left unassigned each month. A little more slack will make taxes, goals, and travel easier to absorb.`,
      ctaLabel: 'Tune Budget',
      section: 'budget'
    });
  }

  if(!taxReady) {
    actions.push({
      priority: 88,
      tone: 'info',
      title: 'Run the tax estimate',
      copy: 'Use the tax planner to turn this into a real year-end dashboard instead of a cash-only view.',
      ctaLabel: 'Open Taxes',
      section: 'taxes'
    });
  } else if(displayedTaxBalance > 1000) {
    actions.push({
      priority: 90,
      tone: tax.totalBalance === null ? 'warn' : 'danger',
      title: tax.totalBalance === null ? 'Plan for the federal tax gap' : 'Prepare for the projected tax payment',
      copy: tax.totalBalance === null
        ? `Federal estimate currently shows ${fmt(displayedTaxBalance)} due. California is still pending for this year, so keep extra room in reserve.`
        : `Current estimates show about ${fmt(displayedTaxBalance)} due. Consider adjusting withholding or earmarking monthly cash now.`,
      ctaLabel: 'Review Taxes',
      section: 'taxes'
    });
  }

  if(!networthReady) {
    actions.push({
      priority: 72,
      tone: 'info',
      title: 'Add the balance sheet',
      copy: 'A budget tells you what this month does. Net worth tells you whether that month is actually making you wealthier.',
      ctaLabel: 'Open Net Worth',
      section: 'networth'
    });
  }

  if(goalsReady && goals.totalMonthlyGap > 0) {
    actions.push({
      priority: 74,
      tone: 'warn',
      title: 'Increase goal funding',
      copy: `Current goal contributions are short by about ${fmt(goals.totalMonthlyGap)} per month. Tighten the budget or push a lower-priority date out.`,
      ctaLabel: 'Open Goals',
      section: 'goals'
    });
  } else if(!goalsReady && budgetReady) {
    actions.push({
      priority: 60,
      tone: 'info',
      title: 'Translate savings into named goals',
      copy: 'You already have a spending plan. Add the milestones you care about so monthly savings starts pointing at something concrete.',
      ctaLabel: 'Open Goals',
      section: 'goals'
    });
  }

  if(cashflowReady && cashflow.lowPoint < 0) {
    actions.push({
      priority: 86,
      tone: 'danger',
      title: 'Cash dips below zero during the month',
      copy: `The ${cashflow.monthKey} timeline falls to ${fmt(Math.abs(cashflow.lowPoint))} below zero${cashflow.lowPointDay ? ` around day ${cashflow.lowPointDay}` : ''}. Move due dates, hold more starting cash, or smooth large bills.`,
      ctaLabel: 'Open Calendar',
      section: 'cashflow'
    });
  } else if(!cashflowReady && budgetReady) {
    actions.push({
      priority: 57,
      tone: 'info',
      title: 'Map the month on a timeline',
      copy: 'Your budget shows totals, but not timing. Add paychecks and bills to the calendar so you can spot cash crunches before they hit.',
      ctaLabel: 'Open Calendar',
      section: 'cashflow'
    });
  }

  if(scenarioReady && scenario.futureRemaining < 0) {
    actions.push({
      priority: 78,
      tone: 'warn',
      title: 'Rework the future scenario',
      copy: `The ${scenario.startYear} plan still leaves a monthly shortfall of ${fmt(Math.abs(scenario.futureRemaining))}. Tighten assumptions before you commit to it.`,
      ctaLabel: 'Open Scenario',
      section: 'scenario'
    });
  }

  if(retirementReady && retirement.futureGap > 0) {
    actions.push({
      priority: 76,
      tone: 'warn',
      title: 'Increase retirement velocity',
      copy: `The future plan is short by ${fmt(retirement.futureGap)} at ${retirement.targetYear}. The current model needs roughly ${fmt(retirement.requiredFutureMonthly)} per month after ${retirement.scenarioStartYear}.`,
      ctaLabel: 'Open Retirement',
      section: 'retirement'
    });
  }

  if(vacationReady && vacation.ready && vacation.cashCost > 0 && vacation.coverageRatio < 1) {
    actions.push({
      priority: 58,
      tone: 'info',
      title: 'Close the travel-value gap',
      copy: `The portfolio's planning value is about ${fmt(Math.abs(vacation.valueGap))} below the entered cash estimate${vacation.destination ? ` for ${vacation.destination}` : ''}. Confirm live award inventory before transferring points.`,
      ctaLabel: 'Open Vacation',
      section: 'vacation'
    });
  }

  if(actions.length === 0) {
    actions.push({
      priority: 1,
      tone: 'success',
      title: 'No urgent corrections right now',
      copy: 'Cash flow, taxes, and long-range planning are all in a workable range. Keep this dashboard current and do a quick monthly review.',
      ctaLabel: 'Stay Here',
      section: 'overview'
    });
  }

  actionsEl.innerHTML = actions
    .sort((a, b) => b.priority - a.priority)
    .slice(0, 4)
    .map(action => `
      <div class="overview-action" data-tone="${escapeAttr(action.tone)}">
        <div class="overview-action-title">${escapeHtml(action.title)}</div>
        <div class="overview-action-copy">${escapeHtml(action.copy)}</div>
        <button class="btn btn-outline btn-sm" onclick="openSection('${escapeAttr(action.section)}')">${escapeHtml(action.ctaLabel)}</button>
      </div>
    `).join('');

  if(budgetReady) {
    budgetEl.innerHTML = `
      <div class="result-box">
        <div class="result-row"><span class="key">Planned Spend</span><span class="value">${fmt(budget.spent)}</span></div>
        <div class="result-row"><span class="key">Remaining / Cushion</span><span class="value" style="color:${budget.remaining >= 0 ? 'var(--green)' : 'var(--red)'}">${budget.remaining < 0 ? '-' : ''}${fmt(Math.abs(budget.remaining))}</span></div>
        <div class="result-row"><span class="key">Recurring Extra Income</span><span class="value">${fmt(budget.extraIncome || 0)}</span></div>
        ${budget.oneTimeIncome > 0 ? `<div class="result-row"><span class="key">One-Time Income Tracked</span><span class="value">${fmt(budget.oneTimeIncome)}</span></div>` : ''}
        <div class="result-row"><span class="key">Fixed Costs</span><span class="value">${budget.percentages.fixed}%</span></div>
        <div class="result-row"><span class="key">Invest + Save</span><span class="value">${budget.percentages.invest + budget.percentages.savings}%</span></div>
      </div>
      ${budget.oneTimeIncome > 0 ? `<div class="alert alert-info" style="margin-top:12px">One-time income is tracked separately and is not included in monthly take-home totals.</div>` : ''}
      ${budget.alerts.length ? `<div class="alert ${budget.alerts[0].cls}" style="margin-top:12px">${budget.alerts[0].msg}</div>` : '<div class="alert alert-info" style="margin-top:12px">Budget is within target ranges.</div>'}
    `;
  } else {
    budgetEl.innerHTML = '<div class="alert alert-info">Enter monthly income in Budget to populate this snapshot.</div>';
  }

  if(goalsReady) {
    goalsEl.innerHTML = `
      <div class="result-box">
        <div class="result-row"><span class="key">Goals On Track</span><span class="value">${goals.onTrackCount} / ${goals.totalGoals}</span></div>
        <div class="result-row"><span class="key">Planned / Month</span><span class="value">${fmt(goals.totalPlannedMonthly)}</span></div>
        <div class="result-row"><span class="key">Needed / Month</span><span class="value">${fmt(goals.totalRequiredMonthly)}</span></div>
        <div class="result-row"><span class="key">Next Due</span><span class="value">${escapeHtml(goals.nextDueLabel)}</span></div>
      </div>
      <div class="alert ${goals.totalMonthlyGap <= 0 ? 'alert-success' : 'alert-warn'}" style="margin-top:12px">
        ${goals.totalMonthlyGap <= 0
          ? `Goal funding pace covers the dated plan. ${goals.totalRemaining > 0 ? `${fmt(goals.totalRemaining)} still remains across all goals.` : 'All tracked goals are funded.'}`
          : `Need about ${fmt(goals.totalMonthlyGap)} more per month to keep every dated goal on pace.`}
      </div>
    `;
  } else {
    goalsEl.innerHTML = '<div class="alert alert-info">Add goals with target months to turn savings into an actual milestone plan.</div>';
  }

  if(networthReady) {
    networthEl.innerHTML = `
      <div class="result-box">
        <div class="result-row"><span class="key">Total Assets</span><span class="value" style="color:var(--green)">${fmt(networth.totalAssets)}</span></div>
        <div class="result-row"><span class="key">Total Liabilities</span><span class="value" style="color:var(--red)">${fmt(networth.totalLiabilities)}</span></div>
        <div class="result-row total"><span class="key">Current Net Worth</span><span class="value" style="color:${networth.netWorth >= 0 ? 'var(--green)' : 'var(--red)'}">${networth.netWorth < 0 ? '-' : ''}${fmt(Math.abs(networth.netWorth))}</span></div>
      </div>
      ${networth.hasHistory ? `<div class="alert ${networth.deltaFromHistory >= 0 ? 'alert-success' : 'alert-warn'}" style="margin-top:12px">${escapeHtml(networth.liveLabel)} vs ${escapeHtml(networth.lastYear)}: ${networth.deltaFromHistory < 0 ? '-' : '+'}${fmt(Math.abs(networth.deltaFromHistory))}</div>` : '<div class="alert alert-info" style="margin-top:12px">Add a historical snapshot to measure net-worth change.</div>'}
    `;
  } else {
    networthEl.innerHTML = '<div class="alert alert-info">Add assets and liabilities to see your net worth summary.</div>';
  }

  if(taxReady) {
    taxEl.innerHTML = `
      <div class="result-box">
        <div class="result-row"><span class="key">Filing Setup</span><span class="value">${tax.statusLabel} · ${tax.stateLabel}</span></div>
        <div class="result-row"><span class="key">Deduction Chosen</span><span class="value">${tax.deductionLabel}</span></div>
        <div class="result-row"><span class="key">${tax.federalBalance >= 0 ? 'Federal Due' : 'Federal Refund'}</span><span class="value" style="color:${tax.federalBalance >= 0 ? 'var(--red)' : 'var(--green)'}">${signedMoney(tax.federalBalance)}</span></div>
        <div class="result-row"><span class="key">${tax.stateBalance === null ? 'State Estimate' : (tax.stateBalance >= 0 ? 'State Due' : 'State Refund')}</span><span class="value" style="color:${tax.stateBalance === null ? 'var(--muted)' : (tax.stateBalance >= 0 ? 'var(--red)' : 'var(--green)')}">${tax.stateBalance === null ? 'Not available' : signedMoney(tax.stateBalance)}</span></div>
      </div>
      <div class="alert ${tax.totalBalance === null ? 'alert-info' : (tax.totalBalance > 0 ? 'alert-warn' : 'alert-success')}" style="margin-top:12px">${tax.summaryMessage}</div>
    `;
  } else {
    taxEl.innerHTML = '<div class="alert alert-info">Enter income in Tax Planner to estimate federal and state balances.</div>';
  }

  if(vacationReady) {
    vacationEl.innerHTML = `
      <div class="result-box">
        <div class="result-row"><span class="key">Programs Tracked</span><span class="value">${vacation.programCount}</span></div>
        <div class="result-row"><span class="key">Portfolio Planning Value</span><span class="value">~${fmt(vacation.totalValue)}</span></div>
        <div class="result-row"><span class="key">Destination</span><span class="value">${escapeHtml(vacation.destination || 'Not set')}</span></div>
        <div class="result-row"><span class="key">${vacation.cashCost > 0 ? 'Value Coverage' : 'Next Step'}</span><span class="value">${vacation.cashCost > 0 ? `${Math.round((vacation.coverageRatio || 0) * 100)}%` : 'Add a cash estimate'}</span></div>
      </div>
      <div class="alert alert-info" style="margin-top:12px">Point currencies stay separate. Use the editable dollar assumptions only as a planning comparison, then verify live awards with the program.</div>
    `;
  } else {
    vacationEl.innerHTML = '<div class="alert alert-info">Add your points balances or a destination to populate the travel snapshot.</div>';
  }

  if(scenarioReady) {
    scenarioEl.innerHTML = `
      <div class="result-box">
        <div class="result-row"><span class="key">Future Net Income</span><span class="value">${fmt(scenario.futureMonthlyNet)}</span></div>
        <div class="result-row"><span class="key">Monthly Delta</span><span class="value" style="color:${scenario.deltaMonthlyNet >= 0 ? 'var(--green)' : 'var(--red)'}">${scenario.deltaMonthlyNet < 0 ? '-' : '+'}${fmt(Math.abs(scenario.deltaMonthlyNet))}</span></div>
        <div class="result-row"><span class="key">Future Cushion</span><span class="value" style="color:${scenario.futureRemaining >= 0 ? 'var(--green)' : 'var(--red)'}">${scenario.futureRemaining < 0 ? '-' : ''}${fmt(Math.abs(scenario.futureRemaining))}</span></div>
        <div class="result-row"><span class="key">Start Year</span><span class="value">${scenario.startYear}</span></div>
      </div>
      <div class="alert ${scenario.futureRemaining >= 0 ? 'alert-success' : 'alert-warn'}" style="margin-top:12px">${scenario.futureRemaining >= 0 ? (scenario.deltaRemaining >= 0 ? `Projected monthly slack improves by ${fmt(Math.abs(scenario.deltaRemaining))}.` : `Future plan stays positive, but monthly slack falls by ${fmt(Math.abs(scenario.deltaRemaining))}.`) : 'Projected future plan still runs tight. Trim spending or raise income further.'}</div>
    `;
  } else {
    scenarioEl.innerHTML = '<div class="alert alert-info">Add future assumptions in Scenario to compare your next chapter against today.</div>';
  }

  if(retirementReady) {
    retirementEl.innerHTML = `
      <div class="result-box">
        <div class="result-row"><span class="key">Target Year</span><span class="value">${retirement.targetYear}</span></div>
        <div class="result-row"><span class="key">Current Plan @ ${retirement.targetYear}</span><span class="value">${fmt(retirement.currentProjection)}</span></div>
        <div class="result-row"><span class="key">Future Plan @ ${retirement.targetYear}</span><span class="value">${fmt(retirement.futureProjection)}</span></div>
        <div class="result-row"><span class="key">Gap to Target</span><span class="value" style="color:${retirement.futureGap <= 0 ? 'var(--green)' : 'var(--red)'}">${retirement.futureGap <= 0 ? 'On Track' : fmt(retirement.futureGap)}</span></div>
      </div>
      <div class="alert ${retirement.futureGap <= 0 ? 'alert-success' : 'alert-warn'}" style="margin-top:12px">${retirement.futureGap <= 0 ? `Future plan reaches the ${fmt(retirement.target)} target.` : `Need about ${fmt(retirement.requiredFutureMonthly)} / month after ${retirement.scenarioStartYear} to hit target.`}</div>
    `;
  } else {
    retirementEl.innerHTML = '<div class="alert alert-info">Retirement projections appear here after the planner initializes.</div>';
  }
}

// ============================================================
// BUDGET
// ============================================================
function addExpense(cat) {
  const names = { fixed:'Rent/Mortgage', invest:'401(k)', savings:'Emergency Fund', fun:'Dining Out' };
  state.budget[cat].push({ name: names[cat], amount: '' });
  renderBudgetCategory(cat);
  calcBudget();
}

function addIncomeItem() {
  state.income.additional.push({ name: 'Other Income', amount: 0, cadence: 'monthly' });
  renderAdditionalIncome();
  calcBudget();
}

function renderAdditionalIncome() {
  const container = document.getElementById('additionalIncomeItems');
  if(!container) return;
  container.innerHTML = state.income.additional.map((item, i) => `
    <div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;flex-wrap:wrap;">
      <input type="text" value="${escapeAttr(item.name || '')}" placeholder="e.g. Side Job / Dividends / HYSA Interest" style="flex:1.5;min-width:180px"
        onchange="state.income.additional[${i}].name=this.value">
      <select style="flex:0.8;min-width:120px" onchange="state.income.additional[${i}].cadence=this.value;calcBudget()">
        <option value="monthly"${item.cadence !== 'one-time' ? ' selected' : ''}>Monthly</option>
        <option value="one-time"${item.cadence === 'one-time' ? ' selected' : ''}>One-Time</option>
      </select>
      <input type="number" value="${item.amount}" placeholder="$0" style="flex:1;min-width:120px"
        oninput="state.income.additional[${i}].amount=parseFloat(this.value)||0;calcBudget()">
      <button class="btn btn-danger btn-sm" onclick="state.income.additional.splice(${i},1);renderAdditionalIncome();calcBudget()">✕</button>
    </div>
  `).join('');
}

function renderBudgetCategory(cat) {
  const container = document.getElementById(cat + 'Items');
  if(!container) return;
  container.innerHTML = state.budget[cat].map((item, i) => `
    <div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;">
      <input type="text" value="${escapeAttr(item.name || '')}" placeholder="Description" style="flex:1.5"
        onchange="state.budget['${cat}'][${i}].name=this.value">
      <input type="number" value="${item.amount}" placeholder="$0" style="flex:1"
        oninput="state.budget['${cat}'][${i}].amount=parseFloat(this.value)||0;calcBudget()">
      <button class="btn btn-danger btn-sm" onclick="state.budget['${cat}'].splice(${i},1);renderBudgetCategory('${cat}');calcBudget()">✕</button>
    </div>
  `).join('');
}

function calcBudget() {
  const i1 = parseFloat(document.getElementById('income1').value) || 0;
  const i2 = parseFloat(document.getElementById('income2').value) || 0;
  const extraIncome = state.income.additional
    .filter((item) => item.cadence !== 'one-time')
    .reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);
  const oneTimeIncome = state.income.additional
    .filter((item) => item.cadence === 'one-time')
    .reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);
  const total = i1 + i2 + extraIncome;
  document.getElementById('extraIncomeTotal').textContent = fmt(extraIncome);
  document.getElementById('oneTimeIncomeTotal').textContent = fmt(oneTimeIncome);
  document.getElementById('totalIncome').textContent = fmt(total);

  const cats = ['fixed','invest','savings','fun'];
  const colors = { fixed: 'blue', invest: 'green', savings: 'gold', fun: 'red' };
  const targets = {
    fixed: {min:50,max:60}, invest:{min:10,max:100}, savings:{min:5,max:10}, fun:{min:20,max:35}
  };
  const totals = {};

  cats.forEach(cat => {
    const t = state.budget[cat].reduce((s,i) => s+(parseFloat(i.amount)||0), 0);
    totals[cat] = t;
    const p = pct(t, total);
    document.getElementById(cat+'Total').textContent = fmt(t);
    document.getElementById(cat+'Pct').textContent = p + '%';
    document.getElementById(cat+'Bar').style.width = Math.min(p, 100) + '%';
  });

  // Summary stats
  const spent = Object.values(totals).reduce((a,b)=>a+b,0);
  const remaining = total - spent;
  const statsEl = document.getElementById('budgetStats');
  if(total > 0) {
    statsEl.innerHTML = cats.map(cat => {
      const p = pct(totals[cat],total);
      const tgt = targets[cat];
      const ok = p >= tgt.min && p <= tgt.max;
      const over = p > tgt.max;
      const statusClass = ok ? 'tag-green' : over ? 'tag-red' : 'tag-gold';
      const statusText = ok ? 'On Track' : over ? 'Over' : 'Under';
      return `<div class="stat">
        <div class="lbl">${cat.charAt(0).toUpperCase()+cat.slice(1)}</div>
        <div class="val" style="color:var(--${colors[cat]});font-size:1.1rem">${p}%</div>
        <div style="margin-top:6px"><span class="tag ${statusClass}">${statusText}</span></div>
        <div style="font-size:0.73rem;color:var(--muted);margin-top:4px">Target: ${tgt.min}–${tgt.max>50?'≥':tgt.max}%</div>
      </div>`;
    }).join('');
  } else {
    statsEl.innerHTML = '<div style="color:var(--muted);font-size:0.85rem">Enter your income to see budget breakdown.</div>';
  }

  // Alerts
  const alertsEl = document.getElementById('budgetAlerts');
  let alerts = [];
  if(total > 0) {
    const fp = pct(totals.fixed,total);
    const ip = pct(totals.invest,total);
    const sp = pct(totals.savings,total);
    const fnp = pct(totals.fun,total);
    if(fp > 60) alerts.push({cls:'alert-danger', msg:'⚠️ Fixed costs exceed 60%. Ramit warns this leaves you with little room to invest and enjoy life. Consider reducing housing or subscription costs.'});
    if(ip < 10) alerts.push({cls:'alert-warn', msg:'📈 You\'re investing less than 10%. Ramit says this is the #1 lever for wealth. Automate contributions first!'});
    if(spent > total) alerts.push({cls:'alert-danger', msg:`🚨 You're overspending by ${fmt(spent-total)}/month. Cut expenses or increase income.`});
    if(remaining > 0 && remaining < total*0.05) alerts.push({cls:'alert-warn', msg:'Your allocations account for almost all income. Make sure you have a buffer.'});
    if(spent <= total && ip >= 10 && fp <= 60) alerts.push({cls:'alert-success', msg:'✅ Great job! Your spending plan is within Ramit\'s recommended ranges. Automate everything and live your rich life.'});
  }
  alertsEl.innerHTML = alerts.map(a => `<div class="alert ${a.cls}">${a.msg}</div>`).join('');

  state.overview.budget = {
    baseIncome: i1 + i2,
    extraIncome,
    oneTimeIncome,
    totalIncome: total,
    spent,
    remaining,
    totals,
    percentages: {
      fixed: pct(totals.fixed, total),
      invest: pct(totals.invest, total),
      savings: pct(totals.savings, total),
      fun: pct(totals.fun, total)
    },
    alerts
  };
  renderOverview();
  app.calcGoals();
  app.calcScenario();
  schedulePersistence();
}

// ============================================================
// CASH FLOW CALENDAR
// ============================================================
function addCashflowEvent() {
  state.cashflow.events.push(normalizeCashflowItem({
    name: `Event ${state.cashflow.events.length + 1}`,
    flow: 'outflow',
    cadence: 'monthly',
    day: 1
  }, `Event ${state.cashflow.events.length + 1}`));
  renderCashflowEvents();
  calcCashflow();
}

function renderCashflowEvents() {
  const container = document.getElementById('cashflowEvents');
  if(!container) return;

  if(!state.cashflow.events.length) {
    container.innerHTML = '<div class="alert alert-info">No recurring events yet. Add paychecks, bills, transfers, or one-time hits.</div>';
    return;
  }

  container.innerHTML = state.cashflow.events.map((event, index) => `
    <div class="cashflow-event">
      <div class="cashflow-event-grid">
        <div class="cashflow-field cashflow-field-name">
          <label>Event</label>
          <input type="text" value="${escapeAttr(event.name)}" placeholder="Payroll / rent / insurance"
            onchange="state.cashflow.events[${index}].name=this.value;calcCashflow()">
        </div>
        <div class="cashflow-field">
          <label>Flow</label>
          <select onchange="state.cashflow.events[${index}].flow=this.value;calcCashflow()">
            <option value="inflow"${event.flow === 'inflow' ? ' selected' : ''}>Inflow</option>
            <option value="outflow"${event.flow === 'outflow' ? ' selected' : ''}>Outflow</option>
          </select>
        </div>
        <div class="cashflow-field">
          <label>Amount ($)</label>
          <input type="number" value="${event.amount}" placeholder="2500"
            oninput="state.cashflow.events[${index}].amount=Math.max(0,parseFloat(this.value)||0);calcCashflow()">
        </div>
        <div class="cashflow-field">
          <label>Day</label>
          <input type="number" value="${event.day}" min="1" max="31"
            oninput="state.cashflow.events[${index}].day=Math.min(31,Math.max(1,Math.round(parseFloat(this.value)||1)));calcCashflow()">
        </div>
        <div class="cashflow-field">
          <label>Cadence</label>
          <select onchange="state.cashflow.events[${index}].cadence=this.value;calcCashflow()">
            <option value="monthly"${event.cadence === 'monthly' ? ' selected' : ''}>Monthly</option>
            <option value="quarterly"${event.cadence === 'quarterly' ? ' selected' : ''}>Quarterly</option>
            <option value="annual"${event.cadence === 'annual' ? ' selected' : ''}>Annual</option>
            <option value="one-time"${event.cadence === 'one-time' ? ' selected' : ''}>One-Time</option>
          </select>
        </div>
        <div class="cashflow-field">
          <label>Anchor Month</label>
          <input type="month" value="${escapeAttr(event.anchorMonth || '')}"
            onchange="state.cashflow.events[${index}].anchorMonth=this.value;calcCashflow()">
        </div>
        <div class="cashflow-field cashflow-actions">
          <label>&nbsp;</label>
          <button class="btn btn-danger btn-sm" onclick="state.cashflow.events.splice(${index},1);renderCashflowEvents();calcCashflow()">✕</button>
        </div>
      </div>
    </div>
  `).join('');
}

function calcCashflow() {
  const monthInput = document.getElementById('cashflowMonth');
  const startingCashInput = document.getElementById('cashflowStartingCash');
  const summaryEl = document.getElementById('cashflowSummary');
  const timelineEl = document.getElementById('cashflowTimeline');
  if(!monthInput || !startingCashInput || !summaryEl || !timelineEl) return;

  if(!monthInput.value) {
    monthInput.value = new Date().toISOString().slice(0, 7);
  }

  const monthKey = monthInput.value;
  const startingCash = parseFloat(startingCashInput.value) || 0;

  if(!state.cashflow.events.length) {
    state.cashflow.summary = null;
    state.overview.cashflow = null;
    summaryEl.innerHTML = '<div class="alert alert-info">Add recurring events below to see inflows, outflows, and your lowest cash point for the selected month.</div>';
    timelineEl.innerHTML = '<div class="alert alert-info">Your sorted monthly event timeline will appear here.</div>';
    renderOverview();
    schedulePersistence();
    return;
  }

  const summary = summarizeCashflowMonth(state.cashflow.events, monthKey, startingCash);
  state.cashflow.summary = {
    ...summary,
    monthKey
  };
  state.overview.cashflow = {
    ready: true,
    monthKey,
    eventCount: summary.rows.length,
    totalInflows: summary.totalInflows,
    totalOutflows: summary.totalOutflows,
    netFlow: summary.netFlow,
    endingCash: summary.endingCash,
    lowPoint: summary.lowPoint,
    lowPointDay: summary.lowPointDay
  };
  renderOverview();

  summaryEl.innerHTML = `
    <div class="grid-4" style="margin-bottom:16px">
      <div class="stat"><div class="lbl">Starting Cash</div><div class="val ${startingCash >= 0 ? 'pos' : 'neg'}">${startingCash >= 0 ? '' : '-'}${fmt(Math.abs(startingCash))}</div></div>
      <div class="stat"><div class="lbl">Inflows</div><div class="val pos">${fmt(summary.totalInflows)}</div></div>
      <div class="stat"><div class="lbl">Outflows</div><div class="val neg">${fmt(summary.totalOutflows)}</div></div>
      <div class="stat"><div class="lbl">Ending Cash</div><div class="val ${summary.endingCash >= 0 ? 'pos' : 'neg'}">${summary.endingCash >= 0 ? '' : '-'}${fmt(Math.abs(summary.endingCash))}</div></div>
    </div>
    <div class="result-box">
      <div class="result-row"><span class="key">Net Flow</span><span class="value" style="color:${summary.netFlow >= 0 ? 'var(--green)' : 'var(--red)'}">${summary.netFlow >= 0 ? '+' : '-'}${fmt(Math.abs(summary.netFlow))}</span></div>
      <div class="result-row"><span class="key">Scheduled Events</span><span class="value">${summary.rows.length}</span></div>
      <div class="result-row"><span class="key">Lowest Point</span><span class="value" style="color:${summary.lowPoint >= 0 ? 'var(--green)' : 'var(--red)'}">${summary.lowPoint >= 0 ? '' : '-'}${fmt(Math.abs(summary.lowPoint))}</span></div>
      <div class="result-row"><span class="key">Lowest Point Day</span><span class="value">${summary.lowPointDay === null ? 'Starting balance' : `Day ${summary.lowPointDay}`}</span></div>
    </div>
    <div class="alert ${summary.lowPoint < 0 ? 'alert-danger' : (summary.netFlow < 0 ? 'alert-warn' : 'alert-success')}" style="margin-top:16px">
      ${summary.lowPoint < 0
        ? `This month dips below zero${summary.lowPointDay === null ? ' immediately from the starting balance' : ` around day ${summary.lowPointDay}`}. Shift timing, increase the starting buffer, or smooth the largest bills.`
        : summary.netFlow < 0
        ? `You stay above zero, but the month still burns ${fmt(Math.abs(summary.netFlow))} overall.`
        : `The month stays positive and ends about ${fmt(summary.endingCash)} higher than it started.`}
    </div>
  `;

  if(!summary.rows.length) {
    timelineEl.innerHTML = '<div class="alert alert-info">No events land in the selected month. Change the month or adjust event cadences.</div>';
    schedulePersistence();
    return;
  }

  timelineEl.innerHTML = `
    <div class="cashflow-timeline">
      ${summary.rows.map((row) => `
        <div class="cashflow-row">
          <div class="cashflow-day">Day ${row.day}</div>
          <div class="cashflow-body">
            <div class="cashflow-name">${escapeHtml(row.name)}</div>
            <div class="cashflow-sub">${row.flow === 'inflow' ? 'Inflow' : 'Outflow'} · ${escapeHtml(row.cadence)}</div>
          </div>
          <div class="cashflow-amount ${row.signedAmount >= 0 ? 'pos' : 'neg'}">${row.signedAmount >= 0 ? '+' : '-'}${fmt(Math.abs(row.amount))}</div>
          <div class="cashflow-running ${row.runningBalance >= 0 ? 'pos' : 'neg'}">Run: ${row.runningBalance >= 0 ? '' : '-'}${fmt(Math.abs(row.runningBalance))}</div>
        </div>
      `).join('')}
    </div>
  `;

  schedulePersistence();
}

// ============================================================
// NET WORTH
// ============================================================
const assetCategories = ['Checking/Savings','Investment Account','Retirement (401k/IRA)','Real Estate','Vehicle','Business','Crypto','Other'];
const liabilityCategories = ['Mortgage','Car Loan','Student Loan','Credit Card','Personal Loan','Medical Debt','Other'];

function renderNWChart(liveAssets, liveLiabilities, liveNW) {
  const canvas = document.getElementById('nwChart');
  const fallbackEl = document.getElementById('nwChartFallback');
  if (!canvas) return;

  const history = nwHistory.slice();
  const lastRow = history[history.length - 1];
  const liveDiffersFromLast = !lastRow
    || lastRow.assets !== liveAssets
    || lastRow.liabilities !== liveLiabilities
    || lastRow.nw !== liveNW;
  if(liveDiffersFromLast) {
    history.push({
      year: 'Live \u25cf',
      assets: liveAssets,
      liabilities: liveLiabilities,
      nw: liveNW
    });
  }

  const labels    = history.map(d => d.year);
  const aData     = history.map(d => d.assets);
  const lData     = history.map(d => d.liabilities);
  const nwData    = history.map(d => d.nw);

  if (nwChartInstance) { nwChartInstance.destroy(); nwChartInstance = null; }
  if(fallbackEl) {
    fallbackEl.style.display = 'none';
    fallbackEl.textContent = '';
  }
  canvas.style.display = 'block';

  if(typeof window.Chart === 'undefined') {
    const ctx = canvas.getContext('2d');
    if(ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    canvas.style.display = 'none';
    if(fallbackEl) {
      fallbackEl.style.display = 'grid';
      fallbackEl.textContent = 'Chart.js is unavailable in this session. The year-over-year net worth summary below still updates.';
    }
    renderNWYoY(history);
    return;
  }

  canvas.style.height = '320px';

  const ctx = canvas.getContext('2d');
  nwChartInstance = new window.Chart(ctx, {
    data: {
      labels,
      datasets: [
        {
          type: 'bar',
          label: 'Assets',
          data: aData,
          backgroundColor: 'rgba(62,207,142,0.55)',
          borderColor: 'rgba(62,207,142,0.9)',
          borderWidth: 1.5,
          borderRadius: 6,
          order: 2,
        },
        {
          type: 'bar',
          label: 'Liabilities',
          data: lData,
          backgroundColor: 'rgba(247,91,91,0.50)',
          borderColor: 'rgba(247,91,91,0.85)',
          borderWidth: 1.5,
          borderRadius: 6,
          order: 2,
        },
        {
          type: 'line',
          label: 'Net Worth',
          data: nwData,
          borderColor: '#c9a84c',
          backgroundColor: (context) => {
            const chart = context.chart;
            const {ctx: c, chartArea} = chart;
            if (!chartArea) return 'rgba(201,168,76,0.05)';
            const gradient = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
            gradient.addColorStop(0,   'rgba(201,168,76,0.18)');
            gradient.addColorStop(0.6, 'rgba(201,168,76,0.04)');
            gradient.addColorStop(1,   'rgba(201,168,76,0.0)');
            return gradient;
          },
          borderWidth: 3,
          pointBackgroundColor: nwData.map(v => v >= 0 ? '#c9a84c' : '#f75b5b'),
          pointBorderColor: '#1a1e2a',
          pointBorderWidth: 2,
          pointRadius: 7,
          pointHoverRadius: 9,
          fill: 'origin',
          tension: 0.3,
          order: 1,
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#12151f',
          borderColor: '#2a2f42',
          borderWidth: 1,
          titleColor: '#e8eaf0',
          titleFont: { family: chartFontSans, size: 12, weight: '600' },
          bodyColor: '#9ca3af',
          bodyFont: { family: chartFontMono, size: 12 },
          padding: 14,
          callbacks: {
            title: items => items[0].label.replace(' \u25cf', ' (live)'),
            label: item => {
              const sign = item.raw < 0 ? '-' : '';
              const abs  = Math.abs(item.raw);
              const str  = abs >= 1000000
                ? sign + '$' + (abs/1000000).toFixed(2) + 'M'
                : sign + '$' + abs.toLocaleString('en-US', {maximumFractionDigits: 0});
              return '  ' + item.dataset.label + ':  ' + str;
            }
          }
        },
        annotation: {
          annotations: {
            zeroLine: {
              type: 'line',
              yMin: 0,
              yMax: 0,
              borderColor: 'rgba(255,255,255,0.12)',
              borderWidth: 1,
              borderDash: [5, 4],
            }
          }
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false },
          ticks: { color: '#6b7280', font: { family: chartFontSans, size: 11 } }
        },
        y: {
          grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false },
          ticks: {
            color: '#6b7280',
            font: { family: chartFontMono, size: 11 },
            callback: v => {
              const sign = v < 0 ? '-' : '';
              const abs  = Math.abs(v);
              return abs >= 1000000
                ? sign + '$' + (abs/1000000).toFixed(1) + 'M'
                : sign + '$' + (abs/1000).toFixed(0) + 'K';
            }
          }
        }
      }
    }
  });

  // Render year-over-year delta chips below chart
  renderNWYoY(history);
}

// ---- Edit History Modal ----
function openEditHistory() { renderEditHistoryModal(); }

function renderEditHistoryModal() {
  const rows = nwHistory.map((d, i) => `
    <tr>
      <td style="padding:4px 6px"><input type="text" value="${escapeAttr(d.year || '')}" style="width:68px;font-size:0.8rem;padding:3px 5px" onchange="nwHistory[${i}].year=this.value"></td>
      <td style="padding:4px 6px"><input type="number" value="${d.assets.toFixed(0)}" style="width:105px;font-size:0.8rem;padding:3px 5px"
        oninput="nwHistory[${i}].assets=parseFloat(this.value)||0;nwHistory[${i}].nw=nwHistory[${i}].assets-nwHistory[${i}].liabilities;refreshHistNW(${i})"></td>
      <td style="padding:4px 6px"><input type="number" value="${d.liabilities.toFixed(0)}" style="width:105px;font-size:0.8rem;padding:3px 5px"
        oninput="nwHistory[${i}].liabilities=parseFloat(this.value)||0;nwHistory[${i}].nw=nwHistory[${i}].assets-nwHistory[${i}].liabilities;refreshHistNW(${i})"></td>
      <td id="histNW${i}" style="padding:4px 8px;font-family:var(--font-mono);font-size:0.8rem;color:${d.nw>=0?'var(--green)':'var(--red)'}">
        ${d.nw<0?'-':''}$${Math.abs(d.nw).toLocaleString('en-US',{maximumFractionDigits:0})}
      </td>
      <td style="padding:4px 4px"><button class="btn btn-danger btn-sm" style="padding:3px 7px" onclick="nwHistory.splice(${i},1);renderEditHistoryModal()">✕</button></td>
    </tr>`).join('');
  showModal(`
    <h3 style="font-size:1rem;margin-bottom:12px;color:var(--gold)">✏️ Edit Net Worth History</h3>
    <p style="font-size:0.78rem;color:var(--muted);margin-bottom:14px">Edit year labels, assets, or liabilities. Net worth recalculates live. Changes apply when you save.</p>
    <div style="overflow-x:auto;margin-bottom:14px">
      <table style="width:100%;border-collapse:collapse">
        <thead><tr style="border-bottom:1px solid #252a38">
          <th style="padding:6px 8px;text-align:left;color:var(--muted);font-size:0.78rem">Year</th>
          <th style="padding:6px 8px;text-align:left;color:var(--muted);font-size:0.78rem">Total Assets ($)</th>
          <th style="padding:6px 8px;text-align:left;color:var(--muted);font-size:0.78rem">Total Liabilities ($)</th>
          <th style="padding:6px 8px;text-align:left;color:var(--muted);font-size:0.78rem">Net Worth</th>
          <th></th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <button class="btn btn-outline btn-sm" onclick="addHistoryRow()" style="margin-bottom:16px">+ Add Year</button>
    <div style="display:flex;gap:10px;justify-content:flex-end">
      <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
      <button class="btn btn-gold" onclick="closeModal();renderNW()">Save &amp; Update Chart</button>
    </div>
  `);
}

function refreshHistNW(i) {
  const el = document.getElementById('histNW'+i);
  if(!el) return;
  const v = nwHistory[i].nw;
  el.style.color = v >= 0 ? 'var(--green)' : 'var(--red)';
  el.textContent = (v<0?'-':'') + '$' + Math.abs(v).toLocaleString('en-US',{maximumFractionDigits:0});
}

function addHistoryRow() {
  nwHistory.push({ year: String(new Date().getFullYear()), assets: 0, liabilities: 0, nw: 0 });
  renderEditHistoryModal();
}

// ---- YoY chips ----
function renderNWYoY(history) {
  const el = document.getElementById('nwYoY');
  if (!el) return;
  const chips = [];
  for (let i = 1; i < history.length; i++) {
    const prev = history[i-1].nw;
    const curr = history[i].nw;
    const delta = curr - prev;
    const label = String(history[i].year || '').replace(' ●','');
    const sign  = delta >= 0 ? '+' : '';
    const color = delta >= 0 ? 'var(--green)' : 'var(--red)';
    const abs   = Math.abs(delta);
    const str   = abs >= 1000000
      ? sign + (delta < 0 ? '-' : '') + '$' + (abs/1000000).toFixed(2) + 'M'
      : sign + '$' + (delta >= 0 ? '' : '') + delta.toLocaleString('en-US',{maximumFractionDigits:0});
    chips.push(`<div style="background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:8px;padding:6px 12px;font-size:0.78rem;">
      <span style="color:var(--muted)">${escapeHtml(label)}: </span>
      <span style="color:${color};font-family:var(--font-mono);font-weight:600">${str}</span>
    </div>`);
  }
  el.innerHTML = chips.join('');
}

// ---- Net Worth CRUD ----

function addNW(type) {
  const cats = type === 'asset' ? assetCategories : liabilityCategories;
  showModal(`
    <h3 style="font-size:1rem;margin-bottom:16px;color:var(--gold)">Add ${type === 'asset' ? 'Asset' : 'Liability'}</h3>
    <div style="margin-bottom:12px">
      <label>Description</label>
      <input type="text" id="nwName" placeholder="${type==='asset'?'e.g. Chase Savings':'e.g. Student Loan'}">
    </div>
    <div style="margin-bottom:12px">
      <label>Category</label>
      <select id="nwCat">${cats.map(c=>`<option>${c}</option>`).join('')}</select>
    </div>
    <div style="margin-bottom:20px">
      <label>Value / Balance ($)</label>
      <input type="number" id="nwVal" placeholder="10000" min="0">
    </div>
    <div style="display:flex;gap:10px;justify-content:flex-end">
      <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
      <button class="btn btn-gold" onclick="saveNW('${type}')">Add</button>
    </div>
  `);
  setTimeout(() => document.getElementById('nwName').focus(), 50);
}

function editNW(type, idx) {
  const key  = type === 'asset' ? 'assets' : 'liabilities';
  const item = state.networth[key][idx];
  const cats = type === 'asset' ? assetCategories : liabilityCategories;
  showModal(`
    <h3 style="font-size:1rem;margin-bottom:16px;color:var(--gold)">Edit ${type === 'asset' ? 'Asset' : 'Liability'}</h3>
    <div style="margin-bottom:12px">
      <label>Description</label>
      <input type="text" id="nwName" value="${escapeAttr(item.name || '')}">
    </div>
    <div style="margin-bottom:12px">
      <label>Category</label>
      <select id="nwCat">${cats.map(c=>`<option${c===item.cat?' selected':''}>${c}</option>`).join('')}</select>
    </div>
    <div style="margin-bottom:20px">
      <label>Value / Balance ($)</label>
      <input type="number" id="nwVal" value="${item.val}" min="0">
    </div>
    <div style="display:flex;gap:10px;justify-content:flex-end">
      <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
      <button class="btn btn-gold" onclick="saveEditNW('${type}',${idx})">Save changes</button>
    </div>
  `);
  setTimeout(() => document.getElementById('nwVal').focus(), 50);
}

function saveNW(type) {
  const key  = type === 'asset' ? 'assets' : 'liabilities';
  const name = document.getElementById('nwName').value.trim() || 'Item';
  const cat  = document.getElementById('nwCat').value;
  const val  = parseFloat(document.getElementById('nwVal').value) || 0;
  state.networth[key].push({ name, cat, val });
  closeModal();
  renderNW();
}

function saveEditNW(type, idx) {
  const key  = type === 'asset' ? 'assets' : 'liabilities';
  const item = state.networth[key][idx];
  item.name  = document.getElementById('nwName').value.trim() || item.name;
  item.cat   = document.getElementById('nwCat').value;
  item.val   = parseFloat(document.getElementById('nwVal').value) || 0;
  closeModal();
  renderNW();
}

function removeNW(type, idx) {
  state.networth[type].splice(idx, 1);
  renderNW();
}

function renderNW() {
  const assets = state.networth.assets;
  const liabs  = state.networth.liabilities;
  const totalA = assets.reduce((s, i) => s + i.val, 0);
  const totalL = liabs.reduce((s, i)  => s + i.val, 0);
  const nw     = totalA - totalL;

  document.getElementById('totalAssets').textContent      = fmt(totalA);
  document.getElementById('totalLiabilities').textContent  = fmt(totalL);
  const nwEl = document.getElementById('netWorth');
  nwEl.textContent  = (nw < 0 ? '-' : '') + fmt(Math.abs(nw));
  nwEl.className    = 'val ' + (nw >= 0 ? 'pos' : 'neg');

  const actionBtns = (type, i) => `
    <td style="text-align:center;white-space:nowrap;padding:8px 6px">
      <button class="btn btn-outline btn-sm" style="padding:3px 10px;margin-right:3px;font-size:0.75rem"
        onclick="editNW('${type}',${i})">Edit</button>
      <button class="btn btn-danger btn-sm" style="padding:3px 8px;font-size:0.75rem"
        onclick="removeNW('${type === 'asset' ? 'assets' : 'liabilities'}',${i})">✕</button>
    </td>`;

  const assetRows = assets.length
    ? assets.map((a, i) => `<tr>
        <td>${escapeHtml(a.name)}</td>
        <td><span class="tag tag-green">${escapeHtml(a.cat)}</span></td>
        <td class="mono" style="color:var(--green);text-align:right">${fmt(a.val)}</td>
        ${actionBtns('asset', i)}
      </tr>`).join('')
      + `<tr style="background:rgba(62,207,142,0.05);border-top:1px solid rgba(62,207,142,0.2)">
          <td colspan="2" style="font-weight:600;padding:10px 12px">Total Assets</td>
          <td class="mono" style="color:var(--green);font-weight:700;text-align:right">${fmt(totalA)}</td>
          <td></td>
        </tr>`
    : '<tr><td colspan="4" style="color:var(--muted);text-align:center;padding:24px">No assets added yet</td></tr>';

  const liabRows = liabs.length
    ? liabs.map((l, i) => `<tr>
        <td>${escapeHtml(l.name)}</td>
        <td><span class="tag tag-red">${escapeHtml(l.cat)}</span></td>
        <td class="mono" style="color:var(--red);text-align:right">${fmt(l.val)}</td>
        ${actionBtns('liability', i)}
      </tr>`).join('')
      + `<tr style="background:rgba(247,91,91,0.05);border-top:1px solid rgba(247,91,91,0.2)">
          <td colspan="2" style="font-weight:600;padding:10px 12px">Total Liabilities</td>
          <td class="mono" style="color:var(--red);font-weight:700;text-align:right">${fmt(totalL)}</td>
          <td></td>
        </tr>`
    : '<tr><td colspan="4" style="color:var(--muted);text-align:center;padding:24px">No liabilities added yet</td></tr>';

  document.getElementById('assetTable').innerHTML    = assetRows;
  document.getElementById('liabilityTable').innerHTML = liabRows;

  const lastHistory = nwHistory[nwHistory.length - 1] || null;
  state.overview.networth = {
    totalAssets: totalA,
    totalLiabilities: totalL,
    netWorth: nw,
    hasHistory: Boolean(lastHistory),
    lastYear: lastHistory ? lastHistory.year : 'No prior snapshot',
    deltaFromHistory: lastHistory ? nw - lastHistory.nw : 0,
    liveLabel: 'Current balances'
  };
  renderOverview();
  app.calcRetirement();
  renderNWChart(totalA, totalL, nw);
  schedulePersistence();
}

Object.assign(app, {
  addCashflowEvent,
  addExpense,
  addHistoryRow,
  addIncomeItem,
  addNW,
  calcBudget,
  calcCashflow,
  editNW,
  openEditHistory,
  refreshHistNW,
  removeNW,
  renderAdditionalIncome,
  renderBudgetCategory,
  renderCashflowEvents,
  renderEditHistoryModal,
  renderNW,
  renderNWChart,
  renderNWYoY,
  renderOverview,
  saveEditNW,
  saveNW,
});
}
