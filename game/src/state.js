// state.js — one run of The Sunken Atlas: air, moves, charting, seals and score.

import { DEPTHS, DIFFICULTIES, RULES } from "./config.js";
import { buildMaze, canStep, cellIndex, DIRS, isDeadEnd } from "./maze.js";

export function newRun(seedText, difficultyIndex) {
  return {
    seedText,
    difficulty: DIFFICULTIES[difficultyIndex] || DIFFICULTIES[1],
    difficultyIndex,
    depthIndex: 0,
    phase: "title", // title | diving | depthClear | drowned | atlasComplete
    totalMs: 0,
    totalMoves: 0,
    score: 0,
    depthsCleared: 0,
    message: "",
    messageUntil: 0,
    dive: null,
  };
}

export function startDive(run, depthIndex) {
  const depth = DEPTHS[depthIndex];
  const maze = buildMaze(depth, run.seedText + ":depth:" + depthIndex);
  const airSeconds = Math.round(maze.solutionLength * depth.airPerCell * run.difficulty.airScale) + depth.seals * 14;
  run.depthIndex = depthIndex;
  run.phase = "diving";
  run.dive = {
    depth,
    maze,
    x: maze.start.x,
    y: maze.start.y,
    drawX: maze.start.x,
    drawY: maze.start.y,
    facing: DIRS[1],
    moving: null,
    queuedRoute: [],
    elapsedMs: 0,
    moves: 0,
    airLeft: airSeconds,
    airTotal: airSeconds,
    sealsTaken: 0,
    charted: new Uint8Array(maze.cols * maze.rows),
    visited: new Uint8Array(maze.cols * maze.rows),
    chalk: new Set(),
    chalkLeft: depth.chalk,
    sonarAt: -9999,
    bumpAt: -9999,
    bumpDir: null,
    splash: [],
    wrongTurns: 0,
  };
  chartAround(run, RULES.sightRadius);
  run.dive.visited[cellIndex(maze, run.dive.x, run.dive.y)] = 1;
  say(run, depth.name + " — find " + depth.seals + " brass seals, then the Sun Gate.", 4200);
  return run.dive;
}

export function say(run, text, holdMs) {
  run.message = text;
  run.messageUntil = performance.now() + (holdMs || 2600);
}

/**
 * Chart (reveal on the atlas) the cells the diver can actually sense:
 * a flood through open corridors, `radius` steps deep. Stone blocks the
 * lamp, so the atlas fills corridor by corridor, never through a wall.
 */
export function chartAround(run, radius) {
  const dive = run.dive;
  const maze = dive.maze;
  let newly = 0;
  const seen = new Set([cellIndex(maze, dive.x, dive.y)]);
  let frontier = [{ x: dive.x, y: dive.y }];
  for (let step = 0; step <= radius; step++) {
    const next = [];
    for (const cell of frontier) {
      const key = cellIndex(maze, cell.x, cell.y);
      if (!dive.charted[key]) {
        dive.charted[key] = 1;
        newly++;
      }
      if (step === radius) continue;
      for (const dir of DIRS) {
        if (!canStep(maze, cell.x, cell.y, dir)) continue;
        const nx = cell.x + dir.dx;
        const ny = cell.y + dir.dy;
        const nKey = cellIndex(maze, nx, ny);
        if (seen.has(nKey)) continue;
        seen.add(nKey);
        next.push({ x: nx, y: ny });
      }
    }
    frontier = next;
  }
  run.score += newly * RULES.cellChartedScore * run.difficulty.scoreScale;
  return newly;
}

export function chartedFraction(run) {
  const charted = run.dive.charted;
  let count = 0;
  for (let i = 0; i < charted.length; i++) count += charted[i];
  return count / charted.length;
}

export function gateIsOpen(run) {
  return run.dive.sealsTaken >= run.dive.depth.seals;
}

/** Try to begin one cell of travel. Returns true when the diver actually moves. */
export function tryStep(run, dir, sprinting, now) {
  const dive = run.dive;
  if (run.phase !== "diving" || dive.moving) return false;
  dive.facing = dir;
  if (!canStep(dive.maze, dive.x, dive.y, dir)) {
    dive.bumpAt = now;
    dive.bumpDir = dir;
    return false;
  }
  dive.moving = {
    fromX: dive.x,
    fromY: dive.y,
    toX: dive.x + dir.dx,
    toY: dive.y + dir.dy,
    startedAt: now,
    duration: sprinting ? RULES.sprintStepMs : RULES.stepMs,
    sprinting,
    dir,
  };
  return true;
}

