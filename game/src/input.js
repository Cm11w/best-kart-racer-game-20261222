// Keyboard + mouse input. Arrows/WASD drive, Shift drifts, Space/Enter
// uses the item, P/Esc pauses, M mutes, R restarts. Mouse: click menu
// buttons; in a race, hold the button to accelerate and move to steer.
export function createInput(canvas, onAction) {
  const keys = new Set();
  const mouse = { x: 0.5, down: false, clicked: null };
  const GAME_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
  window.addEventListener('keydown', (e) => {
    if (GAME_KEYS.includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Space' || e.code === 'Enter') onAction('useItem');
    if (e.code === 'KeyP' || e.code === 'Escape') onAction('pause');
    if (e.code === 'KeyM') onAction('mute');
    if (e.code === 'KeyR') onAction('restart');
    if (e.code === 'ArrowUp' || e.code === 'KeyW') onAction('menuUp');
    if (e.code === 'ArrowDown' || e.code === 'KeyS') onAction('menuDown');
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') onAction('menuLeft');
    if (e.code === 'ArrowRight' || e.code === 'KeyD') onAction('menuRight');
    if (e.code === 'Enter') onAction('confirm');
    onAction('anyKey');
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / r.width;
    mouse.y = (e.clientY - r.top) / r.height;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.down = true;
    mouse.clicked = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
    onAction('click');
  });
  window.addEventListener('pointerup', () => { mouse.down = false; });

  return {
    mouse,
    takeClick() { const c = mouse.clicked; mouse.clicked = null; return c; },
    // Current driving input for the player kart.
    drive() {
      let steer = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) steer -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) steer += 1;
      if (steer === 0 && mouse.down) steer = Math.max(-1, Math.min(1, (mouse.x - 0.5) * 3.2));
      return {
        steer,
        gas: keys.has('ArrowUp') || keys.has('KeyW') || mouse.down,
        brake: keys.has('ArrowDown') || keys.has('KeyS'),
        drift: keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyK'),
      };
    },
  };
}
