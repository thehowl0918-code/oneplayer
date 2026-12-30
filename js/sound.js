/* sound.js — 외부 음원 없이 WebAudio로 만드는 효과음 */
window.OP = window.OP || {};

OP.sound = (() => {
  let ctx = null, noise = null;
  function ready() {
    if (!OP.save.settings.sound) return null;
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
        const d = noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch (e) { return null; }
  }
  function burst(freq, q, len, vol, type = 'bandpass') {
    const c = ready(); if (!c) return;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
    s.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(f); f.connect(g); g.connect(c.destination); s.start(t); s.stop(t + len);
  }
  function tone(freq, len, vol, delay = 0, type = 'triangle') {
    const c = ready(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + delay;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + len);
  }
  return {
    unlock: ready,
    tap: () => tone(520, 0.05, 0.05),
    hit: q => { tone(900 + q * 900, 0.09, 0.32, 0, 'square'); burst(2400, 1.2, 0.09, 0.7); if (q > 0.7) tone(430, 0.3, 0.14); },
    foul: () => { tone(620, 0.06, 0.2, 0, 'square'); burst(1500, 2, 0.06, 0.4); },
    mitt: () => { burst(420, 1, 0.12, 0.9); tone(130, 0.1, 0.3); },
    throwBall: () => burst(1400, 1.4, 0.1, 0.07),
    crowd: () => { const c = ready(); if (!c) return; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime; s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.5; g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.22, t + 0.5); g.gain.exponentialRampToValueAtTime(0.001, t + 3); s.connect(f); f.connect(g); g.connect(c.destination); s.start(t); s.stop(t + 3); },
    swing: () => burst(900, 0.8, 0.14, 0.16),
    good: () => [523, 659, 784].forEach((f, i) => tone(f, 0.22, 0.12, i * 0.09)),
    homer: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.35, 0.14, i * 0.1))
  };
})();
