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
delete process.env.DISCORD_CLIENT_ID;
delete process.env.DISCORD_CLIENT_SECRET;
delete process.env.DISCORD_REDIRECT_URI;
delete process.env.PUBLIC_URL;
delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.DATABASE_URL;

const { app, signSession, COOKIE_NAME, STATE_COOKIE_NAME, VERSION } = require('../server.js');

let passed = 0; let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log(`  ✅ ${name}`); }
  catch (err) { failed++; console.error(`  ❌ ${name}\n     ${err.message}`); }
}

let base;
let server;
function request(b, method, p, body, cookie, headers = {}) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? null : JSON.stringify(body);
    const r = http.request(b + p, {
      method,
      headers: {
        ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
        ...headers,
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
const req = (method, p, body, cookie, headers) => request(base, method, p, body, cookie, headers);
const cookieFor = (uid) => `${COOKIE_NAME}=${encodeURIComponent(signSession({ uid, exp: Date.now() + 3600e3 }))}`;
const setCookies = (r) => { const sc = r.headers['set-cookie']; return Array.isArray(sc) ? sc : (sc ? [sc] : []); };
const cookiePair = (r, name) => { const c = setCookies(r).find((x) => x.startsWith(name + '=')); return c ? c.split(';')[0] : null; };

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
    assert.strictEqual(r.json.discordLogin, false);
  });

  await test('GET /api/config → googleClientId null, discordLoginEnabled false, version match', async () => {
    const r = await req('GET', '/api/config');
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.json.googleClientId, null);
    assert.strictEqual(r.json.googleLoginEnabled, false);
    assert.strictEqual(r.json.discordLoginEnabled, false);
    assert.strictEqual(r.json.version, VERSION);
  });

  await test('GET /api/auth/discord 미설정 → auth_error 리다이렉트 / JSON 503', async () => {
    const r = await req('GET', '/api/auth/discord');
    assert.strictEqual(r.status, 302);
    assert.strictEqual(r.headers.location, '/?auth_error=discord_not_configured');
    assert.strictEqual(setCookies(r).length, 0);
    const j = await req('GET', '/api/auth/discord?format=json');
    assert.strictEqual(j.status, 503);
    assert.strictEqual(j.json.ok, false);
    assert.strictEqual(j.json.error, 'discord_not_configured');
    const j2 = await req('GET', '/api/auth/discord', undefined, undefined, { Accept: 'application/json' });
    assert.strictEqual(j2.status, 503);
    assert.strictEqual(j2.json.error, 'discord_not_configured');
  });

  await test('GET /api/auth/discord/callback 미설정 → 크래시 없이 auth_error 리다이렉트', async () => {
    const r = await req('GET', '/api/auth/discord/callback?code=abc&state=xyz');
    assert.strictEqual(r.status, 302);
    assert.strictEqual(r.headers.location, '/?auth_error=discord_not_configured');
    assert.ok(setCookies(r).some((c) => c.startsWith(STATE_COOKIE_NAME + '=') && c.includes('Max-Age=0')), 'state 쿠키 삭제 헤더');
    assert.ok(!cookiePair(r, COOKIE_NAME), '세션 쿠키가 발급되면 안 됨');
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

  // =========================================================================
  // Discord OAuth2 로그인 (DISCORD_CLIENT_ID/SECRET 설정 + Discord API fetch 모킹)
  // =========================================================================
  let server2 = null;
  const tmpDir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'aetheria-discord-test-'));
  const realFetch = global.fetch;
  const discordCalls = [];
  const jsonRes = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });
  let dBase = '';
  let expectedRedirectUri = '';
  let srv2 = null;

  await test('Discord 환경변수 설정 시 서버 기동 → /api/config · /healthz 활성화', async () => {
    process.env.DATA_FILE = path.join(tmpDir2, 'store.json');
    process.env.DISCORD_CLIENT_ID = 'discord-test-client';
    process.env.DISCORD_CLIENT_SECRET = 'discord-test-secret';
    delete process.env.DISCORD_REDIRECT_URI;
    delete process.env.PUBLIC_URL;
    delete require.cache[require.resolve('../server.js')];
    srv2 = require('../server.js');
    server2 = await new Promise((r) => { const s = srv2.app.listen(0, '127.0.0.1', () => r(s)); });
    dBase = `http://127.0.0.1:${server2.address().port}`;
    expectedRedirectUri = `${dBase}/api/auth/discord/callback`;
    global.fetch = async (url, opts = {}) => {
      const u = String(url);
      if (u.startsWith('https://discord.com/api/oauth2/token')) {
        const params = new URLSearchParams(String(opts.body || ''));
        discordCalls.push({ kind: 'token', method: opts.method, params });
        if (params.get('grant_type') === 'authorization_code' && params.get('code') === 'good-code'
          && params.get('client_id') === 'discord-test-client' && params.get('client_secret') === 'discord-test-secret'
          && params.get('redirect_uri') === expectedRedirectUri) {
          return jsonRes({ token_type: 'Bearer', access_token: 'mock-access-token', expires_in: 604800, refresh_token: 'mock-refresh', scope: 'identify email' });
        }
        return jsonRes({ error: 'invalid_grant' }, 400);
      }
      if (u.startsWith('https://discord.com/api/users/@me')) {
        discordCalls.push({ kind: 'user', method: opts.method || 'GET', auth: opts.headers && opts.headers.Authorization });
        if (opts.headers && opts.headers.Authorization === 'Bearer mock-access-token') {
          return jsonRes({ id: '80351110224678912', username: 'hero_user', global_name: '히어로', discriminator: '0', avatar: 'a_1234abcd', email: 'hero@example.com', verified: true });
        }
        return jsonRes({ message: '401: Unauthorized', code: 0 }, 401);
      }
      throw new Error('unexpected fetch: ' + u);
    };
    const cfg = await request(dBase, 'GET', '/api/config');
    assert.strictEqual(cfg.json.discordLoginEnabled, true);
    assert.strictEqual(cfg.json.googleLoginEnabled, false);
    const hz = await request(dBase, 'GET', '/healthz');
    assert.strictEqual(hz.json.discordLogin, true);
  });

  await test('Discord authorize 리다이렉트: scope·state·CSRF 쿠키(서명/HttpOnly/Lax/10분)', async () => {
    const r = await request(dBase, 'GET', '/api/auth/discord');
    assert.strictEqual(r.status, 302);
    assert.ok(r.headers.location.startsWith('https://discord.com/oauth2/authorize?'), r.headers.location);
    assert.ok(r.headers.location.includes('scope=identify%20email'));
    const loc = new URL(r.headers.location);
    assert.strictEqual(loc.searchParams.get('client_id'), 'discord-test-client');
    assert.strictEqual(loc.searchParams.get('redirect_uri'), expectedRedirectUri);
    assert.strictEqual(loc.searchParams.get('response_type'), 'code');
    assert.strictEqual(loc.searchParams.get('scope'), 'identify email');
    const state = loc.searchParams.get('state');
    assert.ok(state && state.length >= 24, `state=${state}`);
    const sc = setCookies(r).find((c) => c.startsWith(STATE_COOKIE_NAME + '='));
    assert.ok(sc, 'state 쿠키 필요');
    assert.ok(/HttpOnly/i.test(sc) && /SameSite=Lax/i.test(sc), sc);
    assert.ok(sc.includes('Max-Age=600') && sc.includes('Path=/api/auth/discord'), sc);
  });

  await test('Render 프록시(X-Forwarded-Proto: https) → redirect_uri https + Secure 쿠키', async () => {
    const r = await request(dBase, 'GET', '/api/auth/discord', undefined, undefined, { 'X-Forwarded-Proto': 'https' });
    assert.strictEqual(r.status, 302);
    const loc = new URL(r.headers.location);
    assert.strictEqual(loc.searchParams.get('redirect_uri'), expectedRedirectUri.replace('http://', 'https://'));
    const sc = setCookies(r).find((c) => c.startsWith(STATE_COOKIE_NAME + '='));
    assert.ok(sc && /;\s*Secure/i.test(sc), sc);
    assert.strictEqual(srv2.resolveDiscordRedirectUri({ protocol: 'https', get: () => 'etria.onrender.com' }), 'https://etria.onrender.com/api/auth/discord/callback');
  });

  await test('CSRF state 불일치/누락/위조/만료 → 거부 (세션 미발급, 토큰 교환 미호출)', async () => {
    const before = discordCalls.length;
    const start = await request(dBase, 'GET', '/api/auth/discord');
    const state = new URL(start.headers.location).searchParams.get('state');
    const stateCookie = cookiePair(start, STATE_COOKIE_NAME);
    const expectMismatch = (r, label) => {
      assert.strictEqual(r.headers.location, '/?auth_error=discord_state_mismatch', `${label}: ${r.headers.location}`);
      assert.ok(!cookiePair(r, COOKIE_NAME), `${label}: 세션 쿠키 금지`);
    };
    // 1) state 쿠키 없음
    expectMismatch(await request(dBase, 'GET', `/api/auth/discord/callback?code=good-code&state=${encodeURIComponent(state)}`), '쿠키 없음');
    // 2) 쿼리 state 변조
    expectMismatch(await request(dBase, 'GET', '/api/auth/discord/callback?code=good-code&state=forged-state', undefined, stateCookie), 'state 변조');
    // 3) 쿠키 서명 변조
    expectMismatch(await request(dBase, 'GET', `/api/auth/discord/callback?code=good-code&state=${encodeURIComponent(state)}`, undefined, stateCookie.slice(0, -4) + 'AAAA'), '서명 변조');
    // 4) state 쿠키 없이 쿼리 state만 있음
    expectMismatch(await request(dBase, 'GET', '/api/auth/discord/callback?code=good-code'), 'state 누락');
    // 5) 만료된 state 쿠키 (서명은 유효하지만 exp 과거)
    const expired = `${STATE_COOKIE_NAME}=${encodeURIComponent(signSession({ typ: 'discord_state', state, exp: Date.now() - 1000 }))}`;
    expectMismatch(await request(dBase, 'GET', `/api/auth/discord/callback?code=good-code&state=${encodeURIComponent(state)}`, undefined, expired), '만료');
    // 6) JSON 응답 모드 → 400
    const j = await request(dBase, 'GET', `/api/auth/discord/callback?code=good-code&state=forged-state&format=json`, undefined, stateCookie);
    assert.strictEqual(j.status, 400);
    assert.strictEqual(j.json.ok, false);
    assert.strictEqual(j.json.error, 'discord_state_mismatch');
    assert.strictEqual(discordCalls.length, before, 'CSRF 실패 시 Discord API를 호출하면 안 됨');
  });

  await test('Discord 콜백 성공: code 교환 → 프로필 → discord:<id> 세션·아바타·표시 이름', async () => {
    const start = await request(dBase, 'GET', '/api/auth/discord');
    const state = new URL(start.headers.location).searchParams.get('state');
    const stateCookie = cookiePair(start, STATE_COOKIE_NAME);
    const cb = await request(dBase, 'GET', `/api/auth/discord/callback?code=good-code&state=${encodeURIComponent(state)}`, undefined, stateCookie);
    assert.strictEqual(cb.status, 302);
    assert.strictEqual(cb.headers.location, '/?auth=discord_ok');
    const sessionCookie = cookiePair(cb, COOKIE_NAME);
    assert.ok(sessionCookie, '세션 쿠키 필요');
    assert.ok(setCookies(cb).some((c) => c.startsWith(STATE_COOKIE_NAME + '=') && c.includes('Max-Age=0')), 'state 쿠키 삭제');
    const sidHeader = setCookies(cb).find((c) => c.startsWith(COOKIE_NAME + '='));
    assert.ok(/HttpOnly/i.test(sidHeader) && /SameSite=Lax/i.test(sidHeader), sidHeader);
    // 서명 검증 + 클레임
    const payload = JSON.parse(Buffer.from(decodeURIComponent(sessionCookie.split('=')[1]).split('.')[0], 'base64url').toString('utf8'));
    assert.strictEqual(payload.uid, 'discord:80351110224678912');
    assert.strictEqual(payload.provider, 'discord');
    // 토큰 교환 요청 내용
    const tok = discordCalls.filter((c) => c.kind === 'token').pop();
    assert.strictEqual(tok.params.get('code'), 'good-code');
    assert.strictEqual(tok.params.get('redirect_uri'), expectedRedirectUri);
    assert.strictEqual(tok.params.get('client_secret'), 'discord-test-secret');
    // 프로필
    const me = await request(dBase, 'GET', '/api/auth/me', undefined, sessionCookie);
    assert.strictEqual(me.json.ok, true);
    assert.strictEqual(me.json.user.name, '히어로');
    assert.strictEqual(me.json.user.email, 'hero@example.com');
    assert.strictEqual(me.json.user.provider, 'discord');
    assert.strictEqual(me.json.user.picture, 'https://cdn.discordapp.com/avatars/80351110224678912/a_1234abcd.gif?size=128');
  });

  await test('Discord 세션으로 세이브 저장·불러오기·리더보드·로그아웃 (Google과 동일 저장소)', async () => {
    const start = await request(dBase, 'GET', '/api/auth/discord');
    const state = new URL(start.headers.location).searchParams.get('state');
    const stateCookie = cookiePair(start, STATE_COOKIE_NAME);
    const cb = await request(dBase, 'GET', `/api/auth/discord/callback?code=good-code&state=${encodeURIComponent(state)}`, undefined, stateCookie);
    const sessionCookie = cookiePair(cb, COOKIE_NAME);
    const save = { cls: 'archer', name: '히어로', level: 9, xp: 1234, gold: 321, bossClears: 1, bossTimeMs: 91000, playTime: 100, inventory: [{ id: 'ash_bow' }], quests: { main: 2 } };
    const p = await request(dBase, 'POST', '/api/save', { save }, sessionCookie);
    assert.strictEqual(p.status, 200);
    assert.strictEqual(p.json.ok, true);
    assert.strictEqual(p.json.rank, 1);
    const g = await request(dBase, 'GET', '/api/save', undefined, sessionCookie);
    assert.strictEqual(g.status, 200);
    assert.deepStrictEqual(g.json.save, save);
    assert.ok(g.json.updatedAt);
    const lb = await request(dBase, 'GET', '/api/leaderboard?sort=level', undefined, sessionCookie);
    assert.ok(lb.json.rows.some((r) => r.name === '히어로'), JSON.stringify(lb.json.rows));
    assert.ok(lb.json.me && lb.json.me.rank === 1, JSON.stringify(lb.json.me));
    // 저장 키가 discord:<id> 인지 확인
    const raw = JSON.parse(fs.readFileSync(process.env.DATA_FILE, 'utf8'));
    assert.ok(raw['save:discord:80351110224678912'], 'discord uid 저장 키');
    assert.ok(raw['user:discord:80351110224678912'], 'discord 사용자 키');
    const lo = await request(dBase, 'POST', '/api/auth/logout', undefined, sessionCookie);
    assert.strictEqual(lo.status, 200);
    assert.ok(String(lo.headers['set-cookie']).includes('Max-Age=0'));
  });

  await test('Discord 오류 처리: access_denied → discord_denied, 나쁜 code → discord_failed', async () => {
    const start = await request(dBase, 'GET', '/api/auth/discord');
    const state = new URL(start.headers.location).searchParams.get('state');
    const stateCookie = cookiePair(start, STATE_COOKIE_NAME);
    const denied = await request(dBase, 'GET', `/api/auth/discord/callback?error=access_denied&state=${encodeURIComponent(state)}`, undefined, stateCookie);
    assert.strictEqual(denied.status, 302);
    assert.strictEqual(denied.headers.location, '/?auth_error=discord_denied');
    const bad = await request(dBase, 'GET', `/api/auth/discord/callback?code=bad-code&state=${encodeURIComponent(state)}`, undefined, stateCookie);
    assert.strictEqual(bad.status, 302);
    assert.strictEqual(bad.headers.location, '/?auth_error=discord_failed');
    assert.ok(!cookiePair(bad, COOKIE_NAME));
  });

  await test('Discord 아바타 URL 헬퍼 (애니메이션 gif / 기본 아바타 인덱스)', async () => {
    assert.strictEqual(srv2.discordAvatarUrl({ id: '1', avatar: 'abc' }), 'https://cdn.discordapp.com/avatars/1/abc.png?size=128');
    assert.strictEqual(srv2.discordAvatarUrl({ id: '80351110224678912', avatar: 'a_1234abcd' }), 'https://cdn.discordapp.com/avatars/80351110224678912/a_1234abcd.gif?size=128');
    const idx = Number((80351110224678912n >> 22n) % 6n);
    assert.strictEqual(srv2.discordAvatarUrl({ id: '80351110224678912' }), `https://cdn.discordapp.com/embed/avatars/${idx}.png`);
  });

  global.fetch = realFetch;
  if (server2) server2.close();
  fs.rmSync(tmpDir2, { recursive: true, force: true });
  delete process.env.DISCORD_CLIENT_ID;
  delete process.env.DISCORD_CLIENT_SECRET;

  server.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
  console.log(`\n결과: ${passed} 통과 / ${failed} 실패`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
