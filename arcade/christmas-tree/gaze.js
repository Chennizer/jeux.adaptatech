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

    tile.addEventListener('pointerenter', begin);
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
