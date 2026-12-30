// ⚔️ 에테리아 연대기 — 프로시저럴 PBR 텍스처 (CanvasTexture: albedo + bump + roughness)
import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function tex(canvas, { repeat = 1, srgb = true, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}
function noiseOverlay(ctx, w, h, rand, alpha, dark = false) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * 255 * alpha;
    const v = dark ? -Math.abs(n) : n;
    d[i] = Math.max(0, Math.min(255, d[i] + v));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + v));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + v));
  }
  ctx.putImageData(img, 0, 0);
}

// ---- 잔디 (albedo + bump) ----
function grassPair() {
  const S = 256; const rand = mulberry32(11);
  const a = makeCanvas(S, S), b = makeCanvas(S, S);
  const ca = a.getContext('2d'), cb = b.getContext('2d');
  ca.fillStyle = '#3c7a34'; ca.fillRect(0, 0, S, S);
  cb.fillStyle = '#808080'; cb.fillRect(0, 0, S, S);
  for (let i = 0; i < 2600; i++) {
    const x = rand() * S, y = rand() * S, len = 4 + rand() * 10, lean = (rand() - 0.5) * 5;
    const g = 90 + Math.floor(rand() * 80);
    ca.strokeStyle = `rgba(${30 + Math.floor(rand() * 40)},${g},${30 + Math.floor(rand() * 30)},${0.35 + rand() * 0.4})`;
    ca.lineWidth = 1 + rand() * 1.2;
    ca.beginPath(); ca.moveTo(x, y); ca.lineTo(x + lean, y - len); ca.stroke();
    cb.strokeStyle = `rgba(255,255,255,${0.15 + rand() * 0.3})`;
    cb.lineWidth = 1;
    cb.beginPath(); cb.moveTo(x, y); cb.lineTo(x + lean, y - len); cb.stroke();
  }
  noiseOverlay(ca, S, S, rand, 0.12);
  return { map: tex(a, { repeat: 1 }), bumpMap: tex(b, { srgb: false, repeat: 1 }) };
}

// ---- 흙길 ----
function dirtTexture() {
  const S = 256; const rand = mulberry32(23);
  const c = makeCanvas(S, S); const x = c.getContext('2d');
  x.fillStyle = '#7a5a3c'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 900; i++) {
    const r = 1 + rand() * 4;
    x.fillStyle = `rgba(${60 + rand() * 70 | 0},${40 + rand() * 45 | 0},${25 + rand() * 30 | 0},${0.25 + rand() * 0.35})`;
    x.beginPath(); x.arc(rand() * S, rand() * S, r, 0, Math.PI * 2); x.fill();
  }
  for (let i = 0; i < 40; i++) {
    x.fillStyle = `rgba(${140 + rand() * 40 | 0},${120 + rand() * 30 | 0},${95 + rand() * 30 | 0},0.5)`;
    x.beginPath(); x.ellipse(rand() * S, rand() * S, 2 + rand() * 4, 1.5 + rand() * 2, rand() * 3, 0, Math.PI * 2); x.fill();
  }
  noiseOverlay(x, S, S, rand, 0.14);
  return tex(c);
}

