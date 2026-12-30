// 투어 스크립트: 바이옴·직업·드래곤·밤 풍경 스크린샷 (개발/검수용)
const path = require('path'); const fs = require('fs'); const os = require('os');
const puppeteer = require('/workspace/work/deps/node_modules/puppeteer');
process.env.DATA_FILE = path.join(os.tmpdir(), 'aeth-tour-store.json'); process.env.SESSION_SECRET = 'tour';
const { app } = require('../server.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = '/workspace/work/aeth-test'; fs.mkdirSync(OUT, { recursive: true });
const onlyList = (process.argv[2] || '').split(',').filter(Boolean);
const want = (n) => !onlyList.length || onlyList.includes(n);

(async () => {
  const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const br = await puppeteer.launch({ headless: 'new', protocolTimeout: 300000, args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] });
  const page = await br.newPage();
  await page.setViewport({ width: 1360, height: 800, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') { const t = m.text(); console.log('[err]', t.slice(0, 500)); errors.push(t); } });
  page.on('pageerror', (e) => { console.log('[pageerror]', e.message); errors.push(e.message); });
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__AETHERIA_READY === true, { timeout: 60000 });
  const shot = async (name) => { await page.screenshot({ path: path.join(OUT, name) }); console.log('shot', name); };
  const evalA = (fn, ...args) => page.evaluate(fn, ...args);
  // 시작 (기사)
  await evalA(() => window.__AETHERIA__.startGuest('knight', '패이드'));
  await sleep(2200);
  if (want('village')) await shot('tour_village.png');

  const go = async (x, z, yaw, pitch, t, name, wait = 1200) => {
    await evalA(({ x, z, yaw, pitch, t }) => { const A = window.__AETHERIA__; A.teleport(x, z); A.setCam(yaw, pitch); if (t !== null) A.setTime(t); }, { x, z, yaw, pitch, t });
    await sleep(wait);
    await page.waitForFunction(() => window.__AETHERIA__.game.vfxList.length === 0, { timeout: 25000 }).catch(() => {});
    await sleep(400);
    await shot(name);
  };
  if (want('castle')) await go(0, -64, Math.PI, 0.16, 0.5, 'tour_castle.png');
  if (want('forest')) await go(104, -10, 2.6, 0.18, 0.5, 'tour_forest.png');
  if (want('bridge')) await go(121, 24, Math.PI * 0.95, 0.2, 0.5, 'tour_bridge.png');
  if (want('ruins')) await go(-130, 178, Math.PI, 0.18, 0.62, 'tour_ruins.png');
  if (want('peak')) await go(-140, -104, Math.PI, 0.1, 0.66, 'tour_peak.png');
  if (want('dragon')) { await go(-140, -132, Math.PI, 0.12, 0.62, 'tour_dragon.png', 2400); console.log('boss', await evalA(() => ({ active: window.__AETHERIA__.state().bossActive, hp: window.__AETHERIA__.state().bossHp }))); }
  if (want('night')) await go(0, 88, Math.PI, 0.2, 0.88, 'tour_night.png', 1800);
  if (want('sunset')) await go(0, 88, Math.PI, 0.2, 0.76, 'tour_sunset.png', 1800);
  if (want('mage')) { await evalA(() => { const A = window.__AETHERIA__; A.stopToTitle(); A.startGuest('mage', '세레스'); A.setTime(0.42); A.setCam(Math.PI, 0.16); }); await sleep(2200); await shot('tour_mage.png'); }
  if (want('archer')) { await evalA(() => { const A = window.__AETHERIA__; A.stopToTitle(); A.startGuest('archer', '바람'); A.setTime(0.42); A.setCam(Math.PI, 0.16); }); await sleep(2200); await shot('tour_archer.png'); }
  console.log('errors', errors.length, 'stats', JSON.stringify(await evalA(() => window.__AETHERIA__.sceneStats())));
  await br.close(); server.close(); process.exit(0);
})().catch((e) => { console.error('TOUR FAIL', e); process.exit(1); });
