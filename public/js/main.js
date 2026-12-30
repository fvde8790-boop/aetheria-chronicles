// ⚔️ 에테리아 연대기 — 진입점 (부트스트랩 · 입력 · 루프 · Google/Discord 로그인 · 세이브 · 설정 적용)
import * as THREE from 'three';
import { createWorld } from './world.js';
import { createGame } from './game.js';
import { AudioEngine } from './audio.js';
import { UI, keyLabel } from './ui.js';
import { CLASSES, WORLD, SAVE_VERSION, BIOME_TITLES } from './data.js';

const LS_KEY = 'aetheria_save_v3';
const LS_SETTINGS = 'aetheria_settings_v1';
const DEFAULT_KEYS = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', dodge: 'ShiftLeft', interact: 'KeyF',
  skill1: 'Digit1', skill2: 'Digit2', skill3: 'Digit3', skill4: 'Digit4', potionHp: 'KeyQ', potionMp: 'KeyE',
  inventory: 'KeyI', quests: 'KeyJ', map: 'KeyM', lockOn: 'Tab', settings: 'Escape',
};
const IS_TOUCH = (typeof window !== 'undefined') && (('ontouchstart' in window) || (navigator.maxTouchPoints > 0 && !(window.matchMedia && window.matchMedia('(pointer: fine)').matches)));
const DEFAULT_SETTINGS = {
  quality: IS_TOUCH ? 'medium' : 'high', shadows: IS_TOUCH ? 'medium' : 'high', resScale: IS_TOUCH ? 0.85 : 1.0, viewDistance: IS_TOUCH ? 190 : 240, showFps: false, targetFps: 60,
  master: 0.8, bgm: 0.55, sfx: 0.8, muted: false,
  sensitivity: 1.0, invertY: false, fov: 65,
  keys: { ...DEFAULT_KEYS },
};
const QUALITY_PRESETS = {
  low: { resScale: 0.7, shadows: 'off', viewDistance: 140 },
  medium: { resScale: 0.85, shadows: 'medium', viewDistance: 190 },
  high: { resScale: 1.0, shadows: 'high', viewDistance: 250 },
  ultra: { resScale: 1.0, shadows: 'high', viewDistance: 320 },
};

let settings = loadSettings();
let config = {};
let user = null;
let serverSave = null;
let localSave = loadLocalSave();
let renderer, scene, camera, world, game, ui, audio;
let titleMode = true;
let paused = false;
let lastDraw = 0;
let lookAccum = { x: 0, y: 0 };
let autoSaveT = 0;
let fpsSmoothed = 60;
let elapsed = 0;
let gisReady = false;
let booted = false;
const isTouch = ('ontouchstart' in window) || matchMedia('(pointer: coarse)').matches;

// ---------------------------------------------------------------------------
// 설정 / 세이브 유틸
// ---------------------------------------------------------------------------
function loadSettings() {
  try {
    const raw = JSON.parse(localStorage.getItem(LS_SETTINGS) || 'null');
    if (raw && typeof raw === 'object') return { ...DEFAULT_SETTINGS, ...raw, keys: { ...DEFAULT_KEYS, ...(raw.keys || {}) } };
  } catch (_) {}
  return JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
}
function saveSettings() { try { localStorage.setItem(LS_SETTINGS, JSON.stringify(settings)); } catch (_) {} }
function loadLocalSave() {
  try { const raw = JSON.parse(localStorage.getItem(LS_KEY) || 'null'); if (raw && raw.cls && CLASSES[raw.cls]) return raw; } catch (_) {}
  return null;
}
function clearLocalSave() { try { localStorage.removeItem(LS_KEY); } catch (_) {} localSave = null; }
function summarizeSave(s) {
  if (!s) return null;
  return { name: s.name || '모험가', cls: CLASSES[s.cls] ? s.cls : 'knight', level: s.level || 1 };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

// ---------------------------------------------------------------------------
// 부트
// ---------------------------------------------------------------------------
async function boot() {
  ui = new UI(makeHooks(), settings, config);
  audio = new AudioEngine();

  renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('game-canvas'), antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * settings.resScale);
  renderer.setSize(window.innerWidth, window.innerHeight, false);

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(settings.fov || 65, window.innerWidth / window.innerHeight, 0.1, 1500);

  ui.setLoading(8, '세계의 지도를 펼치는 중…');
  await nextFrame();
  world = createWorld(scene, renderer);
  ui.setLoading(48, '지형과 바이옴을 빚는 중…');
  await nextFrame(); await sleep(30);
  ui.setLoading(70, '하늘과 낮·밤을 연결하는 중…');
  await nextFrame();

  // 서버 설정 · 로그인 확인
  try {
    const [cfgRes, meRes] = await Promise.all([fetch('/api/config').catch(() => null), fetch('/api/auth/me').catch(() => null)]);
    if (cfgRes && cfgRes.ok) config = await cfgRes.json();
    if (meRes && meRes.ok) { const d = await meRes.json(); user = d.user || null; }
    if (user) { const sv = await fetch('/api/save').catch(() => null); if (sv && sv.ok) { const d = await sv.json(); serverSave = d.save || null; } }
  } catch (err) { console.warn('[boot] 서버 연결 실패 — 오프라인 모드로 진행', err.message); }
  ui.config = config;
  ui.setLoading(88, '모험자를 기다리는 중…');
  await nextFrame();

  game = createGame({ scene, camera, renderer, world, audio, ui, settings, config });
  ui.game = game; ui.camera = camera;

  applyAllSettings();
  world.setTime(0.37);

  ui.setLoading(100, '에테리아에 오신 것을 환영합니다!');
  await sleep(250);
  ui.hideLoading();
  ui.updateLoginUI(user, config);
  ui.showTitle(getContinueSaveInfo());
  setupGoogleLogin();
  handleAuthQuery();
  window.addEventListener('resize', onResize);
  bindInput();
  booted = true;
  requestAnimationFrame(loop);
  window.__AETHERIA_READY = true;
}

