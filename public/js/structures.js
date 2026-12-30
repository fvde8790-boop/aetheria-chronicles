// ⚔️ 에테리아 연대기 — 세계 구조물 빌더 (여명 마을 · 에테리아 성채 · 속삭임 숲 · 고대 폐허 · 화염 용의 봉우리)
import * as THREE from 'three';
import { WORLD } from './data.js';

const { sin, cos, PI } = Math;

export function texBox(w, h, d, tile = 4) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i;
      uv.setXY(idx, uv.getX(idx) * dims[f][0] / tile, uv.getY(idx) * dims[f][1] / tile);
    }
  }
  uv.needsUpdate = true;
  return g;
}
function scaleUV(g, su, sv) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  uv.needsUpdate = true;
  return g;
}
function mesh(geo, mat, x = 0, y = 0, z = 0, cast = true, rec = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast; m.receiveShadow = rec;
  return m;
}
export function mergeGeos(list) {
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let total = 0;
  for (const p of parts) total += p.attributes.position.count;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
  let o = 0;
  for (const p of parts) {
    pos.set(p.attributes.position.array, o * 3);
    if (p.attributes.normal) nor.set(p.attributes.normal.array, o * 3);
    if (p.attributes.uv) uv.set(p.attributes.uv.array, o * 2);
    o += p.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}
function xf(geo, { x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0 } = {}) {
  const g = geo.clone();
  if (sx !== 1 || sy !== 1 || sz !== 1) g.scale(sx, sy, sz);
  if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz);
  if (x || y || z) g.translate(x, y, z);
  return g;
}
function signTexture(lines, bg = '#4a2f1a', fg = '#f4d58a', w = 256, h = 160) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  x.strokeStyle = fg; x.lineWidth = 8; x.strokeRect(8, 8, w - 16, h - 16);
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((ln, i) => {
    x.font = `${i === 0 ? 'bold 44px' : '30px'} "Noto Sans KR", "Malgun Gothic", sans-serif`;
    x.fillText(ln, w / 2, h / 2 + (i - (n - 1) / 2) * 46);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// ---------------------------------------------------------------------------
// 공용 소품
// ---------------------------------------------------------------------------
function addBarrel(parent, M, x, y, z, s = 1) {
  const g = new THREE.Group();
  const body = mesh(scaleUV(new THREE.CylinderGeometry(0.5, 0.5, 1.1, 12), 3, 1), M.woodDark, 0, 0.55, 0);
  const hoops = [-0.35, 0.35].map((yy) => mesh(new THREE.TorusGeometry(0.52, 0.05, 6, 14).rotateX(PI / 2), M.iron, 0, 0.55 + yy, 0));
  const lid = mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.06, 12), M.wood, 0, 1.12, 0);
  g.add(body, ...hoops, lid);
  g.position.set(x, y, z); g.scale.setScalar(s);
  parent.add(g); return g;
}
function addCrate(parent, M, x, y, z, s = 1, ry = 0) {
  const g = new THREE.Group();
  g.add(mesh(texBox(1.0, 1.0, 1.0, 2), M.wood, 0, 0.5, 0));
  for (const [dx, dz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
    g.add(mesh(new THREE.BoxGeometry(0.1, 1.04, 0.1), M.woodDark, dx, 0.52, dz));
  }
  g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.y = ry;
  parent.add(g); return g;
}
function addLampPost(ctx, parent, x, y, z, withLight = false, h = 3.6) {
  const { M } = ctx;
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.1, 0.16, h, 8), M.iron, 0, h / 2, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.25, 8), M.stone, 0, 0.12, 0));
  g.add(mesh(new THREE.BoxGeometry(0.9, 0.1, 0.1), M.iron, 0.38, h - 0.15, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 4), M.iron, 0.76, h - 0.3, 0));
  const lampMat = ctx.M.lampGlow;
  const lamp = mesh(new THREE.BoxGeometry(0.42, 0.55, 0.42), lampMat, 0.76, h - 0.72, 0, false, false);
  const cap = mesh(new THREE.ConeGeometry(0.36, 0.3, 4).rotateY(PI / 4), M.iron, 0.76, h - 0.34, 0);
  g.add(lamp, cap);
  ctx.lamps.push(lamp);
  g.position.set(x, y, z);
  parent.add(g);
  if (withLight) {
    const l = new THREE.PointLight(0xffc070, 0, 26, 1.8); l.position.set(x + 0.76, y + h - 0.7, z);
    parent.add(l);
    ctx.lights.push({ light: l, day: 0, night: 18 });
  }
  return g;
}
function addTorch(ctx, parent, x, y, z, withLight = false, scale = 1) {
  const { M } = ctx;
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.07, 0.1, 1.1, 6), M.woodDark, 0, 0.55, 0));
  const bowl = mesh(new THREE.CylinderGeometry(0.26, 0.14, 0.28, 8), M.iron, 0, 1.2, 0);
  g.add(bowl);
  g.position.set(x, y, z); g.scale.setScalar(scale);
  parent.add(g);
  ctx.addFlame(parent, x, y + 1.42 * scale, z, 0.9 * scale, withLight, 16);
  return g;
}

