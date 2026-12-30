// ⚔️ 에테리아 연대기 — 게임 코어 (플레이어 · 전투 · 스킬 · 몬스터 AI · 드래곤 보스 · 퀘스트 · 아이템)
import * as THREE from 'three';
import { CLASSES, ITEMS, ENEMIES, QUESTS, NPCS, ENEMY_SPAWNS, BOSS_SPAWN, WAYPOINTS, RARITY, MAX_LEVEL, WORLD, SAVE_VERSION } from './data.js';
import { createPlayerRig, createNpcRig, createMonster, animateHumanoid, animateSlime, animateGolem, animateDragon } from './models.js';

const { sin, cos, PI, abs, max, min, sqrt, atan2, hypot } = Math;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a = 1, b = 0) => b + Math.random() * (a - b);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = PI * 2;

function xpForLevel(l) { return Math.round(70 * Math.pow(l, 1.42)); }
function weaponForRarity(cls, r) {
  const map = {
    knight: { uncommon: 'steel_blade', rare: 'knight_breaker', epic: 'ruin_blade' },
    mage: { uncommon: 'sapphire_staff', rare: 'ember_staff', epic: 'ruin_staff' },
    archer: { uncommon: 'yew_longbow', rare: 'storm_recurve', epic: 'ruin_bow' },
  };
  return (map[cls] || map.knight)[r];
}

