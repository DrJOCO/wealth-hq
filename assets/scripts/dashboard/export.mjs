export function registerExport(app) {
  const { state } = app;

  function escapeXml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function makeExcelCell(value, styleId) {
    const cellStyle = styleId ? ` ss:StyleID="${styleId}"` : '';
    if(value === null || value === undefined || value === '') {
      return `<Cell${cellStyle}/>`;
    }
    const isNumber = typeof value === 'number' && Number.isFinite(value);
    return `<Cell${cellStyle}><Data ss:Type="${isNumber ? 'Number' : 'String'}">${escapeXml(value)}</Data></Cell>`;
  }

  function makeExcelRow(values, styleId) {
    return `<Row>${values.map((value) => makeExcelCell(value, styleId)).join('')}</Row>`;
  }

  function buildExcelSheet(name, rows) {
    return `<Worksheet ss:Name="${escapeXml(name.slice(0, 31))}"><Table>${rows.map((row) => makeExcelRow(row.values, row.styleId)).join('')}</Table></Worksheet>`;
  }

  function getBudgetExportRows() {
    const rows = [
      { values: ['Income Source', 'Item', 'Type', 'Amount'], styleId: 'header' },
      { values: ['Base Income', 'Your Monthly Net Income', parseFloat(document.getElementById('income1').value) || 0] },
      { values: ['Base Income', 'Spouse Monthly Net Income', parseFloat(document.getElementById('income2').value) || 0] }
    ];
    rows[1].values.splice(2, 0, 'Monthly');
    rows[2].values.splice(2, 0, 'Monthly');
    state.income.additional.forEach((item) => rows.push({
      values: ['Additional Income', item.name, item.cadence === 'one-time' ? 'One-Time' : 'Monthly', Number(item.amount) || 0]
    }));
    rows.push({ values: [] });
    rows.push({ values: ['Category', 'Item', 'Amount'], styleId: 'header' });
    [
      ['Fixed', state.budget.fixed],
      ['Investments', state.budget.invest],
      ['Savings', state.budget.savings],
      ['Guilt-Free', state.budget.fun]
    ].forEach(([label, items]) => {
      items.forEach((item) => rows.push({ values: [label, item.name, Number(item.amount) || 0] }));
    });
    const budget = state.overview.budget;
    if(budget) {
      rows.push({ values: [] });
      rows.push({ values: ['Summary', 'Monthly Income', budget.totalIncome], styleId: 'header' });
      rows.push({ values: ['Summary', 'Recurring Additional Income', budget.extraIncome || 0] });
      rows.push({ values: ['Summary', 'One-Time Income Tracked', budget.oneTimeIncome || 0] });
      rows.push({ values: ['Summary', 'Planned Spend', budget.spent] });
      rows.push({ values: ['Summary', 'Remaining', budget.remaining] });
      rows.push({ values: ['Summary', 'Fixed %', budget.percentages.fixed] });
      rows.push({ values: ['Summary', 'Invest %', budget.percentages.invest] });
      rows.push({ values: ['Summary', 'Savings %', budget.percentages.savings] });
      rows.push({ values: ['Summary', 'Guilt-Free %', budget.percentages.fun] });
    }
    return rows;
  }

  function getNetWorthExportRows() {
    const rows = [
      { values: ['Section', 'Name', 'Category', 'Value'], styleId: 'header' }
    ];
    state.networth.assets.forEach((item) => rows.push({ values: ['Asset', item.name, item.cat, item.val] }));
    state.networth.liabilities.forEach((item) => rows.push({ values: ['Liability', item.name, item.cat, item.val] }));
    rows.push({ values: [] });
    rows.push({ values: ['History Year', 'Assets', 'Liabilities', 'Net Worth'], styleId: 'header' });
    app.nwHistory.forEach((item) => rows.push({ values: [item.year, item.assets, item.liabilities, item.nw] }));
    return rows;
  }

  function getTaxExportRows() {
    const tax = state.overview.tax;
    const stateCode = document.getElementById('stateSelect').value;
    const rows = [
      { values: ['Field', 'Value'], styleId: 'header' },
      { values: ['Tax Year', parseInt(document.getElementById('taxYear').value, 10) || ''] },
      { values: ['Filing Status', document.getElementById('filingStatus').value.toUpperCase()] },
      { values: ['State', stateCode] },
      { values: ['Your Gross Income', parseFloat(document.getElementById('myGross').value) || 0] },
      { values: ['Spouse Gross Income', parseFloat(document.getElementById('spouseGross').value) || 0] },
      { values: ['Your Federal Withheld', parseFloat(document.getElementById('myFedWithheld').value) || 0] },
      { values: ['Spouse Federal Withheld', parseFloat(document.getElementById('spouseFedWithheld').value) || 0] },
      { values: ['Your State Withheld', parseFloat(document.getElementById('myStateWithheld').value) || 0] },
      { values: ['Spouse State Withheld', parseFloat(document.getElementById('spouseStateWithheld').value) || 0] },
      { values: ['Eligible Student Loan Interest Entered', parseFloat(document.getElementById('mySLI').value) || 0] },
      { values: ['IRA Deductibility Verified', document.getElementById('iraDeductibleConfirmed').value] },
      { values: ['MFS Dependent-Care Exception Verified', document.getElementById('cdccMfsException').value] },
      { values: ['Net Capital Loss Entered', parseFloat(document.getElementById('capLoss').value) || 0] },
      { values: ['Property Tax', parseFloat(document.getElementById('propTax').value) || 0] },
      { values: ['State Tax Paid', parseFloat(document.getElementById('stateTaxPaid').value) || 0] },
      { values: ['Mortgage Interest', parseFloat(document.getElementById('mortgageInt').value) || 0] },
      { values: ['Unreimbursed Employee Expenses', parseFloat(document.getElementById('employeeExp').value) || 0] },
      { values: ['Strategy Extra Workplace Plan', parseFloat(document.getElementById('taxStrategyExtra401k').value) || 0] },
      { values: ['Strategy Extra HSA', parseFloat(document.getElementById('taxStrategyExtraHSA').value) || 0] },
      { values: ['Strategy Extra IRA', parseFloat(document.getElementById('taxStrategyExtraIRA').value) || 0] },
      { values: ['Strategy Extra Taxable Income', parseFloat(document.getElementById('taxStrategyExtraIncome').value) || 0] },
      { values: ['Strategy Months Left', parseFloat(document.getElementById('taxStrategyMonthsLeft').value) || 0] }
    ];
    if(tax && tax.ready) {
      rows.push({ values: [] });
      rows.push({ values: ['Estimate', 'Amount'], styleId: 'header' });
      rows.push({ values: ['Deduction Method', tax.deductionLabel] });
      rows.push({ values: ['Federal Balance', tax.federalBalance] });
      rows.push({ values: ['State Balance', tax.stateBalance === null ? 'Not available' : tax.stateBalance] });
      rows.push({ values: ['Total Balance', tax.totalBalance === null ? 'Federal only' : tax.totalBalance] });
      rows.push({ values: ['Federal Marginal Rate', tax.federalMarginalRate ?? ''] });
      rows.push({ values: ['State Marginal Rate', tax.stateMarginalRate ?? 'Not available'] });
      rows.push({ values: ['Monthly Reserve Needed', tax.monthlyReserveNeeded ?? ''] });
      rows.push({ values: ['Pretax Tax Savings', tax.pretaxTaxSavings ?? ''] });
      rows.push({ values: ['Summary', tax.summaryMessage] });
    }
    return rows;
  }

  function getCashflowExportRows() {
    const cashflow = state.overview.cashflow;
    const rows = [
      { values: ['Field', 'Value'], styleId: 'header' },
      { values: ['Calendar Month', document.getElementById('cashflowMonth').value] },
      { values: ['Starting Cash', parseFloat(document.getElementById('cashflowStartingCash').value) || 0] }
    ];
    rows.push({ values: [] });
    rows.push({ values: ['Event', 'Flow', 'Amount', 'Day', 'Cadence', 'Anchor Month'], styleId: 'header' });
    state.cashflow.events.forEach((event) => rows.push({
      values: [event.name, event.flow, event.amount, event.day, event.cadence, event.anchorMonth || '']
    }));
    if(cashflow) {
      rows.push({ values: [] });
      rows.push({ values: ['Summary', 'Amount'], styleId: 'header' });
      rows.push({ values: ['Inflows', cashflow.totalInflows] });
      rows.push({ values: ['Outflows', cashflow.totalOutflows] });
      rows.push({ values: ['Net Flow', cashflow.netFlow] });
      rows.push({ values: ['Ending Cash', cashflow.endingCash] });
      rows.push({ values: ['Low Point', cashflow.lowPoint] });
      rows.push({ values: ['Low Point Day', cashflow.lowPointDay === null ? 'Starting balance' : cashflow.lowPointDay] });
    }
    return rows;
  }

  function getVacationExportRows() {
    const vacation = state.overview.vacation;
    const rows = [
      { values: ['Program', 'Currency Type', 'Balance', 'Planning Value / Point', 'Estimated Value'], styleId: 'header' }
    ];
    state.points.forEach((item) => rows.push({
      values: [item.name, item.type || 'other', item.bal, item.valuePerPoint || 0, item.bal * (item.valuePerPoint || 0)]
    }));
    rows.push({ values: [] });
    rows.push({ values: ['Trip Field', 'Value'], styleId: 'header' });
    rows.push({ values: ['Destination', document.getElementById('destination').value.trim()] });
    rows.push({ values: ['Travel Month', document.getElementById('travelMonth').value] });
    rows.push({ values: ['Travelers', parseFloat(document.getElementById('travelers').value) || 2] });
    rows.push({ values: ['Trip Nights', parseFloat(document.getElementById('tripNights').value) || 7] });
    rows.push({ values: ['Travel Class', document.getElementById('travelClass').value] });
    rows.push({ values: ['Estimated Cash Cost', parseFloat(document.getElementById('cashCost').value) || 0] });
    if(vacation) {
      rows.push({ values: ['Programs Tracked', vacation.programCount || 0] });
      rows.push({ values: ['Portfolio Planning Value', vacation.totalValue || 0] });
      rows.push({ values: ['Cash Cost', vacation.cashCost || 0] });
      rows.push({ values: ['Value Gap', vacation.valueGap === null ? 'Not analyzed' : vacation.valueGap] });
      rows.push({ values: ['Coverage Ratio', vacation.coverageRatio === null ? 'Not analyzed' : vacation.coverageRatio] });
    }
    return rows;
  }

  function getScenarioExportRows() {
    const scenario = state.overview.scenario;
    const rows = [
      { values: ['Field', 'Value'], styleId: 'header' },
      { values: ['Scenario Start Year', parseInt(document.getElementById('scenarioStartYear').value, 10) || ''] },
      { values: ['Your Future Gross', parseFloat(document.getElementById('scenarioMyGross').value) || 0] },
      { values: ['Spouse Future Gross', parseFloat(document.getElementById('scenarioSpouseGross').value) || 0] },
      { values: ['Bonus Gross', parseFloat(document.getElementById('scenarioBonusGross').value) || 0] },
      { values: ['Side Income Gross', parseFloat(document.getElementById('scenarioSideGross').value) || 0] },
      { values: ['Fixed Cost Delta', parseFloat(document.getElementById('scenarioFixedDelta').value) || 0] },
      { values: ['Invest Delta', parseFloat(document.getElementById('scenarioInvestDelta').value) || 0] },
      { values: ['Savings Delta', parseFloat(document.getElementById('scenarioSavingsDelta').value) || 0] },
      { values: ['Guilt-Free Delta', parseFloat(document.getElementById('scenarioFunDelta').value) || 0] },
      { values: ['Retirement Boost', parseFloat(document.getElementById('scenarioRetirementBoost').value) || 0] }
    ];
    if(scenario) {
      rows.push({ values: [] });
      rows.push({ values: ['Summary', 'Amount'], styleId: 'header' });
      rows.push({ values: ['Future Monthly Net', scenario.futureMonthlyNet] });
      rows.push({ values: ['Future Annual Gross', scenario.futureAnnualGross] });
      rows.push({ values: ['Future Annual Tax Drag', scenario.futureAnnualTax] });
      rows.push({ values: ['Future Remaining', scenario.futureRemaining] });
      rows.push({ values: ['Monthly Net Delta', scenario.deltaMonthlyNet] });
      rows.push({ values: ['Monthly Remaining Delta', scenario.deltaRemaining] });
    }
    return rows;
  }

  function getGoalExportRows() {
    const goals = state.overview.goals;
    const rows = [
      { values: ['Goal', 'Priority', 'Target', 'Saved', 'Planned Monthly', 'Target Month'], styleId: 'header' }
    ];
    state.goals.forEach((goal) => rows.push({
      values: [goal.name, goal.priority, goal.target, goal.saved, goal.monthly, goal.targetDate || '']
    }));
    if(goals) {
      rows.push({ values: [] });
      rows.push({ values: ['Summary', 'Value'], styleId: 'header' });
      rows.push({ values: ['Goals On Track', `${goals.onTrackCount} / ${goals.totalGoals}`] });
      rows.push({ values: ['Total Remaining', goals.totalRemaining] });
      rows.push({ values: ['Planned Monthly', goals.totalPlannedMonthly] });
      rows.push({ values: ['Required Monthly', goals.totalRequiredMonthly] });
      rows.push({ values: ['Monthly Gap', goals.totalMonthlyGap] });
      rows.push({ values: ['Next Due', goals.nextDueLabel] });
    }
    return rows;
  }

  function getRetirementExportRows() {
    const retirement = state.overview.retirement;
    const rows = [
      { values: ['Field', 'Value'], styleId: 'header' },
      { values: ['Birth Year', parseInt(document.getElementById('retirementBirthYear').value, 10) || ''] },
      { values: ['Retirement Age', parseInt(document.getElementById('retirementAge').value, 10) || ''] },
      { values: ['Target Nest Egg', parseFloat(document.getElementById('retirementTarget').value) || 0] },
      { values: ['Target Dollar Basis', document.getElementById('retirementTargetBasis').value] },
      { values: ['Annual Return %', parseFloat(document.getElementById('retirementReturn').value) || 0] },
      { values: ['Inflation %', parseFloat(document.getElementById('retirementInflation').value) || 0] },
      { values: ['Include Taxable Investments', document.getElementById('retirementIncludeTaxable').value] }
    ];
    if(retirement) {
      rows.push({ values: [] });
      rows.push({ values: ['Projection', 'Amount'], styleId: 'header' });
      rows.push({ values: ['Target Year', retirement.targetYear] });
      rows.push({ values: ['Current Balance', retirement.currentBalance] });
      rows.push({ values: ['Current Monthly Contribution', retirement.currentContribution] });
      rows.push({ values: ['Future Monthly Contribution', retirement.futureContribution] });
      rows.push({ values: ['Current Projection', retirement.currentProjection] });
      rows.push({ values: ['Future Projection', retirement.futureProjection] });
      rows.push({ values: ['Current Gap', retirement.currentGap] });
      rows.push({ values: ['Future Gap', retirement.futureGap] });
      rows.push({ values: ['Required Monthly From Now', retirement.requiredMonthly] });
      rows.push({ values: ['Required Future Monthly', retirement.requiredFutureMonthly] });
    }
    return rows;
  }

  function getOverviewExportRows() {
    const budget = state.overview.budget;
    const cashflow = state.overview.cashflow;
    const networth = state.overview.networth;
    const tax = state.overview.tax;
    const vacation = state.overview.vacation;
    const scenario = state.overview.scenario;
    const goals = state.overview.goals;
    const retirement = state.overview.retirement;
    return [
      { values: ['Metric', 'Value'], styleId: 'header' },
      { values: ['Monthly Income', budget ? budget.totalIncome : ''] },
      { values: ['Planned Spend', budget ? budget.spent : ''] },
      { values: ['Cashflow Ending Cash', cashflow ? cashflow.endingCash : ''] },
      { values: ['Cashflow Low Point', cashflow ? cashflow.lowPoint : ''] },
      { values: ['Goal Monthly Need', goals ? goals.totalRequiredMonthly : ''] },
      { values: ['Goal Monthly Gap', goals ? goals.totalMonthlyGap : ''] },
      { values: ['Net Worth', networth ? networth.netWorth : ''] },
      { values: ['Federal Balance', tax && tax.ready ? tax.federalBalance : ''] },
      { values: ['State Balance', tax && tax.ready && tax.stateBalance !== null ? tax.stateBalance : 'Not available'] },
      { values: ['Scenario Future Net', scenario ? scenario.futureMonthlyNet : ''] },
      { values: ['Retirement Future Projection', retirement ? retirement.futureProjection : ''] },
      { values: ['Points Value', vacation ? vacation.totalValue : ''] },
      { values: ['Trip Destination', vacation ? (vacation.destination || 'Not set') : 'Not set'] },
      { values: ['Export Generated', new Date().toLocaleString()] }
    ];
  }

  function buildExcelWorkbook() {
    const sheets = [
      buildExcelSheet('Overview', getOverviewExportRows()),
      buildExcelSheet('Budget', getBudgetExportRows()),
      buildExcelSheet('Cash Flow', getCashflowExportRows()),
      buildExcelSheet('Net Worth', getNetWorthExportRows()),
      buildExcelSheet('Taxes', getTaxExportRows()),
      buildExcelSheet('Scenario', getScenarioExportRows()),
      buildExcelSheet('Goals', getGoalExportRows()),
      buildExcelSheet('Retirement', getRetirementExportRows()),
      buildExcelSheet('Vacation', getVacationExportRows())
    ].join('');

    return `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
  <Styles>
    <Style ss:ID="Default" ss:Name="Normal">
      <Alignment ss:Vertical="Bottom"/>
      <Borders/>
      <Font ss:FontName="Calibri" ss:Size="11"/>
      <Interior/>
      <NumberFormat/>
      <Protection/>
    </Style>
    <Style ss:ID="header">
      <Font ss:Bold="1"/>
      <Interior ss:Color="#E8C96A" ss:Pattern="Solid"/>
    </Style>
  </Styles>
  ${sheets}
</Workbook>`;
  }

  function downloadExcelWorkbook() {
    const workbook = buildExcelWorkbook();
    const blob = new Blob([workbook], { type: 'application/vnd.ms-excel' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `wealth-hq-export-${stamp}.xml`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  Object.assign(app, {
    buildExcelWorkbook,
    downloadExcelWorkbook
  });
}