// ---------------------------------------------------------------------------
// 여명 마을
// ---------------------------------------------------------------------------
export function buildVillage(ctx) {
  const { M, scene } = ctx;
  const V = WORLD.village; const y0 = ctx.heightAt(V.x, V.z);
  const g = new THREE.Group(); g.name = 'village'; scene.add(g);
  ctx.scene.add(g);

  // 광장 자갈 바닥
  const plazaMat = ctx.tileMat(M.cobble, 7, 7);
  const plaza = mesh(new THREE.CircleGeometry(23, 56).rotateX(-PI / 2), plazaMat, 0, y0 + 0.05, 70, false, true);
  plaza.material = plazaMat.clone(); plaza.material.color.set(0xcfc8bb);
  g.add(plaza);
  const ringMat = ctx.tileMat(M.cobble, 7, 7);
  const ring = mesh(new THREE.RingGeometry(23, 27, 56).rotateX(-PI / 2), ringMat, 0, y0 + 0.04, 70, false, true);
  ring.material = ringMat.clone(); ring.material.color.set(0xb9b3a6); g.add(ring);

  // ---- 중앙 분수 ----
  const F = new THREE.Group(); F.position.set(0, y0, 70);
  F.add(mesh(texBox(0.2, 0.1, 0.2), M.stone, 0, 0, 0));
  F.add(mesh(scaleUV(new THREE.CylinderGeometry(4.4, 4.8, 1.0, 24), 5, 0.6), M.marble, 0, 0.5, 0));
  F.add(mesh(new THREE.TorusGeometry(4.5, 0.28, 10, 28).rotateX(PI / 2), M.marble, 0, 1.02, 0));
  F.add(mesh(scaleUV(new THREE.CylinderGeometry(0.75, 1.0, 3.4, 12), 2, 2), M.marble, 0, 2.2, 0));
  F.add(mesh(scaleUV(new THREE.CylinderGeometry(2.2, 1.4, 0.5, 18), 3, 0.5), M.marble, 0, 3.5, 0));
  F.add(mesh(new THREE.TorusGeometry(2.25, 0.16, 8, 22).rotateX(PI / 2), M.marble, 0, 3.74, 0));
  F.add(mesh(scaleUV(new THREE.CylinderGeometry(0.35, 0.5, 1.4, 10), 1, 1), M.marble, 0, 4.5, 0));
  const orb = mesh(new THREE.SphereGeometry(0.55, 16, 12), M.fountainCrystal, 0, 5.4, 0, false, false);
  F.add(orb);
  // 물 수반
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x49b6e8, transparent: true, opacity: 0.8, roughness: 0.1, metalness: 0.2, emissive: 0x1b5e85, emissiveIntensity: 0.55 });
  const water1 = mesh(new THREE.CircleGeometry(4.1, 28).rotateX(-PI / 2), waterMat, 0, 0.92, 0, false, false);
  const water2 = mesh(new THREE.CircleGeometry(2.05, 20).rotateX(-PI / 2), waterMat, 0, 3.7, 0, false, false);
  F.add(water1, water2);
  // 물줄기 4개
  for (let i = 0; i < 4; i++) {
    const a = i * PI / 2 + PI / 4;
    const stream = mesh(new THREE.CylinderGeometry(0.07, 0.11, 2.8, 6), waterMat, cos(a) * 2.0, 2.3, sin(a) * 2.0, false, false);
    stream.rotation.z = cos(a) * 0.55; stream.rotation.x = -sin(a) * 0.55;
    F.add(stream);
  }
  g.add(F);
  ctx.addCircle(0, 70, 5.0);
  ctx.animated.push((dt, t) => {
    orb.rotation.y += dt * 0.6; orb.position.y = 5.4 + sin(t * 2) * 0.12;
    water2.position.y = 3.7 + sin(t * 2.2) * 0.03;
    if (Math.random() < dt * 14) {
      const a = Math.random() * PI * 2; const r = Math.random() * 3.8;
      ctx.burst(new THREE.Vector3(cos(a) * r, y0 + 1.0, 70 + sin(a) * r), 1, { color: [0.65, 0.88, 1.0], speed: 0.8, up: 1.6, life: 0.7, size: 0.16, gravity: 4 });
    }
    if (Math.random() < dt * 4) ctx.burst(new THREE.Vector3(0, y0 + 5.6, 70), 1, { color: [0.6, 0.9, 1], speed: 0.5, up: 0.6, life: 0.9, size: 0.14, gravity: -0.2 });
  });

  // ---- 건물: 여관 · 대장장이 · 길드 회관 ----
  buildHouse(ctx, g, {
    x: -26, z: 90, ry: 0.75, w: 12, d: 8.5, h: 4.4, roofH: 3.4, wall: 'timber', roofMat: M.roof, chimney: true,
    sign: ['여명의 멧돼지', '여관 · TAVERN'], lantern: true, windowsFront: 3, windowsSide: 2,
  });
  buildHouse(ctx, g, {
    x: 26, z: 90, ry: -0.75, w: 11, d: 8, h: 3.8, roofH: 2.8, wall: 'stone-low', roofMat: M.roofSlate, chimney: true,
    sign: ['가렌의 대장간', 'BLACKSMITH'], lantern: true, windowsFront: 2, windowsSide: 1,
  });
  buildHouse(ctx, g, {
    x: 0, z: 28, ry: 0, w: 17, d: 12, h: 6.2, roofH: 4.6, wall: 'stone', roofMat: M.roofSlate, towers: true,
    sign: ['모험자 길드', 'ADVENTURERS GUILD'], lantern: true, windowsFront: 4, windowsSide: 3, steps: true,
  });

  // ---- 대장장이 용광로 & 모루 ----
  const forgePos = new THREE.Vector3(18.5, y0, 83.5);
  const fg = new THREE.Group(); fg.position.copy(forgePos); fg.rotation.y = -0.75;
  fg.add(mesh(texBox(3.0, 1.8, 2.4, 2), M.stone, 0, 0.9, 0));
  const emberMat = new THREE.MeshStandardMaterial({ color: 0x3a1408, emissive: 0xff5a12, emissiveIntensity: 2.2, roughness: 0.8 });
  fg.add(mesh(new THREE.BoxGeometry(1.8, 0.5, 1.4), emberMat, 0, 1.85, 0));
  fg.add(mesh(new THREE.BoxGeometry(2.4, 1.2, 0.7), M.stone, 0, 2.7, -0.85));
  // 굴뚝
  fg.add(mesh(texBox(1.1, 4.2, 1.1, 2), M.stone, 0, 4.0, -0.9));
  // 모루
  const anvil = new THREE.Group();
  anvil.add(mesh(new THREE.BoxGeometry(0.5, 0.55, 0.5), M.woodDark, 0, 0.28, 0));
  anvil.add(mesh(new THREE.BoxGeometry(0.9, 0.3, 0.45), M.iron, 0, 0.72, 0));
  anvil.add(mesh(new THREE.ConeGeometry(0.28, 0.8, 4).rotateZ(-PI / 2), M.iron, 0.8, 0.75, 0));
  anvil.position.set(2.3, 0, 1.3); anvil.rotation.y = 0.4;
  fg.add(anvil);
  // 무기 거치대
  const rack = new THREE.Group();
  rack.add(mesh(new THREE.BoxGeometry(2.6, 0.15, 0.15), M.woodDark, 0, 1.6, 0));
  rack.add(mesh(new THREE.BoxGeometry(2.6, 0.15, 0.15), M.woodDark, 0, 0.3, 0));
  for (let i = 0; i < 3; i++) {
    rack.add(mesh(new THREE.BoxGeometry(0.1, 2.2, 0.1), M.woodDark, -1.25 + i * 1.25, 1.0, 0));
    if (i < 2) rack.add(mesh(new THREE.BoxGeometry(0.14, 1.7, 0.05), M.metal, -0.62 + i * 1.25, 1.15, 0.12));
  }
  rack.position.set(-2.6, 0, 1.2); rack.rotation.y = 0.2;
  fg.add(rack);
  g.add(fg);
  ctx.addCircle(18.5, 83.5, 2.6);
  ctx.lights.push({ light: (() => { const l = new THREE.PointLight(0xff7a2a, 0, 16, 1.8); l.position.set(18.5, y0 + 2.6, 83.5); g.add(l); return l; })(), day: 8, night: 16 });
  ctx.animated.push((dt, t) => {
    emberMat.emissiveIntensity = 1.9 + sin(t * 9) * 0.4 + Math.random() * 0.3;
    if (Math.random() < dt * 16) ctx.burst(new THREE.Vector3(18.5 + (Math.random() - 0.5) * 1.6, y0 + 2.3, 83.5 + (Math.random() - 0.5) * 1.2), 1, { color: [1, 0.5, 0.15], speed: 0.8, up: 2.4, life: 1.0, size: 0.18, gravity: -0.6 });
    if (Math.random() < dt * 5) ctx.burst(new THREE.Vector3(18.0, y0 + 6.3, 82.6), 1, { color: [0.5, 0.5, 0.55], speed: 0.5, up: 1.2, life: 2.4, size: 0.9, gravity: -0.4, alpha: 0.25 });
  });

  // ---- 시장 노점 2곳 ----
  for (const [sx, sz, ry, c1, c2] of [[-15.5, 54, 0.5, 0xa5232d, 0xf3e8d0], [15.5, 54, -0.5, 0x254b8a, 0xf3e8d0]]) {
    const st = new THREE.Group(); st.position.set(sx, y0, sz); st.rotation.y = ry;
    for (const [px, pz] of [[-1.9, -1.1], [1.9, -1.1], [-1.9, 1.1], [1.9, 1.1]]) {
      st.add(mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.7, 6), M.woodDark, px, 1.35, pz));
    }
    st.add(mesh(texBox(3.9, 0.8, 2.4, 2), M.wood, 0, 0.6, 0));
    // 줄무늬 천막
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshStandardMaterial({ color: i % 2 ? c2 : c1, roughness: 0.9, side: THREE.DoubleSide });
      const panel = mesh(new THREE.BoxGeometry(0.68, 0.06, 3.3), mat, -1.7 + i * 0.68, 2.85, 0.1, true, false);
      panel.rotation.x = 0.16;
      st.add(panel);
    }
    st.add(mesh(new THREE.BoxGeometry(0.14, 0.14, 3.4), M.woodDark, -2.0, 2.95, 0.1));
    st.add(mesh(new THREE.BoxGeometry(0.14, 0.14, 3.4), M.woodDark, 2.0, 2.95, 0.1));
    // 상품: 과일·빵·물약
    const fruitCols = [0xe04b3c, 0xf7c948, 0x7ac74f, 0xe07b39, 0x9b59b6];
    for (let i = 0; i < 16; i++) {
      const fm = new THREE.MeshStandardMaterial({ color: fruitCols[i % fruitCols.length], roughness: 0.6 });
      const f = mesh(new THREE.SphereGeometry(0.13 + (i % 3) * 0.02, 8, 6), fm, -1.4 + (i % 8) * 0.38, 1.06, -0.5 + Math.floor(i / 8) * 0.55 + ((i % 2) * 0.12), true, false);
      st.add(f);
    }
    for (let i = 0; i < 3; i++) {
      const pot = mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.32, 8), new THREE.MeshStandardMaterial({ color: i === 0 ? 0xd63b3b : i === 1 ? 0x3b7fd6 : 0x44c27a, emissive: i === 0 ? 0x550000 : i === 1 ? 0x001a55 : 0x004422, roughness: 0.2 }), 1.2 + i * 0.35, 1.16, -0.6, true, false);
      st.add(pot);
    }
    g.add(st);
    ctx.addCircle(sx, sz, 2.2);
  }
  addBarrel(g, M, -11.5, y0, 91, 1); addBarrel(g, M, -10.4, y0, 92.4, 0.85); addCrate(g, M, 11.2, y0, 92, 1.1, 0.4); addCrate(g, M, 12.5, y0, 91.2, 0.8, 0.9);
  addBarrel(g, M, 18, y0, 78.5, 1); addCrate(g, M, -19, y0, 80.5, 0.9, 0.3);

  // ---- 가로등 (광장 둘레) ----
  const lampAngles = [0.45, 1.15, 1.85, 2.6, 3.4, 4.1, 4.85, 5.55];
  lampAngles.forEach((a, i) => {
    addLampPost(ctx, g, cos(a) * 24, y0, 70 + sin(a) * 24, i === 2 || i === 6, 3.8);
  });
  // 벤치
  for (let i = 0; i < 4; i++) {
    const a = i * PI / 2 + PI / 4; const bx = cos(a) * 12, bz = 70 + sin(a) * 12;
    const b = new THREE.Group();
    b.add(mesh(texBox(2.4, 0.14, 0.6, 2), M.wood, 0, 0.55, 0));
    b.add(mesh(texBox(2.4, 0.5, 0.12, 2), M.wood, 0, 0.95, -0.28));
    for (const lx of [-1.0, 1.0]) b.add(mesh(new THREE.BoxGeometry(0.14, 0.55, 0.55), M.iron, lx, 0.28, 0));
    b.position.set(bx, y0, bz); b.rotation.y = -a + PI / 2;
    g.add(b);
  }
  // 울타리 (남쪽 입구 양옆)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const fx = side * (9 + i * 3.2), fz = 112 - i * 1.2;
      const fy = ctx.heightAt(fx, fz);
      g.add(mesh(new THREE.BoxGeometry(0.2, 1.3, 0.2), M.woodDark, fx, fy + 0.65, fz));
      g.add(mesh(texBox(3.3, 0.14, 0.1, 2), M.wood, fx + side * 1.6, fy + 0.9, fz - side * 0.6));
      g.add(mesh(texBox(3.3, 0.14, 0.1, 2), M.wood, fx + side * 1.6, fy + 0.45, fz - side * 0.6));
    }
  }
  // 안내 표지판 (입구)
  const sp = new THREE.Group();
  sp.add(mesh(new THREE.CylinderGeometry(0.11, 0.14, 2.8, 6), M.woodDark, 0, 1.4, 0));
  const signMat = new THREE.MeshStandardMaterial({ map: signTexture(['에테리아', '여명 마을'], '#3c2a18', '#f4d58a', 256, 140), roughness: 0.8 });
  sp.add(mesh(new THREE.BoxGeometry(2.2, 1.2, 0.14), signMat, 0, 2.6, 0.05));
  sp.position.set(5.5, y0, 106); sp.rotation.y = 0.35;
  g.add(sp);
  // 장식수 (마을 안 작은 나무 몇 그루)
  ctx.plantTree(g, 34, 70, 1.15, 'oak');
  ctx.plantTree(g, -34, 68, 1.0, 'oak');
  ctx.plantTree(g, 28, 56, 0.9, 'oak');
  ctx.plantTree(g, -29, 52, 1.05, 'oak');
  return g;
}

