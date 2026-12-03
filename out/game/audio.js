// audio.js — synthesised engine hum, skid hiss and countdown beeps via
// WebAudio. No audio assets, no network. Everything is created lazily on the
// first user gesture so headless play-tests stay silent and error-free.

export function createAudio() {
  const audio = {
    ctx: null,
    engineOsc: null,
    engineOsc2: null,
    engineGain: null,
    skidGain: null,
    skidSrc: null,
    muted: false,
    ready: false,
  };

  audio.ensure = function () {
    if (audio.ready) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      audio.ctx = ctx;
      audio.engineOsc = ctx.createOscillator();
      audio.engineOsc.type = 'sawtooth';
      audio.engineOsc2 = ctx.createOscillator();
      audio.engineOsc2.type = 'square';
      audio.engineGain = ctx.createGain();
      audio.engineGain.gain.value = 0;
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 900;
      audio.engineOsc.connect(filt);
      audio.engineOsc2.connect(filt);
      filt.connect(audio.engineGain);
      audio.engineGain.connect(ctx.destination);
      audio.engineOsc.start();
      audio.engineOsc2.start();
      // Looping noise for skids.
      const len = ctx.sampleRate * 1;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      audio.skidSrc = ctx.createBufferSource();
      audio.skidSrc.buffer = buf;
      audio.skidSrc.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1400;
      audio.skidGain = ctx.createGain();
      audio.skidGain.gain.value = 0;
      audio.skidSrc.connect(bp);
      bp.connect(audio.skidGain);
      audio.skidGain.connect(ctx.destination);
      audio.skidSrc.start();
      audio.ready = true;
    } catch (e) {
      audio.ready = false;
    }
  };

  audio.setEngine = function (ratio, drifting, racing) {
    if (!audio.ready || audio.muted) {
      if (audio.engineGain) audio.engineGain.gain.value = 0;
      if (audio.skidGain) audio.skidGain.gain.value = 0;
      return;
    }
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    const f = 55 + ratio * 190;
    audio.engineOsc.frequency.value = f;
    audio.engineOsc2.frequency.value = f * 1.5 + 3;
    audio.engineGain.gain.value = racing ? 0.045 + ratio * 0.035 : 0;
    audio.skidGain.gain.value = drifting ? 0.05 : 0;
  };

  audio.beep = function (freq, dur) {
    if (!audio.ready || audio.muted) return;
    try {
      const o = audio.ctx.createOscillator();
      const g = audio.ctx.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      g.gain.value = 0.12;
      o.connect(g);
      g.connect(audio.ctx.destination);
      o.start();
      g.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + dur);
      o.stop(audio.ctx.currentTime + dur);
    } catch (e) { /* silent */ }
  };

  audio.toggleMute = function () {
    audio.muted = !audio.muted;
    if (audio.muted) audio.setEngine(0, false, false);
    return audio.muted;
  };

  return audio;
}
