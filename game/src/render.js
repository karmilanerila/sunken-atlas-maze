// render.js — drawing The Sunken Atlas: flooded stone, a lamp-lit diver,
// the golden Sun Gate, and the atlas panel that fills in as you swim.

import { DEPTHS, PALETTE, RULES, VIEW } from "./config.js";
import { cellIndex } from "./maze.js";
import { chartedFraction, formatClock, gateIsOpen } from "./state.js";

export const LAYOUT = {
  header: { x: 0, y: 0, w: VIEW.width, h: 88 },
  maze: { x: 26, y: 108, w: 872, h: 664 },
  panel: { x: 922, y: 108, w: 332, h: 664 },
};

export function mazeGeometry(maze) {
  const cell = Math.floor(Math.min(LAYOUT.maze.w / maze.cols, LAYOUT.maze.h / maze.rows));
  return {
    cell,
    ox: LAYOUT.maze.x + Math.floor((LAYOUT.maze.w - cell * maze.cols) / 2),
    oy: LAYOUT.maze.y + Math.floor((LAYOUT.maze.h - cell * maze.rows) / 2),
  };
}

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, size, color, align, weight) {
  ctx.font = (weight || "") + " " + size + "px Georgia, 'Times New Roman', serif";
  ctx.fillStyle = color;
  ctx.textAlign = align || "left";
  ctx.textBaseline = "middle";
  ctx.fillText(value, x, y);
}