function buildHouse(ctx, parent, o) {
  const { M } = ctx;
  const gy = ctx.heightAt(o.x, o.z);
  const grp = new THREE.Group(); grp.position.set(o.x, gy, o.z); grp.rotation.y = o.ry || 0;
  const { w, d, h, roofH } = o;
  grp.add(mesh(texBox(w + 0.8, 0.7, d + 0.8, 2), M.stone, 0, 0.35, 0));
  if (o.wall === 'timber') {
    grp.add(mesh(texBox(w, h, d, 3).translate(0, 0, 0), M.plaster, 0, 0.7 + h / 2, 0));
    // 목재 골조
    const beam = (bw, bh, bd, bx, by, bz) => grp.add(mesh(new THREE.BoxGeometry(bw, bh, bd), M.woodDark, bx, by, bz));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) beam(0.32, h, 0.32, sx * (w / 2), 0.7 + h / 2, sz * (d / 2));
    for (const sx of [-1, 1]) beam(0.3, h, 0.3, sx * w / 2, 0.7 + h / 2, 0);
    for (const yy of [0.85, 0.7 + h - 0.1]) { beam(w + 0.2, 0.26, 0.3, 0, yy, d / 2); beam(w + 0.2, 0.26, 0.3, 0, yy, -d / 2); beam(0.3, 0.26, d + 0.2, w / 2, yy, 0); beam(0.3, 0.26, d + 0.2, -w / 2, yy, 0); }
    // 대각선 가새
    for (const sx of [-1, 1]) {
      const brace = mesh(new THREE.BoxGeometry(0.2, 3.2, 0.22), M.woodDark, sx * w * 0.28, 0.7 + h / 2, d / 2 + 0.02);
      brace.rotation.z = sx * 0.65; grp.add(brace);
    }
  } else if (o.wall === 'stone-low') {
    grp.add(mesh(texBox(w, h * 0.55, d, 2.5), M.stone, 0, 0.7 + h * 0.275, 0));
    grp.add(mesh(texBox(w * 0.98, h * 0.45, d * 0.98, 3), M.wood, 0, 0.7 + h * 0.55 + h * 0.225, 0));
    for (const sz of [-1, 1]) grp.add(mesh(new THREE.BoxGeometry(w + 0.2, 0.24, 0.3), M.woodDark, 0, 0.7 + h * 0.55, sz * d / 2));
  } else {
    grp.add(mesh(texBox(w, h, d, 2.5), M.stone, 0, 0.7 + h / 2, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) grp.add(mesh(texBox(1.1, h + 0.3, 1.1, 2), M.stone, sx * w / 2, 0.7 + h / 2, sz * d / 2));
    for (const sz of [-1, 1]) grp.add(mesh(new THREE.BoxGeometry(w + 0.3, 0.35, 0.4), M.stone, 0, 0.7 + h * 0.52, sz * d / 2));
  }
  // 박공 지붕
  const half = w / 2, rise = roofH, slopeLen = Math.sqrt(half * half + rise * rise) + 0.5, ang = Math.atan2(rise, half);
  const roofM = o.roofMat || M.roof;
  const L = mesh(texBox(slopeLen, 0.34, d + 1.5, 2.5), roofM, -half / 2 - 0.1, 0.7 + h + rise / 2, 0);
  L.rotation.z = ang;
  const R = mesh(texBox(slopeLen, 0.34, d + 1.5, 2.5), roofM, half / 2 + 0.1, 0.7 + h + rise / 2, 0);
  R.rotation.z = -ang;
  grp.add(L, R);
  grp.add(mesh(new THREE.BoxGeometry(0.4, 0.4, d + 1.7), M.woodDark, 0, 0.7 + h + rise + 0.05, 0));
  // 박공 삼각 벽
  for (const sz of [-1, 1]) {
    const tri = new THREE.Shape();
    tri.moveTo(-half, 0); tri.lineTo(half, 0); tri.lineTo(0, rise); tri.closePath();
    const tg = new THREE.ShapeGeometry(tri);
    const tm = mesh(tg, o.wall === 'timber' ? M.plaster : M.stone, 0, 0.7 + h, sz * (d / 2 - 0.01));
    if (sz < 0) tm.rotation.y = PI;
    grp.add(tm);
  }
  // 굴뚝
  if (o.chimney) {
    grp.add(mesh(texBox(1.15, rise + 2.6, 1.15, 2), M.stone, w * 0.28, 0.7 + h + rise / 2 + 0.9, -d * 0.22));
    ctx.animated.push((dt) => {
      if (Math.random() < dt * 3) {
        const wp = new THREE.Vector3(w * 0.28, 0.7 + h + rise + 2.2, -d * 0.22).applyAxisAngle(new THREE.Vector3(0, 1, 0), o.ry).add(grp.position);
        ctx.burst(wp, 1, { color: [0.75, 0.75, 0.8], speed: 0.4, up: 1.0, life: 2.6, size: 1.1, gravity: -0.3, alpha: 0.22 });
      }
    });
  }
  // 문 (앞면 +z)
  const doorMat = M.woodDark;
  grp.add(mesh(texBox(1.7, 2.7, 0.25, 2), doorMat, 0, 0.7 + 1.35, d / 2 + 0.05));
  grp.add(mesh(new THREE.BoxGeometry(2.3, 0.3, 0.4), M.stone, 0, 0.7 + 2.82, d / 2 + 0.05));
  grp.add(mesh(new THREE.SphereGeometry(0.09, 8, 6), M.gold, 0.5, 0.7 + 1.35, d / 2 + 0.2, false, false));
  if (o.steps) {
    grp.add(mesh(texBox(3.2, 0.25, 1.4, 2), M.stone, 0, 0.28, d / 2 + 0.9));
    grp.add(mesh(texBox(4.2, 0.25, 2.2, 2), M.stone, 0, 0.05, d / 2 + 1.4));
  }
  // 창문 발광
  const winMat = M.windowMat;
  const addWin = (wx, wy, wz, ry = 0) => {
    const wm = mesh(new THREE.PlaneGeometry(1.15, 1.7), winMat, wx, wy, wz, false, false);
    wm.rotation.y = ry; grp.add(wm);
    const frame = mesh(new THREE.BoxGeometry(1.35, 1.9, 0.12), M.woodDark, wx, wy, wz, false, false);
    frame.rotation.y = ry; frame.translateZ(-0.04); grp.add(frame);
  };
  const nf = o.windowsFront ?? 2;
  for (let i = 0; i < nf; i++) {
    const wx = (i - (nf - 1) / 2) * (w / (nf + 0.6)) * 1.1;
    if (Math.abs(wx) > 1.3) addWin(wx, 0.7 + h * 0.55, d / 2 + 0.08);
  }
  const ns = o.windowsSide ?? 1;
  for (let i = 0; i < ns; i++) {
    const wz = (i - (ns - 1) / 2) * (d / (ns + 0.5));
    addWin(w / 2 + 0.08, 0.7 + h * 0.55, wz, PI / 2);
    addWin(-w / 2 - 0.08, 0.7 + h * 0.55, wz, -PI / 2);
  }
  // 간판
  if (o.sign) {
    const sm = new THREE.MeshStandardMaterial({ map: signTexture(o.sign, '#3d2716', '#f3d388', 320, 180), roughness: 0.75 });
    const sg = new THREE.Group();
    sg.add(mesh(new THREE.BoxGeometry(2.9, 1.5, 0.14), sm, 0, 0, 0));
    sg.add(mesh(new THREE.BoxGeometry(3.1, 0.16, 0.2), M.woodDark, 0, 0.82, 0));
    sg.add(mesh(new THREE.BoxGeometry(3.1, 0.16, 0.2), M.woodDark, 0, -0.82, 0));
    sg.position.set(-w / 2 - 0.9, 0.7 + h * 0.85, d / 2 + 0.5);
    sg.rotation.y = -0.5;
    grp.add(sg);
    grp.add(mesh(new THREE.BoxGeometry(1.6, 0.12, 0.12), M.iron, -w / 2 - 0.1, 0.7 + h * 0.85 + 0.85, d / 2 + 0.5));
  }
  // 양쪽 탑 (길드 회관)
  if (o.towers) {
    for (const sx of [-1, 1]) {
      const tw = new THREE.Group(); tw.position.set(sx * (w / 2 + 0.6), 0, d / 2 - 0.4);
      tw.add(mesh(scaleUV(new THREE.CylinderGeometry(2.3, 2.5, h + 5, 12), 4, 5), M.stone, 0, 0.7 + (h + 5) / 2, 0));
      tw.add(mesh(scaleUV(new THREE.ConeGeometry(2.9, 4.2, 12), 5, 2), M.roofSlate, 0, 0.7 + h + 5 + 2.1, 0));
      tw.add(mesh(new THREE.PlaneGeometry(0.9, 1.5), M.windowMat, 0, 0.7 + h + 2.2, 2.42, false, false));
      grp.add(tw);
    }
    ctx.addBanner(grp, -w / 2 - 0.5, 0.7 + 3.2, d / 2 + 2.95, 0, 1.7, 4.2, M.bannerBlue);
    ctx.addBanner(grp, w / 2 + 0.5, 0.7 + 3.2, d / 2 + 2.95, 0, 1.7, 4.2, M.bannerBlue);
  }
  if (o.lantern) {
    const lg = new THREE.Group();
    lg.add(mesh(new THREE.BoxGeometry(0.1, 0.1, 0.9), M.iron, 0.85, 0.7 + 2.9, d / 2 + 0.45));
    lg.add(mesh(new THREE.BoxGeometry(0.38, 0.5, 0.38), M.lampGlow, 1.25, 0.7 + 2.62, d / 2 + 0.45, false, false));
    grp.add(lg);
  }
  parent.add(grp);
  ctx.addCircle(o.x, o.z, Math.max(w, d) * 0.53);
  return grp;
}

