export function createGameAudio(music) {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  let context;
  let muted = false;
  music.volume = .32;

  function play() {
    if (muted) return;
    if (music.paused) music.play().catch(() => {});
    if (!AudioContext) return;

    try {
      context ??= new AudioContext();
      if (context.state !== 'running') context.resume().catch(() => {});
    } catch {
      // Keep the music and game available when Web Audio is unavailable.
    }
  }

  return {
    play,
    stop() {
      music.pause();
      music.currentTime = 0;
    },
    toggle() {
      muted = !muted;
      if (muted) music.pause();
      else play();
      return !muted;
    },
    ding() {
      if (muted || !context) return;
      if (context.state !== 'running') context.resume().catch(() => {});

      const start = context.currentTime;
      for (const [frequency, volume, duration] of [[1046.5, .095, .23], [2198, .024, .11]]) {
        const note = context.createOscillator();
        const envelope = context.createGain();
        note.frequency.value = frequency;
        envelope.gain.setValueAtTime(.001, start);
        envelope.gain.exponentialRampToValueAtTime(volume, start + .008);
        envelope.gain.exponentialRampToValueAtTime(.0001, start + duration);
        note.connect(envelope).connect(context.destination);
        note.onended = () => {
          note.disconnect();
          envelope.disconnect();
        };
        note.start(start);
        note.stop(start + duration);
      }
    }
  };
}
