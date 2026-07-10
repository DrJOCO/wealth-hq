export function registerTravel(app) {
  const {
    state,
    closeModal,
    escapeAttr,
    escapeHtml,
    fmt,
    renderOverview,
    schedulePersistence,
    showModal,
    travelCore
  } = app;

  const {
    PROGRAM_CATALOG,
    comparePortfolioToCashCost,
    findProgram,
    normalizePointsItem,
    summarizePortfolio
  } = travelCore;

const PROGRAMS = PROGRAM_CATALOG;

const ISSUER_LINKS = [
  { name: 'Chase', url: 'https://creditcards.chase.com/' },
  { name: 'American Express', url: 'https://www.americanexpress.com/us/credit-cards/' },
  { name: 'Capital One', url: 'https://www.capitalone.com/credit-cards/' },
  { name: 'Citi', url: 'https://www.citi.com/credit-cards/compare/view-all-credit-cards' },
  { name: 'Bilt', url: 'https://www.bilt.com/card' }
];

function addPoints() {
  showModal(`
    <h3 style="font-size:1rem;margin-bottom:16px;color:var(--gold)">Add Points Program</h3>
    <div style="margin-bottom:12px">
      <label>Program</label>
      <select id="progSelect">${PROGRAMS.map(p=>`<option value="${escapeAttr(p.name)}">${escapeHtml(p.name)}</option>`).join('')}<option value="__custom__">Other (custom)</option></select>
    </div>
    <div id="customNameRow" style="display:none;margin-bottom:12px">
      <label>Custom Program Name</label>
      <input type="text" id="customName" placeholder="Program name">
    </div>
    <div style="margin-bottom:20px">
      <label>Current Points Balance</label>
      <input type="number" id="pointsBal" placeholder="50000">
    </div>
    <div style="margin-bottom:20px">
      <label>Planning Value (¢ per point) <span style="color:var(--muted);font-size:0.72rem">editable assumption, not a guaranteed redemption</span></label>
      <input type="number" id="pointsValueCents" placeholder="1.0" min="0" step="0.1">
    </div>
    <div style="display:flex;gap:10px;justify-content:flex-end">
      <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
      <button class="btn btn-gold" onclick="savePoints()">Add</button>
    </div>
  `);
  document.getElementById('progSelect').addEventListener('change', function() {
    document.getElementById('customNameRow').style.display = this.value === '__custom__' ? 'block' : 'none';
    const program = findProgram(this.value);
    document.getElementById('pointsValueCents').value = program ? (program.defaultValuePerPoint * 100).toFixed(2) : '1.00';
  });
  const selectedProgram = findProgram(document.getElementById('progSelect').value);
  document.getElementById('pointsValueCents').value = selectedProgram ? (selectedProgram.defaultValuePerPoint * 100).toFixed(2) : '1.00';
}

function savePoints() {
  const sel = document.getElementById('progSelect').value;
  const name = sel === '__custom__' ? (document.getElementById('customName').value || 'Custom') : sel;
  const bal = parseFloat(document.getElementById('pointsBal').value) || 0;
  const program = findProgram(name);
  const valuePerPoint = Math.max(0, (parseFloat(document.getElementById('pointsValueCents').value) || 0) / 100);
  state.points.push(normalizePointsItem({ name, bal, type: program?.type, valuePerPoint }));
  closeModal();
  renderPoints();
}

function renderPoints() {
  const inv = document.getElementById('pointsInventory');
  if(!state.points.length) {
    inv.innerHTML = '<div class="alert alert-info">Add your current points balances from each loyalty program you have.</div>';
    document.getElementById('pointsSummary').innerHTML = '';
    updateVacation();
    schedulePersistence();
    return;
  }

  const portfolio = summarizePortfolio(state.points);
  const totalValue = portfolio.totalValue;

  inv.innerHTML = state.points.map((p, i) => {
    const normalized = normalizePointsItem(p);
    const val = normalized.bal * normalized.valuePerPoint;
    const type = normalized.type;
    const typeTag = type === 'transferable' ? 'tag-gold' : type === 'airline' ? 'tag-blue' : 'tag-green';
    return `
      <div class="point-card">
        <div>
          <div class="name">${escapeHtml(p.name)}</div>
          <div class="sub"><span class="tag ${typeTag}">${escapeHtml(type)}</span></div>
        </div>
        <div style="text-align:right">
          <div class="prog">${normalized.bal.toLocaleString()}</div>
          <div class="sub">~${fmt(val)} at ${(normalized.valuePerPoint * 100).toFixed(2)}¢/pt</div>
        </div>
        <button class="btn btn-danger btn-sm" style="margin-left:12px" onclick="removePoints(${i})">✕</button>
      </div>`;
  }).join('');

  document.getElementById('pointsSummary').innerHTML = `
    <div class="result-box">
      <div class="result-row total"><span class="key">Total Portfolio Value</span><span class="value">~${fmt(totalValue)}</span></div>
      <div class="result-row"><span class="key">Programs Tracked</span><span class="value">${portfolio.programCount}</span></div>
    </div>`;

  updateVacation();
  schedulePersistence();
}

function removePoints(i) {
  state.points.splice(i, 1);
  renderPoints();
}

function updateVacation() {
  const dest = document.getElementById('destination').value.trim();
  const travelers = parseFloat(document.getElementById('travelers').value) || 2;
  const nights = parseFloat(document.getElementById('tripNights').value) || 7;
  const tclass = document.getElementById('travelClass').value;
  const cashCost = parseFloat(document.getElementById('cashCost').value) || 0;
  const month = document.getElementById('travelMonth').value;
  const portfolio = summarizePortfolio(state.points);
  const totalValue = portfolio.totalValue;
  const valueComparison = comparePortfolioToCashCost(state.points, cashCost);

  if(!dest) {
    state.overview.vacation = {
      ready: false,
      destination: '',
      travelers,
      nights,
      programCount: portfolio.programCount,
      totalValue,
      cashCost,
      valueGap: valueComparison.valueGap,
      coverageRatio: valueComparison.coverageRatio
    };
    renderOverview();
    document.getElementById('tripAnalysis').innerHTML = '<div class="alert alert-info">Enter your destination above to see your options.</div>';
    renderCCRecs();
    return;
  }

  state.overview.vacation = {
    ready: false,
    destination: dest,
    travelers,
    nights,
    programCount: portfolio.programCount,
    totalValue,
    cashCost,
    valueGap: valueComparison.valueGap,
    coverageRatio: valueComparison.coverageRatio
  };

  // Best programs for destination
  const bestPrograms = suggestPrograms(dest);

  // Seasonal tip
  let seasonTip = '';
  if(month) {
    const destLower = dest.toLowerCase();
    if(['july','august','june'].includes(month.toLowerCase()) && (destLower.includes('paris') || destLower.includes('europe') || destLower.includes('rome'))) {
      seasonTip = '<div class="alert alert-warn">📅 Summer is often a high-demand period for European destinations. Compare cash and award availability directly with the airline before transferring points.</div>';
    } else if(['march','april'].includes(month.toLowerCase()) && (destLower.includes('japan') || destLower.includes('tokyo'))) {
      seasonTip = '<div class="alert alert-warn">🌸 Cherry-blossom season can be extremely competitive. Check live airline and hotel calendars before moving transferable points.</div>';
    } else if(['december','january','february'].includes(month.toLowerCase()) && destLower.includes('maldives')) {
      seasonTip = '<div class="alert alert-warn">🏝️ Winter can be a high-demand Maldives period. Compare the full award cost, taxes, transfers, and cancellation rules before booking.</div>';
    }
  }

  state.overview.vacation = {
    ready: true,
    destination: dest,
    travelers,
    nights,
    programCount: portfolio.programCount,
    totalValue,
    cashCost,
    valueGap: valueComparison.valueGap,
    coverageRatio: valueComparison.coverageRatio
  };
  renderOverview();

  document.getElementById('tripAnalysis').innerHTML = `
    <div class="grid-3" style="margin-bottom:16px;">
      <div class="stat">
        <div class="lbl">Programs Tracked</div>
        <div class="val gold">${portfolio.programCount}</div>
      </div>
      <div class="stat">
        <div class="lbl">Planning Value</div>
        <div class="val gold">~${fmt(totalValue)}</div>
      </div>
      <div class="stat">
        <div class="lbl">Travelers / Nights</div>
        <div class="val">${travelers} / ${nights}</div>
      </div>
    </div>
    ${seasonTip}
    ${cashCost > 0 ? `<div class="result-box" style="margin-bottom:16px"><div class="result-row"><span class="key">Estimated Cash Cost</span><span class="value">${fmt(cashCost)}</span></div><div class="result-row"><span class="key">Portfolio Planning Value</span><span class="value">~${fmt(totalValue)}</span></div><div class="result-row total"><span class="key">Value Coverage</span><span class="value">${Math.round((valueComparison.coverageRatio || 0) * 100)}%</span></div></div>` : '<div class="alert alert-info">Enter an estimated cash cost to compare it with the portfolio\'s editable planning-value assumptions.</div>'}
    <div style="margin-bottom:16px">
      <h3 style="font-size:0.75rem;letter-spacing:0.1em;text-transform:uppercase;color:var(--gold);margin-bottom:12px">Award-search starting points for ${escapeHtml(dest)}</h3>
      ${bestPrograms.map(p=>`<div style="padding:10px 14px;background:var(--surface2);border-radius:8px;margin-bottom:8px;font-size:0.85rem;border:1px solid var(--border)">${p}</div>`).join('')}
    </div>
    <div class="alert alert-info">Balances from different programs are intentionally not added together. Confirm award inventory and transfer eligibility before moving points; transfers are often irreversible.</div>
  `;

  renderCCRecs();
}

function suggestPrograms(dest) {
  const d = dest.toLowerCase();
  if(d.includes('japan') || d.includes('tokyo') || d.includes('osaka')) {
    return [
      '✈️ Search the operating airline and its current alliance partners for the same dates; partner access and pricing can differ.',
      '🔄 Compare transferable-program partners before moving points, then confirm the transfer ratio and expected timing.',
      '🏨 Search hotel programs and cash rates separately; airline miles and hotel points are not interchangeable.',
    ];
  } else if(d.includes('maldives')) {
    return [
      '🏨 Compare resort award availability, mandatory transfers, meal plans, and taxes—the room award may not represent the full trip cost.',
      '✈️ Search long-haul and positioning flights as separate components before committing transferable points.',
      '💵 Compare the all-in cash price with the editable planning value of each points balance.',
    ];
  } else if(d.includes('paris') || d.includes('france') || d.includes('europe')) {
    return [
      '✈️ Compare nonstop cash fares with airline and partner-award searches for the exact travel dates.',
      '🚆 Price intra-Europe transportation separately; a long-haul award does not cover ground connections.',
      '🏨 Compare hotel cash rates, points rates, and cancellation rules night by night.',
    ];
  } else if(d.includes('hawaii')) {
    return [
      '✈️ Search each airline serving your origin because award inventory and baggage rules vary by route.',
      '🏨 Compare resort fees and parking alongside both cash and award hotel prices.',
      '🚗 Include inter-island flights or rental-car costs in the cash estimate before comparing portfolio value.',
    ];
  } else if(d.includes('caribbean') || d.includes('mexico') || d.includes('cancun')) {
    return [
      '✈️ Compare nonstop cash and award options across the airlines serving your origin.',
      '🏨 For all-inclusive properties, compare what the award includes against the complete cash package.',
      '🛡️ Review cancellation, hurricane-season, and travel-insurance terms before transferring points.',
    ];
  } else {
    return [
      '🔎 Search cash prices first to establish a baseline for the exact dates and party size.',
      '✈️ Search airline programs and their current partners before transferring any flexible currency.',
      '🏨 Compare hotel points and cash prices independently from flight awards.',
    ];
  }
}

function renderCCRecs() {
  document.getElementById('ccRecommendations').innerHTML = `
    <div class="issuer-link-grid">
      ${ISSUER_LINKS.map((issuer) => `
        <a class="issuer-link" href="${escapeAttr(issuer.url)}" target="_blank" rel="noopener noreferrer">
          <span>${escapeHtml(issuer.name)}</span>
          <span aria-hidden="true">↗</span>
        </a>
      `).join('')}
    </div>
    <div class="alert alert-info" style="margin-top:12px;font-size:0.8rem">
      Opening an issuer link does not send your dashboard data. Review the live annual fee, welcome offer, eligibility language, transfer partners, and terms before applying.
    </div>`;
}

  Object.assign(app, {
    addPoints,
    removePoints,
    renderCCRecs,
    renderPoints,
    savePoints,
    suggestPrograms,
    updateVacation
  });
}