// ---------------------------------------------------------------------------
// 에테리아 성채
// ---------------------------------------------------------------------------
export function buildCastle(ctx) {
  const { M, scene } = ctx;
  const Y = 8;
  const g = new THREE.Group(); g.position.set(0, Y, -120); g.name = 'castle'; scene.add(g);
  const add = (geo, mat, x, y, z, cast = true, rec = true) => { const m = mesh(geo, mat, x, y, z, cast, rec); g.add(m); return m; };

  // 성채 마당 포석
  add(new THREE.CircleGeometry(44, 48).rotateX(-PI / 2), ctx.tileMat(M.cobble, 12, 12), 0, 0.06, -2, false, true);
  // 안뜰 잔디 사각형 약간
  // ---- 성벽 (local: x -46..46, z -44..44, 남쪽 = +z 44) ----
  const H = 12, T = 3;
  add(texBox(37, H, T, 3), M.brick, -27.5, H / 2, 44);
  add(texBox(37, H, T, 3), M.brick, 27.5, H / 2, 44);
  add(texBox(92, H, T, 3), M.brick, 0, H / 2, -44);
  add(texBox(T, H, 80, 3), M.brick, 46, H / 2, 0);
  add(texBox(T, H, 80, 3), M.brick, -46, H / 2, 0);
  // 성벽 하단 보강 토대
  add(texBox(38, 1.4, T + 1.2, 3), M.stone, -27.5, 0.7, 44);
  add(texBox(38, 1.4, T + 1.2, 3), M.stone, 27.5, 0.7, 44);
  add(texBox(94, 1.4, T + 1.2, 3), M.stone, 0, 0.7, -44);
  add(texBox(T + 1.2, 1.4, 82, 3), M.stone, 46, 0.7, 0);
  add(texBox(T + 1.2, 1.4, 82, 3), M.stone, -46, 0.7, 0);

  // ---- 성벽 여장 (merlons) instanced ----
  const merlonX = new THREE.InstancedMesh(texBox(1.7, 1.5, T + 0.4, 1.5), M.brick, 120);
  const merlonZ = new THREE.InstancedMesh(texBox(T + 0.4, 1.5, 1.7, 1.5), M.brick, 120);
  let ix = 0, iz = 0; const dummy = new THREE.Object3D();
  const putM = (inst, idx, x, y, z) => { dummy.position.set(x, y, z); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); inst.setMatrixAt(idx, dummy.matrix); };
  for (let x = -45; x <= 45; x += 3.2) {
    if (!(x > -10 && x < 10)) putM(merlonX, ix++, x, H + 0.75, 44);
    putM(merlonX, ix++, x, H + 0.75, -44);
  }
  for (let z = -43; z <= 43; z += 3.2) { putM(merlonZ, iz++, 46, H + 0.75, z); putM(merlonZ, iz++, -46, H + 0.75, z); }
  merlonX.count = ix; merlonZ.count = iz;
  merlonX.castShadow = true; merlonZ.castShadow = true; merlonX.receiveShadow = true; merlonZ.receiveShadow = true;
  g.add(merlonX, merlonZ);

  // ---- 모서리 탑 4개 ----
  const towerPos = [[-46, -44], [46, -44], [-46, 44], [46, 44]];
  for (const [tx, tz] of towerPos) {
    const tw = new THREE.Group(); tw.position.set(tx, 0, tz);
    tw.add(mesh(scaleUV(new THREE.CylinderGeometry(7.4, 8.2, 6, 16), 8, 1.5), M.stone, 0, 3, 0));
    tw.add(mesh(scaleUV(new THREE.CylinderGeometry(6.8, 7.4, 14, 16), 9, 3), M.stone, 0, 13, 0));
    tw.add(mesh(scaleUV(new THREE.CylinderGeometry(8.0, 8.0, 1.4, 16), 9, 0.8), M.brick, 0, 20.7, 0));
    // 탑 꼭대기 여장 링
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * PI * 2;
      tw.add(mesh(texBox(1.5, 1.5, 1.5, 1.5), M.brick, cos(a) * 7.6, 21.9, sin(a) * 7.6));
    }
    tw.add(mesh(scaleUV(new THREE.ConeGeometry(8.6, 9.5, 16), 6, 3), M.roofSlate, 0, 21.5 + 4.75 + 0.4, 0));
    tw.add(mesh(new THREE.CylinderGeometry(0.1, 0.14, 2.4, 6), M.gold, 0, 31.6, 0));
    tw.add(mesh(new THREE.SphereGeometry(0.42, 10, 8), M.gold, 0, 32.9, 0));
    // 창문
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2 + PI / 4;
      const wm = mesh(new THREE.PlaneGeometry(1.1, 1.8), M.windowMat, cos(a) * 7.0, 14.5, sin(a) * 7.0, false, false);
      wm.rotation.y = PI / 2 - a; tw.add(wm);
      const wm2 = mesh(new THREE.PlaneGeometry(1.0, 1.6), M.windowMat, cos(a) * 7.3, 8.5, sin(a) * 7.3, false, false);
      wm2.rotation.y = PI / 2 - a; tw.add(wm2);
    }
    g.add(tw);
    ctx.addCircle(tx, tz - 120, 8.2);
  }

  // ---- 성문 초소 (남쪽 게이트) ----
  for (const sx of [-1, 1]) {
    const gw = new THREE.Group(); gw.position.set(sx * 11.5, 0, 45.5);
    gw.add(mesh(scaleUV(new THREE.CylinderGeometry(5.4, 5.8, 17, 14), 7, 4), M.stone, 0, 8.5, 0));
    gw.add(mesh(scaleUV(new THREE.CylinderGeometry(6.1, 6.1, 1.2, 14), 7, 0.7), M.brick, 0, 17.6, 0));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; gw.add(mesh(texBox(1.2, 1.2, 1.2, 1.2), M.brick, cos(a) * 5.7, 18.6, sin(a) * 5.7)); }
    gw.add(mesh(scaleUV(new THREE.ConeGeometry(6.7, 7.6, 14), 5, 2.5), M.roofSlate, 0, 19.3 + 3.8, 0));
    const wm = mesh(new THREE.PlaneGeometry(1.0, 1.5), M.windowMat, 0, 12.5, 5.72, false, false); gw.add(wm);
    g.add(gw);
    ctx.addBanner(g, sx * 11.5, 11.5, 45.5 + 5.95, 0, 2.2, 5.4, M.banner);
    ctx.addBanner(g, sx * 11.5, 11.5, 45.5 - 5.95, PI, 2.2, 5.4, M.banner);
  }
  // 게이트 상부 & 아치
  add(texBox(14, 6, 4, 2.5), M.brick, 0, 15, 45);
  add(texBox(24, 1.5, 5, 2), M.stone, 0, 17.2, 45);
  for (let i = 0; i < 8; i++) add(texBox(1.5, 1.4, 1.5, 1.2), M.brick, -10.5 + i * 3, 18.55, 45);
  const archRing = mesh(new THREE.TorusGeometry(5.2, 1.1, 8, 16, PI), M.stone, 0, 10.4, 45.2);
  g.add(archRing);
  // 게이트 안쪽 어두운 천장(통로 분위기)
  add(texBox(10.4, 0.4, 4, 2), M.stone, 0, 13.2, 45.2, false, false);
  // 내려가는 철문 (portcullis)
  for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(0.16, 7.4, 0.16), M.iron, -4 + i * 1.6, 10.4, 44.4);
  for (const yy of [7.4, 10.4]) add(new THREE.BoxGeometry(9.6, 0.2, 0.2), M.iron, 0, yy, 44.4);
  // 도개교
  add(texBox(10, 0.4, 12, 2), M.wood, 0, 0.22, 52);
  for (const sx of [-5.3, 5.3]) add(texBox(0.4, 0.8, 12, 2), M.woodDark, sx, 0.55, 52);
  // 사슬
  for (const sx of [-1, 1]) {
    const ch = mesh(new THREE.CylinderGeometry(0.12, 0.12, 10.5, 6), M.iron, sx * 5.4, 3.4, 49.5);
    ch.rotation.x = 0.55; ch.rotation.z = sx * 0.12; g.add(ch);
  }
  // 게이트 양 옆 화로
  addTorch(ctx, g, -15.5, 0.3, 47.8, false, 1.6);
  addTorch(ctx, g, 15.5, 0.3, 47.8, false, 1.6);

  // ---- 안뜰 화로 4개 ----
  const brazierPos = [[-18, 22], [18, 22], [-18, -4], [18, -4]];
  brazierPos.forEach(([bx, bz], i) => {
    const b = new THREE.Group(); b.position.set(bx, 0, bz);
    b.add(mesh(scaleUV(new THREE.CylinderGeometry(0.9, 1.2, 1.5, 10), 3, 1), M.stone, 0, 0.75, 0));
    b.add(mesh(new THREE.CylinderGeometry(1.2, 0.7, 0.7, 12, 1, true), M.iron, 0, 1.85, 0));
    b.add(mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.25, 12), M.iron, 0, 1.55, 0));
    const coals = mesh(new THREE.SphereGeometry(0.8, 10, 6), new THREE.MeshStandardMaterial({ color: 0x2a1008, emissive: 0xff5a1a, emissiveIntensity: 2.2, roughness: 0.9 }), 0, 1.7, 0, false, false);
    b.add(coals);
    g.add(b);
  });
  brazierPos.forEach(([bx, bz], i) => {
    ctx.addFlame(g, bx, 2.1, bz, 2.0, i === 0 || i === 1, 30, Y);
  });

  // ---- 본성 (Keep) ----
  const K = new THREE.Group(); K.position.set(0, 0, -26);
  K.add(mesh(texBox(28, 1.2, 26, 3), M.stone, 0, 0.6, 0));
  K.add(mesh(texBox(26, 22, 22, 3), M.stone, 0, 12.2, 0));
  // 모서리 소탑
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    K.add(mesh(scaleUV(new THREE.CylinderGeometry(3.3, 3.6, 26, 12), 5, 5), M.stone, sx * 12, 14, sz * 10));
    K.add(mesh(scaleUV(new THREE.ConeGeometry(4.2, 5.5, 12), 4, 2), M.roofSlate, sx * 12, 27 + 2.75, sz * 10));
  }
  // 중앙 첨탑
  K.add(mesh(texBox(15, 7, 13, 3), M.stone, 0, 24, 0));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; K.add(mesh(texBox(1.3, 1.3, 1.3, 1.2), M.brick, cos(a) * 7.4 * (Math.abs(cos(a)) > 0.7 ? 1 : 1.5), 27.6, sin(a) * 6.4 * (Math.abs(sin(a)) > 0.7 ? 1 : 1.5))); }
  K.add(mesh(scaleUV(new THREE.ConeGeometry(11, 13, 4), 5, 3), M.roofSlate, 0, 27.5 + 6.5, 0).rotateY(PI / 4));
  K.add(mesh(new THREE.CylinderGeometry(0.12, 0.16, 3, 6), M.gold, 0, 42.5, 0));
  K.add(mesh(new THREE.SphereGeometry(0.5, 10, 8), M.gold, 0, 44.2, 0));
  // 장대한 입구 (남쪽 +z)
  K.add(mesh(texBox(8, 11, 1.2, 2.5), M.stone, 0, 5.5, 11.3));
  K.add(mesh(new THREE.PlaneGeometry(5, 8), new THREE.MeshBasicMaterial({ color: 0x0b0a0c }), 0, 4.0, 11.95, false, false));
  K.add(mesh(new THREE.TorusGeometry(2.5, 0.55, 8, 14, PI), M.gold, 0, 8.0, 12.0));
  K.add(mesh(texBox(12, 0.4, 3, 2), M.stone, 0, 0.3, 13.4));
  K.add(mesh(texBox(14, 0.4, 4.4, 2), M.stone, 0, 0.1, 14.2));
  // 장미 창 & 큰 창문들
  const rose = mesh(new THREE.CircleGeometry(2.4, 24), M.windowMat, 0, 16.5, 11.05, false, false); K.add(rose);
  for (const sx of [-8, 8]) {
    for (const yy of [7, 14, 19.5]) {
      const wm = mesh(new THREE.PlaneGeometry(1.3, 2.4), M.windowMat, sx, yy, 11.05, false, false); K.add(wm);
    }
    const wm2 = mesh(new THREE.PlaneGeometry(1.2, 2.2), M.windowMat, sx, 13, -11.05, false, false); wm2.rotation.y = PI; K.add(wm2);
  }
  // 깃발
  ctx.addBanner(K, -5.2, 4.5, 11.9, 0, 1.8, 5.8, M.bannerBlue);
  ctx.addBanner(K, 5.2, 4.5, 11.9, 0, 1.8, 5.8, M.bannerBlue);
  g.add(K);
  ctx.addBox(-13.5, 13.5, -120 - 37.5, -120 - 13.5);

  // ---- 본성 앞 아치 회랑 ----
  for (const px of [-11, -3.7, 3.7, 11]) {
    g.add(mesh(scaleUV(new THREE.CylinderGeometry(0.75, 0.9, 8, 10), 3, 3), M.marble, px, 4, 10.5));
    g.add(mesh(texBox(1.9, 0.5, 1.9, 1.5), M.marble, px, 8.2, 10.5));
    g.add(mesh(texBox(2.0, 0.4, 2.0, 1.5), M.marble, px, 0.2, 10.5));
  }
  for (const ax of [-7.35, 0, 7.35]) add(texBox(7.4, 0.6, 1.5, 2), M.marble, ax, 8.7, 10.5);

  // ---- 성벽 안쪽 깃발 & 횃불 ----
  for (const bx of [-30, 30]) ctx.addBanner(g, bx, 6.2, 43.2, 0, 2.2, 5.6, M.banner);
  for (const bx of [-30, -18, 18, 30]) addTorch(ctx, g, bx, 3.2, 42.2, bx === -18, 1.3);
  for (const bz of [-30, 0, 30]) { addTorch(ctx, g, -44.2, 3.2, bz, false, 1.2); addTorch(ctx, g, 44.2, 3.2, bz, false, 1.2); }
  // 성벽 밖 횃불
  for (const bx of [-36, -20, 20, 36]) addTorch(ctx, g, bx, 3.4, 46.0, false, 1.3);

  // ---- 콜라이더 (성벽) ----
  ctx.addBox(-46.5, -9, -79.5, -72.5);
  ctx.addBox(9, 46.5, -79.5, -72.5);
  ctx.addBox(-47.5, 47.5, -165.5, -158.5);
  ctx.addBox(43, 49, -165, -76);
  ctx.addBox(-49, -43, -165, -76);
  ctx.addCircle(-11.5, -120 + 45.5, 5.8);
  ctx.addCircle(11.5, -120 + 45.5, 5.8);
  // 성벽 위 랜턴(밤에 빛)
  const nightL = new THREE.PointLight(0xffb060, 0, 40, 1.6); nightL.position.set(0, 16, 34); g.add(nightL);
  ctx.lights.push({ light: nightL, day: 0, night: 20 });
  return g;
}

