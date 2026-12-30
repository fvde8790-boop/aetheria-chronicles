// ⚔️ 에테리아 연대기 — 3D 캐릭터 & 몬스터 모델 (다관절 리그 · 애니메이션 · 드래곤 보스)
import * as THREE from 'three';
import { createChibiHumanoid } from './chibi.js';

// SD(치비) 휴머노이드 빌더 (big head · small body) — 3직업 + NPC + 고블린/해골 공용
export function createHumanoid(cfg = {}) { return createChibiHumanoid(cfg); }

const { sin, cos, PI, abs, max, min } = Math;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------------------
// 재질 · 메시 헬퍼
// ---------------------------------------------------------------------------
function mat(color, o = {}) {
  return new THREE.MeshStandardMaterial({
    color, metalness: o.metalness ?? 0.15, roughness: o.roughness ?? 0.72,
    emissive: o.emissive ?? 0x000000, emissiveIntensity: o.emissiveIntensity ?? 1,
    flatShading: !!o.flat, transparent: !!o.transparent, opacity: o.opacity ?? 1,
    side: o.double ? THREE.DoubleSide : THREE.FrontSide,
  });
}
function add(parent, geo, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}
function group(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  if (parent) parent.add(g);
  return g;
}
function boneBetween(parent, a, b, r, material, seg = 8) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, len, seg), material);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(V3(0, 1, 0), dir.normalize());
  m.castShadow = true; parent.add(m);
  return m;
}

