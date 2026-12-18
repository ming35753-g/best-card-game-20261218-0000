// audio.js — tiny WebAudio synth: every sound is generated, no assets.

let ctx = null;
let muted = false;

function ac() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
export const isMuted = () => muted;

// One enveloped oscillator note; `slide` bends the pitch for whooshes.
function tone(freq, dur, { type = 'sine', gain = 0.16, slide = 0, delay = 0 } = {}) {
  if (muted) return;
  const a = ac();
  const t = a.currentTime + delay;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

// Filtered noise burst for hits, burns and card snaps.
function noise(dur, { freq = 1200, gain = 0.12, delay = 0, q = 0.8 } = {}) {
  if (muted) return;
  const a = ac();
  const t = a.currentTime + delay;
  const len = Math.max(1, (a.sampleRate * dur) | 0);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource();
  src.buffer = buf;
  const filter = a.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = q;
  const g = a.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(g).connect(a.destination);
  src.start(t);
}

export const sfx = {
  deal()    { noise(0.09, { freq: 2400, gain: 0.05 }); },
  play()    { noise(0.12, { freq: 900, gain: 0.14 }); tone(220, 0.12, { type: 'triangle', slide: 160 }); },
  hit(big)  { noise(0.18, { freq: big ? 300 : 520, gain: big ? 0.3 : 0.18 });
              tone(big ? 90 : 140, 0.22, { type: 'sawtooth', gain: 0.14, slide: -60 }); },
  blocked() { tone(660, 0.14, { type: 'square', gain: 0.06 }); tone(990, 0.1, { type: 'square', gain: 0.04, delay: 0.03 }); },
  block()   { tone(392, 0.16, { type: 'triangle', gain: 0.12 }); tone(587, 0.18, { type: 'triangle', gain: 0.1, delay: 0.06 }); },
  heal()    { [523, 659, 784].forEach((f, i) => tone(f, 0.22, { gain: 0.09, delay: i * 0.07 })); },
  burn()    { noise(0.3, { freq: 1800, gain: 0.1, q: 0.4 }); },
  poison()  { tone(880, 0.3, { type: 'sine', gain: 0.08, slide: -520 }); },
  combo()   { [440, 554, 659, 880].forEach((f, i) => tone(f, 0.2, { type: 'triangle', gain: 0.13, delay: i * 0.06 })); },
  turn()    { tone(330, 0.12, { type: 'triangle', gain: 0.08 }); },
  win()     { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, { type: 'triangle', gain: 0.14, delay: i * 0.11 })); },
  lose()    { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, { type: 'sawtooth', gain: 0.07, delay: i * 0.16 })); },
  click()   { tone(740, 0.06, { type: 'triangle', gain: 0.07 }); },
};
