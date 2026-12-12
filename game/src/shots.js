// shots.js — deterministic staged scenes for screenshots (?shot=play|deep|gate|win).
// Each scene is reached by really walking the maze's open routes, so the atlas,
// the counters and the air gauge all show a run that could have happened.

import { cellIndex, routeBetween } from "./maze.js";
import { chartAround, startDive } from "./state.js";

function walkRoute(run, tx, ty, stopAfter) {
  const dive = run.dive;
  const route = routeBetween(dive.maze, dive.x, dive.y, tx, ty) || [];
  const steps = stopAfter === undefined ? route : route.slice(0, stopAfter);
  for (const dir of steps) {
    dive.x += dir.dx;
    dive.y += dir.dy;
    dive.facing = dir;
    dive.moves++;
    run.totalMoves++;
    dive.elapsedMs += 640;
    run.totalMs += 640;
    dive.airLeft -= 0.3;
    dive.visited[cellIndex(dive.maze, dive.x, dive.y)] = 1;
    chartAround(run, 2);
    for (const seal of dive.maze.seals) {
      if (!seal.taken && seal.x === dive.x && seal.y === dive.y) {
        seal.taken = true;
        dive.sealsTaken++;
        dive.airLeft += 6;
        run.score += 500;
      }
    }
  }
  dive.drawX = dive.x;
  dive.drawY = dive.y;
  return steps.length;
}

export function applyShot(run, shot) {
  if (shot === "play") {
    startDive(run, 0);
    const firstSeal = run.dive.maze.seals[0];
    walkRoute(run, firstSeal.x, firstSeal.y);
    const secondSeal = run.dive.maze.seals[1];
    walkRoute(run, secondSeal.x, secondSeal.y, 9);
    run.dive.chalk.add(cellIndex(run.dive.maze, run.dive.x, run.dive.y));
    run.dive.chalkLeft--;
    run.message = "One seal in the satchel. The atlas inks in as you swim.";
    run.messageUntil = performance.now() + 60000;
  } else if (shot === "deep") {
    run.depthsCleared = 2;
    run.score = 7400;
    startDive(run, 2);
    for (const seal of run.dive.maze.seals.slice(0, 2)) walkRoute(run, seal.x, seal.y);
    walkRoute(run, run.dive.maze.gate.x, run.dive.maze.gate.y, 12);
    run.dive.sonarAt = performance.now() - 420;
    chartAround(run, 4);
    run.dive.chalk.add(cellIndex(run.dive.maze, run.dive.x, run.dive.y));
    run.dive.chalkLeft--;
    run.message = "Sonar charts the dark — for three seconds of air.";
    run.messageUntil = performance.now() + 60000;
  } else if (shot === "gate") {
    run.depthsCleared = 1;
    run.score = 3900;
    startDive(run, 1);
    for (const seal of run.dive.maze.seals) walkRoute(run, seal.x, seal.y);
    const gate = run.dive.maze.gate;
    const route = routeBetween(run.dive.maze, run.dive.x, run.dive.y, gate.x, gate.y) || [];
    walkRoute(run, gate.x, gate.y, Math.max(0, route.length - 3));
    run.message = "Every seal turned. The Sun Gate stands open — swim for the gold.";
    run.messageUntil = performance.now() + 60000;
  } else if (shot === "win") {
    run.depthsCleared = 5;
    run.score = 21850;
    startDive(run, 4);
    for (const seal of run.dive.maze.seals) walkRoute(run, seal.x, seal.y);
    walkRoute(run, run.dive.maze.gate.x, run.dive.maze.gate.y);
    run.phase = "atlasComplete";
    run.message = "";
    run.messageUntil = 0;
  } else {
    startDive(run, 0);
  }
}
