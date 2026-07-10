import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const trackedExtensions = /\.(?:html|js|mjs|css|json|md|ya?ml)$/i;
const tracked = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' })
  .split('\n')
  .filter(Boolean)
  .filter((file) => trackedExtensions.test(file))
  .filter((file) => file !== 'data/local.example.js');

const issues = [];
for(const file of tracked) {
  const content = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  if(/\b(?:pin|app_pin)\s*[:=]\s*['"]\d{4,}['"]/i.test(content)) {
    issues.push(`${file}: literal PIN-like value`);
  }
  if(/WEALTH_HQ_LOCAL_DATA\s*=/.test(content)) {
    issues.push(`${file}: local financial data object is tracked`);
  }
}

const ignoredLocal = execFileSync('git', ['check-ignore', 'data/local.js'], { cwd: root, encoding: 'utf8' }).trim();
if(ignoredLocal !== 'data/local.js') issues.push('data/local.js is not ignored');

if(issues.length) {
  issues.forEach((issue) => console.error(`privacy: ${issue}`));
  process.exit(1);
}

console.log('privacy: tracked working-tree files contain no local PIN or seed object');
