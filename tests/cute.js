// SD(치비) 캐릭터 쇼케이스: 기사·마법사·궁수 앞/뒷모습 + 마을 NPC 단체·개별 스크린샷 → downloads/
const path = require('path'); const fs = require('fs'); const os = require('os');
const puppeteer = require('/workspace/work/deps/node_modules/puppeteer');
process.env.DATA_FILE = path.join(os.tmpdir(), 'aeth-cute.json'); process.env.SESSION_SECRET = 'cute';
const { app } = require('../server.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DL = '/workspace/downloads'; fs.mkdirSync(DL, { recursive: true });
const want = (process.argv[2] || '').split(',').filter(Boolean);
const on = (n) => !want.length || want.includes(n);

(async () => {
  const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const br = await puppeteer.launch({ headless: 'new', protocolTimeout: 300000, args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] });
  const page = await br.newPage(); await page.setViewport({ width: 1200, height: 900, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') { console.log('[err]', m.text().slice(0, 400)); errors.push(m.text()); } });
  page.on('pageerror', (e) => { console.log('[pageerror]', e.message); errors.push(e.message); });
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__AETHERIA_READY === true, { timeout: 60000 });
  const ev = (fn, ...a) => page.evaluate(fn, ...a);
  const shot = async (n) => { await page.screenshot({ path: path.join(DL, n) }); console.log('shot', n); };
  const settle = async (ms = 1400) => { await sleep(ms); await page.waitForFunction(() => window.__AETHERIA__.game.vfxList.length === 0, { timeout: 20000 }).catch(() => {}); await sleep(400); };

  const classShots = async (cls, name) => {
    await ev(({ cls, name }) => { const A = window.__AETHERIA__; if (A.game.running) A.stopToTitle(); A.startGuest(cls, name); }, { cls, name });
    await settle(1600);
    await ev(() => {
      const A = window.__AETHERIA__; const g = A.game;
      document.getElementById('hud').style.display = 'none';
      g.player.pos.set(0, A.world.heightAt(0, 82), 82); A.setTime(0.43);
      A.setCam(0.5, 0.02); A.setCamDist(3.1);
      // 카메라가 바로 자리 잡도록 타깃 스냅
      g.camTarget.set(0, g.player.pos.y + 1.12, 82); g.camPos.set(Math.sin(0.5) * 5, g.player.pos.y + 2, 82 + Math.cos(0.5) * 5);
    });
    await settle(1500);
    await shot(`aetheria_cute_${cls}_front.png`);
    await ev(() => { const A = window.__AETHERIA__; A.setCam(0.5 + Math.PI, 0.04); });
    await settle(1400);
    await shot(`aetheria_cute_${cls}_back.png`);
    // 3/4 측면
    await ev(() => { const A = window.__AETHERIA__; A.setCam(0.5 + Math.PI * 0.5, 0.03); });
    await settle(1200);
    await shot(`aetheria_cute_${cls}_side.png`);
    await ev(() => { document.getElementById('hud').style.display = ''; });
  };

  if (on('knight')) await classShots('knight', '패이드');
  if (on('mage')) await classShots('mage', '세레스');
  if (on('archer')) await classShots('archer', '바람');

  if (on('npcs')) {
    await ev(() => { const A = window.__AETHERIA__; if (!A.game.running) A.startGuest('knight', '패이드'); A.setCamDist(null); });
    await settle(1600);
    // NPC 개별 클로즈업 (각자 원래 자리에서)
    const ids = [['arthur', 'aetheria_cute_npc_arthur.png'], ['garen', 'aetheria_cute_npc_garen.png'], ['rina', 'aetheria_cute_npc_rina.png'], ['sera', 'aetheria_cute_npc_sera.png']];
    await ev(() => { document.getElementById('hud').style.display = 'none'; });
    for (const [id, file] of ids) {
      await ev((id) => {
        const A = window.__AETHERIA__; const g = A.game; const w = A.world; const p = g.player;
        const n = g.npcs.find((x) => x.id === id);
        // 플레이어를 NPC 자리에 숨기고 카메라가 NPC를 정면으로 비추게
        p.pos.set(n.x, n.y, n.z); p.rig.root.position.copy(p.pos); p.rig.root.visible = false;
        g.camTarget.set(n.x, n.y + 1.0, n.z);
        g.camPos.set(n.x, n.y + 1.45, n.z + 2.5);
        n.baseRot = 0; n.rig.root.rotation.y = 0;
        A.setCam(Math.PI, 0.02); A.setCamDist(2.5); A.setTime(0.42);
      }, id);
      await settle(1200);
      await ev((id) => { const g = window.__AETHERIA__.game; const n = g.npcs.find((x) => x.id === id); n.baseRot = 0; n.rig.root.rotation.y = 0; }, id);
      await sleep(400);
      await ev((id) => { const g = window.__AETHERIA__.game; const n = g.npcs.find((x) => x.id === id); n.baseRot = 0; n.rig.root.rotation.y = 0; }, id);
      await shot(file);
    }
    // NPC 단체 사진: 광장 안쪽에 일렬로 세우고 정면(남쪽)을 보게 함
    await ev(() => {
      const A = window.__AETHERIA__; const g = A.game; const w = A.world; const p = g.player;
      const pz0 = 89.2;
      g.player.pos.set(0, w.heightAt(0, pz0), pz0);
      p.rig.root.position.copy(p.pos); p.rig.root.visible = false;
      g.camTarget.set(0, w.heightAt(0, pz0) + 1.0, pz0);
      const order = ['arthur', 'garen', 'rina', 'sera'];
      const xs = [-2.35, -0.78, 0.78, 2.35];
      order.forEach((id, i) => {
        const n = g.npcs.find((x) => x.id === id);
        const nx = xs[i], nz = 86.5; const ny = w.heightAt(nx, nz);
        n.x = nx; n.z = nz; n.y = ny;
        n.rig.root.position.set(nx, ny, nz); n.baseRot = 0; n.rig.root.rotation.y = 0;
        n.marker.visible = false; n.ring.visible = false; n.markerState = null;
      });
      A.setTime(0.42); A.setCam(Math.PI, 0.05); A.setCamDist(3.4);
    });
    await settle(1500);
    await ev(() => { const g = window.__AETHERIA__.game; g.npcs.forEach((n) => { n.baseRot = 0; n.rig.root.rotation.y = 0; }); });
    await sleep(400);
    await ev(() => { const g = window.__AETHERIA__.game; g.npcs.forEach((n) => { n.baseRot = 0; n.rig.root.rotation.y = 0; }); });
    await sleep(300);
    await shot('aetheria_cute_village_npcs.png');
  }
  console.log('errors', errors.length);
  await br.close(); server.close(); process.exit(0);
})().catch((e) => { console.error('CUTE FAIL', e); process.exit(1); });
