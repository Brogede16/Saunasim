// Generated sound: nature ambience per site, soft music and small UI/world effects.
// Nothing is loaded from files; everything is synthesised with Web Audio.

let ctx = null, master, sfxBus, musicBus, ambBus, reverb, noiseBuf;
const state = { sfx: 0.8, music: 0.45, ambience: 0.7, started: false, ambKind: null, ambNodes: [], musicOn: false, musicTimer: null, birdTimer: null };

function makeNoise() {
  const len = ctx.sampleRate * 2;
  const b = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5 + w * 0.15; }
  return b;
}

function makeImpulse(seconds = 2.4, decay = 2.6) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const b = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return b;
}

export const Sound = {
  init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    reverb = ctx.createConvolver(); reverb.buffer = makeImpulse();
    const rvGain = ctx.createGain(); rvGain.gain.value = 0.35; reverb.connect(rvGain); rvGain.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = state.sfx; sfxBus.connect(master); sfxBus.connect(reverb);
    musicBus = ctx.createGain(); musicBus.gain.value = state.music * 0.5; musicBus.connect(master); musicBus.connect(reverb);
    ambBus = ctx.createGain(); ambBus.gain.value = state.ambience; ambBus.connect(master);
    noiseBuf = makeNoise();
    state.started = true;
    if (state.pendingAmb) this.ambience(state.pendingAmb);
    if (state.pendingMusic) this.music(true);
  },

  setVolumes({ sfx, music, ambience }) {
    if (sfx != null) state.sfx = sfx;
    if (music != null) state.music = music;
    if (ambience != null) state.ambience = ambience;
    if (!ctx) return;
    sfxBus.gain.setTargetAtTime(state.sfx, ctx.currentTime, 0.1);
    musicBus.gain.setTargetAtTime(state.music * 0.5, ctx.currentTime, 0.3);
    ambBus.gain.setTargetAtTime(state.ambience, ctx.currentTime, 0.3);
  },

  tone(freq, dur = 0.25, { type = 'sine', vol = 0.2, attack = 0.005, slide = 0, delay = 0, bus = null, filter = 0 } = {}) {
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (filter) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filter; o.connect(f); node = f; }
    node.connect(g); g.connect(bus || sfxBus);
    o.start(t); o.stop(t + dur + 0.05);
  },

  noise(dur = 0.4, { vol = 0.2, freq = 1200, q = 0.8, type = 'bandpass', delay = 0, sweep = 0, bus = null } = {}) {
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweep) f.frequency.exponentialRampToValueAtTime(freq * sweep, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.05, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus || sfxBus);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  },

  play(name) {
    if (!ctx || state.sfx <= 0) return;
    switch (name) {
      case 'click': this.tone(660, 0.07, { type: 'triangle', vol: 0.08 }); break;
      case 'open': this.tone(520, 0.12, { type: 'sine', vol: 0.09, slide: 1.5 }); break;
      case 'close': this.tone(700, 0.1, { type: 'sine', vol: 0.07, slide: 0.6 }); break;
      case 'coin': this.tone(1320, 0.12, { type: 'triangle', vol: 0.05 }); this.tone(1760, 0.18, { type: 'triangle', vol: 0.045, delay: 0.06 }); break;
      case 'place': this.noise(0.18, { vol: 0.25, freq: 300, type: 'lowpass' }); this.tone(140, 0.18, { type: 'sine', vol: 0.18, slide: 0.6 }); break;
      case 'build': this.noise(0.08, { vol: 0.12, freq: 2200, q: 2 }); this.noise(0.08, { vol: 0.1, freq: 1800, q: 2, delay: 0.16 }); break;
      case 'complete': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.35, { type: 'triangle', vol: 0.08, delay: i * 0.08 })); break;
      case 'gus':
        this.tone(196, 2.4, { type: 'sine', vol: 0.16, attack: 0.01 });
        this.tone(392, 1.6, { type: 'sine', vol: 0.06, attack: 0.01 });
        this.tone(588, 1.0, { type: 'sine', vol: 0.03, attack: 0.01 });
        this.noise(1.6, { vol: 0.12, freq: 900, q: 0.6, sweep: 2.4, delay: 0.3 });
        break;
      case 'hiss': this.noise(1.1, { vol: 0.08, freq: 3000, q: 0.5, sweep: 0.6, type: 'highpass' }); break;
      case 'splash': this.noise(0.5, { vol: 0.16, freq: 1400, q: 0.5, sweep: 0.4 }); this.noise(0.25, { vol: 0.1, freq: 400, type: 'lowpass' }); break;
      case 'review': this.tone(988, 0.14, { type: 'sine', vol: 0.06 }); this.tone(1318, 0.2, { type: 'sine', vol: 0.05, delay: 0.08 }); break;
      case 'goal': [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.5, { type: 'triangle', vol: 0.08, delay: i * 0.09 })); break;
      case 'reveal': [262, 330, 392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.9, { type: 'sine', vol: 0.07, delay: i * 0.11 })); this.noise(1.8, { vol: 0.05, freq: 5000, q: 0.4, delay: 0.3 }); break;
      case 'error': this.tone(220, 0.16, { type: 'square', vol: 0.04, filter: 900 }); this.tone(180, 0.2, { type: 'square', vol: 0.04, filter: 900, delay: 0.1 }); break;
      case 'night': [523, 440, 392, 330].forEach((f, i) => this.tone(f, 0.8, { type: 'sine', vol: 0.05, delay: i * 0.2 })); break;
      case 'morning': [392, 494, 587, 784].forEach((f, i) => this.tone(f, 0.6, { type: 'triangle', vol: 0.05, delay: i * 0.12 })); break;
      case 'chop': this.noise(0.12, { vol: 0.2, freq: 800, q: 1.5 }); this.noise(0.25, { vol: 0.12, freq: 300, type: 'lowpass', delay: 0.1 }); break;
      default: break;
    }
  },

  // Looping nature bed for the current site.
  ambience(kind) {
    if (!ctx) { state.pendingAmb = kind; return; }
    if (state.ambKind === kind) return;
    for (const n of state.ambNodes) { try { n.stop?.(); n.disconnect?.(); } catch (e) { /* ignore */ } }
    state.ambNodes = [];
    clearInterval(state.birdTimer);
    state.ambKind = kind;
    if (!kind) return;
    const bed = (freq, q, vol, type = 'lowpass', lfoRate = 0.08, lfoDepth = 0.5) => {
      const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = vol;
      const lfo = ctx.createOscillator(); lfo.frequency.value = lfoRate;
      const lg = ctx.createGain(); lg.gain.value = vol * lfoDepth;
      lfo.connect(lg); lg.connect(g.gain);
      s.connect(f); f.connect(g); g.connect(ambBus);
      s.start(0, Math.random()); lfo.start();
      state.ambNodes.push(s, lfo, g);
    };
    if (kind === 'forest' || kind === 'menu') {
      bed(500, 0.4, 0.05, 'lowpass', 0.06, 0.7);
      bed(2400, 0.3, 0.012, 'bandpass', 0.11, 0.6);
      state.birdTimer = setInterval(() => { if (Math.random() < 0.5) this.bird(); }, 1700);
    } else if (kind === 'beach') {
      bed(700, 0.5, 0.09, 'lowpass', 0.12, 0.9);
      bed(3000, 0.4, 0.02, 'bandpass', 0.12, 0.9);
      state.birdTimer = setInterval(() => { if (Math.random() < 0.18) this.gull(); }, 2500);
    } else if (kind === 'harbour') {
      bed(380, 0.5, 0.06, 'lowpass', 0.2, 0.5);
      bed(160, 0.7, 0.035, 'lowpass', 0.05, 0.3);
      state.birdTimer = setInterval(() => { if (Math.random() < 0.15) this.gull(); else if (Math.random() < 0.08) this.bell(); }, 2600);
    }
  },

  bird() {
    if (!ctx) return;
    const base = 2200 + Math.random() * 1600;
    const n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) this.tone(base * (1 + Math.random() * 0.2), 0.09, { type: 'sine', vol: 0.025, slide: 1.3 + Math.random() * 0.4, delay: i * 0.12, bus: ambBus });
  },
  gull() {
    if (!ctx) return;
    for (let i = 0; i < 3; i++) this.tone(1300 - i * 80, 0.28, { type: 'sawtooth', vol: 0.012, slide: 0.7, delay: i * 0.26, bus: ambBus, filter: 2400 });
  },
  bell() { if (ctx) this.tone(880, 1.4, { type: 'sine', vol: 0.02, bus: ambBus }); },

  // Gentle generative music: a slow pad with soft plucks on a pentatonic scale.
  music(on) {
    if (!ctx) { state.pendingMusic = on; return; }
    state.musicOn = on;
    clearInterval(state.musicTimer);
    if (!on) return;
    const scale = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3];
    const chords = [[0, 2, 4], [1, 3, 5], [2, 4, 6], [0, 3, 5]];
    let step = 0;
    const tick = () => {
      if (!state.musicOn) return;
      const ch = chords[Math.floor(step / 8) % chords.length];
      if (step % 8 === 0) for (const k of ch) this.tone(scale[k] / 2, 4.2, { type: 'sine', vol: 0.05, attack: 1.2, bus: musicBus });
      if (Math.random() < 0.55) {
        const k = ch[Math.floor(Math.random() * ch.length)] + (Math.random() < 0.4 ? 2 : 0);
        this.tone(scale[k % scale.length] * (k >= scale.length ? 2 : 1), 1.4, { type: 'triangle', vol: 0.035, attack: 0.01, bus: musicBus, filter: 1800 });
      }
      step++;
    };
    tick();
    state.musicTimer = setInterval(tick, 560);
  },
};