export function createGame({ scene, camera, renderer, world, audio, ui, settings, config }) {
  const G = {
    scene, camera, renderer, world, audio, ui, settings, config,
    state: null, player: null, enemies: [], projectiles: [], loots: [], timers: [], vfxList: [], npcs: [], waypointObjs: [],
    input: { fwd: 0, back: 0, left: 0, right: 0, block: false, attackHeld: false },
    keys: {}, interactTarget: null, lockTarget: null, shake: 0, hitstop: 0, time: 0, bossActive: null,
    camYaw: PI, camPitch: 0.28, camDist: 6.2, camTarget: V3(), camPos: V3(),
    dialogueOpen: false, running: false,
  };
  const w = world;

  // -------------------------------------------------------------------------
  // 상태 / 세이브
  // -------------------------------------------------------------------------
  function newState(cls, name) {
    const C = CLASSES[cls];
    return {
      version: SAVE_VERSION, cls, name: (name || '모험가').slice(0, 16),
      level: 1, xp: 0, gold: 60, bossClears: 0, bossTimeMs: 0, playTime: 0,
      potions: { hp: 3, mp: 2 },
      inventory: [], equipped: { weapon: C.startWeapon, armor: 'cloth_tunic', accessory: null },
      quests: {
        main: 0, progress: 0,
        side: { s_slime: { active: false, progress: 0, done: 0 }, s_golem: { active: false, progress: 0, done: 0 }, s_skeleton: { active: false, progress: 0, done: 0 } },
        obelisk: false, waypoints: ['village'], chests: [], bossFightTime: 0,
      },
      pos: { x: WORLD.spawn.x, z: WORLD.spawn.z },
      time: 0.4, hp: null, mp: null, settings: null,
      stats: { kills: 0, deaths: 0 },
    };
  }
  function computeStats() {
    const s = G.state; const C = CLASSES[s.cls]; const L = s.level - 1;
    const out = {
      maxHp: Math.round(C.stats.hp + C.growth.hp * L), maxMp: Math.round(C.stats.mp + C.growth.mp * L),
      atk: C.stats.atk + C.growth.atk * L, def: C.stats.def + C.growth.def * L, crit: C.stats.crit, speed: C.stats.speed,
    };
    for (const slot of ['weapon', 'armor', 'accessory']) {
      const id = s.equipped[slot]; if (!id) continue; const it = ITEMS[id]; if (!it) continue;
      const lv = (s.itemLv && s.itemLv[id]) || 0; const k = 1 + 0.08 * lv;
      out.atk += (it.atk || 0) * k; out.def += (it.def || 0) * k; out.maxHp += Math.round((it.hp || 0) * k); out.crit += (it.crit || 0);
    }
    return out;
  }

  // -------------------------------------------------------------------------
  // 월드 객체: NPC · 웨이포인트 · 상자
  // -------------------------------------------------------------------------
  function buildNpcs() {
    for (const n of NPCS) {
      const y = w.heightAt(n.x, n.z);
      const rig = createNpcRig(n.look);
      rig.root.position.set(n.x, y, n.z); rig.root.rotation.y = n.rot + PI;
      scene.add(rig.root);
      // 머리 위 표식
      const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshBasicMaterial({ color: 0xffd24a }));
      marker.position.set(n.x, y + 2.05, n.z); marker.visible = false; scene.add(marker);
      // 발밑 원
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.74, 24).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }));
      ring.position.set(n.x, y + 0.08, n.z); scene.add(ring);
      G.npcs.push({ ...n, y, rig, marker, ring, baseRot: n.rot, phase: Math.random() * 6 });
    }
  }
  function buildWaypoints() {
    for (const wp of WAYPOINTS) {
      const y = w.heightAt(wp.x, wp.z);
      const grp = new THREE.Group(); grp.position.set(wp.x, y + 0.1, wp.z);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.11, 8, 36).rotateX(PI / 2), new THREE.MeshStandardMaterial({ color: 0x8fe8ff, emissive: 0x4fc8ff, emissiveIntensity: 1.3, roughness: 0.3 }));
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.06, 6, 28).rotateX(PI / 2), new THREE.MeshStandardMaterial({ color: 0xc9f4ff, emissive: 0x7fe0ff, emissiveIntensity: 1.1, roughness: 0.3 }));
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.7, 8, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0x7fdcff, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      beam.position.y = 4.2;
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), new THREE.MeshStandardMaterial({ color: 0xbff2ff, emissive: 0x5fd0ff, emissiveIntensity: 1.7, roughness: 0.2 })); crystal.position.y = 2.0;
      grp.add(ring, ring2, beam, crystal);
      scene.add(grp);
      G.waypointObjs.push({ id: wp.id, name: wp.name, x: wp.x, z: wp.z, y, grp, ring, ring2, beam, crystal, discovered: false });
    }
  }
  function setupChests() {
    for (const c of w.chests) {
      if (G.state.quests.chests.includes(chestKey(c))) { c.opened = true; c.lid.rotation.x = -1.9; }
      // 상자 위 반짝임 표식
      const glow = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c.glow) }));
      glow.position.set(c.x, c.y + 1.5, c.z); glow.visible = !c.opened; scene.add(glow);
      c.marker = glow;
    }
  }
  function chestKey(c) { return `${Math.round(c.x)}_${Math.round(c.z)}`; }

  // -------------------------------------------------------------------------
  // 플레이어
  // -------------------------------------------------------------------------
  function buildPlayer() {
    const s = G.state;
    const rig = createPlayerRig(s.cls);
    scene.add(rig.root);
    const st = computeStats();
    const P = {
      rig, pos: V3(s.pos.x, 0, s.pos.z), vel: V3(), vy: 0, grounded: true, yaw: PI, radius: 0.55,
      hp: s.hp ?? st.maxHp, mp: s.mp ?? st.maxMp, maxHp: st.maxHp, maxMp: st.maxMp, stats: st,
      attack: null, attackAnim: -1, attackKind: 'slash', combo: 0, comboTimer: 0, comboQueued: false,
      castAnim: -1, castSkillId: null, dodgeT: -1, dodgeDir: V3(), dodgeCd: 0, invuln: 0, hitFlash: 0, hitAnim: -1,
      cd: [0, 0, 0, 0], buffs: { guard: 0, barrier: 0, barrierHp: 0 }, chargeT: -1, chargeHit: null,
      dead: false, deadT: 0, stepT: 0, lockTarget: null, blockT: 0, lastHurt: -99,
    };
    P.pos.y = w.heightAt(P.pos.x, P.pos.z);
    G.player = P;
    // 보호막 / 가호 시각효과
    const barrier = new THREE.Mesh(new THREE.SphereGeometry(0.95, 20, 14), new THREE.MeshBasicMaterial({ color: 0x6fb8ff, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }));
    barrier.visible = false; scene.add(barrier); P.barrierMesh = barrier;
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.055, 6, 32).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }));
    guard.visible = false; scene.add(guard); P.guardRing = guard;
    syncPlayerRig();
    return P;
  }
  function refreshStats(keepRatio = true) {
    const P = G.player; if (!P) return;
    const hpR = P.hp / P.maxHp, mpR = P.mp / P.maxMp;
    P.stats = computeStats(); P.maxHp = P.stats.maxHp; P.maxMp = P.stats.maxMp;
    P.hp = keepRatio ? Math.min(P.maxHp, Math.max(1, Math.round(P.maxHp * hpR))) : P.maxHp;
    P.mp = keepRatio ? Math.min(P.maxMp, Math.round(P.maxMp * mpR)) : P.maxMp;
    syncPlayerRig();
  }
  function syncPlayerRig() {
    const P = G.player; if (!P || !P.rig) return;
    const e = G.state.equipped;
    // 무기 등급에 따른 발광(전설/영웅)
    if (P.rig.weaponGlow || (P.rig.weapon && P.rig.weapon.children[0])) {
      const wm = (P.rig.weaponGlow || P.rig.weapon.children[0]).material;
      const it = ITEMS[e.weapon];
      if (it) {
        const col = RARITY[it.rarity];
        wm.emissive.set(col.glow); wm.emissiveIntensity = it.rarity === 'legendary' ? 1.5 : it.rarity === 'epic' ? 0.9 : it.rarity === 'rare' ? 0.45 : 0.1;
      }
    }
  }

  // -------------------------------------------------------------------------
  // 몬스터
  // -------------------------------------------------------------------------
  let enemySeq = 0;
  function spawnEnemy(type, x, z) {
    const def = ENEMIES[type];
    const e = {
      id: ++enemySeq, type, def, home: { x, z }, pos: V3(x, w.heightAt(x, z), z), yaw: Math.random() * TAU,
      hp: def.hp, maxHp: def.hp, alive: true, aggro: false, state: 'idle', stateT: 0, attackCd: rand(1.5), attackKind: null,
      wanderT: rand(3), wanderPos: { x, z }, rig: null, hitFlash: 0, stun: 0, slow: 0, deadT: -1, respawnT: 0,
      knock: V3(), telegraph: null, radius: def.radius, height: def.height, animT: Math.random() * 10, move: 0,
      phase: 1, rage: 0, patternT: 1.5, pattern: null, breathT: 0, breathDir: V3(), meteors: [], bossTime: 0,
      touchCd: 0, isBoss: type === 'dragon', yawRate: 6,
    };
    G.enemies.push(e);
    return e;
  }
  function ensureRig(e) {
    if (e.rig) return e.rig;
    const rig = createMonster(e.type);
    rig.root.position.copy(e.pos);
    scene.add(rig.root);
    e.rig = rig;
    if (e.isBoss) e.rig.root.scale.setScalar(1.0);
    return rig;
  }
  function buildEnemies() {
    for (const s of ENEMY_SPAWNS) spawnEnemy(s.type, s.x, s.z);
    const boss = spawnEnemy(BOSS_SPAWN.type, BOSS_SPAWN.x, BOSS_SPAWN.z);
    boss.isBoss = true; boss.hp = boss.maxHp = ENEMIES.dragon.hp;
  }

  // -------------------------------------------------------------------------
  // VFX 헬퍼
  // -------------------------------------------------------------------------
  function addVfx(mesh, dur, update) { scene.add(mesh); G.vfxList.push({ mesh, t: 0, dur, update }); return mesh; }
  function ringVfx(x, z, r, color = 0xff6a3a, dur = 0.45, yOff = 0.12, grow = true) {
    const y = w.heightAt(x, z) + yOff;
    const m = new THREE.Mesh(new THREE.RingGeometry(0.72, 1.0, 44).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.position.set(x, y, z);
    if (grow) m.scale.setScalar(r);
    addVfx(m, dur, (v, k) => {
      if (grow) { const s = lerp(0.25, 1.0, 1 - Math.pow(1 - k, 2.2)) * r; m.scale.setScalar(s); }
      m.material.opacity = 0.85 * (1 - k);
    });
    return m;
  }
  function telegraph(x, z, r, dur, color = 0xff3a2a) {
    const y = w.heightAt(x, z) + 0.13;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.88, 1.0, 44).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    const fill = new THREE.Mesh(new THREE.CircleGeometry(0.87, 36).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }));
    ring.position.set(x, y, z); fill.position.set(x, y - 0.01, z);
    ring.scale.setScalar(r); fill.scale.setScalar(r * 0.05);
    scene.add(ring, fill);
    const v = { mesh: ring, t: 0, dur, update: (vv, k) => { fill.scale.setScalar(r * k); ring.material.opacity = 0.9 - k * 0.35; fill.material.opacity = 0.16 + k * 0.12; ring.rotation.z = vv.t * 2; } };
    G.vfxList.push(v);
    const cleanup = () => { scene.remove(ring); scene.remove(fill); ring.geometry.dispose(); ring.material.dispose(); fill.geometry.dispose(); fill.material.dispose(); const i = G.vfxList.indexOf(v); if (i >= 0) G.vfxList.splice(i, 1); };
    G.timers.push({ t: dur, fn: cleanup });
    return { ring, fill, cancel: cleanup };
  }
  function lineVfx(from, to, color = 0xaee8ff, width = 0.35, dur = 0.25) {
    const dir = V3().subVectors(to, from); const len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(width, width * 0.5, len, 8), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.copy(from).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(V3(0, 1, 0), dir.clone().normalize());
    addVfx(m, dur, (v, k) => { m.material.opacity = 0.95 * (1 - k); m.scale.set(1 - k * 0.5, 1, 1 - k * 0.5); });
    return m;
  }
  function burstAt(x, y, z, count, opts) { w.burst(V3(x, y, z), count, opts); }

  // -------------------------------------------------------------------------
  // 데미지 & 전투
  // -------------------------------------------------------------------------
  function floatDmg(pos, text, cls = 'dmg') { if (ui?.floatText) ui.floatText(V3(pos.x, pos.y + 1.6, pos.z), text, cls); }
  function playerAtkPower() { const P = G.player; return P.stats.atk * (P.buffs.guard > 0 ? 1.15 : 1); }

  function hurtEnemy(e, baseDmg, opts = {}) {
    if (!e.alive || e.state === 'dead') return 0;
    const P = G.player;
    let dmg = baseDmg * (100 / (100 + (e.def.def || 0) * 2.2));
    const crit = opts.noCrit ? false : Math.random() < (P.stats.crit + (opts.critBonus || 0));
    if (crit) dmg *= 1.75;
    dmg = Math.max(1, Math.round(dmg * rand(1.08, 0.94)));
    e.hp -= dmg;
    e.hitFlash = 0.22; e.aggro = true;
    if (e.state === 'idle' || e.state === 'return') e.state = 'chase';
    if (opts.stun) { e.stun = Math.max(e.stun, opts.stun); if (e.telegraph) { e.telegraph.cancel(); e.telegraph = null; } e.state = 'stun'; e.stateT = opts.stun; }
    if (opts.slow) e.slow = Math.max(e.slow, opts.slow);
    if (opts.knock) { const d = opts.knockDir || V3().subVectors(e.pos, P.pos).setY(0).normalize(); e.knock.addScaledVector(d, opts.knock * (e.isBoss ? 0.12 : 1)); }
    floatDmg(e.pos, String(dmg), crit ? 'crit' : 'dmg');
    if (opts.sound !== false) audio?.sfx(crit ? 'crit' : 'hit');
    const hp = e.pos.clone(); hp.y += (e.height || 1.2) * 0.6;
    burstAt(hp.x, hp.y, hp.z, crit ? 10 : 5, { color: crit ? [1, 0.85, 0.3] : [1, 0.65, 0.3], speed: 2.5, up: 1.5, life: 0.4, size: 0.24 });
    if (!opts.noHitstop) G.hitstop = Math.max(G.hitstop, crit ? 0.075 : 0.04);
    G.shake = Math.max(G.shake, crit ? 0.35 : 0.18);
    if (!e.isBoss && !opts.silent) { e.knockCd = 0.1; }
    if (e.hp <= 0) killEnemy(e);
    return dmg;
  }

  function killEnemy(e) {
    e.hp = 0; e.alive = false; e.state = 'dead'; e.deadT = 0; e.respawnT = 30; e.aggro = false;
    if (e.telegraph) { e.telegraph.cancel(); e.telegraph = null; }
    const P = G.player;
    G.state.stats.kills++;
    if (e.isBoss) {
      onBossDefeated(e);
    } else {
      const xp = e.def.xp; const gold = Math.round(e.def.gold * rand(1.2, 0.8));
      addXp(xp); addGold(gold);
      floatDmg(e.pos, `+${xp} XP`, 'xp');
      // 드롭
      const dropRoll = Math.random();
      if (dropRoll < 0.34) dropLoot(e.pos, rollItemFor(e.type));
      else if (dropRoll < 0.55) dropLoot(e.pos, Math.random() < 0.5 ? 'potion_hp' : 'potion_mp');
      if (e.type === 'golem' || e.type === 'skeleton') dropLoot(e.pos, 'gold', gold);
      onKillQuest(e.type);
      audio?.sfx('die');
    }
    const p = e.pos.clone(); p.y += 0.8;
    burstAt(p.x, p.y, p.z, 18, { color: e.isBoss ? [1, 0.5, 0.15] : [0.8, 0.95, 0.7], speed: 3.5, up: 2.5, life: 0.9, size: 0.35 });
  }

  function rollItemFor(type) {
    const cls = G.state.cls;
    const tables = {
      slime: ['potion_hp', 'copper_ring', 'cloth_tunic'],
      goblin: ['copper_ring', 'leather_armor', 'emerald_amulet', weaponForRarity(cls, 'uncommon')],
      skeleton: ['chainmail', 'emerald_amulet', weaponForRarity(cls, 'rare'), 'potion_mp'],
      golem: ['chainmail', 'runic_plate', weaponForRarity(cls, 'rare'), weaponForRarity(cls, 'epic')],
      dragon: ['dragon_plate', 'dragon_fang'],
    };
    const tb = tables[type] || tables.slime;
    return tb[Math.floor(Math.random() * tb.length)];
  }

  function dropLoot(pos, itemId, goldAmount) {
    const id = 'loot_' + Math.random().toString(36).slice(2, 8);
    let mesh;
    if (itemId === 'gold') {
      mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshStandardMaterial({ color: 0xffd75a, emissive: 0xffb020, emissiveIntensity: 1.6, metalness: 0.9, roughness: 0.25 }));
    } else {
      const it = ITEMS[itemId]; const col = RARITY[it?.rarity || 'common'];
      mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshStandardMaterial({ color: new THREE.Color(col.color), emissive: new THREE.Color(col.glow), emissiveIntensity: 1.7, roughness: 0.25, metalness: 0.4 }));
      if ((it?.rarity === 'epic' || it?.rarity === 'legendary') || itemId === 'gold') {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.035, 5, 20).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(col.glow), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
        mesh.add(ring);
      }
    }
    const y = w.heightAt(pos.x, pos.z) + 0.8;
    mesh.position.set(pos.x + rand(1.2, -1.2), y, pos.z + rand(1.2, -1.2));
    mesh.castShadow = true; scene.add(mesh);
    G.loots.push({ id, itemId, gold: goldAmount || 0, mesh, baseY: w.heightAt(mesh.position.x, mesh.position.z), vy: 3.5, life: 45, t: Math.random() * 6 });
  }

  function hurtPlayer(amount, srcPos, opts = {}) {
    const P = G.player;
    if (P.dead || P.invuln > 0) return;
    let dmg = amount * (100 / (100 + P.stats.def * 2.4));
    if (P.buffs.guard > 0) dmg *= 0.55;
    dmg = Math.max(1, Math.round(dmg * rand(1.06, 0.94)));
    // 방어 태세 (RMB)
    let blocked = false;
    if (P.blockT > 0 && !opts.unblockable) {
      const front = V3(sin(P.yaw), 0, cos(P.yaw));
      const dir = V3().subVectors(srcPos || P.pos, P.pos).setY(0).normalize();
      if (front.dot(dir) > 0.25) { dmg = Math.round(dmg * 0.35); blocked = true; }
    }
    if (P.buffs.barrier > 0 && P.buffs.barrierHp > 0) {
      const absorb = Math.min(P.buffs.barrierHp, dmg); P.buffs.barrierHp -= absorb; dmg -= absorb;
      burstAt(P.pos.x, P.pos.y + 1.2, P.pos.z, 6, { color: [0.45, 0.75, 1], speed: 2, up: 1, life: 0.4, size: 0.3 });
      if (P.buffs.barrierHp <= 0) { P.buffs.barrier = 0; if (ui?.toast) ui.toast('마나 보호막이 부서졌어요!', 'warn'); }
    }
    if (dmg <= 0) { audio?.sfx('block'); return; }
    P.hp = Math.max(0, P.hp - dmg);
    P.hitFlash = 0.25; P.hitAnim = 0; P.lastHurt = G.time;
    G.shake = Math.max(G.shake, blocked ? 0.25 : 0.45);
    floatDmg(P.pos, blocked ? `방어 ${dmg}` : String(dmg), blocked ? 'block' : 'hurt');
    audio?.sfx(blocked ? 'block' : 'hurt');
    if (P.hp <= 0) playerDie();
    if (ui?.refreshHud) ui.refreshHud();
  }

  function playerDie() {
    const P = G.player; P.dead = true; P.deadT = 0; P.attack = null; P.attackAnim = -1;
    G.state.stats.deaths++;
    audio?.sfx('die');
    if (ui?.showDeath) ui.showDeath();
    if (G.bossActive) resetBoss(G.bossActive, true);
  }
  function respawnPlayer() {
    const P = G.player;
    P.dead = false; P.deadT = 0; P.hp = P.maxHp; P.mp = P.maxMp; P.invuln = 2.5; P.buffs.guard = 0; P.buffs.barrier = 0;
    P.pos.set(WORLD.spawn.x, 0, WORLD.spawn.z); P.pos.y = w.heightAt(P.pos.x, P.pos.z); P.vel.set(0, 0, 0);
    G.camYaw = PI; hideDeathUI();
    if (ui?.hideDeath) ui.hideDeath();
    if (ui?.toast) ui.toast('여명 마을에서 다시 눈을 떴어요.', 'info');
    syncSavePos();
  }
  function hideDeathUI() { if (ui?.hideDeath) ui.hideDeath(); }

  // -------------------------------------------------------------------------
  // 경험치 / 골드 / 레벨업
  // -------------------------------------------------------------------------
  function addXp(n) {
    const s = G.state; s.xp += n;
    let need = xpForLevel(s.level);
    while (s.xp >= need && s.level < MAX_LEVEL) {
      s.xp -= need; s.level++; need = xpForLevel(s.level);
      const P = G.player;
      refreshStats(false); P.hp = P.maxHp; P.mp = P.maxMp; P.invuln = 1.2;
      audio?.sfx('levelup');
      ringVfx(P.pos.x, P.pos.z, 6, 0xffd66b, 0.9, 0.15);
      burstAt(P.pos.x, P.pos.y + 1.2, P.pos.z, 34, { color: [1, 0.85, 0.4], speed: 3.5, up: 3, life: 1.4, size: 0.4 });
      if (ui?.showLevelUp) ui.showLevelUp(s.level);
      if (ui?.toast) ui.toast(`레벨 업! Lv.${s.level} — 체력·마나 완전 회복!`, 'level');
      if (ui?.refreshHud) ui.refreshHud();
    }
    if (ui?.refreshHud) ui.refreshHud();
  }
  function addGold(n) {
    G.state.gold = Math.max(0, G.state.gold + n);
    if (ui?.refreshHud) ui.refreshHud();
  }

  // -------------------------------------------------------------------------
  // 퀘스트
  // -------------------------------------------------------------------------
  function mainQuest() { return QUESTS.main[Math.min(G.state.quests.main, QUESTS.main.length - 1)]; }
  function grantReward(r) {
    if (!r) return;
    if (r.xp) { addXp(r.xp); }
    if (r.gold) addGold(r.gold);
    if (r.item) {
      const id = typeof r.item === 'string' ? r.item : r.item[G.state.cls];
      if (id) addItem(id, true);
    }
  }
  function completeMain() {
    const s = G.state; const q = mainQuest();
    grantReward(q.reward);
    s.quests.main = Math.min(QUESTS.main.length - 1, s.quests.main + 1); s.quests.progress = 0;
    audio?.sfx('quest');
    if (ui?.toast) ui.toast(`메인 퀘스트 완료: ${q.title}!`, 'quest');
    if (ui?.showBanner && QUESTS.main[s.quests.main]) ui.showBanner('새로운 이야기', QUESTS.main[s.quests.main].title);
    if (ui?.refreshHud) ui.refreshHud();
  }
  function onKillQuest(type) {
    const s = G.state; const q = mainQuest();
    if (q.type === 'kill' && q.target === type) {
      s.quests.progress++;
      if (s.quests.progress >= q.count) completeMain();
    }
    for (const sq of QUESTS.side) {
      const st = s.quests.side[sq.id]; if (!st || !st.active || st.ready) continue;
      if (sq.target === type) { st.progress++; if (st.progress >= sq.count) { st.ready = true; if (ui?.toast) ui.toast(`퀘스트 목표 달성: ${sq.title} — 보고하세요!`, 'quest'); audio?.sfx('coin'); } }
    }
    if (ui?.refreshHud) ui.refreshHud();
  }
  function acceptSideQuest(id) {
    const st = G.state.quests.side[id]; if (!st) return;
    if (st.active) return;
    st.active = true; st.progress = 0; st.ready = false;
    const sq = QUESTS.side.find((x) => x.id === id);
    // 이미 조건을 채웠을 수 있는 몬스터 킬은 없음 — 새로 수락
    if (ui?.toast) ui.toast(`퀘스트 수락: ${sq.title}`, 'quest');
    audio?.sfx('open');
    if (ui?.refreshHud) ui.refreshHud();
  }
  function completeSideQuest(id) {
    const st = G.state.quests.side[id]; const sq = QUESTS.side.find((x) => x.id === id);
    if (!st || !st.active || !st.ready) return;
    grantReward(sq.reward); st.done++; st.active = false; st.progress = 0; st.ready = false;
    audio?.sfx('quest');
    if (ui?.toast) ui.toast(`퀘스트 완료: ${sq.title} (+${sq.reward.xp} XP, +${sq.reward.gold}G)`, 'quest');
    if (ui?.refreshHud) ui.refreshHud();
  }

  // -------------------------------------------------------------------------
  // 아이템 / 인벤토리
  // -------------------------------------------------------------------------
  function addItem(id, autoEquip = true) {
    const it = ITEMS[id]; if (!it) return;
    if (it.slot === 'consumable') { if (id === 'potion_hp') G.state.potions.hp++; else G.state.potions.mp++; if (ui?.toast) ui.toast(`${it.name} 획득!`, 'loot'); return; }
    G.state.inventory.push({ id, lv: 0 });
    if (autoEquip) {
      const cur = G.state.equipped[it.slot];
      const curIt = cur ? ITEMS[cur] : null;
      const score = (x) => (x ? (x.atk || 0) * 2 + (x.def || 0) + (x.hp || 0) * 0.12 + (x.crit || 0) * 50 : -1);
      if (!cur || score(it) > score(curIt)) { G.state.equipped[it.slot] = id; refreshStats(true); }
    }
    if (ui?.toast) ui.toast(`${it.name} [${RARITY[it.rarity].name}] 획득!`, 'loot');
    audio?.sfx('loot');
    if (ui?.refreshHud) ui.refreshHud();
  }
  function equipItem(invIndex) {
    const s = G.state; const inv = s.inventory[invIndex]; if (!inv) return false;
    const it = ITEMS[inv.id]; if (!it || it.slot === 'consumable') return false;
    const prev = s.equipped[it.slot];
    s.equipped[it.slot] = inv.id;
    s.itemLv = s.itemLv || {}; s.itemLv[inv.id] = inv.lv || 0;
    refreshStats(true);
    audio?.sfx('open');
    if (ui?.refreshHud) ui.refreshHud();
    return true;
  }
  function sellItem(invIndex) {
    const s = G.state; const inv = s.inventory[invIndex]; if (!inv) return false;
    const it = ITEMS[inv.id]; if (!it) return false;
    const copies = s.inventory.filter((x) => x.id === inv.id).length;
    if (it.slot !== 'consumable' && s.equipped[it.slot] === inv.id && copies <= 1) return { error: '장착 중인 아이템은 팔 수 없어요' };
    const price = Math.round((it.price || 10) * 0.45 * (1 + 0.1 * (inv.lv || 0)));
    s.inventory.splice(invIndex, 1); addGold(price);
    audio?.sfx('coin');
    return { price };
  }
  function upgradeItem(invIndex) {
    const s = G.state; const inv = s.inventory[invIndex]; if (!inv) return { error: '아이템이 없어요' };
    const it = ITEMS[inv.id]; if (!it || it.price <= 0) return { error: '강화할 수 없는 아이템이에요' };
    const lv = inv.lv || 0; if (lv >= 5) return { error: '이미 최고 강화(+5)예요' };
    const cost = Math.round((30 + (it.price || 100) * 0.28) * (lv + 1));
    if (s.gold < cost) return { error: `골드가 부족해요 (필요: ${cost}G)` };
    s.gold -= cost; inv.lv = lv + 1; equipItem(invIndex);
    audio?.sfx('levelup');
    if (ui?.refreshHud) ui.refreshHud();
    return { ok: true, lv: inv.lv, cost };
  }
  function buyItem(id, npcType) {
    const s = G.state; const it = ITEMS[id]; if (!it) return { error: '상품이 없어요' };
    if (s.gold < it.price) return { error: `골드가 부족해요 (필요: ${it.price}G)` };
    s.gold -= it.price;
    addItem(id, false);
    audio?.sfx('coin');
    if (ui?.refreshHud) ui.refreshHud();
    return { ok: true };
  }
  function usePotion(kind) {
    const P = G.player; const s = G.state; if (P.dead) return false;
    if (s.potions[kind] <= 0) { if (ui?.toast) ui.toast(kind === 'hp' ? '체력 물약이 없어요!' : '마나 물약이 없어요!', 'warn'); return false; }
    if (kind === 'hp') {
      if (P.hp >= P.maxHp) return false;
      const heal = Math.round(P.maxHp * 0.45); P.hp = Math.min(P.maxHp, P.hp + heal); s.potions.hp--;
      floatDmg(P.pos, `+${heal}`, 'heal'); burstAt(P.pos.x, P.pos.y + 1, P.pos.z, 14, { color: [0.4, 1, 0.55], speed: 1.5, up: 2.5, life: 0.9, size: 0.3 }); audio?.sfx('heal');
    } else {
      if (P.mp >= P.maxMp) return false;
      const gain = Math.round(P.maxMp * 0.5); P.mp = Math.min(P.maxMp, P.mp + gain); s.potions.mp--;
      floatDmg(P.pos, `+${gain} MP`, 'mp'); burstAt(P.pos.x, P.pos.y + 1, P.pos.z, 14, { color: [0.4, 0.65, 1], speed: 1.5, up: 2.5, life: 0.9, size: 0.3 }); audio?.sfx('potion');
    }
    if (ui?.refreshHud) ui.refreshHud();
    return true;
  }

  // -------------------------------------------------------------------------
  // 투사체
  // -------------------------------------------------------------------------
  function spawnProjectile(o) {
    const m = new THREE.Mesh(o.meshGeo || new THREE.SphereGeometry(o.size || 0.18, 10, 8), new THREE.MeshStandardMaterial({ color: o.color || 0xffc24a, emissive: o.color || 0xffa020, emissiveIntensity: 2.4, roughness: 0.2 }));
    m.position.copy(o.pos);
    if (o.type === 'arrow') { m.scale.set(0.5, 0.5, 4.2); }
    if (o.type === 'fireball') m.scale.setScalar(1.9);
    scene.add(m);
    const p = { ...o, mesh: m, age: 0, hit: new Set(), trailT: 0 };
    if (o.dir) { p.vel = o.dir.clone().multiplyScalar(o.speed); }
    G.projectiles.push(p);
    return p;
  }
  function explode(p, pos) {
    const r = p.explodeR || p.aoeR || 2.5;
    ringVfx(pos.x, pos.z, r, p.color || 0xff8a3a, 0.4, 0.15);
    burstAt(pos.x, pos.y + 0.3, pos.z, 26, { color: p.colorArr || [1, 0.55, 0.2], speed: 5, up: 2.5, life: 0.7, size: 0.45 });
    audio?.sfx(p.boomSound || 'explosion');
    G.shake = Math.max(G.shake, 0.35);
    for (const e of G.enemies) {
      if (!e.alive) continue;
      const d = hypot(e.pos.x - pos.x, e.pos.z - pos.z);
      if (d < r + e.radius) hurtEnemy(e, p.dmg, { slow: p.slow, knock: p.knock, noHitstop: true, knockDir: V3(e.pos.x - pos.x, 0, e.pos.z - pos.z).normalize() });
    }
  }
  function segDistXZ(ax, az, bx, bz, px, pz) {
    const dx = bx - ax, dz = bz - az; const l2 = dx * dx + dz * dz || 1e-6;
    let t = ((px - ax) * dx + (pz - az) * dz) / l2; t = clamp(t, 0, 1);
    return hypot(px - (ax + dx * t), pz - (az + dz * t));
  }
  function updateProjectiles(dt) {
    const P = G.player;
    for (let i = G.projectiles.length - 1; i >= 0; i--) {
      const p = G.projectiles[i];
      p.age += dt;
      const prevX = p.mesh.position.x, prevZ = p.mesh.position.z;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.homing && p.target && p.target.alive) {
        const dir = V3(p.target.pos.x - p.mesh.position.x, (p.target.pos.y + 1) - p.mesh.position.y, p.target.pos.z - p.mesh.position.z).normalize();
        p.vel.lerp(dir.multiplyScalar(p.speed), 0.12);
      }
      if (p.type === 'arrow' || p.type === 'bolt') { p.mesh.lookAt(p.mesh.position.clone().add(p.vel)); }
      if (p.type === 'arrow' && p.arc) p.vel.y -= 9 * dt;
      // 트레일
      p.trailT -= dt;
      if (p.trailT <= 0) {
        p.trailT = 0.02;
        const c = p.colorArr || [1, 0.8, 0.4];
        w.particles.spawn(p.mesh.position.x, p.mesh.position.y, p.mesh.position.z, { speed: 0.4, up: 0.2, life: 0.35, size: p.type === 'fireball' ? 0.75 : 0.3, color: c, gravity: 0, alpha: 0.9, drag: 1 });
      }
      let dead = p.age > p.life;
      const py = p.mesh.position.y;
      // 지형 충돌
      if (!dead && py <= w.heightAt(p.mesh.position.x, p.mesh.position.z) + 0.15) {
        dead = true;
        if (p.explodeR || p.aoeR) explode(p, p.mesh.position.clone());
        else { burstAt(p.mesh.position.x, py + 0.2, p.mesh.position.z, 8, { color: p.colorArr || [1, 0.8, 0.4], speed: 2, up: 1.2, life: 0.4, size: 0.24 }); audio?.sfx('arrowHit'); }
      }
      if (!dead && p.team === 'player') {
        for (const e of G.enemies) {
          if (!e.alive || p.hit.has(e.id)) continue;
          const sd = segDistXZ(prevX, prevZ, p.mesh.position.x, p.mesh.position.z, e.pos.x, e.pos.z);
          const dy = (e.pos.y + (e.height || 1.2) * 0.5) - p.mesh.position.y;
          if (sd < e.radius + 0.55 && Math.abs(dy) < (e.height || 1.2) * 0.65 + 0.6) {
            p.hit.add(e.id);
            if (p.explodeR) { dead = true; explode(p, p.mesh.position.clone()); break; }
            hurtEnemy(e, p.dmg, { slow: p.slow, knock: p.knock, stun: p.stun, noHitstop: !!p.pierce, knockDir: V3(p.vel.x, 0, p.vel.z).normalize() });
            burstAt(p.mesh.position.x, p.mesh.position.y, p.mesh.position.z, 6, { color: p.colorArr || [1, 0.9, 0.6], speed: 2, up: 1.2, life: 0.35, size: 0.22 });
            if (!p.pierce) { dead = true; break; }
          }
        }
      } else if (!dead && p.team === 'enemy') {
        const dx = P.pos.x - p.mesh.position.x, dz = P.pos.z - p.mesh.position.z, dy = (P.pos.y + 1.0) - p.mesh.position.y;
        if (!P.dead && Math.abs(dx) < 0.9 && Math.abs(dz) < 0.9 && Math.abs(dy) < 1.6) {
          dead = true;
          if (p.explodeR) explode(p, p.mesh.position.clone()); else hurtPlayer(p.dmg, p.mesh.position);
        }
      }
      if (dead) { scene.remove(p.mesh); p.mesh.geometry.dispose(); p.mesh.material.dispose(); G.projectiles.splice(i, 1); }
    }
  }

  // -------------------------------------------------------------------------
  // 스킬 & 기본 공격
  // -------------------------------------------------------------------------
  function aimDirection(range, cone = 1.0) {
    const P = G.player;
    // 락온 타겟 → 그 방향
    if (P.lockTarget && P.lockTarget.alive) {
      const d = V3(P.lockTarget.pos.x - P.pos.x, 0, P.lockTarget.pos.z - P.pos.z);
      if (d.lengthSq() > 0.01) return d.normalize();
    }
    // 가장 가까운 적 (전방 콘 안)
    const fwd = V3(sin(P.yaw), 0, cos(P.yaw));
    let best = null, bestScore = 1e9;
    for (const e of G.enemies) {
      if (!e.alive) continue;
      const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z; const d = hypot(dx, dz);
      if (d > range) continue;
      const dot = (dx * fwd.x + dz * fwd.z) / (d || 1);
      if (dot < Math.cos(cone)) continue;
      const score = d * (1.4 - dot);
      if (score < bestScore) { bestScore = score; best = e; }
    }
    if (best) return V3(best.pos.x - P.pos.x, 0, best.pos.z - P.pos.z).normalize();
    return fwd;
  }
  function nearestEnemy(range, fromEnemyDirOnly = false) {
    const P = G.player; let best = null, bd = range;
    for (const e of G.enemies) {
      if (!e.alive) continue;
      const d = hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) - e.radius;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  function enemiesInArc(range, halfArc) {
    const P = G.player; const fwd = V3(sin(P.yaw), 0, cos(P.yaw)); const out = [];
    for (const e of G.enemies) {
      if (!e.alive) continue;
      const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z; const d = hypot(dx, dz);
      if (d > range + e.radius) continue;
      const dot = d < 0.01 ? 1 : (dx * fwd.x + dz * fwd.z) / d;
      if (dot >= Math.cos(halfArc)) out.push(e);
    }
    return out;
  }
  function enemiesInRadius(r) {
    const P = G.player; const out = [];
    for (const e of G.enemies) { if (!e.alive) continue; if (hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) <= r + e.radius) out.push(e); }
    return out;
  }
  function faceDir(dir) { G.player.yaw = atan2(dir.x, dir.z); }

  function startBasicAttack() {
    const P = G.player; if (P.dead || P.attack) return;
    const cls = G.state.cls; const C = CLASSES[cls];
    if (P.comboTimer <= 0) P.combo = 0;
    const combo = P.combo;
    const kind = C.basicType === 'melee' ? 'slash' : C.basicType === 'bolt' ? 'cast' : 'shoot';
    P.attack = { kind, t: 0, dur: kind === 'slash' ? 0.4 : 0.46, hitAt: kind === 'slash' ? 0.36 : 0.42, hit: false, combo };
    P.attackKind = kind;
    P.comboTimer = 1.1; P.combo = (P.combo + 1) % 3;
    const dir = aimDirection(22, 0.9);
    faceDir(dir);
    audio?.sfx(kind === 'slash' ? (combo % 2 ? 'swing2' : 'swing') : kind === 'shoot' ? 'bow' : 'fireball');
  }
  function basicHit() {
    const P = G.player; const dir = V3(sin(P.yaw), 0, cos(P.yaw));
    const atk = playerAtkPower();
    if (G.state.cls === 'knight') {
      const list = enemiesInArc(3.1, 1.15);
      for (const e of list) hurtEnemy(e, atk * (1.0 + (P.attack?.combo || 0) * 0.14), { knock: 2.5, knockDir: dir });
      // 참격 궤적
      const arcM = new THREE.Mesh(new THREE.RingGeometry(1.2, 3.05, 20, 1, -1.05, 2.1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      arcM.position.set(P.pos.x, P.pos.y + 1.05, P.pos.z); arcM.rotation.y = P.yaw - PI / 2 + 0.0;
      addVfx(arcM, 0.22, (v, k) => { arcM.material.opacity = 0.75 * (1 - k); arcM.rotation.z = k * 0.8 * ((P.attack?.combo || 0) % 2 ? -1 : 1); });
      ringVfx(P.pos.x + dir.x * 1.4, P.pos.z + dir.z * 1.4, 1.9, 0xbfdcff, 0.28, 0.12);
    } else if (G.state.cls === 'mage') {
      const origin = V3(P.pos.x + dir.x * 0.9, P.pos.y + 1.3, P.pos.z + dir.z * 0.9);
      spawnProjectile({ team: 'player', type: 'bolt', pos: origin, dir, speed: 30, dmg: atk * 0.95, life: 1.5, color: 0x7fc8ff, colorArr: [0.5, 0.8, 1], size: 0.22 });
    } else {
      const origin = V3(P.pos.x + dir.x * 0.8, P.pos.y + 1.35, P.pos.z + dir.z * 0.8);
      spawnProjectile({ team: 'player', type: 'arrow', pos: origin, dir, speed: 46, dmg: atk * 0.95, life: 1.2, color: 0xbfffd9, colorArr: [0.75, 1, 0.8], size: 0.12 });
    }
  }

  function castSkill(idx) {
    const P = G.player; if (P.dead) return false;
    const C = CLASSES[G.state.cls]; const sk = C.skills[idx]; if (!sk) return false;
    if (P.cd[idx] > 0) { if (ui?.toast) ui.toast(`${sk.name} 재사용 대기 중 (${P.cd[idx].toFixed(1)}초)`, 'warn'); return false; }
    if (P.mp < sk.mana) { if (ui?.toast) ui.toast('마나가 부족해요!', 'warn'); audio?.sfx('ui'); return false; }
    if (P.attack) return false;
    P.mp -= sk.mana; P.cd[idx] = sk.cd;
    const dir = aimDirection(sk.range || 20, 1.2);
    faceDir(dir);
    P.castAnim = 0; P.castSkillId = sk.id; P.castDur = 0.5;
    switch (sk.id) {
      case 'smash': {
        schedule(0.3, () => {
          const d = V3(sin(P.yaw), 0, cos(P.yaw));
          const list = enemiesInArc(sk.range, sk.arc / 2);
          for (const e of list) hurtEnemy(e, playerAtkPower() * sk.mult, { stun: 1.1, knock: 3.5, knockDir: d, noHitstop: true });
          const cx = P.pos.x + d.x * 1.8, cz = P.pos.z + d.z * 1.8;
          ringVfx(cx, cz, sk.range, 0xffd66b, 0.45, 0.15);
          burstAt(cx, P.pos.y + 0.4, cz, 24, { color: [1, 0.82, 0.35], speed: 4.5, up: 3.5, life: 0.7, size: 0.4 });
          audio?.sfx('explosion'); G.shake = Math.max(G.shake, 0.5);
        });
        break;
      }
      case 'charge': {
        P.chargeT = 0; P.chargeHit = new Set(); P.chargeDir = dir.clone(); P.invuln = Math.max(P.invuln, 0.3);
        audio?.sfx('dodge');
        break;
      }
      case 'spin': {
        schedule(0.18, () => {
          const list = enemiesInRadius(sk.radius);
          for (const e of list) hurtEnemy(e, playerAtkPower() * sk.mult, { knock: 5, noHitstop: true });
          ringVfx(P.pos.x, P.pos.z, sk.radius, 0x8bd3ff, 0.45, 0.15);
          ringVfx(P.pos.x, P.pos.z, sk.radius * 0.6, 0xdff3ff, 0.35, 0.2);
          audio?.sfx('swing2'); G.shake = Math.max(G.shake, 0.3);
        });
        break;
      }
      case 'guard': {
        P.buffs.guard = sk.duration; audio?.sfx('shield');
        ringVfx(P.pos.x, P.pos.z, 4, 0xffe08a, 0.7, 0.15);
        burstAt(P.pos.x, P.pos.y + 1.2, P.pos.z, 26, { color: [1, 0.9, 0.5], speed: 2.5, up: 2.8, life: 1.0, size: 0.36 });
        if (ui?.toast) ui.toast('성스러운 수호! 8초간 방어력 +60%, 체력 회복', 'buff');
        break;
      }
      case 'fireball': {
        schedule(0.22, () => {
          const d = P.lockTarget && P.lockTarget.alive ? V3(P.lockTarget.pos.x - P.pos.x, 0, P.lockTarget.pos.z - P.pos.z).normalize() : V3(sin(P.yaw), 0, cos(P.yaw));
          const origin = V3(P.pos.x + d.x * 1.0, P.pos.y + 1.35, P.pos.z + d.z * 1.0);
          spawnProjectile({ team: 'player', type: 'fireball', pos: origin, dir: d, speed: 22, dmg: playerAtkPower() * sk.mult, explodeR: sk.radius, life: 1.7, color: 0xff7a2a, colorArr: [1, 0.5, 0.15], size: 0.3, knock: 4 });
          audio?.sfx('fireball');
        });
        break;
      }
      case 'frost': {
        schedule(0.2, () => {
          const list = enemiesInRadius(sk.radius);
          for (const e of list) hurtEnemy(e, playerAtkPower() * sk.mult, { slow: 3.0, noHitstop: true });
          ringVfx(P.pos.x, P.pos.z, sk.radius, 0x7fe3ff, 0.6, 0.15);
          ringVfx(P.pos.x, P.pos.z, sk.radius * 0.7, 0xd6f7ff, 0.5, 0.2);
          burstAt(P.pos.x, P.pos.y + 0.8, P.pos.z, 36, { color: [0.55, 0.9, 1], speed: 5, up: 2.2, life: 1.0, size: 0.34 });
          audio?.sfx('frost'); G.shake = Math.max(G.shake, 0.25);
        });
        break;
      }
      case 'lightning': {
        const tgt = P.lockTarget && P.lockTarget.alive ? P.lockTarget : nearestEnemy(sk.range);
        if (!tgt) { if (ui?.toast) ui.toast('번개를 내릴 적이 없어요!', 'warn'); P.mp += sk.mana; P.cd[idx] = 0; P.castAnim = -1; return false; }
        const tx = tgt.pos.x, tz = tgt.pos.z;
        telegraph(tx, tz, sk.radius, 0.3, 0xffe066);
        schedule(0.3, () => {
          const ty = w.heightAt(tx, tz);
          lineVfx(V3(tx + rand(1, -1), ty + 40, tz), V3(tx, ty + 0.2, tz), 0xfff3a0, 0.5, 0.28);
          lineVfx(V3(tx + rand(1.2, -1.2), ty + 40, tz + rand(1.2, -1.2)), V3(tx, ty + 0.2, tz), 0xbfe8ff, 0.25, 0.22);
          ringVfx(tx, tz, sk.radius, 0xffe066, 0.5, 0.15);
          burstAt(tx, ty + 0.8, tz, 30, { color: [1, 0.92, 0.5], speed: 5, up: 3, life: 0.7, size: 0.4 });
          for (const e of G.enemies) { if (!e.alive) continue; if (hypot(e.pos.x - tx, e.pos.z - tz) < sk.radius + e.radius) hurtEnemy(e, playerAtkPower() * sk.mult, { stun: 0.6, noHitstop: true }); }
          audio?.sfx('thunder'); G.shake = Math.max(G.shake, 0.55);
        });
        break;
      }
      case 'barrier': {
        P.buffs.barrier = sk.duration; P.buffs.barrierHp = Math.round(P.maxHp * 0.6); audio?.sfx('shield');
        ringVfx(P.pos.x, P.pos.z, 3.5, 0x7fb4ff, 0.6, 0.15);
        if (ui?.toast) ui.toast('마나 보호막! 피해를 흡수합니다', 'buff');
        break;
      }
      case 'pierce': {
        schedule(0.2, () => {
          const d = V3(sin(P.yaw), 0, cos(P.yaw));
          const origin = V3(P.pos.x + d.x * 0.9, P.pos.y + 1.35, P.pos.z + d.z * 0.9);
          spawnProjectile({ team: 'player', type: 'arrow', pos: origin, dir: d, speed: 58, dmg: playerAtkPower() * sk.mult, pierce: true, life: 1.0, color: 0x6bffb0, colorArr: [0.45, 1, 0.7], size: 0.16 });
          audio?.sfx('bow');
        });
        break;
      }
      case 'fan': {
        schedule(0.2, () => {
          const base = P.lockTarget && P.lockTarget.alive ? atan2(P.lockTarget.pos.x - P.pos.x, P.lockTarget.pos.z - P.pos.z) : P.yaw;
          for (let i = 0; i < sk.count; i++) {
            const a = base + (i - (sk.count - 1) / 2) * (sk.spread * 2 / (sk.count - 1));
            const d = V3(sin(a), 0, cos(a));
            const origin = V3(P.pos.x + d.x * 0.9, P.pos.y + 1.35, P.pos.z + d.z * 0.9);
            spawnProjectile({ team: 'player', type: 'arrow', pos: origin, dir: d, speed: 44, dmg: playerAtkPower() * sk.mult, life: 0.9, color: 0xd9ff7a, colorArr: [0.85, 1, 0.5], size: 0.12 });
          }
          audio?.sfx('bow');
        });
        break;
      }
      case 'leap': {
        const back = V3(-sin(P.yaw), 0, -cos(P.yaw));
        P.vel.addScaledVector(back, 14); P.vy = 7.5; P.grounded = false; P.invuln = Math.max(P.invuln, 0.35);
        schedule(0.12, () => {
          const d = V3(sin(P.yaw), 0, cos(P.yaw));
          const origin = V3(P.pos.x + d.x * 0.9, P.pos.y + 1.5, P.pos.z + d.z * 0.9);
          spawnProjectile({ team: 'player', type: 'arrow', pos: origin, dir: d, speed: 52, dmg: playerAtkPower() * sk.mult, pierce: true, life: 1.0, color: 0x9bffcf, colorArr: [0.6, 1, 0.8], size: 0.16 });
          audio?.sfx('bow');
        });
        audio?.sfx('jump');
        break;
      }
      case 'storm': {
        const tgt = P.lockTarget && P.lockTarget.alive ? P.lockTarget : nearestEnemy(sk.range);
        let tx = tgt ? tgt.pos.x : P.pos.x + sin(P.yaw) * 12, tz = tgt ? tgt.pos.z : P.pos.z + cos(P.yaw) * 12;
        telegraph(tx, tz, sk.radius, 1.3, 0xa3ff8a);
        for (let i = 0; i < sk.count; i++) {
          schedule(0.15 + i * 0.09, () => {
            const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * sk.radius;
            const ax = tx + cos(a) * r, az = tz + sin(a) * r;
            const from = V3(ax + rand(2, -2), w.heightAt(ax, az) + 24, az + rand(2, -2));
            const to = V3(ax, w.heightAt(ax, az) + 0.2, az);
            lineVfx(from, to, 0xa3ff8a, 0.14, 0.22);
            ringVfx(ax, az, 2.2, 0xa3ff8a, 0.32, 0.14);
            burstAt(ax, to.y + 0.4, az, 8, { color: [0.65, 1, 0.55], speed: 2.5, up: 1.5, life: 0.5, size: 0.28 });
            for (const e of G.enemies) { if (!e.alive) continue; if (hypot(e.pos.x - ax, e.pos.z - az) < 2.2 + e.radius) hurtEnemy(e, playerAtkPower() * sk.mult, { noHitstop: true, noCrit: false }); }
            audio?.sfx('arrowHit');
          });
        }
        schedule(0.15, () => audio?.sfx('frost'));
        break;
      }
    }
    if (ui?.refreshHud) ui.refreshHud();
    return true;
  }
  function schedule(t, fn) { G.timers.push({ t, fn }); }

  function tryDodge() {
    const P = G.player; if (P.dead || P.dodgeCd > 0 || P.dodgeT >= 0) return;
    const mv = inputMoveVec();
    const dir = mv.lengthSq() > 0.01 ? mv.clone().normalize() : V3(sin(P.yaw), 0, cos(P.yaw));
    P.dodgeDir.copy(dir); P.dodgeT = 0; P.dodgeCd = 0.85; P.invuln = Math.max(P.invuln, 0.34);
    P.attack = null; P.attackAnim = -1;
    audio?.sfx('dodge');
    burstAt(P.pos.x, P.pos.y + 0.3, P.pos.z, 8, { color: [0.8, 0.85, 0.9], speed: 1.8, up: 0.7, life: 0.4, size: 0.3, alpha: 0.5 });
  }
  function tryJump() {
    const P = G.player; if (P.dead || !P.grounded) return;
    P.vy = 8.2; P.grounded = false; audio?.sfx('jump');
  }
  function inputMoveVec() {
    const P = G.player; const i = G.input;
    const f = (i.fwd ? 1 : 0) - (i.back ? 1 : 0), s = (i.right ? 1 : 0) - (i.left ? 1 : 0);
    if (f === 0 && s === 0) return V3();
    const fw = V3(sin(G.camYaw), 0, cos(G.camYaw));
    const rt = V3(-cos(G.camYaw), 0, sin(G.camYaw)); // right of forward(sin,cos) = (cos? ) check: forward (sin y, cos y); right = (cos? ) rotate forward by -90°: (x,z) → (z, -x)? Let's compute: right = cross(up, fwd)? up×fwd = (0,1,0)×(sin,0,cos) = (1*cos - 0, 0, 0*sin - 1*... ) 
    // up × fwd = (uy*fz - uz*fy, uz*fx - ux*fz, ux*fy - uy*fx) = (cos, 0, -sin). 이게 오른쪽? fwd=(0,0,1)일때 (1,0,0) → +x. 카메라가 +z를 볼 때 오른쪽은 +x? 화면 오른쪽은... 시점이 +z를 바라보면 오른쪽은 -x. 
    rt.set(-cos(G.camYaw), 0, sin(G.camYaw));
    const v = fw.multiplyScalar(f).addScaledVector(rt, s);
    return v.lengthSq() > 0 ? v.normalize() : V3();
  }

  // -------------------------------------------------------------------------
  // 몬스터 AI 업데이트
  // -------------------------------------------------------------------------
  function resetBoss(b, silent = false) {
    b.hp = b.maxHp; b.phase = 1; b.rage = 0; b.state = 'idle'; b.aggro = false; b.pattern = null; b.stateT = 0; b.patternT = 2; b.bossTime = 0;
    if (b.meteors) { for (const m of b.meteors) m.tel?.cancel(); b.meteors = []; }
    b.pos.set(b.home.x, w.heightAt(b.home.x, b.home.z), b.home.z); b.yaw = 0;
    if (b.telegraph) { b.telegraph.cancel(); b.telegraph = null; }
    G.bossActive = null;
    if (ui?.hideBoss) ui.hideBoss();
    if (!silent && b.rig) ensureRig(b);
  }
  function startBossFight(b) {
    G.bossActive = b; b.aggro = true; b.state = 'chase'; b.bossTime = 0; b.patternT = 1.4;
    audio?.sfx('dragonRoar');
    if (ui?.showBanner) ui.showBanner('🔥 거대 화염 드래곤', '이그니스 · 화염의 주인');
    if (ui?.toast) ui.toast('이그니스가 깨어났다!', 'warn');
    G.shake = 0.6;
  }
  function onBossDefeated(b) {
    const s = G.state;
    s.bossClears++; if (!s.quests.bossFightTime || b.bossTime < s.quests.bossFightTime) s.quests.bossFightTime = Math.round(b.bossTime * 1000);
    if (s.bossTimeMs === 0 || b.bossTime * 1000 < s.bossTimeMs) s.bossTimeMs = Math.round(b.bossTime * 1000);
    addXp(b.def.xp); addGold(b.def.gold);
    dropLoot(b.pos, 'dragon_plate'); dropLoot(V3(b.pos.x + 2, b.pos.y, b.pos.z + 1), 'dragon_fang'); dropLoot(b.pos, 'gold', 250);
    burstAt(b.pos.x, b.pos.y + 3, b.pos.z, 60, { color: [1, 0.6, 0.2], speed: 7, up: 5, life: 1.8, size: 0.6 });
    ringVfx(b.pos.x, b.pos.z, 22, 0xffc24a, 1.2, 0.2);
    audio?.sfx('dragonRoar'); G.shake = 0.9;
    G.bossActive = null; b.respawnT = 25;
    if (ui?.hideBoss) ui.hideBoss();
    if (ui?.showBanner) ui.showBanner('🔥 이그니스 격파!', `클리어 타임 ${Math.floor(b.bossTime / 60)}:${String(Math.floor(b.bossTime % 60)).padStart(2, '0')}`);
    const q = mainQuest();
    if (q.type === 'boss' && q.target === 'dragon') { s.quests.progress = 1; completeMain(); }
    if (ui?.refreshHud) ui.refreshHud();
  }

  function updateEnemy(e, dt) {
    if (!e.alive) {
      // 시체 → 부활
      if (e.rig) {
        if (e.deadT >= 0) { e.deadT += dt; updateEnemyAnim(e, dt); if (e.deadT > 3.5) { e.rig.root.visible = false; e.deadT = -1; } }
      }
      e.respawnT -= dt;
      if (e.respawnT <= 0) {
        e.alive = true; e.hp = e.maxHp; e.state = 'idle'; e.aggro = false; e.stun = 0; e.slow = 0; e.deadT = -1; e.knock.set(0, 0, 0);
        e.pos.set(e.home.x, w.heightAt(e.home.x, e.home.z), e.home.z);
        if (e.isBoss) { e.phase = 1; e.rage = 0; e.pattern = null; if (e.rig) e.rig.root.visible = true; }
        if (e.rig) { e.rig.root.visible = canSee(e) || e.isBoss === false; e.rig.root.position.copy(e.pos); e.rig.root.rotation.set(0, 0, 0); if (e.rig.bodyG) e.rig.bodyG.rotation.set(0, 0, 0); }
      }
      return;
    }
    const P = G.player;
    const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z; const dist = hypot(dx, dz);
    const see = dist < 115;
    if (!see) { if (e.rig) e.rig.root.visible = false; return; }
    ensureRig(e); e.rig.root.visible = true;
    // 보스 등장
    if (e.isBoss) {
      const dArena = hypot(P.pos.x - WORLD.arena.x, P.pos.z - WORLD.arena.z);
      if (e.state === 'idle' && !P.dead && dArena < 22.5 && Math.abs(P.pos.y - 32.5) < 6) { startBossFight(e); }
      if (G.bossActive === e && (dArena > 36 || P.dead)) { resetBoss(e); return; }
    }
    // 상태이상
    if (e.hitFlash > 0) e.hitFlash -= dt;
    if (e.slow > 0) e.slow -= dt;
    if (e.knock.lengthSq() > 0.01) { e.pos.addScaledVector(e.knock, dt * 6); e.knock.multiplyScalar(Math.max(0, 1 - dt * 8)); }
    if (e.stun > 0) { e.stun -= dt; e.state = 'stun'; e.stateT = e.stun; if (e.stun <= 0) { e.state = 'chase'; e.stun = 0; } updateEnemyAnim(e, dt); return; }
    if (e.state === 'stun' && e.stun <= 0) { e.state = 'chase'; }

    e.attackCd -= dt;
    const speedMul = e.slow > 0 ? 0.5 : 1;

    if (e.isBoss) { updateDragon(e, dt, dist, dx, dz); updateEnemyAnim(e, dt); return; }

    switch (e.state) {
      case 'idle': {
        e.wanderT -= dt;
        if (e.wanderT <= 0) { e.wanderT = rand(5, 2.5); const a = Math.random() * TAU, r = rand(7); e.wanderPos = { x: e.home.x + cos(a) * r, z: e.home.z + sin(a) * r }; }
        const wx = e.wanderPos.x - e.pos.x, wz = e.wanderPos.z - e.pos.z; const wd = hypot(wx, wz);
        if (wd > 0.6) { const sp = e.def.speed * 0.3; e.pos.x += wx / wd * sp * dt; e.pos.z += wz / wd * sp * dt; e.yaw = atan2(wx, wz); e.move = 0.35; }
        else e.move = 0;
        if (!P.dead && dist < e.def.aggro) { e.aggro = true; e.state = 'chase'; }
        break;
      }
      case 'chase': {
        if (P.dead) { e.state = 'idle'; e.aggro = false; break; }
        if (dist > e.def.aggro * 2.2) { e.state = 'return'; e.aggro = false; break; }
        e.yaw += angleDiff(atan2(dx, dz), e.yaw) * Math.min(1, dt * 8);
        if (dist > e.def.attackRange * 0.82) {
          const sp = e.def.speed * speedMul * (e.type === 'goblin' && dist > 5 ? 1.15 : 1);
          const nx = e.pos.x + (dx / (dist || 1)) * sp * dt, nz = e.pos.z + (dz / (dist || 1)) * sp * dt;
          e.pos.x = nx; e.pos.z = nz; e.move = 1;
        } else e.move = 0;
        if (dist < e.def.attackRange + 0.5 && e.attackCd <= 0) {
          e.state = 'windup'; e.stateT = e.def.windup; e.attackCd = e.def.attackCd + rand(0.4);
          const tr = e.type === 'golem' ? 3.0 : e.def.attackRange + 0.6;
          // 텔레그래프: 플레이어 발밑 (돌진/내려찍기형) 또는 몬스터 앞
          if (e.type === 'golem') e.telegraph = telegraph(P.pos.x, P.pos.z, tr, e.def.windup, 0xff7a3a);
          else e.telegraph = telegraph(e.pos.x + (dx / (dist || 1)) * 1.4, e.pos.z + (dz / (dist || 1)) * 1.4, e.def.attackRange, e.def.windup, 0xff5a3a);
          if (e.type === 'golem') audio?.sfx('dodge');
        }
        break;
      }
      case 'windup': {
        e.move = 0; e.stateT -= dt;
        e.yaw += angleDiff(atan2(dx, dz), e.yaw) * Math.min(1, dt * 4);
        if (e.stateT <= 0) {
          e.state = 'attack'; e.stateT = 0.25;
          if (e.type === 'golem') {
            const tr = 3.0; const cx = e.telegraph ? e.telegraph.ring.position.x : e.pos.x, cz = e.telegraph ? e.telegraph.ring.position.z : e.pos.z;
            ringVfx(cx, cz, tr, 0xff8a3a, 0.45, 0.16);
            burstAt(cx, w.heightAt(cx, cz) + 0.4, cz, 24, { color: [0.8, 0.7, 0.55], speed: 5, up: 2.5, life: 0.8, size: 0.4 });
            G.shake = Math.max(G.shake, 0.45); audio?.sfx('explosion');
            if (hypot(P.pos.x - cx, P.pos.z - cz) < tr + 0.4) hurtPlayer(e.def.atk * 1.25, e.pos);
          } else {
            if (dist < e.def.attackRange + 1.1) hurtPlayer(e.def.atk, e.pos);
            burstAt(e.pos.x + sin(e.yaw) * 1.2, e.pos.y + 1.1, e.pos.z + cos(e.yaw) * 1.2, 8, { color: [1, 0.5, 0.3], speed: 2, up: 1, life: 0.4, size: 0.26 });
          }
          e.telegraph = null;
        }
        break;
      }
      case 'attack': { e.move = 0; e.stateT -= dt; if (e.stateT <= 0) e.state = 'chase'; break; }
      case 'stun': { e.move = 0; break; }
      case 'return': {
        const hx = e.home.x - e.pos.x, hz = e.home.z - e.pos.z; const hd = hypot(hx, hz);
        if (hd < 1.5) { e.state = 'idle'; e.hp = e.maxHp; break; }
        const sp = e.def.speed * 0.8; e.pos.x += hx / hd * sp * dt; e.pos.z += hz / hd * sp * dt; e.yaw = atan2(hx, hz); e.move = 0.7;
        if (e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * dt * 0.25);
        break;
      }
    }
    // 위치 보정
    if (e.state !== 'stun') {
      resolveCircle(e.pos, e.radius * 0.8);
      e.pos.y = w.heightAt(e.pos.x, e.pos.z);
    }
    updateEnemyAnim(e, dt);
  }

  function angleDiff(a, b) { let d = (a - b) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; }
  function canSee(e) { return hypot(e.pos.x - G.player.pos.x, e.pos.z - G.player.pos.z) < 115; }

  function updateEnemyAnim(e, dt) {
    const rig = e.rig; if (!rig) return;
    e.animT += dt;
    rig.root.position.set(e.pos.x, e.pos.y, e.pos.z);
    rig.root.rotation.y = e.yaw;
    const a = { t: e.animT, move: e.move || 0, attack: e.state === 'attack' ? 1 - clamp(e.stateT / 0.25, 0, 1) : (e.state === 'windup' ? 1 - clamp(e.stateT / e.def.windup, 0, 1) : -1), attackKind: e.attackKind || 'slash', flash: e.hitFlash > 0 ? e.hitFlash / 0.22 : 0, dead: e.deadT >= 0 ? e.deadT / 0.9 : -1, rage: e.rage || 0, grounded: true };
    if (e.type === 'slime') animateSlime(rig, a);
    else if (e.type === 'golem') animateGolem(rig, a);
    else if (e.type === 'dragon') animateDragon(rig, a);
    else animateHumanoid(rig, { ...a, hit: e.hitFlash > 0 ? 1 - e.hitFlash / 0.22 : -1 });
  }

  // ---- 드래곤 보스 AI ----
  function updateDragon(e, dt, dist, dx, dz) {
    const P = G.player;
    e.animT += dt;
    if (e.state === 'idle') { e.move = 0; return; }
    e.bossTime += dt;
    if (e.phase === 1 && e.hp <= e.maxHp * 0.5) {
      e.phase = 2; e.rage = 1;
      audio?.sfx('dragonRoar'); G.shake = 0.8;
      ringVfx(e.pos.x, e.pos.z, 18, 0xff3a1a, 1.0, 0.2);
      burstAt(e.pos.x, e.pos.y + 2.5, e.pos.z, 50, { color: [1, 0.35, 0.1], speed: 8, up: 4, life: 1.6, size: 0.55 });
      if (ui?.toast) ui.toast('이그니스가 격노한다! 2페이즈 — 불길이 거세졌다!', 'warn');
      if (ui?.showBanner) ui.showBanner('🔥 격노', '이그니스 · 제2형태');
      e.state = 'roar'; e.stateT = 1.1; e.pattern = null;
      return;
    }
    // 격노 오라 파티클
    if (e.rage > 0 && Math.random() < dt * 26) burstAt(e.pos.x + rand(2, -2), e.pos.y + rand(4, 1), e.pos.z + rand(2, -2), 1, { color: [1, 0.35, 0.12], speed: 0.6, up: 2, life: 1.1, size: 0.4 });

    switch (e.state) {
      case 'roar': {
        e.stateT -= dt; e.move = 0;
        if (e.stateT <= 0) { e.state = 'chase'; e.patternT = 0.6; }
        break;
      }
      case 'chase': {
        e.move = 1;
        e.yaw += angleDiff(atan2(dx, dz), e.yaw) * Math.min(1, dt * 3.2);
        // 플레이어를 향해 활공하되 7m 거리 유지
        const want = dist > 10 ? 1 : dist < 5 ? -0.4 : 0.15;
        const sp = e.def.speed * (e.rage ? 1.3 : 1) * want;
        const nx = e.pos.x + (dx / (dist || 1)) * sp * dt, nz = e.pos.z + (dz / (dist || 1)) * sp * dt;
        // 아레나 경계 유지
        const dA = hypot(nx - WORLD.arena.x, nz - WORLD.arena.z);
        if (dA < 20) { e.pos.x = nx; e.pos.z = nz; }
        e.pos.y = w.heightAt(e.pos.x, e.pos.z);
        e.patternT -= dt;
        if (e.patternT <= 0) chooseDragonPattern(e, dist, dx, dz);
        break;
      }
      case 'windup': {
        e.stateT -= dt; e.move = 0;
        e.yaw += angleDiff(atan2(dx, dz), e.yaw) * Math.min(1, dt * 2.2);
        if (e.pattern === 'breath') updateBreathAim(e, dt);
        if (e.stateT <= 0) {
          if (e.pattern === 'claw') {
            const cx = e.telegraph ? e.telegraph.ring.position.x : P.pos.x, cz = e.telegraph ? e.telegraph.ring.position.z : P.pos.z;
            ringVfx(cx, cz, 6.5, 0xff6a2a, 0.45, 0.2);
            burstAt(cx, w.heightAt(cx, cz) + 0.5, cz, 30, { color: [1, 0.5, 0.15], speed: 6, up: 3, life: 0.8, size: 0.5 });
            G.shake = 0.6; audio?.sfx('explosion');
            if (hypot(P.pos.x - cx, P.pos.z - cz) < 6.8) hurtPlayer(e.def.atk * 1.1, e.pos);
            e.state = 'recover'; e.stateT = 0.9; e.attackKind = 'claw';
          } else if (e.pattern === 'tail') {
            ringVfx(e.pos.x, e.pos.z, 10, 0xff4020, 0.5, 0.2);
            burstAt(e.pos.x, e.pos.y + 1, e.pos.z, 28, { color: [1, 0.45, 0.2], speed: 7, up: 2, life: 0.7, size: 0.45 });
            G.shake = 0.55; audio?.sfx('swing2');
            if (dist < 10.5) { hurtPlayer(e.def.atk * 1.0, e.pos); P.vel.addScaledVector(V3(dx, 0, dz).normalize(), 9); }
            e.state = 'recover'; e.stateT = 0.85; e.attackKind = 'tail';
          } else if (e.pattern === 'breath') {
            e.state = 'breath'; e.stateT = e.rage ? 1.7 : 1.3; e.breathT = 0; e.breathAngle = 0;
            audio?.sfx('dragonRoar');
          } else if (e.pattern === 'charge') {
            e.state = 'charge'; e.stateT = 0.62; e.chargeHit = false;
            e.chargeDir = V3(dx, 0, dz).normalize(); e.chargeFrom = { x: e.pos.x, z: e.pos.z };
            audio?.sfx('dragonRoar');
          } else if (e.pattern === 'meteor') {
            e.state = 'recover'; e.stateT = 0.8; e.attackKind = null;
          }
          if (e.telegraph) { e.telegraph.cancel(); e.telegraph = null; }
        }
        break;
      }
      case 'charge': {
        e.stateT -= dt; e.move = 1.6;
        e.pos.addScaledVector(e.chargeDir, 24 * dt);
        const dA = hypot(e.pos.x - WORLD.arena.x, e.pos.z - WORLD.arena.z);
        if (dA > 19) { e.pos.x = WORLD.arena.x + (e.pos.x - WORLD.arena.x) * 19 / dA; e.pos.z = WORLD.arena.z + (e.pos.z - WORLD.arena.z) * 19 / dA; e.stateT = Math.min(e.stateT, 0.05); }
        e.pos.y = w.heightAt(e.pos.x, e.pos.z);
        if (Math.random() < dt * 40) burstAt(e.pos.x, e.pos.y + 2, e.pos.z, 1, { color: [1, 0.5, 0.15], speed: 1.5, up: 1.5, life: 0.6, size: 0.4 });
        if (!e.chargeHit && dist < 4.5) { e.chargeHit = true; hurtPlayer(e.def.atk * 1.2, e.pos); P.vel.addScaledVector(e.chargeDir, 12); }
        if (e.stateT <= 0) { e.state = 'recover'; e.stateT = 0.8; e.attackKind = 'claw'; }
        e.yaw += angleDiff(atan2(e.chargeDir.x, e.chargeDir.z), e.yaw) * Math.min(1, dt * 8);
        break;
      }
      case 'breath': {
        e.stateT -= dt; e.move = 0;
        e.breathT -= dt;
        // 2페이즈: 부채꼴이 좌우로 쓸고 지나감
        if (e.rage) { e.breathAngle = sin((1.8 - e.stateT) * 2.6) * 0.9; e.yaw = e.breathBaseYaw + e.breathAngle; }
        // 화염 줄기 시각효과
        if (Math.random() < dt * 60) {
          const fwd = V3(sin(e.yaw), 0, cos(e.yaw));
          const headPos = V3(e.pos.x + fwd.x * 3.5, e.pos.y + 4.6, e.pos.z + fwd.z * 3.5);
          const sp = rand(30, 16);
          w.particles.spawn(headPos.x + rand(0.6, -0.6), headPos.y + rand(0.4, -0.4), headPos.z + rand(0.6, -0.6), { vx: fwd.x * sp + rand(3, -3), vy: rand(-0.6, -2.2), vz: fwd.z * sp + rand(3, -3), life: rand(0.75, 0.45), size: rand(1.3, 0.7), color: Math.random() < 0.5 ? [1, 0.45, 0.12] : [1, 0.75, 0.25], gravity: -1, drag: 0.3, alpha: 0.9 });
        }
        if (e.breathT <= 0) {
          e.breathT = 0.18;
          const fwd = V3(sin(e.yaw), 0, cos(e.yaw));
          const rel = V3(dx, 0, dz); const d = rel.length() || 1;
          const dot = (rel.x * fwd.x + rel.z * fwd.z) / d;
          const halfAng = e.rage ? 0.42 : 0.33;
          if (d < 16 && dot > cos(halfAng)) hurtPlayer(e.def.atk * 0.42, e.pos);
          G.shake = Math.max(G.shake, 0.15);
        }
        if (e.stateT <= 0) { e.state = 'recover'; e.stateT = 0.8; e.attackKind = null; }
        break;
      }
      case 'recover': { e.stateT -= dt; e.move = 0; if (e.stateT <= 0) { e.state = 'chase'; e.patternT = e.rage ? rand(1.5, 0.8) : rand(2.2, 1.3); e.attackKind = null; } break; }
      case 'stun': { e.move = 0; break; }
    }
    // 낙하 유성 (2페이즈)
    if (e.meteors && e.meteors.length) {
      for (let i = e.meteors.length - 1; i >= 0; i--) {
        const m = e.meteors[i]; m.t -= dt;
        if (m.t <= 0) {
          const my = w.heightAt(m.x, m.z);
          ringVfx(m.x, m.z, m.r, 0xff5a1a, 0.5, 0.2);
          burstAt(m.x, my + 0.6, m.z, 26, { color: [1, 0.45, 0.12], speed: 6, up: 4, life: 0.8, size: 0.5 });
          lineVfx(V3(m.x + 6, my + 30, m.z + 3), V3(m.x, my + 0.3, m.z), 0xff8a3a, 0.7, 0.3);
          audio?.sfx('explosion'); G.shake = Math.max(G.shake, 0.35);
          if (!P.dead && hypot(P.pos.x - m.x, P.pos.z - m.z) < m.r + 0.3) hurtPlayer(e.def.atk * 0.95, V3(m.x, 0, m.z));
          e.meteors.splice(i, 1);
        }
      }
    }
  }
  function updateBreathAim(e, dt) {
    // 숨을 모으는 동안 플레이어 방향으로 천천히 조준
    const dx = G.player.pos.x - e.pos.x, dz = G.player.pos.z - e.pos.z;
    const targetYaw = atan2(dx, dz);
    e.yaw += angleDiff(targetYaw, e.yaw) * Math.min(1, dt * 2.5);
  }
  function chooseDragonPattern(e, dist, dx, dz) {
    const P = G.player;
    const opts = [];
    if (dist < 9) opts.push('claw', 'claw', 'tail');
    if (dist >= 6 && dist <= 24) opts.push('charge');
    opts.push('breath');
    if (e.rage) opts.push('meteor', 'meteor');
    // 직전 패턴 반복 방지
    const filtered = opts.length > 1 ? opts.filter((o) => o !== e.lastPattern) : opts;
    const pick = filtered[Math.floor(Math.random() * filtered.length)];
    e.lastPattern = pick; e.pattern = pick; e.attackKind = pick === 'breath' ? 'breath' : pick === 'charge' ? 'claw' : pick;
    if (pick === 'claw') {
      const tx = P.pos.x, tz = P.pos.z;
      e.state = 'windup'; e.stateT = 0.75; e.telegraph = telegraph(tx, tz, 6.5, 0.75, 0xff5a2a);
    } else if (pick === 'tail') {
      e.state = 'windup'; e.stateT = 0.65; e.telegraph = telegraph(e.pos.x, e.pos.z, 10, 0.65, 0xff4020);
    } else if (pick === 'breath') {
      e.state = 'windup'; e.stateT = e.rage ? 0.85 : 0.95;
      e.breathBaseYaw = atan2(dx, dz);
      e.telegraph = telegraph(e.pos.x + (dx / (dist || 1)) * 6, e.pos.z + (dz / (dist || 1)) * 6, 5, e.stateT, 0xff6a1a);
    } else if (pick === 'charge') {
      e.state = 'windup'; e.stateT = 0.7;
      e.telegraph = telegraph(P.pos.x, P.pos.z, 4.5, 0.7, 0xff3a1a);
    } else if (pick === 'meteor') {
      e.state = 'windup'; e.stateT = 0.55; e.pattern = 'breath_placeholder';
      // 5개 유성 낙하 지점 예고
      const pts = [{ x: P.pos.x, z: P.pos.z }];
      for (let i = 0; i < 4; i++) { const a = Math.random() * TAU, r = rand(16, 4); pts.push({ x: clamp(P.pos.x + cos(a) * r, WORLD.arena.x - 19, WORLD.arena.x + 19), z: clamp(P.pos.z + sin(a) * r, WORLD.arena.z - 19, WORLD.arena.z + 19) }); }
      e.meteors = [];
      pts.forEach((p, i) => { const tel = telegraph(p.x, p.z, 3.4, 1.3, 0xff5a1a); e.meteors.push({ x: p.x, z: p.z, r: 3.4, t: 1.3, tel }); });
      e.pattern = 'meteor'; e.nextAfterWindup = 'meteor';
      e.stateT = 1.3;
      // windup 종료 시 별도 처리
      e.isMeteor = true;
    }
    if (pick === 'meteor') {
      // windup 종료 처리 오버라이드: meteor는 stateT가 끝나면 그냥 recover로
      e._meteorWindup = true;
    }
  }

  // -------------------------------------------------------------------------
  // 보스 아레나 메테오 windup 처리 보정 (meteor는 windup 종료 시 아무 것도 안 하도록)
  // -------------------------------------------------------------------------

  // -------------------------------------------------------------------------
  // 플레이어 업데이트
  // -------------------------------------------------------------------------
  function updatePlayer(dt) {
    const P = G.player; const s = G.state;
    if (P.dead) {
      P.deadT += dt;
      animateHumanoid(P.rig, { t: G.time, move: 0, grounded: true, attack: -1, cast: -1, dodge: -1, hit: -1, dead: Math.min(1, P.deadT / 0.7), flash: 0 });
      P.rig.root.position.copy(P.pos); P.rig.root.rotation.y = P.yaw;
      return;
    }
    // 쿨다운/버프
    for (let i = 0; i < 4; i++) if (P.cd[i] > 0) P.cd[i] = Math.max(0, P.cd[i] - dt);
    if (P.dodgeCd > 0) P.dodgeCd -= dt;
    if (P.invuln > 0) P.invuln -= dt;
    if (P.comboTimer > 0) { P.comboTimer -= dt; if (P.comboTimer <= 0) P.combo = 0; }
    if (P.hitFlash > 0) P.hitFlash -= dt;
    if (P.hitAnim >= 0) { P.hitAnim += dt * 3.5; if (P.hitAnim > 1) P.hitAnim = -1; }
    if (P.blockT > 0) P.blockT -= dt;
    if (P.buffs.guard > 0) {
      P.buffs.guard -= dt;
      P.hp = Math.min(P.maxHp, P.hp + P.maxHp * 0.025 * dt);
      if (Math.random() < dt * 12) burstAt(P.pos.x + rand(0.8, -0.8), P.pos.y + rand(1.8, 0.2), P.pos.z + rand(0.8, -0.8), 1, { color: [1, 0.88, 0.5], speed: 0.3, up: 0.8, life: 0.8, size: 0.22, gravity: -0.4 });
      if (P.buffs.guard <= 0 && ui?.toast) ui.toast('성스러운 수호가 끝났어요.', 'info');
    }
    if (P.buffs.barrier > 0) { P.buffs.barrier -= dt; if (P.buffs.barrier <= 0) { P.buffs.barrier = 0; P.buffs.barrierHp = 0; } }
    // 마나 재생
    P.mp = Math.min(P.maxMp, P.mp + (2.2 + s.level * 0.12) * dt);
    // 체력 자연 회복 (마을 안에서만 아주 약간)
    const inVillage = hypot(P.pos.x - WORLD.village.x, P.pos.z - WORLD.village.z) < 46;
    if (inVillage && P.hp < P.maxHp && G.time - P.lastHurt > 4) P.hp = Math.min(P.maxHp, P.hp + P.maxHp * 0.03 * dt);

    // ---- 이동 ----
    let moveDir = inputMoveVec();
    if (P.dodgeT >= 0) {
      P.dodgeT += dt; const k = P.dodgeT / 0.42;
      if (k >= 1) { P.dodgeT = -1; } else {
        P.pos.addScaledVector(P.dodgeDir, 15.5 * dt);
        if (Math.random() < dt * 30) burstAt(P.pos.x, P.pos.y + 0.4, P.pos.z, 1, { color: [0.8, 0.85, 0.95], speed: 1, up: 0.4, life: 0.35, size: 0.35, alpha: 0.45 });
      }
      P.yaw = atan2(P.dodgeDir.x, P.dodgeDir.z);
    } else if (P.chargeT >= 0) {
      P.chargeT += dt;
      P.pos.addScaledVector(P.chargeDir, 23 * dt);
      P.yaw = atan2(P.chargeDir.x, P.chargeDir.z);
      // 돌진 중 적 충돌
      for (const e of G.enemies) {
        if (!e.alive || P.chargeHit.has(e.id)) continue;
        if (hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) < 1.9 + e.radius) {
          P.chargeHit.add(e.id);
          hurtEnemy(e, playerAtkPower() * 1.6, { knock: 8, knockDir: P.chargeDir.clone(), stun: 0.5, noHitstop: true });
          burstAt(e.pos.x, e.pos.y + 1, e.pos.z, 14, { color: [0.55, 0.75, 1], speed: 4, up: 2, life: 0.5, size: 0.36 });
        }
      }
      if (Math.random() < dt * 40) burstAt(P.pos.x, P.pos.y + 0.8, P.pos.z, 1, { color: [0.55, 0.75, 1], speed: 1, up: 0.5, life: 0.35, size: 0.36 });
      if (P.chargeT > 0.32) P.chargeT = -1;
    } else if (P.attack || P.castAnim >= 0) {
      // 공격 중에는 약간만 이동 가능 (스킬 시전 중 정지)
      if (P.attack && P.attack.kind === 'slash') P.pos.addScaledVector(moveDir, P.stats.speed * 0.25 * dt);
      else if (P.attack) P.pos.addScaledVector(moveDir, P.stats.speed * 0.3 * dt);
    } else {
      const speed = P.stats.speed * (P.blockT > 0 ? 0.45 : 1);
      P.pos.x += moveDir.x * speed * dt; P.pos.z += moveDir.z * speed * dt;
      if (moveDir.lengthSq() > 0.01) {
        P.yaw += angleDiff(atan2(moveDir.x, moveDir.z), P.yaw) * Math.min(1, dt * 12);
        P.stepT -= dt;
        if (P.stepT <= 0 && P.grounded) { P.stepT = 0.34; audio?.sfx('step'); if (Math.random() < 0.5) burstAt(P.pos.x, P.pos.y + 0.1, P.pos.z, 2, { color: [0.75, 0.68, 0.55], speed: 0.8, up: 0.5, life: 0.4, size: 0.2, alpha: 0.35 }); }
      }
    }
    // ---- 수직 이동 ----
    const groundY = w.heightAt(P.pos.x, P.pos.z);
    if (P.grounded) { P.pos.y = groundY; }
    else {
      P.vy -= 22 * dt; P.pos.y += P.vy * dt;
      if (P.pos.y <= groundY) { P.pos.y = groundY; P.vy = 0; P.grounded = true; P.stepT = 0; burstAt(P.pos.x, P.pos.y + 0.1, P.pos.z, 5, { color: [0.8, 0.75, 0.65], speed: 1.5, up: 0.6, life: 0.35, size: 0.22, alpha: 0.4 }); }
    }
    if (P.grounded && P.pos.y < groundY - 0.4) P.pos.y = groundY;
    // ---- 충돌 ----
    resolveCircle(P.pos, P.radius);
    P.pos.y = Math.max(w.heightAt(P.pos.x, P.pos.z), P.grounded ? -999 : P.pos.y);
    if (P.grounded) P.pos.y = w.heightAt(P.pos.x, P.pos.z);

    // ---- 공격 진행 ----
    if (P.attack) {
      P.attack.t += dt;
      const pr = P.attack.t / P.attack.dur;
      P.attackAnim = clamp(pr, 0, 1);
      if (!P.attack.hit && P.attack.t >= P.attack.dur * P.attack.hitAt) { P.attack.hit = true; basicHit(); }
      if (pr >= 1) { P.attack = null; P.attackAnim = -1; }
    }
    if (P.castAnim >= 0) {
      P.castAnim += dt / (P.castDur || 0.5);
      if (P.castAnim >= 1) { P.castAnim = -1; }
    }

    // ---- 락온 대상 유효성 ----
    if (P.lockTarget && (!P.lockTarget.alive || hypot(P.lockTarget.pos.x - P.pos.x, P.lockTarget.pos.z - P.pos.z) > 30)) P.lockTarget = null;

    // ---- 리그 동기화 ----
    P.rig.root.position.copy(P.pos); P.rig.root.rotation.y = P.yaw;
    const moving = (P.dodgeT < 0 && P.chargeT < 0 && moveDir.lengthSq() > 0.01 && !P.attack && P.castAnim < 0) ? 1 : 0;
    animateHumanoid(P.rig, {
      t: G.time, move: P.chargeT >= 0 ? 1.3 : moving, grounded: P.grounded && P.dodgeT < 0,
      attack: P.attack ? P.attackAnim : -1, attackKind: P.attack ? P.attack.kind : 'slash', combo: P.attack?.combo || 0,
      dodge: P.dodgeT >= 0 ? clamp(P.dodgeT / 0.42, 0, 1) : -1,
      cast: P.castAnim >= 0 ? P.castAnim : -1, block: P.blockT > 0 || G.input.block,
      hit: P.hitAnim >= 0 ? P.hitAnim : -1, flash: P.hitFlash > 0 ? P.hitFlash / 0.25 : 0, dead: P.dead ? 1 : -1,
    });
    // 보호막/가호 시각
    P.barrierMesh.visible = P.buffs.barrier > 0;
    if (P.barrierMesh.visible) { P.barrierMesh.position.set(P.pos.x, P.pos.y + 0.85, P.pos.z); P.barrierMesh.rotation.y += dt; P.barrierMesh.material.opacity = 0.16 + sin(G.time * 5) * 0.05; }
    P.guardRing.visible = P.buffs.guard > 0;
    if (P.guardRing.visible) { P.guardRing.position.set(P.pos.x, P.pos.y + 0.15, P.pos.z); P.guardRing.rotation.z += dt * 1.5; P.guardRing.scale.setScalar(1 + sin(G.time * 4) * 0.06); }
    // 발밑 접촉 그림자 역할 원 없음 (실제 그림자)
  }

  function resolveCircle(pos, radius) {
    const cols = w.colliders;
    for (const c of cols.circles) {
      const dx = pos.x - c.x, dz = pos.z - c.z; const d = hypot(dx, dz); const minD = c.r + radius;
      if (d < minD && d > 0.0001) { const push = (minD - d); pos.x += dx / d * push; pos.z += dz / d * push; }
    }
    for (const b of cols.boxes) {
      const cx = clamp(pos.x, b.x0, b.x1), cz = clamp(pos.z, b.z0, b.z1);
      const dx = pos.x - cx, dz = pos.z - cz; const d = hypot(dx, dz);
      if (d < radius) {
        if (d > 0.0001) { const push = radius - d; pos.x += dx / d * push; pos.z += dz / d * push; }
        else {
          const dl = pos.x - b.x0, drr = b.x1 - pos.x, dn = pos.z - b.z0, df = b.z1 - pos.z;
          const m = Math.min(dl, drr, dn, df);
          if (m === dl) pos.x = b.x0 - radius; else if (m === drr) pos.x = b.x1 + radius; else if (m === dn) pos.z = b.z0 - radius; else pos.z = b.z1 + radius;
        }
      }
    }
    const r = hypot(pos.x, pos.z);
    if (r > 262) { pos.x *= 262 / r; pos.z *= 262 / r; }
  }

  // -------------------------------------------------------------------------
  // 루팅 / 상호작용
  // -------------------------------------------------------------------------
  function updateLoots(dt) {
    const P = G.player;
    for (let i = G.loots.length - 1; i >= 0; i--) {
      const l = G.loots[i]; l.life -= dt; l.t += dt;
      if (l.vy > 0) { l.vy -= 12 * dt; }
      const targetY = l.baseY + 0.55 + sin(l.t * 2.4) * 0.14;
      l.mesh.position.y = lerp(l.mesh.position.y, targetY, Math.min(1, dt * 6));
      l.mesh.rotation.y += dt * 2.2;
      const d = P.dead ? 99 : hypot(P.pos.x - l.mesh.position.x, P.pos.z - l.mesh.position.z);
      if (d < 4.2) { // 자석
        const k = Math.min(1, dt * (d < 2 ? 14 : 6));
        l.mesh.position.x += (P.pos.x - l.mesh.position.x) * k; l.mesh.position.z += (P.pos.z - l.mesh.position.z) * k;
      }
      if (d < 1.25) {
        if (l.itemId === 'gold') { addGold(l.gold); if (ui?.toast) ui.toast(`+${l.gold} 골드`, 'gold'); audio?.sfx('coin'); }
        else addItem(l.itemId);
        scene.remove(l.mesh); G.loots.splice(i, 1); continue;
      }
      if (l.life <= 0) { scene.remove(l.mesh); G.loots.splice(i, 1); }
    }
  }

  function updateNpcs(dt) {
    for (const n of G.npcs) {
      // 플레이어를 바라보기
      const dx = G.player.pos.x - n.x, dz = G.player.pos.z - n.z; const d = hypot(dx, dz);
      if (d < 9) { const target = atan2(dx, dz); n.baseRot += angleDiff(target, n.baseRot) * Math.min(1, dt * 5); }
      n.rig.root.rotation.y = n.baseRot;
      animateHumanoid(n.rig, { t: G.time + n.phase, move: 0, grounded: true, attack: -1, cast: -1, dodge: -1, hit: -1, flash: 0 });
      // 퀘스트 표식
      let mark = null;
      if (n.quest === 'm0') {
        if (G.state.quests.main === 0) mark = { ch: '!', color: 0xffd24a };
        else if (G.state.quests.main >= 4) mark = null;
      }
      if (n.quest && G.state.quests.side[n.quest]) {
        const st = G.state.quests.side[n.quest];
        if (!st.active) mark = { ch: st.done > 0 ? '↻' : '!', color: 0x8fe07a };
        else if (st.ready) mark = { ch: '?', color: 0xffd24a };
      }
      n.markerState = mark;
      n.marker.visible = !!mark;
      if (mark) {
        n.marker.material.color.setHex(mark.color);
        n.marker.position.y = n.y + 2.0 + sin(G.time * 2.6 + n.phase) * 0.1;
        n.marker.rotation.y += dt * 2.4;
      }
      n.ring.visible = !!mark;
    }
  }

  function findInteract() {
    const P = G.player; if (P.dead) return null;
    let best = null, bd = 3.2;
    for (const n of G.npcs) {
      const d = hypot(P.pos.x - n.x, P.pos.z - n.z);
      if (d < bd) { bd = d; best = { type: 'npc', npc: n, label: `대화하기 — ${n.name}`, key: 'talk' }; }
    }
    for (const c of w.chests) {
      if (c.opened) continue;
      const d = hypot(P.pos.x - c.x, P.pos.z - c.z);
      if (d < 3.0) { best = { type: 'chest', chest: c, label: '보물 상자 열기', key: 'chest' }; bd = 3.0; }
    }
    for (const ob of w.obelisks) {
      const d = hypot(P.pos.x - ob.x, P.pos.z - ob.z);
      const q = mainQuest();
      if (d < 5.2 && d < bd + 2.5) { if (!best) best = { type: 'obelisk', ob, label: mainQuest().type === 'interact' ? '룬 오벨리스크 조사' : '룬 오벨리스크 살펴보기', key: 'obelisk' }; }
    }
    for (const wp of G.waypointObjs) {
      const d = hypot(P.pos.x - wp.x, P.pos.z - wp.z);
      if (d < 3.4 && !wp.discovered) { if (!best || bd > 1.5) best = { type: 'waypoint', wp, label: `웨이포인트 발견 — ${wp.name}`, key: 'waypoint' }; }
    }
    return best;
  }

  function doInteract() {
    const it = G.interactTarget; if (!it) return;
    const P = G.player;
    if (it.type === 'npc') talkTo(it.npc);
    else if (it.type === 'chest') openChest(it.chest);
    else if (it.type === 'obelisk') touchObelisk();
    else if (it.type === 'waypoint') discoverWaypoint(it.wp);
  }
  function openChest(c) {
    if (c.opened) return;
    c.opened = true; G.state.quests.chests.push(chestKey(c));
    audio?.sfx('chest');
    // 뚜껑 회전 애니
    addVfx(c.lid, 0.6, (v, k) => { c.lid.rotation.x = -1.9 * (1 - Math.pow(1 - k, 2)); });
    if (c.marker) { scene.remove(c.marker); c.marker = null; }
    const y = c.y + 0.8;
    burstAt(c.x, y, c.z, 30, { color: c.glow, speed: 3, up: 3.2, life: 1.2, size: 0.34 });
    ringVfx(c.x, c.z, 3.2, 0xffd66b, 0.6, 0.15);
    const cls = G.state.cls;
    const gold = c.tier === 'gold-epic' ? Math.round(rand(220, 140)) : Math.round(rand(120, 60));
    dropLoot(V3(c.x, y, c.z), 'gold', gold);
    if (c.tier === 'gold-epic') { dropLoot(V3(c.x + 0.8, y, c.z), Math.random() < 0.5 ? 'runic_plate' : weaponForRarity(cls, 'epic')); }
    else { dropLoot(V3(c.x + 0.8, y, c.z), Math.random() < 0.5 ? weaponForRarity(cls, 'rare') : 'emerald_amulet'); }
    dropLoot(V3(c.x - 0.8, y, c.z), Math.random() < 0.5 ? 'potion_hp' : 'potion_mp');
    addXp(30);
    if (ui?.toast) ui.toast('보물 상자를 열었어요!', 'loot');
  }
  function touchObelisk() {
    const s = G.state; const q = mainQuest();
    const ob = w.obelisks[0];
    if (q.type === 'interact' && q.target === 'obelisk') {
      s.quests.obelisk = true; s.quests.progress = 1;
      audio?.sfx('chest');
      burstAt(ob.x, ob.pos.y + 2, ob.z, 50, { color: [0.45, 1, 0.8], speed: 4, up: 4, life: 1.5, size: 0.4 });
      ringVfx(ob.x, ob.z, 9, 0x5affc8, 1.0, 0.2);
      completeMain();
    } else {
      if (ui?.toast) ui.toast('룬 오벨리스크가 은은하게 빛난다… 아직 때가 아닌 듯하다.', 'info');
    }
  }
  function discoverWaypoint(wp) {
    if (wp.discovered) return;
    wp.discovered = true;
    if (!G.state.quests.waypoints.includes(wp.id)) G.state.quests.waypoints.push(wp.id);
    audio?.sfx('quest');
    ringVfx(wp.x, wp.z, 6, 0x7fdcff, 0.8, 0.15);
    burstAt(wp.x, wp.y + 1.5, wp.z, 24, { color: [0.5, 0.85, 1], speed: 2.5, up: 3, life: 1.0, size: 0.3 });
    if (ui?.toast) ui.toast(`웨이포인트 발견! ${wp.name} — 지도(M)에서 이동할 수 있어요`, 'quest');
    addXp(25);
  }
  function teleportTo(x, z, name) {
    const P = G.player; if (P.dead) return;
    P.pos.set(x, w.heightAt(x, z), z); P.vel.set(0, 0, 0); P.vy = 0; P.grounded = true; P.attack = null; P.dodgeT = -1;
    burstAt(x, P.pos.y + 1, z, 24, { color: [0.5, 0.85, 1], speed: 2.5, up: 3, life: 1.0, size: 0.3 });
    ringVfx(x, z, 4, 0x7fdcff, 0.6, 0.15);
    audio?.sfx('shield');
    if (G.bossActive) resetBoss(G.bossActive, true);
    P.lockTarget = null;
    if (ui?.toast) ui.toast(`${name || '웨이포인트'}로 이동했어요.`, 'info');
    syncSavePos();
  }

  // ---- NPC 대화 / 상점 ----
  function talkTo(n) {
    const s = G.state; const q = mainQuest();
    const payload = { npc: n, lines: [], actions: [], shop: n.id === 'garen' ? 'blacksmith' : n.id === 'rina' ? 'merchant' : null };
    if (n.id === 'arthur') {
      if (q.id === 'm0') {
        payload.lines = [n.lines.greet[0], n.lines.m0[0]];
        payload.actions = [{ id: 'mainAccept', label: '이야기를 듣는다', primary: true }];
      } else if (q.id === 'm1') { payload.lines = [n.lines.m1[0]]; }
      else if (q.id === 'm2') { payload.lines = [n.lines.m2[0]]; }
      else if (q.id === 'm3') { payload.lines = [n.lines.m3[0]]; }
      else { payload.lines = [n.lines.done[0], n.lines.greet[1]]; }
    } else {
      const st = s.quests.side[n.quest]; const sq = QUESTS.side.find((x) => x.id === n.quest);
      if (st) {
        if (!st.active) {
          payload.lines = [n.lines.greet[Math.floor(Math.random() * n.lines.greet.length)], `${sq.title}: ${sq.desc}`];
          payload.actions = [{ id: 'acceptSide', label: `퀘스트 수락 — ${sq.title}`, primary: true }];
        } else if (st.ready) {
          payload.lines = [`정말 해냈군요! ${sq.title} 완료를 축하해요.`];
          payload.actions = [{ id: 'completeSide', label: `보상 받기 (+${sq.reward.xp} XP, +${sq.reward.gold}G)`, primary: true }];
        } else {
          payload.lines = [n.lines.active ? n.lines.active[0] : sq.desc, `진행도: ${st.progress} / ${sq.count}`];
        }
      }
      if (payload.shop) payload.lines.push(n.lines.shop[0]);
    }
    G.dialogueNpc = n;
    audio?.sfx('open');
    if (ui?.openDialogue) ui.openDialogue(payload);
  }
  function dialogueAction(payload, actionId) {
    const n = G.dialogueNpc; if (!n) return;
    if (actionId === 'mainAccept') {
      if (G.state.quests.main === 0) { completeMain(); }
      if (ui?.closeDialogue) ui.closeDialogue();
    } else if (actionId === 'acceptSide') {
      acceptSideQuest(n.quest);
      if (ui?.closeDialogue) ui.closeDialogue();
    } else if (actionId === 'completeSide') {
      completeSideQuest(n.quest);
      if (ui?.closeDialogue) ui.closeDialogue();
    } else if (actionId === 'shop') {
      if (ui?.closeDialogue) ui.closeDialogue();
      if (ui?.openShop) ui.openShop(payload?.shop || (n.id === 'garen' ? 'blacksmith' : 'merchant'), n);
    } else if (actionId === 'close') {
      if (ui?.closeDialogue) ui.closeDialogue();
    }
  }

  // -------------------------------------------------------------------------
  // 카메라
  // -------------------------------------------------------------------------
  function updateCamera(dt, lookDelta) {
    const P = G.player;
    if (lookDelta) {
      G.camYaw -= lookDelta.x;
      G.camPitch = clamp(G.camPitch + lookDelta.y, -0.42, 1.15);
    }
    // 락온: 카메라가 타겟 쪽을 바라보게
    const tactical = (P.lockTarget && P.lockTarget.alive) || G.bossActive;
    const wantDist = G.camDistLock || (G.bossActive ? 9.5 : (P.lockTarget ? 6.6 : 5.3));
    G.camDist = lerp(G.camDist, wantDist, Math.min(1, dt * 2.5));
    const targetPos = V3(P.pos.x, P.pos.y + 1.12, P.pos.z);
    // 부드러운 추적
    G.camTarget.lerp(targetPos, Math.min(1, dt * 12));
    const cp = cos(G.camPitch), sp = sin(G.camPitch);
    const fx = sin(G.camYaw), fz = cos(G.camYaw);
    let cx = G.camTarget.x - fx * cp * G.camDist;
    let cz = G.camTarget.z - fz * cp * G.camDist;
    let cy = G.camTarget.y + sp * G.camDist + 0.35;
    const minY = w.heightAt(cx, cz) + 0.5;
    if (cy < minY) cy = minY;
    // 흔들림
    if (G.shake > 0.001) {
      const s = G.shake;
      cx += rand(s, -s) * 0.35; cy += rand(s, -s) * 0.3; cz += rand(s, -s) * 0.35;
      G.shake = Math.max(0, G.shake - dt * 2.6);
    }
    G.camPos.lerp(V3(cx, cy, cz), Math.min(1, dt * 14));
    camera.position.copy(G.camPos);
    const look = V3(G.camTarget.x + fx * 1.2, G.camTarget.y + 0.25, G.camTarget.z + fz * 1.2);
    camera.lookAt(look);
    // FOV
    const baseFov = G.settings.fov || 65;
    const fovTarget = baseFov + (P.dodgeT >= 0 || P.chargeT >= 0 ? 8 : 0) + (P.attack ? 1.5 : 0);
    camera.fov = lerp(camera.fov, fovTarget, Math.min(1, dt * 8));
    camera.updateProjectionMatrix();
  }

  // -------------------------------------------------------------------------
  // 메인 업데이트
  // -------------------------------------------------------------------------
  function update(dt) {
    G.time += dt;
    const s = G.state; const P = G.player;
    if (G.running) s.playTime += dt;
    // 타이머
    for (let i = G.timers.length - 1; i >= 0; i--) { const tm = G.timers[i]; tm.t -= dt; if (tm.t <= 0) { G.timers.splice(i, 1); try { tm.fn(); } catch (err) { console.warn(err); } } }
    // VFX
    for (let i = G.vfxList.length - 1; i >= 0; i--) {
      const v = G.vfxList[i]; v.t += dt; const k = clamp(v.t / v.dur, 0, 1);
      try { v.update(v, k); } catch (_) {}
      if (k >= 1) { if (v.mesh && v.mesh.parent) v.mesh.parent.remove(v.mesh); G.vfxList.splice(i, 1); }
    }
    if (!P.dead) updatePlayer(dt); else updatePlayer(dt);
    updateLoots(dt);
    updateNpcs(dt);
    for (const e of G.enemies) updateEnemy(e, dt);
    updateProjectiles(dt);
    // 상호작용 타깃
    const it = findInteract();
    const changed = (it?.label || null) !== (G.interactTarget?.label || null);
    G.interactTarget = it;
    if (changed && ui?.setInteract) ui.setInteract(it ? it.label : null);
    // 퀘스트 마커/나침반 (UI가 참조)
    if (ui?.updateHud) ui.updateHud(dt);
  }

  function serialize() {
    const s = G.state; const P = G.player;
    s.hp = P ? Math.round(P.hp) : s.hp; s.mp = P ? Math.round(P.mp) : s.mp;
    s.pos = { x: Math.round(P.pos.x * 10) / 10, z: Math.round(P.pos.z * 10) / 10 };
    s.time = w.getTime();
    return JSON.parse(JSON.stringify(s));
  }
  function loadState(save) {
    const base = newState(save.cls || 'knight', save.name);
    const merged = { ...base, ...save };
    merged.potions = { hp: 3, mp: 2, ...(save.potions || {}) };
    merged.equipped = { ...base.equipped, ...(save.equipped || {}) };
    merged.quests = { ...base.quests, ...(save.quests || {}) };
    merged.quests.side = { ...base.quests.side, ...(save.quests?.side || {}) };
    merged.quests.waypoints = Array.isArray(save.quests?.waypoints) ? save.quests.waypoints : ['village'];
    merged.quests.chests = Array.isArray(save.quests?.chests) ? save.quests.chests : [];
    merged.inventory = Array.isArray(save.inventory) ? save.inventory : [];
    merged.stats = { kills: 0, deaths: 0, ...(save.stats || {}) };
    merged.gold = Number.isFinite(save.gold) ? save.gold : 60;
    merged.level = clamp(Number(save.level) || 1, 1, MAX_LEVEL);
    merged.xp = Number(save.xp) || 0;
    return merged;
  }

  function start(saveOrNull, cls, name) {
    G.state = saveOrNull ? loadState(saveOrNull) : newState(cls, name);
    if (G.state.settings) Object.assign(settings, G.state.settings);
    G.enemies = []; G.projectiles = []; G.loots = []; G.timers = []; G.vfxList = []; G.npcs = []; G.waypointObjs = [];
    buildNpcs(); buildWaypoints(); setupChests(); buildEnemies(); buildPlayer();
    // 웨이포인트 발견 상태 복원
    for (const wp of G.waypointObjs) { wp.discovered = G.state.quests.waypoints.includes(wp.id); }
    // 시간 복원
    if (typeof G.state.time === 'number') w.setTime(G.state.time); w.resumeTime();
    G.camYaw = PI; G.camPitch = 0.28; G.camTarget.set(G.player.pos.x, G.player.pos.y + 1.12, G.player.pos.z);
    G.running = true;
    return G;
  }
  function syncSavePos() { if (G.player) { G.state.pos = { x: Math.round(G.player.pos.x * 10) / 10, z: Math.round(G.player.pos.z * 10) / 10 }; } }
  function stop() {
    G.running = false;
    for (const e of G.enemies) if (e.rig) scene.remove(e.rig.root);
    for (const n of G.npcs) scene.remove(n.rig.root);
    for (const wp of G.waypointObjs) scene.remove(wp.grp);
    for (const p of G.projectiles) scene.remove(p.mesh);
    for (const l of G.loots) scene.remove(l.mesh);
    if (G.player) { scene.remove(G.player.rig.root); G.player.barrierMesh && scene.remove(G.player.barrierMesh); G.player.guardRing && scene.remove(G.player.guardRing); }
    G.enemies = []; G.npcs = []; G.waypointObjs = []; G.projectiles = []; G.loots = [];
  }

  Object.assign(G, {
    newState, computeStats, refreshStats, syncPlayerRig, start, stop, update, updateCamera, serialize, loadState, syncSavePos,
    castSkill, startBasicAttack, tryDodge, tryJump, usePotion, doInteract, dialogueAction, talkTo, teleportTo,
    equipItem, sellItem, upgradeItem, buyItem, addItem, addXp, addGold, acceptSideQuest, completeSideQuest,
    hurtEnemy, hurtPlayer, respawnPlayer, spawnEnemy, resetBoss, dropLoot, schedule,
    xpForLevel,
  });
  Object.defineProperty(G, 'mainQuest', { get() { return mainQuest(); }, configurable: true });
  return G;
}
