// Sunset Runway — all sound is synthesized with WebAudio. No audio files,
// no network: the engine hum, the ring chime, the crash thud and the landing
// fanfare are all oscillators and filtered noise.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let master = null;
  let enabled = false;

  /** Must be called from a user gesture at least once. */
  function unlock() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'triangle';
      engineOsc2.frequency.value = 110;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      engineOsc.connect(filter);
      engineOsc2.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(master);
      engineOsc.start();
      engineOsc2.start();
      enabled = true;
    } catch (err) {
      enabled = false;
    }
  }

  /** The engine follows speed and boost; call every frame while flying. */
  function engine(speedNorm, boosting, active) {
    if (!enabled || !ctx) return;
    const target = active ? 0.05 + speedNorm * 0.06 + (boosting ? 0.03 : 0) : 0;
    engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
    const freq = 48 + speedNorm * 55 + (boosting ? 22 : 0);
    engineOsc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.1);
    engineOsc2.frequency.setTargetAtTime(freq * 2, ctx.currentTime, 0.1);
  }

  function tone(freq, at, dur, type, vol) {
    if (!enabled || !ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, ctx.currentTime + at);
    gain.gain.linearRampToValueAtTime(vol || 0.25, ctx.currentTime + at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + at + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(ctx.currentTime + at);
    osc.stop(ctx.currentTime + at + dur + 0.05);
  }

  function chime(perfect) {
    tone(880, 0, 0.25, 'sine', 0.3);
    tone(1318, 0.08, 0.35, 'sine', 0.25);
    if (perfect) tone(1760, 0.16, 0.4, 'sine', 0.22);
  }

  function thud() {
    if (!enabled || !ctx) return;
    const len = ctx.sampleRate * 0.5;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 300;
    const gain = ctx.createGain();
    gain.gain.value = 0.6;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start();
    tone(70, 0, 0.5, 'sine', 0.4);
  }

  function fanfare() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.14, 0.4, 'triangle', 0.25));
  }

  return { unlock, engine, chime, thud, fanfare };
}
