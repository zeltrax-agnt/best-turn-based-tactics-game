// input.js — mouse hover/click on the board plus full keyboard play
import { TILE, COLS, ROWS } from './config.js';

export function bindInput(canvas, handlers) {
  const tileFromEvent = e => {
    const r = canvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) * COLS * TILE / r.width / TILE);
    const y = Math.floor((e.clientY - r.top) * ROWS * TILE / r.height / TILE);
    return (x >= 0 && y >= 0 && x < COLS && y < ROWS) ? { x, y } : null;
  };
  canvas.addEventListener('mousemove', e => handlers.hover(tileFromEvent(e)));
  canvas.addEventListener('mouseleave', () => handlers.hover(null));
  canvas.addEventListener('click', e => { const t = tileFromEvent(e); if (t) handlers.click(t.x, t.y); });
  canvas.addEventListener('contextmenu', e => { e.preventDefault(); handlers.cancel(); });

  window.addEventListener('keydown', e => {
    const k = e.key;
    if (k.startsWith('Arrow')) {
      e.preventDefault();
      handlers.moveCursor(k === 'ArrowRight' ? 1 : k === 'ArrowLeft' ? -1 : 0,
                          k === 'ArrowDown' ? 1 : k === 'ArrowUp' ? -1 : 0);
    } else if (k === 'Enter') { e.preventDefault(); handlers.confirmCursor(); }
    else if (k === 'Escape') handlers.cancel();
    else if (k === 'Tab') { e.preventDefault(); handlers.cycleInspect(); }
    else if (k === ' ') { e.preventDefault(); handlers.wait(); }
    else if (k === '1') handlers.armAttack();
    else if (k === '2') handlers.armAbility();
    else if (k === 'm' || k === 'M') handlers.toggleSound();
    else if (k === 'r' || k === 'R') handlers.restart();
  });
}