// ---------------------------------------------------------------------------
// 인간형 다관절 리그
// ---------------------------------------------------------------------------
// 이전 버전의 성인 비율 빌더 (보존용 — 현재는 chibi.js의 SD 빌더를 사용)
function createHumanoidLegacy(cfg = {}) {
  const C = {
    primary: cfg.primary ?? 0x3e6fc4, secondary: cfg.secondary ?? 0x24324f, trim: cfg.trim ?? 0xd9a441,
    skin: cfg.skin ?? 0xe8b48f, metal: cfg.metalness ?? (cfg.kind === 'knight' || cfg.kind === 'leader' ? 0.82 : 0.12),
    rough: cfg.roughness ?? (cfg.kind === 'knight' || cfg.kind === 'leader' ? 0.34 : 0.7),
    ...cfg,
  };
  const mArmor = mat(C.primary, { metalness: C.metal, roughness: C.rough });
  const mSecondary = mat(C.secondary, { metalness: C.metal * 0.6, roughness: C.rough + 0.08 });
  const mCloth = mat(C.cloth ?? C.secondary, { metalness: 0.02, roughness: 0.9 });
  const mTrim = mat(C.trim, { metalness: 1.0, roughness: 0.28 });
  const mSkin = mat(C.skin, { metalness: 0.05, roughness: 0.65 });
  const mLeather = mat(0x5a3c24, { metalness: 0.05, roughness: 0.8 });
  const mDark = mat(0x1b1d24, { metalness: 0.3, roughness: 0.6 });
  const mBone = mat(0xe9e4d2, { metalness: 0.02, roughness: 0.8 });
  const mFlash = { mArmor, mSecondary, mCloth, mTrim, mSkin, mLeather, mDark, mBone };
  const goldTrim = C.kind === 'knight' || C.kind === 'leader' || C.kind === 'mage';

  const root = new THREE.Group();
  const body = group(root);
  const hips = group(body, 0, 0.92, 0);
  const torso = group(hips, 0, 0.08, 0);
  const head = group(torso, 0, 0.74, 0);

  // ---- 골반 / 허리 ----
  if (C.kind === 'mage') {
    // 로브 치마
    const skirtPts = [new THREE.Vector2(0.46, -0.78), new THREE.Vector2(0.4, -0.45), new THREE.Vector2(0.3, -0.1), new THREE.Vector2(0.24, 0.08)];
    const skirt = add(hips, new THREE.LatheGeometry(skirtPts, 14), mCloth, 0, 0.1, 0);
    skirt.material.side = THREE.DoubleSide;
    add(hips, new THREE.TorusGeometry(0.245, 0.035, 8, 18).rotateX(PI / 2), mTrim, 0, 0.14, 0);
    // 로브 앞 트림
    add(hips, new THREE.BoxGeometry(0.06, 0.8, 0.02), mTrim, 0, -0.34, 0.4, 0.12);
  } else {
    add(hips, new THREE.CapsuleGeometry(0.19, 0.12, 4, 12), C.kind === 'archer' ? mLeather : mArmor, 0, 0.02, 0);
    add(hips, new THREE.TorusGeometry(0.2, 0.035, 8, 16).rotateX(PI / 2), C.kind === 'goblin' ? mLeather : mTrim, 0, 0.1, 0);
    // 허리 천 (타바드/스커트)
    if (C.kind !== 'goblin' && C.kind !== 'skeleton') {
      const flap = add(hips, new THREE.BoxGeometry(0.26, 0.36, 0.03), mCloth, 0, -0.18, 0.19, 0.08);
      flap.castShadow = false;
      add(hips, new THREE.BoxGeometry(0.07, 0.3, 0.035), mTrim, 0, -0.16, 0.205, 0.08);
    }
  }

  // ---- 몸통 ----
  if (C.kind === 'skeleton') {
    // 척추 & 갈비뼈
    add(torso, new THREE.CylinderGeometry(0.045, 0.05, 0.5, 6), mBone, 0, 0.28, -0.02);
    for (let i = 0; i < 4; i++) {
      const rib = add(torso, new THREE.TorusGeometry(0.17 - i * 0.012, 0.028, 5, 12, PI * 1.25), mBone, 0, 0.5 - i * 0.1, 0, 0, 0, -PI * 0.125);
      rib.rotation.x = PI / 2 + 0.15; rib.scale.z = 0.75;
    }
    add(torso, new THREE.CapsuleGeometry(0.07, 0.22, 4, 8).rotateZ(PI / 2), mBone, 0, 0.56, 0); // 쇄골
  } else if (C.kind === 'mage') {
    add(torso, new THREE.CapsuleGeometry(0.215, 0.3, 6, 14), mCloth, 0, 0.3, 0);
    add(torso, new THREE.BoxGeometry(0.075, 0.56, 0.03), mTrim, 0, 0.3, 0.205);
    // 어깨 망토
    const mantle = add(torso, new THREE.SphereGeometry(0.29, 14, 8, 0, PI * 2, 0, PI * 0.5), mSecondary, 0, 0.5, 0);
    mantle.scale.set(1.18, 0.62, 1.05);
    // 별 무늬
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2;
      add(torso, new THREE.SphereGeometry(0.022, 6, 5), mat(0x9fe8ff, { emissive: 0x5fd0ff, emissiveIntensity: 2 }), cos(a) * 0.25, 0.32 + (i % 2) * 0.16, sin(a) * 0.2 + 0.02, 0, 0, 0);
    }
  } else {
    // 판금/가죽 흉갑
    add(torso, new THREE.CapsuleGeometry(0.2, 0.26, 6, 14), C.kind === 'archer' || C.kind === 'goblin' ? mLeather : mArmor, 0, 0.28, 0);
    add(torso, new THREE.SphereGeometry(0.235, 14, 10).scale(1.12, 0.78, 0.92), C.kind === 'archer' || C.kind === 'goblin' ? mLeather : mArmor, 0, 0.42, 0.02);
    if (C.kind === 'knight' || C.kind === 'leader') {
      add(torso, new THREE.BoxGeometry(0.3, 0.42, 0.03), mCloth, 0, 0.26, 0.2);
      add(torso, new THREE.BoxGeometry(0.075, 0.4, 0.035), mTrim, 0, 0.26, 0.212);
      add(torso, new THREE.TorusGeometry(0.235, 0.03, 6, 18).rotateX(PI / 2), mTrim, 0, 0.24, 0.01);
    }
    if (C.kind === 'archer') {
      // 가슴 끈 & 벨트 주머니
      add(torso, new THREE.BoxGeometry(0.07, 0.56, 0.03), mLeather, 0, 0.3, 0.195, 0, 0, 0.55);
      add(torso, new THREE.BoxGeometry(0.12, 0.14, 0.07), mLeather, 0.18, 0.0, 0.14);
    }
    if (C.kind === 'goblin') {
      add(torso, new THREE.BoxGeometry(0.34, 0.1, 0.24), mLeather, 0, 0.06, 0);
    }
  }

  // ---- 어깨 견갑 ----
  for (const sx of [-1, 1]) {
    if (C.kind === 'knight' || C.kind === 'leader') {
      const pd = add(torso, new THREE.SphereGeometry(0.15, 12, 8).scale(1.25, 0.75, 1.15), mArmor, sx * 0.34, 0.56, 0);
      add(pd, new THREE.TorusGeometry(0.135, 0.025, 6, 14).rotateY(PI / 2), mTrim, sx * 0.02, -0.02, 0);
      add(torso, new THREE.ConeGeometry(0.05, 0.12, 6), mTrim, sx * 0.4, 0.64, 0, 0, 0, sx * -0.4);
    } else if (C.kind === 'archer') {
      add(torso, new THREE.SphereGeometry(0.115, 10, 8).scale(1.1, 0.7, 1.1), mLeather, sx * 0.3, 0.55, 0);
    } else if (C.kind === 'goblin' || C.kind === 'skeleton') {
      add(torso, new THREE.SphereGeometry(0.075, 8, 6), C.kind === 'skeleton' ? mBone : mSkin, sx * 0.27, 0.52, 0);
    }
  }

  // ---- 머리 ----
  const headCfg = C.headgear ?? 'none';
  const neck = group(torso, 0, 0.6, 0); // 목 피벗(고개 끄덕임)
  head.position.set(0, 0.14, 0); neck.add(head);
  if (C.kind === 'skeleton') {
    add(head, new THREE.CylinderGeometry(0.05, 0.06, 0.1, 6), mBone, 0, -0.08, 0);
    add(head, new THREE.SphereGeometry(0.165, 14, 12).scale(0.95, 1.05, 1.05), mBone, 0, 0.06, 0);
    add(head, new THREE.BoxGeometry(0.17, 0.09, 0.14), mBone, 0, -0.06, 0.05);
    const eyeM = mat(0x0a0a10, { emissive: 0x66e0ff, emissiveIntensity: 1.2 });
    add(head, new THREE.SphereGeometry(0.04, 8, 6), eyeM, -0.065, 0.07, 0.125);
    add(head, new THREE.SphereGeometry(0.04, 8, 6), eyeM, 0.065, 0.07, 0.125);
    if (C.brokenHelm) {
      add(head, new THREE.SphereGeometry(0.18, 12, 8, 0, PI * 2, 0, PI * 0.5), mat(0x6a6f7a, { metalness: 0.7, roughness: 0.6 }), 0, 0.1, -0.01);
      add(head, new THREE.ConeGeometry(0.05, 0.2, 6), mat(0x8a2a24), 0, 0.26, 0);
    }
  } else if (headCfg === 'helm') {
    add(head, new THREE.SphereGeometry(0.2, 16, 12), mArmor, 0, 0.04, 0);
    add(head, new THREE.CylinderGeometry(0.2, 0.19, 0.13, 16), mArmor, 0, -0.02, 0.01);
    add(head, new THREE.BoxGeometry(0.26, 0.045, 0.08), mDark, 0, 0.055, 0.165); // 눈 틈
    add(head, new THREE.BoxGeometry(0.06, 0.18, 0.05), mArmor, 0, -0.04, 0.185); // 코 가드
    add(head, new THREE.BoxGeometry(0.26, 0.05, 0.3), mTrim, 0, 0.2, 0); // 관 장식
    // 붉은 볏
    const crest = add(head, new THREE.ConeGeometry(0.075, 0.44, 8), mat(C.crest ?? 0xb8292b, { roughness: 0.7 }), 0, 0.3, -0.06, -0.35);
    crest.scale.z = 1.4;
    add(head, new THREE.SphereGeometry(0.045, 8, 6), mat(0x7fe8ff, { emissive: 0x4fd0ff, emissiveIntensity: 1.6 }), 0, 0.17, 0.18);
  } else if (headCfg === 'hat') {
    add(head, new THREE.SphereGeometry(0.165, 14, 12), mSkin, 0, 0.03, 0.01);
    // 수염
    add(head, new THREE.ConeGeometry(0.13, 0.34, 8), mat(0xe9edf2, { roughness: 0.9 }), 0, -0.18, 0.1, PI);
    add(head, new THREE.SphereGeometry(0.03, 8, 6), mDark, -0.06, 0.055, 0.15);
    add(head, new THREE.SphereGeometry(0.03, 8, 6), mDark, 0.06, 0.055, 0.15);
    // 챙
    add(head, new THREE.CylinderGeometry(0.34, 0.36, 0.045, 18), mCloth, 0, 0.14, 0, 0.06);
    // 원뿔
    add(head, new THREE.ConeGeometry(0.215, 0.62, 16), mCloth, 0, 0.42, -0.03, -0.12);
    add(head, new THREE.TorusGeometry(0.2, 0.028, 6, 18).rotateX(PI / 2), mTrim, 0, 0.19, -0.005, -0.12);
    add(head, new THREE.SphereGeometry(0.05, 8, 6), mat(0x7fe8ff, { emissive: 0x5fd8ff, emissiveIntensity: 2 }), 0, 0.2, 0.2);
  } else if (headCfg === 'hood') {
    add(head, new THREE.SphereGeometry(0.17, 14, 12), mSkin, 0, 0.03, 0.02);
    add(head, new THREE.SphereGeometry(0.215, 14, 12, 0, PI * 2, 0, PI * 0.62), mCloth, 0, 0.06, -0.015);
    add(head, new THREE.ConeGeometry(0.17, 0.34, 8), mCloth, 0, 0.2, -0.18, -1.1);
    add(head, new THREE.TorusGeometry(0.19, 0.035, 6, 16), mCloth, 0, 0.0, 0.02, 0.35);
    add(head, new THREE.SphereGeometry(0.028, 8, 6), mDark, -0.06, 0.05, 0.165);
    add(head, new THREE.SphereGeometry(0.028, 8, 6), mDark, 0.06, 0.05, 0.165);
  } else if (headCfg === 'goblin') {
    add(head, new THREE.SphereGeometry(0.165, 14, 12).scale(1.0, 0.95, 1.05), mSkin, 0, 0.03, 0.02);
    add(head, new THREE.SphereGeometry(0.105, 10, 8).scale(1.15, 0.8, 1.1), mSkin, 0, -0.03, 0.1); // 주둥이
    // 뾰족 귀
    add(head, new THREE.ConeGeometry(0.07, 0.34, 6), mSkin, -0.24, 0.07, -0.02, 0, 0, PI / 2 + 0.25);
    add(head, new THREE.ConeGeometry(0.07, 0.34, 6), mSkin, 0.24, 0.07, -0.02, 0, 0, -PI / 2 - 0.25);
    add(head, new THREE.SphereGeometry(0.032, 8, 6), mat(0xffe066, { emissive: 0xffb020, emissiveIntensity: 1.2 }), -0.065, 0.06, 0.15);
    add(head, new THREE.SphereGeometry(0.032, 8, 6), mat(0xffe066, { emissive: 0xffb020, emissiveIntensity: 1.2 }), 0.065, 0.06, 0.15);
    add(head, new THREE.ConeGeometry(0.02, 0.05, 5), mat(0xffffff), -0.045, -0.03, 0.2, PI);
    add(head, new THREE.ConeGeometry(0.02, 0.05, 5), mat(0xffffff), 0.045, -0.03, 0.2, PI);
  } else if (headCfg === 'elder') {
    add(head, new THREE.SphereGeometry(0.17, 14, 12), mSkin, 0, 0.03, 0);
    add(head, new THREE.SphereGeometry(0.18, 12, 8, 0, PI * 2, 0, PI * 0.55), mat(0xd9d2c4, { roughness: 0.95 }), 0, 0.05, -0.02);
    add(head, new THREE.ConeGeometry(0.16, 0.46, 10), mat(0xe9edf2, { roughness: 0.95 }), 0, -0.22, 0.11, PI);
    add(head, new THREE.BoxGeometry(0.2, 0.04, 0.06), mat(0xe9edf2), 0, -0.04, 0.15);
    for (const sx of [-1, 1]) add(head, new THREE.SphereGeometry(0.025, 8, 6), mDark, sx * 0.06, 0.07, 0.155);
  } else if (headCfg === 'smith') {
    add(head, new THREE.SphereGeometry(0.17, 14, 12), mSkin, 0, 0.03, 0);
    add(head, new THREE.CylinderGeometry(0.175, 0.18, 0.07, 14), mat(0x3a2a1e), 0, 0.12, -0.01);
    add(head, new THREE.BoxGeometry(0.24, 0.45, 0.12), mat(0x4a2f1a), 0, -0.32, 0.13); // 수염
    for (const sx of [-1, 1]) add(head, new THREE.SphereGeometry(0.028, 8, 6), mDark, sx * 0.06, 0.05, 0.155);
    add(head, new THREE.BoxGeometry(0.1, 0.04, 0.05), mat(0x5a3520), 0, -0.02, 0.16);
  } else if (headCfg === 'merchant') {
    add(head, new THREE.SphereGeometry(0.16, 14, 12), mSkin, 0, 0.03, 0);
    add(head, new THREE.CylinderGeometry(0.24, 0.28, 0.05, 16), mSecondary, 0, 0.15, 0);
    add(head, new THREE.CylinderGeometry(0.12, 0.17, 0.17, 14), mSecondary, 0, 0.24, 0);
    add(head, new THREE.TorusGeometry(0.165, 0.025, 6, 16).rotateX(PI / 2), mTrim, 0, 0.16, 0);
    add(head, new THREE.ConeGeometry(0.1, 0.3, 8), mat(0x7a3b22), 0, -0.2, 0.08, PI);
    for (const sx of [-1, 1]) add(head, new THREE.SphereGeometry(0.025, 8, 6), mDark, sx * 0.06, 0.05, 0.15);
  } else if (headCfg === 'leader') {
    add(head, new THREE.SphereGeometry(0.175, 14, 12), mSkin, 0, 0.03, 0);
    add(head, new THREE.SphereGeometry(0.19, 14, 10).scale(1, 0.85, 1), mArmor, 0, 0.11, -0.01);
    add(head, new THREE.TorusGeometry(0.18, 0.03, 6, 18).rotateX(PI / 2), mTrim, 0, 0.14, 0);
    add(head, new THREE.BoxGeometry(0.05, 0.16, 0.2), mTrim, 0, 0.28, 0);
    add(head, new THREE.ConeGeometry(0.06, 0.32, 6), mat(0x2c55a0), 0, 0.36, -0.14, -0.5);
    for (const sx of [-1, 1]) add(head, new THREE.SphereGeometry(0.026, 8, 6), mDark, sx * 0.06, 0.05, 0.16);
  } else {
    add(head, new THREE.SphereGeometry(0.17, 14, 12), mSkin, 0, 0.03, 0);
    for (const sx of [-1, 1]) add(head, new THREE.SphereGeometry(0.025, 8, 6), mDark, sx * 0.06, 0.05, 0.16);
  }
  if (headCfg === 'helm' || headCfg === 'hood' || headCfg === 'goblin' || headCfg === 'skull' || C.kind === 'skeleton') {
    // 목 가리개 없음
  } else {
    add(torso, new THREE.CylinderGeometry(0.075, 0.09, 0.12, 8), mSkin, 0, 0.64, 0);
  }

  // ---- 팔 (양쪽) ----
  const makeArm = (sx) => {
    const shoulder = group(torso, sx * 0.34, 0.52, 0);
    const sleeveMat = C.kind === 'mage' ? mCloth : (C.kind === 'goblin' || C.kind === 'skeleton' || C.kind === 'smith') ? mSkin : mArmor;
    add(shoulder, new THREE.CapsuleGeometry(0.085, 0.2, 4, 10), sleeveMat, 0, -0.16, 0);
    const elbow = group(shoulder, 0, -0.32, 0);
    const foreMat = C.kind === 'archer' ? mLeather : sleeveMat;
    add(elbow, new THREE.CapsuleGeometry(0.075, 0.18, 4, 10), foreMat, 0, -0.15, 0);
    if (goldTrim && C.kind !== 'mage') add(elbow, new THREE.TorusGeometry(0.08, 0.022, 6, 12).rotateX(PI / 2), mTrim, 0, -0.29, 0);
    const hand = group(elbow, 0, -0.32, 0);
    add(hand, new THREE.SphereGeometry(0.078, 10, 8), C.kind === 'skeleton' ? mBone : (C.kind === 'knight' || C.kind === 'leader' ? mArmor : mLeather), 0, 0, 0);
    return { shoulder, elbow, hand };
  };
  const armL = makeArm(-1), armR = makeArm(1);
  armL.shoulder.rotation.z = 0.1; armR.shoulder.rotation.z = -0.1;

  // ---- 다리 ----
  const makeLeg = (sx) => {
    const hip = group(hips, sx * 0.13, -0.03, 0);
    const legMat = C.kind === 'mage' ? mCloth : (C.kind === 'archer' || C.kind === 'goblin') ? mLeather : (C.kind === 'skeleton' ? mBone : mArmor);
    add(hip, new THREE.CapsuleGeometry(0.1, 0.24, 4, 10), legMat, 0, -0.2, 0);
    const knee = group(hip, 0, -0.42, 0);
    add(knee, new THREE.CapsuleGeometry(0.085, 0.22, 4, 10), legMat, 0, -0.18, 0);
    if (C.kind === 'knight' || C.kind === 'leader') add(knee, new THREE.SphereGeometry(0.1, 10, 8).scale(1, 1.1, 1), mArmor, 0, 0, 0.04);
    add(knee, new THREE.BoxGeometry(0.17, 0.11, 0.32), C.kind === 'skeleton' ? mBone : mLeather, 0, -0.37, 0.07);
    return { hip, knee };
  };
  const legL = makeLeg(-1), legR = makeLeg(1);

  // ---- 망토 (흐르는 애니메이션) ----
  let cape = null; let capeBase = null;
  if (C.cape) {
    const w = C.capeW ?? 0.78, h = C.capeH ?? 1.08;
    const cg = new THREE.PlaneGeometry(w, h, 4, 9).translate(0, -h / 2, 0);
    {
      const pa = cg.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        const yy = pa.getY(i); const k = Math.min(1, Math.max(0, -yy / h));
        pa.setX(i, pa.getX(i) * (1 - 0.3 * k));
      }
      pa.needsUpdate = true; cg.computeVertexNormals();
    }
    const cm = mat(C.cape, { roughness: 0.9, double: true });
    cape = new THREE.Mesh(cg, cm);
    cape.position.set(0, 0.66, -0.17); cape.castShadow = true;
    torso.add(cape);
    capeBase = cg.attributes.position.array.slice();
    // 어깨 고정 클래스프
    add(torso, new THREE.SphereGeometry(0.07, 10, 8), mTrim, 0, 0.66, -0.16);
  }

  // ---- 무기 & 방패 ----
  let weapon = null; let shield = null; let bowObj = null;
  if (C.weapon === 'sword') {
    weapon = group(armR.hand, 0, -0.02, 0.02);
    const bladeM = mat(C.bladeColor ?? 0xe6ecf5, { metalness: 0.95, roughness: 0.18, emissive: C.bladeEmissive ?? 0x000000, emissiveIntensity: 0.6 });
    add(weapon, new THREE.BoxGeometry(0.085, 0.86, 0.024), bladeM, 0, 0.55, 0);
    add(weapon, new THREE.ConeGeometry(0.06, 0.16, 4), bladeM, 0, 1.05, 0, 0, PI / 4);
    add(weapon, new THREE.BoxGeometry(0.24, 0.055, 0.06), mTrim, 0, 0.14, 0);
    add(weapon, new THREE.CylinderGeometry(0.03, 0.034, 0.2, 8), mLeather, 0, 0.02, 0);
    add(weapon, new THREE.SphereGeometry(0.045, 8, 8), mTrim, 0, -0.09, 0);
  } else if (C.weapon === 'rusty') {
    weapon = group(armR.hand, 0, -0.02, 0.02);
    const rm = mat(0x8a7658, { metalness: 0.55, roughness: 0.75 });
    add(weapon, new THREE.BoxGeometry(0.08, 0.8, 0.026), rm, 0, 0.5, 0);
    add(weapon, new THREE.BoxGeometry(0.22, 0.05, 0.06), rm, 0, 0.13, 0);
    add(weapon, new THREE.CylinderGeometry(0.03, 0.03, 0.18, 6), mLeather, 0, 0.01, 0);
    add(weapon, new THREE.ConeGeometry(0.055, 0.12, 3), rm, 0.07, 0.94, 0, 0, 0, -0.3);
  } else if (C.weapon === 'staff') {
    weapon = group(armR.hand, 0, 0, 0.03);
    const woodM = mat(0x4a3626, { roughness: 0.8 });
    add(weapon, new THREE.CylinderGeometry(0.035, 0.045, 1.75, 8), woodM, 0, 0.35, 0);
    add(weapon, new THREE.TorusGeometry(0.07, 0.022, 6, 10).rotateX(PI / 2), mTrim, 0, 0.9, 0);
    add(weapon, new THREE.TorusGeometry(0.07, 0.022, 6, 10).rotateX(PI / 2), mTrim, 0, 1.12, 0);
    for (const sx of [-1, 1]) add(weapon, new THREE.ConeGeometry(0.04, 0.24, 5), mTrim, sx * 0.1, 1.3, 0, 0, 0, sx * -0.7);
    const crystal = add(weapon, new THREE.OctahedronGeometry(0.13, 0), mat(C.crystal ?? 0x7fe3ff, { emissive: C.crystal ?? 0x4fc8ff, emissiveIntensity: 2.2, roughness: 0.1, metalness: 0.2 }), 0, 1.36, 0);
    crystal.scale.y = 1.5; crystal.name = 'staffCrystal';
    const halo = add(weapon, new THREE.SphereGeometry(0.07, 8, 6), mat(0xffffff, { emissive: C.crystal ?? 0x6fd8ff, emissiveIntensity: 2.5, transparent: true, opacity: 0.75 }), 0, 1.36, 0);
    halo.castShadow = false;
  } else if (C.weapon === 'hammer') {
    weapon = group(armR.hand, 0, -0.02, 0.02);
    add(weapon, new THREE.CylinderGeometry(0.04, 0.045, 0.85, 8), mLeather, 0, 0.35, 0);
    add(weapon, new THREE.BoxGeometry(0.34, 0.2, 0.2), mat(0x6a7078, { metalness: 0.85, roughness: 0.4 }), 0, 0.78, 0);
  } else if (C.weapon === 'club') {
    weapon = group(armR.hand, 0, -0.02, 0.02);
    add(weapon, new THREE.CylinderGeometry(0.05, 0.11, 0.7, 7), mat(0x5a4028, { roughness: 0.9 }), 0, 0.3, 0);
    add(weapon, new THREE.SphereGeometry(0.13, 8, 6), mat(0x4a3320, { roughness: 0.9 }), 0, 0.66, 0);
  }
  if (C.weapon === 'bow') {
    bowObj = group(armL.hand, 0, 0, 0.02);
    const wm = mat(0x6e4a2a, { roughness: 0.7 });
    const arc = add(bowObj, new THREE.TorusGeometry(0.5, 0.028, 6, 20, PI * 1.15), wm, 0, 0, 0, 0, 0, -PI * 0.575);
    const grip = add(bowObj, new THREE.CylinderGeometry(0.04, 0.04, 0.18, 8), mLeather, 0.5, 0, 0);
    // 활시위
    const ey = 0.5 * sin(PI * 0.575), ex = 0.5 * cos(PI * 0.575);
    add(bowObj, new THREE.CylinderGeometry(0.009, 0.009, ey * 2, 4), mat(0xe8e8e8, { emissive: 0x888888, emissiveIntensity: 0.3 }), ex, 0, 0);
    bowObj.rotation.y = -PI / 2;
  }
  if (C.shield) {
    shield = group(armL.elbow, -0.02, -0.22, 0.05);
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.55); shape.quadraticCurveTo(0.36, 0.42, 0.36, 0.1); shape.quadraticCurveTo(0.34, -0.36, 0, -0.66);
    shape.quadraticCurveTo(-0.34, -0.36, -0.36, 0.1); shape.quadraticCurveTo(-0.36, 0.42, 0, 0.55);
    const sg = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
    if (C.shieldType === 'round') {
      add(shield, new THREE.CylinderGeometry(0.34, 0.34, 0.07, 16).rotateX(PI / 2), mat(0x6a4a30, { roughness: 0.85 }), 0, 0, 0);
      add(shield, new THREE.TorusGeometry(0.34, 0.035, 6, 18), mat(0x8a7a5a, { metalness: 0.6, roughness: 0.6 }), 0, 0, 0.02);
      add(shield, new THREE.SphereGeometry(0.09, 8, 6), mTrim, 0, 0, 0.05);
    } else {
      add(shield, sg, mat(C.shieldColor ?? C.primary, { metalness: 0.4, roughness: 0.45 }), 0, 0, -0.03);
      add(shield, new THREE.BoxGeometry(0.035, 0.9, 0.1), mTrim, 0, 0, 0);
      add(shield, new THREE.BoxGeometry(0.62, 0.035, 0.1), mTrim, 0, 0.16, 0);
      add(shield, new THREE.SphereGeometry(0.1, 10, 8), mTrim, 0, 0.1, 0.05);
    }
    shield.rotation.y = PI / 2; shield.rotation.z = 0.05;
  }
  // 화살통 (궁수)
  if (C.quiver) {
    const q = group(torso, 0.16, 0.35, -0.22);
    q.rotation.z = 0.35; q.rotation.x = -0.15;
    add(q, new THREE.CylinderGeometry(0.075, 0.065, 0.62, 8), mLeather, 0, 0.05, 0);
    add(q, new THREE.TorusGeometry(0.075, 0.018, 6, 10).rotateX(PI / 2), mTrim, 0, 0.3, 0);
    for (let i = 0; i < 4; i++) {
      const fx = (i - 1.5) * 0.03, fz = (i % 2) * 0.04 - 0.02;
      add(q, new THREE.CylinderGeometry(0.008, 0.008, 0.3, 4), mLeather, fx, 0.42, fz);
      add(q, new THREE.BoxGeometry(0.05, 0.1, 0.012), mat(i % 2 ? 0xe9e4d2 : 0xb8292b), fx, 0.56, fz);
    }
  }
  // 사슬/폐허의 눈 발광 (드래곤 etc.) 없음

  root.scale.setScalar(C.scale ?? 0.94);
  const rig = {
    root, body, hips, torso, head, neck, armL, armR, legL, legR, cape, capeBase, weapon, shield, bowObj, cfg: C,
    materials: mFlash, kind: C.kind,
    baseHipsY: 0.92,
  };
  root.userData.rig = rig;
  return rig;
}