function getContinueSaveInfo() {
  if (user) return serverSave ? summarizeSave(serverSave) : (localSave ? summarizeSave(localSave) : null);
  return localSave ? summarizeSave(localSave) : null;
}
function getContinueSave() {
  if (user) return serverSave || localSave;
  return localSave;
}

// ---------------------------------------------------------------------------
// 훅 (UI → main)
// ---------------------------------------------------------------------------
function makeHooks() {
  return {
    getSaveInfo: getContinueSaveInfo,
    getUser: () => user,
    onGuestStart: () => { safeAudioInit(); ui.showClassSelect(localSave?.cls || 'knight'); },
    onContinue: () => { const s = getContinueSave(); if (s) startGame(s); else ui.showClassSelect('knight'); },
    onStartGame: (cls, name) => handleStartGame(cls, name),
    onLoginGoogle: () => triggerGoogleLogin(),
    onLoginDiscord: () => triggerDiscordLogin(),
    onLogout: async () => { try { await fetch('/api/auth/logout', { method: 'POST' }); } catch (_) {} user = null; serverSave = null; ui.updateLoginUI(user, config); ui.toast('로그아웃했어요.', 'info'); if (ui.isModalOpen()) ui.renderSettings(); },
    onSettingsChange: (key, value) => changeSetting(key, value),
    onRebind: (action, code) => { settings.keys[action] = code; saveSettings(); if (game.running) ui.buildSkillBar(); },
    onResetKeys: () => { settings.keys = { ...DEFAULT_KEYS }; saveSettings(); if (game.running) ui.buildSkillBar(); },
    onSaveManual: () => saveNow(true),
    onExportSave: () => exportSave(),
    onImportSave: () => importSave(),
    onChangeClass: () => { changeClassFlow(); },
    onNewGame: async () => {
      const ok = await ui.confirm('정말 처음부터 새로 시작할까요?\n현재 세이브는 새 모험으로 덮어써집니다.');
      if (!ok) return;
      clearLocalSave(); serverSave = null;
      if (user) { try { await fetch('/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ save: { cls: 'knight', name: '모험가', level: 1, xp: 0, gold: 0, _reset: true } }) }); } catch (_) {} }
      if (game.running) stopToTitle(false);
      ui.showClassSelect('knight');
    },
    onRespawn: () => game.respawnPlayer(),
    onModalOpen: () => { paused = true; if (document.pointerLockElement) document.exitPointerLock(); },
    onModalClose: () => { paused = false; },
    onDialogueClosed: () => {},
    onUiSound: (n) => audio.sfx(n),
  };
}

// ---------------------------------------------------------------------------
// Google 로그인 (Google Identity Services) + Discord 로그인 (OAuth2 Authorization Code)
// ---------------------------------------------------------------------------
const AUTH_ERROR_MESSAGES = {
  discord_not_configured: 'Discord 로그인 키(DISCORD_CLIENT_ID/SECRET) 설정 대기 중 — 게스트 모드로 자동 저장돼요.',
  discord_denied: 'Discord 로그인을 취소했어요. 게스트 모드로 계속 플레이할 수 있어요.',
  discord_state_mismatch: 'Discord 로그인 확인 값이 일치하지 않아요. 다시 시도해 주세요.',
  discord_failed: 'Discord 로그인에 실패했어요. 잠시 후 다시 시도해 주세요.',
  discord_error: 'Discord 로그인에 실패했어요. 다시 시도해 주세요.',
};
function setupGoogleLogin() {
  if (!config.googleLoginEnabled || !config.googleClientId) { ui.updateLoginUI(user, config); return; }
  const tryInit = (tries = 0) => {
    if (window.google?.accounts?.id) {
      try {
        window.google.accounts.id.initialize({ client_id: config.googleClientId, callback: onGoogleCredential, auto_select: false, cancel_on_tap_outside: true });
        const wrap = document.getElementById('googleBtn');
        if (wrap) { wrap.innerHTML = ''; window.google.accounts.id.renderButton(wrap, { theme: 'outline', size: 'large', width: 260, text: 'signin_with', shape: 'pill', locale: 'ko' }); }
        document.getElementById('btnGoogleCustom')?.classList.add('hidden');
        gisReady = true;
        return;
      } catch (err) { console.warn('[gis] init 실패', err.message); }
    }
    if (tries < 40) setTimeout(() => tryInit(tries + 1), 250);
    else {
      // GIS 모듈을 끝내 불러오지 못하면 커스텀 Google 버튼이라도 눌러볼 수 있게 남김
      document.getElementById('btnGoogleCustom')?.classList.remove('hidden');
      ui.updateLoginUI(user, config);
    }
  };
  tryInit();
}
function triggerGoogleLogin() {
  if (!config.googleLoginEnabled || !config.googleClientId) {
    ui.toast('Google 로그인 키(GOOGLE_CLIENT_ID) 설정 대기 중 — 게스트 모드로 자동 저장돼요.', 'info');
    return;
  }
  if (window.google?.accounts?.id) { window.google.accounts.id.prompt(); }
  else ui.toast('Google 로그인 모듈을 불러오는 중이에요… 잠시 후 다시 시도해 주세요.', 'info');
}
function triggerDiscordLogin() {
  if (!config.discordLoginEnabled) {
    ui.toast('Discord 로그인 키(DISCORD_CLIENT_ID/SECRET) 설정 대기 중 — 게스트 모드로 자동 저장돼요.', 'info');
    return;
  }
  // Discord OAuth2 → /api/auth/discord/callback → /?auth=discord_ok 로 돌아옴
  window.location.assign('/api/auth/discord');
}
// 로그인 후 돌아온 ?auth=... / ?auth_error=... 를 토스트로 보여주고 주소창을 깨끗이 정리
function handleAuthQuery() {
  let auth = null; let err = null;
  try {
    const url = new URL(window.location.href);
    auth = url.searchParams.get('auth');
    err = url.searchParams.get('auth_error');
    if (!auth && !err) return;
    url.searchParams.delete('auth');
    url.searchParams.delete('auth_error');
    const qs = url.searchParams.toString();
    window.history.replaceState(null, '', url.pathname + (qs ? `?${qs}` : '') + url.hash);
  } catch (_) { return; }
  if (auth === 'discord_ok') {
    if (user) {
      ui.toast(`Discord 로그인 완료! 환영합니다, ${user.name}님`, 'quest');
      audio.sfx('quest');
      if (!serverSave && localSave) ui.toast('이 기기의 게스트 세이브를 이어서 클라우드에 저장할 수 있어요.', 'info');
    } else {
      ui.toast('Discord 로그인 세션을 확인하지 못했어요. 다시 시도해 주세요.', 'warn');
    }
  } else if (err) {
    ui.toast(AUTH_ERROR_MESSAGES[err] || '로그인에 실패했어요. 다시 시도해 주세요.', 'warn');
  }
}
async function onGoogleCredential(resp) {
  if (!resp?.credential) return;
  try {
    const r = await fetch('/api/auth/google', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ credential: resp.credential }) });
    const d = await r.json();
    if (!r.ok || !d.ok) { ui.toast(d.error || 'Google 로그인에 실패했어요.', 'warn'); return; }
    user = d.user;
    const sv = await fetch('/api/save');
    const sd = await sv.json();
    serverSave = sd.save || null;
    ui.updateLoginUI(user, config);
    ui.toast(`Google 로그인 완료! 환영합니다, ${user.name}님`, 'quest');
    audio.sfx('quest');
    if (ui.isModalOpen() && ui.activeModalName === 'settings') ui.renderSettings();
    if (titleMode) ui.showTitle(getContinueSaveInfo());
    if (!serverSave && localSave) ui.toast('이 기기의 게스트 세이브를 이어서 클라우드에 저장할 수 있어요.', 'info');
  } catch (err) { ui.toast('로그인 서버에 연결하지 못했어요.', 'warn'); }
}

