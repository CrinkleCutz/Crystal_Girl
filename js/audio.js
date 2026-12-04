// Tiny WebAudio synth: every sound is generated, nothing to download or license.
let ctx = null, master = null, musicGain = null, muted = false, musicTimer = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.6;
  master.connect(ctx.destination);
  musicGain = ctx.createGain(); musicGain.gain.value = 0.22;
  musicGain.connect(master);
}
export function setMuted(m) {
  muted = m;
  if (master) master.gain.setTargetAtTime(m ? 0 : 0.6, ctx.currentTime, 0.05);
}
export const isMuted = () => muted;

function tone(freq, dur, { type = 'sine', vol = 0.3, slide = 0, delay = 0, dest } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest || master);
  o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, { vol = 0.2, freq = 1200, delay = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t);
}

let lastShot = 0;
export const sfx = {
  shoot(kind) {
    if (!ctx || ctx.currentTime - lastShot < 0.045) return;
    lastShot = ctx.currentTime;
    if (kind === 'geode') tone(180, 0.25, { type: 'triangle', vol: 0.25, slide: -90 });
    else if (kind === 'citrine') tone(1400, 0.18, { type: 'sawtooth', vol: 0.06, slide: 600 });
    else tone(1700 + Math.random() * 400, 0.09, { type: 'triangle', vol: 0.09, slide: 500 });
  },
  hit() { tone(900 + Math.random() * 300, 0.06, { type: 'square', vol: 0.04 }); },
  shatter() { noise(0.25, { vol: 0.3, freq: 3000 }); tone(2400, 0.2, { type: 'triangle', vol: 0.08, slide: -1200 }); },
  poof() { noise(0.3, { vol: 0.25, freq: 700 }); tone(500, 0.2, { vol: 0.12, slide: -300 }); },
  plant() { tone(392, 0.12, { vol: 0.18 }); tone(523, 0.16, { vol: 0.16, delay: 0.08 }); },
  boost() { tone(880 + Math.random() * 200, 0.12, { type: 'triangle', vol: 0.1, slide: 300 }); },
  ready() { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.25, { type: 'triangle', vol: 0.12, delay: i * 0.07 })); },
  place() { tone(262, 0.2, { type: 'triangle', vol: 0.25 }); tone(523, 0.3, { vol: 0.15, delay: 0.05 }); noise(0.15, { vol: 0.15, freq: 400 }); },
  upgrade() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.12, delay: i * 0.05 })); },
  steal() { tone(700, 0.08, { type: 'square', vol: 0.08 }); tone(500, 0.12, { type: 'square', vol: 0.08, delay: 0.09 }); },
  giggle() { for (let i = 0; i < 4; i++) tone(900 + i * 60, 0.07, { type: 'square', vol: 0.05, delay: i * 0.08, slide: 200 }); },
  escape() { tone(330, 0.4, { type: 'sawtooth', vol: 0.12, slide: -160 }); },
  returned() { tone(1047, 0.15, { type: 'triangle', vol: 0.1 }); tone(1568, 0.2, { type: 'triangle', vol: 0.08, delay: 0.06 }); },
  wave() { tone(196, 0.5, { type: 'sawtooth', vol: 0.09 }); tone(262, 0.6, { type: 'sawtooth', vol: 0.08, delay: 0.18 }); },
  burst() { noise(0.6, { vol: 0.35, freq: 2500 }); [1568, 2093, 2637].forEach((f, i) => tone(f, 0.5, { type: 'triangle', vol: 0.1, delay: i * 0.04 })); },
  bossSack() { noise(0.4, { vol: 0.35, freq: 500 }); this.giggle(); },
  click() { tone(1200, 0.04, { type: 'triangle', vol: 0.08 }); },
  deny() { tone(200, 0.15, { type: 'square', vol: 0.08 }); },
  win() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.35, { type: 'triangle', vol: 0.16, delay: i * 0.13 })); },
  lose() { [392, 349, 311, 262].forEach((f, i) => tone(f, 0.5, { type: 'triangle', vol: 0.15, delay: i * 0.25 })); },
};

// Gentle pentatonic night-garden loop.
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
export function startMusic(intense = false) {
  if (!ctx) return;
  stopMusic();
  let step = 0;
  const root = 220;
  const bpm = intense ? 112 : 92;
  const prog = [0, 5, 3, 4];
  musicTimer = setInterval(() => {
    if (muted || document.hidden) { step++; return; }
    const bar = Math.floor(step / 8) % prog.length;
    const chordRoot = root * Math.pow(2, [0, 9, 5, 7][prog.indexOf(prog[bar])] / 12);
    if (step % 8 === 0) {
      tone(chordRoot / 2, 1.8, { type: 'triangle', vol: 0.18, dest: musicGain });
      tone(chordRoot * 0.75, 1.8, { type: 'sine', vol: 0.08, dest: musicGain });
    }
    if (Math.random() < (intense ? 0.85 : 0.6)) {
      const n = SCALE[(step * 3 + bar * 2 + (Math.random() * 3 | 0)) % SCALE.length];
      tone(chordRoot * Math.pow(2, n / 12) * 2, 0.5, { type: 'triangle', vol: 0.07, dest: musicGain });
    }
    if (intense && step % 2 === 0) noise(0.05, { vol: 0.05, freq: 6000 });
    step++;
  }, 60000 / bpm / 2);
}
export function stopMusic() { if (musicTimer) clearInterval(musicTimer); musicTimer = null; }
