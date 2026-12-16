// All sound is synthesized with WebAudio: footsteps tell you where a guard is,
// a rising string warns of detection, a stone clinks where it lands. No audio files.
let ctx = null, master = null, muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  } catch (e) { ctx = null; }
}
export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur, type, gain, slideTo, delay) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain || 0.12, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}
function noiseBurst(dur, gain, filterFreq, delay) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + (delay || 0);
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = filterFreq || 900;
  const g = ctx.createGain(); g.gain.value = gain || 0.1;
  src.connect(filter); filter.connect(g); g.connect(master);
  src.start(t0);
}

export const sfx = {
  step(soft) { noiseBurst(0.05, soft ? 0.015 : 0.045, soft ? 500 : 900); },
  splash() { noiseBurst(0.16, 0.09, 1400); },
  guardStep(volume) { noiseBurst(0.06, Math.min(0.08, volume), 700); },
  throwStone() { tone(700, 0.12, 'sine', 0.05, 320); },
  stoneLand() { tone(1900, 0.09, 'triangle', 0.1, 1200); noiseBurst(0.05, 0.05, 2600); },
  seal() { tone(880, 0.16, 'triangle', 0.12); tone(1318, 0.24, 'triangle', 0.1, null, 0.09); },
  douse() { noiseBurst(0.3, 0.08, 600); tone(300, 0.3, 'sine', 0.05, 90); },
  disguise() { tone(520, 0.14, 'triangle', 0.1, 780); },
  suspicious() { tone(660, 0.14, 'square', 0.035, 880); },
  alarm() { tone(980, 0.22, 'square', 0.07, 740); tone(980, 0.22, 'square', 0.07, 740, 0.24); },
  laser() { tone(1560, 0.3, 'sawtooth', 0.06, 620); },
  caught() { tone(220, 0.5, 'sawtooth', 0.1, 70); noiseBurst(0.3, 0.1, 500); },
  sluice() { noiseBurst(0.8, 0.07, 1100); tone(196, 0.7, 'triangle', 0.08, 294); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.11, null, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, 'triangle', 0.1, null, i * 0.16)); },
  draft() { tone(784, 0.18, 'triangle', 0.1); tone(1046, 0.26, 'triangle', 0.09, null, 0.1); },
  heartbeat(intensity) { tone(58, 0.12, 'sine', 0.05 + intensity * 0.12, 42); },
  ui() { tone(740, 0.07, 'triangle', 0.06); },
  pickup() { tone(620, 0.1, 'triangle', 0.09, 930); },
  cameraWarn() { tone(1320, 0.08, 'square', 0.03); },
};