// ---------------------------------------------------------------------------
// 게임 시작 / 종료
// ---------------------------------------------------------------------------
function safeAudioInit() { try { audio.init(); } catch (_) {} }
function applyAllSettings() {
  const s = settings;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, IS_TOUCH ? 1.5 : 2) * s.resScale);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  const shadowLevel = s.shadows;
  renderer.shadowMap.enabled = shadowLevel !== 'off';
  if (world) {
    world.sun.castShadow = shadowLevel !== 'off';
    const mapSize = shadowLevel === 'high' ? 2048 : shadowLevel === 'medium' ? 1024 : 512;
    if (world.sun.shadow.mapSize.width !== mapSize) {
      world.sun.shadow.mapSize.set(mapSize, mapSize);
      if (world.sun.shadow.map) { world.sun.shadow.map.dispose(); world.sun.shadow.map = null; }
    }
    world.setFogScale(Math.max(0.55, Math.min(2.0, 230 / (s.viewDistance || 240))));
    if (scene.environment) scene.environmentIntensity = s.quality === 'low' ? 0.12 : s.quality === 'medium' ? 0.22 : s.quality === 'ultra' ? 0.4 : 0.3;
    world.sun.castShadow = shadowLevel !== 'off';
    // 그림자 변경 반영
    scene.traverse((o) => { if (o.isMesh && o.material && o.material.needsUpdate !== undefined) { /* noop */ } });
  }
  if (camera) camera.fov = s.fov || 65;
  audio.setVolumes({ master: s.master, bgm: s.bgm, sfx: s.sfx, muted: s.muted });
  const fpsEl = document.getElementById('fpsCounter');
  if (fpsEl) fpsEl.classList.toggle('hidden', !s.showFps);
  saveSettings();
}
function changeSetting(key, value) {
  if (key === 'quality') {
    settings.quality = value;
    const p = QUALITY_PRESETS[value] || QUALITY_PRESETS.high;
    settings.resScale = p.resScale; settings.shadows = p.shadows; settings.viewDistance = p.viewDistance;
    applyAllSettings();
    if (ui.activeModalName === 'settings') ui.renderSettings();
    return;
  }
  if (key === 'shadows' && settings.shadows !== 'off' && value === 'off') { /* allowed */ }
  settings[key] = value;
  applyAllSettings();
}
function startGame(save, cls, name) {
  safeAudioInit();
  ui.hideTitle(); ui.hideClassSelect(); ui.closeModals();
  game.start(save || null, cls, name);
  ui.showHud();
  titleMode = false; paused = false;
  autoSaveT = 0;
  ui.setInteract(null);
  ui.hideDeath();
  const s = game.state;
  if (save) ui.showBanner('모험 재개', `${s.name} · ${CLASSES[s.cls].name} Lv.${s.level}`);
  else ui.showBanner('에테리아 연대기', `${s.name}의 모험이 시작된다`);
  audio.setMood('village'); audio.update(0.016, 0);
  if (!isTouch) setTimeout(() => { try { const p = document.getElementById('game-canvas').requestPointerLock?.(); if (p && p.catch) p.catch(() => {}); } catch (_) {} }, 120);
  window.__AETHERIA__.state = snapshot;
}
function stopToTitle(save = true) {
  if (save && game.running) saveNow();
  if (game.running) game.stop();
  game.running = false;
  titleMode = true; paused = false;
  ui.closeModals(); ui.hideHud(); ui.closeDialogue();
  if (document.pointerLockElement) document.exitPointerLock();
  world.setTime(0.37);
  ui.updateLoginUI(user, config);
  ui.showTitle(getContinueSaveInfo());
}
function changeClassFlow() {
  const cur = game.running ? game.serialize() : getContinueSave();
  if (game.running) { stopToTitle(true); }
  else { ui.hideTitle(); }
  ui.showClassSelect(cur?.cls || 'knight');
  // 선택 완료 시 같은 세이브에서 직업만 변경하도록 임시 표시
  ui._classChangeBase = cur || null;
}
function startFromClassScreen(cls, name) {
  // hooks.onStartGame 경유 — 직업 변경 모드면 기존 세이브 유지하며 직업만 교체
  startGame(null, cls, name);
}

