import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const projectRoot = new URL('../', import.meta.url);
const htmlPath = new URL('../finance-dashboard.html', import.meta.url);
const html = readFileSync(htmlPath, 'utf8');
const gitignore = readFileSync(new URL('../.gitignore', import.meta.url), 'utf8');
const issues = [];

const requiredFiles = [
  new URL('../assets/styles/dashboard.css', import.meta.url),
  new URL('../assets/scripts/finance-core.js', import.meta.url),
  new URL('../assets/scripts/tax-data.js', import.meta.url),
  new URL('../assets/scripts/tax-engine.js', import.meta.url),
  new URL('../assets/scripts/travel-core.js', import.meta.url),
  new URL('../assets/scripts/dashboard/shared.mjs', import.meta.url),
  new URL('../assets/scripts/dashboard/features.mjs', import.meta.url),
  new URL('../assets/scripts/dashboard/tax.mjs', import.meta.url),
  new URL('../assets/scripts/dashboard/travel.mjs', import.meta.url),
  new URL('../assets/scripts/dashboard/planning.mjs', import.meta.url),
  new URL('../assets/scripts/dashboard/export.mjs', import.meta.url),
  new URL('../assets/scripts/dashboard/app.mjs', import.meta.url),
  new URL('../data/defaults.js', import.meta.url),
  new URL('../data/local.example.js', import.meta.url),
  new URL('../tests/finance-core.test.mjs', import.meta.url),
  new URL('../tests/tax-data.test.mjs', import.meta.url),
  new URL('../tests/tax-engine.test.mjs', import.meta.url),
  new URL('../tests/travel-core.test.mjs', import.meta.url),
  new URL('../tests/planning.test.mjs', import.meta.url),
  new URL('../tests/dashboard-contract.test.mjs', import.meta.url)
];

for(const fileUrl of requiredFiles) {
  if(!existsSync(fileUrl)) {
    issues.push(`Missing required file: ${fileUrl.pathname}`);
  }
}

if(/<style>/i.test(html)) {
  issues.push('Inline <style> block should be removed in favor of assets/styles/dashboard.css.');
}

if(!html.includes('./assets/styles/dashboard.css')) {
  issues.push('finance-dashboard.html does not reference ./assets/styles/dashboard.css.');
}

if(!html.includes('./assets/scripts/finance-core.js')) {
  issues.push('finance-dashboard.html does not reference ./assets/scripts/finance-core.js.');
}

if(!html.includes('./assets/scripts/tax-data.js')) {
  issues.push('finance-dashboard.html does not reference ./assets/scripts/tax-data.js.');
}

if(!html.includes('./assets/scripts/tax-engine.js')) {
  issues.push('finance-dashboard.html does not reference ./assets/scripts/tax-engine.js.');
}

if(!html.includes('./assets/scripts/travel-core.js')) {
  issues.push('finance-dashboard.html does not reference ./assets/scripts/travel-core.js.');
}

if(!html.includes('./data/defaults.js')) {
  issues.push('finance-dashboard.html does not reference ./data/defaults.js.');
}

if(!html.includes('./data/local.js')) {
  issues.push('finance-dashboard.html does not reference ./data/local.js.');
}

if(!/<script type="module" src="\.\/assets\/scripts\/dashboard\/app\.mjs(?:\?[^"<]+)?"><\/script>/.test(html)) {
  issues.push('finance-dashboard.html does not load the dashboard module entrypoint.');
}

if(/fonts\.googleapis\.com/i.test(html)) {
  issues.push('finance-dashboard.html should not depend on Google Fonts.');
}

if(!html.includes('value="2026"')) {
  issues.push('finance-dashboard.html does not expose the 2026 tax year option.');
}

if(!gitignore.includes('data/local.js')) {
  issues.push('.gitignore must ignore data/local.js.');
}

for(const forbidden of [
  "const APP_PIN = '",
  'Jon Checking',
  'Emily Student Loans',
  'Conscious Spending Plan',
  'const TAX_DATA = {',
  'const CA_STD_DEDUCTION =',
  'const CA_SDI_RATE ='
]) {
  if(html.includes(forbidden)) {
    issues.push(`finance-dashboard.html still contains tracked private seed content: ${forbidden}`);
  }
}

if(/<script(?![^>]*\bsrc=)[^>]*>/i.test(html)) {
  issues.push('finance-dashboard.html should not contain inline <script> blocks.');
}

if(issues.length) {
  for(const issue of issues) {
    console.error(`lint: ${issue}`);
  }
  process.exit(1);
}

for(const file of [
  'assets/scripts/finance-core.js',
  'assets/scripts/tax-data.js',
  'assets/scripts/tax-engine.js',
  'assets/scripts/travel-core.js',
  'assets/scripts/dashboard/shared.mjs',
  'assets/scripts/dashboard/features.mjs',
  'assets/scripts/dashboard/tax.mjs',
  'assets/scripts/dashboard/travel.mjs',
  'assets/scripts/dashboard/planning.mjs',
  'assets/scripts/dashboard/export.mjs',
  'assets/scripts/dashboard/app.mjs',
  'scripts/lint.mjs',
  'tests/finance-core.test.mjs',
  'tests/tax-data.test.mjs',
  'tests/tax-engine.test.mjs',
  'tests/travel-core.test.mjs',
  'tests/planning.test.mjs',
  'tests/dashboard-contract.test.mjs'
]) {
  execFileSync(process.execPath, ['--check', file], {
    cwd: projectRoot,
    stdio: 'inherit'
  });
}
