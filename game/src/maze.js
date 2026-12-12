// maze.js — carving the flooded ruins: a perfect maze, braided with loops,
// with seals in dead ends, currents in corridors and the Sun Gate far from home.

import { makeRandom, shuffle } from "./random.js";

export const DIRS = [
  { name: "north", dx: 0, dy: -1, wall: 1, opposite: 4 },
  { name: "east", dx: 1, dy: 0, wall: 2, opposite: 8 },
  { name: "south", dx: 0, dy: 1, wall: 4, opposite: 1 },
  { name: "west", dx: -1, dy: 0, wall: 8, opposite: 2 },
];

export function cellIndex(maze, x, y) {
  return y * maze.cols + x;
}

export function inside(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}

/** Can the diver step from (x,y) in direction dir without meeting stone? */
export function canStep(maze, x, y, dir) {
  if (!inside(maze, x, y)) return false;
  if (maze.walls[cellIndex(maze, x, y)] & dir.wall) return false;
  return inside(maze, x + dir.dx, y + dir.dy);
}

function carvePerfectMaze(cols, rows, rand) {
  const walls = new Uint8Array(cols * rows).fill(15);
  const seen = new Uint8Array(cols * rows);
  const stack = [{ x: 0, y: rows - 1 }];
  seen[(rows - 1) * cols] = 1;
  while (stack.length > 0) {
    const here = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = here.x + d.dx;
      const ny = here.y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny * cols + nx];
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const dir = options[Math.floor(rand() * options.length)];
    const nx = here.x + dir.dx;
    const ny = here.y + dir.dy;
    walls[here.y * cols + here.x] &= ~dir.wall;
    walls[ny * cols + nx] &= ~dir.opposite;
    seen[ny * cols + nx] = 1;
    stack.push({ x: nx, y: ny });
  }
  return walls;
}

/** Knock through a few extra walls so a wrong turn can loop back instead of only backtracking. */
function braidLoops(maze, rand, fraction) {
  const tries = Math.floor(maze.cols * maze.rows * fraction);
  for (let i = 0; i < tries; i++) {
    const x = Math.floor(rand() * maze.cols);
    const y = Math.floor(rand() * maze.rows);
    const dir = DIRS[Math.floor(rand() * DIRS.length)];
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (!inside(maze, nx, ny)) continue;
    maze.walls[cellIndex(maze, x, y)] &= ~dir.wall;
    maze.walls[cellIndex(maze, nx, ny)] &= ~dir.opposite;
  }
}

/** Breadth-first distances from a cell: the honest measure of "far". */
export function distancesFrom(maze, sx, sy) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [{ x: sx, y: sy }];
  dist[cellIndex(maze, sx, sy)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const here = queue[head];
    for (const dir of DIRS) {
      if (!canStep(maze, here.x, here.y, dir)) continue;
      const nx = here.x + dir.dx;
      const ny = here.y + dir.dy;
      if (dist[cellIndex(maze, nx, ny)] !== -1) continue;
      dist[cellIndex(maze, nx, ny)] = dist[cellIndex(maze, here.x, here.y)] + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

/** Shortest open route between two cells, as a list of directions (for mouse steering). */
export function routeBetween(maze, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [];
  const cameFrom = new Map();
  const queue = [{ x: sx, y: sy }];
  cameFrom.set(cellIndex(maze, sx, sy), null);
  for (let head = 0; head < queue.length; head++) {
    const here = queue[head];
    for (const dir of DIRS) {
      if (!canStep(maze, here.x, here.y, dir)) continue;
      const nx = here.x + dir.dx;
      const ny = here.y + dir.dy;
      const key = cellIndex(maze, nx, ny);
      if (cameFrom.has(key)) continue;
      cameFrom.set(key, { from: cellIndex(maze, here.x, here.y), dir });
      if (nx === tx && ny === ty) {
        const route = [];
        let cursor = key;
        while (cameFrom.get(cursor)) {
          route.unshift(cameFrom.get(cursor).dir);
          cursor = cameFrom.get(cursor).from;
        }
        return route;
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

export function openDegree(maze, x, y) {
  return DIRS.filter((d) => canStep(maze, x, y, d)).length;
}

export function isDeadEnd(maze, x, y) {
  return openDegree(maze, x, y) === 1;
}

/**
 * Build one dive: start bottom-left, Sun Gate at the farthest cell,
 * seals spread through distant dead ends, currents on through-corridors.
 */
export function buildMaze(depth, seedText) {
  const rand = makeRandom(seedText);
  const maze = {
    cols: depth.cols,
    rows: depth.rows,
    walls: carvePerfectMaze(depth.cols, depth.rows, rand),
    start: { x: 0, y: depth.rows - 1 },
    gate: { x: depth.cols - 1, y: 0 },
    seals: [],
    currents: new Map(),
  };
  braidLoops(maze, rand, 0.09);

  const dist = distancesFrom(maze, maze.start.x, maze.start.y);
  let farthest = 0;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (dist[cellIndex(maze, x, y)] > farthest) {
        farthest = dist[cellIndex(maze, x, y)];
        maze.gate = { x, y };
      }
    }
  }
  maze.solutionLength = farthest;

  const deadEnds = [];
  const corridors = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if ((x === maze.start.x && y === maze.start.y) || (x === maze.gate.x && y === maze.gate.y)) continue;
      const degree = openDegree(maze, x, y);
      if (degree === 1 && dist[cellIndex(maze, x, y)] > farthest * 0.3) deadEnds.push({ x, y, d: dist[cellIndex(maze, x, y)] });
      if (degree === 2) corridors.push({ x, y });
    }
  }
  // Seals reward the detour: far dead ends first, kept apart from each other.
  deadEnds.sort((a, b) => b.d - a.d);
  for (const spot of deadEnds) {
    if (maze.seals.length >= depth.seals) break;
    if (maze.seals.some((s) => Math.abs(s.x - spot.x) + Math.abs(s.y - spot.y) < 6)) continue;
    maze.seals.push({ x: spot.x, y: spot.y, taken: false });
  }
  for (const spot of shuffle(deadEnds, rand)) {
    if (maze.seals.length >= depth.seals) break;
    if (!maze.seals.some((s) => s.x === spot.x && s.y === spot.y)) maze.seals.push({ x: spot.x, y: spot.y, taken: false });
  }

  // Currents shove the diver one extra cell: a shortcut if you read the arrows, a tax if you do not.
  for (const spot of shuffle(corridors, rand)) {
    if (maze.currents.size >= depth.currents) break;
    if (maze.seals.some((s) => s.x === spot.x && s.y === spot.y)) continue;
    const open = DIRS.filter((d) => canStep(maze, spot.x, spot.y, d));
    const dir = open[Math.floor(rand() * open.length)];
    maze.currents.set(cellIndex(maze, spot.x, spot.y), dir);
  }
  return maze;
}