// 세이브
async function saveNow(manual = false) {
  if (!game.running || !game.state) return;
  game.state.settings = JSON.parse(JSON.stringify(settings));
  const save = game.serialize();
  try { localStorage.setItem(LS_KEY, JSON.stringify(save)); localSave = save; } catch (_) {}
  if (user) {
    try {
      const r = await fetch('/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ save }) });
      if (r.ok) { const d = await r.json(); serverSave = save; if (manual) ui.toast(`클라우드에 저장했어요! (순위 ${d.rank}위)`, 'loot'); }
      else if (manual) ui.toast('클라우드 저장에 실패했어요.', 'warn');
    } catch (_) { if (manual) ui.toast('클라우드에 연결하지 못해 이 기기에만 저장했어요.', 'warn'); }
  } else if (manual) ui.toast('이 기기에 저장했어요.', 'loot');
  if (manual) audio.sfx('coin');
}
function exportSave() {
  const save = game.running ? game.serialize() : getContinueSave();
  if (!save) { ui.toast('내보낼 세이브가 없어요.', 'warn'); return; }
  const blob = new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `aetheria_save_${save.name || 'hero'}_Lv${save.level || 1}.json`;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  ui.toast('세이브 파일을 내보냈어요.', 'loot');
}
function importSave() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
  inp.addEventListener('change', async () => {
    const f = inp.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data || typeof data !== 'object' || !CLASSES[data.cls]) throw new Error('bad');
      if (game.running) { game.stop(); game.running = false; }
      titleMode = false;
      startGame(data);
      ui.toast('세이브를 불러왔어요!', 'loot');
    } catch (_) { ui.toast('세이브 파일이 올바르지 않아요.', 'warn'); }
  });
  inp.click();
}

