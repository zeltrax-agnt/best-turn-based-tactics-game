// Emberfall Wardens — procedural WebAudio: no files, mutable, lazy init.
let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  g.gain.setValueAtTime(gain * 0.85, ac.currentTime); // keep the mix gentle
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  o.connect(g).connect(ac.destination);
  o.start();
  o.stop(ac.currentTime + dur);
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.05),
  move: () => tone(300, 0.12, 'sine', 0.045, 420),
  swing: () => tone(900, 0.13, 'sawtooth', 0.035, 220),
  hit: () => { tone(160, 0.16, 'square', 0.07, 70); tone(520, 0.08, 'triangle', 0.04); },
  crit: () => { tone(1200, 0.2, 'sawtooth', 0.06, 300); tone(90, 0.3, 'square', 0.09, 45); },
  miss: () => tone(480, 0.16, 'sine', 0.04, 180),
  fire: () => tone(240, 0.35, 'sawtooth', 0.05, 60),
  heal: () => { tone(523, 0.14, 'sine', 0.05); setTimeout(() => tone(784, 0.2, 'sine', 0.05), 90); },
  combo: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.06), i * 70)),
  death: () => tone(220, 0.45, 'triangle', 0.07, 55),
  turn: () => tone(440, 0.12, 'triangle', 0.05, 587),
  boss: () => { tone(98, 0.6, 'sawtooth', 0.09, 65); setTimeout(() => tone(147, 0.6, 'sawtooth', 0.08, 98), 160); },
  win: () => [392, 523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.07), i * 130)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.07), i * 170)),
};

export function toggleMute() {
  muted = !muted;
  return muted;
}
export function isMuted() { return muted; }