// ---------------------------------------------------------------------------
// 숲 · 개울 · 외나무다리 · 고인돌
// ---------------------------------------------------------------------------
export function buildForest(ctx) {
  const { M, scene } = ctx;
  const g = new THREE.Group(); g.name = 'forest'; scene.add(g);
  const rand = ctx.rng(1234);
  const streamX = (z) => WORLD.stream.x0 + WORLD.stream.amp * sin(z * WORLD.stream.freq);
  const waterY = (z) => ctx.heightAtNoStream(streamX(z), z) - 0.78;

  // ---- 나무 인스턴스 ----
  const oaks = [], pines = [];
  let attempts = 0;
  while ((oaks.length + pines.length) < 215 && attempts++ < 7000) {
    const x = (rand() * 2 - 1) * 250, z = (rand() * 2 - 1) * 250;
    const dW = Math.hypot(x - WORLD.forestW.x, z - WORLD.forestW.z);
    const dE = Math.hypot(x - WORLD.forestE.x, z - WORLD.forestE.z);
    const inForest = dW < WORLD.forestW.r * 0.95 || dE < WORLD.forestE.r * 0.95;
    const scatter = rand() < 0.06 && Math.hypot(x, z) < 240;
    if (!inForest && !scatter) continue;
    if (ctx.inExclusion(x, z, 4)) continue;
    if (z > WORLD.stream.zMin - 4 && z < WORLD.stream.zMax + 4 && Math.abs(x - streamX(z)) < 10) continue;
    const h = ctx.heightAt(x, z);
    if (h > 16 || h < -0.5) continue;
    if (Math.hypot(x - 0, z + 120) < 100) continue; // 성채 주변 정리
    const isPine = inForest ? rand() < 0.42 : rand() < 0.2;
    const s = 0.8 + rand() * 0.75;
    (isPine ? pines : oaks).push({ x, z, h, s, rot: rand() * PI * 2 });
  }
  // 마을·성채 근처 장식 나무 몇 그루
  for (const [x, z, s, t] of [[-52, 108, 1.1, 'oak'], [54, 112, 1.2, 'oak'], [66, 84, 0.9, 'pine'], [-64, 86, 1.0, 'pine'], [-52, 36, 1.1, 'oak'], [56, 30, 1.2, 'oak'], [60, -66, 1.15, 'pine'], [-58, -60, 1.0, 'pine']]) {
    const h = ctx.heightAt(x, z); const s2 = { x, z, h, s, rot: rand() * 6 };
    (t === 'pine' ? pines : oaks).push(s2);
  }
  const trunkGeo = new THREE.CylinderGeometry(0.34, 0.62, 3.6, 7).translate(0, 1.8, 0);
  scaleUV(trunkGeo, 2, 2);
  const trunkInst = new THREE.InstancedMesh(trunkGeo, M.bark, oaks.length + pines.length);
  trunkInst.castShadow = true; trunkInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  let ti = 0;
  const trunkColor = new THREE.Color();
  for (const t of [...oaks, ...pines]) {
    dummy.position.set(t.x, t.h - 0.15, t.z); dummy.rotation.set(0, t.rot, 0); dummy.scale.set(t.s, t.s, t.s); dummy.updateMatrix();
    trunkInst.setMatrixAt(ti, dummy.matrix);
    trunkColor.setHSL(0.08, 0.3, 0.28 + rand() * 0.12); trunkInst.setColorAt(ti, trunkColor);
    ti++;
  }
  trunkInst.instanceMatrix.needsUpdate = true; if (trunkInst.instanceColor) trunkInst.instanceColor.needsUpdate = true;
  g.add(trunkInst);

  // 참나무 잎 (덩어리 4개 병합)
  const oakLeaf = mergeGeos([
    xf(new THREE.IcosahedronGeometry(2.1, 1), { x: 0, y: 4.9, z: 0, sy: 0.82 }),
    xf(new THREE.IcosahedronGeometry(1.55, 1), { x: 1.45, y: 4.3, z: 0.5 }),
    xf(new THREE.IcosahedronGeometry(1.5, 1), { x: -1.3, y: 4.5, z: -0.6 }),
    xf(new THREE.IcosahedronGeometry(1.4, 1), { x: 0.2, y: 5.9, z: -0.7 }),
    xf(new THREE.IcosahedronGeometry(1.25, 1), { x: -0.4, y: 4.0, z: 1.35 }),
  ]);
  const oakInst = new THREE.InstancedMesh(oakLeaf, M.leavesOak, oaks.length);
  oakInst.castShadow = true; oakInst.receiveShadow = true;
  oaks.forEach((t, i) => {
    dummy.position.set(t.x, t.h - 0.15, t.z); dummy.rotation.set(0, t.rot, 0); dummy.scale.set(t.s, t.s * (0.9 + rand() * 0.25), t.s); dummy.updateMatrix();
    oakInst.setMatrixAt(i, dummy.matrix);
    trunkColor.setHSL(0.27 + rand() * 0.06, 0.42 + rand() * 0.15, 0.25 + rand() * 0.12); oakInst.setColorAt(i, trunkColor);
  });
  oakInst.instanceMatrix.needsUpdate = true; g.add(oakInst);

  // 소나무 잎 (원뿔 3단)
  const pineLeaf = mergeGeos([
    xf(new THREE.ConeGeometry(2.5, 3.0, 8), { y: 4.4 }),
    xf(new THREE.ConeGeometry(2.0, 2.6, 8), { y: 6.2 }),
    xf(new THREE.ConeGeometry(1.35, 2.3, 8), { y: 7.9 }),
  ]);
  const pineInst = new THREE.InstancedMesh(pineLeaf, M.leavesPine, pines.length);
  pineInst.castShadow = true; pineInst.receiveShadow = true;
  pines.forEach((t, i) => {
    dummy.position.set(t.x, t.h - 0.15, t.z); dummy.rotation.set(0, t.rot, 0); dummy.scale.set(t.s, t.s * (0.95 + rand() * 0.3), t.s); dummy.updateMatrix();
    pineInst.setMatrixAt(i, dummy.matrix);
    trunkColor.setHSL(0.36 + rand() * 0.05, 0.4 + rand() * 0.12, 0.2 + rand() * 0.1); pineInst.setColorAt(i, trunkColor);
  });
  pineInst.instanceMatrix.needsUpdate = true; g.add(pineInst);

  // ---- 개울(물줄기) ----
  const segs = 44, zA = WORLD.stream.zMin, zB = WORLD.stream.zMax;
  const pos = [], uvs = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const z = zA + (zB - zA) * (i / segs);
    const xc = streamX(z), w = WORLD.stream.width, y = waterY(z);
    pos.push(xc - w, y, z, xc + w, y, z);
    uvs.push(0, i / segs * 12, 1, i / segs * 12);
    if (i < segs) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  wg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  wg.setIndex(idx); wg.computeVertexNormals();
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x2b86bd, transparent: true, opacity: 0.7, roughness: 0.1, metalness: 0.3, emissive: 0x0f3c5c, emissiveIntensity: 0.55, side: THREE.DoubleSide });
  const water = new THREE.Mesh(wg, waterMat); water.receiveShadow = true; g.add(water);
  // 물결 하이라이트 (흰 반투명 점선면)
  const foamMat = new THREE.MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.16, side: THREE.DoubleSide });
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.8).rotateX(-PI / 2), foamMat);
  for (let i = 0; i < 24; i++) {
    const f = foam.clone(); const z = zA + Math.random() * (zB - zA);
    f.position.set(streamX(z) + (Math.random() - 0.5) * 7, waterY(z) + 0.03, z);
    g.add(f);
  }
  ctx.animated.push((dt, t) => {
    waterMat.emissiveIntensity = 0.65 + sin(t * 1.7) * 0.15;
    water.position.y = sin(t * 1.3) * 0.03;
  });

  // ---- 외나무다리 ----
  const bz = 16, bx = streamX(bz), bY = ctx.heightAtNoStream(bx, bz) - 0.15;
  const br = new THREE.Group(); br.position.set(bx, bY, bz);
  br.add(mesh(texBox(14.4, 0.35, 3.8, 2), M.wood, 0, 0.65, 0));
  for (let i = 0; i < 7; i++) br.add(mesh(texBox(0.55, 0.12, 3.9, 1), M.woodDark, -6.3 + i * 2.1, 0.86, 0));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      br.add(mesh(new THREE.BoxGeometry(0.28, 2.2, 0.28), M.woodDark, sx * 6.8, 1.6, sz * 1.8));
      br.add(mesh(texBox(14.2, 0.22, 0.22, 2), M.woodDark, 0, 2.55, sz * 1.8));
    }
    for (const px of [-4.8, 4.8]) br.add(mesh(new THREE.BoxGeometry(0.28, 3.2, 0.28), M.woodDark, px, 1.4, sx * 1.55));
  }
  g.add(br);

  // ---- 고인돌 원 (서쪽 숲) ----
  const cx = -158, cz = 22, cy = ctx.heightAt(cx, cz);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2;
    const sx = cx + cos(a) * 7, sz = cz + sin(a) * 7, sy = ctx.heightAt(sx, sz);
    const stone = mesh(texBox(1.5, 4.6 + (i % 3) * 0.7, 1.0, 2.5), M.mossStone, sx, sy + 2.2, sz);
    stone.rotation.y = a + PI / 2; stone.rotation.z = (i % 2 ? 1 : -1) * 0.07; g.add(stone);
    ctx.addCircle(sx, sz, 1.1);
  }
  const altar = new THREE.Group(); altar.position.set(cx, cy, cz);
  altar.add(mesh(texBox(4.2, 0.7, 3.0, 2), M.mossStone, 0, 0.35, 0));
  altar.add(mesh(new THREE.PlaneGeometry(1.4, 2.4), M.runeGlowStanding, 0, 0.75, 0, false, false).rotateX(-PI / 2));
  const stoneGlow = mesh(new THREE.BoxGeometry(0.8, 2.2, 0.35), M.runeGlowStanding, 0, 1.4, 0, false, false);
  altar.add(stoneGlow);
  g.add(altar);
  ctx.animated.push((dt, t) => { stoneGlow.rotation.y = sin(t * 0.6) * 0.25; });

  // ---- 빛나는 버섯 (인스턴스) ----
  const mushGeo = mergeGeos([
    xf(new THREE.CylinderGeometry(0.07, 0.11, 0.42, 6), { y: 0.21 }),
    xf(new THREE.SphereGeometry(0.28, 10, 6, 0, PI * 2, 0, PI / 2), { y: 0.42, sy: 0.7 }),
  ]);
  const mushMat = new THREE.MeshStandardMaterial({ color: 0x9fe8ff, emissive: 0x53d6ff, emissiveIntensity: 1.6, roughness: 0.4 });
  const mushPos = [];
  let tries = 0;
  while (mushPos.length < 90 && tries++ < 2500) {
    const x = (rand() * 2 - 1) * 240, z = (rand() * 2 - 1) * 240;
    const inForest = Math.hypot(x - WORLD.forestW.x, z - WORLD.forestW.z) < 80 || Math.hypot(x - WORLD.forestE.x, z - WORLD.forestE.z) < 74;
    if (!inForest) continue;
    if (ctx.inExclusion(x, z, 1)) continue;
    mushPos.push({ x, z, h: ctx.heightAt(x, z), s: 0.6 + rand() * 1.1, rot: rand() * 6 });
  }
  const mushInst = new THREE.InstancedMesh(mushGeo, mushMat, mushPos.length);
  mushPos.forEach((m, i) => {
    dummy.position.set(m.x, m.h, m.z); dummy.rotation.set(0, m.rot, 0); dummy.scale.setScalar(m.s); dummy.updateMatrix();
    mushInst.setMatrixAt(i, dummy.matrix);
    const c = new THREE.Color(); c.setHSL(i % 3 === 0 ? 0.78 : 0.52, 0.85, 0.62); mushInst.setColorAt(i, c);
  });
  mushInst.instanceMatrix.needsUpdate = true; g.add(mushInst);

  // ---- 개울가 바위 & 수련 ----
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  for (let i = 0; i < 24; i++) {
    const z = zA + rand() * (zB - zA), side = rand() < 0.5 ? -1 : 1;
    const x = streamX(z) + side * (WORLD.stream.width + 0.8 + rand() * 1.6);
    const r = mesh(rockGeo, M.rock, x, waterY(z) + 0.1, z, true, true);
    r.scale.set(0.6 + rand() * 0.9, 0.4 + rand() * 0.5, 0.6 + rand() * 0.8);
    r.rotation.set(rand() * 3, rand() * 3, rand() * 3); g.add(r);
  }
  return g;
}

