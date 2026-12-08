const MASTER_VOLUME = 0.35;

export function createAudio({ muted = false } = {}) {
  let ctx = null;
  let master = null;
  let isMuted = muted;

  function unlock() {
    try {
      if (globalThis.navigator?.audioSession) globalThis.navigator.audioSession.type = 'playback';
    } catch {}
    if (!ctx) {
      const AudioContextClass = globalThis.AudioContext;
      if (!AudioContextClass) return;
      ctx = new AudioContextClass();
      master = ctx.createGain();
      master.gain.value = isMuted ? 0 : MASTER_VOLUME;
      master.connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  function tone({ type = 'square', from, to = from, dur = 0.12, vol = 0.4, delay = 0 }) {
    if (!ctx || isMuted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise({ dur = 0.25, vol = 0.3, freq = 1200, delay = 0 }) {
    if (!ctx || isMuted) return;
    const t0 = ctx.currentTime + delay;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    source.connect(filter).connect(gain).connect(master);
    source.start(t0);
  }

  const notes = (list, opts) => list.forEach((from, i) => tone({ ...opts, from, delay: i * opts.gap }));

  const sfx = {
    jump: () => tone({ type: 'square', from: 330, to: 660, dur: 0.12, vol: 0.22 }),
    land: () => tone({ type: 'sine', from: 180, to: 90, dur: 0.06, vol: 0.2 }),
    crystal: () => notes([1046, 1568], { type: 'triangle', dur: 0.12, vol: 0.35, gap: 0.07 }),
    stomp: () => tone({ type: 'sine', from: 560, to: 110, dur: 0.2, vol: 0.55 }),
    shrink: () => tone({ type: 'sawtooth', from: 300, to: 900, dur: 0.28, vol: 0.18 }),
    hit: () => {
      noise({ dur: 0.25, vol: 0.3 });
      tone({ type: 'square', from: 440, to: 110, dur: 0.45, vol: 0.22 });
    },
    rain: () => noise({ dur: 0.6, vol: 0.12, freq: 2600 }),
    fire: () => {
      noise({ dur: 0.18, vol: 0.18, freq: 700 });
      tone({ type: 'sawtooth', from: 420, to: 160, dur: 0.18, vol: 0.12 });
    },
    shieldUp: () => notes([660, 880, 1320], { type: 'triangle', dur: 0.1, vol: 0.25, gap: 0.06 }),
    shieldPop: () => {
      noise({ dur: 0.12, vol: 0.25, freq: 3200 });
      tone({ type: 'sine', from: 1200, to: 300, dur: 0.2, vol: 0.25 });
    },
    throw: () => {
      tone({ type: 'square', from: 700, to: 300, dur: 0.08, vol: 0.14 });
      noise({ dur: 0.06, vol: 0.12, freq: 1800, delay: 0.02 });
    },
    shell: () => {
      tone({ type: 'triangle', from: 900, to: 420, dur: 0.07, vol: 0.14 });
      noise({ dur: 0.05, vol: 0.1, freq: 2400, delay: 0.01 });
    },
    laser: () => tone({ type: 'square', from: 1500, to: 260, dur: 0.14, vol: 0.14 }),
    launch: () => {
      noise({ dur: 1.5, vol: 0.2, freq: 400 });
      noise({ dur: 1.1, vol: 0.14, freq: 1000, delay: 0.4 });
      noise({ dur: 0.7, vol: 0.1, freq: 2200, delay: 0.8 });
      tone({ type: 'sawtooth', from: 80, to: 520, dur: 1.5, vol: 0.14 });
    },
    bubble: () => notes([500, 780], { type: 'sine', dur: 0.09, vol: 0.28, gap: 0.05 }),
    bubblePop: () => tone({ type: 'sine', from: 900, to: 200, dur: 0.1, vol: 0.2 }),
    pearl: () => notes([784, 988, 1318], { type: 'triangle', dur: 0.12, vol: 0.25, gap: 0.07 }),
    door: () => tone({ type: 'sawtooth', from: 160, to: 90, dur: 0.35, vol: 0.12 }),
    portal: () => {
      tone({ type: 'sine', from: 300, to: 1200, dur: 0.5, vol: 0.25 });
      tone({ type: 'triangle', from: 450, to: 1500, dur: 0.5, vol: 0.12, delay: 0.05 });
    },
    life: () => notes([523, 659, 784, 1046], { type: 'square', dur: 0.1, vol: 0.18, gap: 0.08 }),
    levelComplete: () => notes([523, 659, 784, 659, 784, 1046], { type: 'triangle', dur: 0.16, vol: 0.32, gap: 0.11 }),
    gameOver: () => notes([392, 370, 349, 262], { type: 'triangle', dur: 0.32, vol: 0.32, gap: 0.28 }),
    click: () => tone({ type: 'square', from: 880, dur: 0.04, vol: 0.12 }),
  };

  return {
    unlock,
    sfx,
    get muted() {
      return isMuted;
    },
    setMuted(value) {
      isMuted = value;
      if (master) master.gain.value = isMuted ? 0 : MASTER_VOLUME;
    },
  };
}