// 인간형 애니메이션 — anim: {t, move(0..1), grounded, attack(0..1|-1), attackKind, combo, dodge(0..1|-1), cast(0..1|-1), hit(0..1|-1), block(bool), dead(0..1)}
export function animateHumanoid(rig, a) {
  const { armL, armR, legL, legR, torso, hips, head, body, cape, capeBase } = rig;
  const t = a.t || 0;
  const mv = a.move || 0;
  const breathe = sin(t * 1.7) * 0.012;
  // 기본 자세 초기화
  hips.position.y = rig.baseHipsY; hips.rotation.set(0, 0, 0); body.rotation.set(0, 0, 0); body.position.set(0, 0, 0);
  torso.rotation.set(0.03 + breathe, 0, 0); head.rotation.set(0, 0, 0);
  armL.shoulder.rotation.set(0.05, 0, 0.1 + breathe); armL.elbow.rotation.set(-0.15, 0, 0);
  armR.shoulder.rotation.set(0.05, 0, -0.1 - breathe); armR.elbow.rotation.set(-0.15, 0, 0);
  legL.hip.rotation.set(0, 0, 0); legR.hip.rotation.set(0, 0, 0); legL.knee.rotation.set(0, 0, 0); legR.knee.rotation.set(0, 0, 0);
  if (rig.kind === 'goblin') { torso.rotation.x = 0.22; armL.shoulder.rotation.x = 0.25; armR.shoulder.rotation.x = 0.2; }
  if (rig.kind === 'skeleton') { armL.shoulder.rotation.z = 0.22; armR.shoulder.rotation.z = -0.22; }
  if (rig.kind === 'mage') { armL.shoulder.rotation.z = 0.22; armR.shoulder.rotation.z = -0.25; }

  let armRRotX = null, armRRotY = 0, armRRotZ = null, armLRotX = null;
  if (mv > 0.02) {
    const ph = t * (7.5 + mv * 5.5);
    const s = sin(ph), c = cos(ph);
    const amp = 0.5 + mv * 0.45;
    legL.hip.rotation.x = s * amp; legR.hip.rotation.x = -s * amp;
    legL.knee.rotation.x = -max(0, -sin(ph - 0.5)) * 1.15 - 0.08;
    legR.knee.rotation.x = -max(0, sin(ph + 0.5)) * 1.15 - 0.08;
    hips.position.y = rig.baseHipsY + abs(c) * 0.05 * mv - 0.02 * mv;
    torso.rotation.x = 0.06 + 0.16 * mv; torso.rotation.y = s * 0.1; torso.rotation.z = c * 0.04;
    armL.shoulder.rotation.x = -s * 0.75 * amp; armL.elbow.rotation.x = -0.35 - 0.3 * max(0, -s);
    if (rig.cfg.weapon === 'bow' || rig.cfg.weapon === 'staff') { armR.shoulder.rotation.x = -0.55 - s * 0.18; armR.elbow.rotation.x = -0.75; armR.shoulder.rotation.z = -0.2; }
    else { armR.shoulder.rotation.x = -0.25 + s * 0.32 * amp; armR.elbow.rotation.x = -0.45 - 0.25 * max(0, s); }
    if (rig.cfg.shield) { armL.shoulder.rotation.x = -0.85 - s * 0.12; armL.shoulder.rotation.y = 0.35; armL.elbow.rotation.x = -1.15; }
    head.rotation.x = -0.06 * mv;
  } else if (rig.cfg.idleGuard) {
    // NPC 대기 자세 (방패/무기 든 자세)
    armR.shoulder.rotation.x = -0.2; armR.elbow.rotation.x = -0.35; armL.shoulder.rotation.x = -0.1;
  }
  // 점프
  if (!a.grounded) {
    legL.hip.rotation.x = 0.45; legL.knee.rotation.x = -0.85; legR.hip.rotation.x = -0.15; legR.knee.rotation.x = -0.55;
    armL.shoulder.rotation.x = -0.5; armL.shoulder.rotation.z = 0.55; armR.shoulder.rotation.x = -0.55; armR.shoulder.rotation.z = -0.5;
    torso.rotation.x = 0.1;
  }
  // 회피 구르기
  if (a.dodge >= 0) {
    const p = a.dodge;
    body.rotation.x = -p * PI * 2;
    hips.position.y = rig.baseHipsY - sin(p * PI) * 0.38;
    legL.hip.rotation.x = 1.1; legL.knee.rotation.x = -1.7; legR.hip.rotation.x = 1.1; legR.knee.rotation.x = -1.7;
    armL.shoulder.rotation.x = 0.9; armR.shoulder.rotation.x = 0.9; armL.elbow.rotation.x = -0.6; armR.elbow.rotation.x = -0.6;
    torso.rotation.x = 0.45;
  }
  // 공격 모션
  if (a.attack >= 0) {
    const p = a.attack;
    const kind = a.attackKind || 'slash';
    if (kind === 'slash' || kind === 'thrust' || kind === 'slam') {
      const dir = (a.combo || 0) % 2 === 0 ? 1 : -1;
      let wind, strike, rec;
      if (p < 0.28) { const k = p / 0.28; wind = k; strike = 0; rec = 0; }
      else if (p < 0.58) { const k = (p - 0.28) / 0.3; wind = 1 - k; strike = k; rec = 0; }
      else { const k = (p - 0.58) / 0.42; wind = 0; strike = 1 - k; rec = k; }
      if (kind === 'slam') {
        armR.shoulder.rotation.x = -0.2 + wind * -2.5 + strike * 3.0; armR.shoulder.rotation.z = -0.15;
        armR.elbow.rotation.x = -0.3 - wind * 0.4; torso.rotation.x = 0.05 + wind * -0.25 + strike * 0.55;
        armL.shoulder.rotation.x = -0.1 + wind * -2.2 + strike * 2.6; armL.elbow.rotation.x = -0.3;
        legL.hip.rotation.x = wind * -0.25 + strike * 0.45; legR.hip.rotation.x = -legL.hip.rotation.x * 0.8; legL.knee.rotation.x = -0.3; legR.knee.rotation.x = -0.25;
      } else if (kind === 'thrust') {
        armR.shoulder.rotation.x = -1.55 + wind * 0.5 - strike * 0.1; armR.shoulder.rotation.y = -0.15;
        armR.elbow.rotation.x = -0.9 + strike * 0.85; torso.rotation.x = 0.1 + strike * 0.22; torso.rotation.y = -0.35 * dir + strike * 0.15 * dir;
        legL.hip.rotation.x = -0.3 + strike * 0.5; legR.hip.rotation.x = 0.35 - strike * 0.5; legR.knee.rotation.x = -0.3;
        armL.shoulder.rotation.x = -0.4; armL.shoulder.rotation.z = 0.5; armL.elbow.rotation.x = -1.2;
      } else {
        armR.shoulder.rotation.x = -0.4 - wind * 1.9 + strike * 2.5;
        armR.shoulder.rotation.z = -0.25 - wind * 0.7 * dir + strike * 0.85 * dir;
        armR.shoulder.rotation.y = -0.3 * dir;
        armR.elbow.rotation.x = -0.35 - wind * 0.5 + strike * 0.4;
        torso.rotation.y = (-0.55 * wind + 0.7 * strike) * dir;
        torso.rotation.x = 0.08 + strike * 0.18;
        armL.shoulder.rotation.x = a.block ? -1.3 : -0.3 - strike * 0.3;
        armL.shoulder.rotation.z = 0.4; armL.elbow.rotation.x = a.block ? -1.3 : -0.5;
        const lunge = kind === 'slash' ? strike * 0.35 : 0;
        legL.hip.rotation.x = -0.25 + lunge; legR.hip.rotation.x = 0.28 - lunge; legR.knee.rotation.x = -0.3 - lunge;
      }
    } else if (kind === 'cast') {
      const p2 = a.attack; const k = p2 < 0.45 ? p2 / 0.45 : 1;
      armR.shoulder.rotation.x = -0.6 - k * 1.1; armR.shoulder.rotation.z = -0.15; armR.elbow.rotation.x = -0.5;
      armL.shoulder.rotation.x = -0.4 - k * 0.7; armL.shoulder.rotation.z = 0.35; armL.elbow.rotation.x = -0.8;
      torso.rotation.x = -0.08 * k + 0.15 * p2; head.rotation.x = -0.12 * k;
      hips.position.y = rig.baseHipsY + sin(p2 * PI) * 0.05;
    } else if (kind === 'shoot') {
      armL.shoulder.rotation.x = -1.5; armL.shoulder.rotation.y = 0.18; armL.shoulder.rotation.z = 0.05; armL.elbow.rotation.x = -0.12;
      const draw = p < 0.4 ? p / 0.4 : p < 0.55 ? 1 : max(0, 1 - (p - 0.55) / 0.45);
      armR.shoulder.rotation.x = -1.35; armR.shoulder.rotation.y = -0.55; armR.shoulder.rotation.z = -0.2; armR.elbow.rotation.x = -0.5 - draw * 1.0;
      torso.rotation.y = 0.38; torso.rotation.x = 0.02; head.rotation.y = -0.3;
      legL.hip.rotation.x = -0.18; legR.hip.rotation.x = 0.22; legR.knee.rotation.x = -0.12;
    }
  }
  // 시전/집중 (스킬)
  if (a.cast >= 0) {
    const p = a.cast;
    armR.shoulder.rotation.x = -1.5 - sin(p * PI) * 0.5; armR.elbow.rotation.x = -0.35;
    armL.shoulder.rotation.x = -1.1 - sin(p * PI) * 0.4; armL.shoulder.rotation.z = 0.38; armL.elbow.rotation.x = -0.5;
    torso.rotation.x = -0.14; head.rotation.x = -0.2; hips.position.y = rig.baseHipsY + sin(p * PI) * 0.06;
  }
  // 방어
  if (a.block && a.attack < 0) {
    armL.shoulder.rotation.x = -1.3; armL.shoulder.rotation.z = 0.45; armL.elbow.rotation.x = -1.25;
    armR.shoulder.rotation.x = -0.55; armR.elbow.rotation.x = -1.2; torso.rotation.x = 0.16; hips.position.y = rig.baseHipsY - 0.04;
    legL.hip.rotation.x = -0.2; legL.knee.rotation.x = -0.25; legR.hip.rotation.x = 0.2; legR.knee.rotation.x = -0.2;
  }
  // 피격
  if (a.hit >= 0) {
    const k = sin(a.hit * PI);
    torso.rotation.x = -0.35 * k; head.rotation.x = -0.3 * k; armL.shoulder.rotation.x += -0.3 * k; armR.shoulder.rotation.x += -0.3 * k;
    armL.shoulder.rotation.z += 0.35 * k; armR.shoulder.rotation.z += -0.35 * k;
  }
  // 죽음
  if (a.dead >= 0) {
    const k = min(1, a.dead);
    body.rotation.x = k * PI * 0.48;
    hips.position.y = rig.baseHipsY - k * 0.1;
  }
  // 망토 물결
  if (cape && capeBase) {
    const attr = cape.geometry.attributes.position; const arr = attr.array;
    const flow = 0.12 + mv * 0.42;
    const capeH = rig.capeH || 1.1;
    for (let i = 0; i < attr.count; i++) {
      const bx = capeBase[i * 3], by = capeBase[i * 3 + 1];
      const k = max(0, -by / capeH);
      arr[i * 3] = bx + sin(t * 2.2 + by * 2.4) * 0.05 * k;
      arr[i * 3 + 2] = capeBase[i * 3 + 2] - k * mv * 0.32 + sin(t * 3.1 + by * 3.2 + bx * 1.5) * flow * k * 0.45;
      arr[i * 3 + 1] = by + k * mv * 0.06;
    }
    attr.needsUpdate = true;
  }
  // 피격 플래시
  const flash = a.flash ?? 0;
  if (flash > 0.01) {
    for (const k in rig.materials) {
      const m = rig.materials[k]; if (!m.emissive) continue;
      if (!m.userData._baseEmissive) m.userData._baseEmissive = m.emissive.getHex();
      m.emissive.setHex(0xff3020); m.emissiveIntensity = flash * 1.6;
    }
  } else if (rig._wasFlash) {
    for (const k in rig.materials) { const m = rig.materials[k]; if (m.userData._baseEmissive !== undefined) { m.emissive.setHex(m.userData._baseEmissive); } }
  }
  rig._wasFlash = flash > 0.01;
}