// ---------------------------------------------------------------------------
// 고대 폐허
// ---------------------------------------------------------------------------
export function buildRuins(ctx) {
  const { M, scene } = ctx;
  const R = WORLD.ruins; const cy = -1.2;
  const g = new THREE.Group(); g.name = 'ruins'; scene.add(g);
  // 포석
  const pave = mesh(new THREE.CircleGeometry(30, 40).rotateX(-PI / 2), ctx.tileMat(M.cobble, 10, 10), R.x, cy + 0.06, R.z, false, true);
  pave.material = pave.material.clone(); pave.material.color.set(0x8fa08a); g.add(pave);
  // 중앙 오벨리스크
  const ob = new THREE.Group(); ob.position.set(R.x, cy, R.z);
  ob.add(mesh(texBox(6.4, 1.3, 6.4, 2), M.mossStone, 0, 0.65, 0));
  ob.add(mesh(texBox(4.8, 0.8, 4.8, 2), M.mossStone, 0, 1.7, 0));
  const obGeo = scaleUV(new THREE.CylinderGeometry(0.75, 2.1, 12.5, 4), 1.2, 3);
  const obMat = new THREE.MeshStandardMaterial({ map: M.stone.map, bumpMap: M.stone.bumpMap, bumpScale: 0.12, roughness: 0.75, color: 0xa8b0a4, emissive: 0x39e6b0, emissiveMap: M.runeTex, emissiveIntensity: 0.9 });
  const obelisk = mesh(obGeo, obMat, 0, 8.5, 0); obelisk.rotation.y = PI / 4; ob.add(obelisk);
  const tip = mesh(new THREE.ConeGeometry(0.75, 1.4, 4), M.runeGlowStanding, 0, 15.4, 0, false, false); tip.rotation.y = PI / 4; ob.add(tip);
  // 떠도는 룬 링
  const ring1 = mesh(new THREE.TorusGeometry(3.2, 0.12, 6, 32), M.runeGlowStanding, 0, 12.5, 0, false, false); ring1.rotation.x = PI / 2; ob.add(ring1);
  const ring2 = mesh(new THREE.TorusGeometry(4.2, 0.08, 6, 32), M.runeGlowViolet, 0, 13.5, 0, false, false); ring2.rotation.x = PI / 2.4; ob.add(ring2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    const glyph = mesh(new THREE.PlaneGeometry(1.0, 1.8), M.runeGlowViolet, cos(a) * 4.2, 11.5, sin(a) * 4.2, false, false);
    glyph.rotation.y = -a + PI / 2; ob.add(glyph);
  }
  g.add(ob);
  ctx.addCircle(R.x, R.z, 3.2);
  ctx.obelisks.push({ x: R.x, z: R.z, mesh: obelisk, ring1, ring2, pos: new THREE.Vector3(R.x, cy + 5, R.z) });
  // 발광 광원
  const l1 = new THREE.PointLight(0x5affc8, 12, 34, 1.5); l1.position.set(R.x, cy + 9, R.z); g.add(l1);
  const l2 = new THREE.PointLight(0xa070ff, 8, 34, 1.6); l2.position.set(R.x + 12, cy + 5, R.z + 10); g.add(l2);
  ctx.lights.push({ light: l1, day: 10, night: 22 });
  ctx.lights.push({ light: l2, day: 6, night: 14 });
  ctx.animated.push((dt, t) => {
    ring1.rotation.z += dt * 0.5; ring2.rotation.z -= dt * 0.35;
    ring1.position.y = 12.5 + sin(t * 1.4) * 0.4; ring2.position.y = 13.5 + sin(t * 1.1 + 1) * 0.5;
    obMat.emissiveIntensity = 0.8 + sin(t * 2.2) * 0.25;
    if (Math.random() < dt * 8) {
      const a = Math.random() * PI * 2, r = 2 + Math.random() * 3;
      ctx.burst(new THREE.Vector3(R.x + cos(a) * r, cy + 1.5 + Math.random() * 8, R.z + sin(a) * r), 1, { color: Math.random() < 0.5 ? [0.35, 1, 0.8] : [0.7, 0.5, 1], speed: 0.3, up: 0.9, life: 2.0, size: 0.22, gravity: -0.15 });
    }
  });

  // 열주랑 (원형 12기둥 + 아치)
  const colMat = M.mossStone;
  const placed = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2 + 0.13;
    const px = R.x + cos(a) * 20, pz = R.z + sin(a) * 20;
    const full = i % 3 === 0 || i % 3 === 1;
    const ch = full ? 8.8 : 2.6 + (i * 7 % 4);
    const col = mesh(scaleUV(new THREE.CylinderGeometry(1.0, 1.18, ch, 10), 2.5, ch / 3.2), colMat, px, cy + ch / 2 + 0.35, pz);
    g.add(col);
    g.add(mesh(texBox(2.6, 0.5, 2.6, 1.5), colMat, px, cy + 0.3, pz));
    if (full) g.add(mesh(texBox(2.8, 0.7, 2.8, 1.5), colMat, px, cy + ch + 0.7, pz));
    else {
      const broken = mesh(new THREE.CylinderGeometry(0.95, 1.0, 0.7, 10), colMat, px + 0.8, cy + 0.35, pz + 0.5);
      broken.rotation.z = 1.2; broken.rotation.x = 0.4; g.add(broken);
    }
    placed.push({ px, pz, full });
    ctx.addCircle(px, pz, 1.25);
  }
  // 아치 상인방 (짝 맞는 기둥 사이)
  for (let i = 0; i < 12; i++) {
    if (i % 3 === 0) {
      const a1 = (i / 12) * PI * 2 + 0.13, a2 = ((i + 1) / 12) * PI * 2 + 0.13;
      const x1 = R.x + cos(a1) * 20, z1 = R.z + sin(a1) * 20, x2 = R.x + cos(a2) * 20, z2 = R.z + sin(a2) * 20;
      const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, len = Math.hypot(x2 - x1, z2 - z1) + 2.6;
      const ry = Math.atan2(-(z2 - z1), x2 - x1);
      const lintel = mesh(texBox(len, 0.8, 1.8, 2), colMat, mx, cy + 9.9, mz); lintel.rotation.y = ry; g.add(lintel);
      const arch = mesh(new THREE.TorusGeometry(4.6, 0.55, 6, 14, PI), colMat, mx, cy + 6.4, mz);
      arch.rotation.y = ry; g.add(arch);
    }
  }
  // 무너진 기둥 조각 & 이끼 바위
  const rr = ctx.rng(777);
  for (let i = 0; i < 22; i++) {
    const a = rr() * PI * 2, r = 6 + rr() * 22;
    const px = R.x + cos(a) * r, pz = R.z + sin(a) * r; const py = cy + 0.05;
    if (Math.hypot(px - R.x, pz - R.z) < 4.5) continue;
    const m = mesh(texBox(0.8 + rr() * 1.6, 0.5 + rr() * 0.5, 0.8 + rr() * 1.4, 1.5), colMat, px, py + 0.25, pz);
    m.rotation.set(rr(), rr() * 3, rr()); g.add(m);
  }
  // 보물 상자 3개
  ctx.addChest(g, -113, 161, 0.6, 'gold-rare');
  ctx.addChest(g, -147, 166, -0.4, 'gold-epic');
  ctx.addChest(g, -138, 128, 2.2, 'gold-rare');
  // 유적 안개빛 버섯/결정
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2 + 0.4; const px = R.x + cos(a) * 26, pz = R.z + sin(a) * 26;
    const crystal = mesh(new THREE.OctahedronGeometry(0.55 + (i % 3) * 0.16, 0), i % 2 ? M.runeGlowViolet : M.runeGlowStanding, px, cy + 0.8, pz, false, false);
    crystal.scale.y = 1.7; crystal.rotation.y = i; g.add(crystal);
    ctx.addCircle(px, pz, 0.9);
  }
  return g;
}

