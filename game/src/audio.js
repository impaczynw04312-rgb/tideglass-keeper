// Tideglass sound: everything is synthesized with WebAudio — no audio files.
// Rain and wind are filtered noise, the fire crackles at random, and every
// puzzle action has its own little mechanical voice (key, valve, pour, match,
// wireless static, the buoy's bell, a signal flare whooshing skyward).

let ctx = null;
let master = null;
let muted = false;
let ambienceStarted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  master.connect(ctx.destination);
  startAmbience();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.9;
  return muted;
}
export function isMuted() { return muted; }

function noiseBuffer(seconds = 2) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.72 + white * 0.28; // brownish, soft
    d[i] = last * 1.6;
  }
  return buf;
}

function startAmbience() {
  if (!ctx || ambienceStarted) return;
  ambienceStarted = true;
  // Rain: looped noise through a bandpass, breathing slowly.
  const rain = ctx.createBufferSource();
  rain.buffer = noiseBuffer(3); rain.loop = true;
  const rainFilter = ctx.createBiquadFilter();
  rainFilter.type = 'bandpass'; rainFilter.frequency.value = 1600; rainFilter.Q.value = 0.4;
  const rainGain = ctx.createGain(); rainGain.gain.value = 0.028;
  rain.connect(rainFilter).connect(rainGain).connect(master);
  rain.start();
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.012;
  lfo.connect(lfoGain).connect(rainGain.gain); lfo.start();
  // Wind: lower, slower swell under the rain.
  const wind = ctx.createBufferSource();
  wind.buffer = noiseBuffer(4); wind.loop = true; wind.playbackRate.value = 0.5;
  const windFilter = ctx.createBiquadFilter();
  windFilter.type = 'lowpass'; windFilter.frequency.value = 420;
  const windGain = ctx.createGain(); windGain.gain.value = 0.035;
  wind.connect(windFilter).connect(windGain).connect(master);
  wind.start();
  const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.045;
  const lfo2Gain = ctx.createGain(); lfo2Gain.gain.value = 0.02;
  lfo2.connect(lfo2Gain).connect(windGain.gain); lfo2.start();
  scheduleCrackle();
}

function scheduleCrackle() {
  if (!ctx) return;
  setTimeout(() => {
    if (!muted) blip(900 + Math.random() * 1600, 0.03, 0.012, 'square');
    scheduleCrackle();
  }, 140 + Math.random() * 900);
}

function tone(freq, dur, vol, type = 'sine', slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function blip(freq, dur, vol, type = 'sine') { tone(freq, dur, vol, type); }

function noiseBurst(dur, vol, filterFreq, type = 'bandpass', delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(Math.max(0.2, dur));
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = filterFreq; f.Q.value = 0.8;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t0); src.stop(t0 + dur + 0.05);
}

export const sfx = {
  step() { noiseBurst(0.05, 0.015, 300, 'lowpass'); },
  click() { tone(660, 0.06, 0.05, 'triangle'); },
  hover() { tone(990, 0.03, 0.012, 'sine'); },
  talk() { tone(520 + Math.random() * 120, 0.05, 0.02, 'triangle'); },
  meow() { tone(740, 0.28, 0.07, 'sawtooth', 980); tone(980, 0.22, 0.05, 'sawtooth', 620, 0.16); },
  pickup() { tone(587, 0.1, 0.06, 'triangle'); tone(880, 0.14, 0.06, 'triangle', null, 0.07); },
  unlock() { tone(1180, 0.05, 0.06, 'square'); noiseBurst(0.08, 0.05, 2400); tone(784, 0.16, 0.06, 'triangle', null, 0.1); },
  creak() { tone(140, 0.35, 0.05, 'sawtooth', 95); },
  squeak() { tone(1500, 0.3, 0.035, 'sine', 900); tone(1300, 0.35, 0.03, 'sine', 1700, 0.28); },
  pour() { noiseBurst(0.9, 0.07, 900); tone(320, 0.8, 0.02, 'sine', 210); },
  glug() { tone(180, 0.12, 0.06, 'sine', 90); tone(160, 0.12, 0.06, 'sine', 80, 0.18); },
  wipe() { noiseBurst(0.25, 0.05, 2000); noiseBurst(0.25, 0.045, 1700, 'bandpass', 0.3); },
  match() { noiseBurst(0.18, 0.09, 3200, 'highpass'); tone(90, 0.5, 0.05, 'sine', 60, 0.15); },
  denied() { tone(220, 0.14, 0.05, 'triangle'); tone(185, 0.18, 0.05, 'triangle', null, 0.1); },
  page() { noiseBurst(0.16, 0.04, 2600); },
  horn() { tone(174, 1.6, 0.09, 'sawtooth'); tone(261, 1.6, 0.05, 'sawtooth'); tone(174, 1.4, 0.07, 'sawtooth', null, 1.9); },
  chime() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.7, 0.055, 'triangle', null, i * 0.13)); },
  thunder() { noiseBurst(1.8, 0.1, 120, 'lowpass'); },
  radio() { noiseBurst(0.5, 0.045, 2800, 'highpass'); tone(1180, 0.09, 0.03, 'sine', null, 0.32); noiseBurst(0.3, 0.03, 2400, 'highpass', 0.45); },
  bell() { [1568, 2093].forEach((f, i) => tone(f, 0.9, 0.04, 'sine', null, i * 0.42)); },
  flare() { noiseBurst(1.1, 0.09, 1400); tone(420, 0.9, 0.035, 'sawtooth', 1500); noiseBurst(0.7, 0.05, 3200, 'highpass', 0.5); },
};
