import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const axeSource = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const distDir = path.resolve(process.cwd(), 'dist');

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('dist/index.html not found — run pnpm build first.');
  process.exit(1);
}

const harnessHtml = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>iframe embed harness</title>
<style>
body{margin:0;padding:16px;background:#222;color:#eee;font-family:system-ui;display:flex;flex-wrap:wrap;gap:16px;align-items:start}
figure{margin:0;border:2px solid #555;background:#111}
figcaption{font:11px monospace;padding:5px 7px;color:#ddd}
iframe{display:block;width:100%;border:0;background:#f2eadb}
.f1{width:760px}.f2{width:340px}.f3{width:1000px}
.h-420{height:420px}.h-480{height:480px}.h-240{height:240px}
</style></head>
<body>
<figure class="f1"><figcaption>embed 760×420</figcaption><iframe title="Awesome Platform Engineering 嵌入示例（760×420）" class="h-420" src="/"></iframe></figure>
<figure class="f2"><figcaption>embed 340×480 (narrow)</figcaption><iframe title="Awesome Platform Engineering 嵌入示例（340×480）" class="h-480" src="/"></iframe></figure>
<figure class="f3"><figcaption>embed 1000×240 (low height)</figcaption><iframe title="Awesome Platform Engineering 嵌入示例（1000×240）" class="h-240" src="/"></iframe></figure>
</body></html>`;

const mime = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};

const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://127.0.0.1').pathname);
  if (pathname === '/__embed_harness.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(harnessHtml);
    return;
  }
  const relative = pathname === '/' ? '/index.html' : pathname;
  const file = path.resolve(distDir, `.${relative}`);
  if (!file.startsWith(`${distDir}${path.sep}`) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }
  res.writeHead(200, { 'Content-Type': mime[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

function getFreePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      probe.close(() => resolve(port));
    });
  });
}

function findChrome() {
  const candidates = [process.env.CHROME_BIN, 'google-chrome-stable', 'google-chrome', 'chromium', 'chromium-browser'].filter(Boolean);
  for (const candidate of candidates) {
    const result = spawnSync(candidate, ['--version'], { stdio: 'ignore' });
    if (result.status === 0) return candidate;
  }
  return undefined;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let chrome;
let profileDir;
let ws;
let serverUrl;
let failed = 0;

function check(name, condition, detail = '') {
  console.log(`${condition ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!condition) failed += 1;
}

try {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  serverUrl = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`;

  const chromeBin = findChrome();
  if (!chromeBin) {
    throw new Error('No Chrome/Chromium found. Set CHROME_BIN or install Google Chrome.');
  }

  const debugPort = await getFreePort();
  profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'awesome-pe-chrome-'));
  chrome = spawn(chromeBin, [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${profileDir}`,
    'about:blank',
  ], { stdio: 'ignore' });

  let target;
  for (let i = 0; i < 80; i++) {
    try {
      const list = await fetch(`http://127.0.0.1:${debugPort}/json/list`).then((r) => r.json());
      target = list.find((item) => item.type === 'page');
      if (target) break;
    } catch {}
    await sleep(100);
  }
  if (!target) throw new Error('Chrome did not start a page target.');

  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });

  let nextId = 1;
  const pending = new Map();
  ws.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(JSON.stringify(message.error)));
      else resolve(message.result);
    }
  });

  const send = (method, params = {}) => {
    const id = nextId++;
    ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
  };
  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    }
    return result.result.value;
  };
  const setViewport = async (width, height, mobile = false) => {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
    await sleep(120);
  };
  const navigate = async (url) => {
    await send('Page.navigate', { url });
    await sleep(700);
  };
  const pressKey = async (key, code, vk, text = '') => {
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    if (text) {
      await send('Input.dispatchKeyEvent', { type: 'char', key, code, text, unmodifiedText: text, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    }
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    await sleep(100);
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: axeSource });

  // 1. Readability, layout flow, targets, DOM order
  await setViewport(1440, 900);
  await navigate(`${serverUrl}/`);
  for (let i = 0; i < 50; i++) {
    if (await evaluate(`Boolean(document.querySelector('[data-category-section][data-category="conf-event"]'))`)) break;
    await sleep(100);
  }

  const pageCounts = await evaluate(`(() => {
    const section = (slug) => document.querySelector('[data-category-section][data-category="' + slug + '"]');
    const cardsIn = (slug) => section(slug).querySelectorAll('[data-resource]').length;
    const totalIn = (slug) => Number(section(slug).dataset.total);
    return {
      total: Number(document.getElementById('resource-sections').dataset.total),
      cards: document.querySelectorAll('[data-resource]').length,
      sections: document.querySelectorAll('[data-category-section]').length,
      confEventVisible: cardsIn('conf-event'),
      confEventTotal: totalIn('conf-event'),
      articleVisible: cardsIn('article'),
      articleTotal: totalIn('article'),
    };
  })()`);

  const typography = await evaluate(`(() => {
    const info = (sel) => { const s = getComputedStyle(document.querySelector(sel)); const fs = parseFloat(s.fontSize); return { fs, lh: parseFloat(s.lineHeight), ratio: parseFloat(s.lineHeight) / fs }; };
    const visibleText = [...document.querySelectorAll('body *')].filter((el) => {
      if (el.closest('[aria-hidden="true"]')) return false;
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden') return false;
      return [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    });
    const minFont = Math.min(...visibleText.map((el) => parseFloat(getComputedStyle(el).fontSize)));
    return { body: info('body'), title: info('.sw-item-title'), desc: info('.sw-item-desc'), chip: info('.sw-chip'), minFont };
  })()`);
  check('body 14px with 1.65 line-height', typography.body.fs >= 14 && typography.body.ratio >= 1.55, JSON.stringify(typography.body));
  check('resource title >= 16px and description >= 13.5px', typography.title.fs >= 16 && typography.desc.fs >= 13.5 && typography.desc.ratio >= 1.55, JSON.stringify({ title: typography.title, desc: typography.desc }));
  check('no non-decorative text below 11px', typography.minFont >= 11, String(typography.minFont));

  const masonry = await evaluate(`(() => {
    const baseList = document.querySelector('.sw-list');
    const baseStyle = getComputedStyle(baseList);
    let maxGap = 0;
    let minGap = Infinity;
    let overlaps = 0;
    let orderMonotonic = true;
    let sectionsWithGaps = 0;
    const heights = [];
    const sections = [];
    for (const list of document.querySelectorAll('.sw-list')) {
      const style = getComputedStyle(list);
      const items = [...list.querySelectorAll(':scope > .sw-item')];
      const rects = items.map((el) => el.getBoundingClientRect()).filter((rect) => rect.width > 0);
      if (rects.length === 0) continue;
      const lefts = [...new Set(rects.map((rect) => Math.round(rect.left)))].sort((a, b) => a - b);
      const byColumn = new Map();
      let prevLeft = -Infinity;
      for (const rect of rects) {
        const key = Math.round(rect.left);
        if (!byColumn.has(key)) byColumn.set(key, []);
        byColumn.get(key).push(rect);
        if (rect.left < prevLeft - 2) orderMonotonic = false;
        prevLeft = rect.left;
        heights.push(Math.round(rect.height));
      }
      const gap = parseFloat(style.columnGap);
      const columnGapOk = lefts.length <= 1 || lefts.slice(1).every((left, i) => {
        const prevCol = byColumn.get(lefts[i]);
        const width = prevCol?.[0]?.width ?? 0;
        return Math.abs((left - lefts[i] - width) - gap) <= 2;
      });
      const verticalGaps = [];
      for (const arr of byColumn.values()) {
        arr.sort((a, b) => a.top - b.top);
        for (let i = 1; i < arr.length; i++) {
          const g = arr[i].top - arr[i - 1].bottom;
          verticalGaps.push(g);
          maxGap = Math.max(maxGap, Math.abs(g));
          minGap = Math.min(minGap, Math.abs(g));
          if (g < -1) overlaps += 1;
        }
      }
      if (verticalGaps.length > 0) sectionsWithGaps += 1;
      for (let i = 0; i < rects.length; i++) {
        for (let j = i + 1; j < rects.length; j++) {
          const a = rects[i]; const b = rects[j];
          const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (ox > 1 && oy > 1) overlaps += 1;
        }
      }
      sections.push({ id: list.closest('.sw-section')?.id, columnCount: style.columnCount, actualColumns: lefts.length, cards: rects.length, columnGapOk });
    }
    return {
      baseColumnCount: baseStyle.columnCount,
      baseDisplay: baseStyle.display,
      baseGap: parseFloat(baseStyle.columnGap),
      maxGap: Math.round(maxGap * 100) / 100,
      minGap: minGap === Infinity ? null : Math.round(minGap * 100) / 100,
      overlaps, orderMonotonic, sectionsWithGaps,
      distinctHeights: new Set(heights).size,
      specSection: sections.find((s) => s.id === 'section-specification-solution-project'),
      allColumnGapsOk: sections.every((s) => s.columnGapOk),
      allThreeColumn: sections.filter((s) => s.cards >= 6).every((s) => s.actualColumns === 3),
    };
  })()`);
  check('multi-column masonry card wall at desktop (3 columns, natural heights)', masonry.baseDisplay === 'block' && masonry.baseColumnCount === '3' && masonry.baseGap === 12 && masonry.specSection?.actualColumns === 3 && masonry.allThreeColumn && masonry.distinctHeights > 5, JSON.stringify(masonry));
  check('uniform 12px card gaps, no overlaps, DOM order = visual column order', masonry.sectionsWithGaps >= 8 && masonry.maxGap <= 13 && masonry.minGap >= 11 && masonry.allColumnGapsOk && masonry.overlaps === 0 && masonry.orderMonotonic, JSON.stringify({ maxGap: masonry.maxGap, minGap: masonry.minGap, overlaps: masonry.overlaps, orderMonotonic: masonry.orderMonotonic, columnGapsOk: masonry.allColumnGapsOk }));

  for (const scenario of [
    { width: 768, height: 900, mobile: false, expected: '2' },
    { width: 1024, height: 768, mobile: false, expected: '2' },
    { width: 390, height: 844, mobile: true, expected: '1' },
    { width: 320, height: 720, mobile: true, expected: '1' },
  ]) {
    await setViewport(scenario.width, scenario.height, scenario.mobile);
    await navigate(`${serverUrl}/`);
    const result = await evaluate(`(() => {
      const base = getComputedStyle(document.querySelector('.sw-list'));
      const list = document.querySelector('#section-specification-solution-project .sw-list');
      const rows = [...list.querySelectorAll(':scope > .sw-item')].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0);
      const lefts = [...new Set(rows.map((r) => Math.round(r.left)))];
      const byCol = new Map();
      let maxGap = 0; let overlaps = 0;
      for (const r of rows) { const k = Math.round(r.left); if (!byCol.has(k)) byCol.set(k, []); byCol.get(k).push(r); }
      for (const arr of byCol.values()) {
        arr.sort((a, b) => a.top - b.top);
        for (let i = 1; i < arr.length; i++) { const g = arr[i].top - arr[i - 1].bottom; maxGap = Math.max(maxGap, Math.abs(g)); if (g < -1) overlaps++; }
      }
      return { columnCount: base.columnCount, actualColumns: lefts.length, maxGap: Math.round(maxGap * 100) / 100, overlaps, sw: document.documentElement.scrollWidth, w: window.innerWidth };
    })()`);
    check(`masonry ${scenario.width}px uses ${scenario.expected} column(s) without gaps/overflow`, result.columnCount === scenario.expected && String(result.actualColumns) === scenario.expected && result.maxGap <= 13 && result.overlaps === 0 && result.sw <= result.w + 1, JSON.stringify(result));
  }
  await setViewport(1440, 900);
  await navigate(`${serverUrl}/`);

  const targetIssues = await evaluate(`(() => {
    const issues = [];
    for (const el of document.querySelectorAll('a[href], button, input, [tabindex]:not([tabindex="-1"])')) {
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || el.closest('[hidden]')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const inlineException = el.closest('.sw-prose') !== null || (el.tagName === 'A' && el.closest('.sw-footer p') !== null);
      if (!inlineException && (rect.width < 24 || rect.height < 24)) {
        issues.push({ tag: el.tagName, text: el.textContent.trim().slice(0, 24), w: Math.round(rect.width), h: Math.round(rect.height) });
      }
    }
    return issues;
  })()`);
  check('interactive targets >= 24x24px (except inline text links)', targetIssues.length === 0, JSON.stringify(targetIssues.slice(0, 5)));

  // 2. WCAG 2.2 AA automated audit (axe-core) across viewports and states
  const axeScenarios = [
    { name: 'desktop 1440', width: 1440, height: 900, mobile: false },
    { name: 'tablet 768', width: 768, height: 900, mobile: false },
    { name: 'mobile 390', width: 390, height: 844, mobile: true },
    { name: 'narrow 320', width: 320, height: 720, mobile: true },
  ];
  for (const scenario of axeScenarios) {
    await setViewport(scenario.width, scenario.height, scenario.mobile);
    await navigate(`${serverUrl}/`);
    const violations = await evaluate(`(async () => {
      const result = await axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] },
      });
      return result.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length }));
    })()`);
    check(`axe-core WCAG 2.2 AA audit — ${scenario.name}`, violations.length === 0, JSON.stringify(violations));
  }

  // 3. Keyboard: skip link, logical order, visible focus, operability, status messaging
  await setViewport(1440, 900);
  await navigate(`${serverUrl}/`);
  const tabStops = [];
  for (let i = 0; i < 12; i++) {
    await pressKey('Tab', 'Tab', 9);
    tabStops.push(await evaluate(`(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const s = getComputedStyle(el);
      return {
        tag: el.tagName, id: el.id, cls: typeof el.className === 'string' ? el.className : '',
        text: (el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || '').replace(/\\s+/g, ' ').trim().slice(0, 24),
        outline: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2,
      };
    })()`));
  }
  const validStops = tabStops.filter(Boolean);
  check('skip link is the first tab stop', validStops[0]?.text.includes('跳到资源列表') && validStops[0]?.cls.includes('sw-skip'));
  check('header -> hero -> search -> filters focus order', validStops.some((s) => s.text.includes('Awesome Platform')) && validStops.some((s) => s.id === 'resource-search') && validStops.some((s) => s.text.startsWith('全部')) && !validStops.some((s) => s.text === '打开'));
  check('all keyboard-focused controls show >= 2px outline', validStops.every((s) => s.outline));

  await navigate(`${serverUrl}/`);
  await pressKey('Tab', 'Tab', 9);
  await pressKey('Enter', 'Enter', 13, '\r');
  const skipResult = await evaluate(`({ activeId: document.activeElement?.id, hash: location.hash })`);
  check('skip link moves focus to main content', skipResult.activeId === 'resources' && skipResult.hash === '#resources', JSON.stringify(skipResult));

  const statusRole = await evaluate(`(() => { const el = document.getElementById('resource-count'); return { role: el.getAttribute('role'), live: el.getAttribute('aria-live'), text: el.textContent.trim() }; })()`);
  check('result count is polite live status', statusRole.role === 'status' && statusRole.live === 'polite' && statusRole.text === `${pageCounts.total} 条资源`, JSON.stringify(statusRole));

  await evaluate(`document.querySelector('[data-filter="conf-event"]').focus()`);
  await pressKey('Enter', 'Enter', 13, '\r');
  await sleep(120);
  const filterState = await evaluate(`({ label: document.getElementById('resource-count').textContent.trim(), pressed: document.querySelector('[data-filter="conf-event"]').getAttribute('aria-pressed'), visible: document.querySelectorAll('[data-resource]:not([hidden])').length })`);
  check('category filter keyboard operable with aria-pressed + status update', filterState.label === `${String(pageCounts.confEventTotal).padStart(3, '0')} / ${pageCounts.total} 条资源` && filterState.pressed === 'true' && filterState.visible === pageCounts.confEventVisible, JSON.stringify(filterState));

  await evaluate(`document.querySelector('[data-filter="all"]').focus()`);
  await pressKey('Enter', 'Enter', 13, '\r');
  await evaluate(`document.getElementById('resource-search').focus()`);
  await send('Input.insertText', { text: 'backstage' });
  await sleep(150);
  const searchState = await evaluate(`({ value: document.getElementById('resource-search').value, label: document.getElementById('resource-count').textContent.trim(), visible: document.querySelectorAll('[data-resource]:not([hidden])').length })`);
  check('search keyboard operable with live result count', searchState.value === 'backstage' && searchState.visible > 0 && searchState.label.endsWith(`/ ${pageCounts.total} 条资源`), JSON.stringify(searchState));

  const emptyState = await evaluate(`(() => {
    const input = document.getElementById('resource-search');
    input.value = 'zzzz-no-result';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const emptyShown = !document.getElementById('resource-empty').hidden;
    const zero = document.getElementById('resource-count').textContent.trim();
    document.getElementById('resource-reset').click();
    return { emptyShown, zero, restored: document.querySelectorAll('[data-resource]:not([hidden])').length, sections: document.querySelectorAll('[data-category-section]:not([hidden])').length };
  })()`);
  check('empty state announced + reset restores all resources', emptyState.emptyShown && emptyState.zero === `000 / ${pageCounts.total} 条资源` && emptyState.restored === pageCounts.cards && emptyState.sections === pageCounts.sections, JSON.stringify(emptyState));

  // 4. Reflow (320px), 200% zoom equivalent (720px), 200% text resize, text spacing
  const overflow = [];
  for (const width of [320, 340, 360, 390, 480, 560, 720, 768, 1024, 1440]) {
    await setViewport(width, 700, width < 600);
    await navigate(`${serverUrl}/`);
    const metrics = await evaluate(`({ w: window.innerWidth, sw: document.documentElement.scrollWidth, bodySw: document.body.scrollWidth })`);
    if (metrics.sw > metrics.w + 1 || metrics.bodySw > metrics.w + 1) overflow.push({ width, ...metrics });
  }
  check('no horizontal overflow 320-1440px (320 reflow + 200% zoom equivalent 720px)', overflow.length === 0, JSON.stringify(overflow));

  await setViewport(1440, 900);
  await navigate(`${serverUrl}/`);
  const textResize = await evaluate(`(() => {
    document.documentElement.style.fontSize = '32px';
    return new Promise((resolve) => setTimeout(() => resolve({
      sw: document.documentElement.scrollWidth, w: window.innerWidth,
      bodyFs: parseFloat(getComputedStyle(document.body).fontSize),
      descFs: parseFloat(getComputedStyle(document.querySelector('.sw-item-desc')).fontSize),
    }), 150));
  })()`);
  check('200% text resize remains readable without horizontal loss', textResize.sw <= textResize.w + 1 && textResize.bodyFs === 28 && textResize.descFs >= 27, JSON.stringify(textResize));

  await navigate(`${serverUrl}/`);
  const spacing = await evaluate(`(() => {
    const style = document.createElement('style');
    style.textContent = '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }';
    document.head.appendChild(style);
    const input = document.querySelector('.sw-search input').getBoundingClientRect();
    return { sw: document.documentElement.scrollWidth, w: window.innerWidth, inputHeight: input.height };
  })()`);
  check('text spacing overrides do not clip controls or overflow', spacing.sw <= spacing.w + 1 && spacing.inputHeight >= 40, JSON.stringify(spacing));

  // 5. No-JS baseline
  await send('Emulation.setScriptExecutionDisabled', { value: true });
  await setViewport(1024, 768);
  await navigate(`${serverUrl}/`);
  const noJs = await evaluate(`({ cards: document.querySelectorAll('[data-resource]').length, visible: [...document.querySelectorAll('[data-resource]')].filter((el) => el.getBoundingClientRect().height > 0).length })`);
  check('all resources remain visible without JavaScript', noJs.cards === pageCounts.cards && noJs.visible === pageCounts.cards, JSON.stringify(noJs));
  await send('Emulation.setScriptExecutionDisabled', { value: false });

  // 6. Real iframe embedding harness (same-origin)
  await setViewport(1440, 900);
  await navigate(`${serverUrl}/__embed_harness.html`);
  const frames = await evaluate(`(() => [...document.querySelectorAll('iframe')].map((frame) => {
    const doc = frame.contentDocument;
    const win = frame.contentWindow;
    const rect = frame.getBoundingClientRect();
    const base = getComputedStyle(doc.querySelector('.sw-list'));
    let maxGap = 0; let overlaps = 0; let orderMonotonic = true; const columnCounts = [];
    for (const list of doc.querySelectorAll('.sw-list')) {
      const items = [...list.querySelectorAll(':scope > .sw-item')].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0);
      const lefts = [...new Set(items.map((r) => Math.round(r.left)))].sort((a, b) => a - b);
      if (items.length >= 6) columnCounts.push(lefts.length);
      const byCol = new Map();
      let prevLeft = -Infinity;
      for (const r of items) {
        const k = Math.round(r.left);
        if (!byCol.has(k)) byCol.set(k, []);
        byCol.get(k).push(r);
        if (r.left < prevLeft - 2) orderMonotonic = false;
        prevLeft = r.left;
      }
      for (const arr of byCol.values()) {
        arr.sort((a, b) => a.top - b.top);
        for (let i = 1; i < arr.length; i++) { const g = arr[i].top - arr[i - 1].bottom; maxGap = Math.max(maxGap, Math.abs(g)); if (g < -1) overlaps++; }
      }
      for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
        const a = items[i]; const b = items[j];
        const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ox > 1 && oy > 1) overlaps++;
      }
    }
    const search = doc.getElementById('resource-search').getBoundingClientRect();
    return {
      w: Math.round(rect.width), h: Math.round(rect.height), title: frame.getAttribute('title'),
      innerW: win.innerWidth, innerH: win.innerHeight,
      scrollW: doc.documentElement.scrollWidth,
      horizontalOverflow: doc.documentElement.scrollWidth > win.innerWidth + 1,
      cards: doc.querySelectorAll('[data-resource]').length,
      count: doc.getElementById('resource-count').textContent.trim(),
      searchTop: Math.round(search.top), searchVisible: search.top < win.innerHeight,
      columnCount: base.columnCount, columnCounts: [...new Set(columnCounts)],
      maxGap: Math.round(maxGap * 100) / 100, overlaps, orderMonotonic,
    };
  }))()`);
  check('iframe embeds: all resources, no overflow, masonry columns, titles present', frames.length === 3 && frames.every((f) => f.cards === pageCounts.cards && f.count === `${pageCounts.total} 条资源` && !f.horizontalOverflow && f.maxGap <= 13 && f.overlaps === 0 && f.orderMonotonic && f.title), JSON.stringify(frames.map((f) => ({ w: f.w, h: f.h, sw: f.scrollW, iw: f.innerW, cols: f.columnCounts, gap: f.maxGap }))));
  check('iframe masonry adapts columns (760/1000 -> 2, 340 -> 1)', frames[0].columnCount === '2' && frames[0].columnCounts.every((c) => c === 2) && frames[1].columnCount === '1' && frames[2].columnCount === '2', JSON.stringify(frames.map((f) => ({ w: f.w, cc: f.columnCount, actual: f.columnCounts }))));
  check('760x420 iframe shows search control', frames[0].searchVisible, JSON.stringify({ searchTop: frames[0].searchTop, innerH: frames[0].innerH }));
  check('low-height 1000x240 iframe shows search control', frames[2].searchVisible, JSON.stringify({ searchTop: frames[2].searchTop, innerH: frames[2].innerH }));

  const iframeFilter = await evaluate(`(() => {
    const doc = document.querySelectorAll('iframe')[0].contentDocument;
    doc.querySelector('[data-filter="article"]').click();
    return { label: doc.getElementById('resource-count').textContent.trim(), visible: doc.querySelectorAll('[data-resource]:not([hidden])').length };
  })()`);
  check('filtering works inside iframe', iframeFilter.label === `${String(pageCounts.articleTotal).padStart(3, '0')} / ${pageCounts.total} 条资源` && iframeFilter.visible === pageCounts.articleVisible, JSON.stringify(iframeFilter));
} catch (error) {
  console.error(`Browser verification error: ${error instanceof Error ? error.message : String(error)}`);
  failed += 1;
} finally {
  try { ws?.close(); } catch {}
  try { chrome?.kill('SIGKILL'); } catch {}
  try { server.close(); } catch {}
  if (profileDir) fs.rmSync(profileDir, { recursive: true, force: true });
}

if (failed > 0) {
  console.error(`\n${failed} browser verification check(s) failed.`);
  process.exit(1);
}
console.log('\nAll browser accessibility, layout, zoom/reflow and iframe checks passed.');
