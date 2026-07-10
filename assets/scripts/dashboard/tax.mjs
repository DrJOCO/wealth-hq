export function registerTax(app) {
  const {
    state,
    DEFAULT_TAX_YEAR,
    calcBracketTax,
    fmt,
    getCaliforniaYearData,
    getFederalYearData,
    getMarginalRate,
    getSaltCapLimit,
    renderOverview,
    schedulePersistence,
    signedMoney,
    taxEngine,
    updateTaxYearUi
  } = app;

  const {
    calculateAdditionalMedicareTax,
    calculateCaliforniaExemptionCredits,
    calculateCaliforniaMentalHealthTax,
    calculateCapitalLossDeduction,
    calculateChildDependentCareCredit,
    calculateDeductibleIraContribution,
    calculateStudentLoanInterestDeduction
  } = taxEngine;

// Deduction mode toggle
function setDeductionMode(mode) {
  app.deductionMode = mode;
  document.getElementById('btnItemized').className = mode==='itemized' ? 'btn btn-gold' : 'btn btn-outline';
  document.getElementById('btnStandard').className = mode==='standard' ? 'btn btn-gold' : 'btn btn-outline';
  document.getElementById('btnBoth').className = mode==='both' ? 'btn btn-gold' : 'btn btn-outline';
  document.getElementById('itemizedSection').style.display = (mode==='itemized'||mode==='both') ? 'block' : 'none';
  calcTaxes();
  schedulePersistence();
}

function getItemizedTotal(status, year, agi, stateCode) {
  const federalYearData = getFederalYearData(year);
  const propTax = parseFloat(document.getElementById('propTax').value) || 0;
  const stateTax = parseFloat(document.getElementById('stateTaxPaid').value) || 0;
  const mortInt = parseFloat(document.getElementById('mortgageInt').value) || 0;
  const mortPts = parseFloat(document.getElementById('mortgagePoints').value) || 0;
  const medExp = parseFloat(document.getElementById('medicalExp').value) || 0;
  const healthPrem = parseFloat(document.getElementById('healthPrem').value) || 0;
  const ltcPrem = parseFloat(document.getElementById('ltcPrem').value) || 0;
  const charityCash = parseFloat(document.getElementById('charityCash').value) || 0;
  const charityNC = parseFloat(document.getElementById('charityNonCash').value) || 0;
  const charityDAF = parseFloat(document.getElementById('charityDAF').value) || 0;
  const investInt = parseFloat(document.getElementById('investInt').value) || 0;
  const netInvestmentIncome = parseFloat(document.getElementById('netInvestmentIncome').value) || 0;
  const employeeExp = parseFloat(document.getElementById('employeeExp').value) || 0;

  const saltCap = getSaltCapLimit(status, agi, year);
  const salt = federalYearData.salt;
  const saltRaw = propTax + stateTax;
  const saltCapped = Math.min(saltRaw, saltCap);
  const saltDisallowed = Math.max(0, saltRaw - saltCap);

  // Medical: only amount exceeding 7.5% of AGI
  const medThreshold = agi * 0.075;
  const medDeductible = Math.max(0, medExp + healthPrem + ltcPrem - medThreshold);

  // Charity cap: 60% AGI for cash
  const charityTotal = Math.min(charityCash + charityNC + charityDAF, agi * 0.6);
  const mortgageTotal = mortInt + mortPts;
  const investmentInterestDeductible = Math.min(investInt, netInvestmentIncome);
  const employeeExpenseDeductible = Math.max(0, employeeExp - (agi * 0.02));

  const total = saltCapped + mortgageTotal + medDeductible + charityTotal + investmentInterestDeductible;
  const caTotal = saltRaw + mortgageTotal + medDeductible + charityTotal + investmentInterestDeductible + employeeExpenseDeductible;

  const stdDedForStatus = federalYearData[status].standardDeduction;
  const compareStdDed = status === 'mfs' ? stdDedForStatus * 2 : stdDedForStatus;
  const compareStdLabel = status === 'mfs' ? 'Combined Standard Deduction (MFS)' : `Standard Deduction (${status.toUpperCase()})`;
  const itemizedBetter = total > compareStdDed;
  const diff = Math.abs(total - compareStdDed);

  // Update preview
  const prev = document.getElementById('itemizedPreview');
  if(prev) prev.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:8px;">
      <span style="font-size:0.78rem;color:var(--muted);font-weight:600;text-transform:uppercase;letter-spacing:0.08em;">Line-by-Line Itemized Breakdown</span>
      <span class="tag ${itemizedBetter?'tag-green':'tag-red'}">${itemizedBetter?`✅ Itemizing saves ${fmt(diff)} more`:`⚠️ Standard deduction beats itemized by ${fmt(diff)}`}</span>
    </div>

    <div style="font-size:0.73rem;color:var(--gold);text-transform:uppercase;letter-spacing:0.08em;font-weight:700;padding:6px 0 4px;">🏠 Real Estate &amp; Home (SALT)</div>
    <div class="result-row"><span class="key">Property Tax</span><span class="value">${fmt(propTax)}</span></div>
    <div class="result-row"><span class="key">State &amp; Local Income Tax</span><span class="value">${fmt(stateTax)}</span></div>
    <div class="result-row" style="${saltDisallowed>0?'background:rgba(247,91,91,0.06);border-radius:6px;padding:8px 4px;':''}">
      <span class="key">SALT Total (${salt.phaseoutRate > 0 ? `capped at ${fmt(saltCap)} after AGI phaseout` : `capped at ${fmt(saltCap)}`}${status==='mfs'?' — MFS rule':' — other filing statuses'})</span>
      <span class="value">${fmt(saltCapped)} ${saltDisallowed>0?`<span style="font-size:0.72rem;color:var(--red);margin-left:6px">⚠️ ${fmt(saltDisallowed)} disallowed federally</span>`:''}</span>
    </div>
    ${stateCode==='CA' && saltDisallowed>0 ? `<div style="font-size:0.75rem;color:var(--blue);padding:4px 2px 8px;">✅ CA does NOT have a SALT cap — you deduct the full ${fmt(saltRaw)} on your CA return.</div>` : ''}
    <div class="result-row"><span class="key">Mortgage Interest</span><span class="value">${fmt(mortInt)}</span></div>
    ${mortPts>0?`<div class="result-row"><span class="key">Mortgage Points (origination)</span><span class="value">${fmt(mortPts)}</span></div>`:''}
    <div style="font-size:0.75rem;color:var(--muted);padding:4px 2px 8px;">PMI and home-office expenses are excluded from Schedule A in this estimate.</div>

    <div style="font-size:0.73rem;color:var(--gold);text-transform:uppercase;letter-spacing:0.08em;font-weight:700;padding:12px 0 4px;">🏥 Medical &amp; Dental</div>
    <div class="result-row">
      <span class="key">Unreimbursed Medical + Premiums + LTC<br><span style="color:var(--muted);font-size:0.72rem">Only amount exceeding 7.5% of AGI (${fmt(medThreshold)}) is deductible</span></span>
      <span class="value">${fmt(medDeductible)} ${medExp+healthPrem+ltcPrem>0&&medDeductible===0?`<span style="color:var(--muted);font-size:0.72rem">(below floor)</span>`:''}</span>
    </div>

    <div style="font-size:0.73rem;color:var(--gold);text-transform:uppercase;letter-spacing:0.08em;font-weight:700;padding:12px 0 4px;">🙏 Charitable Contributions</div>
    <div class="result-row"><span class="key">Cash + Non-Cash + DAF ${charityTotal<(charityCash+charityNC+charityDAF)?'<span style="font-size:0.72rem;color:var(--red)">(capped at 60% AGI)</span>':''}</span><span class="value">${fmt(charityTotal)}</span></div>

    ${investInt>0?`
    <div style="font-size:0.73rem;color:var(--gold);text-transform:uppercase;letter-spacing:0.08em;font-weight:700;padding:12px 0 4px;">💼 Investment</div>
    <div class="result-row"><span class="key">Investment Interest Allowed<br><span style="font-size:0.72rem;color:var(--muted)">Limited to entered net investment income</span></span><span class="value">${fmt(investmentInterestDeductible)}</span></div>
    `:''}
    ${stateCode==='CA' || employeeExp>0 ? `
    <div style="font-size:0.73rem;color:var(--gold);text-transform:uppercase;letter-spacing:0.08em;font-weight:700;padding:12px 0 4px;">🌴 California Adjustments</div>
    ${stateCode==='CA' ? `<div class="result-row"><span class="key">CA Itemized Deduction Estimate</span><span class="value">${fmt(caTotal)}</span></div>` : ''}
    ${employeeExp>0 ? `<div class="result-row"><span class="key">Unreimbursed Employee Expenses (CA estimate, after 2% AGI floor)</span><span class="value">${stateCode==='CA' ? fmt(employeeExpenseDeductible) : 'Ignored outside CA'}</span></div>` : ''}
    ` : ''}

    <hr style="border-color:var(--border);margin:12px 0;">
    <div class="result-row total"><span class="key">Total Itemized Deductions</span><span class="value">${fmt(total)}</span></div>
    <div class="result-row"><span class="key">${compareStdLabel}</span><span class="value">${fmt(compareStdDed)}</span></div>
    <div class="result-row"><span class="key">${itemizedBetter?'Additional savings from itemizing':'You lose by itemizing'}</span>
      <span class="value" style="color:${itemizedBetter?'var(--green)':'var(--red)'};">${itemizedBetter?'+':'-'}${fmt(diff)}</span>
    </div>
    ${status==='mfs'?`<div class="alert alert-warn" style="margin-top:12px;font-size:0.8rem">⚠️ <strong>MFS Itemized Rule:</strong> If you itemize, your spouse <em>must also itemize</em> on their separate return — even if their total is less than the standard deduction. This is a critical MFS rule. Your itemized deductions are split 50/50 between returns.</div>`:''}
  `;

  return { total, caTotal, saltCapped, saltRaw, saltDisallowed, mortgageTotal, medDeductible, charityTotal, investmentInterestDeductible, employeeExpenseDeductible };
}

function calcTaxes() {
  updateTaxYearUi();

  const year = parseInt(document.getElementById('taxYear').value, 10) || DEFAULT_TAX_YEAR;
  const status = document.getElementById('filingStatus').value;
  const stateCode = document.getElementById('stateSelect').value;
  const isCA = stateCode === 'CA';
  const federalYearData = getFederalYearData(year);
  const caYearData = getCaliforniaYearData(year);
  const hasCAEstimate = isCA && !!caYearData;
  const myGross = parseFloat(document.getElementById('myGross').value) || 0;
  const spouseGross = status === 'single' ? 0 : (parseFloat(document.getElementById('spouseGross').value) || 0);
  const myFedWH = parseFloat(document.getElementById('myFedWithheld').value) || 0;
  const spouseFedWH = status === 'single' ? 0 : (parseFloat(document.getElementById('spouseFedWithheld').value) || 0);
  const myStateWH = parseFloat(document.getElementById('myStateWithheld').value) || 0;
  const spouseStateWH = status === 'single' ? 0 : (parseFloat(document.getElementById('spouseStateWithheld').value) || 0);
  const myPP = parseFloat(document.getElementById('myPayPeriods').value) || 0;
  const spousePP = status === 'single' ? 0 : (parseFloat(document.getElementById('spousePayPeriods').value) || 0);
  const my401k = parseFloat(document.getElementById('my401k').value) || 0;
  const spouse401k = status === 'single' ? 0 : (parseFloat(document.getElementById('spouse401k').value) || 0);
  const myHSA = parseFloat(document.getElementById('myHSA').value) || 0;
  const requestedStudentLoanInterest = parseFloat(document.getElementById('mySLI').value) || 0;
  const mySLI = calculateStudentLoanInterestDeduction({ status, eligibleInterest: requestedStudentLoanInterest });
  const iraContrib = parseFloat(document.getElementById('iraContrib').value) || 0;
  const iraDeductibleConfirmed = document.getElementById('iraDeductibleConfirmed').value === 'yes';
  const iraDeduction = calculateDeductibleIraContribution({ contribution: iraContrib, confirmedDeductible: iraDeductibleConfirmed });
  const seDeduction = parseFloat(document.getElementById('seDeduction').value) || 0;
  const capitalLossDeduction = calculateCapitalLossDeduction({
    status,
    netCapitalLoss: parseFloat(document.getElementById('capLoss').value) || 0
  });
  const numChildren = parseInt(document.getElementById('numChildren').value) || 0;
  const dependentClaimant = status === 'single' ? 'me' : document.getElementById('dependentClaimant').value;
  const childCareExp = parseFloat(document.getElementById('childCareExp').value) || 0;
  const cdccMfsException = document.getElementById('cdccMfsException').value === 'yes';
  const extraStrategy401k = parseFloat(document.getElementById('taxStrategyExtra401k').value) || 0;
  const extraStrategyHSA = parseFloat(document.getElementById('taxStrategyExtraHSA').value) || 0;
  const extraStrategyIRA = parseFloat(document.getElementById('taxStrategyExtraIRA').value) || 0;
  const extraStrategyIncome = parseFloat(document.getElementById('taxStrategyExtraIncome').value) || 0;
  const strategyMonthsLeftInput = parseInt(document.getElementById('taxStrategyMonthsLeft').value, 10) || 0;

  document.getElementById('communityPropNote').style.display = status === 'mfs' && isCA ? 'block' : 'none';
  document.getElementById('spouseIncomeCard').style.display = status === 'single' ? 'none' : 'block';

  if(!myGross && !spouseGross) {
    document.getElementById('taxResults').innerHTML = '<div class="alert alert-info">Enter income figures above to calculate taxes.</div>';
    state.overview.tax = {
      ready: false,
      federalBalance: 0,
      stateBalance: null,
      totalBalance: null,
      balanceLabel: 'Tax Position',
      effectiveRate: null
    };
    renderOverview();
    app.calcScenario();
    return;
  }

  const brackets = federalYearData[status];
  const stdDed = brackets.standardDeduction;

  // Community property split
  let myTaxableBase, spouseTaxableBase;
  if(status === 'mfs' && isCA) {
    const half = (myGross + spouseGross) / 2;
    myTaxableBase = half;
    spouseTaxableBase = half;
  } else if(status === 'mfj') {
    myTaxableBase = myGross + spouseGross;
    spouseTaxableBase = 0;
  } else {
    myTaxableBase = myGross;
    spouseTaxableBase = spouseGross;
  }

  // Above-the-line deductions (MFS: split pre-tax contributions)
  const myPreTax = status === 'mfj'
    ? my401k + spouse401k + myHSA + mySLI + iraDeduction + seDeduction + capitalLossDeduction
    : my401k
      + (status === 'mfs' ? myHSA / 2 : myHSA)
      + mySLI
      + iraDeduction
      + seDeduction
      + (status === 'mfs' ? capitalLossDeduction / 2 : capitalLossDeduction);
  const spousePreTax = status === 'mfs'
    ? spouse401k + (myHSA / 2) + (capitalLossDeduction / 2)
    : 0;

  const myAGI = Math.max(0, myTaxableBase - myPreTax);
  const spouseAGI = Math.max(0, spouseTaxableBase - spousePreTax);

  // Use combined AGI as a MAGI proxy for the SALT cap phaseout worksheet preview.
  const itemizedFull = getItemizedTotal(status, year, myAGI + spouseAGI, stateCode);
  const myItemized = status === 'mfs' ? itemizedFull.total / 2 : itemizedFull.total;
  const spouseItemized = status === 'mfs' ? itemizedFull.total / 2 : 0;
  const myStdDed = stdDed;
  const spouseStdDed = status === 'mfs' ? stdDed : 0;

  const ctcPhaseoutThreshold = status === 'mfj' ? 400000 : 200000;
  const ctcPerChild = federalYearData.childTaxCredit;
  const ctcTotal = numChildren * ctcPerChild;
  const myCtcAGI = myAGI;
  const ctcPhaseout = Math.max(0, Math.ceil((myCtcAGI - ctcPhaseoutThreshold) / 1000)) * 50;
  const myCTC = dependentClaimant === 'me' ? Math.max(0, ctcTotal - ctcPhaseout) : 0;
  const spouseCTCPhaseout = Math.max(0, Math.ceil((spouseAGI - ctcPhaseoutThreshold) / 1000)) * 50;
  const spouseCTC = dependentClaimant === 'spouse' ? Math.max(0, ctcTotal - spouseCTCPhaseout) : 0;

  const cdccExpenses = Math.min(childCareExp, numChildren >= 2 ? 6000 : 3000);
  const cdccCredit = dependentClaimant === 'me'
    ? calculateChildDependentCareCredit({
      agi: myAGI,
      expenses: childCareExp,
      qualifyingPeople: numChildren,
      status,
      mfsLivingApartException: cdccMfsException
    })
    : 0;
  const spouseCdccCredit = dependentClaimant === 'spouse'
    ? calculateChildDependentCareCredit({
      agi: spouseAGI,
      expenses: childCareExp,
      qualifyingPeople: numChildren,
      status,
      mfsLivingApartException: cdccMfsException
    })
    : 0;

  const computeFederalScenario = (method) => {
    const useItemized = method === 'itemized';
    const myDed = useItemized ? myItemized : myStdDed;
    const spouseDed = status === 'mfj' ? 0 : (useItemized ? spouseItemized : spouseStdDed);
    const myTaxable = Math.max(0, myAGI - myDed);
    const spouseTaxable = Math.max(0, spouseAGI - spouseDed);
    const myBeforeCredits = calcBracketTax(myTaxable, brackets.federal);
    const spouseBeforeCredits = status === 'mfs' ? calcBracketTax(spouseTaxable, brackets.federal) : 0;
    const myTax = Math.max(0, myBeforeCredits - myCTC - cdccCredit);
    const spouseTax = Math.max(0, spouseBeforeCredits - spouseCTC - spouseCdccCredit);
    return {
      method,
      myDeduction: myDed,
      spouseDeduction: spouseDed,
      myFedTaxable: myTaxable,
      spouseFedTaxable: spouseTaxable,
      myFedTaxBeforeCredits: myBeforeCredits,
      spouseFedTaxBeforeCredits: spouseBeforeCredits,
      myFedTax: myTax,
      spouseFedTax: spouseTax,
      totalFedTax: myTax + spouseTax
    };
  };

  const standardScenario = computeFederalScenario('standard');
  const itemizedScenario = computeFederalScenario('itemized');
  let activeScenario = itemizedScenario;
  let deductionNote;
  if(app.deductionMode === 'standard') {
    activeScenario = standardScenario;
    deductionNote = `Standard deduction used: ${fmt(myStdDed)}${status==='mfs' ? ' per filer' : ''}`;
  } else if(app.deductionMode === 'itemized') {
    activeScenario = itemizedScenario;
    deductionNote = status==='mfs' ? `Itemized split 50/50: each spouse deducts ${fmt(myItemized)} (MFS rule: both must itemize)` : `Total itemized deductions: ${fmt(itemizedFull.total)}`;
  } else {
    activeScenario = itemizedScenario.totalFedTax <= standardScenario.totalFedTax ? itemizedScenario : standardScenario;
    const savings = Math.abs(standardScenario.totalFedTax - itemizedScenario.totalFedTax);
    deductionNote = `Best federal option: ${activeScenario.method === 'itemized' ? 'Itemized deductions' : 'Standard deduction'} saves ${fmt(savings)}.`;
  }

  const {
    myDeduction,
    spouseDeduction,
    myFedTaxable,
    spouseFedTaxable,
    myFedTaxBeforeCredits,
    spouseFedTaxBeforeCredits,
    myFedTax,
    spouseFedTax
  } = activeScenario;

  let myCATaxable = null;
  let spouseCATaxable = null;
  let myCATax = null;
  let spouseCATax = null;
  let myCADependentCredit = 0;
  let spouseCADependentCredit = 0;
  let myCATaxFinal = null;
  let spouseCATaxFinal = null;
  let stateOwed = null;
  let stateBalance = null;
  if(hasCAEstimate) {
    const caStdDedAmt = caYearData.standardDeduction[status];
    const caBrackets = caYearData.brackets[status];
    const myCAItemized = status === 'mfs' ? itemizedFull.caTotal / 2 : itemizedFull.caTotal;
    const spouseCAItemized = status === 'mfs' ? itemizedFull.caTotal / 2 : 0;
    const myCADeduction = Math.max(myCAItemized, caStdDedAmt);
    const spouseCADeduction = status === 'mfj' ? 0 : Math.max(spouseCAItemized, caStdDedAmt);
    myCATaxable = Math.max(0, myAGI - myCADeduction);
    spouseCATaxable = Math.max(0, spouseAGI - spouseCADeduction);
    myCATax = calcBracketTax(myCATaxable, caBrackets);
    spouseCATax = status === 'mfs' ? calcBracketTax(spouseCATaxable, caBrackets) : 0;
    const caCredits = calculateCaliforniaExemptionCredits({
      status,
      personalCreditSingle: caYearData.personalExemptionCredit.single,
      personalCreditJoint: caYearData.personalExemptionCredit.mfj,
      dependentCredit: caYearData.dependentExemptionCredit,
      dependents: numChildren,
      dependentClaimant
    });
    myCADependentCredit = caCredits.myCredit;
    spouseCADependentCredit = caCredits.spouseCredit;
    const myMentalHealthTax = calculateCaliforniaMentalHealthTax(
      myCATaxable,
      caYearData.mentalHealthTax.threshold,
      caYearData.mentalHealthTax.rate
    );
    const spouseMentalHealthTax = calculateCaliforniaMentalHealthTax(
      spouseCATaxable,
      caYearData.mentalHealthTax.threshold,
      caYearData.mentalHealthTax.rate
    );
    myCATaxFinal = Math.max(0, myCATax - myCADependentCredit) + myMentalHealthTax;
    spouseCATaxFinal = Math.max(0, spouseCATax - spouseCADependentCredit) + spouseMentalHealthTax;
    stateOwed = myCATaxFinal + spouseCATaxFinal;
    stateBalance = stateOwed - (myStateWH + spouseStateWH);
  }

  // FICA
  const ssWageCap = federalYearData.fica.socialSecurityWageBase;
  const mySSE = Math.min(myGross, ssWageCap) * 0.062;
  const spouseSSE = Math.min(spouseGross, ssWageCap) * 0.062;
  const additionalMedicare = calculateAdditionalMedicareTax({ status, myWages: myGross, spouseWages: spouseGross });
  const myMedE = myGross * 0.0145 + additionalMedicare.myTax;
  const spouseMedE = spouseGross * 0.0145 + additionalMedicare.spouseTax;
  const mySDI = hasCAEstimate ? myGross * caYearData.sdiRate : null;
  const spouseSDI = hasCAEstimate ? spouseGross * caYearData.sdiRate : null;

  // Withholding
  const totalFedWH = myFedWH + spouseFedWH;
  const totalStateWH = myStateWH + spouseStateWH;
  const fedOwed = myFedTax + (status === 'mfs' ? spouseFedTax : 0);
  const fedBalance = fedOwed - totalFedWH;
  const totalDisplayedBalance = hasCAEstimate ? fedBalance + stateBalance : fedBalance;

  const myAdditionalFed = myPP > 0 && fedBalance > 0 ? Math.ceil(fedBalance * (myGross/(myGross+spouseGross+0.01)) / myPP) : 0;
  const spouseAdditionalFed = spousePP > 0 && fedBalance > 0 ? Math.ceil(fedBalance * (spouseGross/(myGross+spouseGross+0.01)) / spousePP) : 0;
  const effectiveRate = (myGross+spouseGross) > 0 ? ((fedOwed + (hasCAEstimate ? stateOwed : 0))/(myGross+spouseGross)*100).toFixed(1) : 0;
  const myMarginal = getMarginalRate(myFedTaxable, brackets.federal);
  const stateMarginalRate = hasCAEstimate
    ? Math.max(
      getMarginalRate(myCATaxable, caYearData.brackets[status]),
      status === 'mfs' ? getMarginalRate(spouseCATaxable, caYearData.brackets[status]) : 0
    )
    : null;
  const currentDate = new Date();
  const defaultStrategyMonthsLeft = year === currentDate.getFullYear() ? Math.max(1, 13 - (currentDate.getMonth() + 1)) : 12;
  const strategyMonthsLeft = strategyMonthsLeftInput > 0 ? strategyMonthsLeftInput : defaultStrategyMonthsLeft;
  const workplaceRoom = Math.max(0, federalYearData.contributionLimits.workplacePlan * (status === 'single' ? 1 : 2) - (my401k + spouse401k));
  const hsaRoom = Math.max(0, federalYearData.contributionLimits.hsaFamily - myHSA);
  const iraRoom = Math.max(0, federalYearData.contributionLimits.ira * (status === 'single' ? 1 : 2) - iraContrib);
  const usableStrategy401k = Math.min(extraStrategy401k, workplaceRoom);
  const usableStrategyHSA = Math.min(extraStrategyHSA, hsaRoom);
  const usableStrategyIRA = iraDeductibleConfirmed ? Math.min(extraStrategyIRA, iraRoom) : 0;
  const usablePretaxStrategy = usableStrategy401k + usableStrategyHSA + usableStrategyIRA;
  const federalPretaxSavings = usablePretaxStrategy * myMarginal;
  const statePretaxSavings = hasCAEstimate ? usablePretaxStrategy * stateMarginalRate : 0;
  const pretaxTaxSavings = federalPretaxSavings + statePretaxSavings;
  const pretaxAfterTaxCost = Math.max(0, usablePretaxStrategy - pretaxTaxSavings);
  const federalTaxOnExtraIncome = extraStrategyIncome * myMarginal;
  const stateTaxOnExtraIncome = hasCAEstimate ? extraStrategyIncome * stateMarginalRate : 0;
  const extraIncomeTaxDrag = federalTaxOnExtraIncome + stateTaxOnExtraIncome;
  const strategyReserveTarget = Math.max(0, hasCAEstimate ? totalDisplayedBalance : fedBalance);
  const monthlyReserveNeeded = strategyReserveTarget > 0 ? Math.ceil(strategyReserveTarget / strategyMonthsLeft) : 0;
  const keepRateOnExtraIncome = Math.max(0, 1 - (myMarginal + (stateMarginalRate || 0)));
  const strategyAlerts = [];
  if(extraStrategy401k > workplaceRoom) strategyAlerts.push(`Extra workplace-plan contribution exceeds remaining ${year} room by ${fmt(extraStrategy401k - workplaceRoom)}.`);
  if(extraStrategyHSA > hsaRoom) strategyAlerts.push(`Extra HSA contribution exceeds remaining ${year} room by ${fmt(extraStrategyHSA - hsaRoom)}.`);
  if(extraStrategyIRA > iraRoom) strategyAlerts.push(`Extra IRA contribution exceeds remaining ${year} room by ${fmt(extraStrategyIRA - iraRoom)}.`);
  if(extraStrategyIRA > 0 && !iraDeductibleConfirmed) strategyAlerts.push('Extra IRA contribution is not assigned an income-tax benefit because deductibility has not been verified.');
  if(status === 'mfs' && requestedStudentLoanInterest > 0) strategyAlerts.push('Student-loan interest is excluded because married filing separately is generally ineligible.');
  if(status === 'mfs' && childCareExp > 0 && !cdccMfsException) strategyAlerts.push('Dependent-care credit is excluded because the MFS living-apart exception was not confirmed.');
  if(extraStrategyIncome > 0) strategyAlerts.push('Extra taxable income comparison estimates income tax only and does not add payroll-tax effects or bonus withholding mechanics.');
  const strategyAlertsHtml = strategyAlerts.map((message) => `<div class="alert alert-warn mt-16">${message}</div>`).join('');

  // MFJ comparison
  const mfjData = federalYearData.mfj;
  const combinedGross = myGross + spouseGross;
  const combinedPreTax = my401k + spouse401k + myHSA + mySLI + iraDeduction + seDeduction + capitalLossDeduction;
  const mfjAGI = Math.max(0, combinedGross - combinedPreTax);
  const mfjItemized = itemizedFull.total;
  const mfjStd = mfjData.standardDeduction;
  const mfjDed = Math.max(mfjItemized, mfjStd);
  const mfjTaxable = Math.max(0, mfjAGI - mfjDed);
  const mfjTax = calcBracketTax(mfjTaxable, mfjData.federal);
  const mfjCTC = Math.max(0, numChildren * ctcPerChild - Math.max(0, Math.ceil((mfjAGI-400000)/1000)*50));
  const mfjCdccCredit = dependentClaimant === 'none' ? 0 : calculateChildDependentCareCredit({
    agi: mfjAGI,
    expenses: cdccExpenses,
    qualifyingPeople: numChildren,
    status: 'mfj'
  });
  const mfjFedTax = Math.max(0, mfjTax - mfjCTC - mfjCdccCredit);
  const mfsTotalFed = myFedTax + spouseFedTax;
  const mfsVsMfj = mfsTotalFed - mfjFedTax;
  const combinedStandardDeduction = status === 'mfj' ? myStdDed : myStdDed + spouseStdDed;
  const combinedItemizedDeduction = status === 'mfj' ? itemizedFull.total : myItemized + spouseItemized;
  const taxSummaryTitle = status==='mfs'
    ? (isCA ? 'Married Filing Separately (CA Community Property)' : 'Married Filing Separately')
    : (status==='mfj' ? 'Married Filing Jointly' : 'Single');
  const stateCardTitle = hasCAEstimate
    ? '🌴 California State Tax'
    : (isCA ? '🌴 California State Tax (Pending)' : '🏛️ State Tax');

  document.getElementById('taxResults').innerHTML = `
    ${app.deductionMode==='both'?`
    <div class="card" style="border:2px solid var(--gold);margin-bottom:20px;">
      <h3>⚖️ Standard vs. Itemized — Side by Side</h3>
      <div class="grid-2" style="margin-bottom:16px">
        <div class="result-box">
          <div style="font-size:0.78rem;font-weight:700;color:var(--muted);text-transform:uppercase;margin-bottom:10px;">Standard Deduction</div>
          <div class="result-row"><span class="key">Deduction</span><span class="value">${status==='mfs' ? `${fmt(myStdDed)} each` : fmt(combinedStandardDeduction)}</span></div>
          <div class="result-row"><span class="key">Your Fed Taxable</span><span class="value">${fmt(standardScenario.myFedTaxable)}</span></div>
          <div class="result-row"><span class="key">Your Fed Tax (est.)</span><span class="value">${fmt(standardScenario.myFedTax)}</span></div>
          ${status==='mfs'?`<div class="result-row"><span class="key">Spouse Fed Tax (est.)</span><span class="value">${fmt(standardScenario.spouseFedTax)}</span></div>`:''}
          <div class="result-row total"><span class="key">Combined Fed Tax</span><span class="value">${fmt(standardScenario.totalFedTax)}</span></div>
        </div>
        <div class="result-box">
          <div style="font-size:0.78rem;font-weight:700;color:var(--muted);text-transform:uppercase;margin-bottom:10px;">Itemized Deductions</div>
          <div class="result-row"><span class="key">Deduction</span><span class="value">${status==='mfs' ? `${fmt(myItemized)} each` : fmt(combinedItemizedDeduction)}</span></div>
          <div class="result-row"><span class="key">Your Fed Taxable</span><span class="value">${fmt(itemizedScenario.myFedTaxable)}</span></div>
          <div class="result-row"><span class="key">Your Fed Tax (est.)</span><span class="value">${fmt(itemizedScenario.myFedTax)}</span></div>
          ${status==='mfs'?`<div class="result-row"><span class="key">Spouse Fed Tax (est.)</span><span class="value">${fmt(itemizedScenario.spouseFedTax)}</span></div>`:''}
          <div class="result-row total"><span class="key">Combined Fed Tax</span><span class="value">${fmt(itemizedScenario.totalFedTax)}</span></div>
        </div>
      </div>
      ${(()=>{
        const saves = standardScenario.totalFedTax - itemizedScenario.totalFedTax;
        return saves > 0
          ? `<div class="alert alert-success">✅ <strong>Itemizing saves ${fmt(saves)} in federal taxes.</strong> ${status==='mfs' ? 'Both returns should itemize under the MFS rule.' : 'Itemized deductions beat the standard deduction for this scenario.'}</div>`
          : saves < 0
          ? `<div class="alert alert-warn">📋 <strong>Standard deduction saves ${fmt(Math.abs(saves))}.</strong> ${status==='mfs' ? 'Both returns should stay on the standard deduction in this scenario.' : 'Take the standard deduction for the lower federal tax bill.'}</div>`
          : `<div class="alert alert-info">Both methods produce the same federal tax result.</div>`;
      })()}
    </div>`:''}
    <div class="card" style="border-color:var(--gold)">
      <h3>📊 Tax Summary — ${taxSummaryTitle}</h3>
      <div class="alert alert-info mb-16" style="font-size:0.82rem">${deductionNote}</div>
      <div class="grid-2">
        <div>
          <div style="font-size:0.78rem;color:var(--gold);font-weight:700;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:12px;">👤 Your Return</div>
          <div class="result-box">
            <div class="result-row"><span class="key">Gross Income</span><span class="value">${fmt(myGross)}</span></div>
            ${status==='mfs' && isCA ? `<div class="result-row"><span class="key">Community Split (50/50)</span><span class="value">${fmt(myTaxableBase)}</span></div>` : ''}
            <div class="result-row"><span class="key">Above-Line Deductions</span><span class="value">-${fmt(myPreTax)}</span></div>
            <div class="result-row"><span class="key">Adjusted Gross Income (AGI)</span><span class="value">${fmt(myAGI)}</span></div>
            <div class="result-row"><span class="key">${activeScenario.method==='standard'?'Standard Deduction':'Itemized Deductions'}</span><span class="value">-${fmt(myDeduction)}</span></div>
            <div class="result-row"><span class="key">Federal Taxable Income</span><span class="value">${fmt(myFedTaxable)}</span></div>
            <div class="result-row"><span class="key">Tax Before Credits</span><span class="value">${fmt(myFedTaxBeforeCredits)}</span></div>
            ${myCTC>0?`<div class="result-row"><span class="key">Child Tax Credit (${numChildren} child)</span><span class="value" style="color:var(--green)">-${fmt(myCTC)}</span></div>`:''}
            ${cdccCredit>0?`<div class="result-row"><span class="key">Child Care Credit</span><span class="value" style="color:var(--green)">-${fmt(cdccCredit)}</span></div>`:''}
            <div class="result-row"><span class="key" style="font-weight:600">Est. Federal Tax Owed</span><span class="value" style="color:var(--red)">${fmt(myFedTax)}</span></div>
            <div class="result-row"><span class="key">Federal Withheld YTD</span><span class="value" style="color:var(--green)">-${fmt(myFedWH)}</span></div>
            <div class="result-row total"><span class="key">${myFedTax-myFedWH>=0?'You Owe (Fed)':'Fed Refund'}</span><span class="value" style="color:${myFedTax-myFedWH>=0?'var(--red)':'var(--green)'}">${myFedTax-myFedWH>=0?'+':'-'}${fmt(Math.abs(myFedTax-myFedWH))}</span></div>
          </div>
          ${myPP>0&&(myFedTax-myFedWH)>0?`<div class="alert alert-warn mt-16">💡 Add <strong>$${myAdditionalFed.toLocaleString()}/paycheck</strong> to W-4 Step 4c to avoid owing at filing.</div>`:''}
          ${(myFedTax-myFedWH)<0?`<div class="alert alert-success mt-16">✅ Over-withheld by ${fmt(Math.abs(myFedTax-myFedWH))}. Expect a federal refund.</div>`:''}
        </div>
        ${status==='mfs'?`
        <div>
          <div style="font-size:0.78rem;color:var(--blue);font-weight:700;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:12px;">👤 Spouse's Return</div>
          <div class="result-box">
            <div class="result-row"><span class="key">Gross Income</span><span class="value">${fmt(spouseGross)}</span></div>
            ${status==='mfs' && isCA ? `<div class="result-row"><span class="key">Community Split (50/50)</span><span class="value">${fmt(spouseTaxableBase)}</span></div>` : ''}
            <div class="result-row"><span class="key">Above-Line Deductions</span><span class="value">-${fmt(spousePreTax)}</span></div>
            <div class="result-row"><span class="key">AGI</span><span class="value">${fmt(spouseAGI)}</span></div>
            <div class="result-row"><span class="key">${activeScenario.method==='standard'?'Standard Deduction':'Itemized (must match your method)'}</span><span class="value">-${fmt(spouseDeduction)}</span></div>
            <div class="result-row"><span class="key">Federal Taxable Income</span><span class="value">${fmt(spouseFedTaxable)}</span></div>
            <div class="result-row"><span class="key">Tax Before Credits</span><span class="value">${fmt(spouseFedTaxBeforeCredits)}</span></div>
            ${spouseCTC>0?`<div class="result-row"><span class="key">Child Tax Credit</span><span class="value" style="color:var(--green)">-${fmt(spouseCTC)}</span></div>`:''}
            <div class="result-row"><span class="key" style="font-weight:600">Est. Federal Tax Owed</span><span class="value" style="color:var(--red)">${fmt(spouseFedTax)}</span></div>
            <div class="result-row"><span class="key">Federal Withheld YTD</span><span class="value" style="color:var(--green)">-${fmt(spouseFedWH)}</span></div>
            <div class="result-row total"><span class="key">${spouseFedTax-spouseFedWH>=0?'Spouse Owes (Fed)':'Spouse Refund'}</span><span class="value" style="color:${spouseFedTax-spouseFedWH>=0?'var(--red)':'var(--green)'}">${spouseFedTax-spouseFedWH>=0?'+':'-'}${fmt(Math.abs(spouseFedTax-spouseFedWH))}</span></div>
          </div>
          ${spousePP>0&&(spouseFedTax-spouseFedWH)>0?`<div class="alert alert-warn mt-16">💡 Spouse should add <strong>$${spouseAdditionalFed.toLocaleString()}/paycheck</strong> to W-4 Step 4c.</div>`:''}
        </div>`:`<div>
          <div style="font-size:0.78rem;color:var(--blue);font-weight:700;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:12px;">📋 ${status === 'mfj' ? 'Combined Return (MFJ)' : 'Single Return'}</div>
          <div class="result-box">
            <div class="result-row"><span class="key">${status === 'mfj' ? 'Combined Gross Income' : 'Gross Income'}</span><span class="value">${fmt(myGross+spouseGross)}</span></div>
            <div class="result-row"><span class="key">Above-Line Deductions</span><span class="value">-${fmt(combinedPreTax)}</span></div>
            <div class="result-row"><span class="key">AGI</span><span class="value">${fmt(myAGI)}</span></div>
            <div class="result-row"><span class="key">Deduction Used</span><span class="value">-${fmt(myDeduction)}</span></div>
            <div class="result-row"><span class="key">Federal Taxable Income</span><span class="value">${fmt(myFedTaxable)}</span></div>
            ${myCTC>0?`<div class="result-row"><span class="key">Child Tax Credit</span><span class="value" style="color:var(--green)">-${fmt(myCTC)}</span></div>`:''}
            <div class="result-row"><span class="key" style="font-weight:600">Est. Federal Tax</span><span class="value" style="color:var(--red)">${fmt(myFedTax)}</span></div>
            <div class="result-row"><span class="key">Total Withheld YTD</span><span class="value" style="color:var(--green)">-${fmt(totalFedWH)}</span></div>
            <div class="result-row total"><span class="key">${fedBalance>=0?'Total Owed':'Total Refund'}</span><span class="value" style="color:${fedBalance>=0?'var(--red)':'var(--green)'}">${fedBalance>=0?'+':'-'}${fmt(Math.abs(fedBalance))}</span></div>
          </div>
        </div>`}
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <h3>${stateCardTitle}</h3>
        ${hasCAEstimate ? `
        <div class="result-box">
          <div class="result-row"><span class="key">Your CA Taxable Income</span><span class="value">${fmt(myCATaxable)}</span></div>
          <div class="result-row"><span class="key">Your CA Tax (before credit)</span><span class="value">${fmt(myCATax)}</span></div>
          ${myCADependentCredit>0?`<div class="result-row"><span class="key">CA Personal + Dependent Credits</span><span class="value" style="color:var(--green)">-${fmt(myCADependentCredit)}</span></div>`:''}
          <div class="result-row"><span class="key">Your CA Tax</span><span class="value" style="color:var(--red)">${fmt(myCATaxFinal)}</span></div>
          ${status==='mfs'?`<div class="result-row"><span class="key">Spouse CA Tax</span><span class="value" style="color:var(--red)">${fmt(spouseCATaxFinal)}</span></div>`:''}
          <div class="result-row"><span class="key">State Withheld YTD (combined)</span><span class="value" style="color:var(--green)">-${fmt(totalStateWH)}</span></div>
          <div class="result-row total"><span class="key">${stateBalance>=0?'CA Balance Due':'CA Refund'}</span><span class="value" style="color:${stateBalance>=0?'var(--red)':'var(--green)'}">${stateBalance>=0?'+':'-'}${fmt(Math.abs(stateBalance))}</span></div>
        </div>
        <div class="result-box" style="margin-top:12px">
          <div class="result-row"><span class="key">CA Itemized Estimate</span><span class="value">${fmt(itemizedFull.caTotal)}</span></div>
          <div class="result-row"><span class="key">SDI (You)</span><span class="value">${fmt(mySDI)}</span></div>
          <div class="result-row"><span class="key">SDI (Spouse)</span><span class="value">${fmt(spouseSDI)}</span></div>
        </div>
        ${stateBalance>500?`<div class="alert alert-warn mt-16">⚠️ Adjust state withholding on your <strong>DE-4 form</strong> at work to avoid a CA balance due.</div>`:''}
        ` : isCA ? `
        <div class="alert alert-info">California ${year} state brackets and deductions are not available in this build yet. Federal ${year} calculations above are current, but the CA state estimate is paused until those tables are added.</div>
        <div class="result-box" style="margin-top:12px">
          <div class="result-row"><span class="key">State Withheld YTD (combined)</span><span class="value" style="color:var(--green)">-${fmt(totalStateWH)}</span></div>
          <div class="result-row"><span class="key">Estimated State Balance</span><span class="value" style="color:var(--muted)">Not available</span></div>
        </div>
        ` : `
        <div class="alert alert-info">State-specific estimates are only implemented for California. Federal calculations above still reflect your selected filing status, but state tax, community property treatment, and withholding guidance are disabled outside CA.</div>
        <div class="result-box" style="margin-top:12px">
          <div class="result-row"><span class="key">State Withheld YTD (combined)</span><span class="value" style="color:var(--green)">-${fmt(totalStateWH)}</span></div>
          <div class="result-row"><span class="key">Estimated State Balance</span><span class="value" style="color:var(--muted)">Not available</span></div>
        </div>
        `}
      </div>

      <div class="card">
        <h3>📋 Total Picture</h3>
        <div class="grid-2" style="margin-bottom:16px">
          <div class="stat"><div class="lbl">${isCA && !hasCAEstimate ? 'Effective Income-Tax Rate (Fed)' : 'Effective Income-Tax Rate'}</div><div class="val gold">${effectiveRate}%</div></div>
          <div class="stat"><div class="lbl">Marginal Bracket</div><div class="val">${(myMarginal*100).toFixed(0)}%</div></div>
          <div class="stat"><div class="lbl">FICA — You</div><div class="val">${fmt(mySSE+myMedE)}</div></div>
          <div class="stat"><div class="lbl">${hasCAEstimate ? 'Net Balance Due (Fed+CA)' : (isCA ? 'Federal Balance (CA pending)' : 'Federal Balance')}</div><div class="val ${totalDisplayedBalance >= 0 ? 'neg' : 'pos'}">${signedMoney(totalDisplayedBalance)}</div></div>
        </div>

        ${status==='mfs'&&mfsVsMfj!==0?`
        <div class="result-box" style="margin-bottom:12px">
          <div class="result-row"><span class="key" style="font-weight:600">MFS Combined Federal Tax</span><span class="value">${fmt(mfsTotalFed)}</span></div>
          <div class="result-row"><span class="key" style="font-weight:600">If MFJ Federal Tax</span><span class="value">${fmt(mfjFedTax)}</span></div>
          <div class="result-row total"><span class="key">MFS vs MFJ Difference</span><span class="value" style="color:${mfsVsMfj>0?'var(--red)':'var(--green)'}">MFS costs ${mfsVsMfj>0?'more':'less'}: ${fmt(Math.abs(mfsVsMfj))}</span></div>
        </div>
        <div class="alert ${mfsVsMfj>0?'alert-warn':'alert-success'}">${mfsVsMfj>0?`⚠️ Filing separately costs you <strong>${fmt(mfsVsMfj)} more</strong> in federal tax vs MFJ. Make sure your student loan IBR benefit outweighs this difference.`:`✅ Filing separately saves <strong>${fmt(Math.abs(mfsVsMfj))}</strong> in federal tax vs MFJ.`}</div>
        `:''}

        ${numChildren>0?`<div class="alert alert-info mt-16">👶 <strong>Dependent (${numChildren} child${numChildren>1?'ren':''}):</strong> Claimed by ${dependentClaimant==='me'?'<strong>You</strong>':dependentClaimant==='spouse'?'<strong>Spouse</strong>':'<strong>No one selected</strong>'}. Federal CTC: ${fmt(dependentClaimant==='me'?myCTC:dependentClaimant==='spouse'?spouseCTC:0)}.${hasCAEstimate ? ` CA dependent credit: ${fmt(caYearData.dependentExemptionCredit * numChildren)}.` : ''} ${dependentClaimant==='me'&&cdccCredit>0?`Child Care Credit: ${fmt(cdccCredit)}.`:''}${dependentClaimant==='spouse'&&spouseCdccCredit>0?` Child Care Credit: ${fmt(spouseCdccCredit)}.`:''}</div>`:''}

        ${status==='mfs' && isCA ? `<div class="alert alert-info mt-16">⚖️ <strong>Simplified CA Community Property:</strong> Each spouse reports ${fmt((myGross+spouseGross)/2)} in modeled community wages. Shared itemized deductions are split 50/50. Confirm actual Form 8958 allocations before filing.</div>` : ''}
      </div>
    </div>

    <div class="card">
      <h3>🧠 Strategy Comparison</h3>
      <div class="grid-3" style="margin-bottom:16px">
        <div class="stat"><div class="lbl">Federal Marginal</div><div class="val gold">${(myMarginal*100).toFixed(0)}%</div></div>
        <div class="stat"><div class="lbl">${hasCAEstimate ? 'State Marginal' : 'State Marginal'}</div><div class="val">${stateMarginalRate === null ? '—' : `${(stateMarginalRate*100).toFixed(1)}%`}</div></div>
        <div class="stat"><div class="lbl">Months Left</div><div class="val">${strategyMonthsLeft}</div></div>
      </div>
      <div class="grid-3">
        <div class="result-box">
          <div class="result-row total"><span class="key">Extra Pretax Move</span><span class="value">${fmt(usablePretaxStrategy)}</span></div>
          <div class="result-row"><span class="key">401(k) / Workplace Room Used</span><span class="value">${fmt(usableStrategy401k)}</span></div>
          <div class="result-row"><span class="key">HSA Room Used</span><span class="value">${fmt(usableStrategyHSA)}</span></div>
          <div class="result-row"><span class="key">IRA Room Used</span><span class="value">${fmt(usableStrategyIRA)}</span></div>
          <div class="result-row"><span class="key">Est. Tax Savings</span><span class="value" style="color:var(--green)">-${fmt(pretaxTaxSavings)}</span></div>
          <div class="result-row"><span class="key">After-Tax Cash Cost</span><span class="value">${fmt(pretaxAfterTaxCost)}</span></div>
        </div>
        <div class="result-box">
          <div class="result-row total"><span class="key">Extra Taxable Income</span><span class="value">${fmt(extraStrategyIncome)}</span></div>
          <div class="result-row"><span class="key">Est. Federal Tax</span><span class="value" style="color:var(--red)">${fmt(federalTaxOnExtraIncome)}</span></div>
          <div class="result-row"><span class="key">Est. State Tax</span><span class="value" style="color:${stateMarginalRate === null ? 'var(--muted)' : 'var(--red)'}">${stateMarginalRate === null ? 'Not available' : fmt(stateTaxOnExtraIncome)}</span></div>
          <div class="result-row"><span class="key">Combined Tax Drag</span><span class="value" style="color:var(--red)">${fmt(extraIncomeTaxDrag)}</span></div>
          <div class="result-row"><span class="key">Approx. Keep Rate</span><span class="value">${(keepRateOnExtraIncome*100).toFixed(1)}%</span></div>
          <div class="result-row"><span class="key">Approx. Keep After Tax</span><span class="value" style="color:var(--green)">${fmt(Math.max(0, extraStrategyIncome - extraIncomeTaxDrag))}</span></div>
        </div>
        <div class="result-box">
          <div class="result-row total"><span class="key">Year-End Reserve</span><span class="value">${fmt(strategyReserveTarget)}</span></div>
          <div class="result-row"><span class="key">Monthly Set-Aside</span><span class="value">${monthlyReserveNeeded > 0 ? fmt(monthlyReserveNeeded) : '—'}</span></div>
          <div class="result-row"><span class="key">Your Extra Fed / Paycheck</span><span class="value">${myAdditionalFed > 0 ? fmt(myAdditionalFed) : '—'}</span></div>
          <div class="result-row"><span class="key">Spouse Extra Fed / Paycheck</span><span class="value">${spouseAdditionalFed > 0 ? fmt(spouseAdditionalFed) : '—'}</span></div>
          <div class="result-row"><span class="key">Projected Federal Balance</span><span class="value" style="color:${fedBalance >= 0 ? 'var(--red)' : 'var(--green)'}">${signedMoney(fedBalance)}</span></div>
          <div class="result-row"><span class="key">${hasCAEstimate ? 'Projected Combined Balance' : 'Projected Total Balance'}</span><span class="value" style="color:${totalDisplayedBalance >= 0 ? 'var(--red)' : 'var(--green)'}">${signedMoney(totalDisplayedBalance)}</span></div>
        </div>
      </div>
      <div class="alert ${pretaxTaxSavings > 0 ? 'alert-success' : 'alert-info'} mt-16">
        ${usablePretaxStrategy > 0
          ? `At current marginal rates, an extra ${fmt(usablePretaxStrategy)} of pretax contributions could reduce income tax by about ${fmt(pretaxTaxSavings)}.`
          : `Add a year-end pretax move above to see how much tax it could offset at your current marginal rates.`}
      </div>
      <div class="alert ${strategyReserveTarget > 0 ? 'alert-warn' : 'alert-success'} mt-16">
        ${strategyReserveTarget > 0
          ? `If you do nothing else, reserve about ${fmt(monthlyReserveNeeded)} per month for the projected ${hasCAEstimate ? 'combined' : 'federal'} balance due.`
          : `Current withholding already covers the projected balance. Any extra pretax move would mostly improve refund or monthly slack.`}
      </div>
      ${strategyAlertsHtml}
    </div>
  `;

  const totalBalance = hasCAEstimate ? fedBalance + stateBalance : null;
  state.overview.tax = {
    ready: true,
    statusLabel: status.toUpperCase(),
    stateLabel: isCA ? (hasCAEstimate ? 'California' : `California ${year} pending`) : 'Other State',
    deductionLabel: activeScenario.method === 'itemized' ? 'Itemized' : 'Standard',
    federalBalance: fedBalance,
    stateBalance,
    totalBalance,
    balanceLabel: hasCAEstimate ? 'Est. Total Due / Refund' : 'Federal Due / Refund',
    effectiveRate: parseFloat(effectiveRate),
    federalMarginalRate: myMarginal,
    stateMarginalRate,
    monthlyReserveNeeded,
    pretaxTaxSavings,
    summaryMessage: hasCAEstimate
      ? (totalBalance > 0 ? `Estimated combined balance due: ${fmt(totalBalance)}.` : `Estimated combined refund: ${fmt(Math.abs(totalBalance))}.`)
      : isCA
      ? `Federal ${year} estimate only: ${fedBalance > 0 ? 'balance due' : 'refund'} of ${fmt(Math.abs(fedBalance))}. California ${year} state tables are still unavailable in this app.`
      : `Federal estimate only: ${fedBalance > 0 ? 'balance due' : 'refund'} of ${fmt(Math.abs(fedBalance))}. State estimate is unavailable outside CA.`
  };
  renderOverview();
  app.calcScenario();
}

  Object.assign(app, {
    calcTaxes,
    setDeductionMode
  });
}