// ---- 자갈 광장 ----
function cobbleTexture() {
  const S = 256; const rand = mulberry32(37);
  const c = makeCanvas(S, S), b = makeCanvas(S, S);
  const x = c.getContext('2d'), y = b.getContext('2d');
  x.fillStyle = '#3d3a37'; x.fillRect(0, 0, S, S);
  y.fillStyle = '#2a2a2a'; y.fillRect(0, 0, S, S);
  const rows = 8, cols = 6;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols + 1; col++) {
      const off = (r % 2) * (S / cols / 2);
      const cw = S / cols, ch = S / rows;
      const px = col * cw - off + 2, py = r * ch + 2, w = cw - 4, h = ch - 4;
      const base = 110 + rand() * 55;
      const g = x.createLinearGradient(px, py, px, py + h);
      g.addColorStop(0, `rgb(${base + 18 | 0},${base + 14 | 0},${base + 8 | 0})`);
      g.addColorStop(1, `rgb(${base - 15 | 0},${base - 18 | 0},${base - 22 | 0})`);
      x.fillStyle = g;
      roundRect(x, px, py, w, h, 6); x.fill();
      y.fillStyle = `rgb(${150 + rand() * 80 | 0},${150 + rand() * 80 | 0},${150 + rand() * 80 | 0})`;
      roundRect(y, px, py, w, h, 6); y.fill();
      x.strokeStyle = 'rgba(30,28,26,0.55)'; x.lineWidth = 1.5;
      roundRect(x, px, py, w, h, 6); x.stroke();
    }
  }
  noiseOverlay(x, S, S, rand, 0.12);
  return { map: tex(c), bumpMap: tex(b, { srgb: false }) };
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---- 성벽 돌 (albedo + bump) ----
function stoneBrickPair() {
  const S = 256; const rand = mulberry32(53);
  const c = makeCanvas(S, S), b = makeCanvas(S, S);
  const x = c.getContext('2d'), y = b.getContext('2d');
  x.fillStyle = '#2f2c29'; x.fillRect(0, 0, S, S);
  y.fillStyle = '#1c1c1c'; y.fillRect(0, 0, S, S);
  const rows = 6, cols = 4, bh = S / rows, bw = S / cols;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols + 1; col++) {
      const off = (r % 2) * bw * 0.5;
      const px = col * bw - off + 3, py = r * bh + 3, w = bw - 6, h = bh - 6;
      const base = 128 + rand() * 40;
      const g = x.createLinearGradient(px, py, px + w, py + h);
      g.addColorStop(0, `rgb(${base + 10 | 0},${base + 4 | 0},${base - 4 | 0})`);
      g.addColorStop(1, `rgb(${base - 28 | 0},${base - 32 | 0},${base - 36 | 0})`);
      x.fillStyle = g; x.fillRect(px, py, w, h);
      const bv = 140 + rand() * 90 | 0;
      y.fillStyle = `rgb(${bv},${bv},${bv})`; y.fillRect(px, py, w, h);
      x.strokeStyle = 'rgba(20,18,16,0.5)'; x.lineWidth = 1; x.strokeRect(px + 0.5, py + 0.5, w - 1, h - 1);
      if (rand() < 0.3) {
        x.fillStyle = `rgba(70,100,60,${0.15 + rand() * 0.2})`;
        x.beginPath(); x.ellipse(px + rand() * w, py + h - 2, 6 + rand() * 10, 3 + rand() * 4, 0, 0, Math.PI * 2); x.fill();
      }
    }
  }
  noiseOverlay(x, S, S, rand, 0.13);
  return { map: tex(c), bumpMap: tex(b, { srgb: false }) };
}

// ---- 큰 석재 블록 (성채 본체·탑) ----
function stoneBlockPair() {
  const S = 256; const rand = mulberry32(67);
  const c = makeCanvas(S, S), b = makeCanvas(S, S);
  const x = c.getContext('2d'), y = b.getContext('2d');
  x.fillStyle = '#8a857c'; x.fillRect(0, 0, S, S);
  y.fillStyle = '#808080'; y.fillRect(0, 0, S, S);
  for (let i = 0; i < 7; i++) {
    const px = 4 + (i % 2) * 128 + (i > 1 ? 0 : 0), py = Math.floor(i / 2) * 64 + 2;
    x.fillStyle = `rgba(${110 + rand() * 30 | 0},${106 + rand() * 28 | 0},${98 + rand() * 26 | 0},0.85)`;
    x.fillRect(px - 4 + (i % 2 ? 0 : 0), py, 122, 60);
    x.strokeStyle = 'rgba(40,38,34,0.5)'; x.strokeRect(px - 4, py, 122, 60);
  }
  for (let i = 0; i < 30; i++) {
    const px = rand() * S, py = rand() * S;
    x.strokeStyle = `rgba(40,36,30,${0.15 + rand() * 0.2})`; x.lineWidth = 1;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + (rand() - 0.5) * 60, py + (rand() - 0.5) * 40); x.stroke();
  }
  noiseOverlay(x, S, S, rand, 0.15);
  return { map: tex(c), bumpMap: tex(b, { srgb: false }) };
}