function arrive(run, now) {
  const dive = run.dive;
  const maze = dive.maze;
  dive.x = dive.moving.toX;
  dive.y = dive.moving.toY;
  dive.moving = null;
  dive.moves++;
  run.totalMoves++;

  const key = cellIndex(maze, dive.x, dive.y);
  const revisiting = dive.visited[key] === 1;
  dive.visited[key] = 1;
  chartAround(run, RULES.sightRadius);

  // A dead end you have already emptied is a wrong turn, and wrong turns cost air.
  if (revisiting && isDeadEnd(maze, dive.x, dive.y)) {
    dive.wrongTurns++;
    dive.airLeft = Math.max(0, dive.airLeft - RULES.revisitAirCost);
    say(run, "That dead end again — the swim back costs air.", 2200);
  }

  for (const seal of maze.seals) {
    if (!seal.taken && seal.x === dive.x && seal.y === dive.y) {
      seal.taken = true;
      dive.sealsTaken++;
      dive.airLeft += RULES.sealAirBonus;
      run.score += RULES.sealScore * run.difficulty.scoreScale;
      burst(run, dive.x, dive.y, "gold");
      say(run, gateIsOpen(run)
        ? "The last seal turns. Somewhere, the Sun Gate grinds open."
        : "Brass seal " + dive.sealsTaken + " of " + dive.depth.seals + " — and a breath of air.", 3000);
    }
  }

  const current = maze.currents.get(key);
  if (current && canStep(maze, dive.x, dive.y, current)) {
    say(run, "A current takes you " + current.name + ".", 1600);
    dive.queuedRoute = [current];
  }

  if (dive.x === maze.gate.x && dive.y === maze.gate.y) {
    if (gateIsOpen(run)) {
      clearDepth(run);
    } else {
      say(run, "The Sun Gate is sealed. " + (dive.depth.seals - dive.sealsTaken) + " brass seal(s) still hide in the dark.", 3200);
    }
  }
  void now;
}

function clearDepth(run) {
  const dive = run.dive;
  const airBonus = Math.round(dive.airLeft) * 10;
  const chartBonus = Math.round(chartedFraction(run) * 500);
  run.score += (RULES.depthClearScore + airBonus + chartBonus) * run.difficulty.scoreScale;
  run.depthsCleared++;
  burst(run, dive.x, dive.y, "sun");
  run.phase = run.depthIndex + 1 >= DEPTHS.length ? "atlasComplete" : "depthClear";
  say(run, run.phase === "atlasComplete"
    ? "The atlas is whole. Every depth is charted."
    : dive.depth.name + " charted. The stair down is open.", 6000);
}

/** Advance time: travel animation, the run clock and the air gauge. */
export function tick(run, dtMs, now) {
  if (run.phase !== "diving") return;
  const dive = run.dive;
  dive.elapsedMs += dtMs;
  run.totalMs += dtMs;
  const burn = dive.moving && dive.moving.sprinting ? RULES.sprintAirRate : 1;
  dive.airLeft -= (dtMs / 1000) * burn;
  if (dive.airLeft <= 0) {
    dive.airLeft = 0;
    run.phase = "drowned";
    say(run, "The lamp gutters. The atlas keeps this page.", 6000);
    return;
  }
  if (dive.moving) {
    const t = Math.min(1, (now - dive.moving.startedAt) / dive.moving.duration);
    const ease = t * t * (3 - 2 * t);
    dive.drawX = dive.moving.fromX + (dive.moving.toX - dive.moving.fromX) * ease;
    dive.drawY = dive.moving.fromY + (dive.moving.toY - dive.moving.fromY) * ease;
    if (t >= 1) {
      dive.drawX = dive.moving.toX;
      dive.drawY = dive.moving.toY;
      arrive(run, now);
    }
  }
  if (!dive.moving && dive.queuedRoute.length > 0 && run.phase === "diving") {
    const next = dive.queuedRoute.shift();
    if (!tryStep(run, next, false, now)) dive.queuedRoute = [];
  }
  dive.splash = dive.splash.filter((p) => now - p.born < 900);
}

/** Sonar: chart a wide diamond now, paid for in seconds of air. */
export function sonarPing(run, now) {
  if (run.phase !== "diving") return false;
  const dive = run.dive;
  dive.airLeft = Math.max(0, dive.airLeft - RULES.sonarCostSeconds);
  dive.sonarAt = now;
  const newly = chartAround(run, RULES.sonarRadius);
  say(run, "Sonar charts " + newly + " new cells. It cost " + RULES.sonarCostSeconds + "s of air.", 2400);
  return true;
}

/** Drop or lift a chalk cross, so a corridor can be marked as tried. */
export function toggleChalk(run) {
  if (run.phase !== "diving") return false;
  const dive = run.dive;
  const key = cellIndex(dive.maze, dive.x, dive.y);
  if (dive.chalk.has(key)) {
    dive.chalk.delete(key);
    dive.chalkLeft++;
    return true;
  }
  if (dive.chalkLeft <= 0) {
    say(run, "No chalk left. Lift an old cross to reuse it.", 2200);
    return false;
  }
  dive.chalk.add(key);
  dive.chalkLeft--;
  return true;
}

export function burst(run, x, y, kind) {
  const now = performance.now();
  for (let i = 0; i < 26; i++) {
    run.dive.splash.push({
      x, y, kind, born: now,
      angle: (i / 26) * Math.PI * 2,
      speed: 0.6 + (i % 5) * 0.22,
    });
  }
}

export function formatClock(ms) {
  const total = Math.floor(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return minutes + ":" + String(seconds).padStart(2, "0");
}
