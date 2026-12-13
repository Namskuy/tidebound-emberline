// Tidebound Emberline — synthesized WebAudio: sword clangs, bow twangs,
// nova booms, meteor falls, victory fanfare and a quiet ember arpeggio.
let ctx = null, muted = false, musicTimer = null, step = 0;
const NOTES = [220, 261.63, 329.63, 392, 329.63, 261.63, 196, 261.63];

export function ensureAudio() {
  if (!ctx && typeof window !== 'undefined' && window.AudioContext) {
    ctx = new window.AudioContext();
    startMusic();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}
export function toggleMute() { muted = !muted; return muted; }
export const isMuted = () => muted;

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}
function noise(dur, gain = 0.15, freq = 900, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t);
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.06),
  move: () => { tone(330, 0.09, 'triangle', 0.05); tone(440, 0.09, 'triangle', 0.05, null, 0.07); },
  sword: () => { noise(0.12, 0.16, 3200); tone(1180, 0.16, 'square', 0.05, 520); },
  bow: () => { tone(180, 0.14, 'sawtooth', 0.07, 720); noise(0.08, 0.06, 2400, 0.05); },
  hit: () => { noise(0.16, 0.2, 700); tone(140, 0.2, 'sine', 0.18, 60); },
  crit: () => { noise(0.25, 0.26, 1100); tone(880, 0.3, 'square', 0.1, 220); },
  miss: () => tone(520, 0.16, 'sine', 0.07, 260),
  nova: () => { noise(0.55, 0.3, 500); tone(90, 0.6, 'sine', 0.3, 38); tone(1200, 0.4, 'sawtooth', 0.05, 200); },
  shield: () => { tone(523, 0.22, 'triangle', 0.1); tone(784, 0.3, 'triangle', 0.1, null, 0.1); },
  shadowstep: () => tone(1400, 0.22, 'sine', 0.09, 240),
  meteor: () => { tone(900, 0.5, 'sawtooth', 0.08, 90); noise(0.6, 0.32, 420, 0.42); },
  tide: () => { noise(0.7, 0.14, 600); tone(110, 0.7, 'sawtooth', 0.06, 165); },
  death: () => tone(392, 0.5, 'triangle', 0.12, 98),
  phoenix: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.12, null, i * 0.11)),
  levelup: () => [440, 554, 659, 880].forEach((f, i) => tone(f, 0.25, 'triangle', 0.1, null, i * 0.09)),
  victory: () => [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.45, 'triangle', 0.14, null, i * 0.16)),
  defeat: () => [330, 262, 196, 131].forEach((f, i) => tone(f, 0.55, 'triangle', 0.13, null, i * 0.22)),
  upgrade: () => [659, 784, 988].forEach((f, i) => tone(f, 0.3, 'triangle', 0.11, null, i * 0.1)),
};

function startMusic() {
  if (musicTimer) return;
  musicTimer = setInterval(() => {
    if (!muted && ctx && ctx.state === 'running') {
      tone(NOTES[step % NOTES.length], 0.55, 'triangle', 0.028);
      if (step % 4 === 0) tone(NOTES[step % NOTES.length] / 2, 1.1, 'sine', 0.035);
      step++;
    }
  }, 460);
}
