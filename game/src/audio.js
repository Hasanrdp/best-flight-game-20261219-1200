// Synthesised sound only: engine thrum, wind rush, ring chime, landing thump.
// No audio files, so the game stays a handful of static text files.
export function createAudio() {
  let ctx = null, engine = null, wind = null, muted = false;
  function start() {
    if (ctx) { ctx.resume(); return; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator(); osc.type = "sawtooth";
      const filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 420;
      const gain = ctx.createGain(); gain.gain.value = 0.0;
      osc.connect(filter).connect(gain).connect(ctx.destination); osc.start();
      const noise = ctx.createBufferSource();
      const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      noise.buffer = buf; noise.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 900;
      const ng = ctx.createGain(); ng.gain.value = 0;
      noise.connect(bp).connect(ng).connect(ctx.destination); noise.start();
      engine = { osc, gain, filter }; wind = { bp, ng };
    } catch { ctx = null; }
  }
  function update(plane) {
    if (!ctx || !engine) return;
    const t = ctx.currentTime;
    engine.osc.frequency.setTargetAtTime(52 + plane.throttle * 88, t, 0.08);
    engine.filter.frequency.setTargetAtTime(320 + plane.throttle * 760, t, 0.1);
    engine.gain.gain.setTargetAtTime(muted ? 0 : 0.018 + plane.throttle * 0.045, t, 0.1);
    wind.ng.gain.setTargetAtTime(muted ? 0 : Math.min(0.05, plane.speed / 1600), t, 0.15);
    wind.bp.frequency.setTargetAtTime(500 + plane.speed * 14, t, 0.2);
  }
  function chime(good = true) {
    if (!ctx || muted) return;
    [good ? 880 : 220, good ? 1318 : 165].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0.12, ctx.currentTime + i * 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.12 + 0.5);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.12); o.stop(ctx.currentTime + i * 0.12 + 0.55);
    });
  }
  return { start, update, chime, toggleMute: () => (muted = !muted) };
}