// 플레이어 리그 (클래스별)
export function createPlayerRig(cls) {
  if (cls === 'knight') {
    return createHumanoid({ kind: 'knight', primary: 0xc6d1e4, secondary: 0x2a55a8, cloth: 0x2a55a8, trim: 0xe8b84c, skin: 0xf2c19c, hair: 0x8a5a2a, cape: 0xb3202a, capeW: 0.62, capeH: 0.68, headgear: 'helm', weapon: 'sword', shield: true, shieldColor: 0x2a55a8, shieldType: 'kite', scale: 1.0 });
  }
  if (cls === 'mage') {
    return createHumanoid({ kind: 'mage', primary: 0x2f46b8, secondary: 0x1a2770, cloth: 0x334dc9, trim: 0xe6c15a, skin: 0xf2c19c, hair: 0xd9def5, cape: 0x4a3bb8, capeW: 0.58, capeH: 0.68, headgear: 'hat', weapon: 'staff', crystal: 0x7fe3ff, scale: 1.0 });
  }
  return createHumanoid({ kind: 'archer', primary: 0x2f7a4d, secondary: 0x1f5236, cloth: 0x2f844f, trim: 0xe2b54a, skin: 0xf2c19c, hair: 0x6b4526, cape: 0x2f8a56, capeW: 0.56, capeH: 0.58, headgear: 'hood', weapon: 'bow', quiver: true, scale: 1.0 });
}