// ---------------------------------------------------------------------------
// 입력
// ---------------------------------------------------------------------------
const keysDown = new Set();
function bindInput() {
  const canvas = document.getElementById('game-canvas');
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', clearInputs);
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('mousemove', onMouseMove);
  document.addEventListener('pointerlockchange', () => { document.body.classList.toggle('locked', document.pointerLockElement === canvas); });
  // 모바일 터치
  bindTouch(canvas);
  // 자동 저장
  document.addEventListener('visibilitychange', () => { if (document.hidden && game?.running) saveNow(); });
  window.addEventListener('beforeunload', () => { if (game?.running && !user) { try { localStorage.setItem(LS_KEY, JSON.stringify(game.serialize())); } catch (_) {} } });
  // 버튼
  document.getElementById('mobAttack')?.addEventListener('touchstart', (e) => { e.preventDefault(); doAction('attack'); }, { passive: false });
  document.getElementById('mobDodge')?.addEventListener('touchstart', (e) => { e.preventDefault(); game.tryDodge(); }, { passive: false });
  document.getElementById('mobJump')?.addEventListener('touchstart', (e) => { e.preventDefault(); game.tryJump(); }, { passive: false });
  document.getElementById('mobPotionHp')?.addEventListener('touchstart', (e) => { e.preventDefault(); game.usePotion('hp'); }, { passive: false });
  document.getElementById('mobInteract')?.addEventListener('touchstart', (e) => { e.preventDefault(); game.doInteract(); }, { passive: false });
  document.getElementById('mobLock')?.addEventListener('touchstart', (e) => { e.preventDefault(); toggleLockOn(); }, { passive: false });
}
function clearInputs() { keysDown.clear(); game.input.fwd = game.input.back = game.input.left = game.input.right = 0; game.input.block = false; game.input.attackHeld = false; }
function onKeyDown(e) {
  if (!booted) return;
  if (ui.rebindState) { e.preventDefault(); ui.finishRebind(e.code); return; }
  if (titleMode) return;
  const code = e.code;
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) e.preventDefault();
  if (e.repeat) { if (code === settings.keys.attack) return; }
  if (code === settings.keys.settings) {
    if (ui.isModalOpen()) ui.closeModals();
    else if (ui.isDialogueOpen()) ui.closeDialogue();
    else ui.openModal('settings');
    return;
  }
  if (code === 'Escape') { if (ui.isModalOpen()) ui.closeModals(); else if (ui.isDialogueOpen()) ui.closeDialogue(); return; }
  if (ui.isModalOpen()) return;
  if (ui.isDialogueOpen()) { if (code === settings.keys.interact) { ui.closeDialogue(); } return; }
  if (keysDown.has(code)) return;
  keysDown.add(code);
  const K = settings.keys;
  if (code === K.forward) game.input.fwd = 1;
  else if (code === K.back) game.input.back = 1;
  else if (code === K.left) game.input.left = 1;
  else if (code === K.right) game.input.right = 1;
  else if (code === K.jump) game.tryJump();
  else if (code === K.dodge) game.tryDodge();
  else if (code === K.skill1) game.castSkill(0);
  else if (code === K.skill2) game.castSkill(1);
  else if (code === K.skill3) game.castSkill(2);
  else if (code === K.skill4) game.castSkill(3);
  else if (code === K.potionHp) game.usePotion('hp');
  else if (code === K.potionMp) game.usePotion('mp');
  else if (code === K.interact) game.doInteract();
  else if (code === K.inventory) ui.openModal('inventory');
  else if (code === K.quests) ui.openModal('quests');
  else if (code === K.map) ui.openModal('map');
  else if (code === K.lockOn) toggleLockOn();
}
function onKeyUp(e) {
  const code = e.code; keysDown.delete(code);
  const K = settings.keys;
  if (code === K.forward) game.input.fwd = 0;
  else if (code === K.back) game.input.back = 0;
  else if (code === K.left) game.input.left = 0;
  else if (code === K.right) game.input.right = 0;
}
function doAction(action) {
  if (titleMode || ui.isModalOpen() || ui.isDialogueOpen()) return;
  if (action === 'attack') game.startBasicAttack();
}
function toggleLockOn() {
  const P = game.player; if (!P) return;
  if (P.lockTarget) { P.lockTarget = null; return; }
  let best = null, bd = 28;
  for (const e of game.enemies) {
    if (!e.alive) continue;
    const d = Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z);
    if (d < bd) { bd = d; best = e; }
  }
  P.lockTarget = best;
  if (best) { audio.sfx('ui'); ui.toast(`🎯 대상 고정: ${best.def.name}`, 'info'); }
}
function onMouseDown(e) {
  if (titleMode || !game?.running) { safeAudioInit(); return; }
  if (ui.isModalOpen() || ui.isDialogueOpen()) return;
  safeAudioInit();
  const canvas = document.getElementById('game-canvas');
  if (document.pointerLockElement !== canvas) {
    if (e.target === canvas && !isTouch) { try { const p = canvas.requestPointerLock?.(); if (p && p.catch) p.catch(() => {}); } catch (_) {} }
  }
  if (e.button === 0) { game.input.attackHeld = true; doAction('attack'); }
  else if (e.button === 2) { game.input.block = true; if (game.player) game.player.blockT = 0.18; dragging = true; dragX = e.clientX; dragY = e.clientY; }
}
let dragging = false, dragX = 0, dragY = 0;
function onMouseUp(e) {
  if (e.button === 0) game.input.attackHeld = false;
  if (e.button === 2) { game.input.block = false; dragging = false; }
}
function onMouseMove(e) {
  if (titleMode || !game?.running) return;
  const canvas = document.getElementById('game-canvas');
  if (document.pointerLockElement === canvas) {
    const s = settings.sensitivity * 0.0022;
    lookAccum.x += e.movementX * s;
    lookAccum.y += e.movementY * s * (settings.invertY ? 1 : -1) * -1;
  } else if (dragging) {
    const s = settings.sensitivity * 0.005;
    lookAccum.x += (e.clientX - dragX) * s; lookAccum.y += (e.clientY - dragY) * s * (settings.invertY ? -1 : 1);
    dragX = e.clientX; dragY = e.clientY;
  }
}
function consumeLook() {
  const l = { x: lookAccum.x, y: lookAccum.y };
  lookAccum.x = 0; lookAccum.y = 0;
  return l;
}

