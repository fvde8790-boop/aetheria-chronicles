// ⚔️ 에테리아 연대기 — 오픈월드 (지형 · 하늘 · 낮/밤 · 파티클 · 바이옴)
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { WORLD } from './data.js';
import { createTextures, makeGlowTexture } from './textures.js';
import { buildVillage, buildCastle, buildForest, buildRuins, buildPeak, makeChest, mergeGeos, texBox } from './structures.js';

const { sin, cos, PI } = Math;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
export function smoothstep(e0, e1, x) { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); }
function mulberry32(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hash2(ix, iz) {
  let x = (ix * 374761393 + iz * 668265263) | 0; x = (x ^ (x >> 13)) | 0; x = Math.imul(x, 1274126177) | 0;
  return ((x ^ (x >> 16)) >>> 0) / 4294967296;
}
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uz);
}
function fbm(x, z) { return vnoise(x, z) * 0.55 + vnoise(x * 2.03 + 5.2, z * 2.03 - 1.3) * 0.28 + vnoise(x * 4.1 - 2, z * 4.1 + 7) * 0.17; }

export function streamX(z) { return WORLD.stream.x0 + WORLD.stream.amp * sin(z * WORLD.stream.freq); }

const PATHS = [
  [[8, 52], [15, 38], [15, 18], [9, -2], [3, -34], [0, -60], [0, -76]],
  [[-22, 62], [-44, 68], [-70, 96], [-100, 126], [-122, 152], [-130, 172]],
  [[22, 64], [48, 52], [80, 28], [106, -14]],
  [[-46, -98], [-78, -104], [-106, -108], [-138, -110]],
  [[-106, 22], [-130, 30], [-150, 24]],
  [[-44, 68], [-46, 30], [-30, 6], [-8, -14]],
];
function distToSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az; const l2 = dx * dx + dz * dz || 1;
  let t = ((px - ax) * dx + (pz - az) * dz) / l2; t = clamp(t, 0, 1);
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}
export function distToPath(x, z) {
  let m = 1e9;
  for (const p of PATHS) for (let i = 0; i < p.length - 1; i++) {
    const d = distToSeg(x, z, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]);
    if (d < m) m = d;
  }
  return m;
}

export function heightAtNoStream(x, z) {
  let h = fbm(x * 0.011 + 3.1, z * 0.011 - 1.7) * 3.6 + fbm(x * 0.034, z * 0.034) * 0.85 - 1.95;
  let d = Math.hypot(x - WORLD.village.x, z - WORLD.village.z);
  if (d < 64) { const w = 1 - smoothstep(34, 64, d); h = lerp(h, 0.15, w); }
  d = Math.hypot(x - WORLD.castle.x, z - WORLD.castle.z);
  if (d < 104) { const w = 1 - smoothstep(64, 100, d); h = lerp(h, 8, w); }
  d = Math.hypot(x - WORLD.ruins.x, z - WORLD.ruins.z);
  if (d < 66) { const w = 1 - smoothstep(32, 66, d); h = lerp(h, -1.2, w); }
  d = Math.hypot(x - WORLD.peak.x, z - WORLD.peak.z);
  if (d < 118) { const t = 1 - smoothstep(12, 112, d); h += 34 * Math.pow(t, 1.55); }
  if (d < 40) { const w = 1 - smoothstep(22, 40, d); h = lerp(h, 32.5, w); }
  const r = Math.hypot(x, z);
  if (r > 252) h += Math.min(15, Math.pow((r - 252) / 42, 2) * 10);
  return h;
}
export function heightAt(x, z) {
  let h = heightAtNoStream(x, z);
  if (z > WORLD.stream.zMin - 6 && z < WORLD.stream.zMax + 6) {
    const xc = streamX(z); const dd = Math.abs(x - xc); const w = WORLD.stream.width;
    if (dd < w + 5.5) h -= (1 - smoothstep(w - 1.5, w + 5.5, dd)) * 1.95;
  }
  if (Math.abs(z - 16) < 2.1 && Math.abs(x - streamX(16)) < 7.4) {
    h = Math.max(h, heightAtNoStream(streamX(16), 16) - 0.15 + 0.82);
  }
  return h;
}
export function waterYAt(z) { return heightAtNoStream(streamX(z), z) - 0.78; }

export function biomeAt(x, z) {
  if (Math.hypot(x - WORLD.village.x, z - WORLD.village.z) < 52) return 'village';
  if (x > -58 && x < 58 && z > -174 && z < -62) return 'castle';
  if (Math.hypot(x - WORLD.ruins.x, z - WORLD.ruins.z) < 52) return 'ruins';
  if (Math.hypot(x - WORLD.peak.x, z - WORLD.peak.z) < 108) return 'peak';
  if (Math.hypot(x - WORLD.forestW.x, z - WORLD.forestW.z) < 88 || Math.hypot(x - WORLD.forestE.x, z - WORLD.forestE.z) < 80) return 'forest';
  return 'plains';
}

