const MARGIN = 0.15;
const known = new Map(), ready = new Map(), playing = new Map();
const long = name => name.startsWith('bed_') || name.startsWith('music_');
const lab = rate => new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, 1, rate);
let ctx = null, out = null, on = false, awake = true;
function decode(name) {
  let b = ready.get(name);
  if (!b) {
    const bytes = known.get(name);
    if (!bytes) return Promise.resolve(null);
    b = lab(long(name) ? 32000 : 48000).decodeAudioData(bytes.slice().buffer).catch(() => null);
    ready.set(name, b);
  }
  return b;
}
function ramp(param, to, over) {
  const t = ctx.currentTime;
  param.cancelScheduledValues(t);
  param.setValueAtTime(param.value, t);
  param.linearRampToValueAtTime(to, t + Math.max(over, 0.01));
}
window.orchard = {
  heard: () => on && awake && known.size > 0,
  tunes: () => known.has('music_home'),
  put(name, bytes) {
    known.set(name, bytes);
    if (!long(name)) decode(name);
  },
  async start(key, name, gain, rate, pan, round) {
    if (!on) return;
    const v = { gain: ctx.createGain(), source: null, over: false, name };
    v.gain.gain.value = gain;
    playing.set(key, v);
    const buffer = await decode(name);
    if (!buffer || v.over) { playing.delete(key); return; }
    const s = v.source = ctx.createBufferSource();
    s.buffer = buffer;
    s.playbackRate.value = rate;
    if (round) {
      s.loop = true;
      s.loopStart = MARGIN;
      s.loopEnd = MARGIN + Math.round(buffer.duration - 2 * MARGIN);
    }
    s.onended = () => { playing.delete(key); s.disconnect(); v.gain.disconnect(); if (long(name)) ready.delete(name); };
    s.connect(v.gain);
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      v.gain.connect(p).connect(out);
    } else v.gain.connect(out);
    s.start();
  },
  set(key, gain, over) {
    const v = playing.get(key);
    if (v && !v.over) ramp(v.gain.gain, gain, over);
  },
  stop(key, over) {
    const v = playing.get(key);
    if (!v || v.over) return;
    v.over = true;
    if (!v.source) { playing.delete(key); return; }
    ramp(v.gain.gain, 0, over);
    v.source.stop(ctx.currentTime + over + 0.05);
  },
};
function open() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      const hold = ctx.createDynamicsCompressor();
      hold.threshold.value = -8; hold.knee.value = 6; hold.ratio.value = 8; hold.attack.value = 0.004; hold.release.value = 0.2;
      out = ctx.createGain();
      out.connect(hold).connect(ctx.destination);
    }
    if (ctx.state !== 'running' && awake) ctx.resume();
    on = true;
  } catch {  }
}
for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, open, { passive: true, capture: true });
document.addEventListener('visibilitychange', () => {
  awake = document.visibilityState === 'visible';
  if (ctx) awake ? ctx.resume() : ctx.suspend();
});
