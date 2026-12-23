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
const totalMatch = html.match(/id="resource-sections"[^>]*data-total="(\d+)"/);
const totalResources = totalMatch ? Number(totalMatch[1]) : 0;
const resourceItemCount = (html.match(/data-resource-item(?:\s|>)/g) ?? []).length;
const cardCount = (html.match(/data-resource(?:\s|>)/g) ?? []).length;
const declaredCountSum = [...html.matchAll(/data-count="(\d+)"/g)].reduce((sum, match) => sum + Number(match[1]), 0);
const sectionCount = (html.match(/data-category-section(?:\s|>)/g) ?? []).length;
const filterCount = (html.match(/data-filter="(?!all)/g) ?? []).length;
const counterMatch = html.match(/id="resource-count"[^>]*>\s*(\d+) 条资源/);

check('resource sections and category filters are rendered', sectionCount > 0 && sectionCount === filterCount, `sections=${sectionCount}, filters=${filterCount}`);
check('declared resource total is positive', totalResources > 0, `total=${totalResources}`);
check('rendered resource items match declared total', resourceItemCount === totalResources, `items=${resourceItemCount}, declared=${totalResources}`);
check('card counts sum to declared total', cardCount > 0 && declaredCountSum === totalResources, `cards=${cardCount}, sum=${declaredCountSum}, declared=${totalResources}`);
check('resource counter matches declared total', counterMatch?.[1] === String(totalResources), counterMatch?.[0] ?? 'counter not found');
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
check('masonry card layout styles applied', /\.sw-item/.test(css) && /\.sw-list/.test(css) && /\.sw-item-head/.test(css) && /\.sw-item-index/.test(css));
check('responsive breakpoints present', css.includes('1100px') && css.includes('620px') && css.includes('560px') && css.includes('700px') && css.includes('520px') && css.includes('400px'));
check('iframe-safe overflow rules present', /overflow-x:\s*hidden/.test(css) && /overflow-wrap:\s*anywhere/.test(css));
check('reduced motion support present', css.includes('prefers-reduced-motion'));
check('readable base font size', /font-size:\.875rem/.test(css));
check('focus-visible and skip link present', css.includes('focus-visible') && css.includes('.sw-skip') && html.includes('跳到资源列表'));
check('document language and landmarks present', /<html lang="zh-CN">/.test(html) && html.includes('<main') && html.includes('<header') && html.includes('<footer'));
check('skip link targets focusable main', html.includes('href="#resources"') && /<main[^>]*id="resources"[^>]*tabindex="-1"/.test(html));
check('live status region present', html.includes('role="status"') && html.includes('aria-live="polite"'));
check('filter buttons expose pressed state and controls', html.includes('aria-pressed="true"') && html.includes('aria-controls="resource-sections"'));
check('AA contrast tokens present', css.includes('#3f4743') && css.includes('#005f52') && css.includes('#101614') && css.includes('#f2eadb'));
check('touch targets >= 24px defined', css.includes('min-height:32px') && css.includes('min-height:34px') && css.includes('min-height:40px') && css.includes('min-height:24px'));
const listRule = css.match(/\.sw-list\{([^}]*)\}/)?.[1] ?? '';
const itemRule = css.match(/\.sw-item\{([^}]*)\}/)?.[1] ?? '';
check('multi-column masonry card wall present', listRule.includes('column-count:3') && listRule.includes('column-gap:12px') && itemRule.includes('break-inside:avoid') && itemRule.includes('margin:0 0 12px'));
check('masonry reduces columns responsively', /column-count:2/.test(css) && /column-count:1/.test(css) && !/display:flex[^}]*flex-direction:column[^}]*margin-top:10px/.test(listRule));
check('card wall replaces single-column rows', html.includes('sw-item-head') && html.includes('sw-item-host') && !html.includes('sw-grid'));

for (const required of ['README.md', 'CODE_OF_CONDUCT.md', 'LICENSE', '.github/ISSUE_TEMPLATE/new-content-request.md']) {
  check(`preserved: ${required}`, fs.existsSync(path.resolve(process.cwd(), required)));
}

if (failures.length > 0) {
  console.error(`\n${failures.length} verification check(s) failed.`);
  process.exit(1);
}
console.log('\nAll build verification checks passed.');
