// All of Skyfall Quarry's sound is made here from oscillators and noise: picks on stone, a warm
// clunk of timber, the rising chime of a core, the huge reverse swish of a gravity flip. The audio
// context is only built after a real key press or click, so autoplay rules never complain.

let ctx = null;
let master = null;
let muted = false;
let noiseBuffer = null;

function ensure() {
  if (typeof window === 'undefined') return null;
  if (ctx) return ctx;
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  try {
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = 0.24;
    master.connect(ctx.destination);
    const frames = Math.floor(ctx.sampleRate * 0.35);
    noiseBuffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = Math.random() * 2 - 1;
  } catch {
    ctx = null;
  }
  return ctx;
}

export function unlockAudio() {
  const audio = ensure();
  if (audio && audio.state === 'suspended') audio.resume().catch(() => {});
}

function tone(freq, duration, type = 'square', volume = 0.2, glide = 1) {
  const audio = ensure();
  if (!audio || muted) return;
  const now = audio.currentTime;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (glide !== 1) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * glide), now + duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(master);
  osc.start(now);
  osc.stop(now + duration + 0.03);
}

function noise(duration, volume = 0.2, lowpass = 1800, highpass = 120) {
  const audio = ensure();
  if (!audio || muted || !noiseBuffer) return;
  const now = audio.currentTime;
  const src = audio.createBufferSource();
  src.buffer = noiseBuffer;
  const band = audio.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = lowpass;
  band.Q.value = 0.8;
  const hp = audio.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = highpass;
  const gain = audio.createGain();
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  src.connect(band);
  band.connect(hp);
  hp.connect(gain);
  gain.connect(master);
  src.start(now);
  src.stop(now + duration + 0.02);
}

export const sfx = {
  unlock: unlockAudio,
  mute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.24;
    return muted;
  },
  isMuted: () => muted,
  click() {
    tone(520, 0.06, 'square', 0.1, 1.4);
  },
  start() {
    tone(240, 0.16, 'triangle', 0.16, 1.5);
    setTimeout(() => tone(360, 0.2, 'triangle', 0.14, 1.5), 95);
    setTimeout(() => tone(540, 0.3, 'triangle', 0.12, 1.35), 190);
  },
  dig() {
    noise(0.06, 0.12, 1500, 180);
    tone(120, 0.04, 'square', 0.05, 0.7);
  },
  breakBlock() {
    noise(0.16, 0.2, 900, 90);
    tone(90, 0.1, 'square', 0.09, 0.65);
  },
  ore() {
    tone(660, 0.18, 'triangle', 0.13, 1.5);
    setTimeout(() => tone(990, 0.22, 'triangle', 0.1, 1.3), 60);
  },
  place() {
    tone(150, 0.08, 'square', 0.12, 0.8);
    noise(0.05, 0.1, 700, 100);
  },
  jump() {
    tone(300, 0.1, 'square', 0.07, 1.7);
  },
  hurt() {
    tone(200, 0.22, 'sawtooth', 0.16, 0.45);
    noise(0.18, 0.16, 500, 80);
  },
  core() {
    [523, 659, 784, 1047].forEach((freq, i) => setTimeout(() => tone(freq, 0.32, 'triangle', 0.14, 1.02), i * 80));
    setTimeout(() => tone(1568, 0.5, 'sine', 0.08, 0.98), 340);
  },
  moteHit() {
    tone(880, 0.09, 'triangle', 0.1, 0.62);
    tone(1320, 0.06, 'square', 0.04, 0.85);
    noise(0.08, 0.09, 3200, 700);
  },
  moteKill() {
    [784, 587, 392].forEach((freq, i) => setTimeout(() => tone(freq, 0.18, 'triangle', 0.1, 0.86), i * 55));
    noise(0.24, 0.13, 2400, 180);
    setTimeout(() => tone(98, 0.3, 'sine', 0.14, 0.7), 60);
  },
  moteBite() {
    tone(180, 0.26, 'sawtooth', 0.16, 0.38);
    noise(0.2, 0.16, 420, 70);
    setTimeout(() => tone(90, 0.22, 'sine', 0.14, 0.6), 50);
  },
  surge() {
    const audio = ensure();
    if (audio && !muted) {
      const now = audio.currentTime;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      const filter = audio.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(180, now);
      filter.frequency.exponentialRampToValueAtTime(900, now + 1.4);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(38, now);
      osc.frequency.exponentialRampToValueAtTime(62, now + 1.5);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.24, now + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + 2.25);
    }
    noise(1.6, 0.18, 620, 40);
    tone(72, 1.2, 'sine', 0.16, 1.6);
    setTimeout(() => tone(108, 0.9, 'sine', 0.1, 1.4), 240);
  },
  surgeEnd() {
    [392, 523, 659].forEach((freq, i) => setTimeout(() => tone(freq, 0.34, 'triangle', 0.1, 1.03), i * 90));
    tone(196, 0.5, 'sine', 0.12, 0.9);
  },
  flip() {
    const audio = ensure();
    if (audio && !muted) {
      const now = audio.currentTime;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      const filter = audio.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(240, now);
      filter.frequency.exponentialRampToValueAtTime(3600, now + 0.55);
      filter.frequency.exponentialRampToValueAtTime(300, now + 1.1);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(70, now);
      osc.frequency.exponentialRampToValueAtTime(46, now + 1.15);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.2, now + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + 1.25);
    }
    noise(0.7, 0.2, 2600, 200);
    setTimeout(() => tone(70, 0.55, 'sine', 0.22, 0.55), 260);
  },
  win() {
    [392, 523, 659, 784, 1047, 1319].forEach((freq, i) => setTimeout(() => tone(freq, 0.5, 'triangle', 0.13, 1.01), i * 110));
  },
  lose() {
    [330, 262, 196, 147].forEach((freq, i) => setTimeout(() => tone(freq, 0.5, 'sawtooth', 0.11, 0.72), i * 180));
  },
};