// ---------------------------------------------------------------------------
// 화염 용의 봉우리 + 보스 아레나
// ---------------------------------------------------------------------------
export function buildPeak(ctx) {
  const { M, scene } = ctx;
  const A = WORLD.arena; const ay = ctx.heightAt(A.x, A.z);
  const g = new THREE.Group(); g.name = 'peak'; scene.add(g);
  // 아레나 바닥
  const arena = mesh(new THREE.CircleGeometry(26, 56).rotateX(-PI / 2), ctx.tileMat(M.obsidian, 9, 9), A.x, ay + 0.08, A.z, false, true);
  g.add(arena);
  // 용암 테두리 링
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x1a0803, emissive: 0xff5a12, emissiveIntensity: 2.2, roughness: 0.6 });
  const ring = mesh(new THREE.TorusGeometry(26, 0.42, 8, 72).rotateX(PI / 2), ringMat, A.x, ay + 0.15, A.z, false, false);
  g.add(ring);
  const ring2 = mesh(new THREE.TorusGeometry(15, 0.14, 6, 56).rotateX(PI / 2), ringMat, A.x, ay + 0.14, A.z, false, false);
  g.add(ring2);
  // 룬 삼각형/원 표식 (바닥 발광 라인)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    const glyph = mesh(new THREE.PlaneGeometry(1.6, 1.6).rotateX(-PI / 2), M.runeGlowOrange, A.x + cos(a) * 19.5, ay + 0.13, A.z + sin(a) * 19.5, false, false);
    glyph.rotation.z = -a; g.add(glyph);
  }
  // 고대 용 화로 기둥 8개
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2 + PI / 8;
    const px = A.x + cos(a) * 24, pz = A.z + sin(a) * 24; const py = ctx.heightAt(px, pz);
    const pil = new THREE.Group(); pil.position.set(px, py, pz);
    pil.add(mesh(scaleUV(new THREE.CylinderGeometry(1.2, 1.8, 9.5, 8), 3, 5), M.obsidian, 0, 4.75, 0));
    pil.add(mesh(texBox(3.2, 0.9, 3.2, 2), M.stone, 0, 9.9, 0));
    pil.add(mesh(new THREE.CylinderGeometry(1.1, 0.6, 0.8, 10, 1, true), M.iron, 0, 10.7, 0));
    pil.add(mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.3, 10), M.iron, 0, 10.4, 0));
    pil.add(mesh(new THREE.TorusGeometry(1.35, 0.18, 6, 16).rotateX(PI / 2), M.runeGlowOrange, 0, 5.5, 0, false, false));
    g.add(pil);
    ctx.addFlame(g, px, py + 10.9, pz, 1.7, i === 0 || i === 4, 30, 0);
    ctx.addCircle(px, pz, 2.0);
  }
  // 룬 오벨리스크 장식 기둥 (입구 양쪽)
  for (const sx of [-1, 1]) {
    const ex = A.x + sx * 6, ez = A.z + 27; const ey = ctx.heightAt(ex, ez);
    const p = new THREE.Group(); p.position.set(ex, ey, ez);
    p.add(mesh(scaleUV(new THREE.CylinderGeometry(1.0, 1.4, 7.5, 8), 2.5, 4), M.obsidian, 0, 3.75, 0));
    p.add(mesh(new THREE.OctahedronGeometry(1.0, 0), M.runeGlowOrange, 0, 8.6, 0, false, false));
    g.add(p);
    ctx.addCircle(ex, ez, 1.6);
  }

  // 흑요석 가시 바위 (인스턴스)
  const rand = ctx.rng(4242);
  const spikeGeo = xf(new THREE.ConeGeometry(1, 4, 5), { y: 2 });
  const spikes = [];
  let tries = 0;
  while (spikes.length < 54 && tries++ < 1500) {
    const a = rand() * PI * 2, r = 29 + rand() * 68;
    const x = A.x + cos(a) * r, z = A.z + sin(a) * r;
    if (ctx.inExclusion(x, z, 2)) continue;
    if (r > 29 && r < 36) continue;
    spikes.push({ x, z, h: ctx.heightAt(x, z) - 0.4, s: 0.8 + rand() * 2.2, rot: rand() * 6, tilt: (rand() - 0.5) * 0.5 });
  }
  const spikeInst = new THREE.InstancedMesh(spikeGeo, M.obsidian, spikes.length);
  spikeInst.castShadow = true; spikeInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  spikes.forEach((s, i) => {
    dummy.position.set(s.x, s.h, s.z); dummy.rotation.set(s.tilt, s.rot, s.tilt * 0.6); dummy.scale.set(s.s, s.s, s.s); dummy.updateMatrix();
    spikeInst.setMatrixAt(i, dummy.matrix); ctx.addCircle(s.x, s.z, s.s * 0.7);
  });
  spikeInst.instanceMatrix.needsUpdate = true; g.add(spikeInst);

  // 용암 웅덩이 & 균열
  const lavaMat = new THREE.MeshStandardMaterial({ color: 0x1a0a04, emissive: 0xff6a1a, emissiveMap: M.lavaTex, emissiveIntensity: 2.0, roughness: 0.7 });
  const poolPos = [[-140, -92, 3.4], [-186, -166, 4.2], [-94, -150, 2.8], [-176, -104, 2.4], [-106, -196, 3.0]];
  poolPos.forEach(([px, pz, r], i) => {
    const py = ctx.heightAt(px, pz);
    const pool = mesh(new THREE.CircleGeometry(r, 20).rotateX(-PI / 2), lavaMat, px, py + 0.12, pz, false, false);
    g.add(pool);
    const crust = mesh(new THREE.TorusGeometry(r, 0.35, 6, 20).rotateX(PI / 2), M.obsidian, px, py + 0.12, pz, true, true);
    g.add(crust);
    ctx.lavaPools.push({ x: px, z: pz, y: py + 0.2, r });
  });
  // 흑요석 아치 잔해
  for (let i = 0; i < 5; i++) {
    const a = 0.4 + i * 1.2, r = 40 + (i % 2) * 8;
    const x = A.x + cos(a) * r, z = A.z + sin(a) * r, y = ctx.heightAt(x, z);
    const rib = mesh(new THREE.TorusGeometry(4.5, 0.6, 6, 12, PI), M.obsidian, x, y + 1.2, z);
    rib.rotation.y = a; rib.rotation.z = (i % 2 ? 0.3 : -0.2); g.add(rib);
  }
  // 탄 숲 (불탄 소나무)
  const charTrunk = new THREE.CylinderGeometry(0.22, 0.42, 4.6, 6).translate(0, 2.3, 0);
  const charLeaf = mergeGeos([xf(new THREE.ConeGeometry(1.4, 2.3, 6), { y: 5.2 }), xf(new THREE.ConeGeometry(1.0, 1.9, 6), { y: 6.6 })]);
  const charPos = [];
  tries = 0;
  while (charPos.length < 22 && tries++ < 800) {
    const a = rand() * PI * 2, r = 36 + rand() * 55;
    const x = A.x + cos(a) * r, z = A.z + sin(a) * r;
    if (ctx.inExclusion(x, z, 2)) continue;
    charPos.push({ x, z, h: ctx.heightAt(x, z) - 0.2, s: 0.85 + rand() * 0.5, rot: rand() * 6 });
  }
  const ct = new THREE.InstancedMesh(charTrunk, M.charWood, charPos.length);
  const cl = new THREE.InstancedMesh(charLeaf, M.charLeaf, charPos.length);
  charPos.forEach((c, i) => {
    dummy.position.set(c.x, c.h, c.z); dummy.rotation.set(0, c.rot, 0); dummy.scale.setScalar(c.s); dummy.updateMatrix();
    ct.setMatrixAt(i, dummy.matrix); cl.setMatrixAt(i, dummy.matrix);
  });
  ct.castShadow = true; cl.castShadow = true;
  g.add(ct, cl);

  // 주변 불씨 파티클 (플레이어가 가까울 때)
  ctx.animated.push((dt, t) => {
    ringMat.emissiveIntensity = 1.9 + sin(t * 3) * 0.5;
    lavaMat.emissiveIntensity = 1.8 + sin(t * 2.2 + 1) * 0.4;
    if (Math.random() < dt * 10) {
      const p = ctx.lavaPools[Math.floor(Math.random() * ctx.lavaPools.length)];
      const a = Math.random() * PI * 2, r = Math.random() * p.r;
      ctx.burst(new THREE.Vector3(p.x + cos(a) * r, p.y, p.z + sin(a) * r), 1, { color: [1, 0.45, 0.12], speed: 0.4, up: 2.2 + Math.random() * 1.5, life: 1.8, size: 0.24, gravity: -0.3 });
    }
  });
  return g;
}

