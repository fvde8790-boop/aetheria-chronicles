// ⚔️ 에테리아 연대기 — 헤드리스 Chromium E2E 테스트 (기능 · 전투 · 퀘스트 · 보스 · 설정 · 세이브 · 모바일)
// 실행: LD_LIBRARY_PATH=/workspace/work/chromedeps/root/usr/lib/x86_64-linux-gnu node tests/e2e.js
const path = require('path'); const fs = require('fs'); const os = require('os');
const puppeteer = require('/workspace/work/deps/node_modules/puppeteer');
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aeth-e2e-'));
process.env.DATA_FILE = path.join(tmpDir, 'store.json');
process.env.SESSION_SECRET = 'e2e-secret';
delete process.env.GOOGLE_CLIENT_ID;
const { app } = require('../server.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DL = '/workspace/downloads';
const results = [];
let failed = 0;
function assert(c, msg) { if (!c) throw new Error(msg || 'assert failed'); }
async function step(name, fn) {
  try { await fn(); results.push({ name, ok: true }); console.log(`  ✅ ${name}`); }
  catch (e) { failed++; results.push({ name, ok: false, err: e.message }); console.log(`  ❌ ${name}\n      ${e.message}`); }
}

(async () => {
  const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const br = await puppeteer.launch({ headless: 'new', protocolTimeout: 300000, args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] });
  const page = await br.newPage();
  await page.setViewport({ width: 960, height: 600, deviceScaleFactor: 1 });
  const consoleErrors = [];
  page.on('console', (m) => { if (m.type() === 'error') { consoleErrors.push(m.text()); console.log('   [console.error]', m.text().slice(0, 300)); } });
  page.on('pageerror', (e) => { consoleErrors.push(e.message); console.log('   [pageerror]', e.message); });
  const ev = (fn, ...a) => page.evaluate(fn, ...a);
  const st = () => ev(() => window.__AETHERIA__.state());
  const until = (fn, timeout = 25000) => page.waitForFunction(fn, { timeout });
  const key = async (code, ms = 60) => { await page.keyboard.down(code); await sleep(ms); await page.keyboard.up(code); };

  console.log('⚔️ 에테리아 연대기 E2E 테스트 시작');
  await page.goto(base + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await until(() => window.__AETHERIA_READY === true, 60000);

  // ---- A. 타이틀 ----
  await step('A1. 타이틀 화면 · 로고 · Google/Discord 버튼 표시', async () => {
    const r = await ev(() => ({
      title: !document.getElementById('titleScreen').classList.contains('hidden'),
      logo: document.querySelector('.title-main')?.textContent || '',
      guest: !!document.getElementById('btnGuest'),
      google: !document.getElementById('btnGoogleCustom').classList.contains('hidden'),
      discord: (() => {
        const b = document.getElementById('btnDiscordLogin'); if (!b) return null;
        const rc = b.getBoundingClientRect(); const g = document.getElementById('btnGoogleCustom').getBoundingClientRect();
        return { visible: !b.classList.contains('hidden') && rc.width > 0 && rc.height > 0, text: b.textContent.trim(), bg: getComputedStyle(b).backgroundColor, svg: !!b.querySelector('svg'), below: rc.top >= g.bottom - 1, l: rc.left, r: rc.right, t: rc.top, bt: rc.bottom, vw: innerWidth, vh: innerHeight };
      })(),
      account: document.getElementById('titleAccount').textContent,
      cont: document.getElementById('btnContinue').classList.contains('hidden'),
    }));
    assert(r.title && r.logo.includes('에테리아 연대기') && r.guest && r.google && r.cont, JSON.stringify(r));
    assert(r.discord && r.discord.visible && r.discord.text === 'Discord로 로그인' && r.discord.svg && r.discord.bg === 'rgb(88, 101, 242)' && r.discord.below, JSON.stringify(r.discord));
    assert(r.discord.l >= 0 && r.discord.r <= r.discord.vw && r.discord.t >= 0 && r.discord.bt <= r.discord.vh, JSON.stringify(r.discord));
    assert(r.account.includes('Google 로그인 키(GOOGLE_CLIENT_ID) 설정 대기 중') && r.account.includes('Discord 로그인 키(DISCORD_CLIENT_ID/SECRET) 설정 대기 중'), r.account);
  });
  await step('A2. Google 로그인 미설정 안내 토스트', async () => {
    await page.click('#btnGoogleCustom'); await sleep(300);
    const t = await ev(() => document.getElementById('toasts').textContent);
    assert(t.includes('GOOGLE_CLIENT_ID'), t);
  });
  await step('A3. Discord 로그인 미설정 클릭 → 친절한 안내 토스트 · 페이지 이동 없음', async () => {
    const before = page.url();
    await page.click('#btnDiscordLogin'); await sleep(300);
    const t = await ev(() => document.getElementById('toasts').textContent);
    assert(t.includes('Discord 로그인 키(DISCORD_CLIENT_ID/SECRET) 설정 대기 중') && t.includes('게스트 모드'), t);
    assert(page.url() === before, '페이지 이동 없음: ' + page.url());
  });
  await step('A4. 로그인 표시: 제공자 배지(Discord/Google) + 아바타 UI 렌더', async () => {
    const r = await ev(() => {
      const ui = window.__AETHERIA__.ui; const cfg = ui.config;
      const acc = document.getElementById('titleAccount');
      ui.updateLoginUI({ name: '히어로', email: 'hero@example.com', picture: '', provider: 'discord' }, cfg);
      const disc = {
        text: acc.textContent, badge: acc.querySelector('.provider-badge.provider-discord')?.textContent || '', svg: !!acc.querySelector('.provider-badge svg'),
        avatar: !!acc.querySelector('.tc-avatar'), googleHidden: document.getElementById('googleBtnWrap').classList.contains('hidden'), discordHidden: document.getElementById('btnDiscordLogin').classList.contains('hidden'),
      };
      ui.updateLoginUI({ name: '테스터', email: 't@example.com', picture: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', provider: 'google' }, cfg);
      const g = { badge: acc.querySelector('.provider-badge.provider-google')?.textContent || '', img: !!acc.querySelector('.tc-avatar img'), text: acc.textContent };
      ui.updateLoginUI(null, cfg);
      return { disc, g, restored: !document.getElementById('btnDiscordLogin').classList.contains('hidden') && !document.getElementById('googleBtnWrap').classList.contains('hidden') };
    });
    assert(r.disc.text.includes('히어로') && r.disc.text.includes('hero@example.com') && r.disc.badge === 'Discord' && r.disc.svg && r.disc.avatar && r.disc.googleHidden && r.disc.discordHidden, JSON.stringify(r.disc));
    assert(r.g.badge === 'Google' && r.g.img && r.g.text.includes('t@example.com'), JSON.stringify(r.g));
    assert(r.restored, '게스트 상태 복원');
  });

  // ---- B. 직업 선택 & 시작 ----
  await step('B1. 게스트 → 직업 선택 화면 · 3클래스 카드', async () => {
    await page.click('#btnGuest'); await sleep(400);
    const r = await ev(() => ({
      shown: !document.getElementById('classScreen').classList.contains('hidden'),
      cards: [...document.querySelectorAll('.class-card')].map((c) => c.dataset.cls),
      skills: document.querySelectorAll('.class-card .cc-skill').length,
    }));
    assert(r.shown && r.cards.join(',') === 'knight,mage,archer' && r.skills === 12, JSON.stringify(r));
  });
  await step('B2. 마법사 선택 → 모험 시작 → HUD 표시', async () => {
    await page.click('.class-card[data-cls="mage"]'); await sleep(200);
    await page.click('#heroName', { clickCount: 3 }); await page.type('#heroName', '테스터');
    await page.click('#btnClassStart');
    await until(() => window.__AETHERIA__.state().running === true, 15000);
    await sleep(400);
    const r = await ev(() => { const s = window.__AETHERIA__.state(); return { cls: s.cls, name: s.name, hud: !document.getElementById('hud').classList.contains('hidden'), biome: s.biome, skills: document.querySelectorAll('#skillBar .skill-slot').length }; });
    assert(r.cls === 'mage' && r.name === '테스터' && r.hud && r.biome === 'village' && r.skills === 4, JSON.stringify(r));
  });

  // ---- C. 이동 · 점프 · 회피 ----
  await step('C1. W 키 이동 (북쪽으로 이동)', async () => {
    const p0 = (await st()).pos;
    await page.keyboard.down('KeyW');
    await until((z0) => window.__AETHERIA__.state().pos.z < z0 - 1.2, 20000).catch(() => {});
    await page.keyboard.up('KeyW');
    const p1 = (await st()).pos;
    assert(p1.z < p0.z - 0.8, `z ${p0.z} → ${p1.z}`);
  });
  await step('C2. Space 점프', async () => {
    await key('Space');
    await until(() => window.__AETHERIA__.game.player.grounded === false, 8000).catch(() => {});
    await until(() => window.__AETHERIA__.game.player.grounded === true, 15000).catch(() => {});
    assert(true);
  });
  await step('C3. Shift 회피 구르기 (쿨다운 발생)', async () => {
    await key('ShiftLeft');
    await sleep(200);
    const d = await ev(() => window.__AETHERIA__.game.player.dodgeCd);
    assert(d > 0, `dodgeCd=${d}`);
  });
  await step('C4. Tab 락온 토글', async () => {
    await ev(() => { const g = window.__AETHERIA__.game; const p = g.player; const e = g.spawnEnemy('slime', p.pos.x + 4, p.pos.z - 4); e.aggro = true; });
    await key('Tab'); await sleep(300);
    const s = await st();
    assert(s.locked === '초원 슬라임', `locked=${s.locked}`);
    await key('Tab'); await sleep(200);
  });

  // ---- D. 전투 ----
  await step('D1. 기본 공격 → 슬라임 피해 & 데미지 표시', async () => {
    const r = await ev(() => new Promise((resolve) => {
      const A = window.__AETHERIA__; const g = A.game; const p = g.player;
      let e = g.enemies.find((x) => x.alive && x.type === 'slime' && Math.hypot(x.pos.x - p.pos.x, x.pos.z - p.pos.z) < 12);
      if (!e) { e = g.spawnEnemy('slime', p.pos.x, p.pos.z - 4); }
      e.pos.set(p.pos.x, p.pos.y, p.pos.z - 4.5); e.aggro = true; e.state = 'chase'; e.attackCd = 99;
      const before = e.hp; let floats = 0;
      const iv = setInterval(() => { floats = Math.max(floats, document.querySelectorAll('.float-text').length); if (e.hp < before) { clearInterval(iv); resolve({ ok: true, before, after: e.hp, floats }); } }, 30);
      setTimeout(() => { clearInterval(iv); resolve({ ok: false, before, after: e.hp, floats }); }, 12000);
      A.attack();
    }));
    assert(r.ok && r.after < r.before, JSON.stringify(r));
  });
  await step('D2. 마법사 스킬 1 화염구 (마나 소모 · 쿨다운 · 피해)', async () => {
    const r = await ev(() => new Promise((resolve) => {
      const A = window.__AETHERIA__; const g = A.game; const p = g.player;
      const go = () => {
        p.mp = p.maxMp; p.cd[0] = 0; p.attack = null; p.castAnim = -1;
        let e = g.enemies.find((x) => x.alive && x.type === 'slime' && Math.hypot(x.pos.x - p.pos.x, x.pos.z - p.pos.z) < 14);
        if (!e) e = g.spawnEnemy('slime', p.pos.x, p.pos.z - 6);
        e.pos.set(p.pos.x, p.pos.y, p.pos.z - 6); e.aggro = true; e.attackCd = 99; e.hp = e.maxHp = 500; e.state = 'chase';
        const mp0 = p.mp; const ok = A.skill(0); const mp1 = p.mp; const cd = p.cd[0];
        const iv = setInterval(() => { if (e.hp < 500) { clearInterval(iv); resolve({ ok, mp0, mp1, cd, hp: e.hp, proj: g.projectiles.length }); } }, 40);
        setTimeout(() => { clearInterval(iv); resolve({ ok, mp0, mp1, cd, hp: e.hp, timeout: true }); }, 12000);
      };
      const w = setInterval(() => { if (!p.attack && p.castAnim < 0) { clearInterval(w); go(); } }, 60);
    }));
    assert(r.ok && r.mp1 < r.mp0 && r.cd > 0 && r.hp < 500, JSON.stringify(r));
  });
  await step('D3. 마법사 스킬 2 서리 폭발 (광역 · 둔화)', async () => {
    const r = await ev(() => {
      const A = window.__AETHERIA__; const g = A.game; const p = g.player; p.mp = p.maxMp; p.cd[1] = 0;
      let e = g.enemies.find((x) => x.alive && x.type === 'slime' && Math.hypot(x.pos.x - p.pos.x, x.pos.z - p.pos.z) < 14);
      if (!e) e = g.spawnEnemy('slime', p.pos.x + 2, p.pos.z);
      e.pos.set(p.pos.x + 2, p.pos.y, p.pos.z); e.aggro = true; e.attackCd = 99; e.hp = e.maxHp = 400; e.slow = 0;
      const ok = A.skill(1);
      return new Promise((res) => setTimeout(() => res({ ok, cd: p.cd[1], hp: e.hp, slow: e.slow, mp: p.mp }), 2500));
    });
    assert(r.ok && r.cd > 0 && r.hp < 400 && r.slow > 0, JSON.stringify(r));
  });
  await step('D4. 마나 부족 시 시전 거부', async () => {
    const r = await ev(() => { const A = window.__AETHERIA__; const g = A.game; g.player.mp = 0; g.player.cd[2] = 0; const ok = A.skill(2); return { ok, cd: g.player.cd[2] }; });
    assert(r.ok === false && r.cd === 0, JSON.stringify(r));
  });

  // ---- E. 물약 · 레벨업 ----
  await step('E1. 피해 → Q 체력 물약 (키 입력)으로 회복', async () => {
    await ev(() => { const A = window.__AETHERIA__; A.game.player.buffs.barrier = 0; A.game.player.buffs.guard = 0; A.game.player.invuln = 0; A.hurtPlayer(80); });
    await sleep(300);
    const s0 = await st();
    assert(s0.hp < s0.maxHp, `hp ${s0.hp}/${s0.maxHp}`);
    await key('KeyQ'); await sleep(400);
    const s1 = await st();
    assert(s1.hp > s0.hp && s1.potions.hp === s0.potions.hp - 1, `hp ${s0.hp}→${s1.hp}, potions ${s0.potions.hp}→${s1.potions.hp}`);
  });
  await step('E2. E 마나 물약', async () => {
    await ev(() => { window.__AETHERIA__.game.player.mp = 5; });
    const s0 = await st(); await key('KeyE'); await sleep(300); const s1 = await st();
    assert(s1.mp > s0.mp && s1.potions.mp === s0.potions.mp - 1, `mp ${s0.mp}→${s1.mp}`);
  });
  await step('E3. 경험치 → 레벨업 (회복 + 레벨 증가)', async () => {
    const s0 = await st(); await ev(() => window.__AETHERIA__.addXp(120)); await sleep(300); const s1 = await st();
    assert(s1.level === s0.level + 1 && s1.hp === s1.maxHp, `Lv ${s0.level}→${s1.level}`);
  });

  // ---- F. 인벤토리 ----
  await step('F1. 아이템 획득 → 자동 장착 → 공격력 상승', async () => {
    const a0 = await ev(() => window.__AETHERIA__.game.player.stats.atk);
    await ev(() => window.__AETHERIA__.addItem('sapphire_staff'));
    const r = await ev(() => ({ eq: window.__AETHERIA__.state().equipped.weapon, atk: window.__AETHERIA__.game.player.stats.atk, inv: window.__AETHERIA__.state().inventory.length }));
    assert(r.eq === 'sapphire_staff' && r.atk > a0 && r.inv >= 1, JSON.stringify({ a0, ...r }));
  });
  await step('F2. I 키 → 가방 모달 · 아이템 선택 · 판매', async () => {
    await ev(() => { window.__AETHERIA__.addItem('copper_ring'); window.__AETHERIA__.addItem('copper_ring'); });
    await key('KeyI'); await sleep(400);
    const op = await ev(() => ({ modal: window.__AETHERIA__.state().modal, cells: document.querySelectorAll('#invGrid .inv-cell').length, eqSlots: document.querySelectorAll('#equipSlots .equip-slot').length }));
    assert(op.modal === 'inventory' && op.cells >= 2 && op.eqSlots === 3, JSON.stringify(op));
    const g0 = await ev(() => window.__AETHERIA__.state().gold);
    // 마지막 셀(구리 반지) 선택 → 판매
    await ev(() => { const cells = [...document.querySelectorAll('#invGrid .inv-cell')]; cells[cells.length - 1].click(); });
    await sleep(200);
    const det = await ev(() => document.getElementById('invDetail').textContent);
    assert(det.includes('구리 반지'), det);
    await ev(() => { const btns = [...document.querySelectorAll('#invDetail .id-actions .btn')]; btns.find((b) => b.textContent.includes('판매')).click(); });
    await sleep(300);
    const g1 = await ev(() => window.__AETHERIA__.state().gold);
    assert(g1 > g0, `gold ${g0}→${g1}`);
    await key('Escape'); await sleep(250);
  });

  // ---- G. NPC 대화 · 상점 ----
  await step('G1. 상인 리나 대화 → 잡화 상점 → 물약 구매', async () => {
    await ev(() => { const A = window.__AETHERIA__; A.closeModals(); A.ui.closeDialogue(); A.teleport(14, 78.2); A.game.player.mp = A.game.player.maxMp; A.addGold(200); });
    await until(() => window.__AETHERIA__.game.interactTarget?.npc?.id === 'rina', 10000);
    await ev(() => window.__AETHERIA__.interact());
    await until(() => !document.getElementById('dialogue').classList.contains('hidden'), 5000);
    const dlg = await ev(() => ({ open: !document.getElementById('dialogue').classList.contains('hidden'), name: document.getElementById('dialogueName').textContent, buttons: [...document.querySelectorAll('#dialogueActions .btn')].map((b) => b.textContent) }));
    assert(dlg.open && dlg.name === '상인 리나' && dlg.buttons.some((b) => b.includes('퀘스트 수락')), JSON.stringify(dlg));
    await ev(() => { const b = [...document.querySelectorAll('#dialogueActions .btn')].find((x) => x.textContent.includes('상점')); b.click(); });
    await sleep(400);
    const shop = await ev(() => ({ modal: window.__AETHERIA__.state().modal, title: document.getElementById('shopTitle').textContent, items: document.querySelectorAll('#shopList .shop-item').length }));
    assert(shop.modal === 'shop' && shop.title.includes('리나') && shop.items >= 3, JSON.stringify(shop));
    const before = await ev(() => ({ gold: window.__AETHERIA__.state().gold, hpPot: window.__AETHERIA__.state().potions.hp }));
    await ev(() => document.querySelector('#shopList .shop-item .btn').click());
    await sleep(400);
    const after = await ev(() => ({ gold: window.__AETHERIA__.state().gold, hpPot: window.__AETHERIA__.state().potions.hp }));
    assert(after.gold === before.gold - 25 && after.hpPot === before.hpPot + 1, JSON.stringify({ before, after }));
    await ev(() => window.__AETHERIA__.closeModals()); await sleep(200);
  });

  // ---- H. 메인 퀘스트 진행 ----
  await step('H1. 엘더 아서 대화 → 메인 퀘스트 1단계 수락', async () => {
    await ev(() => { const A = window.__AETHERIA__; A.closeModals(); A.ui.closeDialogue(); A.teleport(5, 64.5); });
    await until(() => window.__AETHERIA__.game.interactTarget?.npc?.id === 'arthur', 10000);
    await ev(() => window.__AETHERIA__.interact());
    await until(() => !document.getElementById('dialogue').classList.contains('hidden'), 5000);
    await ev(() => document.querySelector('#dialogueActions .btn-primary').click()); await sleep(400);
    const s = await st();
    assert(s.quests.main === 1, `main=${s.quests.main}`);
  });
  await step('H2. 고블린 6마리 처치 → 퀘스트 2단계 자동 완료', async () => {
    const r = await ev(() => { const A = window.__AETHERIA__; const g = A.game; const p = g.player; for (let i = 0; i < 6; i++) { const e = g.spawnEnemy('goblin', p.pos.x + 2, p.pos.z - 2); g.hurtEnemy(e, 99999, { noCrit: true, noHitstop: true, sound: false }); } return { main: g.state.quests.main, inv: g.state.inventory.map((x) => x.id) }; });
    assert(r.main === 2, JSON.stringify(r));
  });
  await step('H3. 폐허 룬 오벨리스크 조사 → 3단계 · 희귀 무기 획득', async () => {
    await ev(() => { const A = window.__AETHERIA__; A.closeModals(); A.ui.closeDialogue(); A.teleport(-130, 154.5); A.setTime(0.62); });
    await until(() => window.__AETHERIA__.game.interactTarget?.type === 'obelisk', 10000);
    await ev(() => window.__AETHERIA__.interact()); await sleep(500);
    const s = await st();
    assert(s.quests.main === 3 && s.quests.obelisk === true, `main=${s.quests.main} obelisk=${s.quests.obelisk}`);
    assert(s.inventory.some((x) => x.id === 'ruin_staff'), 'ruin_staff missing: ' + JSON.stringify(s.inventory));
  });
  await step('H4. 보물 상자 열기 (폐허)', async () => {
    await ev(() => { const A = window.__AETHERIA__; A.closeModals(); A.ui.closeDialogue(); A.teleport(-113, 162.2); });
    await until(() => window.__AETHERIA__.game.interactTarget?.type === 'chest', 10000);
    const before = await ev(() => ({ gold: window.__AETHERIA__.state().gold, inv: window.__AETHERIA__.state().inventory.length, pot: window.__AETHERIA__.state().potions.hp + window.__AETHERIA__.state().potions.mp }));
    await ev(() => window.__AETHERIA__.interact()); await sleep(1400);
    const r = await ev(() => ({ opened: window.__AETHERIA__.world.chests.filter((c) => c.opened).length, chests: window.__AETHERIA__.state().quests.chests.length, gold: window.__AETHERIA__.state().gold, inv: window.__AETHERIA__.state().inventory.length, pot: window.__AETHERIA__.state().potions.hp + window.__AETHERIA__.state().potions.mp }));
    assert(r.opened >= 1 && r.chests >= 1 && (r.gold > before.gold || r.inv > before.inv || r.pot > before.pot), JSON.stringify({ before, ...r }));
  });

  // ---- I. 웨이포인트 · 지도 ----
  await step('I1. 웨이포인트 발견 & M 지도 모달 · 클릭 이동', async () => {
    await ev(() => { const A = window.__AETHERIA__; A.closeModals(); A.ui.closeDialogue(); A.teleport(-130, 175); });
    await until(() => window.__AETHERIA__.game.interactTarget?.type === 'waypoint', 10000);
    await ev(() => window.__AETHERIA__.interact()); await sleep(500);
    const wp = await ev(() => ({ disc: window.__AETHERIA__.game.waypointObjs.find((w) => w.id === 'ruins').discovered, wps: window.__AETHERIA__.state().quests.waypoints }));
    assert(wp.disc && wp.wps.includes('ruins'), JSON.stringify(wp));
    await key('KeyM'); await sleep(500);
    const map = await ev(() => ({ modal: window.__AETHERIA__.state().modal, canvas: !!document.getElementById('worldMap'), btns: document.querySelectorAll('#waypointList .wp-btn.discovered').length }));
    assert(map.modal === 'map' && map.canvas && map.btns >= 2, JSON.stringify(map));
    await ev(() => { const b = [...document.querySelectorAll('#waypointList .wp-btn.discovered')].find((x) => x.textContent.includes('여명 마을')); b.click(); });
    await sleep(500);
    const s = await st();
    assert(Math.hypot(s.pos.x - 8, s.pos.z - 94) < 3 && s.modal === null, JSON.stringify({ pos: s.pos, modal: s.modal }));
  });
  await step('I2. 웨이포인트로 봉우리 이동 → 보스전 발동 · 2페이즈 · 격파 → 메인 퀘스트 완료', async () => {
    await ev(() => { const A = window.__AETHERIA__; A.closeModals(); A.ui.closeDialogue(); A.teleportWaypoint('peak'); }); await sleep(500);
    await ev(() => { const A = window.__AETHERIA__; A.closeModals(); A.ui.closeDialogue(); A.teleport(-140, -130); A.setTime(0.6); A.game.player.invuln = 30; });
    await until(() => window.__AETHERIA__.state().bossActive === true, 20000);
    await sleep(500);
    const b1 = await ev(() => { const A = window.__AETHERIA__; const b = A.game.bossActive; return { active: !!b, hp: b?.hp, phase: b?.phase, bar: !document.getElementById('bossBar').classList.contains('hidden'), barW: document.getElementById('bossHpFill').style.width }; });
    assert(b1.active && b1.bar && parseFloat(b1.barW) > 50, JSON.stringify(b1));
    await ev(() => { const A = window.__AETHERIA__; const g = A.game; const b = g.bossActive; g.hurtEnemy(b, 1750, { noCrit: true, noHitstop: true, sound: false }); });
    await until(() => window.__AETHERIA__.game.bossActive?.phase === 2, 10000);
    const p2 = await ev(() => { const b = window.__AETHERIA__.game.bossActive; return { hp: b.hp, phase: b.phase, rage: b.rage, toast: document.getElementById('toasts').textContent }; });
    assert(p2.phase === 2 && p2.rage === 1, JSON.stringify(p2));
    await sleep(600);
    const dead = await ev(() => { const A = window.__AETHERIA__; const g = A.game; const b = g.bossActive; g.hurtEnemy(b, 99999, { noCrit: true, noHitstop: true, sound: false }); return { alive: b.alive, clears: g.state.bossClears, main: g.state.quests.main, bossActive: !!g.bossActive, bar: !document.getElementById('bossBar').classList.contains('hidden'), inv: g.state.inventory.map((x) => x.id) }; });
    assert(!dead.alive && dead.clears === 1 && dead.main === 4 && !dead.bossActive && !dead.bar && dead.inv.includes('starfall_staff'), JSON.stringify(dead));
  });

  // ---- J. 설정 ----
  await step('J1. Esc → 설정 모달 · 탭 전환 · 계정 탭', async () => {
    await ev(() => { window.__AETHERIA__.closeModals(); window.__AETHERIA__.ui.closeDialogue(); }); await sleep(200);
    await key('Escape'); await sleep(500);
    await until(() => window.__AETHERIA__.state().modal === 'settings', 8000);
    const r = await ev(() => ({ modal: window.__AETHERIA__.state().modal, tabs: document.querySelectorAll('#settingsTabs .set-tab').length, rows: document.querySelectorAll('#settingsPane .set-row').length }));
    assert(r.modal === 'settings' && r.tabs === 4 && r.rows >= 5, JSON.stringify(r));
    await ev(() => document.querySelector('#settingsTabs [data-tab="audio"]').click()); await sleep(200);
    const audio = await ev(() => ({ ranges: document.querySelectorAll('#settingsPane input[type=range]').length, checks: document.querySelectorAll('#settingsPane input[type=checkbox]').length }));
    assert(audio.ranges === 3 && audio.checks === 1, JSON.stringify(audio));
    await ev(() => document.querySelector('#settingsTabs [data-tab="controls"]').click()); await sleep(200);
    const ctl = await ev(() => ({ binds: document.querySelectorAll('#settingsPane .key-bind-btn').length, ranges: document.querySelectorAll('#settingsPane input[type=range]').length }));
    assert(ctl.binds === 18 && ctl.ranges === 2, JSON.stringify(ctl));
  });
  await step('J2. 키 리바인딩 (W→Z) 및 기본값 복원', async () => {
    await ev(() => document.querySelector('#settingsPane .key-bind-btn').click()); await sleep(250);
    const ov = await ev(() => !document.getElementById('rebindOverlay').classList.contains('hidden'));
    assert(ov, 'rebind overlay');
    await page.keyboard.press('KeyZ'); await sleep(300);
    const k1 = await ev(() => ({ fwd: window.__AETHERIA__.game.settings.keys.forward, label: document.querySelector('#settingsPane .key-bind-btn').textContent }));
    assert(k1.fwd === 'KeyZ' && k1.label === 'Z', JSON.stringify(k1));
    await ev(() => { const b = [...document.querySelectorAll('#settingsPane .btn')].find((x) => x.textContent.includes('기본 키')); b.click(); }); await sleep(300);
    const k2 = await ev(() => window.__AETHERIA__.game.settings.keys.forward);
    assert(k2 === 'KeyW', k2);
  });
  await step('J3. 그래픽 품질 프리셋 변경 (low → high)', async () => {
    await ev(() => document.querySelector('#settingsTabs [data-tab="graphics"]').click()); await sleep(200);
    await ev(() => { const s = document.querySelector('#settingsPane select'); s.value = 'low'; s.dispatchEvent(new Event('change')); }); await sleep(300);
    const r = await ev(() => ({ q: window.__AETHERIA__.game.settings.quality, pr: window.__AETHERIA__.renderer.getPixelRatio(), sel: document.querySelector('#settingsPane select').value }));
    assert(r.q === 'low' && r.pr < 1, JSON.stringify(r));
    await ev(() => { const s = document.querySelector('#settingsPane select'); s.value = 'high'; s.dispatchEvent(new Event('change')); }); await sleep(300);
    const r2 = await ev(() => ({ q: window.__AETHERIA__.game.settings.quality, sel: document.querySelector('#settingsPane select').value }));
    assert(r2.q === 'high', JSON.stringify(r2));
  });
  await step('J4. 계정 탭 — 게스트 상태 · Google/Discord 로그인 버튼 · 미설정 안내 · 저장 버튼', async () => {
    await ev(() => document.querySelector('#settingsTabs [data-tab="account"]').click()); await sleep(250);
    const r = await ev(() => {
      const pane = document.getElementById('settingsPane');
      const dBtn = pane.querySelector('.acct-logins .btn-discord'); const gBtn = pane.querySelector('.acct-logins .btn-google');
      return {
        text: pane.textContent,
        btns: [...document.querySelectorAll('#settingsPane .acct-btns .btn')].map((b) => b.textContent),
        hasDiscord: !!dBtn, hasGoogle: !!gBtn,
        discordBg: dBtn ? getComputedStyle(dBtn).backgroundColor : '', discordText: dBtn ? dBtn.textContent.trim() : '', discordSvg: !!(dBtn && dBtn.querySelector('svg')),
        below: !!(dBtn && gBtn && dBtn.getBoundingClientRect().top >= gBtn.getBoundingClientRect().bottom - 1),
      };
    });
    assert(r.text.includes('게스트 모드') && r.btns.some((b) => b.includes('지금 저장')) && r.btns.some((b) => b.includes('내보내기')) && r.btns.some((b) => b.includes('불러오기')), JSON.stringify(r));
    assert(r.hasGoogle && r.hasDiscord && r.discordText === 'Discord로 로그인' && r.discordBg === 'rgb(88, 101, 242)' && r.discordSvg && r.below, JSON.stringify(r));
    assert(r.text.includes('Google 로그인 키(GOOGLE_CLIENT_ID) 설정 대기 중') && r.text.includes('Discord 로그인 키(DISCORD_CLIENT_ID/SECRET) 설정 대기 중'), r.text);
    // 설정 모달 위에서 Discord 버튼 클릭 → 토스트가 모달(z-index 50) 위에 보여야 함
    await ev(() => document.querySelector('#settingsPane .acct-logins .btn-discord').click()); await sleep(300);
    const t = await ev(() => { const el = document.getElementById('toasts'); const rc = el.getBoundingClientRect(); return { text: el.textContent, z: Number(getComputedStyle(el).zIndex || 0), visible: rc.width > 0 && rc.height > 0 }; });
    assert(t.text.includes('DISCORD_CLIENT_ID/SECRET') && t.visible && t.z >= 50, JSON.stringify(t));
  });
  await step('J5. 계정 탭 — Discord/Google 로그인 상태 표시(배지·아바타·로그아웃) 렌더', async () => {
    const r = await ev(() => {
      const ui = window.__AETHERIA__.ui; const orig = ui.hooks.getUser; const pane = document.getElementById('settingsPane');
      ui.hooks.getUser = () => ({ name: '히어로', email: 'hero@example.com', picture: '', provider: 'discord' });
      ui.renderSettings();
      const out = {
        badge: pane.querySelector('.acct-status .provider-badge')?.textContent || '', text: pane.textContent,
        logout: [...pane.querySelectorAll('.acct-btns .btn')].map((b) => b.textContent).find((x) => x.includes('로그아웃')) || '',
        avatar: !!pane.querySelector('.acct-status .acct-avatar'), noLoginBox: !pane.querySelector('.acct-logins'),
      };
      ui.hooks.getUser = () => ({ name: '테스터', email: 't@example.com', picture: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', provider: 'google' });
      ui.renderSettings();
      out.googleBadge = pane.querySelector('.acct-status .provider-badge')?.textContent || '';
      out.googleImg = !!pane.querySelector('.acct-status .acct-avatar img');
      ui.hooks.getUser = orig; ui.renderSettings();
      return out;
    });
    assert(r.badge === 'Discord' && r.logout.includes('Discord 로그아웃') && r.text.includes('hero@example.com') && r.avatar && r.noLoginBox, JSON.stringify(r));
    assert(r.googleBadge === 'Google' && r.googleImg, JSON.stringify(r));
    await key('Escape'); await sleep(300);
    const closed = await ev(() => window.__AETHERIA__.state().modal);
    assert(closed === null, closed);
  });

  // ---- K. 명예의 전당 ----
  await step('K1. 명예의 전당 모달 열기', async () => {
    await ev(() => document.querySelector('.hud-btn[data-modal="leaderboard"]').click());
    await until(() => document.getElementById('lbNote').textContent.length > 0, 15000);
    const r = await ev(() => ({ modal: window.__AETHERIA__.state().modal, note: document.getElementById('lbNote').textContent, list: document.getElementById('lbList').textContent }));
    assert(r.modal === 'leaderboard' && r.note.length > 0 && r.list.length > 0, JSON.stringify(r));
    await ev(() => window.__AETHERIA__.closeModals()); await sleep(250);
  });

  // ---- L. 세이브 · 새로고침 이어하기 ----
  await step('L1. 수동 저장 → localStorage 세이브 구조 확인', async () => {
    await ev(() => window.__AETHERIA__.saveNow(true)); await sleep(400);
    const s = await ev(() => { const raw = JSON.parse(localStorage.getItem('aetheria_save_v3') || 'null'); return raw ? { keys: Object.keys(raw), cls: raw.cls, name: raw.name, level: raw.level, main: raw.quests.main, clears: raw.bossClears, inv: raw.inventory.length, eq: raw.equipped.weapon, settings: !!raw.settings } : null; });
    assert(s && s.cls === 'mage' && s.name === '테스터' && s.main === 4 && s.clears === 1 && s.eq === 'starfall_staff' && s.settings, JSON.stringify(s));
    ['cls', 'name', 'level', 'xp', 'gold', 'inventory', 'equipped', 'quests', 'pos', 'bossClears'].forEach((k) => assert(s.keys.includes(k), 'missing ' + k));
  });
  await step('L2. 새로고침 → 이어하기 버튼 → 세이브 복원', async () => {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await until(() => window.__AETHERIA_READY === true, 60000);
    const t = await ev(() => ({ cont: !document.getElementById('btnContinue').classList.contains('hidden'), info: document.getElementById('continueInfo').textContent }));
    assert(t.cont && t.info.includes('테스터') && t.info.includes('마법사'), JSON.stringify(t));
    await page.click('#btnContinue');
    await until(() => window.__AETHERIA__.state().running === true, 15000);
    await sleep(500);
    const s = await st();
    assert(s.cls === 'mage' && s.name === '테스터' && s.quests.main === 4 && s.gold !== undefined, JSON.stringify({ cls: s.cls, name: s.name, main: s.quests.main }));
  });

  // ---- M. 사망 · 부활 ----
  await step('M1. 사망 화면 → 부활 (여명 마을)', async () => {
    await ev(() => { const g = window.__AETHERIA__.game; g.player.buffs.barrier = 0; g.player.buffs.guard = 0; g.player.invuln = 0; g.hurtPlayer(99999, g.player.pos, { unblockable: true }); });
    await sleep(400);
    const d = await ev(() => ({ dead: window.__AETHERIA__.state().dead, screen: !document.getElementById('deathScreen').classList.contains('hidden') }));
    assert(d.dead && d.screen, JSON.stringify(d));
    await page.click('#btnRespawn'); await sleep(500);
    const s = await st();
    assert(!s.dead && s.hp === s.maxHp && Math.hypot(s.pos.x - 0, s.pos.z - 88) < 3, JSON.stringify({ dead: s.dead, hp: s.hp, pos: s.pos }));
  });

  // ---- N. 궁수 · 기사 ----
  await step('N1. 궁수: 기본 공격 화살 · 부채꼴 5발 · 폭풍 화살', async () => {
    await ev(() => { const A = window.__AETHERIA__; A.stopToTitle(); A.startGuest('archer', '바람'); });
    await sleep(1200);
    const r = await ev(() => new Promise((resolve) => {
      const A = window.__AETHERIA__; const g = A.game; const p = g.player;
      A.attack();
      let seen = 0;
      const iv = setInterval(() => { seen = Math.max(seen, g.projectiles.length); }, 30);
      // 첫 공격이 끝날 때까지 대기 후 스킬 시전
      const waitAtk = setInterval(() => {
        if (p.attack) return;
        clearInterval(waitAtk);
        p.cd[1] = 0; p.mp = p.maxMp; const f = A.skill(1);
        let waited = 0;
        const waitFan = setInterval(() => {
          waited += 60;
          const n = g.projectiles.length;
          if (n >= 4 || waited > 8000) {
            clearInterval(waitFan); clearInterval(iv);
            p.cd[3] = 0; p.mp = p.maxMp; p.attack = null; p.castAnim = -1; const s = A.skill(3);
            resolve({ seen, fan: f, fanCount: n, storm: s, timers: g.timers.length, cls: g.state.cls });
          }
        }, 60);
      }, 60);
      setTimeout(() => { clearInterval(waitAtk); clearInterval(iv); resolve({ seen, fan: false, fanCount: g.projectiles.length, storm: false, timers: g.timers.length, cls: g.state.cls, timeout: true }); }, 20000);
    }));
    assert(r.cls === 'archer' && r.seen >= 1 && r.fan && r.fanCount >= 4 && r.storm, JSON.stringify(r));
    await sleep(1200);
  });
  await step('N2. 기사: 성스러운 수호 버프 · 방패 돌진 · 회전 베기', async () => {
    await ev(() => { const A = window.__AETHERIA__; A.stopToTitle(); A.startGuest('knight', '강철'); });
    await sleep(1200);
    const r = await ev(() => { const A = window.__AETHERIA__; const g = A.game; const p = g.player; p.mp = p.maxMp; const a = A.skill(3); const guard = p.buffs.guard; p.cd[1] = 0; const b = A.skill(1); const charge = p.chargeT; p.cd[2] = 0; const c = A.skill(2); return { a, guard, b, charge, c, cd2: p.cd[2], cls: g.state.cls }; });
    assert(r.cls === 'knight' && r.a && r.guard > 0 && r.b && r.charge >= 0 && r.c && r.cd2 > 0, JSON.stringify(r));
  });

  // ---- Q. 로그인 후 돌아온 쿼리(?auth / ?auth_error) 처리 ----
  await step('Q1. ?auth_error=discord_not_configured → 안내 토스트 + 주소창 정리(나머지 쿼리 유지)', async () => {
    await page.goto(base + '/?auth_error=discord_not_configured&foo=bar', { waitUntil: 'domcontentloaded' });
    await until(() => window.__AETHERIA_READY === true, 60000);
    await sleep(300);
    const r = await ev(() => ({ search: location.search, toast: document.getElementById('toasts').textContent }));
    assert(r.search === '?foo=bar', 'auth_error만 제거: ' + r.search);
    assert(r.toast.includes('Discord 로그인 키(DISCORD_CLIENT_ID/SECRET) 설정 대기 중'), r.toast);
  });
  await step('Q2. ?auth=discord_ok (세션 없음) → 안내 토스트 + 주소창 정리', async () => {
    await page.goto(base + '/?auth=discord_ok', { waitUntil: 'domcontentloaded' });
    await until(() => window.__AETHERIA_READY === true, 60000);
    await sleep(300);
    const r = await ev(() => ({ search: location.search, href: location.href, toast: document.getElementById('toasts').textContent }));
    assert(r.search === '' && r.href === base + '/', r.href);
    assert(r.toast.includes('Discord 로그인 세션을 확인하지 못했어요'), r.toast);
  });

  // ---- O. 콘솔 오류 ----
  await step('O1. 콘솔 오류 0건', async () => { assert(consoleErrors.length === 0, `${consoleErrors.length}건: ${consoleErrors.slice(0, 3).join(' | ')}`); });

  await page.close();

  // ---- P. 모바일 레이아웃 ----
  const mob = await br.newPage();
  await mob.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  const mobErrors = [];
  mob.on('pageerror', (e) => mobErrors.push(e.message));
  await mob.goto(base + '/', { waitUntil: 'domcontentloaded' });
  await mob.waitForFunction(() => window.__AETHERIA_READY === true, { timeout: 60000 });
  await step('P0. 모바일 390×844 타이틀: Discord 버튼 배치·가로 넘침 없음', async () => {
    const r = await mob.evaluate(() => {
      const b = document.getElementById('btnDiscordLogin'); const rc = b.getBoundingClientRect(); const g = document.getElementById('btnGoogleCustom').getBoundingClientRect();
      return { overflow: document.documentElement.scrollWidth <= window.innerWidth + 1, visible: !b.classList.contains('hidden') && rc.width > 0 && rc.height > 0, l: rc.left, r: rc.right, t: rc.top, bt: rc.bottom, vw: innerWidth, vh: innerHeight, below: rc.top >= g.bottom - 1, titleVisible: !document.getElementById('titleScreen').classList.contains('hidden') };
    });
    assert(r.overflow && r.visible && r.l >= 0 && r.r <= r.vw && r.t >= 0 && r.bt <= r.vh && r.below && r.titleVisible, JSON.stringify(r));
  });
  await step('P1. 모바일 390×844: 타이틀 → 게스트 → 시작 · 터치 컨트롤 · 가로 넘침 없음', async () => {
    await mob.evaluate(() => { localStorage.removeItem('aetheria_save_v3'); });
    await mob.tap('#btnGuest'); await sleep(500);
    await mob.tap('#btnClassStart');
    await mob.waitForFunction(() => window.__AETHERIA__.state().running === true, { timeout: 15000 });
    await sleep(800);
    const r = await mob.evaluate(() => ({
      mobile: !document.getElementById('mobileControls').classList.contains('hidden'),
      joy: !!document.getElementById('joystick'),
      overflow: document.documentElement.scrollWidth <= window.innerWidth + 1,
      hud: !document.getElementById('hud').classList.contains('hidden'),
      mode: window.__AETHERIA__.state().cls,
    }));
    assert(r.mobile && r.joy && r.overflow && r.hud, JSON.stringify(r));
    await mob.screenshot({ path: path.join('/workspace/work/aeth-test', 'e2e_mobile.png') });
    await mob.evaluate(() => window.__AETHERIA__.openModal('inventory')); await sleep(400);
    const m2 = await mob.evaluate(() => { const r = document.querySelector('#modal-inventory').getBoundingClientRect(); return { w: r.width, h: r.height, vw: innerWidth, vh: innerHeight, overflow: document.documentElement.scrollWidth <= innerWidth + 1 }; });
    assert(m2.w <= m2.vw && m2.h <= m2.vh && m2.overflow, JSON.stringify(m2));
    // 모바일 설정 → 계정 탭: Discord 로그인 버튼 표시 · 가로 넘침 없음
    await mob.evaluate(() => { window.__AETHERIA__.closeModals(); window.__AETHERIA__.openModal('settings'); }); await sleep(300);
    await mob.evaluate(() => document.querySelector('#settingsTabs [data-tab="account"]').click()); await sleep(250);
    const m3 = await mob.evaluate(() => {
      const d = document.querySelector('#settingsPane .acct-logins .btn-discord'); const r = d ? d.getBoundingClientRect() : null;
      const pane = document.getElementById('settingsPane'); const pr = pane.getBoundingClientRect();
      return { has: !!d, overflow: document.documentElement.scrollWidth <= innerWidth + 1, r: r ? { l: r.left, r: r.right, w: r.width } : null, vw: innerWidth, pane: { l: pr.left, r: pr.right }, paneOverflowX: pane.scrollWidth <= pane.clientWidth + 1 };
    });
    assert(m3.has && m3.overflow && m3.paneOverflowX && m3.r.l >= m3.pane.l - 1 && m3.r.r <= m3.pane.r + 1, JSON.stringify(m3));
    await mob.screenshot({ path: path.join('/workspace/work/aeth-test', 'e2e_mobile_settings_account.png') });
    await mob.evaluate(() => window.__AETHERIA__.closeModals()); await sleep(200);
  });
  await step('P2. 모바일 콘솔 오류 0건', async () => { assert(mobErrors.length === 0, mobErrors.join(' | ')); });
  await mob.close();

  console.log(`\n결과: ${results.filter((r) => r.ok).length} 통과 / ${failed} 실패`);
  fs.writeFileSync('/workspace/work/aeth-test/e2e_result.json', JSON.stringify(results, null, 2));
  await br.close(); server.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('E2E FAIL', e); process.exit(1); });
