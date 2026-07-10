(function(global) {
  function clamp(n, min, max) {
    return Math.min(Math.max(n, min), max);
  }

  function calcBracketTax(income, brackets) {
    let tax = 0;
    let prev = 0;
    for(const [top, rate] of brackets) {
      if(income <= prev) break;
      tax += (Math.min(income, top) - prev) * rate;
      prev = top;
    }
    return tax;
  }

  function getMarginalRate(taxable, brackets) {
    for(const [top, rate] of brackets) {
      if(taxable <= top) return rate;
    }
    return brackets[brackets.length - 1][1];
  }

  function estimateAnnualGrossFromNet(monthlyNet, effectiveRate) {
    if(monthlyNet <= 0) return 0;
    const keepRate = Math.max(0.01, 1 - effectiveRate);
    return (monthlyNet * 12) / keepRate;
  }

  function monthsUntilTargetMonth(targetMonth, currentDate = new Date()) {
    const match = /^(\d{4})-(\d{2})$/.exec(String(targetMonth || '').trim());
    if(!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    if(month < 1 || month > 12) return null;
    return Math.max(0, ((year - currentDate.getFullYear()) * 12) + (month - (currentDate.getMonth() + 1)) + 1);
  }

  function summarizeFundingGoal(goal, currentDate = new Date()) {
    const target = Math.max(0, Number(goal?.target) || 0);
    const saved = Math.max(0, Number(goal?.saved) || 0);
    const monthly = Math.max(0, Number(goal?.monthly) || 0);
    const remaining = Math.max(0, target - saved);
    const monthsLeft = monthsUntilTargetMonth(goal?.targetDate || '', currentDate);
    const hasTargetDate = monthsLeft !== null;
    const requiredMonthly = !hasTargetDate
      ? remaining
      : monthsLeft > 0
      ? remaining / monthsLeft
      : remaining;
    const projectedBalance = !hasTargetDate ? saved : saved + (monthly * monthsLeft);
    const shortfallAtTarget = Math.max(0, target - projectedBalance);
    const monthlyGap = hasTargetDate ? (requiredMonthly - monthly) : null;

    let status = 'no_date';
    if(target === 0) status = 'not_configured';
    else if(remaining === 0) status = 'funded';
    else if(!hasTargetDate) status = 'no_date';
    else if(monthsLeft === 0) status = 'past_due';
    else if(shortfallAtTarget === 0) status = 'on_track';
    else if(monthly === 0) status = 'not_started';
    else status = 'behind';

    return {
      target,
      saved,
      monthly,
      remaining,
      monthsLeft,
      requiredMonthly,
      projectedBalance,
      shortfallAtTarget,
      monthlyGap,
      status
    };
  }

  function parseMonthKey(monthKey) {
    const match = /^(\d{4})-(\d{2})$/.exec(String(monthKey || '').trim());
    if(!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    if(month < 1 || month > 12) return null;
    return { year, month };
  }

  function getDaysInMonth(monthKey) {
    const parsed = parseMonthKey(monthKey);
    if(!parsed) return 31;
    return new Date(parsed.year, parsed.month, 0).getDate();
  }

  function eventOccursInMonth(event, monthKey) {
    const target = parseMonthKey(monthKey);
    if(!target) return false;
    const cadence = String(event?.cadence || 'monthly');
    if(cadence === 'monthly') return true;

    const anchor = parseMonthKey(event?.anchorMonth || '');
    if(!anchor) return false;
    const diffMonths = ((target.year - anchor.year) * 12) + (target.month - anchor.month);

    if(cadence === 'quarterly') return diffMonths >= 0 && diffMonths % 3 === 0;
    if(cadence === 'annual') return target.month === anchor.month;
    if(cadence === 'one-time') return diffMonths === 0;
    return false;
  }

  function expandCashflowEvents(events, monthKey) {
    const daysInMonth = getDaysInMonth(monthKey);
    return (Array.isArray(events) ? events : [])
      .filter((event) => eventOccursInMonth(event, monthKey))
      .map((event, index) => {
        const amount = Math.max(0, Number(event?.amount) || 0);
        const flow = event?.flow === 'inflow' ? 'inflow' : 'outflow';
        const day = clamp(Math.round(Number(event?.day) || 1), 1, daysInMonth);
        return {
          id: event?.id || `event-${index + 1}`,
          name: String(event?.name || `Event ${index + 1}`),
          amount,
          flow,
          day,
          signedAmount: flow === 'inflow' ? amount : -amount,
          cadence: String(event?.cadence || 'monthly'),
          anchorMonth: String(event?.anchorMonth || '')
        };
      })
      .sort((left, right) => {
        if(left.day !== right.day) return left.day - right.day;
        if(left.signedAmount !== right.signedAmount) return right.signedAmount - left.signedAmount;
        return left.name.localeCompare(right.name);
      });
  }

  function summarizeCashflowMonth(events, monthKey, startingCash = 0) {
    const rows = expandCashflowEvents(events, monthKey);
    let runningBalance = Number(startingCash) || 0;
    let lowPoint = runningBalance;
    let lowPointDay = null;
    let totalInflows = 0;
    let totalOutflows = 0;

    const timeline = rows.map((row) => {
      if(row.signedAmount >= 0) totalInflows += row.signedAmount;
      else totalOutflows += Math.abs(row.signedAmount);
      runningBalance += row.signedAmount;
      if(runningBalance < lowPoint) {
        lowPoint = runningBalance;
        lowPointDay = row.day;
      }
      return {
        ...row,
        runningBalance
      };
    });

    return {
      rows: timeline,
      totalInflows,
      totalOutflows,
      netFlow: totalInflows - totalOutflows,
      startingCash: Number(startingCash) || 0,
      endingCash: runningBalance,
      lowPoint,
      lowPointDay
    };
  }

  function estimateMarginalTaxEffect(amount, federalRate, stateRate = 0, treatment = 'deduction') {
    const baseAmount = Math.max(0, Number(amount) || 0);
    const combinedRate = Math.max(0, Number(federalRate) || 0) + Math.max(0, Number(stateRate) || 0);
    const taxChange = baseAmount * combinedRate;
    return {
      amount: baseAmount,
      combinedRate,
      taxChange: treatment === 'income' ? taxChange : -taxChange
    };
  }

  function splitBalancePerPaycheck(balanceDue, incomes, payPeriods) {
    const positiveBalance = Math.max(0, Number(balanceDue) || 0);
    const safeIncomes = Array.isArray(incomes) ? incomes.map((income) => Math.max(0, Number(income) || 0)) : [];
    const safePayPeriods = Array.isArray(payPeriods) ? payPeriods.map((periods) => Math.max(0, Number(periods) || 0)) : [];
    const totalIncome = safeIncomes.reduce((sum, income) => sum + income, 0) || 0.01;
    return safeIncomes.map((income, index) => {
      const periods = safePayPeriods[index] || 0;
      if(positiveBalance === 0 || periods === 0) return 0;
      return Math.ceil((positiveBalance * (income / totalIncome)) / periods);
    });
  }

  function projectRetirementBalance(startBalance, currentMonthly, futureMonthly, monthsUntilRetirement, monthsUntilSwitch, monthlyRate, startYear) {
    let balance = startBalance;
    const timeline = [];
    for(let month = 1; month <= monthsUntilRetirement; month++) {
      const contribution = month <= monthsUntilSwitch ? currentMonthly : futureMonthly;
      balance = balance * (1 + monthlyRate) + contribution;
      if(month % 12 === 0 || month === monthsUntilRetirement) {
        timeline.push({
          year: startYear + Math.ceil(month / 12),
          balance
        });
      }
    }
    return { balance, timeline };
  }

  function solveRequiredMonthly(startBalance, target, monthsUntilRetirement, monthlyRate, currentYear = new Date().getFullYear()) {
    const project = contribution => projectRetirementBalance(
      startBalance,
      contribution,
      contribution,
      monthsUntilRetirement,
      monthsUntilRetirement + 1,
      monthlyRate,
      currentYear
    ).balance;
    if(project(0) >= target) return 0;
    let low = 0;
    let high = 10000;
    while(project(high) < target && high < 250000) high *= 2;
    for(let i = 0; i < 40; i++) {
      const mid = (low + high) / 2;
      if(project(mid) >= target) high = mid;
      else low = mid;
    }
    return high;
  }

  function solveRequiredFutureMonthly(startBalance, target, currentMonthly, monthsUntilRetirement, monthsUntilSwitch, monthlyRate, currentYear = new Date().getFullYear()) {
    const project = contribution => projectRetirementBalance(
      startBalance,
      currentMonthly,
      contribution,
      monthsUntilRetirement,
      monthsUntilSwitch,
      monthlyRate,
      currentYear
    ).balance;
    if(project(0) >= target) return 0;
    let low = 0;
    let high = 10000;
    while(project(high) < target && high < 250000) high *= 2;
    for(let i = 0; i < 40; i++) {
      const mid = (low + high) / 2;
      if(project(mid) >= target) high = mid;
      else low = mid;
    }
    return high;
  }

  global.WealthHQCore = {
    clamp,
    calcBracketTax,
    estimateMarginalTaxEffect,
    eventOccursInMonth,
    expandCashflowEvents,
    getMarginalRate,
    estimateAnnualGrossFromNet,
    monthsUntilTargetMonth,
    projectRetirementBalance,
    splitBalancePerPaycheck,
    summarizeCashflowMonth,
    summarizeFundingGoal,
    solveRequiredMonthly,
    solveRequiredFutureMonthly
  };
})(typeof window !== 'undefined' ? window : globalThis);
