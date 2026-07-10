// Copy this file to data/local.js and replace the placeholders with your local-only values.
window.WEALTH_HQ_LOCAL_DATA = {
  pin: '',
  formDefaults: {
    income1: 0,
    income2: 0,
    scenarioStartYearOffset: 1,
    retirementBirthYear: 1990,
    retirementAge: 55,
    retirementTarget: 5000000,
    retirementReturn: 7,
    retirementInflation: 2.5
  },
  budget: {
    additionalIncome: [
      { name: 'Side Jobs', amount: 0, cadence: 'monthly' },
      { name: 'Stocks / Dividends', amount: 0, cadence: 'monthly' },
      { name: 'HYSA Interest', amount: 0, cadence: 'monthly' }
    ],
    fixed: [],
    invest: [],
    savings: [],
    fun: []
  },
  goals: {
    items: [
      { name: 'Emergency Fund', target: 15000, saved: 3000, monthly: 500, targetDate: '2026-12', priority: 'must' },
      { name: 'Home Down Payment', target: 80000, saved: 20000, monthly: 1500, targetDate: '2028-06', priority: 'important' }
    ]
  },
  cashflow: {
    events: [
      { name: 'Paycheck A', flow: 'inflow', amount: 4200, day: 1, cadence: 'monthly', anchorMonth: '' },
      { name: 'Paycheck B', flow: 'inflow', amount: 4200, day: 15, cadence: 'monthly', anchorMonth: '' },
      { name: 'Rent', flow: 'outflow', amount: 2600, day: 2, cadence: 'monthly', anchorMonth: '' },
      { name: 'Daycare', flow: 'outflow', amount: 1400, day: 5, cadence: 'monthly', anchorMonth: '' },
      { name: 'Car Insurance', flow: 'outflow', amount: 620, day: 20, cadence: 'quarterly', anchorMonth: '2026-03' },
      { name: 'Bonus', flow: 'inflow', amount: 12000, day: 10, cadence: 'one-time', anchorMonth: '2026-12' }
    ]
  },
  networth: {
    history: [],
    assets: [],
    liabilities: []
  }
};
