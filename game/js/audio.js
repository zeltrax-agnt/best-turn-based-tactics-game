// audio.js — procedural WebAudio sfx: lantern chimes, splashes, storm rumble
let ctx = null, muted = false;
export const isMuted = () => muted;
export function toggleMute() { muted = !muted; return muted; }

function tone(freq, dur, type = 'sine', gain = 0.12, slide = 0) {
  if (muted) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + dur);
  } catch (e) { /* audio is decoration; never break the game for it */ }
}

export function sfx(name) {
  switch (name) {
    case 'select': tone(880, 0.08, 'sine', 0.06); break;
    case 'move': tone(320, 0.14, 'triangle', 0.07, 160); break;
    case 'hit': tone(150, 0.16, 'square', 0.1, -70); tone(520, 0.1, 'triangle', 0.08, -240); break;
    case 'crit': tone(1180, 0.22, 'sawtooth', 0.09, -500); tone(180, 0.2, 'square', 0.12, -90); break;
    case 'miss': tone(700, 0.16, 'sine', 0.06, -420); break;
    case 'ability': tone(660, 0.18, 'sine', 0.1, 440); tone(990, 0.24, 'sine', 0.07, 330); break;
    case 'heal': tone(523, 0.2, 'sine', 0.09); setTimeout(() => tone(784, 0.26, 'sine', 0.09), 90); break;
    case 'turn': tone(440, 0.12, 'triangle', 0.07); setTimeout(() => tone(660, 0.14, 'triangle', 0.07), 90); break;
    case 'enemy': tone(196, 0.3, 'sawtooth', 0.06, -60); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.34, 'triangle', 0.11), i * 140)); break;
    case 'lose': [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.11), i * 170)); break;
  }
}
