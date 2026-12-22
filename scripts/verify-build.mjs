import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(process.cwd(), 'dist');
const failures = [];

function check(name, condition, detail = '') {
  if (condition) {
    console.log(`PASS ${name}`);
  } else {
    failures.push(`${name}${detail ? `: ${detail}` : ''}`);
    console.error(`FAIL ${name}${detail ? `: ${detail}` : ''}`);
  }
}

if (!fs.existsSync(distDir)) {
  console.error('dist/ not found — run pnpm build first.');
  process.exit(1);
}

const htmlFiles = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith('.html')) htmlFiles.push(path.relative(distDir, full));
  }
}
walk(distDir);

check('single HTML entry (index.html only)', htmlFiles.length === 1 && htmlFiles[0] === 'index.html', htmlFiles.join(', '));

const html = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
const resourceCount = (html.match(/data-resource-item(?:\s|>)/g) ?? []).length;
const sectionCount = (html.match(/data-category-section(?:\s|>)/g) ?? []).length;
const filterCount = (html.match(/data-filter="(?!all)/g) ?? []).length;

check('10 content sections rendered', sectionCount === 10, `got ${sectionCount}`);
check('183 resources rendered', resourceCount === 183, `got ${resourceCount}`);
check('10 category filters rendered', filterCount === 10, `got ${filterCount}`);
check('search input present', html.includes('id="resource-search"'));
check('empty state present', html.includes('id="resource-empty"'));
check('contribution band present', html.includes('id="contribute"'));
check('no multi-page internal links', !/href="\/(resources|categories|contribute|about)\b/.test(html));
check('viewport meta present', /<meta name="viewport" content="width=device-width, initial-scale=1"/.test(html));
check('no viewport-height locked hero', !/100svh|100vh/.test(html));

const cssFiles = [];
function walkCss(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkCss(full);
    else if (entry.name.endsWith('.css')) cssFiles.push(fs.readFileSync(full, 'utf8'));
  }
}
walkCss(distDir);
const css = cssFiles.join('\n');
check('compact typography applied', /\.sw-item-title/.test(css) && /\.sw-grid/.test(css));
check('responsive breakpoints present', css.includes('560px') && css.includes('760px') && css.includes('520px'));
check('iframe-safe overflow rules present', /overflow-x:\s*hidden/.test(css) && /overflow-wrap:\s*anywhere/.test(css));
check('reduced motion support present', css.includes('prefers-reduced-motion'));

for (const required of ['README.md', 'CODE_OF_CONDUCT.md', 'LICENSE', '.github/ISSUE_TEMPLATE/new-content-request.md']) {
  check(`preserved: ${required}`, fs.existsSync(path.resolve(process.cwd(), required)));
}

if (failures.length > 0) {
  console.error(`\n${failures.length} verification check(s) failed.`);
  process.exit(1);
}
console.log('\nAll build verification checks passed.');