// ---------------------------------------------------------------------------
// 보물 상자 공용 빌더 (ctx.addChest에서 사용)
// ---------------------------------------------------------------------------
export function makeChest(ctx, tier = 'gold-rare') {
  const { M } = ctx;
  const grp = new THREE.Group();
  const body = mesh(texBox(1.5, 0.8, 1.0, 1.5), M.wood, 0, 0.4, 0);
  grp.add(body);
  for (const bx of [-0.7, 0.7]) grp.add(mesh(new THREE.BoxGeometry(0.14, 0.9, 1.06), M.gold, bx, 0.45, 0));
  const lid = new THREE.Group(); lid.position.set(0, 0.8, -0.5);
  const lidMesh = mesh(texBox(1.5, 0.35, 1.0, 1.5), M.woodDark, 0, 0.17, 0.5);
  lid.add(lidMesh);
  lid.add(mesh(new THREE.BoxGeometry(0.28, 0.3, 0.16), M.gold, 0, 0.1, 1.02));
  lid.add(mesh(new THREE.BoxGeometry(1.56, 0.12, 1.06), M.gold, 0, 0.34, 0.5));
  grp.add(lid);
  const glowCol = tier === 'gold-epic' ? [0.75, 0.5, 1] : [1, 0.8, 0.35];
  grp.userData.lid = lid; grp.userData.glow = glowCol;
  return grp;
}