// ---------------------------------------------------------------------------
// 파티클 풀 (가산 혼합 포인트 스프라이트)
// ---------------------------------------------------------------------------
class ParticlePool {
  constructor(scene, max = 1400) {
    this.max = max; this.cursor = 0;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 4);
    this.size = new Float32Array(max);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.baseSize = new Float32Array(max);
    this.baseCol = new Float32Array(max * 4);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('pcolor', new THREE.BufferAttribute(this.col, 4));
    this.geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    this.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 9999);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: makeGlowTexture() } },
      vertexShader: `attribute float size; attribute vec4 pcolor; varying vec4 vColor;
        void main(){ vColor = pcolor; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * (480.0 / max(1.0, -mv.z)); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; varying vec4 vColor;
        void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vColor.rgb, vColor.a * t.a); if (gl_FragColor.a < 0.008) discard; }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
    scene.add(this.points);
    for (let i = 0; i < max; i++) { this.pos[i * 3 + 1] = -9999; this.size[i] = 0; }
  }
  spawn(x, y, z, o) {
    const i = this.cursor; this.cursor = (this.cursor + 1) % this.max;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    const s = o.speed || 0;
    const vx = o.vx ?? (Math.random() - 0.5) * 2 * s, vz = o.vz ?? (Math.random() - 0.5) * 2 * s;
    const vy = o.vy ?? (o.up ?? 1) * (0.4 + Math.random() * 0.9);
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    const life = o.life ?? 1; this.life[i] = life; this.maxLife[i] = life;
    this.grav[i] = o.gravity ?? 0; this.drag[i] = o.drag ?? 0.6;
    this.baseSize[i] = o.size ?? 0.3;
    const c = o.color || [1, 1, 1];
    const a = o.alpha ?? 1;
    this.baseCol[i * 4] = c[0]; this.baseCol[i * 4 + 1] = c[1]; this.baseCol[i * 4 + 2] = c[2]; this.baseCol[i * 4 + 3] = a;
  }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { if (this.size[i] !== 0) { this.size[i] = 0; this.col[i * 4 + 3] = 0; } continue; }
      this.life[i] -= dt;
      const k = Math.max(0, this.life[i] / this.maxLife[i]);
      const i3 = i * 3;
      this.vel[i3 + 1] -= this.grav[i] * dt;
      const dr = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[i3] *= dr; this.vel[i3 + 2] *= dr; if (this.grav[i] === 0) this.vel[i3 + 1] *= dr;
      this.pos[i3] += this.vel[i3] * dt; this.pos[i3 + 1] += this.vel[i3 + 1] * dt; this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      this.size[i] = this.life[i] <= 0 ? 0 : this.baseSize[i] * (0.35 + 0.65 * k);
      const i4 = i * 4;
      this.col[i4] = this.baseCol[i4]; this.col[i4 + 1] = this.baseCol[i4 + 1]; this.col[i4 + 2] = this.baseCol[i4 + 2];
      this.col[i4 + 3] = this.baseCol[i4 + 3] * Math.min(1, k * 1.6);
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.pcolor.needsUpdate = true;
    this.geo.attributes.size.needsUpdate = true;
  }
}

// ---------------------------------------------------------------------------
// 지형 알베도 맵 페인팅
// ---------------------------------------------------------------------------
function buildTerrainMap() {
  const S = 1024; const half = WORLD.half; const ppu = S / (half * 2);
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const x2 = c.getContext('2d');
  // 높이 그리드 (161x161) → 음영
  const G = 160; const hg = new Float32Array((G + 1) * (G + 1));
  for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) {
    hg[j * (G + 1) + i] = heightAtNoStream(-half + (i / G) * half * 2, -half + (j / G) * half * 2);
  }
  const hAt = (x, z) => {
    const fi = (x + half) / (half * 2) * G, fj = (z + half) / (half * 2) * G;
    const i = clamp(Math.floor(fi), 0, G - 1), j = clamp(Math.floor(fj), 0, G - 1);
    const tx = clamp(fi - i, 0, 1), tz = clamp(fj - j, 0, 1);
    const a = hg[j * (G + 1) + i], b = hg[j * (G + 1) + i + 1], cc = hg[(j + 1) * (G + 1) + i], d = hg[(j + 1) * (G + 1) + i + 1];
    return lerp(lerp(a, b, tx), lerp(cc, d, tx), tz);
  };
  const img = x2.createImageData(S, S); const d = img.data;
  for (let py = 0; py < S; py++) {
    const z = -half + (py + 0.5) / ppu;
    for (let px = 0; px < S; px++) {
      const x = -half + (px + 0.5) / ppu;
      const n = vnoise(x * 0.05, z * 0.05);
      // 기본 초원
      let r = lerp(78, 104, n), g = lerp(122, 140, n), b = lerp(58, 70, n);
      const dW = Math.hypot(x - WORLD.forestW.x, z - WORLD.forestW.z), dE = Math.hypot(x - WORLD.forestE.x, z - WORLD.forestE.z);
      const fw = Math.max(1 - smoothstep(50, 88, dW), 1 - smoothstep(46, 80, dE));
      if (fw > 0) { r = lerp(r, 48, fw * 0.8); g = lerp(g, 94, fw * 0.8); b = lerp(b, 48, fw * 0.8); }
      const dv = Math.hypot(x - WORLD.village.x, z - WORLD.village.z);
      const vw = 1 - smoothstep(30, 56, dv);
      if (vw > 0) { r = lerp(r, 118, vw * 0.7); g = lerp(g, 164, vw * 0.7); b = lerp(b, 78, vw * 0.7); }
      const dc = Math.hypot(x - WORLD.castle.x, z - WORLD.castle.z);
      const cw = 1 - smoothstep(52, 74, dc);
      if (cw > 0) { r = lerp(r, 104, cw); g = lerp(g, 118, cw); b = lerp(b, 88, cw); }
      const dr = Math.hypot(x - WORLD.ruins.x, z - WORLD.ruins.z);
      const rw = 1 - smoothstep(28, 52, dr);
      if (rw > 0) { r = lerp(r, 82, rw); g = lerp(g, 106, rw); b = lerp(b, 78, rw); }
      const dp = Math.hypot(x - WORLD.peak.x, z - WORLD.peak.z);
      const pw = 1 - smoothstep(48, 104, dp);
      if (pw > 0) {
        const ashy = vnoise(x * 0.09 + 4, z * 0.09) * 0.4 + 0.6;
        r = lerp(r, 58 * ashy + 10, pw); g = lerp(g, 48 * ashy + 6, pw); b = lerp(b, 54 * ashy + 8, pw);
      }
      const da = Math.hypot(x - WORLD.arena.x, z - WORLD.arena.z);
      if (da < 26.5) { const aw = 1 - smoothstep(24.5, 26.5, da); r = lerp(r, 66, aw); g = lerp(g, 52, aw); b = lerp(b, 62, aw); }
      const rrim = Math.hypot(x, z);
      if (rrim > 252) { const rw2 = smoothstep(252, 285, rrim); r = lerp(r, 70, rw2 * 0.8); g = lerp(g, 88, rw2 * 0.8); b = lerp(b, 68, rw2 * 0.8); }
      // 음영
      const hx = hAt(x + 2.5, z) - hAt(x - 2.5, z), hz = hAt(x, z + 2.5) - hAt(x, z - 2.5);
      let shade = clamp(1 + (-hx * 0.9 - hz * 0.7) * 0.11, 0.7, 1.28);
      const i4 = (py * S + px) * 4;
      d[i4] = clamp(r * shade, 0, 255); d[i4 + 1] = clamp(g * shade, 0, 255); d[i4 + 2] = clamp(b * shade, 0, 255); d[i4 + 3] = 255;
    }
  }
  x2.putImageData(img, 0, 0);
  const W2P = (x, z) => [(x + half) * ppu, (z + half) * ppu];

  // ---- 흙길 ----
  const strokePath = (pts, width, color, alpha = 0.92) => {
    x2.lineCap = 'round'; x2.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass++) {
      x2.beginPath();
      pts.forEach(([px, pz], i) => { const [ux, uz] = W2P(px, pz); if (i === 0) x2.moveTo(ux, uz); else x2.lineTo(ux, uz); });
      x2.strokeStyle = color; x2.globalAlpha = alpha; x2.lineWidth = width * ppu * (pass === 0 ? 1.35 : 1);
      x2.stroke();
    }
    x2.globalAlpha = 1;
  };
  // 개울 둑/물바닥
  {
    x2.beginPath();
    for (let z = WORLD.stream.zMin - 6; z <= WORLD.stream.zMax + 6; z += 2) { const [ux, uz] = W2P(streamX(z), z); if (z === WORLD.stream.zMin - 6) x2.moveTo(ux, uz); else x2.lineTo(ux, uz); }
    x2.strokeStyle = '#5a6f70'; x2.lineWidth = (WORLD.stream.width * 2 + 3.2) * ppu; x2.lineCap = 'round'; x2.globalAlpha = 0.85; x2.stroke();
    x2.strokeStyle = '#2c5b78'; x2.lineWidth = (WORLD.stream.width * 2) * ppu; x2.globalAlpha = 0.95; x2.stroke();
    x2.globalAlpha = 1;
  }
  // 고인돌 숲 빈터
  { const [ux, uz] = W2P(-158, 22); x2.fillStyle = 'rgba(96,116,84,0.75)'; x2.beginPath(); x2.arc(ux, uz, 11 * ppu, 0, PI * 2); x2.fill(); }
  // 흙길
  for (const p of PATHS) { strokePath(p, 6.0, '#5f4a30', 0.5); strokePath(p, 4.0, '#8d6f48', 0.92); }
  // 광장 (자갈)
  { const [ux, uz] = W2P(0, 70); x2.fillStyle = '#8b8882'; x2.beginPath(); x2.arc(ux, uz, 23.5 * ppu, 0, PI * 2); x2.fill(); x2.strokeStyle = 'rgba(60,55,50,0.35)'; x2.lineWidth = 2; for (let r = 4; r < 23; r += 4.5) { x2.beginPath(); x2.arc(ux, uz, r * ppu, 0, PI * 2); x2.stroke(); } }
  // 성채 마당
  { const [ux, uz] = W2P(0, -120); x2.fillStyle = '#807d76'; x2.beginPath(); x2.arc(ux, uz, 43 * ppu, 0, PI * 2); x2.fill(); }
  // 폐허 포석
  { const [ux, uz] = W2P(WORLD.ruins.x, WORLD.ruins.z); x2.fillStyle = '#7d8a78'; x2.beginPath(); x2.arc(ux, uz, 30 * ppu, 0, PI * 2); x2.fill(); }
  // 아레나
  { const [ux, uz] = W2P(WORLD.arena.x, WORLD.arena.z); x2.fillStyle = '#3a2e36'; x2.beginPath(); x2.arc(ux, uz, 26 * ppu, 0, PI * 2); x2.fill(); x2.strokeStyle = 'rgba(255,120,40,0.65)'; x2.lineWidth = 4; x2.beginPath(); x2.arc(ux, uz, 25.5 * ppu, 0, PI * 2); x2.stroke(); }
  // 용암 웅덩이 발광
  for (const [px, pz, r] of [[-140, -92, 3.4], [-186, -166, 4.2], [-94, -150, 2.8], [-176, -104, 2.4], [-106, -196, 3.0]]) {
    const [ux, uz] = W2P(px, pz); const g = x2.createRadialGradient(ux, uz, 0, ux, uz, r * 2.3 * ppu);
    g.addColorStop(0, 'rgba(255,150,50,0.95)'); g.addColorStop(0.45, 'rgba(220,90,25,0.7)'); g.addColorStop(1, 'rgba(120,40,10,0)');
    x2.fillStyle = g; x2.beginPath(); x2.arc(ux, uz, r * 2.3 * ppu, 0, PI * 2); x2.fill();
  }
  // 미세 스페클
  const rnd = mulberry32(99);
  for (let i = 0; i < 22000; i++) {
    const px = rnd() * S, py = rnd() * S, a = rnd() * 0.09;
    x2.fillStyle = rnd() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
    x2.fillRect(px, py, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// ---------------------------------------------------------------------------
// 월드 생성
// ---------------------------------------------------------------------------
export function createWorld(scene, renderer) {
  const T = createTextures();
  // 슬레이트 지붕 (기와 텍스처 색상 회전)
  {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
    const cx = cv.getContext('2d'); cx.filter = 'hue-rotate(186deg) saturate(0.72) brightness(1.02)';
    cx.drawImage(T.roof.image, 0, 0);
    T.roofSlate = new THREE.CanvasTexture(cv); T.roofSlate.wrapS = T.roofSlate.wrapT = THREE.RepeatWrapping; T.roofSlate.colorSpace = THREE.SRGBColorSpace; T.roofSlate.anisotropy = 4;
    const cb = document.createElement('canvas'); cb.width = 256; cb.height = 256;
    const bx = cb.getContext('2d'); bx.drawImage(T.roofBump.image, 0, 0);
    T.roofSlateBump = new THREE.CanvasTexture(cb); T.roofSlateBump.wrapS = T.roofSlateBump.wrapT = THREE.RepeatWrapping;
  }

  // ---- 환경 반사 (금속·물) ----
  if (renderer) {
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = env.texture;
      scene.environmentIntensity = 0.32;
      pmrem.dispose();
    } catch (err) { console.warn('[world] env skipped', err.message); }
  }

  scene.fog = new THREE.FogExp2(0xa9d9ff, 0.0012);
  scene.background = new THREE.Color(0x2f74d8);

  // ---- 재질 ----
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const M = {
    stone: std({ map: T.stoneBlock, bumpMap: T.stoneBlockBump, bumpScale: 0.25, roughness: 0.93 }),
    brick: std({ map: T.stoneBrick, bumpMap: T.stoneBrickBump, bumpScale: 0.3, roughness: 0.93 }),
    cobble: std({ map: T.cobble, bumpMap: T.cobbleBump, bumpScale: 0.25, roughness: 0.92 }),
    wood: std({ map: T.wood, bumpMap: T.woodBump, bumpScale: 0.18, roughness: 0.85 }),
    woodDark: std({ map: T.woodDark, bumpMap: T.woodDarkBump, bumpScale: 0.18, roughness: 0.88 }),
    bark: std({ map: T.bark, bumpMap: T.barkBump, bumpScale: 0.3, roughness: 0.95 }),
    roof: std({ map: T.roof, bumpMap: T.roofBump, bumpScale: 0.25, roughness: 0.8 }),
    roofSlate: std({ map: T.roofSlate, roughness: 0.72, metalness: 0.08 }),
    metal: std({ map: T.metal, metalness: 0.85, roughness: 0.3, color: 0xd9dee8 }),
    iron: std({ map: T.metalDark, metalness: 0.8, roughness: 0.42, color: 0x9aa0ac }),
    gold: std({ map: T.gold, metalness: 1.0, roughness: 0.24, color: 0xffd67a, emissive: 0x3a2400, emissiveIntensity: 0.4 }),
    rust: std({ map: T.rust, metalness: 0.45, roughness: 0.72 }),
    obsidian: std({ map: T.obsidian, roughness: 0.32, metalness: 0.35, color: 0xa695a8, flatShading: true }),
    marble: std({ map: T.marble, roughness: 0.55, metalness: 0.05 }),
    mossStone: std({ map: T.stoneBlock, bumpMap: T.stoneBlockBump, bumpScale: 0.25, roughness: 0.95, color: 0x9db28e }),
    plaster: std({ color: 0xe9dcc2, roughness: 0.95 }),
    rock: std({ color: 0x7e7b76, roughness: 0.95, flatShading: true }),
    leavesOak: std({ color: 0xffffff, roughness: 0.9, flatShading: true }),
    leavesPine: std({ color: 0xffffff, roughness: 0.9, flatShading: true }),
    charWood: std({ color: 0x2a2020, roughness: 0.95 }),
    charLeaf: std({ color: 0x33282a, roughness: 0.95, flatShading: true }),
    windowMat: std({ map: T.window, color: 0x2a1c10, emissiveMap: T.window, emissive: 0xffbe66, emissiveIntensity: 0.5, roughness: 0.4 }),
    lampGlow: std({ color: 0xffe6b0, emissive: 0xffb85c, emissiveIntensity: 1.2, roughness: 0.3 }),
    banner: std({ map: T.banner, side: THREE.DoubleSide, roughness: 0.85 }),
    bannerBlue: std({ map: T.bannerBlue, side: THREE.DoubleSide, roughness: 0.85 }),
    cloth: std({ map: T.cloth, roughness: 0.9 }),
    fountainCrystal: std({ color: 0x9fe9ff, emissive: 0x4fc8ff, emissiveIntensity: 1.4, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.92 }),
    runeGlowStanding: std({ color: 0x9fffe0, emissive: 0x4dffc4, emissiveIntensity: 1.8, roughness: 0.3 }),
    runeGlowViolet: std({ color: 0xd6b0ff, emissive: 0x9f6bff, emissiveIntensity: 1.8, roughness: 0.3 }),
    runeGlowOrange: std({ color: 0xffc07a, emissive: 0xff7a22, emissiveIntensity: 1.9, roughness: 0.3 }),
    flame: new THREE.MeshBasicMaterial({ color: 0xff9a35, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
    flameCore: new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }),
  };
  M.bannerTex = T.banner; M.bannerBlueTex = T.bannerBlue; M.stoneTex = T.stoneBlock; M.stoneBumpTex = T.stoneBlockBump;
  M.runeTex = T.rune; M.lavaTex = T.lava;

  // ---- 파티클 ----
  const particles = new ParticlePool(scene, 1500);
  const burst = (pos, count, opts = {}) => {
    const speed = opts.speed ?? 2;
    for (let i = 0; i < count; i++) {
      particles.spawn(pos.x, pos.y, pos.z, {
        speed, up: opts.up ?? 1.5, life: (opts.life ?? 0.8) * (0.7 + Math.random() * 0.6),
        size: (opts.size ?? 0.35) * (0.7 + Math.random() * 0.6), color: opts.color || [1, 0.8, 0.4],
        gravity: opts.gravity ?? 2.5, alpha: opts.alpha ?? 1, drag: opts.drag ?? 0.8,
      });
    }
  };

  // ---- 콜라이더 & 수집함 ----
  const colliders = { circles: [], boxes: [] };
  const ctx = {
    scene, T, M, heightAt, heightAtNoStream, streamX, waterYAt,
    colliders,
    circles: colliders.circles, boxes: colliders.boxes,
    flames: [], banners: [], lights: [], animated: [], lamps: [], obelisks: [], lavaPools: [], chests: [],
    rng: mulberry32, burst,
    addCircle(x, z, r) { colliders.circles.push({ x, z, r }); },
    addBox(x0, x1, z0, z1) { colliders.boxes.push({ x0, x1, z0, z1 }); },
    tileMat(mat, rx, ry) {
      const m = mat.clone();
      if (m.map) { m.map = m.map.clone(); m.map.repeat.set(rx, ry); m.map.needsUpdate = true; }
      if (m.bumpMap) { m.bumpMap = m.bumpMap.clone(); m.bumpMap.repeat.set(rx, ry); m.bumpMap.needsUpdate = true; }
      return m;
    },
    addFlame(parent, x, y, z, scale = 1, withLight = false, lightDist = 16) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.35, 7).translate(0, 0.675, 0), M.flame);
      f.position.set(x, y, z); f.scale.setScalar(scale);
      const core = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.85, 6).translate(0, 0.42, 0), M.flameCore);
      core.position.set(x, y + 0.02, z); core.scale.setScalar(scale);
      parent.add(f, core);
      const phase = Math.random() * 10;
      ctx.flames.push({ mesh: f, core, base: scale, phase, x, y, z, parent });
      if (withLight) {
        const l = new THREE.PointLight(0xff9a40, 0, lightDist, 1.8); l.position.set(x, y + 0.5, z); parent.add(l);
        ctx.lights.push({ light: l, day: 0, night: 16 * scale, flicker: true });
      }
    },
    addBanner(parent, x, y, z, ry, w, h, mat) {
      const geo = new THREE.PlaneGeometry(w, h, 4, 8).translate(0, -h / 2, 0);
      const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true;
      parent.add(m);
      const base = geo.attributes.position.array.slice();
      ctx.banners.push({ mesh: m, base, w, h, phase: Math.random() * 6 });
      return m;
    },
    addChest(parent, wx, wz, ry = 0, tier = 'gold-rare') {
      const g = makeChest(ctx, tier);
      const y = heightAt(wx, wz);
      g.position.set(wx, y, wz); g.rotation.y = ry;
      parent.add(g);
      const rec = { group: g, lid: g.userData.lid, x: wx, z: wz, y, ry, tier, opened: false, glow: g.userData.glow };
      ctx.chests.push(rec);
      return rec;
    },
    plantTree(parent, x, z, s = 1, type = 'oak') {
      const y = heightAt(x, z);
      const grp = new THREE.Group(); grp.position.set(x, y, z);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.6, 3.6, 7).translate(0, 1.8, 0), M.bark);
      trunk.castShadow = true; trunk.receiveShadow = true; grp.add(trunk);
      const leaf = new THREE.Mesh(type === 'pine'
        ? mergeGeos([new THREE.ConeGeometry(2.4, 2.9, 8).translate(0, 4.4, 0), new THREE.ConeGeometry(1.9, 2.5, 8).translate(0, 6.1, 0), new THREE.ConeGeometry(1.3, 2.2, 8).translate(0, 7.7, 0)])
        : mergeGeos([new THREE.IcosahedronGeometry(2.1, 1).scale(1, 0.82, 1).translate(0, 4.9, 0), new THREE.IcosahedronGeometry(1.55, 1).translate(1.45, 4.3, 0.5), new THREE.IcosahedronGeometry(1.5, 1).translate(-1.3, 4.5, -0.6), new THREE.IcosahedronGeometry(1.3, 1).translate(0.2, 5.9, -0.7)]),
        type === 'pine' ? std({ color: 0x3f7c4c, roughness: 0.9, flatShading: true }) : std({ color: 0x5a9a44, roughness: 0.9, flatShading: true }));
      leaf.castShadow = true; leaf.receiveShadow = true; grp.add(leaf);
      grp.scale.setScalar(s); grp.rotation.y = Math.random() * 6;
      parent.add(grp);
      ctx.addCircle(x, z, 0.9 * s);
      return grp;
    },
    inExclusion(x, z, pad = 0) {
      if (Math.hypot(x - WORLD.village.x, z - WORLD.village.z) < 49 + pad) return true;
      if (x > -60 - pad && x < 60 + pad && z > -174 - pad && z < -62 + pad) return true;
      if (Math.hypot(x - WORLD.ruins.x, z - WORLD.ruins.z) < 35 + pad) return true;
      if (Math.hypot(x - WORLD.arena.x, z - WORLD.arena.z) < 34 + pad) return true;
      if (Math.hypot(x + 158, z - 22) < 11 + pad) return true;
      if (distToPath(x, z) < 4.2 + pad * 0.5) return true;
      return false;
    },
  };

  // ---- 지형 메쉬 ----
  const SEG = 230; const size = WORLD.size;
  const tg = new THREE.PlaneGeometry(size, size, SEG, SEG);
  tg.rotateX(-PI / 2);
  const pos = tg.attributes.position, uv = tg.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, heightAt(x, z));
    uv.setXY(i, (x + WORLD.half) / size, 1 - (z + WORLD.half) / size);
  }
  tg.computeVertexNormals();
  const terrainMap = buildTerrainMap();
  const terrainMat = std({ map: terrainMap, roughness: 0.95, metalness: 0.0 });
  const terrain = new THREE.Mesh(tg, terrainMat);
  terrain.receiveShadow = true; terrain.name = 'terrain';
  scene.add(terrain);

  // ---- 구조물 ----
  buildVillage(ctx);
  buildCastle(ctx);
  buildForest(ctx);
  buildRuins(ctx);
  buildPeak(ctx);

  // ---- 하늘 돔 ----
  const skyUniforms = {
    topColor: { value: new THREE.Color(0x2f74d8) }, horizonColor: { value: new THREE.Color(0xa9d9ff) },
    sunColor: { value: new THREE.Color(0xfff0d0) }, sunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3) }, sunGlow: { value: 1.0 },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 topColor; uniform vec3 horizonColor; uniform vec3 sunColor; uniform vec3 sunDir; uniform float sunGlow; varying vec3 vDir;
      void main(){ vec3 d = normalize(vDir); float h = max(d.y, 0.0); vec3 col = mix(horizonColor, topColor, pow(h, 0.52));
        float sd = max(dot(d, normalize(sunDir)), 0.0);
        col += sunColor * (pow(sd, 800.0) * 2.2 + pow(sd, 16.0) * 0.35 * sunGlow + pow(sd, 3.0) * 0.12 * sunGlow);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), skyMat);
  sky.frustumCulled = false; sky.renderOrder = -10;
  scene.add(sky);

  // ---- 별 ----
  const starGeo = new THREE.BufferGeometry(); const sp = [];
  for (let i = 0; i < 1100; i++) {
    const a = Math.random() * PI * 2, e = Math.asin(Math.random() * 0.96 + 0.02), r = 660;
    sp.push(cos(a) * cos(e) * r, sin(e) * r, sin(a) * cos(e) * r);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xdde8ff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const stars = new THREE.Points(starGeo, starMat); stars.frustumCulled = false; stars.renderOrder = -9;
  scene.add(stars);

  // ---- 구름 ----
  const cloudGroup = new THREE.Group(); scene.add(cloudGroup);
  const cloudMat = std({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.9, emissive: 0xdfe9ff, emissiveIntensity: 0.5, fog: false });
  const cloudShape = mergeGeos([
    new THREE.SphereGeometry(1, 9, 7).scale(1.5, 0.7, 1.0).translate(0, 0, 0),
    new THREE.SphereGeometry(0.8, 9, 7).scale(1.3, 0.75, 1.0).translate(1.3, 0.1, 0.2),
    new THREE.SphereGeometry(0.75, 9, 7).scale(1.3, 0.8, 1.0).translate(-1.35, 0.05, -0.2),
    new THREE.SphereGeometry(0.7, 9, 7).scale(1.2, 0.7, 1.0).translate(0.3, 0.45, 0.1),
  ]);
  for (let i = 0; i < 20; i++) {
    const cl = new THREE.Mesh(cloudShape, cloudMat);
    const a = Math.random() * PI * 2, r = 90 + Math.random() * 230;
    cl.position.set(cos(a) * r, 78 + Math.random() * 46, sin(a) * r);
    cl.scale.setScalar(9 + Math.random() * 14); cl.rotation.y = Math.random() * PI;
    cloudGroup.add(cl);
  }

  // ---- 조명 ----
  const hemi = new THREE.HemisphereLight(0xbfe3ff, 0x3d4a2c, 1.0); scene.add(hemi);
  const ambient = new THREE.AmbientLight(0x5b6b8f, 0.32); scene.add(ambient);
  const sun = new THREE.DirectionalLight(0xfff2d6, 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 10; sun.shadow.camera.far = 300;
  sun.shadow.camera.left = -55; sun.shadow.camera.right = 55; sun.shadow.camera.top = 55; sun.shadow.camera.bottom = -55;
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  scene.add(sun); scene.add(sun.target);

  // ---- 낮/밤 ----
  let time = 0.4; let timeFrozen = false; let elapsed = 0; let qualityScale = 1;
  const DAY_LENGTH = 480;
  const cTopN = new THREE.Color(0x0c1644), cTopD = new THREE.Color(0x2f74d8), cTopS = new THREE.Color(0x5a3d86);
  const cHorN = new THREE.Color(0x22336e), cHorD = new THREE.Color(0xa9d9ff), cHorS = new THREE.Color(0xff8a56);
  const cSunD = new THREE.Color(0xfff2d6), cSunS = new THREE.Color(0xff9552), cSunN = new THREE.Color(0xaec6ff);
  const cFogTmp = new THREE.Color(); const cSunDir = new THREE.Vector3();
  const env = { day: 1, night: 0, sunset: 0, elev: 1 };
  let sunDir = new THREE.Vector3(0.4, 0.8, 0.3);
  let lightCount = 0;

  function applyTime(t, px = 0, pz = 0) {
    const a = (t - 0.25) * PI * 2;
    const elev = sin(a);
    sunDir = new THREE.Vector3(cos(a) * 0.78, Math.max(0.06, elev), 0.42).normalize();
    if (elev < 0) sunDir.set(-cos(a) * 0.45, Math.max(0.55, -elev * 0.85), 0.4).normalize(); // 달빛
    const day = smoothstep(-0.06, 0.28, elev);
    const night = 1 - smoothstep(-0.14, 0.1, elev);
    const sunset = clamp(1 - Math.abs(elev) / 0.34, 0, 1) * (elev > -0.2 ? 1 : 0);
    env.day = day; env.night = night; env.sunset = sunset; env.elev = elev;

    const top = cTopN.clone().lerp(cTopD, day).lerp(cTopS, sunset * 0.55);
    const hor = cHorN.clone().lerp(cHorD, day).lerp(cHorS, sunset * 0.85);
    skyUniforms.topColor.value.copy(top);
    skyUniforms.horizonColor.value.copy(hor);
    skyUniforms.sunDir.value.copy(sunDir);
    skyUniforms.sunColor.value.copy(cSunN.clone().lerp(cSunD, day).lerp(cSunS, sunset * 0.9));
    skyUniforms.sunGlow.value = 0.4 + day * 0.9 + sunset * 0.8;
    cFogTmp.copy(hor).lerp(top, 0.22);
    scene.fog.color.copy(cFogTmp);
    scene.fog.density = (0.0009 + night * 0.00042) * qualityScale;
    scene.background.copy(hor).lerp(top, 0.3);

    sun.color.copy(cSunN.clone().lerp(cSunD, day).lerp(cSunS, sunset * 0.85));
    sun.intensity = 0.95 + 1.65 * day + 0.6 * sunset;
    sun.position.set(px + sunDir.x * 130, Math.max(20, sunDir.y * 130), pz + sunDir.z * 130);
    sun.target.position.set(px, 0, pz); sun.target.updateMatrixWorld();
    hemi.color.copy(hor).lerp(new THREE.Color(0x4a6fe0), night * 0.4);
    hemi.groundColor.setHex(0x3b4a2c).lerp(new THREE.Color(0x26335a), night * 0.7);
    hemi.intensity = 0.62 + 0.52 * day;
    ambient.color.copy(cSunN).lerp(new THREE.Color(0xffffff), day);
    ambient.intensity = 0.36 + 0.04 * day;
    if (renderer) renderer.toneMappingExposure = 1.02 + 0.08 * day + 0.04 * sunset;
    starMat.opacity = night * 0.95;
    starMat.size = 2.5;
    cloudMat.opacity = 0.9 - night * 0.5;
    cloudMat.emissiveIntensity = 0.2 + 0.4 * day;
    M.windowMat.emissiveIntensity = 0.45 + night * 2.6 + sunset * 0.8;
    M.lampGlow.emissiveIntensity = 0.7 + night * 2.8;
    M.fountainCrystal.emissiveIntensity = 0.35 + night * 1.1;
    M.runeGlowStanding.emissiveIntensity = 0.9 + night * 1.0;
    M.runeGlowViolet.emissiveIntensity = 0.85 + night * 0.9;
    M.runeGlowOrange.emissiveIntensity = 1.5 + sunset * 0.6 + night * 0.6;
    // 세계 광원 강도
    for (const L of ctx.lights) {
      const target = lerp(L.day, L.night, night) * (L.flicker ? (0.86 + Math.random() * 0.22) : 1);
      L.light.intensity = target;
    }
  }

  function update(dt, playerPos, camera) {
    elapsed += dt;
    const px = playerPos ? playerPos.x : 0, pz = playerPos ? playerPos.z : 0;
    if (!timeFrozen) time = (time + dt / DAY_LENGTH) % 1;
    applyTime(time, px, pz);
    sky.position.set(camera ? camera.position.x : 0, 0, camera ? camera.position.z : 0);
    stars.position.copy(sky.position);
    cloudGroup.rotation.y += dt * 0.006;
    // 불꽃 일렁임
    for (const f of ctx.flames) {
      const k = 0.84 + sin(elapsed * 9 + f.phase) * 0.14 + Math.random() * 0.1;
      f.mesh.scale.set(f.base * (0.9 + sin(elapsed * 7 + f.phase) * 0.08), f.base * k * 1.15, f.base * (0.9 + cos(elapsed * 8 + f.phase) * 0.08));
      f.mesh.rotation.y += dt * 2.4;
      f.core.scale.setScalar(f.base * (0.7 + sin(elapsed * 11 + f.phase) * 0.12));
    }
    // 깃발 펄럭임
    for (const b of ctx.banners) {
      const attr = b.mesh.geometry.attributes.position; const arr = attr.array; const base = b.base;
      for (let i = 0; i < attr.count; i++) {
        const bx = base[i * 3], by = base[i * 3 + 1], bz = base[i * 3 + 2];
        const k = clamp(-by / b.h, 0, 1);
        arr[i * 3] = bx + sin(elapsed * 2.4 + by * 2.2 + b.phase) * 0.08 * k;
        arr[i * 3 + 2] = bz + sin(elapsed * 3.1 + by * 3.0 + b.phase + bx * 1.2) * 0.32 * k;
      }
      attr.needsUpdate = true;
      b.mesh.geometry.computeVertexNormals();
    }
    for (const fn of ctx.animated) fn(dt, elapsed);
    particles.update(dt);
    // 봉우리 불씨 / 숲 반딧불
    if (playerPos) {
      const dPeak = Math.hypot(px - WORLD.peak.x, pz - WORLD.peak.z);
      if (dPeak < 100 && Math.random() < dt * 16) {
        const a = Math.random() * PI * 2, r = 8 + Math.random() * 55;
        const ex = WORLD.peak.x + cos(a) * r, ez = WORLD.peak.z + sin(a) * r;
        burst(new THREE.Vector3(ex, heightAt(ex, ez) + 1 + Math.random() * 6, ez), 1, { color: [1, 0.45, 0.12], speed: 0.4, up: 1.4, life: 2.6, size: 0.2, gravity: -0.35, alpha: 0.85 });
      }
      if (env.night > 0.35 && Math.random() < dt * 9) {
        const a = Math.random() * PI * 2, r = 4 + Math.random() * 26;
        const fx = px + cos(a) * r, fz = pz + sin(a) * r;
        burst(new THREE.Vector3(fx, heightAt(fx, fz) + 1.2 + Math.random() * 2.5, fz), 1, { color: [0.8, 1, 0.45], speed: 0.3, up: 0.15, life: 2.4, size: 0.14, gravity: -0.05, alpha: 0.9 });
      }
    }
    // 폐허 오벨리스크 룬
    for (const ob of ctx.obelisks) { ob.mesh.rotation.y = PI / 4 + sin(elapsed * 0.5) * 0.05; }
    lightCount = ctx.lights.length;
  }

  applyTime(time, 0, 0);

  return {
    scene, T, M, ctx, terrain, sky, stars, sun, hemi, ambient, particles,
    heightAt, heightAtNoStream, streamX, waterYAt, biomeAt, distToPath, inExclusion: ctx.inExclusion,
    colliders, waypoints: [], obelisks: ctx.obelisks, chests: ctx.chests, lavaPools: ctx.lavaPools,
    env, burst,
    getTime: () => time, setTime: (t) => { time = ((t % 1) + 1) % 1; timeFrozen = true; applyTime(time, 0, 0); }, resumeTime: () => { timeFrozen = false; }, freeze: (b) => { timeFrozen = b; },
    update,
    applyQuality(q) {
      const map = {
        low: { shadow: 1024, pix: 0.7, fog: 1.55, env: 0 },
        medium: { shadow: 1536, pix: 0.85, fog: 1.2, env: 0.2 },
        high: { shadow: 2048, pix: 1.0, fog: 1.0, env: 0.32 },
        ultra: { shadow: 4096, pix: 1.0, fog: 0.85, env: 0.42 },
      };
      const cfg = map[q] || map.high;
      if (sun.shadow.mapSize.width !== cfg.shadow && renderer) {
        sun.shadow.mapSize.set(cfg.shadow, cfg.shadow);
        if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      }
      if (scene.environment) scene.environmentIntensity = cfg.env;
      qualityScale = cfg.fog;
      return cfg;
    },
    setFogScale(k) { qualityScale = k; },
    getQualityScale: () => qualityScale,
    get smooth() { return env; },
  };
}
