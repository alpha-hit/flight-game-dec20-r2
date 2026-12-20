// Glasswing Pollinator — shared tuning, palette and course constants.
// One dawn sortie: collect pollen in golden rings, dust six giant blooms
// awake before the sun climbs, dodge the bee guards, then land gently on
// the greenhouse runway at the far end of the Bloom Valley.

export const VIEW = { width: 1280, height: 720, focal: 540 };

export const COURSE = {
  length: 5400,          // metres from the meadow strip to the greenhouse
  runwayStart: 5050,     // where the landing strip begins
  runwayEnd: 5400,
  valleyHalfWidth: 78,   // soft walls: the flower cliffs rise beyond this
  ceiling: 86,
  floor: 4,
  bloomCount: 6,
  ringCount: 15,
  sortieSeconds: 135,
};

export const PLANE = {
  startX: 0,
  startY: 30,
  startZ: 0,
  cruiseSpeed: 62,       // metres per second
  boostSpeed: 96,
  brakeSpeed: 40,
  lateralRate: 46,       // sideways metres per second at full bank
  climbRate: 30,
  maxBank: 0.85,         // radians of visible roll
  maxPitch: 0.42,
  hull: 100,
};

export const SCORE = {
  ring: 400,
  ringCentreBonus: 250,
  bloomDusted: 1500,
  nearBeeBonus: 120,
  gentleLanding: 2000,
  firmLanding: 900,
  timeBonusPerSecond: 25,
  hullBonusPerPoint: 12,
};

export const PALETTE = {
  skyTop: '#2b1a63',
  skyMid: '#7b3f8c',
  skyLow: '#e86a92',
  horizonGlow: '#ffc46b',
  sunCore: '#fff3c4',
  sunHalo: 'rgba(255,180,90,0.55)',
  farRidge: '#5b3a7d',
  nearRidge: '#3d6b57',
  cliffFace: '#2e6b4f',
  fieldA: '#5fb85f',
  fieldB: '#8fd45e',
  fieldC: '#d9b84a',
  fieldD: '#54a860',
  fieldE: '#a8c256',
  river: '#57c8d8',
  riverSparkle: '#c9f4ff',
  petalPink: '#ff7fb0',
  petalViolet: '#b678e8',
  petalCoral: '#ff9a6b',
  petalWhite: '#fff1f6',
  pollenGold: '#ffd94d',
  pollenGlow: 'rgba(255,205,60,0.75)',
  beeBody: '#f7c948',
  beeStripe: '#2b2118',
  planeBody: '#fdf6ec',
  planeTrim: '#e84f7a',
  planeWing: 'rgba(190,240,255,0.55)',
  planeWingEdge: '#9fe8ff',
  hudInk: '#fff7e8',
  hudDim: 'rgba(255,240,220,0.72)',
  hudPanel: 'rgba(24,12,44,0.62)',
  hudPanelEdge: 'rgba(255,210,150,0.55)',
  instrumentFace: '#201436',
  instrumentNeedle: '#ffb84d',
  good: '#8dff9a',
  warn: '#ffd94d',
  danger: '#ff6b6b',
};

export const BLOOM_NAMES = [
  'Firstlight Rose', 'Velvet Anemone', 'Coral Trumpet',
  'Moonpetal Lily', 'Saffron Crown', 'Grandmother Bloom',
];

export const GRADE_LADDER = [
  { min: 15000, grade: 'S', title: 'Dawn Legend of the Bloom Valley' },
  { min: 12000, grade: 'A', title: 'Master Pollinator' },
  { min: 9000, grade: 'B', title: 'Trusted Dust Runner' },
  { min: 6000, grade: 'C', title: 'Meadow Apprentice' },
  { min: 0, grade: 'D', title: 'Still Shaking Off the Dew' },
];

export function gradeForScore(score) {
  for (const rung of GRADE_LADDER) {
    if (score >= rung.min) return rung;
  }
  return GRADE_LADDER[GRADE_LADDER.length - 1];
}

export function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Deterministic seeded random so every sortie flies the same valley and
// screenshots / replays are reproducible.
export function makeSeededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

export function formatScore(score) {
  return Math.round(score).toLocaleString('en-US');
}
