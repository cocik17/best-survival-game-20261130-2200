// Synthesized sound effects with WebAudio oscillators — no audio files.
// Everything is created lazily on the first user gesture so browsers allow it.
export function createAudio() {
  let ctx = null;
  let noiseBuffer = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const length = ctx.sampleRate;
      noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    const ac = ensure();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ac.currentTime + dur);
      gain.gain.setValueAtTime(vol, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    } catch {
      // Headless or muted: sound is decoration, never a crash.
    }
  }

  function noise(dur, vol, filterFreq) {
    const ac = ensure();
    if (!ac || !noiseBuffer) return;
    try {
      const src = ac.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const gain = ac.createGain();
      gain.gain.setValueAtTime(vol, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      src.start();
      src.stop(ac.currentTime + dur);
    } catch {
      // Ignore.
    }
  }

  return {
    unlock() {
      const ac = ensure();
      if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    },
    pickup() {
      tone(660, 0.09, 'sine', 0.16);
      setTimeout(() => tone(880, 0.12, 'sine', 0.16), 60);
    },
    eat() {
      tone(300, 0.08, 'triangle', 0.18, 180);
      setTimeout(() => tone(240, 0.1, 'triangle', 0.14, 150), 90);
    },
    craft() {
      tone(523, 0.14, 'sine', 0.16);
      setTimeout(() => tone(659, 0.14, 'sine', 0.16), 90);
      setTimeout(() => tone(784, 0.22, 'sine', 0.18), 180);
    },
    build() {
      noise(0.18, 0.2, 900);
      tone(180, 0.16, 'triangle', 0.18, 120);
    },
    hit() {
      noise(0.16, 0.28, 500);
      tone(95, 0.18, 'square', 0.2, 55);
    },
    hurt() {
      tone(220, 0.2, 'sawtooth', 0.16, 110);
    },
    attack() {
      noise(0.12, 0.16, 2400);
    },
    growl() {
      const ac = ensure();
      if (!ac) return;
      try {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        const lfo = ac.createOscillator();
        const lfoGain = ac.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(62, ac.currentTime);
        lfo.type = 'sine';
        lfo.frequency.value = 9;
        lfoGain.gain.value = 18;
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        gain.gain.setValueAtTime(0.0001, ac.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.2, ac.currentTime + 0.15);
        gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.85);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start();
        lfo.start();
        osc.stop(ac.currentTime + 0.9);
        lfo.stop(ac.currentTime + 0.9);
      } catch {
        // Ignore.
      }
    },
    dawn() {
      tone(392, 0.3, 'sine', 0.14);
      setTimeout(() => tone(523, 0.3, 'sine', 0.14), 140);
      setTimeout(() => tone(659, 0.45, 'sine', 0.16), 280);
    },
    nightfall() {
      tone(196, 0.4, 'triangle', 0.14, 130);
      setTimeout(() => tone(147, 0.5, 'triangle', 0.12, 98), 200);
    },
  };
}
