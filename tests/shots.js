// 쇼케이스 스크린샷: 캐릭터 클로즈업 · 전투 VFX · 대화 · 모달 · 드래곤 2페이즈
const path = require('path'); const fs = require('fs'); const os = require('os');
const puppeteer = require('/workspace/work/deps/node_modules/puppeteer');
process.env.DATA_FILE = path.join(os.tmpdir(), 'aeth-shots.json'); process.env.SESSION_SECRET = 'shots';
const { app } = require('../server.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = '/workspace/work/aeth-test'; fs.mkdirSync(OUT, { recursive: true });
const want = (process.argv[2] || '').split(',').filter(Boolean);
const on = (n) => !want.length || want.includes(n);

(async () => {
  const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const br = await puppeteer.launch({ headless: 'new', protocolTimeout: 300000, args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] });
  const page = await br.newPage(); await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') { console.log('[err]', m.text().slice(0, 400)); errors.push(m.text()); } });
  page.on('pageerror', (e) => { console.log('[pageerror]', e.message); errors.push(e.message); });
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__AETHERIA_READY === true, { timeout: 60000 });
  const ev = (fn, ...a) => page.evaluate(fn, ...a);
  const shot = async (n) => { await page.screenshot({ path: path.join(OUT, n) }); console.log('shot', n); };
  const until = (fn, timeout = 25000) => page.waitForFunction(fn, { timeout }).catch(() => {});
  const clearVfx = async () => { await until(() => window.__AETHERIA__.game.vfxList.length === 0); await sleep(300); };

  await ev(() => window.__AETHERIA__.startGuest('knight', '패이드'));
  await sleep(1500); await clearVfx();

  if (on('knight')) {
    await ev(() => { const A = window.__AETHERIA__; A.setCam(0.55, 0.06); A.setTime(0.42); document.getElementById('hud').style.opacity = '0'; });
    await sleep(1500);
    await shot('show_knight_front.png');
    await ev(() => { document.getElementById('hud').style.opacity = ''; });
  }
  if (on('combat')) {
    // 슬라임 3마리를 광장으로 불러와 전투
    await ev(() => { const A = window.__AETHERIA__; const g = A.game; const p = g.player; g.setCam ? 0 : 0; A.setCam(Math.PI * 0.85, 0.16);
      for (let i = 0; i < 3; i++) { const e = g.spawnEnemy('goblin', p.pos.x + 2 + i * 1.4, p.pos.z - 3.6); e.aggro = true; e.state = 'chase'; e.attackCd = 2; }
      A.attack(); });
    await sleep(700);
    await until(() => { const p = window.__AETHERIA__.game.player; return p.attack && p.attack.t > p.attack.dur * 0.3; }, 15000);
    await shot('show_combat_slash.png');
    await sleep(1500);
    await ev(() => { const A = window.__AETHERIA__; A.skill(0); });
    await sleep(900);
    await shot('show_combat_smash.png');
    await sleep(2500);
    if (on('mage')) {
      await ev(() => { const A = window.__AETHERIA__; A.stopToTitle(); A.startGuest('mage', '세레스'); document.getElementById('hud').style.opacity = '0'; A.setCam(0.5, 0.05); A.setTime(0.45); });
      await sleep(2000); await shot('show_mage_front.png');
      await ev(() => { const A = window.__AETHERIA__; document.getElementById('hud').style.opacity = ''; const g = A.game; const p = g.player; A.setCam(Math.PI * 0.9, 0.18);
        for (let i = 0; i < 3; i++) { const e = g.spawnEnemy('goblin', p.pos.x + 1.5 + i * 1.5, p.pos.z - 5); e.aggro = true; e.state = 'chase'; e.attackCd = 3; }
        A.skill(0); });
      await sleep(1400); await shot('show_mage_fireball.png');
      await sleep(1500); await ev(() => window.__AETHERIA__.skill(1)); await sleep(900); await shot('show_mage_frost.png');
    }
    if (on('archer')) {
      await ev(() => { const A = window.__AETHERIA__; A.stopToTitle(); A.startGuest('archer', '바람'); document.getElementById('hud').style.opacity = '0'; A.setCam(0.5, 0.05); A.setTime(0.42); });
      await sleep(2000); await shot('show_archer_front.png');
      await ev(() => { const A = window.__AETHERIA__; document.getElementById('hud').style.opacity = ''; const g = A.game; const p = g.player; A.setCam(Math.PI * 0.9, 0.15);
        for (let i = 0; i < 3; i++) { const e = g.spawnEnemy('goblin', p.pos.x + 1 + i * 1.5, p.pos.z - 6); e.aggro = true; e.state = 'chase'; e.attackCd = 3; }
        A.skill(1); });
      await sleep(1200); await shot('show_archer_fan.png');
    }
  }
  if (on('dragon2')) {
    await ev(() => { const A = window.__AETHERIA__; A.stopToTitle(); A.startGuest('knight', '패이드'); A.setTime(0.6); });
    await sleep(1200);
    await ev(() => { const A = window.__AETHERIA__; A.teleport(-140, -128); A.setCam(Math.PI, 0.14); });
    await until(() => window.__AETHERIA__.state().bossActive, 20000);
    await sleep(1500); await clearVfx();
    await ev(() => { const A = window.__AETHERIA__; const b = A.game.bossActive; if (b) A.game.hurtEnemy(b, 1450, { noCrit: true, noHitstop: true, sound: false }); });
    await sleep(2500);
    await shot('show_dragon_phase2.png');
  }
  if (on('dialogue')) {
    await ev(() => { const A = window.__AETHERIA__; A.stopToTitle(); A.startGuest('knight', '패이드'); });
    await sleep(1200);
    await ev(() => { const A = window.__AETHERIA__; A.teleport(5, 64.2); A.setCam(Math.PI * 0.15, 0.16); });
    await sleep(1200);
    await ev(() => window.__AETHERIA__.interact());
    await sleep(800);
    await shot('show_dialogue.png');
    await ev(() => window.__AETHERIA__.ui.closeDialogue());
  }
  if (on('modals')) {
    await ev(() => { const A = window.__AETHERIA__; const g = A.game; g.addItem('steel_blade'); g.addItem('chainmail'); g.addItem('emerald_amulet'); g.addItem('ruin_blade'); g.addGold(420);
      A.openModal('inventory'); });
    await sleep(700); await shot('show_inventory.png');
    await ev(() => { window.__AETHERIA__.closeModals(); window.__AETHERIA__.openModal('quests'); });
    await sleep(600); await shot('show_quests.png');
    await ev(() => { window.__AETHERIA__.closeModals(); window.__AETHERIA__.openModal('map'); });
    await sleep(700); await shot('show_map.png');
    await ev(() => { window.__AETHERIA__.closeModals(); window.__AETHERIA__.ui.openShop('blacksmith'); });
    await sleep(600); await shot('show_shop.png');
    await ev(() => { window.__AETHERIA__.closeModals(); window.__AETHERIA__.openModal('settings'); });
    await sleep(600); await shot('show_settings.png');
    await ev(() => window.__AETHERIA__.closeModals());
  }
  console.log('errors', errors.length);
  await br.close(); server.close(); process.exit(0);
})().catch((e) => { console.error('SHOTS FAIL', e); process.exit(1); });