// 모바일 터치 (조이스틱 · 시점 드래그)
let joyId = null, lookId = null, lookLX = 0, lookLY = 0;
function bindTouch(canvas) {
  const joy = document.getElementById('joystick'), knob = document.getElementById('joystickKnob');
  if (!joy) return;
  const joyMove = (t) => {
    const rect = joy.getBoundingClientRect(); const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    let dx = t.clientX - cx, dy = t.clientY - cy; const maxR = rect.width * 0.36; const d = Math.hypot(dx, dy);
    if (d > maxR) { dx *= maxR / d; dy *= maxR / d; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const nx = dx / maxR, ny = dy / maxR;
    game.input.left = nx < -0.28 ? 1 : 0; game.input.right = nx > 0.28 ? 1 : 0;
    game.input.fwd = ny < -0.28 ? 1 : 0; game.input.back = ny > 0.28 ? 1 : 0;
  };
  joy.addEventListener('touchstart', (e) => { e.preventDefault(); const t = e.changedTouches[0]; joyId = t.identifier; joyMove(t); }, { passive: false });
  joy.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === joyId) joyMove(t); }, { passive: false });
  const joyEnd = (e) => { for (const t of e.changedTouches) if (t.identifier === joyId) { joyId = null; knob.style.transform = ''; game.input.fwd = game.input.back = game.input.left = game.input.right = 0; } };
  joy.addEventListener('touchend', joyEnd); joy.addEventListener('touchcancel', joyEnd);
  canvas.addEventListener('touchstart', (e) => {
    if (titleMode || !game?.running) { safeAudioInit(); return; }
    if (ui.isModalOpen() || ui.isDialogueOpen()) return;
    const t = e.changedTouches[0];
    if (lookId === null) { lookId = t.identifier; lookLX = t.clientX; lookLY = t.clientY; }
  }, { passive: true });
  canvas.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === lookId) {
        const s = settings.sensitivity * 0.0055;
        lookAccum.x -= (t.clientX - lookLX) * s; lookAccum.y -= (t.clientY - lookLY) * s * (settings.invertY ? -1 : 1);
        lookLX = t.clientX; lookLY = t.clientY;
      }
    }
  }, { passive: true });
  const lookEnd = (e) => { for (const t of e.changedTouches) if (t.identifier === lookId) lookId = null; };
  canvas.addEventListener('touchend', lookEnd); canvas.addEventListener('touchcancel', lookEnd);
}

