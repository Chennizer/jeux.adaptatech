// Build the short samples once, after a user gesture. No downloads or audio
// processing on the animation thread while a ball is rolling.
function samples(ctx) {
  function render(seconds, sample) {
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const t = i / ctx.sampleRate;
      data[i] = sample(t) * Math.min(1, t * 900, (seconds - t) * 350);
    }
    return buffer;
  }

  // A brief leather slap over a damped resonance. Lower frequencies and
  // shorter tails make the floor contact softer than the switch detents.
  function tap(hz, decay) {
    let edge = 0;
    return render(decay * 6, t => {
      edge += 0.32 * (2 * Math.random() - 1 - edge);
      const phase = 2 * Math.PI * hz * (t + 0.003 * (1 - Math.exp(-95 * t)));
      const body = 0.68 * Math.sin(phase) + 0.18 * Math.sin(phase * 2.47);
      return body * Math.exp(-t / decay) + 0.52 * edge * Math.exp(-125 * t);
    });
  }

  // Low rumble and surface grain with a small pulse for each revolution.
  function friction(ramp) {
    let low = 0, grain = 0;
    return render(1, t => {
      const noise = 2 * Math.random() - 1;
      low += 0.03 * (noise - low);
      grain += (ramp ? 0.08 + t * 0.19 : 0.11) * (noise - grain);
      const turns = ramp ? 3 * t * t : 12 * t;
      const pulse = 0.81 + 0.19 * Math.cos(turns * 2 * Math.PI);
      return (low + grain * 0.48) * pulse * (ramp ? 0.12 + t * 0.88 : 1);
    });
  }

  return {
    click: tap(470, 0.032), latch: tap(690, 0.043), thud: tap(148, 0.029),
    contact: tap(225, 0.036), ramp: friction(true), floor: friction(false)
  };
}

export function createAudio() {
  let ctx, bank, rolling;
  let enabled = true;
  let lastImpact = -Infinity;
  const voices = new Set();

  function unlock() {
    if (!enabled || !window.AudioContext) return;
    if (!ctx) {
      try {
        ctx = new AudioContext();
        bank = samples(ctx);
      } catch {
        // The game remains usable if the browser blocks audio.
        return;
      }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function play(name, volume, rate = 1, delay = 0, loop = false) {
    if (!enabled || !bank) return;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = bank[name];
    source.loop = loop;
    source.playbackRate.value = rate;
    gain.gain.value = volume;
    source.connect(gain).connect(ctx.destination);
    const voice = { source, volume: gain.gain };
    voices.add(voice);
    source.onended = () => voices.delete(voice);
    source.start(ctx.currentTime + delay);
    return voice;
  }

  function stop(voice) {
    voice.volume.setTargetAtTime(0, ctx.currentTime, 0.004);
    voice.source.stop(ctx.currentTime + 0.02);
    voices.delete(voice);
  }

  function pause() {
    voices.forEach(stop);
    rolling = null;
    lastImpact = -Infinity;
  }

  function setEnabled(value) {
    enabled = value;
    if (!enabled) return pause();
    unlock();
    play('click', 0.18);
  }

  function lock(stage) {
    if (stage === 'aim') play('click', 0.23);
    else {
      play('click', 0.15, 1.2);
      play('latch', 0.2, 1, 0.075);
    }
  }

  function release(seconds) {
    play('contact', 0.16, 1.22);
    play('ramp', 0.18, 1 / seconds);
  }

  function land(speed) {
    play('thud', 0.14 + speed * 0.025);
  }

  // Adjust one looping voice continuously, including speed changes on impact.
  function roll(speed) {
    if (!enabled || !bank) return;
    if (speed <= 0.05) {
      if (rolling) stop(rolling);
      rolling = null;
      return;
    }
    const rate = 0.16 + speed * 0.12;
    rolling ??= play('floor', 0, rate, 0, true);
    rolling.source.playbackRate.setTargetAtTime(rate, ctx.currentTime, 0.035);
    rolling.volume.setTargetAtTime(speed * 0.021, ctx.currentTime, 0.03);
  }

  function impact(speed) {
    // A cluster of contacts in adjacent physics steps is a single sound.
    if (!enabled || !bank || ctx.currentTime - lastImpact < 0.045) return;
    lastImpact = ctx.currentTime;
    play('contact', 0.1 + Math.min(0.26, speed * 0.043), 0.88 + speed * 0.055);
  }

  function settle() {
    roll(0);
    play('click', 0.105, 0.68);
  }

  function finish() {
    play('click', 0.19, 1.1);
    play('latch', 0.23, 1.24, 0.145);
  }

  return { unlock, setEnabled, pause, lock, release, land, roll, impact, settle, finish };
}
