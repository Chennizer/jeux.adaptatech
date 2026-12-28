'use strict';

let youtubeReady;
function loadYouTube() {
  if (window.YT?.Player) return Promise.resolve();
  if (youtubeReady) return youtubeReady;
  youtubeReady = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    function finish(error) {
      clearTimeout(timeout);
      delete window.onYouTubeIframeAPIReady;
      if (!error) return resolve();
      youtubeReady = null;
      script.remove();
      reject(new Error('youtube'));
    }
    const timeout = setTimeout(() => finish(true), 15000);
    window.onYouTubeIframeAPIReady = () => finish(false);
    script.onerror = () => finish(true);
    script.src = 'https://www.youtube.com/iframe_api';
    document.head.append(script);
  });
  return youtubeReady;
}

// YouTube measures yaw to the left, opposite to the photo viewer.
// Read the current heading once per gesture so a drag on the video is
// respected without resetting the angle to stale iframe data every frame.
function videoView(container, {prepared, ready, state, fail, sound}) {
  const mount = document.createElement('div');
  container.replaceChildren(mount);
  let player;
  let closed = false;
  let spherical = false;
  let yaw = 0;
  let pitch = 0;
  let checks = 0;
  let checkTimer;
  let started = false;
  let audioTimer;
  let enabled = true;

  function setSound(on) {
    enabled = on;
    if (on) {
      // YouTube can remember both mute and a zero volume from earlier visits.
      if (player.getVolume() === 0) player.setVolume(50);
      player.unMute();
    } else {
      player.mute();
    }
    sound(on);
  }
  // The iframe applies commands asynchronously and may restore a saved
  // mute when it loads a new video. Verify after playback actually starts.
  function verifySound(retry = true) {
    clearTimeout(audioTimer);
    audioTimer = setTimeout(() => {
      if (closed || !enabled) return;
      if (!player.isMuted() && player.getVolume() !== 0) return;
      if (retry) {
        setSound(true);
        verifySound(false);
      } else {
        player.pauseVideo();
        sound(false);
        state(false);
      }
    }, 350);
  }

  const timeout = setTimeout(() => fail(new Error('youtube')), 20000);

  // Metadata can lag the first PLAYING event. Pauses and buffering should
  // not consume the time allowed for YouTube to report spherical support.
  function check() {
    if (closed || spherical) return;
    const props = player.getSphericalProperties?.();
    if (Number.isFinite(props?.yaw)) {
      player.setSphericalProperties({enableOrientationSensor: false});
      spherical = true;
      ready();
    } else if (++checks >= 32) {
      fail(new Error('not360'));
    } else {
      checkTimer = setTimeout(check, 250);
    }
  }

  function playback(status) {
    if (closed || !started) return;
    clearTimeout(checkTimer);
    clearTimeout(audioTimer);
    const playing = status === YT.PlayerState.PLAYING;
    if (playing || status === YT.PlayerState.PAUSED || status === YT.PlayerState.ENDED) state(playing);
    if (playing) {
      if (enabled) verifySound();
      check();
    }
  }

  player = new YT.Player(mount, {
    host: 'https://www.youtube-nocookie.com',
    width: '100%', height: '100%',
    // Fullscreen belongs to the page so the gaze controls stay visible.
    playerVars: {
      origin: location.origin, playsinline: 1, fs: 0, rel: 0,
      controls: 0, disablekb: 1, iv_load_policy: 3
    },
    events: {
      onReady() {
        if (closed) return;
        clearTimeout(timeout);
        prepared();
      },
      onStateChange(event) { playback(event.data); },
      onAutoplayBlocked() {
        if (closed) return;
        // Never trade sound for autoplay. A direct Play gesture can retry.
        clearTimeout(audioTimer);
        state(false);
      },
      onError(event) {
        if (!closed) fail(new Error([101, 150].includes(event.data) ? 'embed' : 'youtube'));
      }
    }
  });
  return {
    start(id) {
      if (closed || started) return;
      started = true;
      setSound(true);
      player.loadVideoById(id);
      player.playVideo();
    },
    startTurn() {
      const current = player.getSphericalProperties?.();
      if (Number.isFinite(current?.yaw)) yaw = current.yaw;
      if (Number.isFinite(current?.pitch)) pitch = current.pitch;
    },
    turn(horizontal, vertical = 0) {
      if (!spherical) return;
      const nextPitch = Math.max(-90, Math.min(90, pitch + vertical));
      if (!horizontal && nextPitch === pitch) return;
      yaw = (yaw - horizontal + 360) % 360;
      pitch = nextPitch;
      player.setSphericalProperties({yaw, pitch, enableOrientationSensor: false});
    },
    toggleSound() {
      if (closed) return;
      setSound(!enabled || player.isMuted() || player.getVolume() === 0);
      if (enabled) {
        if (player.getPlayerState() !== YT.PlayerState.PLAYING) player.playVideo();
        else verifySound();
      }
    },
    play() {
      if (closed) return;
      if (enabled) setSound(true);
      player.playVideo();
    },
    dispose() {
      closed = true;
      clearTimeout(audioTimer);
      clearTimeout(timeout);
      clearTimeout(checkTimer);
      player.destroy();
      container.replaceChildren();
    }
  };
}
