// Tidebound Emberline — mouse and keyboard play: click blue tiles to move,
// red-ringed enemies to attack, ability targeting, upgrade cards, buttons.
import { BOARD_W, BOARD_H, TILE, BOARD_X, BOARD_Y } from './config.js';
import { BUTTONS, upgradeCardRect } from './render.js';

export function tileFromPixel(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE), y = Math.floor((py - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) return null;
  return [x, y];
}
export function buttonFromPixel(px, py) {
  return BUTTONS.find((b) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) || null;
}
export function upgradeCardFromPixel(px, py, count) {
  for (let i = 0; i < count; i++) {
    const r = upgradeCardRect(i);
    if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return i;
  }
  return -1;
}

export function attachInput(canvas, handlers) {
  const toLocal = (e) => {
    const rect = canvas.getBoundingClientRect();
    return [(e.clientX - rect.left) * (canvas.width / rect.width),
            (e.clientY - rect.top) * (canvas.height / rect.height)];
  };
  canvas.addEventListener('mousemove', (e) => handlers.onHover(...toLocal(e)));
  canvas.addEventListener('click', (e) => handlers.onClick(...toLocal(e)));
  window.addEventListener('keydown', (e) => {
    const keys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Tab'];
    if (keys.includes(e.key)) e.preventDefault();
    handlers.onKey(e.key);
  });
}
