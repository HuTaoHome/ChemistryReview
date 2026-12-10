const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../app/src/main/assets/web');
const data = JSON.parse(fs.readFileSync(path.join(root, 'offline/miniprogram-bank.json')));
const { websiteSnapshot, validateBank, createLocalProvider } = require(path.join(root, 'offline/provider.js'));
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const main = fs.readFileSync(path.join(root, html.match(/src="(\/assets\/[^\"]+\.js)"/)[1]), 'utf8');
const matches = vm.runInNewContext(main.slice(main.indexOf('const Qm='), main.indexOf('function jd(')) + ';Zm');
(async () => {
  const bank = validateBank(websiteSnapshot(data));
  assert.equal(bank.cards.length, 375);
  assert.equal(new Set(bank.cards.map(card => card.id)).size, 375);
  assert.equal(bank.cards.filter(card => card.track === 'basic').length, 156);
  assert.equal(bank.cards.filter(card => card.track === 'adv').length, 219);
  const provider = createLocalProvider(bank, matches);
  for (const card of bank.cards) {
    assert.equal(card.answers.length, (card.prompt.match(/_{2,}/g) || []).length, card.id);
    assert((await provider.check(card.id, { inputs: card.answers })).ok.every(Boolean), card.id);
    assert((await provider.check(card.id, { inputs: card.answers.map((answer, i) => card.accept?.[i]?.[0] || answer) })).ok.every(Boolean), card.id);
    assert((await provider.check(card.id, { inputs: card.answers.map(() => '') })).ok.every(value => !value), card.id);
    if (card.options?.length) assert(card.options.some(option => matches(option, card.answers[0], card.accept?.[0])), card.id);
  }
  console.log('PASS: 375 unique cards, both tracks, blanks, answers, alternatives and options.');
  if (process.argv.includes('--unit-only')) return;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const requests = [], errors = [];
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      requests.push(url.pathname);
      const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
      if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return route.abort();
      return route.fulfill({ path: file });
    });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('https://chem-review-hh57.pages.dev/?dataSource=mini');
    const track = name => page.getByRole('button', { name, exact: true });
    await track('进阶').waitFor();
    await page.getByText('已学 0 / 219 个知识点', { exact: true }).waitFor();
    assert.equal(await page.locator('.part-list .part-row').count(), 5);
    await page.evaluate(() => {
      const key = Object.keys(localStorage).find(key => { try { return !!JSON.parse(localStorage[key]).progress; } catch { return false; } });
      if (key) { const state = JSON.parse(localStorage[key]); state.progress.xz01 = { due: 0 }; localStorage[key] = JSON.stringify(state); }
    });
    await track('基础').click();
    await page.getByText('已学 0 / 156 个知识点', { exact: true }).waitFor();
    assert.equal(await page.locator('.part-list .part-row').count(), 6);
    await page.reload();
    await page.getByText('已学 0 / 156 个知识点', { exact: true }).waitFor();
    assert.equal(await track('基础').getAttribute('aria-pressed'), 'true');
    await page.locator('.part-list .part-row').first().click();
    await page.getByRole('button', { name: '查看知识点：物质的分类', exact: true }).first().click();
    await page.getByRole('dialog').waitFor();
    await page.getByRole('dialog').getByText('纯净物', { exact: false }).first().waitFor();
    await page.getByRole('button', { name: '关闭知识点详情' }).click();
    await page.goto('https://chem-review-hh57.pages.dev/?dataSource=mini');
    await page.getByRole('button', { name: '开始复习', exact: true }).click();
    await page.getByRole('button', { name: '显示答案', exact: true }).click();
    await page.getByRole('button', { name: '记得', exact: true }).waitFor();
    const output = path.resolve(__dirname, '../.build/verification');
    fs.mkdirSync(output, { recursive: true });
    await page.screenshot({ path: path.join(output, 'miniprogram-review.png'), fullPage: true });
    await page.goto('https://chem-review-hh57.pages.dev/?dataSource=mini');
    await track('进阶').click();
    await page.getByText('/ 219 个知识点', { exact: false }).waitFor();
    await page.screenshot({ path: path.join(output, 'miniprogram-home.png'), fullPage: true });
    assert(!requests.some(url => url.startsWith('/api/') || url === '/api-data.js'));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(errors, []);
    console.log('PASS: offline mini source, track counts, persistence, topic answers, review, no web API calls or horizontal overflow.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
