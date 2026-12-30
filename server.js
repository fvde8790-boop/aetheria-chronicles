// ⚔️ 에테리아 연대기 (Aetheria Chronicles) — 서버
// 실행: npm install && npm start → http://localhost:3000
// 기능: 정적 파일 서빙 · Google Identity Services 로그인(ID 토큰 검증) · Discord OAuth2 로그인(Authorization Code) ·
//       서명 세션 쿠키 · 클라우드 세이브(GET/POST /api/save) · 리더보드(/api/leaderboard) · 상태(/healthz)
// 저장소: Upstash Redis(REST) → Postgres(DATABASE_URL) → 로컬 JSON 파일(data/store.json) 순으로 자동 선택
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const VERSION = '1.0.0';
const GAME_NAME = '에테리아 연대기';
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data', 'store.json');
const GOOGLE_CLIENT_ID = (process.env.GOOGLE_CLIENT_ID || '').trim();
const DISCORD_CLIENT_ID = (process.env.DISCORD_CLIENT_ID || '').trim();
const DISCORD_CLIENT_SECRET = (process.env.DISCORD_CLIENT_SECRET || '').trim();
const DISCORD_REDIRECT_URI = (process.env.DISCORD_REDIRECT_URI || '').trim();
const PUBLIC_URL = (process.env.PUBLIC_URL || '').trim().replace(/\/+$/, '');
const DISCORD_LOGIN_ENABLED = Boolean(DISCORD_CLIENT_ID && DISCORD_CLIENT_SECRET);
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_DAYS = 30;
const SESSION_MAX_AGE_MS = SESSION_DAYS * 24 * 3600 * 1000;
const COOKIE_NAME = 'aeth_sid';
const STATE_COOKIE_NAME = 'aeth_oauth_state';
const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_SAVE_BYTES = 200 * 1024;
const MAX_SAVES = 5000;
const CLASSES = ['knight', 'mage', 'archer'];

// ---------------------------------------------------------------------------
// 저장 어댑터
// ---------------------------------------------------------------------------
function createFileStore(file) {
  let mem = {};
  let chain = Promise.resolve();
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (raw && typeof raw === 'object') mem = raw;
  } catch (err) {
    if (err.code !== 'ENOENT') console.warn('[store] 파일을 읽지 못해 빈 저장소로 시작:', err.message);
  }
  const flush = () => {
    chain = chain.then(async () => {
      try {
        await fs.promises.mkdir(path.dirname(file), { recursive: true });
        const tmp = `${file}.${process.pid}.tmp`;
        await fs.promises.writeFile(tmp, JSON.stringify(mem));
        await fs.promises.rename(tmp, file);
      } catch (err) {
        console.warn('[store] 저장 실패:', err.message);
      }
    });
    return chain;
  };
  return {
    kind: 'file',
    async get(key) { return Object.prototype.hasOwnProperty.call(mem, key) ? mem[key] : null; },
    async set(key, value) { mem[key] = value; await flush(); },
    async del(key) { delete mem[key]; await flush(); },
  };
}

function createRedisStore(url, token) {
  const base = url.replace(/\/+$/, '');
  const headers = { Authorization: `Bearer ${token}` };
  const cmd = async (pathPart, body) => {
    const opts = { method: body === undefined ? 'GET' : 'POST', headers: { ...headers } };
    if (body !== undefined) opts.body = body;
    const res = await fetch(`${base}/${pathPart}`, opts);
    if (!res.ok) throw new Error(`upstash ${res.status}`);
    const data = await res.json();
    return data.result;
  };
  return {
    kind: 'redis',
    async get(key) { const r = await cmd(`get/${encodeURIComponent(key)}`); return r == null ? null : JSON.parse(r); },
    async set(key, value) { await cmd(`set/${encodeURIComponent(key)}`, JSON.stringify(value)); },
    async del(key) { await cmd(`del/${encodeURIComponent(key)}`); },
  };
}

function createPgStore(connectionString) {
  const { Pool } = require('pg');
  const pool = new Pool({ connectionString, ssl: /localhost|127\.0\.0\.1/.test(connectionString) ? false : { rejectUnauthorized: false }, max: 4 });
  const ready = pool.query('CREATE TABLE IF NOT EXISTS aetheria_kv (key text PRIMARY KEY, value jsonb NOT NULL, updated_at timestamptz DEFAULT now())').catch((e) => console.warn('[pg] init:', e.message));
  return {
    kind: 'postgres',
    async get(key) { await ready; const r = await pool.query('SELECT value FROM aetheria_kv WHERE key=$1', [key]); return r.rows.length ? r.rows[0].value : null; },
    async set(key, value) { await ready; await pool.query('INSERT INTO aetheria_kv(key,value) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=$2, updated_at=now()', [key, JSON.stringify(value)]); },
    async del(key) { await ready; await pool.query('DELETE FROM aetheria_kv WHERE key=$1', [key]); },
  };
}

