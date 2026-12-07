// Pour modifier la playlist, remplacer, ajouter ou réordonner les fichiers ci-dessous.
// Les chemins sont relatifs à arcade/christmas-tree/index.html.
// La dernière piste est suivie de la première.
const musicTracks = [
  '../../songs/zenitude/v5calmmusic3.mp3',
  '../../songs/zenitude/v5calmmusic1.mp3',
  '../../songs/zenitude/v5calmmusic2.mp3'
];

export function createGameAudio(music) {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  let context;
  let trackIndex = 0;
  let failedTracks = 0;
  let inGame = false;
  music.volume = .32;
  if (musicTracks.length) music.src = musicTracks[trackIndex];

  function nextTrack() {
    trackIndex = (trackIndex + 1) % musicTracks.length;
    music.src = musicTracks[trackIndex];
    music.play().catch(() => {});
  }

  music.addEventListener('playing', () => { failedTracks = 0; });
  music.addEventListener('ended', () => {
    if (inGame && musicTracks.length) nextTrack();
  });
  music.addEventListener('error', () => {
    if (inGame && ++failedTracks < musicTracks.length) nextTrack();
  });

  function play() {
    if (!inGame) {
      failedTracks = 0;
      if (music.error && musicTracks.length) music.src = musicTracks[trackIndex];
    }
    inGame = true;
    if (musicTracks.length && music.paused) music.play().catch(() => {});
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
      inGame = false;
      music.pause();
      music.currentTime = 0;
    },
    ding() {
      if (!context) return;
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
