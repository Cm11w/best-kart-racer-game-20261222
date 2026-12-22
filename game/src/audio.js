// Procedural WebAudio: engine hum, pickup chime, boost whoosh, spin wobble,
// countdown beeps and a finish jingle. No audio files, no network.
let ctx = null, master = null, engineOsc = null, engineGain = null, muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 60;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 700;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filter); filter.connect(engineGain); engineGain.connect(master);
    engineOsc.start();
  } catch { ctx = null; }
}
export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; return muted; }
export function isMuted() { return muted; }

export function engineSound(speedPct, racing) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(55 + speedPct * 165, t, 0.08);
  engineGain.gain.setTargetAtTime(racing ? 0.035 + speedPct * 0.05 : 0, t, 0.1);
}
function tone(freq, dur, type = 'sine', vol = 0.22, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(dur, vol = 0.18, freq = 900, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); src.start(t0);
}
export const sfx = {
  pickup() { tone(880, 0.12, 'sine', 0.2); tone(1318, 0.18, 'sine', 0.2, null, 0.08); },
  use() { noise(0.35, 0.2, 1200); tone(440, 0.3, 'triangle', 0.16, 880); },
  boost() { noise(0.6, 0.24, 700); tone(220, 0.55, 'sawtooth', 0.1, 660); },
  spin() { tone(600, 0.7, 'square', 0.12, 140); noise(0.4, 0.12, 500); },
  bump() { tone(110, 0.15, 'square', 0.2, 70); noise(0.12, 0.14, 300); },
  shield() { tone(1046, 0.25, 'sine', 0.2, 1568); },
  gulls() { for (let i = 0; i < 4; i++) tone(1500 + i * 160, 0.12, 'sawtooth', 0.07, 1100, i * 0.09); },
  count(final) { tone(final ? 1046 : 523, final ? 0.5 : 0.18, 'square', 0.16); },
  lap() { tone(784, 0.15, 'triangle', 0.2); tone(1046, 0.22, 'triangle', 0.2, null, 0.12); },
  finish() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'triangle', 0.22, null, i * 0.14)); },
  click() { tone(700, 0.06, 'sine', 0.12); },
};
