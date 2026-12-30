// ⚔️ 에테리아 연대기 — UI (HUD · 모달 · 지도 · 설정 · 상점 · 인벤토리 · 퀘스트 · 리더보드)
import * as THREE from 'three';
import { CLASSES, ITEMS, RARITY, QUESTS, SHOP_STOCK, WAYPOINTS, ENEMIES, WORLD, BIOME_TITLES, GAME_TITLE, NPCS } from './data.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const fmt = (n) => Math.round(n).toLocaleString('ko-KR');

const KEY_ACTIONS = [
  ['forward', '앞으로 이동'], ['back', '뒤로 이동'], ['left', '왼쪽 이동'], ['right', '오른쪽 이동'],
  ['jump', '점프'], ['dodge', '회피 구르기'], ['interact', '상호작용'],
  ['skill1', '스킬 1'], ['skill2', '스킬 2'], ['skill3', '스킬 3'], ['skill4', '스킬 4'],
  ['potionHp', '체력 물약'], ['potionMp', '마나 물약'],
  ['inventory', '가방'], ['quests', '퀘스트 일지'], ['map', '월드 맵'], ['lockOn', '대상 고정(락온)'], ['settings', '설정 / 일시정지'],
];
const DEFAULT_KEYS = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', dodge: 'ShiftLeft', interact: 'KeyF',
  skill1: 'Digit1', skill2: 'Digit2', skill3: 'Digit3', skill4: 'Digit4', potionHp: 'KeyQ', potionMp: 'KeyE',
  inventory: 'KeyI', quests: 'KeyJ', map: 'KeyM', lockOn: 'Tab', settings: 'Escape',
};
const NPC_ICONS = { arthur: '🧙', garen: '🔨', rina: '🪙', sera: '🛡️' };
const NPC_ROLES = { arthur: '마을 원로', garen: '대장장이', rina: '잡화 상인', sera: '모험자 길드장' };
// 로그인 버튼·계정 배지용 인라인 아이콘 (Discord 공식 마크 / Google G)
const DC_SVG = '<svg viewBox="0 0 127.14 96.36" fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><path d="M107.7 8.07A105.15 105.15 0 0 0 81.47 0a72.06 72.06 0 0 0-3.36 6.83 97.68 97.68 0 0 0-29.11 0A72.37 72.37 0 0 0 45.64 0a105.89 105.89 0 0 0-26.25 8.09C2.79 32.65-1.71 56.6.54 80.21a105.73 105.73 0 0 0 32.17 16.15 77.7 77.7 0 0 0 6.89-11.11 68.42 68.42 0 0 1-10.85-5.18c.91-.66 1.8-1.34 2.66-2a75.57 75.57 0 0 0 64.32 0c.87.71 1.76 1.39 2.66 2a68.68 68.68 0 0 1-10.87 5.19 77 77 0 0 0 6.89 11.1 105.25 105.25 0 0 0 32.19-16.14c2.64-27.38-4.51-51.11-18.9-72.15ZM42.45 65.69C36.18 65.69 31 60 31 53s5-12.74 11.43-12.74S54 46 53.89 53s-5.05 12.69-11.44 12.69Zm42.24 0C78.41 65.69 73.25 60 73.25 53s5-12.74 11.44-12.74S96.23 46 96.12 53s-5.04 12.69-11.43 12.69Z"/></svg>';
const G_SVG = '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.57 5.57 0 0 1-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.27 14.29A7.19 7.19 0 0 1 4.89 12c0-.8.14-1.57.38-2.29V6.62H1.29A11.99 11.99 0 0 0 0 12c0 1.94.47 3.77 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.69 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z"/></svg>';

