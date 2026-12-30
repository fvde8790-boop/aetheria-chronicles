// ⚔️ 에테리아 연대기 — 절차적 판타지 사운드스케이프 (Web Audio API, 외부 음원 없음)
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]; // 장조 펜타토닉
const MOODS = {
  title: { root: 50, chord: [0, 7, 12, 16], tempo: 2.1, pad: 0.05, pluck: 0.05, wind: 0.02, reverb: 0.6 },
  village: { root: 48, chord: [0, 4, 7, 11], tempo: 1.6, pad: 0.05, pluck: 0.07, wind: 0.02, reverb: 0.5 },
  plains: { root: 50, chord: [0, 4, 7, 9], tempo: 1.9, pad: 0.04, pluck: 0.055, wind: 0.035, reverb: 0.45 },
  forest: { root: 45, chord: [0, 3, 7, 10], tempo: 1.7, pad: 0.05, pluck: 0.06, wind: 0.04, reverb: 0.6 },
  castle: { root: 43, chord: [0, 7, 12, 15], tempo: 2.4, pad: 0.06, pluck: 0.045, wind: 0.03, reverb: 0.7 },
  ruins: { root: 41, chord: [0, 3, 6, 10], tempo: 2.8, pad: 0.06, pluck: 0.04, wind: 0.05, reverb: 0.8 },
  peak: { root: 38, chord: [0, 1, 7, 8], tempo: 1.2, pad: 0.07, pluck: 0.03, wind: 0.06, reverb: 0.6 },
  night: { root: 46, chord: [0, 3, 7, 12], tempo: 2.5, pad: 0.055, pluck: 0.04, wind: 0.03, reverb: 0.75 },
  boss: { root: 36, chord: [0, 3, 6, 9], tempo: 0.45, pad: 0.08, pluck: 0.05, wind: 0.05, reverb: 0.5 },
};
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null; this.bgmBus = null; this.sfxBus = null;
    this.vol = { master: 0.8, bgm: 0.55, sfx: 0.8, muted: false };
    this.mood = 'title';
    this.timer = 0; this.step = 0;
    this.padNodes = null; this.windNode = null;
    this.noiseBuf = null;
    this.enabled = false;
    this.combatHeat = 0;
  }
  init() {
    if (this.ctx) { this.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    } catch (_) { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.connect(c.destination);
    this.bgmBus = c.createGain(); this.bgmBus.connect(this.master);
    this.sfxBus = c.createGain(); this.sfxBus.connect(this.master);
    // 리버브 (간단한 컨볼루션)
    this.reverb = c.createConvolver();
    const len = c.sampleRate * 1.8;
    const buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    this.reverb.buffer = buf;
    this.reverbGain = c.createGain(); this.reverbGain.gain.value = 0.5;
    this.reverb.connect(this.reverbGain); this.reverbGain.connect(this.master);
    this.revSend = c.createGain(); this.revSend.gain.value = 0.5; this.revSend.connect(this.reverb);
    // 노이즈 버퍼
    const nlen = c.sampleRate * 2;
    this.noiseBuf = c.createBuffer(1, nlen, c.sampleRate);
    const nd = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < nlen; i++) nd[i] = Math.random() * 2 - 1;
    this.enabled = true;
    this.applyVolumes();
    this.buildPad();
    this.buildWind();
    this.resume();
  }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); }
  setVolumes(v) { Object.assign(this.vol, v); this.applyVolumes(); }
  applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.vol.muted ? 0 : this.vol.master, t, 0.05);
    this.bgmBus.gain.setTargetAtTime(this.vol.bgm, t, 0.08);
    this.sfxBus.gain.setTargetAtTime(this.vol.sfx, t, 0.03);
  }
  buildPad() {
    const c = this.ctx;
    this.padGain = c.createGain(); this.padGain.gain.value = 0;
    this.padFilter = c.createBiquadFilter(); this.padFilter.type = 'lowpass'; this.padFilter.frequency.value = 700; this.padFilter.Q.value = 0.6;
    this.padGain.connect(this.padFilter); this.padFilter.connect(this.bgmBus); this.padFilter.connect(this.revSend);
    this.padOscs = [];
    for (let i = 0; i < 4; i++) {
      const o = c.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine';
      const g = c.createGain(); g.gain.value = 0.22;
      o.connect(g); g.connect(this.padGain);
      o.start();
      this.padOscs.push({ o, g });
    }
  }
  buildWind() {
    const c = this.ctx;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    this.windFilter = c.createBiquadFilter(); this.windFilter.type = 'bandpass'; this.windFilter.frequency.value = 420; this.windFilter.Q.value = 0.7;
    this.windGain = c.createGain(); this.windGain.gain.value = 0;
    src.connect(this.windFilter); this.windFilter.connect(this.windGain); this.windGain.connect(this.bgmBus);
    src.start();
  }
  setMood(mood) {
    if (this.mood === mood) return;
    this.mood = mood;
  }
  update(dt, night = 0) {
    if (!this.enabled || !this.ctx) return;
    const m = MOODS[this.mood] || MOODS.plains;
    const c = this.ctx; const t = c.currentTime;
    // 패드 화음
    const chord = m.chord.map((n) => midi(m.root + n - 12));
    this.padOscs.forEach((p, i) => {
      p.o.frequency.setTargetAtTime(chord[i] || chord[0], t, 0.6);
      p.g.gain.setTargetAtTime(0.22, t, 1.0);
    });
    const padLvl = m.pad * (this.mood === 'boss' ? 1.25 : 1);
    this.padGain.gain.setTargetAtTime(padLvl, t, 1.2);
    this.padFilter.frequency.setTargetAtTime(500 + (1 - night) * 500 + (this.mood === 'boss' ? 500 : 0), t, 1.0);
    this.windGain.gain.setTargetAtTime(m.wind * (1 + night * 0.4), t, 1.5);
    this.windFilter.frequency.setTargetAtTime(360 + Math.sin(t * 0.31) * 120 + night * 80, t, 0.8);
    // 하프 아르페지오
    this.timer -= dt;
    if (this.timer <= 0) {
      const tempo = m.tempo * (this.mood === 'boss' ? 1 : 1);
      this.timer = tempo * (0.55 + Math.random() * 0.6);
      this.step++;
      const seq = [0, 2, 4, 3, 5, 4, 2, 6, 5, 7, 4, 3];
      const deg = seq[this.step % seq.length] + (Math.random() < 0.2 ? 1 : 0);
      const octave = Math.random() < 0.35 ? 24 : 12;
      const f = midi(m.root + SCALE[deg % SCALE.length] + octave - 12);
      this.pluck(f, m.pluck * (0.75 + Math.random() * 0.5), 1.6);
      if (Math.random() < 0.4) this.pluck(f * 1.5, m.pluck * 0.45, 1.1, this.step * 0.02);
      if (this.mood === 'boss' && this.step % 4 === 0) this.drum();
    }
  }
  pluck(freq, gain, dur = 1.5, delay = 0) {
    const c = this.ctx; const t = c.currentTime + delay;
    const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = freq;
    const o2 = c.createOscillator(); o2.type = 'sine'; o2.frequency.value = freq * 2;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const g2 = c.createGain(); g2.gain.value = 0.25;
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(this.bgmBus); g.connect(this.revSend);
    o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }
  drum() {
    const c = this.ctx; const t = c.currentTime;
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    const g = c.createGain(); g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g); g.connect(this.bgmBus); o.start(t); o.stop(t + 0.25);
  }
  // ---- 효과음 ----
  tone({ freq = 440, freq2 = null, dur = 0.2, type = 'sine', gain = 0.2, delay = 0, attack = 0.005, rev = 0.15 }) {
    if (!this.enabled || !this.ctx) return;
    const c = this.ctx; const t = c.currentTime + delay;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (freq2) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq2), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.sfxBus);
    if (rev > 0) { const rg = c.createGain(); rg.gain.value = rev; g.connect(rg); rg.connect(this.revSend); }
    o.start(t); o.stop(t + dur + 0.05);
  }
  noise({ dur = 0.2, gain = 0.2, freq = 1200, q = 1, type = 'bandpass', delay = 0, sweepTo = null }) {
    if (!this.enabled || !this.ctx) return;
    const c = this.ctx; const t = c.currentTime + delay;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(30, sweepTo), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxBus);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  }
  sfx(name) {
    if (!this.enabled || !this.ctx) return;
    switch (name) {
      case 'swing': this.noise({ dur: 0.16, gain: 0.16, freq: 900, sweepTo: 2600, q: 1.4 }); break;
      case 'swing2': this.noise({ dur: 0.2, gain: 0.2, freq: 600, sweepTo: 2200, q: 1.2 }); break;
      case 'hit': this.noise({ dur: 0.09, gain: 0.24, freq: 2200, q: 0.8, type: 'lowpass' }); this.tone({ freq: 180, freq2: 70, dur: 0.12, type: 'square', gain: 0.12 }); break;
      case 'crit': this.noise({ dur: 0.12, gain: 0.3, freq: 3200, q: 0.7 }); this.tone({ freq: 880, freq2: 1320, dur: 0.16, type: 'triangle', gain: 0.15 }); this.tone({ freq: 180, freq2: 60, dur: 0.14, type: 'square', gain: 0.12 }); break;
      case 'block': this.tone({ freq: 1250, freq2: 900, dur: 0.12, type: 'square', gain: 0.1 }); this.noise({ dur: 0.08, gain: 0.14, freq: 4000 }); break;
      case 'fireball': this.noise({ dur: 0.5, gain: 0.28, freq: 700, sweepTo: 90, type: 'lowpass' }); this.tone({ freq: 140, freq2: 45, dur: 0.4, type: 'sawtooth', gain: 0.12 }); break;
      case 'frost': this.tone({ freq: 1760, freq2: 660, dur: 0.5, type: 'sine', gain: 0.12 }); this.noise({ dur: 0.45, gain: 0.14, freq: 5200, q: 2, type: 'highpass' }); break;
      case 'thunder': this.noise({ dur: 0.6, gain: 0.32, freq: 1800, sweepTo: 80, type: 'lowpass' }); this.tone({ freq: 90, freq2: 35, dur: 0.5, type: 'sawtooth', gain: 0.16 }); break;
      case 'bow': this.tone({ freq: 420, freq2: 190, dur: 0.14, type: 'triangle', gain: 0.18 }); this.noise({ dur: 0.1, gain: 0.12, freq: 2400 }); break;
      case 'arrowHit': this.noise({ dur: 0.07, gain: 0.18, freq: 1700 }); break;
      case 'dodge': this.noise({ dur: 0.26, gain: 0.16, freq: 480, sweepTo: 1500, q: 0.8 }); break;
      case 'jump': this.tone({ freq: 300, freq2: 520, dur: 0.14, type: 'sine', gain: 0.1 }); break;
      case 'coin': this.tone({ freq: 1320, dur: 0.09, type: 'triangle', gain: 0.14 }); this.tone({ freq: 1760, dur: 0.14, type: 'triangle', gain: 0.12, delay: 0.06 }); break;
      case 'loot': [660, 880, 1100, 1320].forEach((f, i) => this.tone({ freq: f, dur: 0.18, type: 'triangle', gain: 0.1, delay: i * 0.055 })); break;
      case 'levelup': [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone({ freq: f, dur: 0.5, type: 'triangle', gain: 0.14, delay: i * 0.09, rev: 0.5 })); break;
      case 'potion': this.noise({ dur: 0.18, gain: 0.1, freq: 600, q: 3 }); this.tone({ freq: 520, freq2: 880, dur: 0.22, type: 'sine', gain: 0.1 }); break;
      case 'heal': this.tone({ freq: 660, freq2: 990, dur: 0.35, type: 'sine', gain: 0.1, rev: 0.4 }); break;
      case 'ui': this.tone({ freq: 880, dur: 0.06, type: 'sine', gain: 0.08 }); break;
      case 'open': this.tone({ freq: 520, freq2: 780, dur: 0.12, type: 'triangle', gain: 0.1 }); break;
      case 'chest': [523, 659, 784, 988, 1175, 1568].forEach((f, i) => this.tone({ freq: f, dur: 0.32, type: 'triangle', gain: 0.11, delay: i * 0.06, rev: 0.4 })); break;
      case 'dragonRoar': {
        this.tone({ freq: 92, freq2: 46, dur: 1.5, type: 'sawtooth', gain: 0.3, attack: 0.08, rev: 0.5 });
        this.tone({ freq: 62, freq2: 34, dur: 1.8, type: 'square', gain: 0.18, attack: 0.1, rev: 0.4 });
        this.noise({ dur: 1.6, gain: 0.24, freq: 420, sweepTo: 120, q: 1.4, type: 'bandpass' });
        break;
      }
      case 'explosion': this.noise({ dur: 0.7, gain: 0.34, freq: 900, sweepTo: 60, type: 'lowpass' }); this.tone({ freq: 110, freq2: 34, dur: 0.55, type: 'sawtooth', gain: 0.18 }); break;
      case 'hurt': this.tone({ freq: 220, freq2: 110, dur: 0.2, type: 'square', gain: 0.14 }); break;
      case 'shield': this.tone({ freq: 330, freq2: 660, dur: 0.5, type: 'sine', gain: 0.14, rev: 0.5 }); this.tone({ freq: 990, dur: 0.6, type: 'sine', gain: 0.07, rev: 0.5 }); break;
      case 'step': this.noise({ dur: 0.05, gain: 0.05, freq: 500 + Math.random() * 300, q: 1 }); break;
      case 'die': this.tone({ freq: 300, freq2: 60, dur: 0.7, type: 'sawtooth', gain: 0.16 }); break;
      case 'quest': [784, 988, 1175, 1568].forEach((f, i) => this.tone({ freq: f, dur: 0.45, type: 'triangle', gain: 0.13, delay: i * 0.1, rev: 0.5 })); break;
      default: break;
    }
  }
}