function drawBackdrop(ctx, now) {
  const grad = ctx.createRadialGradient(430, 420, 80, 640, 420, 900);
  grad.addColorStop(0, "#0d3648");
  grad.addColorStop(0.55, "#07222f");
  grad.addColorStop(1, PALETTE.deep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Slow drifting motes, like silt in lamp light. Pure decoration, seeded by index.
  ctx.fillStyle = "rgba(190,225,210,0.16)";
  for (let i = 0; i < 70; i++) {
    const x = (i * 173 + Math.sin(now / 2600 + i) * 14) % VIEW.width;
    const y = (i * 97 + ((now / 90 + i * 31) % 820)) % VIEW.height;
    ctx.beginPath();
    ctx.arc(x, y, 1 + (i % 3) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHeader(ctx, run) {
  const dive = run.dive;
  ctx.fillStyle = "rgba(4,20,28,0.72)";
  ctx.fillRect(0, 0, VIEW.width, LAYOUT.header.h);
  ctx.strokeStyle = "rgba(216,178,106,0.55)";
  ctx.beginPath();
  ctx.moveTo(0, LAYOUT.header.h - 1);
  ctx.lineTo(VIEW.width, LAYOUT.header.h - 1);
  ctx.stroke();
  text(ctx, "THE SUNKEN ATLAS", 28, 34, 30, PALETTE.ink, "left", "bold");
  text(ctx, dive ? "Depth " + (run.depthIndex + 1) + " of " + DEPTHS.length + " · " + dive.depth.name : "a maze of seals and air",
    29, 66, 16, PALETTE.dimInk, "left", "italic");
  if (!dive) return;
  const stats = [
    ["TIME", formatClock(run.totalMs)],
    ["MOVES", String(run.totalMoves)],
    ["SEALS", dive.sealsTaken + " / " + dive.depth.seals],
    ["CHARTED", Math.round(chartedFraction(run) * 100) + "%"],
    ["SCORE", run.score.toLocaleString("en-US")],
  ];
  stats.forEach(([label, value], i) => {
    const x = 560 + i * 142;
    text(ctx, label, x, 26, 13, PALETTE.dimInk, "center", "bold");
    text(ctx, value, x, 58, 27, label === "SEALS" && gateIsOpen(run) ? PALETTE.gold : PALETTE.ink, "center", "bold");
  });
}

function drawFloorAndWalls(ctx, run, geo, now) {
  const dive = run.dive;
  const maze = dive.maze;
  const { cell, ox, oy } = geo;
  // Stone slab under the whole ruin.
  ctx.fillStyle = "#081e28";
  rounded(ctx, ox - 12, oy - 12, cell * maze.cols + 24, cell * maze.rows + 24, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(216,178,106,0.5)";
  ctx.lineWidth = 2;
  ctx.stroke();

  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const px = ox + x * cell;
      const py = oy + y * cell;
      const charted = dive.charted[cellIndex(maze, x, y)] === 1;
      const checker = (x + y) % 2 === 0;
      ctx.fillStyle = charted
        ? (checker ? PALETTE.floorLit : PALETTE.floorLitAlt)
        : (checker ? PALETTE.floorDim : PALETTE.floorDimAlt);
      ctx.fillRect(px, py, cell, cell);
      if (charted) {
        // Faint carved rings on charted floor: the atlas being drawn under your fins.
        ctx.strokeStyle = "rgba(122,84,32,0.18)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(px + cell / 2, py + cell / 2, cell * 0.3, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  drawCurrents(ctx, run, geo, now);
  drawChalk(ctx, run, geo);

  // Walls last, as raised stone with a lit top edge, so corridors read at a glance.
  const t = Math.max(6, Math.floor(cell * 0.27));
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const walls = maze.walls[cellIndex(maze, x, y)];
      const px = ox + x * cell;
      const py = oy + y * cell;
      ctx.fillStyle = PALETTE.wallFace;
      if (walls & 1) ctx.fillRect(px - t / 2, py - t / 2, cell + t, t);
      if (walls & 4) ctx.fillRect(px - t / 2, py + cell - t / 2, cell + t, t);
      if (walls & 8) ctx.fillRect(px - t / 2, py - t / 2, t, cell + t);
      if (walls & 2) ctx.fillRect(px + cell - t / 2, py - t / 2, t, cell + t);
      ctx.fillStyle = PALETTE.wallTop;
      if (walls & 1) ctx.fillRect(px - t / 2, py - t / 2, cell + t, Math.max(2, t * 0.38));
      if (walls & 8) ctx.fillRect(px - t / 2, py - t / 2, Math.max(2, t * 0.38), cell + t);
      ctx.fillStyle = PALETTE.wallDark;
      if (walls & 4) ctx.fillRect(px - t / 2, py + cell + t / 2 - 2, cell + t, 2);
      if (walls & 2) ctx.fillRect(px + cell + t / 2 - 2, py - t / 2, 2, cell + t);
    }
  }
  // Seals and the gate sit above the stone, so their labels are never clipped by a wall.
  drawSeals(ctx, run, geo, now);
  drawGate(ctx, run, geo, now);
}

function drawCurrents(ctx, run, geo, now) {
  const { cell, ox, oy } = geo;
  ctx.save();
  for (const [key, dir] of run.dive.maze.currents) {
    const x = key % run.dive.maze.cols;
    const y = Math.floor(key / run.dive.maze.cols);
    const cx = ox + (x + 0.5) * cell;
    const cy = oy + (y + 0.5) * cell;
    const drift = ((now / 700) % 1 - 0.5) * cell * 0.3;
    ctx.strokeStyle = "rgba(64,150,180,0.85)";
    ctx.lineWidth = Math.max(2, cell * 0.07);
    ctx.lineCap = "round";
    for (const off of [-0.18, 0.14]) {
      const bx = cx + dir.dx * drift - dir.dy * off * cell;
      const by = cy + dir.dy * drift + dir.dx * off * cell;
      ctx.beginPath();
      ctx.moveTo(bx - dir.dx * cell * 0.2 - dir.dy * cell * 0.12, by - dir.dy * cell * 0.2 + dir.dx * cell * 0.12);
      ctx.lineTo(bx + dir.dx * cell * 0.22, by + dir.dy * cell * 0.22);
      ctx.lineTo(bx - dir.dx * cell * 0.2 + dir.dy * cell * 0.12, by - dir.dy * cell * 0.2 - dir.dx * cell * 0.12);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawChalk(ctx, run, geo) {
  const { cell, ox, oy } = geo;
  ctx.strokeStyle = "rgba(255,250,235,0.92)";
  ctx.lineWidth = Math.max(2, cell * 0.08);
  ctx.lineCap = "round";
  for (const key of run.dive.chalk) {
    const x = key % run.dive.maze.cols;
    const y = Math.floor(key / run.dive.maze.cols);
    const cx = ox + (x + 0.5) * cell;
    const cy = oy + (y + 0.5) * cell;
    const r = cell * 0.24;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r);
    ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r);
    ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
  }
}

function drawSealIcon(ctx, cx, cy, r, now, taken) {
  ctx.save();
  ctx.globalAlpha = taken ? 0.25 : 1;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 2.1);
  glow.addColorStop(0, "rgba(255,201,94,0.55)");
  glow.addColorStop(1, "rgba(255,201,94,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.brass;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#8a5a12";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = "#fff0c4";
  ctx.lineWidth = Math.max(1.5, r * 0.16);
  const a = now / 1400;
  for (let i = 0; i < 3; i++) {
    const ang = a + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * r * 0.78, cy + Math.sin(ang) * r * 0.78);
    ctx.stroke();
  }
  ctx.fillStyle = "#fff0c4";
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSeals(ctx, run, geo, now) {
  const { cell, ox, oy } = geo;
  for (const seal of run.dive.maze.seals) {
    if (seal.taken) continue;
    const bob = Math.sin(now / 480 + seal.x * 1.7 + seal.y) * cell * 0.05;
    drawSealIcon(ctx, ox + (seal.x + 0.5) * cell, oy + (seal.y + 0.5) * cell + bob, cell * 0.3, now, false);
  }
}

function drawGate(ctx, run, geo, now) {
  const { cell, ox, oy } = geo;
  const gate = run.dive.maze.gate;
  const cx = ox + (gate.x + 0.5) * cell;
  const cy = oy + (gate.y + 0.5) * cell;
  const open = gateIsOpen(run);
  const pulse = 0.75 + Math.sin(now / 420) * 0.25;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * (open ? 2.4 : 1.5));
  glow.addColorStop(0, open ? "rgba(255,214,110," + 0.75 * pulse + ")" : "rgba(255,160,80,0.34)");
  glow.addColorStop(1, "rgba(255,180,80,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, cell * (open ? 2.4 : 1.5), 0, Math.PI * 2);
  ctx.fill();
  // The arch itself: two pillars and a sun disc. Locked, the disc is barred.
  ctx.fillStyle = open ? "#ffd66e" : "#b98a3e";
  const w = cell * 0.16;
  ctx.fillRect(cx - cell * 0.34, cy - cell * 0.1, w, cell * 0.52);
  ctx.fillRect(cx + cell * 0.34 - w, cy - cell * 0.1, w, cell * 0.52);
  ctx.beginPath();
  ctx.arc(cx, cy - cell * 0.12, cell * 0.3, Math.PI, 0);
  ctx.lineWidth = w;
  ctx.strokeStyle = open ? "#ffd66e" : "#b98a3e";
  ctx.stroke();
  ctx.fillStyle = open ? "#fff3c4" : "#8a6a30";
  ctx.beginPath();
  ctx.arc(cx, cy - cell * 0.12, cell * 0.17, 0, Math.PI * 2);
  ctx.fill();
  if (!open) {
    ctx.strokeStyle = "#5e4517";
    ctx.lineWidth = Math.max(2, cell * 0.06);
    for (const off of [-0.16, 0, 0.16]) {
      ctx.beginPath();
      ctx.moveTo(cx + off * cell, cy - cell * 0.02);
      ctx.lineTo(cx + off * cell, cy + cell * 0.42);
      ctx.stroke();
    }
  }
  const labelY = gate.y >= run.dive.maze.rows - 2 ? cy - cell * 0.72 : cy + cell * 0.62;
  ctx.save();
  ctx.shadowColor = "rgba(4,20,28,0.9)";
  ctx.shadowBlur = 6;
  text(ctx, open ? "SUN GATE — OPEN" : "SUN GATE", cx, labelY, Math.max(11, cell * 0.34),
    open ? "#ffe9a8" : "#e8cf9a", "center", "bold");
  ctx.restore();
}

function drawDiver(ctx, run, geo, now) {
  const dive = run.dive;
  const { cell, ox, oy } = geo;
  let bumpX = 0;
  let bumpY = 0;
  if (now - dive.bumpAt < 160 && dive.bumpDir) {
    const k = Math.sin(((now - dive.bumpAt) / 160) * Math.PI) * cell * 0.12;
    bumpX = dive.bumpDir.dx * k;
    bumpY = dive.bumpDir.dy * k;
  }
  const cx = ox + (dive.drawX + 0.5) * cell + bumpX;
  const cy = oy + (dive.drawY + 0.5) * cell + bumpY;
  // Lamp halo.
  const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 2.5);
  halo.addColorStop(0, "rgba(255,236,180,0.5)");
  halo.addColorStop(0.5, "rgba(255,220,150,0.16)");
  halo.addColorStop(1, "rgba(255,220,150,0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, cell * 2.5, 0, Math.PI * 2);
  ctx.fill();
  // Sonar ring.
  const sonarAge = now - dive.sonarAt;
  if (sonarAge < 1100) {
    ctx.strokeStyle = "rgba(127,227,195," + (0.85 * (1 - sonarAge / 1100)) + ")";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, (sonarAge / 1100) * cell * (RULES.sonarRadius + 0.5), 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body: brass helmet, teal suit, a fin kick while travelling.
  const r = cell * 0.34;
  const kick = dive.moving ? Math.sin(now / 55) * r * 0.35 : 0;
  ctx.fillStyle = "#14606e";
  ctx.beginPath();
  ctx.ellipse(cx - dive.facing.dx * r * 0.9, cy - dive.facing.dy * r * 0.9 + kick * 0.3, r * 0.95, r * 0.62,
    Math.atan2(dive.facing.dy, dive.facing.dx), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e8b34b";
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#8a5a12";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#bfe8ef";
  ctx.beginPath();
  ctx.arc(cx + dive.facing.dx * r * 0.34, cy + dive.facing.dy * r * 0.34, r * 0.52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#173f4a";
  ctx.beginPath();
  ctx.arc(cx + dive.facing.dx * r * 0.5, cy + dive.facing.dy * r * 0.5, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
  // Splash particles from seals and gates.
  for (const p of dive.splash) {
    const age = (now - p.born) / 900;
    const px = ox + (p.x + 0.5 + Math.cos(p.angle) * p.speed * age) * cell;
    const py = oy + (p.y + 0.5 + Math.sin(p.angle) * p.speed * age - age * 0.5) * cell;
    ctx.fillStyle = p.kind === "sun" ? "rgba(255,220,130," + (1 - age) + ")" : "rgba(255,201,94," + (1 - age) + ")";
    ctx.beginPath();
    ctx.arc(px, py, Math.max(1.5, cell * 0.07 * (1 - age)), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPanel(ctx, run, now) {
  const dive = run.dive;
  const p = LAYOUT.panel;
  ctx.fillStyle = "rgba(8,34,46,0.92)";
  rounded(ctx, p.x, p.y, p.w, p.h, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(216,178,106,0.65)";
  ctx.lineWidth = 2;
  ctx.stroke();

  text(ctx, "THE ATLAS", p.x + p.w / 2, p.y + 30, 21, PALETTE.ink, "center", "bold");
  text(ctx, "charted " + Math.round(chartedFraction(run) * 100) + "% · fills as you swim",
    p.x + p.w / 2, p.y + 56, 14, PALETTE.dimInk, "center", "italic");

  // Minimap: uncharted water stays dark; charted cells ink in, walls and all.
  const maze = dive.maze;
  const mapW = p.w - 36;
  const mapH = 300;
  const cell = Math.min(mapW / maze.cols, mapH / maze.rows);
  const ox = p.x + (p.w - cell * maze.cols) / 2;
  const oy = p.y + 74;
  ctx.fillStyle = "#051a24";
  rounded(ctx, ox - 6, oy - 6, cell * maze.cols + 12, cell * maze.rows + 12, 8);
  ctx.fill();
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const key = cellIndex(maze, x, y);
      if (!dive.charted[key]) continue;
      ctx.fillStyle = "#e9d6a4";
      ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
      const walls = maze.walls[key];
      ctx.fillStyle = "#6d5326";
      const t = Math.max(1.4, cell * 0.22);
      if (walls & 1) ctx.fillRect(ox + x * cell, oy + y * cell, cell, t);
      if (walls & 4) ctx.fillRect(ox + x * cell, oy + (y + 1) * cell - t, cell, t);
      if (walls & 8) ctx.fillRect(ox + x * cell, oy + y * cell, t, cell);
      if (walls & 2) ctx.fillRect(ox + (x + 1) * cell - t, oy + y * cell, t, cell);
    }
  }
  for (const seal of maze.seals) {
    if (seal.taken) continue;
    drawSealIcon(ctx, ox + (seal.x + 0.5) * cell, oy + (seal.y + 0.5) * cell, Math.max(3, cell * 0.34), now, false);
  }
  // The gate is always marked on the atlas — worth finding, never hidden.
  const gx = ox + (maze.gate.x + 0.5) * cell;
  const gy = oy + (maze.gate.y + 0.5) * cell;
  ctx.fillStyle = gateIsOpen(run) ? "#ffe9a8" : PALETTE.gold;
  ctx.beginPath();
  ctx.arc(gx, gy, Math.max(4, cell * 0.42), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#8a5a12";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  const exitLabelY = maze.gate.y < 2 ? gy + Math.max(13, cell * 0.95) : gy - Math.max(11, cell * 0.8);
  ctx.fillStyle = "rgba(4,20,28,0.88)";
  rounded(ctx, gx - 24, exitLabelY - 10, 48, 20, 10);
  ctx.fill();
  text(ctx, "EXIT", gx, exitLabelY + 1, 12, PALETTE.gold, "center", "bold");
  // Diver dot.
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(ox + (dive.drawX + 0.5) * cell, oy + (dive.drawY + 0.5) * cell, Math.max(3.4, cell * 0.36), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#14606e";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Air gauge.
  const gaugeY = oy + cell * maze.rows + 34;
  text(ctx, "AIR", p.x + 24, gaugeY, 14, PALETTE.dimInk, "left", "bold");
  text(ctx, Math.ceil(dive.airLeft) + "s", p.x + p.w - 24, gaugeY, 20,
    dive.airLeft < 20 ? PALETTE.danger : PALETTE.ink, "right", "bold");
  const frac = Math.max(0, Math.min(1, dive.airLeft / dive.airTotal));
  ctx.fillStyle = "#051a24";
  rounded(ctx, p.x + 24, gaugeY + 16, p.w - 48, 18, 9);
  ctx.fill();
  ctx.fillStyle = dive.airLeft < 20 ? PALETTE.danger : PALETTE.seafoam;
  if (frac > 0.01) {
    rounded(ctx, p.x + 24, gaugeY + 16, (p.w - 48) * frac, 18, 9);
    ctx.fill();
  }

  const infoY = gaugeY + 66;
  text(ctx, "Seals " + dive.sealsTaken + "/" + dive.depth.seals + "   ·   Chalk ×" + dive.chalkLeft +
    "   ·   Wrong turns " + dive.wrongTurns, p.x + p.w / 2, infoY, 15, PALETTE.ink, "center");
  text(ctx, gateIsOpen(run) ? "The Sun Gate is OPEN — swim for the gold." :
    "The gate needs every brass seal.", p.x + p.w / 2, infoY + 26, 15,
    gateIsOpen(run) ? PALETTE.gold : PALETTE.dimInk, "center", "italic");

  const keys = [
    "WASD / arrows — swim      Shift — sprint (burns air)",
    "Click a corridor — steer there   ·   Q — sonar (−3s air)",
    "Space — chalk cross   ·   R — restart dive   ·   P — pause",
  ];
  keys.forEach((line, i) => text(ctx, line, p.x + p.w / 2, p.y + p.h - 74 + i * 24, 13.5, PALETTE.dimInk, "center"));
}

function drawMessage(ctx, run, now) {
  if (!run.message || now > run.messageUntil) return;
  ctx.font = "italic 19px Georgia, serif";
  const w = Math.min(860, ctx.measureText(run.message).width + 44);
  const x = LAYOUT.maze.x + (LAYOUT.maze.w - w) / 2;
  const y = LAYOUT.maze.y + 10;
  ctx.fillStyle = "rgba(4,20,28,0.85)";
  rounded(ctx, x, y, w, 38, 19);
  ctx.fill();
  ctx.strokeStyle = "rgba(216,178,106,0.6)";
  ctx.stroke();
  text(ctx, run.message, x + w / 2, y + 20, 19, PALETTE.ink, "center", "italic");
}

function drawOverlay(ctx, run, now) {
  if (run.phase === "diving") return;
  ctx.fillStyle = "rgba(3,14,20,0.62)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2;
  ctx.fillStyle = "rgba(5,24,34,0.88)";
  rounded(ctx, cx - 470, run.phase === "title" ? 150 : 205, 940, run.phase === "title" ? 500 : 300, 18);
  ctx.fill();
  ctx.strokeStyle = "rgba(216,178,106,0.65)";
  ctx.lineWidth = 2;
  ctx.stroke();
  if (run.phase === "title") {
    text(ctx, "THE SUNKEN ATLAS", cx, 210, 64, PALETTE.ink, "center", "bold");
    text(ctx, "Five flooded depths. Brass seals in the dead ends. One golden way out.", cx, 262, 21, PALETTE.dimInk, "center", "italic");
    const lines = [
      "Swim with WASD or the arrow keys — or click a corridor and steer there.",
      "Your atlas inks in every corridor you chart. The Sun Gate is always marked;",
      "it opens only when every brass seal of the depth is in your satchel.",
      "Air is the clock: sprinting, sonar and wrong turns all spend it.",
      "Chalk a cross (Space) where a corridor has already fooled you once.",
    ];
    lines.forEach((line, i) => text(ctx, line, cx, 330 + i * 32, 19, PALETTE.ink, "center"));
    text(ctx, "1  Calm tide      2  Standard dive      3  Blackwater", cx, 540, 20, PALETTE.gold, "center", "bold");
    text(ctx, "Press ENTER or click to dive — " + run.difficulty.label, cx, 592, 23, PALETTE.seafoam, "center", "bold");
    return;
  }
  const dive = run.dive;
  const titles = {
    depthClear: dive.depth.name + " — CHARTED",
    drowned: "OUT OF AIR",
    atlasComplete: "THE ATLAS IS WHOLE",
    paused: "HELD BREATH — PAUSED",
  };
  text(ctx, titles[run.phase] || "", cx, 268, 48, run.phase === "drowned" ? PALETTE.coral : PALETTE.gold, "center", "bold");
  const rows = [
    "Time " + formatClock(run.totalMs) + "   ·   Moves " + run.totalMoves + "   ·   Score " + run.score.toLocaleString("en-US"),
    "Depths charted " + run.depthsCleared + " of " + DEPTHS.length +
      (dive ? "   ·   This depth charted " + Math.round(chartedFraction(run) * 100) + "%" : ""),
  ];
  rows.forEach((line, i) => text(ctx, line, cx, 338 + i * 36, 21, PALETTE.ink, "center"));
  let prompt = "";
  if (run.phase === "depthClear") prompt = "Press ENTER to descend to " + DEPTHS[run.depthIndex + 1].name;
  else if (run.phase === "drowned") prompt = "Press R to dive this depth again — the maze is the same, you are wiser";
  else if (run.phase === "atlasComplete") prompt = "Press ENTER to chart a fresh atlas";
  else if (run.phase === "paused") prompt = "Press P to swim on";
  if (prompt && Math.sin(now / 380) > -0.4) text(ctx, prompt, cx, 452, 21, PALETTE.seafoam, "center", "bold");
}

/** Draw one whole frame. */
export function drawFrame(ctx, run, now) {
  drawBackdrop(ctx, now);
  drawHeader(ctx, run);
  if (run.dive) {
    const geo = mazeGeometry(run.dive.maze);
    drawFloorAndWalls(ctx, run, geo, now);
    drawDiver(ctx, run, geo, now);
    drawPanel(ctx, run, now);
    drawMessage(ctx, run, now);
  }
  // Low air closes in from the edges, so the cost of a wrong turn is visible.
  if (run.phase === "diving" && run.dive.airLeft < RULES.lowAirSeconds) {
    const strength = 0.16 + 0.1 * Math.sin(now / 300);
    const vignette = ctx.createRadialGradient(640, 400, 320, 640, 400, 820);
    vignette.addColorStop(0, "rgba(255,80,50,0)");
    vignette.addColorStop(1, "rgba(255,80,50," + strength + ")");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  drawOverlay(ctx, run, now);
}
