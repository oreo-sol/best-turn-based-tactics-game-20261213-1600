// Tidebreak at Tanjung Priok — sound: tiny WebAudio synth effects, no files.
// One job: make every action sound like something, with no network request.

let ctx = null;
let muted = false;

function audioCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type = 'sine', gain = 0.08, when = 0) {
  if (muted) return;
  const ac = audioCtx();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function playMove() {
  tone(320, 0.09, 'triangle', 0.05);
  tone(420, 0.09, 'triangle', 0.04, 0.07);
}

export function playSelect() {
  tone(520, 0.06, 'sine', 0.05);
}

export function playShoot() {
  tone(880, 0.08, 'square', 0.05);
  tone(220, 0.14, 'sawtooth', 0.06, 0.02);
}

export function playMiss() {
  tone(180, 0.18, 'sine', 0.06);
  tone(140, 0.22, 'sine', 0.05, 0.08);
}

export function playHit() {
  tone(660, 0.1, 'square', 0.06);
  tone(440, 0.16, 'square', 0.05, 0.06);
}

export function playHeal() {
  tone(523, 0.12, 'sine', 0.06);
  tone(659, 0.12, 'sine', 0.06, 0.1);
  tone(784, 0.2, 'sine', 0.06, 0.2);
}

export function playBlast() {
  tone(90, 0.35, 'sawtooth', 0.1);
  tone(60, 0.4, 'square', 0.08, 0.05);
}

export function playVictory() {
  const notes = [523, 659, 784, 1047];
  notes.forEach((n, i) => tone(n, 0.22, 'triangle', 0.07, i * 0.14));
}

export function playDefeat() {
  const notes = [392, 330, 262, 196];
  notes.forEach((n, i) => tone(n, 0.3, 'triangle', 0.06, i * 0.18));
}

export function playTurn() {
  tone(440, 0.08, 'sine', 0.05);
  tone(554, 0.1, 'sine', 0.05, 0.08);
}
