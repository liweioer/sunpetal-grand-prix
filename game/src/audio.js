// Synthesised sound: engine hum that follows speed, countdown beeps,
// item jingles, boost whoosh, spin thud and a finish fanfare. No audio files.

let ctx = null, master = null, engineOsc = null, engineGain = null, muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 620;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(master);
    engineOsc.start();
  } catch { ctx = null; }
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.5;
}
export function isMuted() { return muted; }

// speed01: 0..1 of top speed; racing: engine audible only while racing.
export function engineSound(speed01, racing) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(62 + speed01 * 168, t, 0.06);
  engineGain.gain.setTargetAtTime(racing ? 0.028 + speed01 * 0.03 : 0, t, 0.09);
}

function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  countBeep: () => tone(440, 0.16, 'square', 0.10),
  goBeep: () => tone(880, 0.42, 'square', 0.13),
  itemBox: () => { tone(660, 0.09, 'triangle', 0.14); tone(990, 0.12, 'triangle', 0.14, null, 0.07); },
  itemReady: () => tone(1318, 0.14, 'triangle', 0.12),
  coin: () => tone(1568, 0.10, 'sine', 0.10, 2093),
  boost: () => tone(320, 0.38, 'sawtooth', 0.10, 980),
  driftBoost: () => tone(520, 0.30, 'sawtooth', 0.09, 1240),
  shellFire: () => tone(900, 0.22, 'square', 0.07, 420),
  hit: () => { tone(180, 0.30, 'square', 0.16, 70); tone(90, 0.34, 'sine', 0.20, 45); },
  banana: () => tone(700, 0.28, 'sine', 0.13, 240),
  star: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.16, 'triangle', 0.12, null, i * 0.08)),
  lap: () => { tone(784, 0.14, 'triangle', 0.14); tone(1047, 0.20, 'triangle', 0.14, null, 0.11); },
  bump: () => tone(140, 0.10, 'sine', 0.12, 80),
  fanfare: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) =>
    tone(f, i === 5 ? 0.55 : 0.20, 'triangle', 0.16, null, i * 0.16)),
};
