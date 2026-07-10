# Wealth HQ

Wealth HQ is a local-first household finance dashboard for budgeting, cash-flow timing, net worth, tax planning, scenarios, goals, retirement, travel rewards, and spreadsheet/JSON snapshots.

## Run locally

1. Copy `data/local.example.js` to `data/local.js`.
2. Replace the sample values with your own local-only values.
3. Serve the repository over localhost; ES modules do not work reliably by opening the HTML file directly.

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

Then open `http://127.0.0.1:8765/`.

## Privacy model

- `data/local.js` and `*.xlsx` are intentionally ignored by Git.
- Dashboard edits and imported snapshots are stored unencrypted in browser `localStorage`.
- JSON snapshots are plaintext financial records.
- The optional four-digit PIN is only a privacy screen. It is not authentication or encryption and must not be relied on for an internet-facing deployment.
- Never deploy a working directory that contains `data/local.js`.

See [PRIVACY.md](./PRIVACY.md) before publishing or sharing this repository.

## Calculation boundaries

The tax planner is an educational planning estimate, not tax-preparation software. It models ordinary federal brackets, selected deductions and credits, a simplified California community-property allocation, and California tax schedules for years present in `tax-data.js`. It does not model every return item, including AMT, NIIT, separate-property allocations, every income phaseout, or every eligibility test.

Travel-reward currencies are kept separate. The dashboard compares editable per-point planning values with an entered cash estimate; it does not claim that unrelated currencies can be combined or quote live card offers.

Tax-rule inputs were last reviewed on 2026-07-09 against official guidance from the [IRS inflation-adjustment release](https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill), [IRS Publication 503](https://www.irs.gov/publications/p503), [IRS Publication 590-A](https://www.irs.gov/publications/p590a), the [Schedule A instructions](https://www.irs.gov/instructions/i1040sca), and the [California Franchise Tax Board](https://www.ftb.ca.gov/). Re-check the source year before relying on a future projection.

## Verification

```sh
npm run check
```

This runs syntax/structure linting, a tracked-file privacy scan, and unit/contract tests.

## Project structure

- `finance-dashboard.html` — accessible page shell and planner forms
- `assets/styles/dashboard.css` — visual system and responsive layout
- `assets/scripts/finance-core.js` — pure finance calculations
- `assets/scripts/tax-engine.js` — pure eligibility and tax-rule helpers
- `assets/scripts/travel-core.js` — points-currency normalization and valuation
- `assets/scripts/dashboard/` — shared state plus feature, tax, travel, planning, and export modules
- `data/defaults.js` — safe zero-value defaults
- `data/local.js` — ignored local financial values
- `tests/` — calculation and page-contract tests
