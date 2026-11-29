// Wreckwright audio: one job — synthesized sound effects with WebAudio, no
// audio files and no network. Silent until the player first interacts.
let ctx = null;
let muted = false;

export function setMuted(m) {
  muted = m;
}

export function isMuted() {
  return muted;
}

function audioCtx() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq, dur, type, gain, slideTo = null) {
  if (muted) return;
  const ac = audioCtx();
  if (!ac) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ac.currentTime + dur);
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

function noise(dur, gain, lowpass = 1200) {
  if (muted) return;
  const ac = audioCtx();
  if (!ac) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const g = ac.createGain();
  g.gain.value = gain;
  src.connect(filter);
  filter.connect(g);
  g.connect(ac.destination);
  src.start();
}

export const sfx = {
  place() {
    tone(220, 0.07, 'triangle', 0.12, 330);
  },
  snap() {
    noise(0.12, 0.25, 900);
    tone(90, 0.15, 'sine', 0.3, 45);
  },
  thud(strength = 0.5) {
    tone(70, 0.12, 'sine', 0.15 + strength * 0.25, 40);
  },
  fire() {
    noise(0.25, 0.4, 2500);
    tone(160, 0.3, 'sawtooth', 0.18, 50);
  },
  boom() {
    noise(0.6, 0.6, 700);
    tone(55, 0.5, 'sine', 0.5, 28);
  },
  win() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => tone(f, 0.22, 'triangle', 0.2), i * 110);
    });
  },
  click() {
    tone(660, 0.05, 'square', 0.06);
  },
};
