'use strict';

const lionsId = 'sPyAQQklc1s';

function youtubeId(value) {
  value = value.trim();
  const valid = id => /^[\w-]{11}$/.test(id) ? id : '';
  if (valid(value)) return value;
  try {
    const url = new URL(value.includes('://') ? value : 'https://' + value);
    if (!['http:', 'https:'].includes(url.protocol)) return '';
    const host = url.hostname.replace(/^(www|m|music)\./, '');
    const [, kind, id] = url.pathname.split('/');
    if (host === 'youtu.be') return valid(kind);
    if (!['youtube.com', 'youtube-nocookie.com'].includes(host)) return '';
    if (kind === 'watch') return valid(url.searchParams.get('v'));
    if (['embed', 'live', 'shorts'].includes(kind)) return valid(id);
  } catch { /* Incomplete link */ }
  return '';
}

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
function videoView(container, id, {ready, state, fail}) {
  const mount = document.createElement('div');
  container.replaceChildren(mount);
  let player;
  let closed = false;
  let spherical = false;
  let yaw = 0;
  let pitch = 0;
  let checks = 0;
  let checkTimer;
  let retried = false;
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
    if (closed) return;
    clearTimeout(checkTimer);
    const playing = status === YT.PlayerState.PLAYING;
    state(playing);
    if (playing) check();
  }

  player = new YT.Player(mount, {
    width: '100%', height: '100%', videoId: id,
    // Fullscreen belongs to the page so the gaze controls stay visible.
    playerVars: {
      origin: location.origin, playsinline: 1, fs: 0, rel: 0,
      controls: 0, disablekb: 1, iv_load_policy: 3
    },
    events: {
      onReady() {
        if (closed) return;
        clearTimeout(timeout);
        state(false);
        player.playVideo();
      },
      onStateChange(event) { playback(event.data); },
      onAutoplayBlocked() {
        if (closed || retried) return;
        retried = true;
        player.mute();
        player.playVideo();
      },
      onError(event) {
        if (!closed) fail(new Error([101, 150].includes(event.data) ? 'embed' : 'youtube'));
      }
    }
  });
  return {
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
    toggle() {
      if (player.getPlayerState() === YT.PlayerState.PLAYING) player.pauseVideo();
      else player.playVideo();
    },
    dispose() {
      closed = true;
      clearTimeout(timeout);
      clearTimeout(checkTimer);
      player.destroy();
      container.replaceChildren();
    }
  };
}
