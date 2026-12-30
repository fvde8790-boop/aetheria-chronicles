// ⚔️ 에테리아 연대기 서버 API 테스트 — node tests/server.test.js
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aetheria-test-'));
process.env.DATA_FILE = path.join(tmpDir, 'store.json');
process.env.SESSION_SECRET = 'test-secret-for-aetheria';
delete process.env.GOOGLE_CLIENT_ID;
delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.DATABASE_URL;

const { app, signSession, COOKIE_NAME, VERSION } = require('../server.js');

let passed = 0; let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log(`  ✅ ${name}`); }
  catch (err) { failed++; console.error(`  ❌ ${name}\n     ${err.message}`); }
}

let base;
let server;
function req(method, p, body, cookie) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? null : JSON.stringify(body);
    const r = http.request(base + p, {
      method,
      headers: {
        ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
      },
    }, (res) => {
      let raw = '';
      res.on('data', (c) => { raw += c; });
      res.on('end', () => {
        let json = null; try { json = JSON.parse(raw); } catch (_) {}
        resolve({ status: res.statusCode, headers: res.headers, json, raw });
      });
    });
    r.on('error', reject);
    if (data) r.write(data);
    r.end();
  });
}
const cookieFor = (uid) => `${COOKIE_NAME}=${encodeURIComponent(signSession({ uid, exp: Date.now() + 3600e3 }))}`;

(async () => {
  await new Promise((r) => { server = app.listen(0, '127.0.0.1', r); });
  base = `http://127.0.0.1:${server.address().port}`;
  console.log('⚔️ 에테리아 연대기 서버 테스트');

  await test('GET /healthz → 200 ok', async () => {
    const r = await req('GET', '/healthz');
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.json.status, 'ok');
    assert.strictEqual(r.json.store, 'file');
    assert.strictEqual(r.json.googleLogin, false);
  });

  await test('GET /api/config → googleClientId null, version match', async () => {
    const r = await req('GET', '/api/config');
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.json.googleClientId, null);
    assert.strictEqual(r.json.googleLoginEnabled, false);
    assert.strictEqual(r.json.version, VERSION);
  });

  await test('정적 index.html / vendor three / css 제공', async () => {
    const idx = await req('GET', '/');
    assert.strictEqual(idx.status, 200);
    assert.ok(idx.raw.includes('에테리아 연대기'));
    const three = await req('GET', '/vendor/three/three.module.js');
    assert.strictEqual(three.status, 200);
    assert.ok(three.raw.length > 100000);
    const css = await req('GET', '/css/style.css');
    assert.strictEqual(css.status, 200);
  });

  await test('GET /api/auth/me 로그인 없음 → 200 (user null)', async () => {
    const r = await req('GET', '/api/auth/me');
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.json.user, null);
  });

  await test('POST /api/save 로그인 없음 → 401', async () => {
    const r = await req('POST', '/api/save', { save: { level: 5 } });
    assert.strictEqual(r.status, 401);
    const g = await req('GET', '/api/save');
    assert.strictEqual(g.status, 401);
  });

  await test('POST /api/auth/google 설정 없음 → 503', async () => {
    const r = await req('POST', '/api/auth/google', { credential: 'x'.repeat(80) });
    assert.strictEqual(r.status, 503);
    assert.strictEqual(r.json.ok, false);
  });

  await test('세션 쿠키로 세이브 저장 → 다시 불러오기 일치', async () => {
    const uid = 'g_test_user_1';
    const cookie = cookieFor(uid);
    const save = { cls: 'mage', name: '세레스', level: 12, xp: 4321, gold: 777, bossClears: 1, bossTimeMs: 145000, playTime: 3600, inventory: [{ id: 'ember_staff' }], quests: { main: 3 } };
    const r = await req('POST', '/api/save', { save }, cookie);
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.json.ok, true);
    assert.strictEqual(r.json.rank, 1);
    const g = await req('GET', '/api/save', undefined, cookie);
    assert.strictEqual(g.status, 200);
    assert.deepStrictEqual(g.json.save, save);
    assert.ok(g.json.updatedAt);
  });

  await test('세이브 필드 정규화(잘못된 값 보정)', async () => {
    const cookie = cookieFor('g_test_user_2');
    const r = await req('POST', '/api/save', { save: { cls: 'hacker', name: 'x'.repeat(60), level: 9999, gold: -5, bossClears: 'abc' } }, cookie);
    assert.strictEqual(r.status, 200);
    const lb = await req('GET', '/api/leaderboard?sort=level');
    const row = lb.json.rows.find((x) => x.name === 'x'.repeat(24));
    assert.ok(row);
    assert.strictEqual(row.cls, 'knight');
    assert.strictEqual(row.level, 60);
    assert.strictEqual(row.gold, 0);
    assert.strictEqual(row.bossClears, 0);
  });

  await test('잘못된 세이브 바디 → 400', async () => {
    const r = await req('POST', '/api/save', { save: [1, 2, 3] }, cookieFor('g_bad'));
    assert.strictEqual(r.status, 400);
    const r2 = await req('POST', '/api/save', { nope: true }, cookieFor('g_bad'));
    assert.strictEqual(r2.status, 400);
  });

  await test('위조 세션 쿠키 거부 → 401', async () => {
    const fake = `${COOKIE_NAME}=${encodeURIComponent('eyJ1aWQiOiJoYWNrIiwiZXhwIjo5OTk5OTk5OTk5OTk5fQ.deadbeef')}`;
    const r = await req('GET', '/api/save', undefined, fake);
    assert.strictEqual(r.status, 401);
  });

  await test('리더보드 정렬(level/boss/speed/gold) + me', async () => {
    const c3 = cookieFor('g_test_user_3');
    await req('POST', '/api/save', { save: { cls: 'archer', name: '바람', level: 30, xp: 9000, gold: 5000, bossClears: 3, bossTimeMs: 98000, playTime: 9000 } }, c3);
    const lvl = await req('GET', '/api/leaderboard?sort=level', undefined, c3);
    assert.strictEqual(lvl.json.rows[0].name, 'x'.repeat(24));
    assert.strictEqual(lvl.json.me.rank, 2);
    const boss = await req('GET', '/api/leaderboard?sort=boss');
    assert.strictEqual(boss.json.rows[0].name, '바람');
    const speed = await req('GET', '/api/leaderboard?sort=speed');
    assert.strictEqual(speed.json.rows[0].name, '바람');
    const gold = await req('GET', '/api/leaderboard?sort=gold');
    assert.strictEqual(gold.json.rows[0].name, '바람');
    assert.ok(gold.json.rows.every((x) => !('uid' in x)));
  });

  await test('파일 저장소 재시작 후에도 세이브 유지', async () => {
    const raw = JSON.parse(fs.readFileSync(process.env.DATA_FILE, 'utf8'));
    assert.ok(raw['save:g_test_user_3']);
    assert.ok(Array.isArray(raw['lb:all']));
  });

  await test('로그아웃 → 쿠키 삭제 헤더', async () => {
    const r = await req('POST', '/api/auth/logout');
    assert.strictEqual(r.status, 200);
    assert.ok(String(r.headers['set-cookie']).includes('Max-Age=0'));
  });

  await test('알 수 없는 경로 → index.html (SPA)', async () => {
    const r = await req('GET', '/some/route');
    assert.strictEqual(r.status, 200);
    assert.ok(r.raw.includes('<div id="app"'));
  });

  server.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
  console.log(`\n결과: ${passed} 통과 / ${failed} 실패`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
