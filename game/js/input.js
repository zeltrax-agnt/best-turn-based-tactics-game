// Emberfall Wardens — keyboard control (mouse lives on the tiles themselves).
import { COLS, ROWS, clamp } from './config.js';

export function attachKeyboard(game) {
  document.addEventListener('keydown', (e) => {
    const s = game.state;
    if (!s) return;
    const k = e.key;
    if (k.startsWith('Arrow')) e.preventDefault(); // cursor keys never scroll the page
    if (k === 'ArrowLeft' || k === 'a') { s.cursor.x = clamp(s.cursor.x - 1, 0, COLS - 1); game.hover(s.cursor.x, s.cursor.y); }
    else if (k === 'ArrowRight' || k === 'd') { s.cursor.x = clamp(s.cursor.x + 1, 0, COLS - 1); game.hover(s.cursor.x, s.cursor.y); }
    else if (k === 'ArrowUp' || k === 'w') { s.cursor.y = clamp(s.cursor.y - 1, 0, ROWS - 1); game.hover(s.cursor.x, s.cursor.y); }
    else if (k === 'ArrowDown' || k === 's') { s.cursor.y = clamp(s.cursor.y + 1, 0, ROWS - 1); game.hover(s.cursor.x, s.cursor.y); }
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); game.click(s.cursor.x, s.cursor.y); }
    else if (k === 'Escape') game.cancel();
    else if (k === 'Tab') { e.preventDefault(); game.cycleUnit(); }
    else if (k === 'e' || k === 'E') game.endTurn();
    else if (k === 'u' || k === 'U') game.undo();
    else if (k === '1') game.armAttack();
    else if (k === '2') game.armAbility();
    else if (k === 'm' || k === 'M') game.toggleSound();
    else if (k === 'c' || k === 'C') game.openCampaign();
    else if (k === 'h' || k === 'H') game.openHelp();
    else return;
    game.refresh();
  });
}
