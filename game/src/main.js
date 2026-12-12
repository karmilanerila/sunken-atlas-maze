// main.js — The Sunken Atlas: wires input, state, sound and rendering together.

import { DIFFICULTIES } from "./config.js";
import { routeBetween } from "./maze.js";
import { drawFrame } from "./render.js";
import { cellAtPoint, createInput } from "./input.js";
import { ensureAudio, sounds, toggleMute } from "./audio.js";
import { applyShot } from "./shots.js";
import { gateIsOpen, newRun, say, sonarPing, startDive, tick, toggleChalk, tryStep } from "./state.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(window.location.search);
const seed = params.get("seed") || ("atlas-" + Math.floor(Math.random() * 1e9));
const shot = params.get("shot");

let run = newRun(seed, 1);
let pausedFrom = null;
let lastSeals = 0;
let lastPhase = run.phase;

if (shot) {
  applyShot(run, shot);
  lastSeals = run.dive ? run.dive.sealsTaken : 0;
  lastPhase = run.phase;
} else {
  // Show the first depth behind the title, so the game is visible before the first key.
  startDive(run, 0);
  run.phase = "title";
}

function beginRun() {
  ensureAudio();
  const difficultyIndex = run.difficultyIndex;
  run = newRun(seed, difficultyIndex);
  startDive(run, 0);
  lastSeals = 0;
  lastPhase = run.phase;
}

function confirm() {
  ensureAudio();
  if (run.phase === "title" || run.phase === "atlasComplete") beginRun();
  else if (run.phase === "depthClear") {
    startDive(run, run.depthIndex + 1);
    lastSeals = 0;
  } else if (run.phase === "drowned") restartDive();
}

function restartDive() {
  if (!run.dive) return;
  run.totalMs -= run.dive.elapsedMs;
  run.totalMoves -= run.dive.moves;
  startDive(run, run.depthIndex);
  lastSeals = 0;
}

const input = createInput(canvas, {
  onDirection(dir, sprinting) {
    ensureAudio();
    if (run.phase === "diving" && tryStep(run, dir, sprinting, performance.now())) sounds.step();
    else if (run.phase === "diving") sounds.bump();
  },
  onChalk() {
    if (toggleChalk(run)) sounds.chalk();
  },
  onSonar() {
    ensureAudio();
    if (sonarPing(run, performance.now())) sounds.sonar();
  },
  onRestart() {
    if (run.phase === "diving" || run.phase === "drowned" || run.phase === "paused") restartDive();
  },
  onPause() {
    if (run.phase === "diving") {
      pausedFrom = run.phase;
      run.phase = "paused";
    } else if (run.phase === "paused") {
      run.phase = pausedFrom || "diving";
      pausedFrom = null;
    }
  },
  onMute() {
    const muted = toggleMute();
    say(run, muted ? "Sound off." : "Sound on.", 1400);
  },
  onConfirm: confirm,
  onDifficulty(index) {
    if (run.phase !== "title") return;
    run.difficultyIndex = index;
    run.difficulty = DIFFICULTIES[index];
    say(run, DIFFICULTIES[index].label + " selected. Press ENTER to dive.", 2600);
  },
  onPointer(px, py, rightButton) {
    ensureAudio();
    if (run.phase !== "diving") {
      confirm();
      return;
    }
    if (rightButton) {
      if (toggleChalk(run)) sounds.chalk();
      return;
    }
    const cell = cellAtPoint(run.dive.maze, px, py);
    if (!cell) return;
    const route = routeBetween(run.dive.maze, run.dive.x, run.dive.y, cell.x, cell.y);
    if (route && route.length > 0) {
      run.dive.queuedRoute = route;
      say(run, "Steering " + route.length + " cells. Any arrow key takes back the helm.", 1800);
    }
  },
});

let previous = performance.now();
function frame(now) {
  const dt = Math.min(100, now - previous);
  previous = now;
  if (!shot) {
    tick(run, dt, now);
    // Holding a direction keeps swimming, cell after cell.
    if (run.phase === "diving" && run.dive && !run.dive.moving && run.dive.queuedRoute.length === 0) {
      const held = input.heldDirection();
      if (held) tryStep(run, held, input.isSprinting(), now);
    }
    if (run.dive && run.dive.sealsTaken > lastSeals) {
      lastSeals = run.dive.sealsTaken;
      sounds.seal();
      if (gateIsOpen(run)) sounds.gate();
    }
    if (run.phase !== lastPhase) {
      if (run.phase === "depthClear" || run.phase === "atlasComplete") sounds.gate();
      if (run.phase === "drowned") sounds.drown();
      lastPhase = run.phase;
    }
  }
  drawFrame(ctx, run, now);
  window.requestAnimationFrame(frame);
}
window.requestAnimationFrame(frame);