export function createNpcRig(look) {
  switch (look) {
    case 'elder': return createHumanoid({ kind: 'elder', robe: true, primary: 0x6b4f34, secondary: 0x4a3624, cloth: 0x7a5a3c, trim: 0xc9a45a, skin: 0xf0bd98, hair: 0xf1f3f6, headgear: 'elder', weapon: 'staff', crystal: 0xffd27a, cape: 0x5a4128, capeW: 0.58, capeH: 0.62, scale: 1.0 });
    case 'smith': return createHumanoid({ kind: 'smith', primary: 0x6b5138, secondary: 0x3a2a1c, cloth: 0x4f3b28, trim: 0x9a8a70, skin: 0xd99568, hair: 0x4a3120, headgear: 'smith', weapon: 'hammer', scale: 1.04 });
    case 'merchant': return createHumanoid({ kind: 'merchant', robe: true, primary: 0x7b3f8f, secondary: 0x4c2460, cloth: 0x8a4aa0, trim: 0xe6c15a, skin: 0xf2c19c, hair: 0x5a3a24, headgear: 'merchant', scale: 0.98 });
    case 'leader': return createHumanoid({ kind: 'leader', primary: 0x3b5f8f, secondary: 0x1f3554, cloth: 0x2f4a6e, trim: 0xe8b84c, skin: 0xf2c19c, hair: 0x3a2a20, headgear: 'leader', weapon: 'sword', shield: true, shieldColor: 0x2f4a6e, shieldType: 'kite', cape: 0x1f3554, capeW: 0.6, capeH: 0.7, scale: 1.02, idleGuard: true });
    default: return createHumanoid({ kind: 'npc', headgear: 'none' });
  }
}

