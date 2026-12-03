// input.js — keyboard and mouse input. Keys are matched on e.code, never
// e.key, so WASD and arrows fire identically in every layout and browser.

export function createInput(canvas, onAction) {
  const keys = new Set();
  const state = {
    up: false, down: false, left: false, right: false,
    onAction,
  };

  function refresh() {
    state.up = keys.has('KeyW') || keys.has('ArrowUp');
    state.down = keys.has('KeyS') || keys.has('ArrowDown');
    state.left = keys.has('KeyA') || keys.has('ArrowLeft');
    state.right = keys.has('KeyD') || keys.has('ArrowRight');
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    keys.add(e.code);
    refresh();
    if (e.code === 'Enter' || e.code === 'Space') onAction('confirm');
    else if (e.code === 'KeyP' || e.code === 'Escape') onAction('pause');
    else if (e.code === 'KeyM') onAction('mute');
    else if (e.code === 'KeyR') onAction('restart');
    else if (e.code === 'ArrowLeft') onAction('prevCar');
    else if (e.code === 'ArrowRight') onAction('nextCar');
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    refresh();
  });
  window.addEventListener('blur', () => {
    keys.clear();
    refresh();
  });
  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) * (canvas.width / r.width);
    const y = (e.clientY - r.top) * (canvas.height / r.height);
    onAction('click', { x, y });
  });
  return state;
}
