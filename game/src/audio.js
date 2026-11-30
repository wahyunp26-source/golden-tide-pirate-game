// audio.js — synthesized sound for GOLDEN TIDE.
// No audio files, no network: every sound is built with WebAudio oscillators and
// filtered noise. Audio starts on the first key press or click (browsers demand a
// gesture), and a mute toggle (M) silences it all.

let ctx = null;
let master = null;
let windGain = null;
let muted = false;

/** Create the audio context on first user gesture. Safe to call repeatedly. */
export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    startWindLoop();
  } catch {
    ctx = null;
  }
}

export function isMuted() { return muted; }
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

/** Set wind-loop loudness from the wind strength (0..1). */
export function setWindLevel(level) {
  if (windGain && ctx) windGain.gain.setTargetAtTime(0.02 + level * 0.06, ctx.currentTime, 0.4);
}

/** Looping filtered noise: the sea wind, always breathing underneath. */
function startWindLoop() {
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.94 + white * 0.06; // brown-ish
    data[i] = last * 3;
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  windGain = ctx.createGain();
  windGain.gain.value = 0.03;
  src.connect(filter);
  filter.connect(windGain);
  windGain.connect(master);
  src.start();
}

/** Short noise burst through a lowpass — a cannon's boom. */
export function boom() {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const dur = 0.7;
  const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2.2);
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(900, t);
  filter.frequency.exponentialRampToValueAtTime(120, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.9, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter);
  filter.connect(g);
  g.connect(master);
  src.start();
  // low thump underneath
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(90, t);
  osc.frequency.exponentialRampToValueAtTime(38, t + 0.4);
  const og = ctx.createGain();
  og.gain.setValueAtTime(0.7, t);
  og.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
  osc.connect(og);
  og.connect(master);
  osc.start(t);
  osc.stop(t + 0.5);
}

/** A splash: short band-passed noise, pitch falls as the spray settles. */
export function splash() {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const dur = 0.35;
  const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1400;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.25, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter);
  filter.connect(g);
  g.connect(master);
  src.start();
}

/** Coin clink: two bright sine pings. */
export function coin() {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  for (const [f, dt] of [[1568, 0], [2093, 0.07]]) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, t + dt);
    g.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.22);
    osc.connect(g);
    g.connect(master);
    osc.start(t + dt);
    osc.stop(t + dt + 0.25);
  }
}

/** Wooden creak: a slow sawtooth wobble, quiet. */
export function creak() {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(70, t);
  osc.frequency.linearRampToValueAtTime(95, t + 0.5);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 220;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.08, t + 0.15);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
  osc.connect(filter);
  filter.connect(g);
  g.connect(master);
  osc.start(t);
  osc.stop(t + 0.6);
}

/** A little victory arpeggio when a prize is taken. */
export function fanfare() {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  [523, 659, 784, 1047].forEach((f, i) => {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t + i * 0.09);
    g.gain.exponentialRampToValueAtTime(0.16, t + i * 0.09 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.09 + 0.35);
    osc.connect(g);
    g.connect(master);
    osc.start(t + i * 0.09);
    osc.stop(t + i * 0.09 + 0.4);
  });
}