// ---------------------------------------------------------------------------
// 리사이즈
// ---------------------------------------------------------------------------
function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * settings.resScale);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
}

// ---------------------------------------------------------------------------
// 메인 루프
// ---------------------------------------------------------------------------
function updateTitleCamera(t) {
  const a = 0.6 + Math.sin(t * 0.06) * 0.5;
  const r = 30;
  const cx = WORLD.village.x + Math.sin(a) * r, cz = WORLD.village.z + Math.cos(a) * r;
  const y = Math.max(world.heightAt(cx, cz) + 7.5, 9.5);
  camera.position.set(cx, y, cz);
  camera.lookAt(WORLD.village.x - 2, 5.5, WORLD.village.z - 26);
  camera.fov = 55; camera.updateProjectionMatrix();
}
function loop(now) {
  requestAnimationFrame(loop);
  const target = Number(settings.targetFps) || 60;
  const minInterval = 1000 / target - 2.5;
  if (now - lastDraw < minInterval) return;
  let rawDt = Math.min(0.06, (now - lastDraw) / 1000);
  lastDraw = now;
  if (!rawDt || rawDt <= 0) rawDt = 0.016;
  elapsed += rawDt;
  fpsSmoothed = fpsSmoothed * 0.92 + (1 / rawDt) * 0.08;
  ui.fps = fpsSmoothed;

  if (titleMode) {
    updateTitleCamera(elapsed);
    world.update(rawDt, null, camera);
    if (ui.activeModalName === 'map' || ui.activeModalName === 'inventory' || ui.activeModalName === 'quests' || ui.activeModalName === 'shop') { /* 타이틀에선 없음 */ }
  } else if (game.running) {
    const blocking = ui.isModalOpen() || ui.isDialogueOpen();
    if (!blocking) {
      let gdt = rawDt;
      if (game.hitstop > 0) { game.hitstop -= rawDt; gdt *= 0.05; }
      // 홀드 공격 (좌클릭 유지)
      if (game.input.attackHeld && !game.player.attack && !game.player.dead) game.startBasicAttack();
      if (game.input.block && game.player) game.player.blockT = Math.max(game.player.blockT, 0.12);
      game.update(gdt);
      game.updateCamera(gdt, consumeLook());
      world.update(gdt, game.player.pos, camera);
      // 바이옴/밤에 따른 음악
      const px = game.player.pos.x, pz = game.player.pos.z;
      const biome = world.biomeAt(px, pz);
      let mood = game.bossActive ? 'boss' : (world.env.night > 0.55 ? 'night' : (BIOME_TITLES[biome]?.bgm || 'plains'));
      audio.setMood(mood); audio.update(gdt, world.env.night);
      // 자동 저장
      autoSaveT += gdt;
      if (autoSaveT > 20) { autoSaveT = 0; saveNow(false); }
    } else {
      // 모달/대화 중: 세계는 살아 있지만 게임 로직은 정지
      consumeLook();
      world.update(rawDt * 0.35, game.player.pos, camera);
      game.updateCamera(0, null);
      audio.update(rawDt * 0.2, world.env.night);
    }
  }
  renderer.render(scene, camera);
}

