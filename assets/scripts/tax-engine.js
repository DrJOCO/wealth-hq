(function(global) {
  function toNonNegativeNumber(value) {
    return Math.max(0, Number(value) || 0);
  }

  function getChildDependentCareRate(agi) {
    const safeAgi = toNonNegativeNumber(agi);
    if(safeAgi <= 15000) return 0.35;
    const reductionSteps = Math.ceil((safeAgi - 15000) / 2000);
    return Math.max(0.20, 0.35 - (reductionSteps * 0.01));
  }

  function isChildDependentCareCreditAllowed(status, mfsLivingApartException = false) {
    return status !== 'mfs' || Boolean(mfsLivingApartException);
  }

  function calculateChildDependentCareCredit({
    agi,
    expenses,
    qualifyingPeople,
    status,
    mfsLivingApartException = false
  }) {
    if(!isChildDependentCareCreditAllowed(status, mfsLivingApartException)) return 0;
    const people = Math.max(0, Math.floor(Number(qualifyingPeople) || 0));
    if(people === 0) return 0;
    const expenseLimit = people >= 2 ? 6000 : 3000;
    const eligibleExpenses = Math.min(toNonNegativeNumber(expenses), expenseLimit);
    return eligibleExpenses * getChildDependentCareRate(agi);
  }

  function calculateStudentLoanInterestDeduction({ status, eligibleInterest }) {
    if(status === 'mfs') return 0;
    return Math.min(2500, toNonNegativeNumber(eligibleInterest));
  }

  function calculateCapitalLossDeduction({ status, netCapitalLoss }) {
    const limit = status === 'mfs' ? 1500 : 3000;
    return Math.min(limit, toNonNegativeNumber(netCapitalLoss));
  }

  function calculateAdditionalMedicareTax({ status, myWages, spouseWages = 0 }) {
    const mine = toNonNegativeNumber(myWages);
    const spouse = toNonNegativeNumber(spouseWages);
    if(status === 'mfj') {
      return {
        myTax: Math.max(0, mine + spouse - 250000) * 0.009,
        spouseTax: 0,
        totalTax: Math.max(0, mine + spouse - 250000) * 0.009,
        threshold: 250000
      };
    }
    const threshold = status === 'mfs' ? 125000 : 200000;
    const myTax = Math.max(0, mine - threshold) * 0.009;
    const spouseTax = status === 'mfs' ? Math.max(0, spouse - threshold) * 0.009 : 0;
    return { myTax, spouseTax, totalTax: myTax + spouseTax, threshold };
  }

  function calculateDeductibleIraContribution({ contribution, confirmedDeductible = false }) {
    return confirmedDeductible ? toNonNegativeNumber(contribution) : 0;
  }

  function calculateCaliforniaExemptionCredits({
    status,
    personalCreditSingle,
    personalCreditJoint,
    dependentCredit,
    dependents,
    dependentClaimant
  }) {
    const personalSingle = toNonNegativeNumber(personalCreditSingle);
    const personalJoint = toNonNegativeNumber(personalCreditJoint);
    const perDependent = toNonNegativeNumber(dependentCredit);
    const count = Math.max(0, Math.floor(Number(dependents) || 0));
    if(status === 'mfj') {
      return {
        myCredit: personalJoint + (count * perDependent),
        spouseCredit: 0
      };
    }
    return {
      myCredit: personalSingle + (dependentClaimant === 'me' ? count * perDependent : 0),
      spouseCredit: status === 'mfs'
        ? personalSingle + (dependentClaimant === 'spouse' ? count * perDependent : 0)
        : 0
    };
  }

  function calculateCaliforniaMentalHealthTax(taxableIncome, threshold = 1000000, rate = 0.01) {
    return Math.max(0, toNonNegativeNumber(taxableIncome) - threshold) * rate;
  }

  global.WealthHQTaxEngine = {
    calculateAdditionalMedicareTax,
    calculateCaliforniaExemptionCredits,
    calculateCaliforniaMentalHealthTax,
    calculateCapitalLossDeduction,
    calculateChildDependentCareCredit,
    calculateDeductibleIraContribution,
    calculateStudentLoanInterestDeduction,
    getChildDependentCareRate,
    isChildDependentCareCreditAllowed
  };
})(typeof window !== 'undefined' ? window : globalThis);