export function keyLabel(code) {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Num' + code.slice(6);
  const map = { ShiftLeft: 'Shift', ShiftRight: 'RShift', ControlLeft: 'Ctrl', ControlRight: 'RCtrl', Space: 'Space', Escape: 'Esc', Tab: 'Tab', Enter: 'Enter', Backspace: 'Bksp', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', AltLeft: 'Alt', Mouse0: '좌클릭', Mouse2: '우클릭' };
  return map[code] || code;
}

export class UI {
  constructor(hooks, settings, config) {
    this.hooks = hooks; this.settings = settings; this.config = config;
    this.game = null; this.camera = null;
    this.activeModalName = null;
    this.selectedCls = 'knight';
    this.invSelected = -1;
    this.shopType = 'blacksmith'; this.shopTab = 'buy';
    this.settingsTab = 'graphics';
    this.lbSort = 'level'; this.lbRows = [];
    this.rebindState = null;
    this.fps = 60; this._lastHud = 0;
    this.markerEls = new Map();
    this.skillEls = []; this.mobSkillEls = [];
    this.mapDrawn = false;
    this._confirmResolve = null;
    this._bindStatic();
  }

  // ---------------------------------------------------------------------
  _bindStatic() {
    const h = this.hooks;
    $('btnGuest')?.addEventListener('click', () => h.onGuestStart && h.onGuestStart());
    $('btnContinue')?.addEventListener('click', () => h.onContinue && h.onContinue());
    $('btnLeaderboard')?.addEventListener('click', () => this.openModal('leaderboard'));
    $('btnTitleSettings')?.addEventListener('click', () => this.openModal('settings'));
    $('btnClassBack')?.addEventListener('click', () => { this.hideClassSelect(); this.showTitle(h.getSaveInfo ? h.getSaveInfo() : null); });
    $('btnClassStart')?.addEventListener('click', () => {
      const name = ($('heroName').value || '').trim() || '모험가';
      h.onStartGame && h.onStartGame(this.selectedCls, name);
    });
    $('btnGoogleCustom')?.addEventListener('click', () => h.onLoginGoogle && h.onLoginGoogle());
    $('btnDiscordLogin')?.addEventListener('click', () => h.onLoginDiscord && h.onLoginDiscord());
    $('btnRespawn')?.addEventListener('click', () => h.onRespawn && h.onRespawn());
    // HUD 버튼
    document.querySelectorAll('.hud-btn').forEach((b) => b.addEventListener('click', () => {
      const name = b.dataset.modal;
      if (this.activeModalName === name) this.closeModals(); else this.openModal(name);
    }));
    $('potionHp')?.addEventListener('click', () => this.game?.usePotion('hp'));
    $('potionMp')?.addEventListener('click', () => this.game?.usePotion('mp'));
    // 모달 공통 닫기
    $('modalBackdrop')?.addEventListener('click', () => this.closeModals());
    document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => this.closeModals()));
    // 상점 탭
    $('shopTabs')?.querySelectorAll('.shop-tab').forEach((b) => b.addEventListener('click', () => { this.shopTab = b.dataset.tab; this._syncTabs('shopTabs', 'shop-tab'); this.rebuildShop(); }));
    // 설정 탭
    $('settingsTabs')?.querySelectorAll('.set-tab').forEach((b) => b.addEventListener('click', () => { this.settingsTab = b.dataset.tab; this._syncTabs('settingsTabs', 'set-tab'); this.renderSettings(); }));
    // 리더보드 탭
    $('lbTabs')?.querySelectorAll('.lb-tab').forEach((b) => b.addEventListener('click', () => { this.lbSort = b.dataset.sort; this._syncTabs('lbTabs', 'lb-tab'); this.fetchLeaderboard(); }));
    // 지도 클릭
    $('worldMap')?.addEventListener('click', (e) => this._onMapClick(e));
    // 확인 박스
    $('confirmNo')?.addEventListener('click', () => this._resolveConfirm(false));
    $('confirmYes')?.addEventListener('click', () => this._resolveConfirm(true));
  }
  _syncTabs(groupId, cls) {
    $(groupId)?.querySelectorAll('.' + cls).forEach((b) => b.classList.toggle('active', (b.dataset.tab || b.dataset.sort) === (cls === 'lb-tab' ? this.lbSort : cls === 'shop-tab' ? this.shopTab : this.settingsTab)));
  }

  // ---------------------------------------------------------------------
  // 로딩 / 타이틀 / 직업 선택
  setLoading(pct, text) {
    const f = $('loadingFill'); if (f) f.style.width = `${pct}%`;
    if (text) $('loadingText').textContent = text;
  }
  hideLoading() { const l = $('loading'); if (!l) return; l.classList.add('fade'); setTimeout(() => l.classList.add('hidden'), 650); }
  showTitle(saveInfo) {
    $('titleScreen')?.classList.remove('hidden');
    $('classScreen')?.classList.add('hidden');
    $('hud')?.classList.add('hidden');
    $('mobileControls')?.classList.add('hidden');
    const cont = $('btnContinue');
    if (cont) {
      if (saveInfo) { cont.classList.remove('hidden'); $('continueInfo').textContent = `— ${saveInfo.name} · ${CLASSES[saveInfo.cls]?.name || ''} Lv.${saveInfo.level}`; }
      else cont.classList.add('hidden');
    }
  }
  hideTitle() { $('titleScreen')?.classList.add('hidden'); }
  showClassSelect(cls = 'knight') {
    this.selectedCls = cls;
    $('titleScreen')?.classList.add('hidden');
    $('classScreen')?.classList.remove('hidden');
    this._buildClassCards();
  }
  hideClassSelect() { $('classScreen')?.classList.add('hidden'); }
  _buildClassCards() {
    const wrap = $('classCards'); if (!wrap) return;
    wrap.innerHTML = '';
    const statMax = { hp: 220, mp: 170, atk: 24, def: 12, speed: 7.2 };
    for (const id of ['knight', 'mage', 'archer']) {
      const C = CLASSES[id];
      const card = el('div', `class-card${id === this.selectedCls ? ' selected' : ''}`);
      card.dataset.cls = id; card.style.setProperty('--c1', C.color);
      card.innerHTML = `
        <div class="cc-icon">${C.icon}</div>
        <div class="cc-name">${C.name}</div>
        <div class="cc-title">${C.title}</div>
        <div class="cc-desc">${C.desc}</div>
        <div class="cc-stats">
          ${[['hp', '체력'], ['mp', '마나'], ['atk', '공격'], ['def', '방어'], ['speed', '속도']].map(([k, nm]) => `<div class="cc-stat"><span>${nm}</span><div class="track"><div class="fill" style="width:${Math.min(100, C.stats[k] / statMax[k] * 100)}%"></div></div></div>`).join('')}
        </div>
        <div class="cc-skills">${C.skills.map((s) => `<div class="cc-skill">${s.icon} <b>${s.name}</b></div>`).join('')}</div>`;
      card.addEventListener('click', () => {
        this.selectedCls = id;
        wrap.querySelectorAll('.class-card').forEach((c) => c.classList.toggle('selected', c.dataset.cls === id));
        this.hooks.onUiSound && this.hooks.onUiSound('ui');
      });
      wrap.appendChild(card);
    }
  }
  updateLoginUI(user, config) {
    this.config = config || this.config;
    const cfg = this.config || {};
    const acc = $('titleAccount');
    const gWrap = $('googleBtnWrap'), gCustom = $('btnGoogleCustom'), gBtn = $('googleBtn');
    const dBtn = $('btnDiscordLogin');
    const gOn = !!cfg.googleLoginEnabled, dOn = !!cfg.discordLoginEnabled;
    if (user) {
      const provider = user.provider === 'discord' ? 'discord' : 'google';
      const pLabel = provider === 'discord' ? 'Discord' : 'Google';
      const badge = `<span class="provider-badge provider-${provider}" title="${pLabel} 계정으로 로그인됨">${provider === 'discord' ? DC_SVG : G_SVG}${pLabel}</span>`;
      if (acc) {
        const pic = user.picture ? `<img src="${this._esc(user.picture)}" alt="" referrerpolicy="no-referrer">` : (provider === 'discord' ? '🎮' : '👤');
        acc.innerHTML = `<span class="tc-user"><span class="tc-avatar">${pic}</span><b>${this._esc(user.name || '모험가')}</b>${badge}${user.email ? `<span class="tc-email">(${this._esc(user.email)})</span>` : ''}</span><span class="tc-sub">— 클라우드 세이브가 자동 동기화됩니다.</span>`;
      }
      if (gWrap) gWrap.classList.add('hidden');
      if (gBtn) gBtn.innerHTML = '';
      if (gCustom) gCustom.classList.add('hidden');
      if (dBtn) dBtn.classList.add('hidden');
      return;
    }
    // 게스트(로그아웃) 상태 — 두 제공자 버튼을 모두 보여주고, 미설정 안내를 명확히 표시
    if (dBtn) dBtn.classList.remove('hidden');
    if (gWrap) gWrap.classList.remove('hidden');
    if (gOn) {
      if (gCustom) gCustom.classList.add('hidden'); // Google 공식 버튼(GIS)이 #googleBtn에 렌더됨
    } else {
      if (gBtn) gBtn.innerHTML = '';
      if (gCustom) { gCustom.classList.remove('hidden'); gCustom.innerHTML = '<span class="g-icon">G</span> Google로 로그인'; }
    }
    if (acc) {
      if (gOn && dOn) acc.textContent = 'Google 또는 Discord로 로그인하면 어느 기기에서든 모험을 이어갈 수 있어요.';
      else if (dOn) acc.textContent = 'Discord로 로그인하면 어느 기기에서든 모험을 이어갈 수 있어요.';
      else if (gOn) acc.textContent = 'Google로 로그인하면 어느 기기에서든 모험을 이어갈 수 있어요. · Discord 로그인 키(DISCORD_CLIENT_ID/SECRET) 설정 대기 중';
      else acc.innerHTML = '<span>Google 로그인 키(GOOGLE_CLIENT_ID) 설정 대기 중 — 게스트 모드로 자동 저장돼요.</span><span>Discord 로그인 키(DISCORD_CLIENT_ID/SECRET) 설정 대기 중 — 게스트 모드로 자동 저장돼요.</span>';
    }
  }

  // ---------------------------------------------------------------------
  // HUD
  showHud() {
    $('hud')?.classList.remove('hidden');
    const mobile = ('ontouchstart' in window) || matchMedia('(pointer: coarse)').matches;
    this.isMobile = mobile;
    if (mobile) $('mobileControls')?.classList.remove('hidden'); else $('mobileControls')?.classList.add('hidden');
    this.buildSkillBar();
    this.refreshHud();
  }
  hideHud() { $('hud')?.classList.add('hidden'); $('mobileControls')?.classList.add('hidden'); }
  buildSkillBar() {
    const g = this.game; if (!g || !g.state) return;
    const C = CLASSES[g.state.cls];
    const bar = $('skillBar'); bar.innerHTML = ''; this.skillEls = [];
    C.skills.forEach((sk, i) => {
      const slot = el('div', 'skill-slot');
      slot.dataset.idx = i;
      slot.title = `${sk.name} — ${sk.desc}`;
      slot.innerHTML = `<div class="skill-key">${keyLabel(this.settings.keys['skill' + (i + 1)])}</div><div class="skill-icon">${sk.icon}</div><div class="skill-name">${sk.name}</div><div class="skill-cost">${sk.mana}</div><div class="skill-cd hidden"></div>`;
      slot.addEventListener('click', () => g.castSkill(i));
      bar.appendChild(slot);
      this.skillEls.push(slot);
    });
    const mrow = $('mobSkillRow'); if (mrow) {
      mrow.innerHTML = ''; this.mobSkillEls = [];
      C.skills.forEach((sk, i) => {
        const b = el('button', 'mob-btn', `${sk.icon}<span class="mob-cd hidden"></span>`);
        b.dataset.idx = i;
        b.addEventListener('touchstart', (e) => { e.preventDefault(); g.castSkill(i); }, { passive: false });
        b.addEventListener('click', (e) => { e.preventDefault(); g.castSkill(i); });
        mrow.appendChild(b); this.mobSkillEls.push(b);
      });
    }
    document.querySelectorAll('.skill-key[data-key]').forEach((e) => { e.textContent = keyLabel(this.settings.keys[e.dataset.key]); });
    document.querySelectorAll('.skill-key').forEach((e) => { if (!e.dataset.key) { const p = e.closest('.skill-slot'); if (p) e.textContent = keyLabel(this.settings.keys['skill' + (Number(p.dataset.idx) + 1)]); } });
  }
  refreshHud() {
    const g = this.game; if (!g || !g.state || !g.player) return;
    const s = g.state, P = g.player, C = CLASSES[s.cls];
    $('hudClassIcon').textContent = C.icon;
    $('hudLevel').textContent = s.level;
    $('hudName').textContent = s.name;
    $('hudClassTitle').textContent = `${C.name} · ${C.title}`;
    $('hudGold').textContent = fmt(s.gold);
    $('potionHpCount').textContent = s.potions.hp;
    $('potionMpCount').textContent = s.potions.mp;
    this._updateBars();
    if (this.activeModalName === 'inventory') this.rebuildInventory();
    if (this.activeModalName === 'shop') this.rebuildShop();
    if (this.activeModalName === 'quests') this.rebuildQuests();
    if (this.activeModalName === 'settings' && this.settingsTab === 'account') this.renderSettings();
  }
  _updateBars() {
    const g = this.game; if (!g || !g.player) return;
    const s = g.state, P = g.player;
    $('hpFill').style.width = `${Math.max(0, P.hp / P.maxHp * 100)}%`;
    $('mpFill').style.width = `${Math.max(0, P.mp / P.maxMp * 100)}%`;
    $('hpText').textContent = `${Math.ceil(P.hp)} / ${P.maxHp}`;
    $('mpText').textContent = `${Math.floor(P.mp)} / ${P.maxMp}`;
    const need = g.xpForLevel(s.level);
    $('xpFill').style.width = `${Math.min(100, s.xp / need * 100)}%`;
    $('xpText').textContent = `XP ${fmt(s.xp)} / ${fmt(need)}`;
  }
  updateHud(dt) {
    const g = this.game; if (!g || !g.state || !g.player) return;
    const s = g.state, P = g.player, C = CLASSES[s.cls];
    this._lastHud = (this._lastHud || 0) + dt;
    if (this._lastHud > 0.05) {
      this._lastHud = 0;
      this._updateBars();
      // 쿨다운
      this.skillEls.forEach((slot, i) => {
        const sk = C.skills[i]; const cd = P.cd[i]; const cdEl = slot.querySelector('.skill-cd');
        if (cd > 0.05) { cdEl.classList.remove('hidden'); cdEl.textContent = cd >= 1 ? Math.ceil(cd) : cd.toFixed(1); }
        else cdEl.classList.add('hidden');
        slot.classList.toggle('nomana', P.mp < sk.mana);
      });
      this.mobSkillEls.forEach((b, i) => { const cdEl = b.querySelector('.mob-cd'); const cd = P.cd[i]; if (cd > 0.05) { cdEl.classList.remove('hidden'); cdEl.textContent = Math.ceil(cd); } else cdEl.classList.add('hidden'); });
      // 버프 칩
      const buffs = [];
      if (P.buffs.guard > 0) buffs.push(`✨ 성스러운 수호 ${P.buffs.guard.toFixed(0)}s`);
      if (P.buffs.barrier > 0) buffs.push(`🔵 마나 보호막 ${P.buffs.barrierHp}`);
      const bf = $('hudBuffs');
      if (buffs.join('|') !== this._buffKey) { this._buffKey = buffs.join('|'); bf.innerHTML = buffs.map((b) => `<span class="buff-chip">${b}</span>`).join(''); }
      // 지역 · 시간
      const biome = g.world.biomeAt(P.pos.x, P.pos.z);
      const bt = BIOME_TITLES[biome] || BIOME_TITLES.plains;
      if (bt !== this._lastBiome) {
        this._lastBiome = bt;
        $('hudBiome').textContent = bt.name;
        if (g.running) this.showBanner(bt.name, bt.sub);
      }
      const t = g.world.getTime(); const hours = t * 24; const hh = Math.floor(hours), mm = Math.floor((hours - hh) * 60);
      const icon = hours >= 5 && hours < 7 ? '🌅' : hours >= 7 && hours < 18 ? '☀️' : hours >= 18 && hours < 20.5 ? '🌇' : '🌙';
      const ampm = hh < 12 ? '오전' : '오후'; const h12 = hh % 12 === 0 ? 12 : hh % 12;
      $('hudTime').textContent = `${ampm} ${h12}:${String(mm).padStart(2, '0')}`;
      $('hudClock').textContent = icon;
      // 상호작용 키
      const ik = $('interactKey'); if (ik) ik.textContent = keyLabel(this.settings.keys.interact);
      // 퀘스트 트래커
      this._renderQuestTracker();
      // 보스 바
      if (g.bossActive) this.showBoss(g.bossActive.def.name, g.bossActive.hp / g.bossActive.maxHp, g.bossActive.phase);
    }
    // 3D → 화면 마커 / 락온 레티클 / 플로팅 텍스트
    this._updateMarkers();
    this._updateReticle();
    this._updateFloats();
    if (this.settings.showFps) { $('fpsCounter').textContent = `${Math.round(this.fps)} FPS`; }
  }
  _renderQuestTracker() {
    const g = this.game; const s = g.state; const q = g.mainQuest;
    const wrap = $('questTracker'); if (!wrap) return;
    const sideIds = Object.keys(s.quests.side).filter((id) => s.quests.side[id].active);
    let html = `<div class="qt-head">MAIN QUEST</div><div class="qt-title">${q.type === 'done' ? '🌟' : '⚔️'} ${q.title}</div><div class="qt-desc">${q.desc}</div>`;
    if (q.type === 'kill' || q.type === 'boss') {
      const pr = Math.min(q.count, s.quests.progress);
      html += `<div class="qt-progress">진행 ${pr} / ${q.count}<div class="mini-bar"><i style="width:${pr / q.count * 100}%"></i></div></div>`;
    }
    const activeSide = sideIds[0];
    if (activeSide) {
      const sq = QUESTS.side.find((x) => x.id === activeSide); const st = s.quests.side[activeSide];
      html += `<div class="qt-side">📜 ${sq.title} — ${st.ready ? '보고하러 가기!' : `${Math.min(st.progress, sq.count)} / ${sq.count}`}</div>`;
    }
    if (html !== this._qtKey) { this._qtKey = html; wrap.innerHTML = html; }
  }
  showBoss(name, frac, phase) {
    const b = $('bossBar'); if (!b) return;
    b.classList.remove('hidden');
    $('bossName').textContent = name;
    $('bossPhase').textContent = phase >= 2 ? '2페이즈 · 격노' : '1페이즈';
    $('bossHpFill').style.width = `${Math.max(0, Math.min(100, frac * 100))}%`;
  }
  hideBoss() { $('bossBar')?.classList.add('hidden'); }
  setInteract(label) {
    const p = $('interactPrompt'); if (!p) return;
    if (!label) { p.classList.add('hidden'); return; }
    p.classList.remove('hidden');
    $('interactText').textContent = label;
    const mb = $('mobInteract'); if (mb) mb.classList.remove('hidden');
  }
  showLevelUp(level) {
    const l = $('levelUp'); if (!l) return;
    $('levelUpNum').textContent = level;
    l.classList.remove('hidden');
    const inner = l.querySelector('.level-up-inner'); inner.style.animation = 'none'; void inner.offsetWidth; inner.style.animation = '';
    clearTimeout(this._luT); this._luT = setTimeout(() => l.classList.add('hidden'), 2200);
  }
  showDeath() { $('deathScreen')?.classList.remove('hidden'); }
  hideDeath() { $('deathScreen')?.classList.add('hidden'); }
  showBanner(title, sub) {
    const b = $('banner'); if (!b) return;
    $('bannerTitle').textContent = title; $('bannerSub').textContent = sub || '';
    b.classList.remove('hidden'); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
    clearTimeout(this._bannerT); this._bannerT = setTimeout(() => b.classList.add('hidden'), 3200);
  }
  toast(text, kind = 'info') {
    const wrap = $('toasts'); if (!wrap) return;
    while (wrap.children.length >= 4) wrap.removeChild(wrap.firstChild);
    const t = el('div', `toast ${kind}`, text);
    wrap.appendChild(t);
    setTimeout(() => { if (t.parentNode) t.parentNode.removeChild(t); }, 3400);
  }
  floatText(pos, text, cls = 'dmg') {
    const layer = $('floatLayer'); if (!layer || !this.camera) return;
    const p = this.project(pos); if (!p) return;
    const f = el('div', `float-text ${cls}`, text);
    f.style.left = `${p.x + (Math.random() - 0.5) * 26}px`; f.style.top = `${p.y}px`;
    layer.appendChild(f);
    setTimeout(() => { if (f.parentNode) f.parentNode.removeChild(f); }, 980);
  }
  project(v) {
    if (!this.camera) return null;
    const p = v.clone().project(this.camera);
    if (p.z > 1 || p.z < -1) return null;
    return { x: (p.x * 0.5 + 0.5) * window.innerWidth, y: (-p.y * 0.5 + 0.5) * window.innerHeight };
  }
  // 플로팅 텍스트 풀 (DOM 부담 줄이기 위해 floatText는 즉시 생성/제거 방식 사용)
  _updateFloats() { /* floatText가 CSS 애니메이션으로 직접 처리 */ }
  _updateMarkers() {
    const g = this.game; if (!g || !g.npcs || !this.camera) return;
    const layer = $('markerLayer'); if (!layer) return;
    const P = g.player;
    const visible = new Set();
    for (const n of g.npcs) {
      const m = n.markerState; if (!m) continue;
      const d = Math.hypot(P.pos.x - n.x, P.pos.z - n.z);
      if (d > 60) continue;
      const p = this.project(new THREE.Vector3(n.x, n.y + 2.08, n.z));
      if (!p) continue;
      let e = this.markerEls.get(n.id);
      if (!e) { e = el('div', 'world-marker'); layer.appendChild(e); this.markerEls.set(n.id, e); }
      e.className = `world-marker${m.ch === '?' || m.ch === '!' ? '' : ' side'}${m.ch === '?' ? ' ready' : ''}`;
      e.style.left = `${p.x}px`; e.style.top = `${p.y}px`;
      e.innerHTML = `${m.ch}<span class="wm-dist">${n.name} · ${Math.round(d)}m</span>`;
      visible.add(n.id);
    }
    for (const [id, e] of this.markerEls) { if (!visible.has(id)) e.style.display = 'none'; else e.style.display = ''; }
  }
  _updateReticle() {
    const g = this.game; const r = $('lockReticle'); if (!r) return;
    const t = g.player?.lockTarget;
    if (!t || !t.alive) { r.classList.add('hidden'); return; }
    const p = this.project(new THREE.Vector3(t.pos.x, t.pos.y + (t.height || 1.4) * 0.72, t.pos.z));
    if (!p) { r.classList.add('hidden'); return; }
    r.classList.remove('hidden');
    r.style.left = `${p.x}px`; r.style.top = `${p.y}px`;
    $('reticleName').textContent = `${t.def.name}  ${Math.ceil(t.hp)}/${t.maxHp}`;
  }

  // ---------------------------------------------------------------------
  // 대화
  openDialogue(payload) {
    this.dialoguePayload = payload;
    const n = payload.npc;
    $('dialogue')?.classList.remove('hidden');
    $('dialogueIcon').textContent = NPC_ICONS[n.id] || '🧙';
    $('dialogueName').textContent = n.name;
    $('dialogueRole').textContent = NPC_ROLES[n.id] || n.role || '';
    $('dialogueLines').innerHTML = payload.lines.map((l) => `<p>“${l}”</p>`).join('');
    const acts = $('dialogueActions'); acts.innerHTML = '';
    for (const a of payload.actions || []) {
      const b = el('button', `btn ${a.primary ? 'btn-primary' : ''}`, a.label);
      b.addEventListener('click', () => this.game.dialogueAction(payload, a.id));
      acts.appendChild(b);
    }
    if (payload.shop) {
      const b = el('button', 'btn', payload.shop === 'blacksmith' ? '🔨 대장간 상점 열기' : '🛒 잡화 상점 열기');
      b.addEventListener('click', () => this.game.dialogueAction(payload, 'shop'));
      acts.appendChild(b);
    }
    const c = el('button', 'btn btn-ghost', '나가기');
    c.addEventListener('click', () => this.game.dialogueAction(payload, 'close'));
    acts.appendChild(c);
  }
  closeDialogue() { $('dialogue')?.classList.add('hidden'); this.dialoguePayload = null; if (this.hooks.onDialogueClosed) this.hooks.onDialogueClosed(); }
  isDialogueOpen() { return !$('dialogue')?.classList.contains('hidden'); }

  // ---------------------------------------------------------------------
  // 모달
  openModal(name) {
    const layer = $('modalLayer'); if (!layer) return;
    if (this.activeModalName === name) { this.closeModals(); return; }
    layer.classList.remove('hidden');
    document.querySelectorAll('.modal').forEach((m) => m.classList.add('hidden'));
    const m = $(`modal-${name}`); if (!m) return;
    m.classList.remove('hidden');
    this.activeModalName = name;
    if (name === 'inventory') this.rebuildInventory();
    else if (name === 'quests') this.rebuildQuests();
    else if (name === 'map') this.drawMap();
    else if (name === 'settings') this.renderSettings();
    else if (name === 'leaderboard') this.fetchLeaderboard();
    else if (name === 'shop') this.rebuildShop();
    this.hooks.onModalOpen && this.hooks.onModalOpen(name);
  }
  closeModals() {
    const layer = $('modalLayer'); if (!layer || layer.classList.contains('hidden')) return;
    layer.classList.add('hidden'); this.activeModalName = null;
    this.hooks.onModalClose && this.hooks.onModalClose();
  }
  isModalOpen() { return !!this.activeModalName; }

  // ---- 가방 ----
  rebuildInventory() {
    const g = this.game; if (!g) return; const s = g.state; const P = g.player;
    const eq = $('equipSlots'); if (!eq) return;
    const slotNames = { weapon: '무기', armor: '방어구', accessory: '장신구' };
    eq.innerHTML = '';
    for (const slot of ['weapon', 'armor', 'accessory']) {
      const id = s.equipped[slot]; const it = id ? ITEMS[id] : null;
      const row = el('div', 'equip-slot');
      row.innerHTML = `<div class="es-icon">${it ? it.icon : '•'}</div><div class="es-info"><div class="es-slot">${slotNames[slot]}</div><div class="es-name" style="color:${it ? RARITY[it.rarity].color : '#7c8799'}">${it ? it.name : '비어 있음'}</div><div class="es-stats">${it ? this._statLine(it, s.itemLv?.[id] || 0) : ''}</div></div>`;
      eq.appendChild(row);
    }
    const st = P.stats; const critPct = Math.round(st.crit * 100);
    $('statList').innerHTML = [['최대 체력', st.maxHp], ['최대 마나', st.maxMp], ['공격력', st.atk.toFixed(1)], ['방어력', st.def.toFixed(1)], ['치명타율', critPct + '%'], ['이동 속도', st.speed.toFixed(1)]]
      .map(([k, v]) => `<div class="stat-row"><span>${k}</span><b>${v}</b></div>`).join('');
    const grid = $('invGrid'); grid.innerHTML = '';
    $('invCount').textContent = `(${s.inventory.length}개)`;
    if (!s.inventory.length) { grid.appendChild(el('div', 'dim', '가방이 비어 있어요. 몬스터를 처치하거나 상점에서 장비를 구입하세요.')); }
    s.inventory.forEach((inv, i) => {
      const it = ITEMS[inv.id]; if (!it) return;
      const c = el('div', `inv-cell r-${it.rarity}${this.invSelected === i ? ' selected' : ''}`, `${it.icon}${inv.lv ? `<span class="inv-lv">+${inv.lv}</span>` : ''}${s.equipped[it.slot] === inv.id ? '<span class="inv-eq">장착</span>' : ''}`);
      c.title = it.name;
      c.addEventListener('click', () => { this.invSelected = i; this.rebuildInventory(); });
      grid.appendChild(c);
    });
    const det = $('invDetail');
    const sel = s.inventory[this.invSelected];
    if (!sel) { det.innerHTML = '아이템을 선택하면 자세히 볼 수 있어요.'; }
    else {
      const it = ITEMS[sel.id]; const r = RARITY[it.rarity];
      const isEq = s.equipped[it.slot] === sel.id && s.inventory.filter((x) => x.id === sel.id).length <= 1;
      const sellPrice = Math.round((it.price || 10) * 0.45 * (1 + 0.1 * (sel.lv || 0)));
      det.innerHTML = `<div class="id-name" style="color:${r.color}">${it.icon} ${it.name}${sel.lv ? ` +${sel.lv}` : ''}<span class="tag-rarity r-${it.rarity}-t">${r.name}</span></div><div class="id-desc">${it.desc}</div><div class="id-stats">${this._statLine(it, sel.lv || 0)}</div><div class="id-actions"></div>`;
      const acts = det.querySelector('.id-actions');
      if (!isEq) { const b = el('button', 'btn btn-primary', '⚔️ 장착'); b.addEventListener('click', () => { g.equipItem(this.invSelected); this.hooks.onUiSound && this.hooks.onUiSound('open'); this.rebuildInventory(); }); acts.appendChild(b); }
      const sb = el('button', 'btn', `🪙 판매 (+${sellPrice}G)`);
      sb.addEventListener('click', () => { if (isEq) { this.toast('장착 중인 아이템은 팔 수 없어요.', 'warn'); return; } const r2 = g.sellItem(this.invSelected); if (r2?.error) this.toast(r2.error, 'warn'); else { this.invSelected = -1; this.toast(`+${r2.price}골드에 판매했어요.`, 'gold'); } this.rebuildInventory(); });
      acts.appendChild(sb);
    }
  }
  _statLine(it, lv = 0) {
    const k = 1 + 0.08 * lv; const parts = [];
    if (it.atk) parts.push(`공격력 +${(it.atk * k).toFixed(1)}`);
    if (it.def) parts.push(`방어력 +${(it.def * k).toFixed(1)}`);
    if (it.hp) parts.push(`체력 +${Math.round(it.hp * k)}`);
    if (it.crit) parts.push(`치명타 +${Math.round(it.crit * 100)}%`);
    if (it.desc && it.slot === 'consumable') return it.desc;
    return parts.join(' · ') || it.desc || '';
  }

  // ---- 퀘스트 ----
  rebuildQuests() {
    const g = this.game; if (!g) return; const s = g.state;
    const main = $('mainQuestList'); main.innerHTML = '';
    QUESTS.main.forEach((q, i) => {
      const state = i < s.quests.main ? 'done' : i === s.quests.main ? 'active' : '';
      const mark = state === 'done' ? '✓' : state === 'active' ? '!' : '·';
      const prog = state === 'active' && (q.type === 'kill' || q.type === 'boss') ? `<div class="qi-progress">진행도 ${Math.min(q.count, s.quests.progress)} / ${q.count}</div>` : '';
      const rew = q.reward && (q.reward.xp || q.reward.gold) ? `<div class="qi-reward">보상: ${q.reward.xp || 0} XP · ${q.reward.gold || 0}G${q.reward.item ? ' · 특별 장비' : ''}</div>` : '';
      main.appendChild(el('div', `quest-item ${state}`, `<div class="qi-mark">${mark}</div><div><div class="qi-title">${q.title}</div><div class="qi-desc">${q.desc}</div>${prog}${rew}</div>`));
    });
    const side = $('sideQuestList'); side.innerHTML = '';
    for (const q of QUESTS.side) {
      const st = s.quests.side[q.id];
      const state = st.active ? (st.ready ? 'active' : 'active') : 'done';
      const mark = st.active ? (st.ready ? '?' : '!') : (st.done > 0 ? '✓' : '!');
      const prog = st.active ? `<div class="qi-progress">${st.ready ? '목표 달성 — 발주자에게 보고하세요!' : `진행도 ${Math.min(st.progress, q.count)} / ${q.count}`} · 완료 ${st.done}회</div>` : (st.done > 0 ? `<div class="qi-progress">완료 ${st.done}회 — 다시 수락할 수 있어요</div>` : '');
      side.appendChild(el('div', `quest-item ${state}`, `<div class="qi-mark">${mark}</div><div><div class="qi-title">${q.title} <span class="dim">— ${NPCS.find((n) => n.id === q.giver)?.name || ''}</span></div><div class="qi-desc">${q.desc}</div>${prog}<div class="qi-reward">보상: ${q.reward.xp} XP · ${q.reward.gold}G</div></div>`));
    }
  }

  // ---- 지도 ----
  drawMap() {
    const g = this.game; if (!g) return; const c = $('worldMap'); if (!c) return;
    const ctx = c.getContext('2d'); const S = c.width; const half = WORLD.half;
    const P = (x, z) => [(x + half) / (half * 2) * S, (z + half) / (half * 2) * S];
    // 양피지 배경
    const bg = ctx.createRadialGradient(S / 2, S / 2, S * 0.1, S / 2, S / 2, S * 0.72);
    bg.addColorStop(0, '#e8d7b0'); bg.addColorStop(0.75, '#d4bd8e'); bg.addColorStop(1, '#b89a68');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, S, S);
    // 바다/테두리
    ctx.strokeStyle = '#6b4e28'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, S - 10, S - 10);
    ctx.strokeStyle = 'rgba(107,78,40,0.5)'; ctx.lineWidth = 2; ctx.strokeRect(18, 18, S - 36, S - 36);
    // 바이옴 (부드러운 얼룩)
    const blob = (x, z, r, color, alpha) => { const [px, pz] = P(x, z); const gr = ctx.createRadialGradient(px, pz, 0, px, pz, r / (half * 2) * S); gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)'); ctx.globalAlpha = alpha; ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(px, pz, r / (half * 2) * S, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; };
    blob(0, 70, 70, '#9fbf72', 0.85);
    blob(WORLD.forestW.x, WORLD.forestW.z, 105, '#4f7d43', 0.78);
    blob(WORLD.forestE.x, WORLD.forestE.z, 95, '#4f7d43', 0.78);
    blob(0, -120, 80, '#8a8a92', 0.8);
    blob(WORLD.ruins.x, WORLD.ruins.z, 60, '#6f8a62', 0.85);
    blob(WORLD.peak.x, WORLD.peak.z, 120, '#6a4038', 0.85);
    blob(WORLD.peak.x, WORLD.peak.z, 40, '#d0562a', 0.8);
    // 개울
    ctx.strokeStyle = '#4a8fb8'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath();
    for (let z = WORLD.stream.zMin; z <= WORLD.stream.zMax; z += 4) { const x = WORLD.stream.x0 + WORLD.stream.amp * Math.sin(z * WORLD.stream.freq); const [px, pz] = P(x, z); if (z === WORLD.stream.zMin) ctx.moveTo(px, pz); else ctx.lineTo(px, pz); }
    ctx.stroke();
    // 길
    ctx.strokeStyle = 'rgba(122, 90, 50, 0.75)'; ctx.lineWidth = 4; ctx.setLineDash([10, 8]);
    const paths = [
      [[8, 52], [15, 38], [15, 18], [9, -2], [3, -34], [0, -60], [0, -76]],
      [[-22, 62], [-44, 68], [-70, 96], [-100, 126], [-122, 152], [-130, 172]],
      [[22, 64], [48, 52], [80, 28], [106, -14]],
      [[-46, -98], [-78, -104], [-106, -108], [-138, -110]],
    ];
    for (const p of paths) { ctx.beginPath(); p.forEach(([x, z], i) => { const [px, pz] = P(x, z); if (i === 0) ctx.moveTo(px, pz); else ctx.lineTo(px, pz); }); ctx.stroke(); }
    ctx.setLineDash([]);
    // 성채 그림
    { const [px, pz] = P(0, -120); ctx.fillStyle = '#5a5a66'; ctx.fillRect(px - 26, pz - 24, 52, 44); ctx.fillStyle = '#3c3c46'; for (let i = 0; i < 5; i++) { ctx.fillRect(px - 26 + i * 12, pz - 30, 7, 8); ctx.fillRect(px - 26 + i * 12, pz + 20, 7, 8); } ctx.fillStyle = '#2a2a32'; ctx.fillRect(px - 6, pz + 12, 12, 8); }
    // 봉우리 산 그림
    { const [px, pz] = P(WORLD.peak.x, WORLD.peak.z); ctx.fillStyle = '#3c2a28'; ctx.beginPath(); ctx.moveTo(px - 44, pz + 32); ctx.lineTo(px - 14, pz - 22); ctx.lineTo(px + 2, pz + 2); ctx.lineTo(px + 20, pz - 34); ctx.lineTo(px + 48, pz + 32); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ff7a3a'; ctx.beginPath(); ctx.moveTo(px + 14, pz - 22); ctx.lineTo(px + 20, pz - 34); ctx.lineTo(px + 28, pz - 16); ctx.closePath(); ctx.fill(); }
    // 폐허 기둥 그림
    { const [px, pz] = P(WORLD.ruins.x, WORLD.ruins.z); ctx.fillStyle = '#d8d2c0'; for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; ctx.fillRect(px + Math.cos(a) * 16 - 3, pz + Math.sin(a) * 16 - 10, 6, 20); } ctx.fillStyle = '#9fd8c0'; ctx.beginPath(); ctx.moveTo(px, pz - 14); ctx.lineTo(px + 8, pz); ctx.lineTo(px, pz + 14); ctx.lineTo(px - 8, pz); ctx.closePath(); ctx.fill(); }
    // 마을 집 그림
    { const [px, pz] = P(0, 70); ctx.fillStyle = '#c9a06a'; ctx.fillRect(px - 18, pz - 14, 36, 28); ctx.fillStyle = '#8a3a2a'; ctx.beginPath(); ctx.moveTo(px - 22, pz - 14); ctx.lineTo(px, pz - 30); ctx.lineTo(px + 22, pz - 14); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#6a4a28'; ctx.fillRect(px - 5, pz - 2, 10, 14); }
    // 숲 나무 표식
    ctx.fillStyle = 'rgba(30,70,35,0.6)';
    for (const [fx, fz] of [[-140, 30], [-165, 5], [-115, 55], [-170, 55], [140, -20], [115, -40], [160, 5], [125, 10]]) { const [px, pz] = P(fx, fz); ctx.beginPath(); ctx.moveTo(px, pz - 9); ctx.lineTo(px + 6, pz + 5); ctx.lineTo(px - 6, pz + 5); ctx.closePath(); ctx.fill(); }
    // 웨이포인트
    for (const wp of g.waypointObjs) {
      const [px, pz] = P(wp.x, wp.z); const disc = wp.discovered;
      ctx.beginPath(); ctx.arc(px, pz, 8, 0, Math.PI * 2); ctx.fillStyle = disc ? '#3fb6e8' : '#8a8a8a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
      ctx.fillStyle = '#1a1a20'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(wp.name.split(' ')[0], px, pz - 16);
    }
    // 상자
    for (const ch of g.world.chests) { if (ch.opened) continue; const [px, pz] = P(ch.x, ch.z); ctx.fillStyle = '#a066ff'; ctx.fillRect(px - 4, pz - 4, 8, 8); }
    // NPC
    for (const n of g.npcs) { const [px, pz] = P(n.x, n.z); ctx.beginPath(); ctx.arc(px, pz, 4.5, 0, Math.PI * 2); ctx.fillStyle = '#e8b02a'; ctx.fill(); ctx.strokeStyle = '#3a2a08'; ctx.lineWidth = 1.5; ctx.stroke(); }
    // 몬스터
    for (const e of g.enemies) {
      if (!e.alive) continue; const [px, pz] = P(e.pos.x, e.pos.z);
      if (e.isBoss) { ctx.beginPath(); ctx.arc(px, pz, 10, 0, Math.PI * 2); ctx.fillStyle = '#ff3a1a'; ctx.fill(); ctx.strokeStyle = '#ffd0a0'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.fillText('보스', px, pz + 1); }
      else { ctx.beginPath(); ctx.arc(px, pz, 3.2, 0, Math.PI * 2); ctx.fillStyle = e.type === 'slime' ? '#3fbf5a' : e.type === 'goblin' ? '#7cc25a' : e.type === 'skeleton' ? '#dcd6c4' : '#9a968f'; ctx.fill(); }
    }
    // 플레이어
    { const [px, pz] = P(g.player.pos.x, g.player.pos.z); const yaw = g.player.yaw; ctx.save(); ctx.translate(px, pz); ctx.rotate(-yaw + Math.PI); ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(9, 10); ctx.lineTo(0, 5); ctx.lineTo(-9, 10); ctx.closePath(); ctx.fillStyle = '#1f8fff'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.restore(); ctx.beginPath(); ctx.arc(px, pz, 20 + Math.sin(performance.now() / 300) * 4, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(31,143,255,0.5)'; ctx.lineWidth = 2; ctx.stroke(); }
    // 나침반
    ctx.fillStyle = '#5a3d1a'; ctx.font = 'bold 22px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText('N', S - 44, 48);
    ctx.beginPath(); ctx.moveTo(S - 44, 58); ctx.lineTo(S - 50, 84); ctx.lineTo(S - 44, 76); ctx.lineTo(S - 38, 84); ctx.closePath(); ctx.fill();
    // 웨이포인트 목록
    const list = $('waypointList'); list.innerHTML = '';
    for (const wp of g.waypointObjs) {
      const b = el('button', `wp-btn ${wp.discovered ? 'discovered' : 'undiscovered'}`, `<span style="font-size:13px;color:inherit">${wp.discovered ? '✦' : '✧'} ${wp.name}</span><span>${wp.discovered ? '이동 →' : '미발견'}</span>`);
      if (wp.discovered) b.addEventListener('click', () => { g.teleportTo(wp.x, wp.z, wp.name); this.closeModals(); });
      list.appendChild(b);
    }
    this.mapDrawn = true;
  }
  _onMapClick(ev) {
    const g = this.game; const c = $('worldMap'); if (!g || !c) return;
    const rect = c.getBoundingClientRect(); const x = (ev.clientX - rect.left) / rect.width; const y = (ev.clientY - rect.top) / rect.height;
    const wx = x * WORLD.size - WORLD.half, wz = y * WORLD.size - WORLD.half;
    let best = null, bd = 16;
    for (const wp of g.waypointObjs) { if (!wp.discovered) continue; const d = Math.hypot(wp.x - wx, wp.z - wz); if (d < bd) { bd = d; best = wp; } }
    if (best) { g.teleportTo(best.x, best.z, best.name); this.closeModals(); }
  }

  // ---- 상점 ----
  openShop(type, npc) { this.shopType = type; this.shopTab = 'buy'; $('shopTitle').textContent = type === 'blacksmith' ? '🔨 가렌의 대장간' : '🛒 리나의 잡화 상점'; this.openModal('shop'); this._syncTabs('shopTabs', 'shop-tab'); this.rebuildShop(); }
  rebuildShop() {
    const g = this.game; if (!g) return; const s = g.state;
    $('shopGold').textContent = fmt(s.gold);
    const list = $('shopList'); list.innerHTML = ''; const msg = $('shopMsg'); msg.textContent = '';
    const itemRow = (it, rightHtml, onRight) => {
      const r = RARITY[it.rarity];
      const row = el('div', 'shop-item', `<div class="si-icon">${it.icon}</div><div class="si-info"><div class="si-name" style="color:${r.color}">${it.name}<span class="tag-rarity r-${it.rarity}-t">${r.name}</span></div><div class="si-desc">${it.desc}</div><div class="si-stats">${this._statLine(it, 0)}</div></div>`);
      const btn = el('button', 'btn btn-primary', rightHtml); btn.addEventListener('click', onRight);
      row.appendChild(btn); list.appendChild(row);
    };
    if (this.shopTab === 'buy') {
      const stock = this.shopType === 'blacksmith' ? (SHOP_STOCK.blacksmith[s.cls] || []) : SHOP_STOCK.merchant;
      if (!stock.length) list.appendChild(el('div', 'dim', '판매 중인 상품이 없어요.'));
      for (const id of stock) {
        const it = ITEMS[id]; if (!it) continue;
        itemRow(it, `🪙 ${it.price}G`, () => { const r = g.buyItem(id, this.shopType); if (r?.error) msg.textContent = r.error; else { msg.textContent = `${it.name}을(를) 구입했어요!`; this.rebuildShop(); } });
      }
    } else if (this.shopTab === 'sell') {
      if (!s.inventory.length) list.appendChild(el('div', 'dim', '판매할 아이템이 없어요.'));
      s.inventory.forEach((inv, i) => {
        const it = ITEMS[inv.id]; if (!it) return;
        if (s.equipped[it.slot] === inv.id && s.inventory.filter((x) => x.id === inv.id).length <= 1) return;
        const price = Math.round((it.price || 10) * 0.45 * (1 + 0.1 * (inv.lv || 0)));
        itemRow(it, `+${price}G 판매`, () => { const r = g.sellItem(i); if (r?.error) msg.textContent = r.error; else { msg.textContent = `+${r.price}골드에 팔았어요.`; this.rebuildShop(); } });
      });
    } else {
      if (!s.inventory.length) list.appendChild(el('div', 'dim', '강화할 장비가 없어요.'));
      s.inventory.forEach((inv, i) => {
        const it = ITEMS[inv.id]; if (!it || it.slot === 'consumable' || it.price <= 0) return;
        const lv = inv.lv || 0;
        const cost = lv >= 5 ? 0 : Math.round((30 + (it.price || 100) * 0.28) * (lv + 1));
        itemRow(it, lv >= 5 ? 'MAX' : `🔨 ${cost}G 강화 (+${lv + 1})`, () => { const r = g.upgradeItem(i); if (r?.error) msg.textContent = r.error; else { msg.textContent = `${it.name} 강화 성공! +${r.lv} (${r.cost}G)`; this.rebuildShop(); } });
      });
    }
  }

  // ---- 설정 ----
  renderSettings() {
    const pane = $('settingsPane'); if (!pane) return;
    const st = this.settings; const h = this.hooks;
    pane.innerHTML = '';
    const row = (label, control, hint) => { const r = el('div', 'set-row', `<div><label>${label}</label>${hint ? `<div class="set-hint">${hint}</div>` : ''}</div>`); r.appendChild(control); pane.appendChild(r); return r; };
    if (this.settingsTab === 'graphics') {
      const q = el('select'); [['low', '낮음 (저사양)'], ['medium', '보통'], ['high', '높음 (권장)'], ['ultra', '울트라']].forEach(([v, l]) => { const o = new Option(l, v); if (st.quality === v) o.selected = true; q.add(o); });
      q.addEventListener('change', () => h.onSettingsChange('quality', q.value)); row('품질 프리셋', q, '해상도·그림자·안개·환경 반사를 한 번에 조절합니다');
      const sh = el('select'); [['off', '끔'], ['medium', '보통'], ['high', '높음']].forEach(([v, l]) => { const o = new Option(l, v); if (st.shadows === v) o.selected = true; sh.add(o); });
      sh.addEventListener('change', () => h.onSettingsChange('shadows', sh.value)); row('그림자 품질', sh);
      row('해상도 스케일', this._range('resScale', 0.5, 1, 0.05, '×'));
      row('가시거리 (안개)', this._range('viewDistance', 120, 320, 10, 'm'));
      const fp = el('input'); fp.type = 'checkbox'; fp.checked = !!st.showFps; fp.addEventListener('change', () => h.onSettingsChange('showFps', fp.checked)); row('FPS 표시', fp);
      const tf = el('select'); [60, 120].forEach((v) => { const o = new Option(v + ' FPS', String(v)); if (Number(st.targetFps) === v) o.selected = true; tf.add(o); });
      tf.addEventListener('change', () => h.onSettingsChange('targetFps', Number(tf.value))); row('목표 프레임', tf);
    } else if (this.settingsTab === 'audio') {
      row('마스터 볼륨', this._range('master', 0, 1, 0.05, '', true));
      row('배경음악 (BGM)', this._range('bgm', 0, 1, 0.05, '', true));
      row('효과음 (SFX)', this._range('sfx', 0, 1, 0.05, '', true));
      const m = el('input'); m.type = 'checkbox'; m.checked = !!st.muted; m.addEventListener('change', () => h.onSettingsChange('muted', m.checked)); row('전체 음소거', m);
    } else if (this.settingsTab === 'controls') {
      row('마우스 감도', this._range('sensitivity', 0.2, 2.5, 0.05, '×'));
      const inv = el('input'); inv.type = 'checkbox'; inv.checked = !!st.invertY; inv.addEventListener('change', () => h.onSettingsChange('invertY', inv.checked)); row('Y축 반전 (상하 시점 반전)', inv);
      row('시야각 (FOV)', this._range('fov', 55, 95, 1, '°'));
      const grid = el('div', 'keys-grid');
      for (const [action, label] of KEY_ACTIONS) {
        const r = el('div', 'set-row');
        r.appendChild(el('label', '', label));
        const b = el('button', 'key-bind-btn', keyLabel(st.keys[action]));
        b.addEventListener('click', () => { this.startRebind(action, b); });
        r.appendChild(b); grid.appendChild(r);
      }
      pane.appendChild(el('div', 'section-title', '키 재설정 (버튼을 누르고 새 키를 누르세요)'));
      pane.appendChild(grid);
      const reset = el('button', 'btn btn-ghost', '↺ 기본 키로 되돌리기');
      reset.addEventListener('click', () => { h.onResetKeys && h.onResetKeys(); this.renderSettings(); });
      pane.appendChild(reset);
    } else {
      const user = h.getUser ? h.getUser() : null; const cfg = this.config || {};
      const gOn = !!cfg.googleLoginEnabled, dOn = !!cfg.discordLoginEnabled;
      const provider = user && user.provider === 'discord' ? 'discord' : 'google';
      const pLabel = provider === 'discord' ? 'Discord' : 'Google';
      const esc = (s) => this._esc(s);
      const status = el('div', 'acct-status');
      const avatar = user ? (user.picture ? `<img src="${esc(user.picture)}" alt="" referrerpolicy="no-referrer">` : '👤') : '🎮';
      const nameRow = user
        ? `<span>${esc(user.name || '모험가')}</span><span class="provider-badge provider-${provider}">${provider === 'discord' ? DC_SVG : G_SVG}${pLabel}</span>`
        : '게스트 모드';
      const subText = user
        ? (user.email || `${pLabel} 계정으로 로그인됨 · 클라우드 세이브 자동 동기화`)
        : ((gOn || dOn) ? '로그인하면 어느 기기에서든 모험을 이어갈 수 있어요' : '로컬 저장소(이 기기)에 자동 저장됩니다');
      status.innerHTML = `<div class="acct-avatar">${avatar}</div><div><div style="font-weight:700;font-size:14.5px;display:flex;align-items:center;gap:6px;flex-wrap:wrap">${nameRow}</div><div class="dim" style="font-size:12px">${subText}</div></div>`;
      pane.appendChild(status);
      const btns = el('div', 'acct-btns');
      const mk = (label, cls, fn) => { const b = el('button', `btn ${cls}`, label); b.addEventListener('click', fn); btns.appendChild(b); };
      if (user) {
        mk(`🚪 ${pLabel} 로그아웃`, 'btn-ghost', () => h.onLogout && h.onLogout());
      } else {
        // 로그인 버튼: Google(흰색 공식풍) 바로 아래에 Discord(#5865F2 블러플 + 컨트롤러 마크)
        const logins = el('div', 'acct-logins');
        const gb = el('button', 'btn btn-google', '<span class="g-icon">G</span> Google로 로그인');
        gb.addEventListener('click', () => h.onLoginGoogle && h.onLoginGoogle());
        const db = el('button', 'btn btn-discord', `<span class="dc-icon">${DC_SVG}</span> Discord로 로그인`);
        db.addEventListener('click', () => h.onLoginDiscord && h.onLoginDiscord());
        logins.append(gb, db);
        pane.appendChild(logins);
        const hints = el('div', 'acct-hints');
        if (gOn && dOn) hints.appendChild(el('div', 'set-hint', 'Google · Discord 로그인 활성화 — 어느 기기에서든 클라우드 세이브가 동기화됩니다.'));
        if (!gOn) hints.appendChild(el('div', 'set-hint', 'Google 로그인 키(GOOGLE_CLIENT_ID) 설정 대기 중 — 게스트 모드로 자동 저장돼요.'));
        if (!dOn) hints.appendChild(el('div', 'set-hint', 'Discord 로그인 키(DISCORD_CLIENT_ID/SECRET) 설정 대기 중 — 게스트 모드로 자동 저장돼요.'));
        pane.appendChild(hints);
      }
      mk('💾 지금 저장', 'btn-ghost', () => h.onSaveManual && h.onSaveManual());
      mk('📤 세이브 내보내기 (JSON)', 'btn-ghost', () => h.onExportSave && h.onExportSave());
      mk('📥 세이브 불러오기', 'btn-ghost', () => h.onImportSave && h.onImportSave());
      mk('🧙 캐릭터 변경', 'btn-ghost', () => { this.closeModals(); h.onChangeClass && h.onChangeClass(); });
      mk('🗑 새 게임 (처음부터)', 'btn-ghost', () => { this.closeModals(); h.onNewGame && h.onNewGame(); });
      pane.appendChild(btns);
      pane.appendChild(el('div', 'set-hint', `저장 방식: ${cfg.store === 'file' ? '서버 JSON 파일 (Render 무료 플랜은 재배포 시 초기화될 수 있어요)' : cfg.store === 'redis' ? 'Upstash Redis (영구 저장)' : cfg.store === 'postgres' ? 'PostgreSQL (영구 저장)' : '알 수 없음'} · Google 로그인: ${gOn ? '활성화' : '미설정 (GOOGLE_CLIENT_ID)'} · Discord 로그인: ${dOn ? '활성화' : '미설정 (DISCORD_CLIENT_ID/SECRET)'}`));
    }
  }
  _range(key, min, max, step, suffix = '', isAudio = false) {
    const wrap = el('div'); wrap.style.display = 'flex'; wrap.style.alignItems = 'center'; wrap.style.gap = '10px';
    const inp = el('input'); inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step; inp.value = this.settings[key];
    const val = el('span', 'val', isAudio ? `${Math.round(this.settings[key] * 100)}%` : `${this.settings[key]}${suffix}`);
    inp.addEventListener('input', () => { val.textContent = isAudio ? `${Math.round(inp.value * 100)}%` : `${inp.value}${suffix}`; this.hooks.onSettingsChange(key, Number(inp.value)); });
    wrap.append(inp, val);
    return wrap;
  }
  startRebind(action, btn) {
    this.rebindState = { action, btn };
    btn.classList.add('waiting'); btn.textContent = '키를 누르세요…';
    $('rebindOverlay')?.classList.remove('hidden');
    $('rebindAction').textContent = KEY_ACTIONS.find(([a]) => a === action)?.[1] || action;
  }
  finishRebind(code) {
    if (!this.rebindState) return false;
    if (code === 'Escape') { this.cancelRebind(); return true; }
    const { action } = this.rebindState;
    this.rebindState = null; $('rebindOverlay')?.classList.add('hidden');
    this.hooks.onRebind && this.hooks.onRebind(action, code);
    this.settings.keys[action] = code;
    this.renderSettings(); this.buildSkillBar();
    return true;
  }
  cancelRebind() { this.rebindState = null; $('rebindOverlay')?.classList.add('hidden'); this.renderSettings(); }

  // ---- 리더보드 ----
  async fetchLeaderboard() {
    const list = $('lbList'); const note = $('lbNote');
    if (list) list.innerHTML = '<div class="dim">순위표를 불러오는 중…</div>';
    try {
      const res = await fetch(`/api/leaderboard?sort=${this.lbSort}`);
      const data = await res.json();
      this.lbRows = data.rows || [];
      const cfg = this.config || {};
      const scoreFmt = (r) => this.lbSort === 'gold' ? `🪙 ${fmt(r.gold)}` : this.lbSort === 'boss' ? `🐉 ${r.bossClears}회` : this.lbSort === 'speed' ? (r.bossTimeMs ? `${Math.floor(r.bossTimeMs / 60000)}:${String(Math.floor(r.bossTimeMs % 60000 / 1000)).padStart(2, '0')}` : '—') : `Lv.${r.level}`;
      if (!this.lbRows.length) {
        list.innerHTML = '<div class="dim" style="padding:18px;text-align:center">아직 기록이 없어요. Google 또는 Discord로 로그인하고 첫 번째 전설이 되어 보세요!</div>';
        note.textContent = (cfg.googleLoginEnabled || cfg.discordLoginEnabled) ? '로그인 후 세이브가 서버에 저장되면 순위표에 자동 등록됩니다.' : '현재 서버에 로그인 키(GOOGLE_CLIENT_ID / DISCORD_CLIENT_ID·SECRET)가 설정되지 않아 로그인 순위표는 비어 있습니다. 게스트 기록은 이 기기에 저장됩니다.';
        return;
      }
      list.innerHTML = '';
      this.lbRows.forEach((r) => {
        const row = el('div', `lb-row${r.rank <= 3 ? ' top' + r.rank : ''}${data.me && data.me.rank === r.rank ? ' me' : ''}`, `<div class="lb-rank">${r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank}</div><div class="lb-name">${this._esc(r.name)} <span class="dim">${CLASSES[r.cls]?.name || ''}</span></div><div class="lb-meta">Lv.${r.level} · 🐉 ${r.bossClears} · 🪙 ${fmt(r.gold)}</div><div class="lb-score">${scoreFmt(r)}</div>`);
        list.appendChild(row);
      });
      note.textContent = `총 ${data.total}명의 모험자 · 로그인(Google/Discord) 세이브 기준으로 자동 갱신됩니다.` + (data.me ? ` 내 순위: ${data.me.rank}위` : '');
    } catch (err) {
      if (list) list.innerHTML = '<div class="dim">순위표 서버에 연결하지 못했어요.</div>';
    }
  }
  _esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  // ---- 확인 상자 ----
  confirm(text) {
    return new Promise((resolve) => {
      this._confirmResolve = resolve;
      $('confirmText').textContent = text;
      $('confirmBox').classList.remove('hidden');
    });
  }
  _resolveConfirm(v) { $('confirmBox').classList.add('hidden'); const r = this._confirmResolve; this._confirmResolve = null; if (r) r(v); }
}
