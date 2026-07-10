window.WEALTH_HQ_DEFAULTS = {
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
    fixed: [
      { name: 'Rent / Mortgage', amount: 0 },
      { name: 'Utilities', amount: 0 },
      { name: 'Insurance', amount: 0 },
      { name: 'Daycare', amount: 0 },
      { name: 'Debt Payments', amount: 0 },
      { name: 'Groceries', amount: 0 },
      { name: 'Subscriptions', amount: 0 }
    ],
    invest: [
      { name: 'Post-Tax Retirement Savings', amount: 0 },
      { name: 'Stocks', amount: 0 },
      { name: 'Other Investments', amount: 0 }
    ],
    savings: [
      { name: 'Vacations', amount: 0 },
      { name: 'Emergency Fund', amount: 0 },
      { name: 'House', amount: 0 }
    ],
    fun: [
      { name: 'Dining Out / Entertainment / Misc', amount: 0 }
    ]
  },
  goals: {
    items: []
  },
  cashflow: {
    events: [
      { name: 'Paycheck', flow: 'inflow', amount: 0, day: 1, cadence: 'monthly', anchorMonth: '' },
      { name: 'Rent / Mortgage', flow: 'outflow', amount: 0, day: 1, cadence: 'monthly', anchorMonth: '' },
      { name: 'Utilities', flow: 'outflow', amount: 0, day: 15, cadence: 'monthly', anchorMonth: '' }
    ]
  },
  networth: {
    history: [],
    assets: [],
    liabilities: []
  }
};
