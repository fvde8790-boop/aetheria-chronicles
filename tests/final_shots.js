// 최종 스크린샷: 타이틀·마을·성채·숲·폐허·드래곤(1·2페이즈)·밤·설정·지도·가방·모바일 → downloads/aetheria_final_*.png
const path = require('path'); const fs = require('fs'); const os = require('os');
const puppeteer = require('/workspace/work/deps/node_modules/puppeteer');
process.env.DATA_FILE = path.join(os.tmpdir(), 'aeth-final.json'); process.env.SESSION_SECRET = 'final';
const { app } = require('../server.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DL = '/workspace/downloads'; fs.mkdirSync(DL, { recursive: true });

(async () => {
  const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const br = await puppeteer.launch({ headless: 'new', protocolTimeout: 300000, args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] });
  const page = await br.newPage(); await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') { console.log('[err]', m.text().slice(0, 300)); errors.push(m.text()); } });
  page.on('pageerror', (e) => { console.log('[pageerror]', e.message); errors.push(e.message); });
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__AETHERIA_READY === true, { timeout: 60000 });
  const ev = (fn, ...a) => page.evaluate(fn, ...a);
  const shot = async (n) => { await page.screenshot({ path: path.join(DL, n) }); console.log('shot', n); };
  const settle = async (ms = 1200) => { await sleep(ms); await page.waitForFunction(() => window.__AETHERIA__.game.vfxList.length === 0, { timeout: 25000 }).catch(() => {}); await sleep(500); };

  await sleep(2600);
  await shot('aetheria_final_title.png');

  await ev(() => { const A = window.__AETHERIA__; A.startGuest('knight', '패이드'); });
  await sleep(1600);
  await ev(() => { const A = window.__AETHERIA__; A.setTime(0.42); A.setCam(Math.PI, 0.24); });
  await settle(1400);
  await ev(() => document.getElementById('hud').style.display = '');
  await sleep(400);
  await shot('aetheria_final_village.png');

  await ev(() => { const A = window.__AETHERIA__; A.teleport(0, -60); A.setCam(Math.PI, 0.16); A.setTime(0.48); });
  await settle(1400);
  await shot('aetheria_final_castle.png');

  await ev(() => { const A = window.__AETHERIA__; A.teleport(-130, 177); A.setCam(Math.PI, 0.17); A.setTime(0.63); });
  await settle(1400);
  await shot('aetheria_final_ruins.png');

  await ev(() => { const A = window.__AETHERIA__; A.teleport(109, 22); A.setCam(2.35, 0.16); A.setTime(0.5); });
  await settle(1400);
  await shot('aetheria_final_forest.png');

  await ev(() => { const A = window.__AETHERIA__; A.teleportWaypoint('peak'); A.setTime(0.6); });
  await settle(600);
  await ev(() => { const A = window.__AETHERIA__; A.teleport(-140, -127); A.setCam(Math.PI, 0.13); A.game.player.invuln = 60; });
  await page.waitForFunction(() => window.__AETHERIA__.state().bossActive === true, { timeout: 25000 });
  await settle(1600);
  await shot('aetheria_final_dragon.png');
  await ev(() => { const A = window.__AETHERIA__; const g = A.game; const b = g.bossActive; g.hurtEnemy(b, 1750, { noCrit: true, noHitstop: true, sound: false }); });
  await page.waitForFunction(() => window.__AETHERIA__.game.bossActive?.phase === 2, { timeout: 10000 }).catch(() => {});
  await sleep(950);
  await shot('aetheria_final_dragon_phase2.png');

  await ev(() => { const A = window.__AETHERIA__; A.game.player.invuln = 0; A.teleport(0, 88); A.setCam(Math.PI, 0.18); A.setTime(0.9); });
  await settle(1500);
  await shot('aetheria_final_night.png');

  await ev(() => { const A = window.__AETHERIA__; A.setTime(0.42); A.openModal('settings'); });
  await sleep(900);
  await shot('aetheria_final_settings.png');
  await ev(() => { const A = window.__AETHERIA__; A.closeModals(); const g = A.game; g.addItem('steel_blade'); g.addItem('emerald_amulet'); g.addItem('chainmail'); A.openModal('map'); });
  await sleep(1000);
  await shot('aetheria_final_map.png');
  await ev(() => { const A = window.__AETHERIA__; A.closeModals(); A.openModal('leaderboard'); });
  await sleep(1000);
  await shot('aetheria_final_leaderboard.png');
  await ev(() => { window.__AETHERIA__.closeModals(); });
  await page.close();

  // 모바일
  const mob = await br.newPage();
  await mob.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await mob.goto(base + '/', { waitUntil: 'domcontentloaded' });
  await mob.waitForFunction(() => window.__AETHERIA_READY === true, { timeout: 60000 });
  await mob.evaluate(() => { localStorage.removeItem('aetheria_save_v3'); });
  await mob.screenshot({ path: path.join(DL, 'aetheria_final_mobile_title.png') });
  await mob.tap('#btnGuest'); await sleep(600);
  await mob.screenshot({ path: path.join(DL, 'aetheria_final_mobile_class.png') });
  await mob.tap('#btnClassStart');
  await mob.waitForFunction(() => window.__AETHERIA__.state().running === true, { timeout: 15000 });
  await sleep(2200);
  await mob.screenshot({ path: path.join(DL, 'aetheria_final_mobile.png') });
  console.log('shots done, errors', errors.length);
  await br.close(); server.close(); process.exit(0);
})().catch((e) => { console.error('FINAL SHOTS FAIL', e); process.exit(1); });