// ---------------------------------------------------------------------------
// 몬스터
// ---------------------------------------------------------------------------
export function createMonster(type) {
  switch (type) {
    case 'slime': return createSlime();
    case 'goblin': return createGoblinRig();
    case 'skeleton': return createSkeletonRig();
    case 'golem': return createGolem();
    case 'dragon': return createDragon();
    default: return createSlime();
  }
}

function createSlime() {
  const root = new THREE.Group();
  const bodyG = group(root);
  const jelly = mat(0x4fe07a, { roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.78, emissive: 0x1f8a44, emissiveIntensity: 0.55 });
  const body = add(bodyG, new THREE.SphereGeometry(0.72, 20, 16), jelly, 0, 0.62, 0);
  body.scale.set(1.05, 0.85, 1.05);
  const core = add(bodyG, new THREE.SphereGeometry(0.34, 12, 10), mat(0x9dffb0, { emissive: 0x6dff9a, emissiveIntensity: 1.4, roughness: 0.3, transparent: true, opacity: 0.85 }), 0, 0.58, 0);
  const eyeM = mat(0x0a1410, { roughness: 0.2 });
  for (const sx of [-1, 1]) {
    const eye = add(bodyG, new THREE.SphereGeometry(0.11, 10, 8), eyeM, sx * 0.25, 0.75, 0.58);
    add(eye, new THREE.SphereGeometry(0.04, 6, 5), mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.6 }), sx * -0.03, 0.04, 0.08);
    add(bodyG, new THREE.SphereGeometry(0.06, 8, 6), mat(0xff7fa0, { emissive: 0xff4a7a, emissiveIntensity: 0.4 }), sx * 0.48, 0.55, 0.42);
  }
  // 꼭대기 잎
  add(bodyG, new THREE.ConeGeometry(0.12, 0.32, 6), mat(0x2f9a4a), 0.1, 1.28, 0, 0.2, 0, -0.4);
  // 물방울 방울들
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7;
    add(bodyG, new THREE.SphereGeometry(0.1 + i * 0.02, 8, 6), jelly, cos(a) * 0.7, 0.25, sin(a) * 0.7).castShadow = false;
  }
  return { root, bodyG, body, core, kind: 'slime' };
}
export function animateSlime(rig, a) {
  const t = a.t || 0;
  const hop = abs(sin(t * (a.move > 0.1 ? 6.5 : 2.4)));
  const sq = 1 - hop * 0.14 + (a.attack >= 0 ? sin(a.attack * PI) * 0.22 : 0);
  rig.bodyG.scale.set(1 + (1 - sq) * 0.7, sq, 1 + (1 - sq) * 0.7);
  rig.bodyG.position.y = hop * 0.35 * (a.move > 0.1 ? 1 : 0.4) + (a.attack >= 0 ? sin(a.attack * PI) * 0.7 : 0);
  rig.body.rotation.y = sin(t * 1.2) * 0.15;
  rig.core.scale.setScalar(1 + sin(t * 3) * 0.06);
  if (a.flash > 0) { rig.body.material.emissive.setHex(0xffffff); rig.body.material.emissiveIntensity = 0.5 + a.flash * 2.4; }
  else { rig.body.material.emissive.setHex(0x1f8a44); rig.body.material.emissiveIntensity = 0.55; }
  if (a.dead >= 0) { const k = min(1, a.dead); rig.bodyG.scale.set(1 + k * 0.9, max(0.05, 1 - k), 1 + k * 0.9); rig.root.position.y = -k * 0.2; }
}

function createGoblinRig() {
  const rig = createHumanoid({ kind: 'goblin', primary: 0x6a8f3a, secondary: 0x4a3a22, cloth: 0x5a4428, trim: 0x8a7a50, skin: 0x74c254, hair: 0x3a5a2a, headgear: 'goblin', weapon: 'club', scale: 0.82 });
  return { ...rig, kind: 'goblin' };
}
function createSkeletonRig() {
  const rig = createHumanoid({ kind: 'skeleton', primary: 0xd8d2c0, secondary: 0x3a3a44, trim: 0x9a8a60, headgear: 'skull', weapon: 'rusty', shield: true, shieldType: 'round', scale: 1.02 });
  return { ...rig, kind: 'skeleton' };
}