// ---------------------------------------------------------------------------
// E2E · 디버그
// ---------------------------------------------------------------------------
function snapshot() {
  const s = game.state, P = game.player;
  return {
    running: game.running, titleMode, paused, modal: ui.activeModalName, dialogue: ui.isDialogueOpen(),
    cls: s?.cls, name: s?.name, level: s?.level, xp: s?.xp, gold: s?.gold, hp: P?.hp, mp: P?.mp, maxHp: P?.maxHp, maxMp: P?.maxMp,
    pos: P ? { x: +P.pos.x.toFixed(2), y: +P.pos.y.toFixed(2), z: +P.pos.z.toFixed(2) } : null,
    quests: s?.quests, inventory: s?.inventory, equipped: s?.equipped, potions: s?.potions,
    biome: P ? world.biomeAt(P.pos.x, P.pos.z) : null, time: world.getTime(), night: world.env.night,
    enemiesAlive: game.enemies.filter((e) => e.alive).length, bossActive: !!game.bossActive, bossHp: game.bossActive?.hp ?? null,
    cd: P?.cd, buffs: P?.buffs, dead: P?.dead, user: user ? { name: user.name, email: user.email } : null, config,
    locked: P?.lockTarget?.def?.name || null,
  };
}
window.__AETHERIA__ = {
  ready: false,
  get game() { return game; }, get world() { return world; }, get ui() { return ui; }, get camera() { return camera; }, get renderer() { return renderer; }, get scene() { return scene; }, get audio() { return audio; },
  state: snapshot,
  startGame: (save, cls, name) => startGame(save, cls, name),
  startGuest: (cls, name) => { safeAudioInit(); startGame(null, cls || 'knight', name || '테스터'); },
  continueSave: () => { const s = getContinueSave(); if (s) startGame(s); return !!s; },
  stopToTitle: () => stopToTitle(true),
  teleport: (x, z) => game.teleportTo(x, z, '디버그'),
  setTime: (t) => world.setTime(t),
  resumeTime: () => world.resumeTime(),
  attack: () => game.startBasicAttack(),
  skill: (i) => game.castSkill(i),
  dodge: () => game.tryDodge(),
  interact: () => game.doInteract(),
  lockOn: () => toggleLockOn(),
  damageAll: (n) => { let k = 0; for (const e of game.enemies) if (e.alive) { game.hurtEnemy(e, n, { noCrit: true, noHitstop: true, sound: false }); k++; } return k; },
  hurtNearest: (dmg) => { const P = game.player; const e = game.enemies.filter((x) => x.alive).sort((a, b) => Math.hypot(a.pos.x - P.pos.x, a.pos.z - P.pos.z) - Math.hypot(b.pos.x - P.pos.x, b.pos.z - P.pos.z))[0]; if (!e) return null; return game.hurtEnemy(e, dmg, {}); },
  killNearest: () => { const P = game.player; const e = game.enemies.filter((x) => x.alive && !x.isBoss).sort((a, b) => Math.hypot(a.pos.x - P.pos.x, a.pos.z - P.pos.z) - Math.hypot(b.pos.x - P.pos.x, b.pos.z - P.pos.z))[0]; if (!e) return null; game.hurtEnemy(e, 99999, { noCrit: true, noHitstop: true, sound: false }); return e.type; },
  hurtPlayer: (n) => game.hurtPlayer(n, game.player.pos, { unblockable: true }),
  addXp: (n) => game.addXp(n),
  addGold: (n) => game.addGold(n),
  addItem: (id, auto) => game.addItem(id, auto !== false),
  saveNow: (m) => saveNow(m),
  openModal: (n) => ui.openModal(n),
  closeModals: () => ui.closeModals(),
  teleportWaypoint: (id) => { const wp = game.waypointObjs.find((w) => w.id === id); if (wp) { wp.discovered = true; if (!game.state.quests.waypoints.includes(id)) game.state.quests.waypoints.push(id); game.teleportTo(wp.x, wp.z, wp.name); } return !!wp; },
  setCam: (yaw, pitch) => { game.camYaw = yaw; game.camPitch = pitch; },
  setCamDist: (d) => { game.camDistLock = d || null; if (d) game.camDist = d; },
  sceneStats: () => { let meshes = 0, tris = 0; scene.traverse((o) => { if (o.isMesh) { meshes++; const g = o.geometry; tris += g?.index ? g.index.count / 3 : (g?.attributes?.position?.count || 0) / 3; } }); return { meshes, tris: Math.round(tris), calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries }; },
  user: () => user,
};

// onStartGame 훅에서 직업 변경 모드 처리
const origStart = startFromClassScreen;
function handleStartGame(cls, name) {
  const base = ui._classChangeBase;
  if (base) {
    ui._classChangeBase = null;
    const npc = JSON.parse(JSON.stringify(base));
    npc.cls = cls; npc.name = name || npc.name;
    npc.equipped = { ...(npc.equipped || {}) };
    npc.equipped.weapon = CLASSES[cls].startWeapon;
    if (!npc.equipped.armor) npc.equipped.armor = 'cloth_tunic';
    startGame(npc);
    ui.toast(`${CLASSES[cls].name}(으)로 전직했어요!`, 'quest');
  } else {
    startGame(null, cls, name);
  }
}

boot().catch((err) => {
  console.error('[boot] 치명적 오류', err && (err.stack || err.message || String(err)));
  const t = document.getElementById('loadingText'); if (t) t.textContent = `불러오기 실패: ${err && err.message ? err.message : err}`;
});
