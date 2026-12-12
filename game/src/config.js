// config.js — every tunable number of The Sunken Atlas in one place.

export const VIEW = { width: 1280, height: 800 };

export const PALETTE = {
  deep: "#04141c",
  panel: "#0a2634",
  panelEdge: "#d8b26a",
  ink: "#f2e7cb",
  dimInk: "#b9c6bd",
  wallTop: "#2e6b74",
  wallFace: "#17434e",
  wallDark: "#0c2c36",
  floorLit: "#e6cf9e",
  floorLitAlt: "#dcc28d",
  floorDim: "#31545a",
  floorDimAlt: "#2a4a50",
  gold: "#ffc95e",
  brass: "#e0a83e",
  coral: "#ff7a5c",
  seafoam: "#7fe3c3",
  player: "#fff3d6",
  danger: "#ff5d47",
};

// Five dives. Each is bigger, has more current tiles, and pays less air per cell,
// so depth is harder for a reason the player can feel: longer routes, thinner air.
export const DEPTHS = [
  { name: "The Shallows", cols: 17, rows: 13, seals: 3, airPerCell: 1.55, currents: 3, chalk: 6 },
  { name: "The Broken Stair", cols: 19, rows: 15, seals: 3, airPerCell: 1.42, currents: 5, chalk: 6 },
  { name: "The Drowned Market", cols: 21, rows: 15, seals: 4, airPerCell: 1.32, currents: 7, chalk: 7 },
  { name: "The Bell Vault", cols: 23, rows: 17, seals: 4, airPerCell: 1.24, currents: 9, chalk: 7 },
  { name: "The Sun Gate Deep", cols: 25, rows: 17, seals: 5, airPerCell: 1.16, currents: 12, chalk: 8 },
];

export const DIFFICULTIES = [
  { id: "calm", label: "Calm tide", airScale: 1.35, scoreScale: 1 },
  { id: "standard", label: "Standard dive", airScale: 1, scoreScale: 2 },
  { id: "blackwater", label: "Blackwater", airScale: 0.78, scoreScale: 4 },
];

export const RULES = {
  stepMs: 118,          // one cell of travel, normal pace
  sprintStepMs: 72,     // holding Shift: faster feet, faster air burn
  sprintAirRate: 1.9,   // air drains this many times faster while sprinting
  sonarCostSeconds: 3,  // a sonar ping is paid for in air, not in a cooldown
  sonarRadius: 4,       // cells around the diver the ping charts
  sightRadius: 2,       // cells charted just by being there
  revisitAirCost: 0.6,  // seconds of air a wrong turn (a revisited dead end) costs
  sealAirBonus: 6,      // seconds of air a brass seal gives back
  sealScore: 250,
  cellChartedScore: 2,
  depthClearScore: 1000,
  lowAirSeconds: 20,   // below this the gauge and the vignette turn coral
};
