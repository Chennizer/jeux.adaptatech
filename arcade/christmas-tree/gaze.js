export function createDwellSelection(tiles, selectTile) {
  let activeTiles = [];
  let dwellDuration;
  let hovered;
  let startedAt;
  let frameId;

  function reset() {
    cancelAnimationFrame(frameId);
    hovered?.style.removeProperty('--dwell-progress');
    hovered = undefined;
  }

  function advance(now) {
    const progress = Math.max(0, Math.min(1, (now - startedAt) / dwellDuration));
    hovered.style.setProperty('--dwell-progress', progress);
    if (progress === 1) selectTile(hovered);
    else frameId = requestAnimationFrame(advance);
  }

  for (const tile of tiles) {
    function begin(event) {
      if (event.pointerType === 'touch' || hovered === tile || !activeTiles.includes(tile)) return;
      reset();
      hovered = tile;
      startedAt = performance.now();
      frameId = requestAnimationFrame(advance);
    }

    function leave() {
      if (hovered === tile) reset();
    }

    // A new scene can put a tile under the stationary pointer.
    tile.addEventListener('pointermove', begin);
    tile.addEventListener('pointerleave', leave);
    tile.addEventListener('pointercancel', leave);
  }

  window.addEventListener('blur', reset);
  document.addEventListener('visibilitychange', reset);

  return {
    enable(targets, duration) {
      reset();
      activeTiles = targets;
      dwellDuration = duration;
    },
    disable() {
      reset();
      activeTiles = [];
    }
  };
}

export function createGazePointer(game, pointer) {
  function hide() {
    pointer.hidden = true;
    game.classList.remove('hide-native-cursor');
  }

  game.addEventListener('pointermove', event => {
    if (!game.classList.contains('eyegaze-mode')) return;
    if (event.pointerType === 'touch') {
      hide();
      return;
    }
    pointer.style.left = `${event.clientX}px`;
    pointer.style.top = `${event.clientY}px`;
    if (pointer.hidden) {
      pointer.hidden = false;
      game.classList.add('hide-native-cursor');
    }
  }, { passive: true });

  game.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') hide();
  }, { passive: true });
  game.addEventListener('pointerleave', hide);
  game.addEventListener('pointercancel', hide);
  window.addEventListener('blur', hide);
  document.addEventListener('visibilitychange', hide);

  return hide;
}