function pickStore() {
  const u = process.env.UPSTASH_REDIS_REST_URL;
  const t = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (u && t) {
    console.log('[store] Upstash Redis(REST) 영구 저장 사용');
    return createRedisStore(u, t);
  }
  if (process.env.DATABASE_URL) {
    console.log('[store] Postgres(DATABASE_URL) 영구 저장 사용');
    return createPgStore(process.env.DATABASE_URL);
  }
  console.log(`[store] 로컬 JSON 파일 저장 사용: ${DATA_FILE} (Render 무료 플랜은 재배포 시 초기화될 수 있음)`);
  return createFileStore(DATA_FILE);
}

const store = pickStore();
const writeLocks = new Map();
function withLock(key, fn) {
  const prev = writeLocks.get(key) || Promise.resolve();
  const next = prev.then(fn, fn);
  writeLocks.set(key, next.catch(() => {}));
  return next;
}

// ---------------------------------------------------------------------------
// 세션 쿠키 (HMAC-SHA256 서명)
// ---------------------------------------------------------------------------
function b64url(buf) { return Buffer.from(buf).toString('base64url'); }
function signSession(payload) {
  const body = b64url(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}
function verifySigned(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const expect = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  const a = Buffer.from(sig || ''); const b = Buffer.from(expect);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!payload || typeof payload !== 'object' || !payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch (_) { return null; }
}
function parseSession(token) {
  const payload = verifySigned(token);
  if (!payload || typeof payload.uid !== 'string') return null;
  return payload;
}
function readCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    if (part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}
function isSecureReq(req) {
  return Boolean(req.secure || String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https');
}
function appendCookie(res, value) {
  const prev = res.getHeader('Set-Cookie');
  res.setHeader('Set-Cookie', prev ? [].concat(prev, value) : [value]);
}
function setSessionCookie(req, res, payload) {
  const token = signSession(payload);
  const maxAge = Math.floor(SESSION_MAX_AGE_MS / 1000);
  appendCookie(res, `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${isSecureReq(req) ? '; Secure' : ''}`);
}
function clearSessionCookie(req, res) {
  appendCookie(res, `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}
function setStateCookie(req, res, state) {
  const token = signSession({ typ: 'discord_state', state, exp: Date.now() + STATE_TTL_MS });
  appendCookie(res, `${STATE_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/api/auth/discord; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(STATE_TTL_MS / 1000)}${isSecureReq(req) ? '; Secure' : ''}`);
}
function clearStateCookie(req, res) {
  appendCookie(res, `${STATE_COOKIE_NAME}=; Path=/api/auth/discord; HttpOnly; SameSite=Lax; Max-Age=0`);
}
function currentUser(req) {
  return parseSession(readCookie(req, COOKIE_NAME));
}

// ---------------------------------------------------------------------------
// Google ID 토큰 검증
// ---------------------------------------------------------------------------
let googleClient = null;
if (GOOGLE_CLIENT_ID) {
  try {
    const { OAuth2Client } = require('google-auth-library');
    googleClient = new OAuth2Client(GOOGLE_CLIENT_ID);
  } catch (err) {
    console.warn('[auth] google-auth-library를 불러오지 못함:', err.message);
  }
}
async function verifyGoogleToken(credential) {
  if (!GOOGLE_CLIENT_ID || !googleClient) throw new Error('google_not_configured');
  if (typeof credential !== 'string' || credential.length < 40 || credential.length > 4096) throw new Error('bad_token');
  const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: GOOGLE_CLIENT_ID });
  const p = ticket.getPayload();
  if (!p || !p.sub || !p.email) throw new Error('bad_payload');
  if (p.email_verified === false) throw new Error('email_unverified');
  return { sub: p.sub, email: p.email, name: p.name || p.email.split('@')[0], picture: p.picture || '' };
}

// ---------------------------------------------------------------------------
// Discord OAuth2 로그인 (Authorization Code + CSRF state 쿠키)
// ---------------------------------------------------------------------------
function resolveDiscordRedirectUri(req) {
  if (DISCORD_REDIRECT_URI) return DISCORD_REDIRECT_URI;
  if (PUBLIC_URL) return `${PUBLIC_URL}/api/auth/discord/callback`;
  // trust proxy=1 이므로 Render 리버스 프록시 뒤에서도 req.protocol이 https로 해석됨
  return `${req.protocol}://${req.get('host')}/api/auth/discord/callback`;
}
function safeEqualStr(a, b) {
  const x = Buffer.from(String(a || '')); const y = Buffer.from(String(b || ''));
  return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y);
}
function discordAvatarUrl(info) {
  const id = String(info && info.id || '');
  if (info && info.avatar) {
    const ext = String(info.avatar).startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/avatars/${encodeURIComponent(id)}/${encodeURIComponent(info.avatar)}.${ext}?size=128`;
  }
  let idx = 0;
  try { idx = Number((BigInt(id) >> 22n) % 6n); } catch (_) { idx = 0; }
  return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
}
function discordDisplayName(info) {
  const raw = String((info && (info.global_name || info.username)) || '').trim();
  return raw.slice(0, 24) || '모험가';
}
async function exchangeDiscordCode(code, redirectUri) {
  const body = new URLSearchParams({
    client_id: DISCORD_CLIENT_ID,
    client_secret: DISCORD_CLIENT_SECRET,
    grant_type: 'authorization_code',
    code: String(code),
    redirect_uri: redirectUri,
  });
  const res = await fetch('https://discord.com/api/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: body.toString(),
  });
  if (!res.ok) throw new Error(`discord_token_http_${res.status}`);
  const data = await res.json();
  if (!data || typeof data.access_token !== 'string' || !data.access_token) throw new Error('discord_token_invalid');
  return data;
}
async function fetchDiscordProfile(accessToken) {
  const res = await fetch('https://discord.com/api/users/@me', {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`discord_user_http_${res.status}`);
  const info = await res.json();
  if (!info || !info.id) throw new Error('discord_user_invalid');
  return info;
}
function publicUser(u) {
  if (!u) return null;
  const uid = String(u.uid || '');
  const provider = u.provider || (uid.startsWith('discord:') ? 'discord' : 'google');
  return { name: u.name || '모험가', email: u.email || '', picture: u.picture || '', provider };
}

// ---------------------------------------------------------------------------
// 세이브/리더보드
// ---------------------------------------------------------------------------
function clampInt(v, min, max, dflt) {
  const n = Number(v);
  if (!Number.isFinite(n)) return dflt;
  return Math.max(min, Math.min(max, Math.round(n)));
}
function slimSave(save) {
  const s = save && typeof save === 'object' ? save : {};
  const cls = CLASSES.includes(s.cls) ? s.cls : (CLASSES.includes(s.class) ? s.class : 'knight');
  return {
    cls,
    name: String(s.name || '모험가').slice(0, 24),
    level: clampInt(s.level, 1, 60, 1),
    xp: clampInt(s.xp, 0, 99999999, 0),
    gold: clampInt(s.gold, 0, 99999999, 0),
    bossClears: clampInt(s.bossClears, 0, 9999, 0),
    bossTimeMs: clampInt(s.bossTimeMs, 0, 86400000, 0),
    playTime: clampInt(s.playTime, 0, 99999999, 0),
  };
}
async function readLeaderboard() {
  const lb = await store.get('lb:all');
  return Array.isArray(lb) ? lb : [];
}
async function upsertLeaderboard(user, saveRow) {
  return withLock('lb:all', async () => {
    const lb = await readLeaderboard();
    const idx = lb.findIndex((e) => e.uid === user.uid);
    const prev = idx >= 0 ? lb[idx] : null;
    const entry = {
      uid: user.uid,
      name: saveRow.name || user.name || '모험가',
      cls: saveRow.cls,
      level: saveRow.level,
      xp: saveRow.xp,
      gold: saveRow.gold,
      bossClears: Math.max(saveRow.bossClears, 0),
      bossTimeMs: saveRow.bossTimeMs || 0,
      playTime: saveRow.playTime || 0,
      updatedAt: new Date().toISOString(),
    };
    if (idx >= 0) lb[idx] = entry; else lb.push(entry);
    lb.sort((a, b) => (b.level - a.level) || (b.xp - a.xp));
    const out = lb.slice(0, MAX_SAVES);
    await store.set('lb:all', out);
    return { entry, rank: out.findIndex((e) => e.uid === user.uid) + 1, total: out.length };
  });
}
function publicRow(e) {
  return { name: e.name, cls: e.cls, level: e.level, xp: e.xp, gold: e.gold, bossClears: e.bossClears, bossTimeMs: e.bossTimeMs, playTime: e.playTime, updatedAt: e.updatedAt };
}

// ---------------------------------------------------------------------------
// Express
// ---------------------------------------------------------------------------
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '300kb' }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});

app.get('/healthz', async (req, res) => {
  res.json({ status: 'ok', game: GAME_NAME, version: VERSION, store: store.kind, googleLogin: !!GOOGLE_CLIENT_ID, discordLogin: DISCORD_LOGIN_ENABLED, time: new Date().toISOString() });
});

app.get('/api/config', (req, res) => {
  res.json({
    game: GAME_NAME,
    version: VERSION,
    googleClientId: GOOGLE_CLIENT_ID || null,
    googleLoginEnabled: !!GOOGLE_CLIENT_ID,
    discordLoginEnabled: DISCORD_LOGIN_ENABLED,
    store: store.kind,
    persistent: store.kind !== 'file',
  });
});

app.post('/api/auth/google', async (req, res) => {
  try {
    const info = await verifyGoogleToken(req.body && req.body.credential);
    const uid = 'g_' + crypto.createHash('sha256').update(info.sub).digest('hex').slice(0, 24);
    const user = { uid, provider: 'google', providerId: info.sub, name: info.name.slice(0, 24), email: info.email, picture: info.picture };
    await store.set(`user:${uid}`, user);
    setSessionCookie(req, res, { uid, provider: 'google', exp: Date.now() + SESSION_MAX_AGE_MS });
    res.json({ ok: true, user: publicUser(user) });
  } catch (err) {
    const code = err.message === 'google_not_configured' ? 503 : 401;
    const msg = err.message === 'google_not_configured' ? 'GOOGLE_CLIENT_ID가 설정되지 않았어요' : 'Google 로그인 토큰을 확인하지 못했어요';
    res.status(code).json({ ok: false, error: msg });
  }
});

// Discord OAuth2 시작 — CSRF state를 서명 쿠키에 담고 Discord 인증 화면으로 보냄
app.get('/api/auth/discord', (req, res) => {
  const wantsJson = req.query.format === 'json' || String(req.headers.accept || '').includes('application/json');
  if (!DISCORD_LOGIN_ENABLED) {
    if (wantsJson) return res.status(503).json({ ok: false, error: 'discord_not_configured', message: 'DISCORD_CLIENT_ID/DISCORD_CLIENT_SECRET가 설정되지 않았어요' });
    return res.redirect(302, '/?auth_error=discord_not_configured');
  }
  const state = crypto.randomBytes(24).toString('base64url');
  setStateCookie(req, res, state);
  const redirectUri = resolveDiscordRedirectUri(req);
  const query = [
    `client_id=${encodeURIComponent(DISCORD_CLIENT_ID)}`,
    `redirect_uri=${encodeURIComponent(redirectUri)}`,
    'response_type=code',
    'scope=identify%20email',
    `state=${encodeURIComponent(state)}`,
  ].join('&');
  res.redirect(302, `https://discord.com/oauth2/authorize?${query}`);
});

// Discord OAuth2 콜백 — state 검증 → code 교환 → 프로필 조회 → 공용 세션 쿠키 발급
app.get('/api/auth/discord/callback', async (req, res) => {
  const wantsJson = req.query.format === 'json' || String(req.headers.accept || '').includes('application/json');
  const fail = (code, status = 400) => {
    if (wantsJson) return res.status(status).json({ ok: false, error: code });
    return res.redirect(302, `/?auth_error=${encodeURIComponent(code)}`);
  };
  clearStateCookie(req, res);
  if (!DISCORD_LOGIN_ENABLED) return fail('discord_not_configured', 503);
  if (req.query.error) return fail(req.query.error === 'access_denied' ? 'discord_denied' : 'discord_error', 400);
  const stateCookie = verifySigned(readCookie(req, STATE_COOKIE_NAME));
  const qState = typeof req.query.state === 'string' ? req.query.state : '';
  if (!stateCookie || stateCookie.typ !== 'discord_state' || !safeEqualStr(stateCookie.state, qState)) {
    return fail('discord_state_mismatch', 400);
  }
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  if (!code) return fail('discord_error', 400);
  try {
    const redirectUri = resolveDiscordRedirectUri(req);
    const token = await exchangeDiscordCode(code, redirectUri);
    const info = await fetchDiscordProfile(token.access_token);
    const uid = `discord:${info.id}`;
    const prev = await store.get(`user:${uid}`);
    const user = {
      ...(prev && typeof prev === 'object' ? prev : {}),
      uid,
      provider: 'discord',
      providerId: String(info.id),
      name: discordDisplayName(info),
      email: info.email || (prev && prev.email) || '',
      picture: discordAvatarUrl(info),
      updatedAt: new Date().toISOString(),
    };
    await store.set(`user:${uid}`, user);
    setSessionCookie(req, res, { uid, provider: 'discord', exp: Date.now() + SESSION_MAX_AGE_MS });
    res.redirect(302, '/?auth=discord_ok');
  } catch (err) {
    console.warn('[auth/discord] 로그인 실패:', err.message);
    return fail('discord_failed', 502);
  }
});

app.get('/api/auth/me', (req, res) => {
  const s = currentUser(req);
  if (!s) return res.json({ ok: false, user: null });
  store.get(`user:${s.uid}`).then((u) => {
    if (!u) return res.json({ ok: false, user: null });
    res.json({ ok: true, user: publicUser({ ...u, uid: u.uid || s.uid }) });
  }).catch(() => res.status(500).json({ ok: false, user: null }));
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.get('/api/save', async (req, res) => {
  const s = currentUser(req);
  if (!s) return res.status(401).json({ ok: false, error: '로그인이 필요해요', save: null });
  try {
    const rec = await store.get(`save:${s.uid}`);
    res.json({ ok: true, save: rec ? rec.save : null, updatedAt: rec ? rec.updatedAt : null });
  } catch (err) {
    res.status(500).json({ ok: false, error: '세이브를 불러오지 못했어요', save: null });
  }
});

app.post('/api/save', async (req, res) => {
  const s = currentUser(req);
  if (!s) return res.status(401).json({ ok: false, error: '로그인이 필요해요' });
  const body = req.body;
  if (!body || typeof body.save !== 'object' || body.save === null || Array.isArray(body.save)) {
    return res.status(400).json({ ok: false, error: '세이브 데이터가 올바르지 않아요' });
  }
  const size = Buffer.byteLength(JSON.stringify(body.save));
  if (size > MAX_SAVE_BYTES) return res.status(413).json({ ok: false, error: '세이브가 너무 커요' });
  try {
    const row = slimSave(body.save);
    const updatedAt = new Date().toISOString();
    await store.set(`save:${s.uid}`, { save: body.save, updatedAt });
    const lb = await upsertLeaderboard({ uid: s.uid, name: row.name }, row);
    res.json({ ok: true, updatedAt, rank: lb.rank, total: lb.total });
  } catch (err) {
    console.error('[save]', err.message);
    res.status(500).json({ ok: false, error: '세이브 저장에 실패했어요' });
  }
});

app.get('/api/leaderboard', async (req, res) => {
  try {
    const sort = String(req.query.sort || 'level');
    const lb = await readLeaderboard();
    const keyMap = {
      level: (a, b) => (b.level - a.level) || (b.xp - a.xp),
      boss: (a, b) => (b.bossClears - a.bossClears) || (b.level - a.level) || ((a.bossTimeMs || 9e9) - (b.bossTimeMs || 9e9)),
      speed: (a, b) => ((a.bossTimeMs || 9e9) - (b.bossTimeMs || 9e9)) || (b.level - a.level),
      gold: (a, b) => (b.gold - a.gold),
    };
    const cmp = keyMap[sort] || keyMap.level;
    const rows = [...lb].sort(cmp).slice(0, 50).map((e, i) => ({ rank: i + 1, ...publicRow(e) }));
    const s = currentUser(req);
    let me = null;
    if (s) {
      const mine = lb.find((e) => e.uid === s.uid);
      if (mine) {
        const idx = [...lb].sort(cmp).findIndex((e) => e.uid === s.uid);
        me = { rank: idx + 1, ...publicRow(mine) };
      }
    }
    res.json({ ok: true, sort: keyMap[sort] ? sort : 'level', total: lb.length, rows, me });
  } catch (err) {
    res.status(500).json({ ok: false, error: '순위표를 불러오지 못했어요', rows: [] });
  }
});

app.use(express.static(PUBLIC_DIR, {
  etag: true,
  setHeaders(res, filePath) {
    if (filePath.includes(`${path.sep}vendor${path.sep}`)) res.setHeader('Cache-Control', 'public, max-age=86400');
    else res.setHeader('Cache-Control', 'no-cache');
  },
}));
app.get('*', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

if (require.main === module) {
  app.listen(PORT, () => console.log(`⚔️ ${GAME_NAME} v${VERSION} → http://localhost:${PORT}`));
}

module.exports = { app, VERSION, GAME_NAME, signSession, COOKIE_NAME, STATE_COOKIE_NAME, resolveDiscordRedirectUri, discordAvatarUrl, publicUser };
