// input.js — keyboard and mouse, translated into intentions the game loop acts on.

import { DIRS } from "./maze.js";
import { mazeGeometry } from "./render.js";

const KEY_DIRS = {
  arrowup: DIRS[0], w: DIRS[0],
  arrowright: DIRS[1], d: DIRS[1],
  arrowdown: DIRS[2], s: DIRS[2],
  arrowleft: DIRS[3], a: DIRS[3],
};

export function createInput(canvas, handlers) {
  const held = new Set();
  let sprinting = false;

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (key === "shift") sprinting = true;
    if (KEY_DIRS[key]) {
      if (event.repeat) { event.preventDefault(); return; }
      held.add(key);
      handlers.onDirection(KEY_DIRS[key], sprinting);
      event.preventDefault();
      return;
    }
    if (key === " " || key === "spacebar") { handlers.onChalk(); event.preventDefault(); }
    else if (key === "q") handlers.onSonar();
    else if (key === "r") handlers.onRestart();
    else if (key === "p" || key === "escape") handlers.onPause();
    else if (key === "m") handlers.onMute();
    else if (key === "enter") handlers.onConfirm();
    else if (key === "1" || key === "2" || key === "3") handlers.onDifficulty(Number(key) - 1);
  });

  window.addEventListener("keyup", (event) => {
    const key = event.key.toLowerCase();
    if (key === "shift") sprinting = false;
    held.delete(key);
  });

  canvas.addEventListener("pointerdown", (event) => {
    const rect = canvas.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const py = ((event.clientY - rect.top) / rect.height) * canvas.height;
    handlers.onPointer(px, py, event.button === 2);
  });
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());

  return {
    /** The direction currently held, if any, so holding a key keeps swimming. */
    heldDirection() {
      for (const key of held) if (KEY_DIRS[key]) return KEY_DIRS[key];
      return null;
    },
    isSprinting() { return sprinting; },
  };
}

/** Which maze cell a canvas point falls in, or null outside the ruin. */
export function cellAtPoint(maze, px, py) {
  const geo = mazeGeometry(maze);
  const x = Math.floor((px - geo.ox) / geo.cell);
  const y = Math.floor((py - geo.oy) / geo.cell);
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return null;
  return { x, y };
}
