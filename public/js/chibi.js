// ⚔️ 에테리아 연대기 — SD(치비) 스타일 다관절 캐릭터 빌더 (큰 머리 · 작은 몸 · 귀여운 장비)
// 3 직업(기사·마법사·궁수)과 마을 NPC·고블린·해골이 모두 이 빌더를 공유한다.
import * as THREE from 'three';

const { sin, cos, PI } = Math;

function mat(color, o = {}) {
  return new THREE.MeshStandardMaterial({
    color, metalness: o.metalness ?? 0.12, roughness: o.roughness ?? 0.72,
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

const HIPS_Y = 0.5;

// ---------------------------------------------------------------------------
// 얼굴 (큰 반짝이는 눈 + 작은 하이라이트 + 은은한 볼 + 미소)
// ---------------------------------------------------------------------------
function buildFace(head, C, mats) {
  const { mSkin, mEye, mShine, mCheek, mMouth } = mats;
  const fz = C.faceZ ?? 0.03;
  // 머리 (둥글고 살짝 넓은 SD 비율)
  add(head, new THREE.SphereGeometry(0.32, 22, 18).scale(1.02, 0.97, 0.98), mSkin, 0, 0.13, fz);
  // 귀
  for (const sx of [-1, 1]) add(head, new THREE.SphereGeometry(0.065, 10, 8).scale(0.7, 1, 0.8), mSkin, sx * 0.31, 0.11, fz - 0.01);
  if (C.noFace) return;
  // 눈 (크고 반짝이는 짙은 눈동자 + 흰 캐치라이트)
  for (const sx of [-1, 1]) {
    const ex = sx * 0.128, ey = 0.12, ez = fz + 0.262;
    add(head, new THREE.SphereGeometry(0.092, 16, 14).scale(0.86, 1.12, 0.55), mEye, ex, ey, ez);
    add(head, new THREE.SphereGeometry(0.032, 10, 8), mShine, ex - 0.032, ey + 0.042, ez + 0.05).castShadow = false;
    add(head, new THREE.SphereGeometry(0.016, 8, 6), mShine, ex + 0.03, ey - 0.035, ez + 0.052).castShadow = false;
    // 아주 은은한 볼 터치
    add(head, new THREE.SphereGeometry(0.062, 10, 8).scale(1.05, 0.62, 0.22), mCheek, sx * 0.215, 0.0, fz + 0.245).castShadow = false;
  }
  // 작은 미소
  add(head, new THREE.TorusGeometry(0.036, 0.012, 5, 10, PI), mMouth, 0, 0.032, fz + 0.295, 0, 0, PI).castShadow = false;
}

function buildBangs(head, hairMat, y = 0.315, seed = 0) {
  const blobs = [[-0.15, y - 0.03, 0.235, 1.15], [0.0, y, 0.25, 1.3], [0.15, y - 0.035, 0.235, 1.1], [-0.26, y - 0.12, 0.17, 0.8], [0.26, y - 0.12, 0.17, 0.8]];
  blobs.forEach(([bx, by, bz, s], i) => {
    add(head, new THREE.SphereGeometry(0.095, 10, 8).scale(1.15 * s, 0.62, 0.62), hairMat, bx, by + (seed ? (i % 2) * 0.015 : 0), bz).castShadow = false;
  });
}

// ---------------------------------------------------------------------------
// 메인 빌더
// ---------------------------------------------------------------------------
export function createChibiHumanoid(cfg = {}) {
  const C = {
    kind: 'npc', weapon: null, shield: false, cape: null, scale: 1, ...cfg,
  };
  const kind = C.kind;
  const isArmor = kind === 'knight' || kind === 'leader';
  const mArmor = mat(C.primary ?? 0xc7d2e6, { metalness: C.metalness ?? (isArmor ? 0.72 : 0.15), roughness: C.roughness ?? (isArmor ? 0.34 : 0.62) });
  const mSecondary = mat(C.secondary ?? 0x2c55a0, { metalness: isArmor ? 0.45 : 0.08, roughness: 0.55 });
  const mCloth = mat(C.cloth ?? C.secondary ?? 0x2c55a0, { metalness: 0.02, roughness: 0.9 });
  const mTrim = mat(C.trim ?? 0xe0b04a, { metalness: 0.95, roughness: 0.3 });
  const mSkin = mat(C.skin ?? 0xf2c19c, { metalness: 0.02, roughness: 0.62 });
  const mLeather = mat(0x6b4a2c, { metalness: 0.04, roughness: 0.82 });
  const mDark = mat(0x232838, { metalness: 0.25, roughness: 0.6 });
  const mBone = mat(0xece6d4, { metalness: 0.02, roughness: 0.8 });
  const mHair = mat(C.hair ?? 0x7a5230, { metalness: 0.02, roughness: 0.85 });
  const mEye = mat(C.eyeColor ?? 0x1c2236, { roughness: 0.08, metalness: 0.05, emissive: C.eyeGlow ?? 0x0b1120, emissiveIntensity: 0.5 });
  const mShine = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const mCheek = new THREE.MeshBasicMaterial({ color: 0xff9f88, transparent: true, opacity: 0.3, depthWrite: false });
  const mMouth = mat(0x5c2c24, { roughness: 0.6 });
  const mats = { mSkin, mEye, mShine, mCheek, mMouth };
  const mFlash = { mArmor, mSecondary, mCloth, mTrim, mSkin, mLeather, mDark, mBone, mHair };

  const root = new THREE.Group();
  const body = group(root);
  const hips = group(body, 0, HIPS_Y, 0);
  const torso = group(hips, 0, 0.04, 0);
  const head = group(torso, 0, 0.46, 0);
  const neck = group(torso, 0, 0.4, 0);
  head.position.set(0, 0.14, 0); neck.add(head);

  // ---- 허리 / 하의 ----
  if (kind === 'mage' || kind === 'elder' || kind === 'merchant' || (kind === 'npc' && C.robe)) {
    const r0 = C.robeBottom ?? 0.4;
    const skirtPts = [new THREE.Vector2(r0, -0.46), new THREE.Vector2(r0 * 0.88, -0.26), new THREE.Vector2(0.24, -0.06), new THREE.Vector2(0.19, 0.06)];
    const skirt = add(hips, new THREE.LatheGeometry(skirtPts, 16), mCloth, 0, 0.02, 0);
    skirt.material.side = THREE.DoubleSide;
    add(hips, new THREE.TorusGeometry(0.2, 0.035, 8, 18).rotateX(PI / 2), mTrim, 0, 0.08, 0);
    add(hips, new THREE.BoxGeometry(0.06, 0.46, 0.02), mTrim, 0, -0.2, 0.33, 0.16);
  } else if (kind === 'skeleton') {
    add(hips, new THREE.SphereGeometry(0.17, 12, 10).scale(1.15, 0.75, 0.95), mBone, 0, 0.0, 0);
  } else {
    // 통통한 바지/골반
    add(hips, new THREE.SphereGeometry(0.2, 14, 12).scale(1.12, 0.72, 1.0), kind === 'archer' || kind === 'goblin' ? mLeather : mArmor, 0, 0.0, 0);
    const flapMat = kind === 'goblin' ? mLeather : (kind === 'archer' ? mCloth : mCloth);
    add(hips, new THREE.BoxGeometry(0.22, 0.22, 0.035), flapMat, 0, -0.1, 0.17, 0.12);
    if (isArmor) add(hips, new THREE.BoxGeometry(0.06, 0.2, 0.04), mTrim, 0, -0.08, 0.185, 0.12);
    add(hips, new THREE.TorusGeometry(0.2, 0.032, 8, 16).rotateX(PI / 2), kind === 'goblin' ? mLeather : mTrim, 0, 0.06, 0);
  }

  // ---- 몸통 ----
  if (kind === 'skeleton') {
    add(torso, new THREE.CylinderGeometry(0.045, 0.055, 0.34, 6), mBone, 0, 0.18, -0.02);
    for (let i = 0; i < 3; i++) {
      const rib = add(torso, new THREE.TorusGeometry(0.145 - i * 0.012, 0.026, 5, 12, PI * 1.25), mBone, 0, 0.3 - i * 0.085, 0, 0, 0, -PI * 0.125);
      rib.rotation.x = PI / 2 + 0.15; rib.scale.z = 0.75;
    }
  } else {
    const bodyMat = kind === 'archer' || kind === 'goblin' ? mLeather : (kind === 'mage' || kind === 'elder' || kind === 'merchant' || kind === 'npc' ? mCloth : mArmor);
    add(torso, new THREE.SphereGeometry(0.225, 16, 12).scale(1.0, 0.92, 0.86), bodyMat, 0, 0.17, 0.01);
    if (isArmor) {
      add(torso, new THREE.BoxGeometry(0.22, 0.27, 0.035), mCloth, 0, 0.16, 0.185);
      add(torso, new THREE.BoxGeometry(0.065, 0.25, 0.04), mTrim, 0, 0.16, 0.195);
      add(torso, new THREE.TorusGeometry(0.205, 0.028, 6, 18).rotateX(PI / 2), mTrim, 0, 0.02, 0.01);
    } else if (kind === 'archer') {
      add(torso, new THREE.BoxGeometry(0.06, 0.36, 0.03), mLeather, 0, 0.18, 0.18, 0, 0, 0.6);
      add(torso, new THREE.BoxGeometry(0.1, 0.11, 0.06), mLeather, 0.15, -0.03, 0.14);
    } else if (kind === 'mage') {
      add(torso, new THREE.BoxGeometry(0.06, 0.36, 0.03), mTrim, 0, 0.16, 0.185);
      // 별 무늬
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * PI * 2 + 0.4;
        add(torso, new THREE.SphereGeometry(0.022, 6, 5), mat(0x9fe8ff, { emissive: 0x5fd0ff, emissiveIntensity: 1.8 }), cos(a) * 0.19, 0.1 + (i % 2) * 0.1, sin(a) * 0.16 + 0.04).castShadow = false;
      }
      // 어깨 망토
      const mantle = add(torso, new THREE.SphereGeometry(0.27, 16, 10, 0, PI * 2, 0, PI * 0.55), mSecondary, 0, 0.3, 0);
      mantle.scale.set(1.18, 0.62, 1.05);
      add(torso, new THREE.TorusGeometry(0.265, 0.03, 6, 20).rotateX(PI / 2), mTrim, 0, 0.32, 0);
    } else if (kind === 'smith') {
      add(torso, new THREE.BoxGeometry(0.3, 0.4, 0.035), mLeather, 0, 0.1, 0.175); // 앞치마
      add(torso, new THREE.BoxGeometry(0.3, 0.06, 0.04), mTrim, 0, -0.08, 0.185);
    } else if (kind === 'elder') {
      add(torso, new THREE.SphereGeometry(0.27, 14, 10, 0, PI * 2, 0, PI * 0.5), mSecondary, 0, 0.26, 0).scale.set(1.05, 0.55, 1.0);
    } else if (kind === 'merchant') {
      add(torso, new THREE.TorusGeometry(0.19, 0.03, 6, 16).rotateX(PI / 2), mTrim, 0, 0.03, 0.01);
      add(torso, new THREE.SphereGeometry(0.07, 8, 6), mat(0xffd86a, { emissive: 0xffb020, emissiveIntensity: 0.6 }), 0, 0.16, 0.2, 0, 0, 0);
    }
  }

  // ---- 어깨 견갑 (기사/길드장) ----
  if (isArmor) {
    for (const sx of [-1, 1]) {
      const pd = add(torso, new THREE.SphereGeometry(0.115, 12, 8).scale(1.2, 0.8, 1.15), mArmor, sx * 0.25, 0.32, 0.01);
      add(pd, new THREE.TorusGeometry(0.1, 0.024, 6, 14).rotateY(PI / 2), mTrim, sx * 0.02, 0, 0);
    }
  } else if (kind === 'archer') {
    for (const sx of [-1, 1]) add(torso, new THREE.SphereGeometry(0.09, 10, 8).scale(1.1, 0.7, 1.1), mCloth, sx * 0.23, 0.31, 0.01);
  }

  // ---- 머리 & 얼굴 ----
  if (kind === 'goblin') { C.faceZ = 0.03; C.eyeGlow = 0xd88a1a; }
  buildFace(head, C, mats);
  if (kind === 'skeleton') {
    // 해골: 살 대신 해골 얼굴
    add(head, new THREE.SphereGeometry(0.3, 20, 16).scale(1.02, 0.96, 0.98), mBone, 0, 0.13, 0.02);
    for (const sx of [-1, 1]) {
      add(head, new THREE.SphereGeometry(0.075, 10, 8).scale(0.9, 1.1, 0.5), mat(0x10131c, { emissive: 0x5fd8ff, emissiveIntensity: 0.9 }), sx * 0.12, 0.13, 0.28);
    }
    add(head, new THREE.BoxGeometry(0.2, 0.09, 0.14), mBone, 0, 0.0, 0.22);
    for (let i = -1; i <= 1; i++) add(head, new THREE.BoxGeometry(0.035, 0.05, 0.03), mat(0x3a3328), i * 0.055, 0.02, 0.295);
  }

  const hg = C.headgear ?? 'none';
  if (hg === 'helm') {
    // 열린 바이저가 큰 눈을 보여주는 동글동글 기사 투구
    const helm = add(head, new THREE.SphereGeometry(0.365, 22, 16), mArmor, 0, 0.145, -0.045);
    helm.material = mArmor;
    add(head, new THREE.TorusGeometry(0.255, 0.05, 8, 24), mTrim, 0, 0.12, 0.265);
    // 이마 관 장식
    add(head, new THREE.BoxGeometry(0.34, 0.055, 0.06), mTrim, 0, 0.4, 0.2, -0.55);
    add(head, new THREE.SphereGeometry(0.055, 10, 8), mat(C.gem ?? 0x7fe8ff, { emissive: C.gem ?? 0x4fd0ff, emissiveIntensity: 1.5 }), 0, 0.435, 0.235, 0, 0, 0);
    // 뽀송한 붉은 깃털 볏
    const plumeMat = mat(C.crest ?? 0xc22c2e, { roughness: 0.75, metalness: 0.02 });
    add(head, new THREE.SphereGeometry(0.115, 12, 10).scale(1, 0.9, 1.25), plumeMat, 0, 0.55, 0.02);
    add(head, new THREE.SphereGeometry(0.1, 12, 10).scale(0.95, 0.9, 1.2), plumeMat, 0, 0.585, -0.14);
    add(head, new THREE.SphereGeometry(0.08, 10, 8).scale(0.9, 0.9, 1.3), plumeMat, 0, 0.54, -0.28);
    add(head, new THREE.SphereGeometry(0.055, 8, 8), plumeMat, 0, 0.46, -0.37);
    buildBangs(head, mHair, 0.305);
  } else if (hg === 'hat') {
    // 큰 챙 + 살짝 꺾인 끝이 귀여운 마법사 모자
    add(head, new THREE.CylinderGeometry(0.5, 0.55, 0.055, 24), mCloth, 0, 0.3, -0.01, 0.06);
    add(head, new THREE.TorusGeometry(0.5, 0.032, 6, 26).rotateX(PI / 2), mTrim, 0, 0.3, -0.01, 0.06);
    add(head, new THREE.ConeGeometry(0.335, 0.62, 20), mCloth, 0, 0.61, -0.02, -0.14);
    add(head, new THREE.TorusGeometry(0.295, 0.04, 8, 22).rotateX(PI / 2), mTrim, 0, 0.36, -0.01, 0.06);
    // 꺾인 끝
    add(head, new THREE.ConeGeometry(0.13, 0.34, 12), mCloth, 0.07, 0.92, -0.2, -0.55, 0, 0.55);
    add(head, new THREE.SphereGeometry(0.065, 10, 8), mTrim, 0.15, 0.99, -0.31);
    add(head, new THREE.OctahedronGeometry(0.075, 0), mat(0x7fe8ff, { emissive: 0x4fd0ff, emissiveIntensity: 2 }), 0, 0.335, 0.3);
    buildBangs(head, mHair, 0.27);
  } else if (hg === 'hood') {
    // 얼굴을 동그랗게 감싸는 초록 두건
    add(head, new THREE.SphereGeometry(0.375, 22, 16).scale(1.03, 1.0, 1.02), mCloth, 0, 0.16, -0.045);
    add(head, new THREE.TorusGeometry(0.275, 0.058, 8, 22), mSecondary, 0, 0.145, 0.235);
    add(head, new THREE.ConeGeometry(0.15, 0.36, 10), mCloth, 0, 0.4, -0.3, -1.15);
    add(head, new THREE.SphereGeometry(0.07, 8, 6), mTrim, 0, 0.42, -0.47);
    // 깃털 장식
    add(head, new THREE.ConeGeometry(0.05, 0.26, 6), mat(0xe6c15a, { roughness: 0.7 }), 0.27, 0.42, 0.02, 0, 0, -0.5);
    buildBangs(head, mHair, 0.28);
  } else if (hg === 'elder') {
    // 복슬복슬 흰 머리·수염
    const white = mat(0xf1f3f6, { roughness: 0.95 });
    add(head, new THREE.SphereGeometry(0.33, 16, 12, 0, PI * 2, 0, PI * 0.42), white, 0, 0.18, 0.0).scale.set(1.05, 0.9, 1.02);
    add(head, new THREE.SphereGeometry(0.065, 10, 8), mShine, -0.32, 0.1, 0.02).scale.set(0.7, 1, 0.8);
    add(head, new THREE.SphereGeometry(0.065, 10, 8), mShine, 0.32, 0.1, 0.02).scale.set(0.7, 1, 0.8);
    add(head, new THREE.SphereGeometry(0.16, 14, 10).scale(1.15, 0.9, 0.7), white, 0, -0.14, 0.2);
    add(head, new THREE.SphereGeometry(0.115, 12, 10).scale(1.05, 1.0, 0.75), white, 0, -0.27, 0.19);
    add(head, new THREE.ConeGeometry(0.075, 0.18, 8), white, 0, -0.36, 0.17, PI);
    for (const sx of [-1, 1]) add(head, new THREE.SphereGeometry(0.06, 8, 6).scale(1.2, 0.55, 0.6), white, sx * 0.07, 0.035, 0.3);
    // 흰 눈썹
    for (const sx of [-1, 1]) add(head, new THREE.BoxGeometry(0.09, 0.03, 0.035), white, sx * 0.12, 0.235, 0.28, 0, 0, sx * -0.2).castShadow = false;
  } else if (hg === 'smith') {
    // 대머리 + 두툼한 콧수염·수염 + 굵은 눈썹
    const beard = mat(C.hair ?? 0x4a3120, { roughness: 0.95 });
    add(head, new THREE.SphereGeometry(0.16, 14, 10).scale(1.2, 0.85, 0.75), beard, 0, -0.14, 0.2);
    add(head, new THREE.SphereGeometry(0.11, 12, 10).scale(1.1, 0.9, 0.75), beard, 0, -0.28, 0.19);
    for (const sx of [-1, 1]) {
      add(head, new THREE.SphereGeometry(0.062, 8, 6).scale(1.25, 0.55, 0.6), beard, sx * 0.075, 0.03, 0.3);
      add(head, new THREE.BoxGeometry(0.1, 0.035, 0.04), beard, sx * 0.12, 0.235, 0.28, 0, 0, sx * -0.25).castShadow = false;
    }
    add(head, new THREE.BoxGeometry(0.4, 0.075, 0.06), mat(0x8a2a22, { roughness: 0.8 }), 0, 0.36, 0.02, 0, 0, 0);
  } else if (hg === 'merchant') {
    const hair = mat(C.hair ?? 0x5a3a24, { roughness: 0.9 });
    // 큰 리본 챙모자 + 옆머리
    add(head, new THREE.CylinderGeometry(0.46, 0.5, 0.055, 22), mSecondary, 0, 0.32, 0, 0.05);
    add(head, new THREE.CylinderGeometry(0.24, 0.31, 0.26, 18), mSecondary, 0, 0.45, 0, 0.05);
    add(head, new THREE.TorusGeometry(0.3, 0.04, 8, 20).rotateX(PI / 2), mTrim, 0, 0.36, 0, 0.05);
    add(head, new THREE.TorusGeometry(0.22, 0.07, 8, 16, PI), mat(0xffd86a, { roughness: 0.6 }), -0.28, 0.5, 0.05, 0, 0, 0.4);
    buildBangs(head, hair, 0.285);
    add(head, new THREE.CapsuleGeometry(0.07, 0.26, 4, 8), hair, 0.3, 0.0, 0.05, 0, 0, 0.15);
    add(head, new THREE.CapsuleGeometry(0.07, 0.26, 4, 8), hair, -0.3, 0.0, 0.05, 0, 0, -0.15);
  } else if (hg === 'leader') {
    // 단정한 갑옷 모자 + 높은 포니테일
    const hair = mat(C.hair ?? 0x3a2a20, { roughness: 0.9 });
    add(head, new THREE.SphereGeometry(0.335, 18, 12, 0, PI * 2, 0, PI * 0.5), mArmor, 0, 0.16, 0);
    add(head, new THREE.TorusGeometry(0.3, 0.04, 8, 22).rotateX(PI / 2), mTrim, 0, 0.2, 0);
    add(head, new THREE.BoxGeometry(0.07, 0.13, 0.05), mTrim, 0, 0.42, 0.2, -0.3);
    add(head, new THREE.ConeGeometry(0.075, 0.34, 8), mat(0x2c55a0, { roughness: 0.7 }), 0, 0.52, -0.1, -0.5);
    add(head, new THREE.CapsuleGeometry(0.09, 0.34, 5, 8), hair, 0, 0.3, -0.3, -0.75);
    add(head, new THREE.SphereGeometry(0.075, 8, 6), mTrim, 0, 0.5, -0.44);
    buildBangs(head, hair, 0.3);
  } else if (hg === 'goblin') {
    // 뾰족 귀 + 작은 머리카락
    for (const sx of [-1, 1]) add(head, new THREE.ConeGeometry(0.09, 0.36, 8), mSkin, sx * 0.38, 0.12, -0.02, 0, 0, sx * -(PI / 2 + 0.25));
    add(head, new THREE.SphereGeometry(0.1, 8, 6).scale(1.1, 0.6, 0.7), mHair, 0, 0.4, 0.05);
    add(head, new THREE.ConeGeometry(0.15, 0.12, 8), mSkin, 0, 0.02, 0.28, 0.4).scale.set(1.1, 0.8, 0.9);
  } else if (hg === 'skull') {
    // 낡은 투구 조각
    add(head, new THREE.SphereGeometry(0.335, 16, 10, 0, PI * 2, 0, PI * 0.42), mat(0x7a808c, { metalness: 0.6, roughness: 0.6 }), 0, 0.2, 0);
    add(head, new THREE.ConeGeometry(0.07, 0.2, 8), mat(0x7a808c, { metalness: 0.6, roughness: 0.6 }), 0.1, 0.4, 0.05, 0, 0, -0.4);
  } else {
    buildBangs(head, mHair, 0.3);
  }

  // ---- 팔 (짧고 통통 + 귀여운 장갑) ----
  const makeArm = (sx) => {
    const sleeveMat = kind === 'mage' || kind === 'elder' || kind === 'merchant' ? mCloth : (kind === 'goblin' || kind === 'skeleton' || kind === 'smith' ? mSkin : mArmor);
    const shoulder = group(torso, sx * 0.255, 0.3, 0);
    add(shoulder, new THREE.CapsuleGeometry(0.075, 0.09, 5, 10), sleeveMat, 0, -0.1, 0);
    const elbow = group(shoulder, 0, -0.185, 0);
    add(elbow, new THREE.CapsuleGeometry(0.068, 0.07, 5, 10), kind === 'archer' ? mLeather : sleeveMat, 0, -0.085, 0);
    if (isArmor) add(elbow, new THREE.TorusGeometry(0.07, 0.022, 6, 12).rotateX(PI / 2), mTrim, 0, -0.155, 0);
    const hand = group(elbow, 0, -0.175, 0);
    const gloveMat = kind === 'skeleton' ? mBone : (kind === 'goblin' ? mSkin : (isArmor ? mArmor : mLeather));
    add(hand, new THREE.SphereGeometry(0.095, 12, 10).scale(0.95, 0.9, 1.0), gloveMat, 0, -0.02, 0);
    return { shoulder, elbow, hand };
  };
  const armL = makeArm(-1), armR = makeArm(1);
  armL.shoulder.rotation.z = 0.16; armR.shoulder.rotation.z = -0.16;

  // ---- 다리 (짧은 다리 + 동글동글 부츠) ----
  const makeLeg = (sx) => {
    const legMat = kind === 'mage' || kind === 'elder' || kind === 'merchant' ? mCloth : (kind === 'archer' ? mLeather : (kind === 'skeleton' ? mBone : (kind === 'goblin' ? mLeather : mArmor)));
    const hip = group(hips, sx * 0.105, -0.02, 0);
    add(hip, new THREE.CapsuleGeometry(0.085, 0.09, 5, 10), legMat, 0, -0.1, 0);
    const knee = group(hip, 0, -0.21, 0);
    add(knee, new THREE.CapsuleGeometry(0.078, 0.07, 5, 10), legMat, 0, -0.085, 0);
    // 부츠
    const bootMat = kind === 'skeleton' ? mBone : (kind === 'goblin' ? mLeather : mLeather);
    add(knee, new THREE.TorusGeometry(0.075, 0.028, 6, 12).rotateX(PI / 2), isArmor ? mTrim : mLeather, 0, 0.0, 0);
    add(knee, new THREE.BoxGeometry(0.175, 0.125, 0.27), bootMat, 0, -0.175, 0.045);
    add(knee, new THREE.SphereGeometry(0.082, 10, 8).scale(1.05, 0.85, 1.05), bootMat, 0, -0.175, 0.155);
    return { hip, knee };
  };
  const legL = makeLeg(-1), legR = makeLeg(1);

  // ---- 망토 ----
  let cape = null; let capeBase = null; let capeH = 1;
  if (C.cape) {
    const w = C.capeW ?? 0.62, h = C.capeH ?? 0.68; capeH = h;
    const cg = new THREE.PlaneGeometry(w, h, 4, 8).translate(0, -h / 2, 0);
    {
      const pa = cg.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        const yy = pa.getY(i); const k = Math.min(1, Math.max(0, -yy / h));
        pa.setX(i, pa.getX(i) * (1 - 0.24 * k));
      }
      pa.needsUpdate = true; cg.computeVertexNormals();
    }
    const cm = mat(C.cape, { roughness: 0.9, double: true });
    cape = new THREE.Mesh(cg, cm);
    cape.position.set(0, 0.34, -0.165); cape.castShadow = true;
    torso.add(cape);
    capeBase = cg.attributes.position.array.slice();
    // 둥근 모피 어깨 망토 칼라
    add(torso, new THREE.TorusGeometry(0.215, 0.055, 8, 20, PI), cm, 0, 0.32, -0.05, 0.35, 0, PI).scale.set(1.05, 1, 1);
    add(torso, new THREE.SphereGeometry(0.055, 10, 8), mTrim, 0, 0.37, 0.14);
  }

  // ---- 무기 & 방패 ----
  let weapon = null; let weaponGlow = null; let shield = null; let bowObj = null;
  if (C.weapon === 'sword') {
    weapon = group(armR.hand, 0, -0.02, 0.04);
    const bladeM = mat(C.bladeColor ?? 0xe9eff8, { metalness: 0.9, roughness: 0.18, emissive: C.bladeEmissive ?? 0x000000, emissiveIntensity: 0.6 });
    const blade = add(weapon, new THREE.BoxGeometry(0.115, 0.5, 0.04), bladeM, 0, 0.36, 0);
    add(weapon, new THREE.ConeGeometry(0.08, 0.16, 4), bladeM, 0, 0.69, 0, 0, PI / 4);
    add(weapon, new THREE.BoxGeometry(0.27, 0.07, 0.085), mTrim, 0, 0.1, 0);
    add(weapon, new THREE.CylinderGeometry(0.036, 0.04, 0.2, 8), mLeather, 0, -0.01, 0);
    add(weapon, new THREE.SphereGeometry(0.052, 10, 8), mTrim, 0, -0.115, 0);
    weaponGlow = blade;
  } else if (C.weapon === 'rusty') {
    weapon = group(armR.hand, 0, -0.02, 0.04);
    const rm = mat(0x8f7a5a, { metalness: 0.5, roughness: 0.78 });
    const blade = add(weapon, new THREE.BoxGeometry(0.1, 0.46, 0.04), rm, 0, 0.34, 0); weaponGlow = blade;
    add(weapon, new THREE.BoxGeometry(0.23, 0.06, 0.08), rm, 0, 0.1, 0);
    add(weapon, new THREE.CylinderGeometry(0.035, 0.035, 0.18, 6), mLeather, 0, -0.01, 0);
    add(weapon, new THREE.ConeGeometry(0.06, 0.1, 3), rm, 0.075, 0.58, 0, 0, 0, -0.35);
  } else if (C.weapon === 'staff') {
    weapon = group(armR.hand, 0, 0, 0.05);
    const woodM = mat(0x5a4130, { roughness: 0.8 });
    add(weapon, new THREE.CylinderGeometry(0.04, 0.05, 1.3, 8), woodM, 0, 0.3, 0);
    add(weapon, new THREE.TorusGeometry(0.075, 0.024, 6, 12).rotateX(PI / 2), mTrim, 0, 0.78, 0);
    add(weapon, new THREE.TorusGeometry(0.075, 0.024, 6, 12).rotateX(PI / 2), mTrim, 0, 0.98, 0);
    for (const sx of [-1, 1]) add(weapon, new THREE.ConeGeometry(0.045, 0.26, 6), mTrim, sx * 0.115, 1.14, 0, 0, 0, sx * -0.65);
    const crystal = add(weapon, new THREE.OctahedronGeometry(0.16, 0), mat(C.crystal ?? 0x7fe3ff, { emissive: C.crystal ?? 0x4fc8ff, emissiveIntensity: 2.2, roughness: 0.1, metalness: 0.2 }), 0, 1.18, 0);
    crystal.scale.y = 1.4;
    add(weapon, new THREE.SphereGeometry(0.085, 10, 8), mat(0xffffff, { emissive: C.crystal ?? 0x6fd8ff, emissiveIntensity: 2.4, transparent: true, opacity: 0.7 }), 0, 1.18, 0).castShadow = false;
    add(weapon, new THREE.ConeGeometry(0.06, 0.16, 6), mTrim, 0, -0.34, 0, PI);
    weaponGlow = crystal;
  } else if (C.weapon === 'hammer') {
    weapon = group(armR.hand, 0, -0.02, 0.04);
    add(weapon, new THREE.CylinderGeometry(0.045, 0.05, 0.72, 8), mLeather, 0, 0.3, 0);
    const headM = add(weapon, new THREE.BoxGeometry(0.34, 0.2, 0.22), mat(0x757c86, { metalness: 0.85, roughness: 0.4 }), 0, 0.68, 0); weaponGlow = headM;
    add(weapon, new THREE.TorusGeometry(0.07, 0.025, 6, 12).rotateX(PI / 2), mTrim, 0, 0.56, 0);
  } else if (C.weapon === 'club') {
    weapon = group(armR.hand, 0, -0.02, 0.04);
    add(weapon, new THREE.CylinderGeometry(0.055, 0.09, 0.55, 8), mat(0x5f452c, { roughness: 0.9 }), 0, 0.25, 0);
    add(weapon, new THREE.SphereGeometry(0.135, 10, 8), mat(0x4c3520, { roughness: 0.9 }), 0, 0.55, 0);
  }
  if (C.weapon === 'bow') {
    bowObj = group(armL.hand, 0, 0, 0.03);
    const wm = mat(0x7a5230, { roughness: 0.7 });
    add(bowObj, new THREE.TorusGeometry(0.44, 0.032, 6, 22, PI * 1.15), wm, 0, 0, 0, 0, 0, -PI * 0.575);
    add(bowObj, new THREE.CylinderGeometry(0.045, 0.045, 0.2, 8), mLeather, 0.44, 0, 0);
    add(bowObj, new THREE.TorusGeometry(0.06, 0.02, 6, 10).rotateZ(PI / 2), mTrim, 0.44, 0, 0);
    const ey = 0.44 * sin(PI * 0.575), ex = 0.44 * cos(PI * 0.575);
    add(bowObj, new THREE.CylinderGeometry(0.01, 0.01, ey * 2, 4), mat(0xf0f0f0, { emissive: 0x999999, emissiveIntensity: 0.3 }), ex, 0, 0).castShadow = false;
    bowObj.rotation.y = -PI / 2;
  }
  if (C.shield) {
    shield = group(armL.elbow, -0.03, -0.14, 0.07);
    if (C.shieldType === 'round') {
      add(shield, new THREE.CylinderGeometry(0.32, 0.32, 0.075, 18).rotateX(PI / 2), mLeather, 0, 0, 0);
      add(shield, new THREE.TorusGeometry(0.32, 0.04, 6, 20), mat(0x9a8a62, { metalness: 0.55, roughness: 0.6 }), 0, 0, 0.02);
      add(shield, new THREE.SphereGeometry(0.095, 10, 8), mTrim, 0, 0, 0.05);
    } else {
      const shape = new THREE.Shape();
      shape.moveTo(0, 0.46); shape.quadraticCurveTo(0.32, 0.36, 0.32, 0.08); shape.quadraticCurveTo(0.3, -0.3, 0, -0.54);
      shape.quadraticCurveTo(-0.3, -0.3, -0.32, 0.08); shape.quadraticCurveTo(-0.32, 0.36, 0, 0.46);
      const sg = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2 });
      add(shield, sg, mat(C.shieldColor ?? C.primary, { metalness: 0.35, roughness: 0.45 }), 0, 0, -0.035);
      add(shield, new THREE.BoxGeometry(0.05, 0.82, 0.11), mTrim, 0, 0, 0);
      add(shield, new THREE.BoxGeometry(0.56, 0.05, 0.11), mTrim, 0, 0.14, 0);
      add(shield, new THREE.SphereGeometry(0.105, 10, 8), mTrim, 0, 0.12, 0.06);
    }
    shield.rotation.y = PI / 2; shield.rotation.z = 0.04;
  }
  if (C.quiver) {
    const q = group(torso, 0.14, 0.22, -0.23);
    q.rotation.z = 0.35; q.rotation.x = -0.12;
    add(q, new THREE.CylinderGeometry(0.08, 0.07, 0.5, 10), mLeather, 0, 0.02, 0);
    add(q, new THREE.TorusGeometry(0.08, 0.02, 6, 12).rotateX(PI / 2), mTrim, 0, 0.22, 0);
    for (let i = 0; i < 4; i++) {
      const fx = (i - 1.5) * 0.032, fz = (i % 2) * 0.045 - 0.02;
      add(q, new THREE.CylinderGeometry(0.009, 0.009, 0.26, 4), mLeather, fx, 0.34, fz);
      add(q, new THREE.BoxGeometry(0.055, 0.11, 0.014), mat(i % 2 ? 0xf2ead4 : 0xc22c2e), fx, 0.47, fz);
    }
  }

  root.scale.setScalar(C.scale ?? 1.0);
  const rig = {
    root, body, hips, torso, head, neck, armL, armR, legL, legR, cape, capeBase, capeH, weapon, weaponGlow, shield, bowObj, cfg: C,
    materials: mFlash, kind, baseHipsY: HIPS_Y, isChibi: true,
  };
  root.userData.rig = rig;
  return rig;
}
