(function(global) {
  const PROGRAM_CATALOG = [
    { name: 'Chase Ultimate Rewards', type: 'transferable', defaultValuePerPoint: 0.015 },
    { name: 'Amex Membership Rewards', type: 'transferable', defaultValuePerPoint: 0.012 },
    { name: 'Capital One Miles', type: 'transferable', defaultValuePerPoint: 0.010 },
    { name: 'Citi ThankYou Points', type: 'transferable', defaultValuePerPoint: 0.010 },
    { name: 'Bilt Rewards', type: 'transferable', defaultValuePerPoint: 0.0125 },
    { name: 'United MileagePlus', type: 'airline', defaultValuePerPoint: 0.010 },
    { name: 'Delta SkyMiles', type: 'airline', defaultValuePerPoint: 0.010 },
    { name: 'American AAdvantage', type: 'airline', defaultValuePerPoint: 0.010 },
    { name: 'Southwest Rapid Rewards', type: 'airline', defaultValuePerPoint: 0.010 },
    { name: 'Alaska Mileage Plan', type: 'airline', defaultValuePerPoint: 0.010 },
    { name: 'World of Hyatt', type: 'hotel', defaultValuePerPoint: 0.015 },
    { name: 'Marriott Bonvoy', type: 'hotel', defaultValuePerPoint: 0.006 },
    { name: 'Hilton Honors', type: 'hotel', defaultValuePerPoint: 0.005 },
    { name: 'IHG One Rewards', type: 'hotel', defaultValuePerPoint: 0.005 }
  ];

  function findProgram(name) {
    return PROGRAM_CATALOG.find((program) => program.name === name) || null;
  }

  function normalizePointsItem(item, fallbackName = 'Custom Program') {
    const program = findProgram(String(item?.name || ''));
    const providedValue = Number(item?.valuePerPoint);
    return {
      name: String(item?.name || fallbackName),
      bal: Math.max(0, Number(item?.bal) || 0),
      type: String(item?.type || program?.type || 'other'),
      valuePerPoint: Number.isFinite(providedValue) && providedValue >= 0
        ? providedValue
        : (program?.defaultValuePerPoint || 0.01)
    };
  }

  function summarizePortfolio(items) {
    const programs = (Array.isArray(items) ? items : []).map((item, index) =>
      normalizePointsItem(item, `Program ${index + 1}`)
    );
    const totalValue = programs.reduce((sum, item) => sum + (item.bal * item.valuePerPoint), 0);
    const byType = programs.reduce((result, item) => {
      result[item.type] = (result[item.type] || 0) + (item.bal * item.valuePerPoint);
      return result;
    }, {});
    return { programs, programCount: programs.length, totalValue, byType };
  }

  function comparePortfolioToCashCost(items, cashCost) {
    const portfolio = summarizePortfolio(items);
    const target = Math.max(0, Number(cashCost) || 0);
    if(target === 0) return { ...portfolio, ready: false, cashCost: 0, valueGap: null, coverageRatio: null };
    return {
      ...portfolio,
      ready: true,
      cashCost: target,
      valueGap: target - portfolio.totalValue,
      coverageRatio: portfolio.totalValue / target
    };
  }

  global.WealthHQTravelCore = {
    PROGRAM_CATALOG,
    comparePortfolioToCashCost,
    findProgram,
    normalizePointsItem,
    summarizePortfolio
  };
})(typeof window !== 'undefined' ? window : globalThis);
