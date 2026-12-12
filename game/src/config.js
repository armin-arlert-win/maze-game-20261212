// Every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

// The maze sits on the left; the right strip holds the map and the run's
// numbers, so the maze is never covered by the HUD.
export const MAZE_AREA = { x: 24, y: 64, width: 872, height: 632 };
export const PANEL = { x: 920, y: 64, width: 336, height: 632 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Seconds a lantern-bearer needs to slide from one cell to the next. */
export const MOVE_SECONDS = 0.16;

/** Five floors; each one is a bigger maze with more teeth in it. */
export const LEVELS = [
  { cols: 13, rows: 11, embers: 3, wisps: 0, thorns: 8, oil: 100 },
  { cols: 15, rows: 13, embers: 3, wisps: 1, thorns: 10, oil: 100 },
  { cols: 17, rows: 13, embers: 3, wisps: 1, thorns: 12, oil: 100 },
  { cols: 19, rows: 15, embers: 4, wisps: 2, thorns: 14, oil: 105 },
  { cols: 21, rows: 15, embers: 4, wisps: 2, thorns: 16, oil: 110 },
];

export const OIL = {
  drainPerSecond: 0.35,
  thornCost: 4,
  emberOil: 15,
  dashCost: 4,
  flareCost: 12,
  flareSeconds: 2.5,
  flareCooldown: 6,
  wispPenaltySeconds: 6,
  emptyGraceSeconds: 3,
};

export const WISP = { stepSeconds: 0.85, touchCooldown: 2.5, huntRadius: 3 };

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'emberlight-maze.best';

export const PALETTE = {
  night: '#0d1020',
  nightEdge: '#070912',
  hedge: '#1e4d2b',
  hedgeTop: '#2f7a44',
  hedgeDark: '#143521',
  leaf: '#3f9a58',
  floor: '#c9a86a',
  floorDark: '#b08d54',
  floorLine: '#a37f49',
  path: '#d9bd85',
  wall: '#101828',
  gold: '#f2c94c',
  goldDim: '#8a6d1f',
  ember: '#ff8a3d',
  emberCore: '#ffd166',
  wisp: '#9be7ff',
  wispCore: '#e6fbff',
  thorn: '#5b2d4a',
  player: '#f4e3c1',
  cloak: '#7a4a21',
  parchment: '#e8d9b0',
  parchmentDark: '#cbb582',
  ink: '#2b2118',
  panel: '#171a2e',
  panelLine: '#2c3152',
  text: '#f2ead8',
  muted: '#9aa3c0',
  danger: '#e5534b',
  ok: '#7ee787',
};

/** One font stack for every label the game draws. */
export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const FONT_DISPLAY = 'Georgia, "Times New Roman", serif';
