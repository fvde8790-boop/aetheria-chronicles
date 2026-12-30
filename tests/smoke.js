// 빠른 스모크: 페이지 로드 → 콘솔 오류 확인 → 게스트 시작 → 스크린샷
const path = require('path');
const fs = require('fs');
const os = require('os');
const puppeteer = require('/workspace/work/deps/node_modules/puppeteer');
process.env.DATA_FILE = path.join(os.tmpdir(), 'aeth-smoke-store.json');
process.env.SESSION_SECRET = 'smoke';
const { app } = require('../server.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = '/workspace/work/aeth-test';
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  console.log('base', base);
  const br = await puppeteer.launch({ headless: 'new', protocolTimeout: 300000, args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required', '--window-size=1440,900'] });
  const page = await br.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  const errors = [];
  page.on('error', (e) => console.log('[page crash]', e.message));
  page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || m.type() === 'warning') console.log(`[console.${m.type()}]`, t.slice(0, 1200)); if (m.type() === 'error') errors.push(t); });
  page.on('pageerror', (e) => { console.log('[pageerror]', e.message, (e.stack || '').split('\n').slice(0, 6).join('\n')); errors.push(e.message); });
  page.on('requestfailed', (r) => console.log('[reqfail]', r.url(), r.failure()?.errorText));
  const t0 = Date.now();
  await page.goto(base + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  try {
    await page.waitForFunction(() => window.__AETHERIA_READY === true, { timeout: 45000 });
  } catch (e) { console.log('READY TIMEOUT', e.message); }
  console.log('ready in', Date.now() - t0, 'ms');
  await sleep(1200);
  console.log('title state', await page.evaluate(() => ({ ready: window.__AETHERIA_READY, stats: window.__AETHERIA__.sceneStats?.(), loadingHidden: document.getElementById('loading').classList.contains('hidden') })));
  await page.screenshot({ path: path.join(OUT, 'smoke_title.png') });
  // 게스트 → 직업 선택
  await page.click('#btnGuest');
  await sleep(500);
  await page.screenshot({ path: path.join(OUT, 'smoke_class.png') });
  await page.click('#btnClassStart');
  await sleep(2500);
  console.log('game state', await page.evaluate(() => { const g = window.__AETHERIA__; return { st: g.state(), stats: g.sceneStats() }; }));
  await page.screenshot({ path: path.join(OUT, 'smoke_village.png') });
  console.log('errors:', errors.length, errors.slice(0, 10));
  await br.close(); server.close(); process.exit(0);
})().catch((e) => { console.error('SMOKE FAIL', e); process.exit(1); });
