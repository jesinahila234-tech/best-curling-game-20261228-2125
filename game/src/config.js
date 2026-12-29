// Lantern Ice — sheet geometry, teams and tuning in one place.
// The sheet is drawn from above, hack on the left, house on the right,
// on a 1280x800 logical canvas. Distances are canvas pixels; speeds are
// pixels per second. A draw-weight stone leaves the hack near 300 px/s
// and curls several feet as it dies — that is the heart of the game.

export const VIEW = { width: 1280, height: 800 };

export const SHEET = {
  x: 36,
  y: 142,
  width: 1208,
  height: 496,
  centerY: 390,
  hackX: 150,
  nearHogX: 372,
  farHogX: 806,
  teeX: 1028,
  backX: 1196,
  houseRadius: 168,
  ringRadii: [168, 112, 56],
  buttonRadius: 19,
  stoneRadius: 20,
};

export const TEAMS = [
  {
    id: 0,
    name: 'EMBER',
    short: 'EMB',
    role: 'You skip the amber rink',
    color: '#f59b23',
    deep: '#b85c07',
    pale: '#ffd9a0',
    jacket: '#c2410c',
  },
  {
    id: 1,
    name: 'FROST',
    short: 'FRO',
    role: 'The teal rink of the north shore',
    color: '#17b8c4',
    deep: '#0b6e7d',
    pale: '#b5f2f7',
    jacket: '#0e7490',
  },
];

export const MATCH = {
  ends: 4,
  stonesPerEnd: 8,
  // Stones delivered before the free-guard zone opens up.
  freeGuardDeliveries: 4,
};

export const ICE = {
  // Sliding friction, px/s^2. Sweeping lowers it; nothing else does.
  friction: 52,
  // Lateral curl acceleration at full grip, px/s^2. It grows as the
  // stone slows, which is why a draw bends late and a hit runs straight.
  curlGrip: 8.4,
  restitution: 0.92,
  stopSpeed: 4.5,
  // Weight (release speed) range the charge meter can set.
  minWeight: 165,
  maxWeight: 645,
  // How much hard sweeping can stretch a stone and hold its line.
  sweepFrictionCut: 0.13,
  sweepCurlCut: 0.55,
};

// Named weight bands shown on the meter, in release speed.
export const WEIGHT_BANDS = [
  { label: 'GUARD', from: 190, to: 258, color: '#7dd3fc' },
  { label: 'DRAW', from: 272, to: 332, color: '#4ade80' },
  { label: 'HIT', from: 352, to: 505, color: '#fbbf24' },
  { label: 'PEEL', from: 525, to: 645, color: '#f87171' },
];

export function weightBandName(speed) {
  for (const band of WEIGHT_BANDS) {
    if (speed >= band.from && speed <= band.to) return band.label;
  }
  if (speed < WEIGHT_BANDS[0].from) return 'SHORT';
  if (speed < 272) return 'GUARD+';
  if (speed < 352) return 'DRAW+';
  return 'HIT+';
}

// The release speed that stops a stone at a given x on clean ice,
// ignoring curl and sweeping: v = sqrt(2 * friction * distance).
export function weightToReach(x) {
  const distance = Math.max(0, x - SHEET.hackX);
  return Math.sqrt(2 * ICE.friction * distance);
}

export const DIFFICULTIES = [
  { name: 'CLUB', aimNoise: 0.011, weightNoise: 14, blurb: 'A friendly Frost skip' },
  { name: 'SKIP', aimNoise: 0.006, weightNoise: 8, blurb: 'A skip who plans the end' },
  { name: 'WORLDS', aimNoise: 0.0032, weightNoise: 4.5, blurb: 'Nearly flawless ice reading' },
];
