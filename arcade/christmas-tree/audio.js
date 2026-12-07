// Pour modifier la playlist, remplacer, ajouter ou réordonner les fichiers ci-dessous.
// Les chemins sont relatifs à arcade/christmas-tree/index.html.
// La dernière piste est suivie de la première.
const musicTracks = [
  '../../songs/zenitude/v5calmmusic3.mp3',
  '../../songs/zenitude/v5calmmusic1.mp3',
  '../../songs/zenitude/v5calmmusic2.mp3'
];

// Sons de la switch. Le décalage retire le silence au début de certaines pistes.
const switchSounds = [
  { path: '../../sounds/space/twinklingstar1.mp3', offset: .13, gain: .43 },
  { path: '../../sounds/space/twinklingstar2.mp3', offset: .18, gain: .41 },
  { path: '../../sounds/space/twinklingstar3.mp3', offset: 0, gain: .31 },
  { path: '../../sounds/space/twinklingstar4.mp3', offset: 0, gain: .31 },
  { path: '../../sounds/snowflake.mp3', offset: .045, gain: .94 }
];

export function createGameAudio(music) {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  const clips = AudioContext ? switchSounds.map(sound => ({
    ...sound,
    loading: fetch(sound.path)
      .then(response => response.ok ? response.arrayBuffer() : null)
      .catch(() => null)
  })) : [];
  let context;
  let lastClip;
  let switchVoice;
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

  function stopSwitchSound() {
    if (!switchVoice) return;
    const { source, envelope } = switchVoice;
    const now = context.currentTime;
    envelope.gain.cancelScheduledValues(now);
    envelope.gain.setTargetAtTime(.0001, now, .01);
    source.stop(now + .045);
    switchVoice = undefined;
  }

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
      stopSwitchSound();
      for (const clip of clips) {
        if (!clip.loading) continue;
        clip.loading
          .then(bytes => bytes && context.decodeAudioData(bytes))
          .then(buffer => { clip.buffer = buffer; })
          .catch(() => {});
        clip.loading = null;
      }
    } catch {
      // Keep the music and game available when Web Audio is unavailable.
    }
  }

  return {
    play,
    stop() {
      inGame = false;
      stopSwitchSound();
      music.pause();
      music.currentTime = 0;
    },
    playSwitchSound() {
      if (!context) return;
      if (context.state !== 'running') context.resume().catch(() => {});
      stopSwitchSound();

      let ready = clips.filter(clip => clip.buffer);
      if (ready.length > 1) ready = ready.filter(clip => clip !== lastClip);
      const clip = ready[Math.floor(Math.random() * ready.length)];
      const now = context.currentTime;
      const source = clip ? context.createBufferSource() : context.createOscillator();
      const envelope = context.createGain();
      const voice = { source, envelope };
      switchVoice = voice;
      source.connect(envelope).connect(context.destination);
      envelope.gain.setValueAtTime(.0001, now);
      envelope.gain.linearRampToValueAtTime(clip?.gain ?? .095, now + .008);
      source.onended = () => {
        source.disconnect();
        envelope.disconnect();
        if (switchVoice === voice) switchVoice = undefined;
      };

      if (clip) {
        lastClip = clip;
        source.buffer = clip.buffer;
        source.start(now, clip.offset);
      } else {
        // Give immediate feedback while the recordings load.
        source.frequency.value = 1046.5;
        envelope.gain.exponentialRampToValueAtTime(.0001, now + .21);
        source.start(now);
        source.stop(now + .21);
      }
    }
  };
}