// ---- 나무 판자 (albedo + bump) ----
function woodPair(base = [122, 82, 46]) {
  const S = 256; const rand = mulberry32(89);
  const c = makeCanvas(S, S), b = makeCanvas(S, S);
  const x = c.getContext('2d'), y = b.getContext('2d');
  x.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`; x.fillRect(0, 0, S, S);
  y.fillStyle = '#909090'; y.fillRect(0, 0, S, S);
  const planks = 5, ph = S / planks;
  for (let p = 0; p < planks; p++) {
    const py = p * ph;
    const d = (rand() - 0.5) * 30;
    x.fillStyle = `rgb(${base[0] + d | 0},${base[1] + d | 0},${base[2] + d * 0.6 | 0})`;
    x.fillRect(0, py + 2, S, ph - 4);
    y.fillStyle = `rgb(${140 + rand() * 60 | 0},${140 + rand() * 60 | 0},${140 + rand() * 60 | 0})`;
    y.fillRect(0, py + 2, S, ph - 4);
    for (let i = 0; i < 14; i++) {
      const gy = py + 6 + rand() * (ph - 12);
      x.strokeStyle = `rgba(${base[0] - 40},${base[1] - 30},${base[2] - 20},${0.15 + rand() * 0.25})`;
      x.lineWidth = 1;
      x.beginPath(); x.moveTo(0, gy); x.bezierCurveTo(S * 0.3, gy + (rand() - 0.5) * 6, S * 0.6, gy + (rand() - 0.5) * 6, S, gy); x.stroke();
    }
    x.fillStyle = 'rgba(25,15,8,0.55)'; x.fillRect(0, py, S, 2.5);
    y.fillStyle = '#303030'; y.fillRect(0, py, S, 2.5);
  }
  noiseOverlay(x, S, S, rand, 0.08);
  return { map: tex(c), bumpMap: tex(b, { srgb: false }) };
}

// ---- 껍질(bark) ----
function barkPair() {
  const S = 128; const rand = mulberry32(101);
  const c = makeCanvas(S, S), b = makeCanvas(S, S);
  const x = c.getContext('2d'), y = b.getContext('2d');
  x.fillStyle = '#4a3322'; x.fillRect(0, 0, S, S);
  y.fillStyle = '#707070'; y.fillRect(0, 0, S, S);
  for (let i = 0; i < 70; i++) {
    const px = rand() * S;
    x.strokeStyle = `rgba(${35 + rand() * 30 | 0},${22 + rand() * 20 | 0},${12 + rand() * 12 | 0},${0.4 + rand() * 0.4})`;
    x.lineWidth = 1 + rand() * 2.5;
    x.beginPath(); x.moveTo(px, 0);
    x.bezierCurveTo(px + (rand() - 0.5) * 14, S * 0.33, px + (rand() - 0.5) * 14, S * 0.66, px + (rand() - 0.5) * 8, S);
    x.stroke();
    y.strokeStyle = `rgba(${220 - rand() * 60 | 0},${220 - rand() * 60 | 0},${220 - rand() * 60 | 0},0.5)`;
    y.lineWidth = 1;
    y.beginPath(); y.moveTo(px, 0); y.lineTo(px + (rand() - 0.5) * 8, S); y.stroke();
  }
  return { map: tex(c), bumpMap: tex(b, { srgb: false }) };
}

// ---- 지붕 기와 ----
function roofPair() {
  const S = 256; const rand = mulberry32(131);
  const c = makeCanvas(S, S), b = makeCanvas(S, S);
  const x = c.getContext('2d'), y = b.getContext('2d');
  x.fillStyle = '#6b2c26'; x.fillRect(0, 0, S, S);
  y.fillStyle = '#606060'; y.fillRect(0, 0, S, S);
  const rows = 8, cols = 8, rw = S / rows, cw = S / cols;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const px = col * cw + ((r % 2) ? cw / 2 : 0), py = r * rw;
      const v = rand() * 28 - 14;
      x.fillStyle = `rgb(${128 + v | 0},${52 + v * 0.5 | 0},${42 + v * 0.4 | 0})`;
      x.beginPath(); x.moveTo(px, py + rw);
      x.lineTo(px, py + rw * 0.4);
      x.quadraticCurveTo(px + cw / 2, py - rw * 0.25, px + cw, py + rw * 0.4);
      x.lineTo(px + cw, py + rw); x.closePath(); x.fill();
      x.strokeStyle = 'rgba(40,12,10,0.5)'; x.lineWidth = 1; x.stroke();
      y.fillStyle = `rgb(${170 + rand() * 60 | 0},${170 + rand() * 60 | 0},${170 + rand() * 60 | 0})`;
      y.beginPath(); y.moveTo(px, py + rw); y.lineTo(px, py + rw * 0.4);
      y.quadraticCurveTo(px + cw / 2, py - rw * 0.25, px + cw, py + rw * 0.4); y.lineTo(px + cw, py + rw); y.closePath(); y.fill();
    }
  }
  noiseOverlay(x, S, S, rand, 0.1);
  return { map: tex(c), bumpMap: tex(b, { srgb: false }) };
}

// ---- 금속 (브러시드) ----
function metalTexture(base = [170, 178, 190]) {
  const S = 128; const rand = mulberry32(151);
  const c = makeCanvas(S, S); const x = c.getContext('2d');
  x.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 400; i++) {
    const yy = rand() * S;
    x.strokeStyle = `rgba(${rand() < 0.5 ? 255 : 40},${rand() < 0.5 ? 255 : 40},${rand() < 0.5 ? 255 : 50},${rand() * 0.12})`;
    x.lineWidth = 0.6;
    x.beginPath(); x.moveTo(0, yy); x.lineTo(S, yy + (rand() - 0.5) * 2); x.stroke();
  }
  return tex(c);
}
function rustTexture() {
  const S = 128; const rand = mulberry32(163);
  const c = makeCanvas(S, S); const x = c.getContext('2d');
  x.fillStyle = '#6b4a35'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 300; i++) {
    x.fillStyle = `rgba(${120 + rand() * 60 | 0},${60 + rand() * 40 | 0},${30 + rand() * 25 | 0},${0.2 + rand() * 0.4})`;
    x.beginPath(); x.arc(rand() * S, rand() * S, 1 + rand() * 4, 0, Math.PI * 2); x.fill();
  }
  return tex(c);
}

// ---- 용암 균열 (발광) ----
function lavaTexture() {
  const S = 256; const rand = mulberry32(181);
  const c = makeCanvas(S, S); const x = c.getContext('2d');
  x.fillStyle = '#1a0c08'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 26; i++) {
    let px = rand() * S, py = rand() * S;
    x.strokeStyle = `rgba(${255},${90 + rand() * 110 | 0},${20 + rand() * 30 | 0},${0.55 + rand() * 0.4})`;
    x.lineWidth = 1.5 + rand() * 3.5;
    x.shadowColor = '#ff6a1a'; x.shadowBlur = 10;
    x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 6; k++) { px += (rand() - 0.5) * 70; py += (rand() - 0.5) * 70; x.lineTo(px, py); }
    x.stroke();
  }
  x.shadowBlur = 0;
  return tex(c);
}
function obsidianTexture() {
  const S = 128; const rand = mulberry32(191);
  const c = makeCanvas(S, S); const x = c.getContext('2d');
  x.fillStyle = '#221a22'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 60; i++) {
    x.strokeStyle = `rgba(${90 + rand() * 60 | 0},${60 + rand() * 40 | 0},${100 + rand() * 60 | 0},${0.15 + rand() * 0.25})`;
    x.lineWidth = 1;
    x.beginPath(); x.moveTo(rand() * S, rand() * S); x.lineTo(rand() * S, rand() * S); x.stroke();
  }
  noiseOverlay(x, S, S, rand, 0.1);
  return tex(c);
}

// ---- 룬 문자 (발광) ----
function runeTexture(color = '#7dfcd0') {
  const W = 128, H = 256; const rand = mulberry32(211);
  const c = makeCanvas(W, H); const x = c.getContext('2d');
  x.fillStyle = '#101418'; x.fillRect(0, 0, W, H);
  x.strokeStyle = color; x.lineCap = 'round';
  x.shadowColor = color; x.shadowBlur = 12;
  for (let row = 0; row < 5; row++) {
    const cy = 30 + row * 48;
    x.lineWidth = 4;
    x.beginPath();
    x.moveTo(64, cy - 16); x.lineTo(64, cy + 16);
    x.moveTo(64, cy - 8); x.lineTo(84, cy - 16); x.moveTo(64, cy + 2); x.lineTo(44, cy - 6);
    x.moveTo(64, cy + 6); x.lineTo(86, cy + 14);
    x.moveTo(48, cy + 16); x.lineTo(64, cy + 8); x.lineTo(80, cy + 16);
    x.stroke();
    if (rand() < 0.5) { x.beginPath(); x.arc(64, cy, 20, 0, Math.PI * 2); x.lineWidth = 2; x.stroke(); }
  }
  return tex(c);
}

// ---- 현수막 (문장) ----
function bannerTexture(bg = '#8e1b24', trim = '#e8b84a', emblem = 'sun') {
  const W = 128, H = 256;
  const c = makeCanvas(W, H); const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  const g = x.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, 'rgba(0,0,0,0.28)'); g.addColorStop(0.5, 'rgba(255,255,255,0.08)'); g.addColorStop(1, 'rgba(0,0,0,0.28)');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = trim; x.fillRect(0, 0, W, 14); x.fillRect(0, H - 14, W, 14); x.fillRect(0, 0, 10, H); x.fillRect(W - 10, 0, 10, H);
  x.fillStyle = trim; x.strokeStyle = trim; x.lineWidth = 8;
  if (emblem === 'sun') {
    x.beginPath(); x.arc(W / 2, H * 0.42, 26, 0, Math.PI * 2); x.fill();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      x.beginPath(); x.moveTo(W / 2 + Math.cos(a) * 32, H * 0.42 + Math.sin(a) * 32);
      x.lineTo(W / 2 + Math.cos(a) * 48, H * 0.42 + Math.sin(a) * 48); x.stroke();
    }
  } else {
    // 검 문장
    x.beginPath(); x.moveTo(W / 2, H * 0.22); x.lineTo(W / 2 + 10, H * 0.32); x.lineTo(W / 2 + 10, H * 0.58);
    x.lineTo(W / 2 + 34, H * 0.58); x.lineTo(W / 2 + 34, H * 0.63); x.lineTo(W / 2 + 10, H * 0.63); x.lineTo(W / 2 + 10, H * 0.7);
    x.lineTo(W / 2 - 10, H * 0.7); x.lineTo(W / 2 - 10, H * 0.63); x.lineTo(W / 2 - 34, H * 0.63); x.lineTo(W / 2 - 34, H * 0.58);
    x.lineTo(W / 2 - 10, H * 0.58); x.lineTo(W / 2 - 10, H * 0.32); x.closePath(); x.fill();
  }
  return tex(c);
}

// ---- 천 (직물) ----
function clothTexture(base = '#20304f') {
  const S = 128; const rand = mulberry32(229);
  const c = makeCanvas(S, S); const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, S, S);
  for (let i = 0; i < S; i += 2) {
    x.fillStyle = `rgba(255,255,255,${0.03 + rand() * 0.03})`; x.fillRect(0, i, S, 1);
    x.fillStyle = `rgba(0,0,0,${0.05 + rand() * 0.05})`; x.fillRect(i, 0, 1, S);
  }
  return tex(c);
}

// ---- 대리석/밝은 석재 ----
function marbleTexture() {
  const S = 256; const rand = mulberry32(241);
  const c = makeCanvas(S, S); const x = c.getContext('2d');
  x.fillStyle = '#cfc9bb'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 22; i++) {
    x.strokeStyle = `rgba(${90 + rand() * 40 | 0},${86 + rand() * 40 | 0},${80 + rand() * 40 | 0},${0.15 + rand() * 0.25})`;
    x.lineWidth = 1 + rand() * 2;
    x.beginPath(); let px = rand() * S, py = rand() * S; x.moveTo(px, py);
    for (let k = 0; k < 4; k++) { px += (rand() - 0.5) * 90; py += (rand() - 0.5) * 90; x.lineTo(px, py); }
    x.stroke();
  }
  noiseOverlay(x, S, S, rand, 0.06);
  return tex(c);
}

// ---- 파티클 스프라이트 (부드러운 원) ----
export function makeGlowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const S = 64; const c = makeCanvas(S, S); const x = c.getContext('2d');
  const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, inner); g.addColorStop(0.35, 'rgba(255,255,255,0.55)'); g.addColorStop(1, outer);
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function makeSmokeTexture() {
  const S = 64; const c = makeCanvas(S, S); const x = c.getContext('2d');
  const rand = mulberry32(271);
  for (let i = 0; i < 14; i++) {
    const px = S / 2 + (rand() - 0.5) * 26, py = S / 2 + (rand() - 0.5) * 26, r = 10 + rand() * 14;
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---- 창문 발광 ----
function windowTexture() {
  const W = 64, H = 96; const c = makeCanvas(W, H); const x = c.getContext('2d');
  x.fillStyle = '#20160c'; x.fillRect(0, 0, W, H);
  const g = x.createRadialGradient(W / 2, H / 2, 4, W / 2, H / 2, H * 0.6);
  g.addColorStop(0, '#fff3b0'); g.addColorStop(0.5, '#ffc44d'); g.addColorStop(1, '#9a5a12');
  x.fillStyle = g;
  x.beginPath(); x.moveTo(W / 2, 4); x.lineTo(W - 6, H * 0.32); x.lineTo(W - 6, H - 4); x.lineTo(6, H - 4); x.lineTo(6, H * 0.32); x.closePath(); x.fill();
  x.strokeStyle = '#2a1a0a'; x.lineWidth = 4;
  x.beginPath(); x.moveTo(W / 2, 4); x.lineTo(W / 2, H - 4); x.moveTo(6, H * 0.5); x.lineTo(W - 6, H * 0.5); x.stroke();
  return tex(c);
}

export function createTextures() {
  const T = {};
  const g = grassPair(); T.grass = g.map; T.grassBump = g.bumpMap;
  T.dirt = dirtTexture();
  const cb = cobbleTexture(); T.cobble = cb.map; T.cobbleBump = cb.bumpMap;
  const sb = stoneBrickPair(); T.stoneBrick = sb.map; T.stoneBrickBump = sb.bumpMap;
  const sbl = stoneBlockPair(); T.stoneBlock = sbl.map; T.stoneBlockBump = sbl.bumpMap;
  const wd = woodPair(); T.wood = wd.map; T.woodBump = wd.bumpMap;
  const wdDark = woodPair([84, 56, 34]); T.woodDark = wdDark.map; T.woodDarkBump = wdDark.bumpMap;
  const bk = barkPair(); T.bark = bk.map; T.barkBump = bk.bumpMap;
  const rf = roofPair(); T.roof = rf.map; T.roofBump = rf.bumpMap;
  T.metal = metalTexture();
  T.metalDark = metalTexture([96, 104, 118]);
  T.gold = metalTexture([228, 186, 96]);
  T.rust = rustTexture();
  T.lava = lavaTexture();
  T.obsidian = obsidianTexture();
  T.rune = runeTexture();
  T.runeViolet = runeTexture('#c08bff');
  T.runeOrange = runeTexture('#ffb347');
  T.banner = bannerTexture('#8e1b24', '#e8b84a', 'sun');
  T.bannerBlue = bannerTexture('#1b3465', '#e8b84a', 'sword');
  T.cloth = clothTexture('#20304f');
  T.marble = marbleTexture();
  T.window = windowTexture();
  return T;
}
