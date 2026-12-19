'use strict';

// Keep the file on the device. The browser decodes the original video and
// audio, and only newly presented frames are copied into the WebGL texture.
function localVideoView(container, file, layout, yaw, {ready, state, fail}) {
  const video = document.createElement('video');
  video.playsInline = true;
  const url = URL.createObjectURL(file);
  const camera = panoramaView(container, wrap(.5 + yaw / 360), .5, layout);
  let closed = false;
  let initialized = false;
  let frame;
  let lastTime = -1;
  const nativeFrames = typeof video.requestVideoFrameCallback === 'function';

  function cancelFrame() {
    if (frame == null) return;
    if (nativeFrames) video.cancelVideoFrameCallback(frame);
    else cancelAnimationFrame(frame);
    frame = null;
  }

  function schedule() {
    if (closed || video.paused || frame != null) return;
    frame = nativeFrames ? video.requestVideoFrameCallback(present) : requestAnimationFrame(present);
  }

  function present() {
    frame = null;
    if (closed) return;
    try {
      if (video.readyState >= 2 && (nativeFrames || video.currentTime !== lastTime)) {
        if (!initialized) {
          camera.show(video);
          container.firstChild.onwebglcontextlost = () => fail(new Error('webgl'));
          initialized = true;
          ready();
        } else {
          camera.refresh();
        }
        lastTime = video.currentTime;
      }
      schedule();
    } catch {
      fail(new Error('webgl'));
    }
  }

  function play() {
    video.play().catch(error => {
      if (closed || error.name === 'AbortError') return;
      if (error.name === 'NotAllowedError') state(false);
      else fail(new Error('file'));
    });
  }

  video.onerror = () => fail(new Error('file'));
  video.onloadeddata = () => {
    if (!initialized) present();
  };
  video.onplaying = () => {
    state(true);
    schedule();
  };
  video.onpause = () => {
    cancelFrame();
    state(false);
  };
  video.src = url;
  play();

  return {
    turn: camera.turn,
    resize() { if (initialized) camera.resize(); },
    toggle() {
      if (video.paused) play();
      else video.pause();
    },
    dispose() {
      closed = true;
      cancelFrame();
      video.onerror = video.onloadeddata = video.onplaying = video.onpause = null;
      video.pause();
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
      camera.dispose();
    }
  };
}