function createGolem() {
  const root = new THREE.Group(); const bodyG = group(root); const torso = group(bodyG, 0, 1.55, 0);
  const rockM = mat(0x8d8a84, { roughness: 0.95, flat: true, metalness: 0.05 });
  const rockD = mat(0x6f6c68, { roughness: 0.95, flat: true });
  const runeM = mat(0xff9a3c, { emissive: 0xff6a1a, emissiveIntensity: 2.0, roughness: 0.4 });
  add(torso, new THREE.DodecahedronGeometry(0.95, 0), rockM, 0, 0.25, 0).scale.set(1.25, 1.05, 0.9);
  add(torso, new THREE.TorusGeometry(0.72, 0.075, 6, 16).rotateX(PI / 2), runeM, 0, 0.3, 0).castShadow = false;
  add(torso, new THREE.TorusGeometry(0.55, 0.06, 6, 14), runeM, 0, 0.35, 0.48, 0.3).castShadow = false;
  // 머리
  const head = group(torso, 0, 1.28, 0.12);
  add(head, new THREE.DodecahedronGeometry(0.42, 0), rockM, 0, 0.1, 0).scale.set(1.0, 0.9, 0.95);
  add(head, new THREE.BoxGeometry(0.5, 0.09, 0.12), rockD, 0, 0.16, 0.36);
  for (const sx of [-1, 1]) add(head, new THREE.SphereGeometry(0.085, 8, 6), runeM, sx * 0.17, 0.1, 0.36).castShadow = false;
  // 어깨 바위
  const makeArm = (sx) => {
    const sh = group(torso, sx * 1.18, 0.72, 0);
    add(sh, new THREE.DodecahedronGeometry(0.56, 0), rockD, 0, 0, 0).scale.set(1.05, 0.9, 1.0);
    add(sh, new THREE.TorusGeometry(0.36, 0.05, 6, 12), runeM, 0, -0.15, 0.3, 0.4).castShadow = false;
    add(sh, new THREE.CapsuleGeometry(0.3, 0.7, 4, 7), rockM, 0, -0.72, 0);
    const el = group(sh, 0, -1.35, 0);
    add(el, new THREE.DodecahedronGeometry(0.36, 0), rockD, 0, -0.35, 0.05);
    add(el, new THREE.CapsuleGeometry(0.34, 0.45, 4, 7), rockM, 0, -0.8, 0.05);
    add(el, new THREE.TorusGeometry(0.32, 0.05, 6, 12).rotateX(PI / 2), runeM, 0, -0.55, 0.05).castShadow = false;
    return { sh, el };
  };
  const armL = makeArm(-1), armR = makeArm(1);
  const makeLeg = (sx) => {
    const hip = group(bodyG, sx * 0.5, 1.2, 0);
    add(hip, new THREE.CapsuleGeometry(0.34, 0.5, 4, 7), rockM, 0, -0.35, 0);
    add(hip, new THREE.DodecahedronGeometry(0.4, 0), rockD, 0, -0.95, 0.05).scale.set(1.1, 0.7, 1.3);
    return hip;
  };
  const legL = makeLeg(-1), legR = makeLeg(1);
  return { root, bodyG, torso, head, armL, armR, legL, legR, kind: 'golem', runeM, rockM, rockD };
}
export function animateGolem(rig, a) {
  const t = a.t || 0; const mv = a.move || 0;
  rig.torso.position.y = 1.55 + sin(t * 1.4) * 0.04;
  rig.torso.rotation.set(0.06, 0, 0);
  rig.armL.sh.rotation.set(0.05 + sin(t * 1.2) * 0.04, 0, 0.14); rig.armR.sh.rotation.set(0.05 + sin(t * 1.2 + 1) * 0.04, 0, -0.14);
  rig.armL.el.rotation.x = -0.25; rig.armR.el.rotation.x = -0.25;
  rig.legL.rotation.x = 0; rig.legR.rotation.x = 0;
  if (mv > 0.02) {
    const ph = t * 3.4; const s = sin(ph);
    rig.legL.rotation.x = s * 0.5; rig.legR.rotation.x = -s * 0.5;
    rig.armL.sh.rotation.x = -s * 0.45; rig.armR.sh.rotation.x = s * 0.45;
    rig.torso.rotation.z = s * 0.07; rig.torso.rotation.x = 0.14; rig.torso.position.y = 1.55 + abs(cos(ph)) * 0.08;
  }
  if (a.attack >= 0) {
    const p = a.attack;
    const wind = p < 0.55 ? p / 0.55 : 1 - (p - 0.55) / 0.45;
    const slam = p < 0.55 ? 0 : (p - 0.55) / 0.45;
    const up = p < 0.55 ? p / 0.55 : 0;
    rig.armL.sh.rotation.x = -0.2 - up * 2.4 + slam * 2.6; rig.armR.sh.rotation.x = -0.2 - up * 2.4 + slam * 2.6;
    rig.armL.sh.rotation.z = 0.14 + up * 0.2; rig.armR.sh.rotation.z = -0.14 - up * 0.2;
    rig.armL.el.rotation.x = -0.25 - up * 0.3; rig.armR.el.rotation.x = -0.25 - up * 0.3;
    rig.torso.rotation.x = 0.06 - up * 0.3 + slam * 0.55;
    rig.bodyG.position.y = up * 0.15 - slam * 0.1;
  } else rig.bodyG.position.y = 0;
  if (a.flash > 0) { rig.rockM.emissive.setHex(0xff3020); rig.rockM.emissiveIntensity = a.flash * 1.5; rig.rockD.emissive.setHex(0xff3020); rig.rockD.emissiveIntensity = a.flash * 1.5; }
  else { rig.rockM.emissive.setHex(0); rig.rockM.emissiveIntensity = 1; rig.rockD.emissive.setHex(0); rig.rockD.emissiveIntensity = 1; }
  if (a.dead >= 0) { const k = min(1, a.dead); rig.bodyG.rotation.x = k * 1.2; rig.bodyG.position.y = -k * 0.5; rig.runeM.emissiveIntensity = 2 * (1 - k); }
}

// ---------------------------------------------------------------------------
// 🔥 거대 화염 드래곤 이그니스
// ---------------------------------------------------------------------------
function createDragon() {
  const root = new THREE.Group();
  const bodyG = group(root);
  const scaleM = mat(0x7d1f16, { roughness: 0.62, metalness: 0.15, flat: true, emissive: 0x3a0a04, emissiveIntensity: 0.55 });
  const scaleD = mat(0x4a120e, { roughness: 0.7, flat: true, emissive: 0x2a0602, emissiveIntensity: 0.4 });
  const bellyM = mat(0xd98a3a, { roughness: 0.6, flat: true, emissive: 0x5a2a08, emissiveIntensity: 0.5 });
  const hornM = mat(0x2a1c18, { roughness: 0.5, metalness: 0.3 });
  const glowM = mat(0xffb347, { emissive: 0xff7a1a, emissiveIntensity: 2.6, roughness: 0.3 });
  const eyeM = mat(0xfff07a, { emissive: 0xffc020, emissiveIntensity: 3.2, roughness: 0.2 });
  const memM = mat(0x8a2216, { roughness: 0.72, flat: true, double: true, emissive: 0x5a1208, emissiveIntensity: 0.7 });

  // 몸통 중심 (높이 3.4)
  const body = group(bodyG, 0, 3.4, 0);
  add(body, new THREE.IcosahedronGeometry(1.75, 1), scaleM, 0, 0.2, -0.4).scale.set(1.25, 1.02, 2.05);
  add(body, new THREE.IcosahedronGeometry(1.25, 1), bellyM, 0, -0.55, 0.3).scale.set(0.95, 0.62, 1.7);
  // 등 가시
  for (let i = 0; i < 7; i++) {
    const z = 2.0 - i * 0.72;
    add(body, new THREE.ConeGeometry(0.24 - i * 0.015, 0.85 + (i % 2) * 0.2, 5), hornM, 0, 1.55 - i * 0.04, z, -0.25);
  }
  // 가슴 발광 코어
  const core = add(body, new THREE.SphereGeometry(0.55, 12, 10), glowM, 0, -0.1, 1.5); core.castShadow = false;

  // ---- 목 & 머리 ----
  const neck = group(body, 0, 0.55, 2.3);
  const neckSegs = [];
  let np = neck;
  for (let i = 0; i < 4; i++) {
    const sg = group(np, 0, 0.28, 0.75);
    add(sg, new THREE.CapsuleGeometry(0.72 - i * 0.09, 0.55, 5, 9), scaleM, 0, 0, 0, PI / 2);
    add(sg, new THREE.TorusGeometry(0.5 - i * 0.06, 0.09, 6, 12).rotateY(PI / 2), bellyM, 0, -0.5, 0, PI / 2);
    add(sg, new THREE.ConeGeometry(0.18, 0.6, 5), hornM, 0, 0.7 - i * 0.07, 0, -0.4);
    neckSegs.push(sg); np = sg;
  }
  const head = group(np, 0, 0.35, 0.85);
  // 두개골
  add(head, new THREE.IcosahedronGeometry(0.78, 1), scaleM, 0, 0.05, 0.1).scale.set(1.0, 0.86, 1.15);
  add(head, new THREE.BoxGeometry(0.86, 0.5, 1.45), scaleM, 0, -0.02, 0.95);
  add(head, new THREE.SphereGeometry(0.42, 10, 8).scale(1.0, 0.55, 1.4), scaleD, 0, 0.24, 0.85); // 콧등
  // 뿔 2쌍
  for (const sx of [-1, 1]) {
    add(head, new THREE.ConeGeometry(0.19, 1.9, 7), hornM, sx * 0.45, 0.62, -0.3, -0.95, 0, sx * -0.35);
    add(head, new THREE.ConeGeometry(0.11, 0.95, 6), hornM, sx * 0.55, 0.28, -0.62, -1.25, 0, sx * -0.55);
    // 눈
    add(head, new THREE.SphereGeometry(0.14, 10, 8), eyeM, sx * 0.5, 0.2, 0.62).castShadow = false;
    add(head, new THREE.BoxGeometry(0.34, 0.1, 0.24), hornM, sx * 0.48, 0.4, 0.62, 0, 0, sx * 0.3);
    // 콧구멍 불씨
    add(head, new THREE.SphereGeometry(0.08, 6, 6), glowM, sx * 0.2, 0.08, 1.62).castShadow = false;
  }
  // 아래턱 (회전 피벗)
  const jaw = group(head, 0, -0.28, 0.35);
  add(jaw, new THREE.BoxGeometry(0.78, 0.26, 1.35), scaleD, 0, -0.12, 0.62);
  add(jaw, new THREE.SphereGeometry(0.36, 10, 8).scale(1, 0.5, 1.3), bellyM, 0, -0.26, 0.65);
  for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) add(jaw, new THREE.ConeGeometry(0.06, 0.24, 5), mat(0xf2ead6), sx * (0.3 - i * 0.02), 0.0, 0.2 + i * 0.3);
  for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) add(head, new THREE.ConeGeometry(0.06, 0.26, 5), mat(0xf2ead6), sx * (0.32 - i * 0.02), -0.2, 0.42 + i * 0.32, PI);
  // 입속 불빛
  const mawGlow = add(head, new THREE.SphereGeometry(0.3, 10, 8), glowM, 0, -0.2, 1.25); mawGlow.scale.set(0.9, 0.5, 1.1); mawGlow.castShadow = false;

  // ---- 날개 ----
  const makeWing = (sx) => {
    const shoulder = group(body, sx * 1.35, 1.15, 0.55);
    shoulder.rotation.z = sx * 0.15;
    const elbowP = V3(sx * 2.3, 0.9, 0.4);
    const wristP = V3(sx * 4.6, 1.35, 0.15);
    const tipP = V3(sx * 6.1, 0.6, -0.9);
    const f1 = V3(sx * 5.0, -1.9, 1.1);
    const f2 = V3(sx * 3.4, -2.5, 0.7);
    const f3 = V3(sx * 1.8, -1.9, 0.0);
    const backP = V3(sx * 0.2, -0.5, -1.7);
    const zero = V3(0, 0, 0);
    boneBetween(shoulder, zero, elbowP, 0.3, scaleD, 7);
    boneBetween(shoulder, elbowP, wristP, 0.24, scaleD, 7);
    boneBetween(shoulder, wristP, tipP, 0.17, scaleD, 6);
    boneBetween(shoulder, wristP, f1, 0.1, scaleD, 5);
    boneBetween(shoulder, wristP, f2, 0.09, scaleD, 5);
    boneBetween(shoulder, wristP, f3, 0.08, scaleD, 5);
    // 막 (삼각 팬)
    const pts = [zero, elbowP, wristP, tipP, f1, f2, f3, backP];
    const idx = [0, 1, 2, 0, 2, 3, 2, 4, 5, 2, 5, 6, 0, 2, 6, 0, 6, 7, 0, 3, 4, 0, 4, 6];
    const pg = new THREE.BufferGeometry();
    const arr = []; pts.forEach((p) => arr.push(p.x, p.y, p.z));
    pg.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    pg.setIndex(idx); pg.computeVertexNormals();
    const mem = new THREE.Mesh(pg, memM); mem.castShadow = true; shoulder.add(mem);
    add(shoulder, new THREE.ConeGeometry(0.14, 0.55, 5), hornM, elbowP.x, elbowP.y + 0.35, elbowP.z);
    return { shoulder, elbow: elbowP, wrist: wristP, mem };
  };
  const wingL = makeWing(-1), wingR = makeWing(1);

  // ---- 꼬리 (6관절 체인) ----
  const tailSegs = [];
  let tp = group(body, 0, 0.1, -2.5);
  for (let i = 0; i < 6; i++) {
    const sg = group(tp, 0, 0, -0.95);
    const rr = 0.78 - i * 0.1;
    add(sg, new THREE.CapsuleGeometry(rr, 0.6, 5, 9), scaleM, 0, 0, 0, PI / 2);
    add(sg, new THREE.ConeGeometry(0.16, 0.5, 5), hornM, 0, rr + 0.15, 0, -0.3);
    tailSegs.push(sg); tp = sg;
  }
  // 꼬리 끝 창
  add(tp, new THREE.ConeGeometry(0.55, 1.5, 5).rotateX(PI / 2), hornM, 0, 0, -1.1);
  add(tp, new THREE.BoxGeometry(0.12, 0.12, 1.2), glowM, 0, 0, -1.0);

  // ---- 다리 4개 ----
  const legs = [];
  const makeLeg = (sx, z, front) => {
    const hip = group(body, sx * (front ? 1.15 : 1.3), -0.75, z);
    add(hip, new THREE.CapsuleGeometry(0.46, 0.85, 5, 8), scaleM, sx * 0.25, -0.55, 0.1, 0.35, 0, sx * -0.25);
    const knee = group(hip, sx * 0.5, -1.15, 0.35);
    add(knee, new THREE.CapsuleGeometry(0.32, 0.85, 5, 8), scaleD, 0, -0.5, 0, -0.15);
    const foot = group(knee, 0, -1.0, 0.05);
    add(foot, new THREE.BoxGeometry(0.72, 0.34, 1.15), scaleD, 0, -0.05, 0.35);
    for (let c = -1; c <= 1; c++) add(foot, new THREE.ConeGeometry(0.1, 0.5, 5), hornM, c * 0.24, -0.12, 1.0, PI / 2);
    legs.push({ hip, knee, foot, front, side: sx });
    return hip;
  };
  makeLeg(-1, 1.45, true); makeLeg(1, 1.45, true); makeLeg(-1, -1.25, false); makeLeg(1, -1.25, false);

  return { root, bodyG, body, neck, neckSegs, head, jaw, mawGlow, core, wingL, wingR, tailSegs, legs, kind: 'dragon', scaleM, scaleD, glowM, eyeM, memM, bellyM };
}

export function animateDragon(rig, a) {
  const t = a.t || 0; const mv = a.move || 0; const rage = a.rage || 0;
  // 부유/호흡
  rig.body.position.y = 3.4 + sin(t * 1.3) * 0.16;
  rig.body.rotation.z = sin(t * 0.8) * 0.04;
  rig.body.rotation.x = 0.02 + sin(t * 1.1) * 0.03;
  // 날개 펄럭임
  const flapSpeed = 2.2 + rage * 0.9 + (a.attackKind === 'breath' ? 1.2 : 0);
  const flap = sin(t * flapSpeed) * (0.32 + rage * 0.12) + 0.12;
  rig.wingL.shoulder.rotation.z = 0.15 + flap;
  rig.wingR.shoulder.rotation.z = -0.15 - flap;
  rig.wingL.shoulder.rotation.y = sin(t * flapSpeed * 0.5) * 0.12;
  rig.wingR.shoulder.rotation.y = -sin(t * flapSpeed * 0.5) * 0.12;
  // 목 흔들림
  const n = rig.neckSegs;
  n.forEach((s, i) => {
    s.rotation.x = 0.12 + sin(t * 1.2 + i * 0.5) * 0.08 - (a.attack >= 0 && a.attackKind === 'breath' ? 0.12 : 0);
    s.rotation.y = sin(t * 0.75 + i * 0.7) * 0.1 + (a.lookYaw || 0) * 0.07;
  });
  rig.head.rotation.x = 0.1 + sin(t * 1.6) * 0.06 - (a.attack >= 0 && (a.attackKind === 'breath' || a.attackKind === 'bite') ? 0.3 : 0);
  // 턱
  const jawOpen = a.attack >= 0 ? (a.attackKind === 'breath' ? 0.75 + sin(t * 30) * 0.08 : sin(min(1, a.attack * 2) * PI) * 0.62) : 0.08 + sin(t * 1.8) * 0.05 + rage * 0.15;
  rig.jaw.rotation.x = jawOpen;
  rig.mawGlow.scale.setScalar(0.7 + jawOpen * 1.3 + (a.attackKind === 'breath' ? sin(t * 26) * 0.2 : 0));
  // 꼬리 흔들
  rig.tailSegs.forEach((s, i) => { s.rotation.y = sin(t * 1.5 - i * 0.6) * (0.14 + rage * 0.07); s.rotation.x = sin(t * 0.9 - i * 0.4) * 0.06; });
  // 다리 (걸음)
  rig.legs.forEach((l, i) => {
    const ph = t * 4.2 + (l.front ? 0 : PI) + (l.side > 0 ? PI : 0);
    l.hip.rotation.x = mv * sin(ph) * 0.5 + sin(t * 1.3 + i) * 0.05;
    l.knee.rotation.x = mv * max(0, -sin(ph)) * 0.5;
  });
  // 공격별 포즈
  if (a.attack >= 0) {
    const p = a.attack;
    if (a.attackKind === 'claw') {
      const up = p < 0.4 ? p / 0.4 : 0, slam = p > 0.4 ? (p - 0.4) / 0.6 : 0;
      rig.body.rotation.x = -0.15 * up + 0.35 * slam;
      rig.legs[1].hip.rotation.x = -up * 1.3 + slam * 1.6;
    } else if (a.attackKind === 'tail') {
      rig.body.rotation.y = sin(p * PI * 2) * 0.6;
    } else if (a.attackKind === 'breath') {
      rig.body.rotation.x = 0.1 + sin(p * PI) * 0.1;
    } else if (a.attackKind === 'roar') {
      rig.body.rotation.x = -0.22 * sin(p * PI);
      rig.head.rotation.x = -0.45 * sin(p * PI);
    }
  }
  // 격노 오라 (2페이즈)
  const pulse = 1.8 + sin(t * 6) * 0.6;
  rig.scaleM.emissiveIntensity = 0.55 + rage * 1.3 + (a.flash > 0 ? a.flash * 1.5 : 0);
  rig.scaleM.emissive.setHex(a.flash > 0 ? 0xff5030 : (rage > 0.3 ? 0xff3a10 : 0x3a0a04));
  rig.glowM.emissiveIntensity = pulse + rage * 1.5;
  rig.eyeM.emissiveIntensity = 2.8 + rage * 1.5 + sin(t * 9) * 0.4;
  if (a.dead >= 0) {
    const k = min(1, a.dead);
    rig.bodyG.rotation.z = k * 1.25; rig.bodyG.position.y = -k * 1.2;
    rig.wingL.shoulder.rotation.z = 0.15 + k * 0.9; rig.wingR.shoulder.rotation.z = -0.15 - k * 0.9;
    rig.glowM.emissiveIntensity = pulse * (1 - k);
    rig.eyeM.emissiveIntensity = 3 * (1 - k);
  }
}

// 스킬/아이템 아이콘용 간단 3D 프리뷰 없음 (DOM 아이콘 사용)
